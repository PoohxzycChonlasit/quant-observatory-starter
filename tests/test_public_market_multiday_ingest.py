from __future__ import annotations

import contextlib
import hashlib
import io
import json
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from scripts import ingest_public_market_multiday as ingest  # noqa: E402


INGESTED_AT = "2026-10-16T12:00:00.000Z"
CSV_HEADER = ",".join(ingest.EXPECTED_COLUMNS) + "\n"


def csv_row(open_ms: int, *, close_ms: int | None = None) -> str:
    if close_ms is None:
        close_ms = open_ms + ingest.INTERVAL_MS - 1
    return f"{open_ms},100,101,99,100.5,1.25,{close_ms},125,4,0.5,50,0\n"


def zip_bytes(member_name: str, content: bytes) -> bytes:
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", compression=zipfile.ZIP_STORED) as archive:
        archive.writestr(member_name, content)
    return buffer.getvalue()


def checksum_for(archive_bytes: bytes, filename: str) -> bytes:
    return f"{hashlib.sha256(archive_bytes).hexdigest()}  {filename}\n".encode("ascii")


class PublicMarketMultidayIngestTests(unittest.TestCase):
    def test_pinned_local_archives_transform_to_three_ordered_complete_days(self) -> None:
        document = ingest.build_multiday_document(INGESTED_AT)
        self.assertEqual([day["date_utc"] for day in document["days"]], list(ingest.DATES))
        self.assertEqual([len([row for row in document["candles"] if row["start_utc"].startswith(day)]) for day in ingest.DATES], [288, 288, 288])
        self.assertEqual(len(document["candles"]), 864)
        self.assertTrue(document["completeness"]["complete"])
        self.assertEqual(document["completeness"]["missing_intervals_utc"], [])
        self.assertEqual(document["candles"][287]["source_close_time_ms"], document["candles"][287]["source_open_time_ms"] + 299_999)
        self.assertEqual(document["candles"][288]["start_utc"], "2026-10-01T00:00:00.000Z")
        self.assertEqual(document["candles"][288]["source_open_time_ms"] - document["candles"][287]["source_open_time_ms"], ingest.INTERVAL_MS)
        self.assertEqual(document["days"][1]["acquisition"]["capture_time_for_accepted_v1_archive"], "UNKNOWN")

        saved = json.loads(ingest.OUTPUT_PATH.read_text(encoding="utf-8"))
        self.assertEqual(saved["candles"], document["candles"])
        self.assertEqual(saved["ingestion"]["normalized_candles_sha256"], document["ingestion"]["normalized_candles_sha256"])

    def test_archive_checksum_binds_exact_filename_and_digest(self) -> None:
        for day in ("2026-09-30", "2026-10-02"):
            archive_path = ingest.RAW_DIR / f"BTCUSDT-5m-{day}.zip"
            checksum_path = ingest.RAW_DIR / f"BTCUSDT-5m-{day}.zip.CHECKSUM"
            archive_bytes = archive_path.read_bytes()
            checksum_bytes = checksum_path.read_bytes()
            _, archive_digest = ingest.verify_archive(archive_bytes, checksum_bytes, day)
            self.assertEqual(archive_digest, ingest.SOURCE_PINS[day]["archive_sha256"])
            self.assertEqual(hashlib.sha256(archive_bytes).hexdigest(), archive_digest)

    def test_checksum_mismatch_wrong_filename_and_wrong_symbol_or_interval_fail_closed(self) -> None:
        day = "2026-09-30"
        filename = f"BTCUSDT-5m-{day}.zip"
        expected_member = f"BTCUSDT-5m-{day}.csv"
        correct = zip_bytes(expected_member, (CSV_HEADER + csv_row(ingest.expected_times(day)[0])).encode())
        with self.assertRaisesRegex(ingest.IngestError, "OFFICIAL_CHECKSUM_MISMATCH"):
            ingest.verify_archive(correct, b"0" * 64 + b"  " + filename.encode() + b"\n", day)
        with self.assertRaisesRegex(ingest.IngestError, "CHECKSUM_FORMAT_OR_FILENAME_INVALID"):
            ingest.verify_archive(correct, checksum_for(correct, "wrong.zip"), day)
        for member in (f"ETHUSDT-5m-{day}.csv", f"BTCUSDT-1m-{day}.csv"):
            wrong = zip_bytes(member, (CSV_HEADER + csv_row(ingest.expected_times(day)[0])).encode())
            with self.assertRaisesRegex(ingest.IngestError, "ZIP_MEMBER_PATH_OR_NAME_INVALID"):
                ingest.verify_archive(wrong, checksum_for(wrong, filename), day)

    def test_zip_rejects_traversal_extra_members_oversize_and_crc_corruption(self) -> None:
        day = "2026-09-30"
        filename = f"BTCUSDT-5m-{day}.zip"
        expected_member = f"BTCUSDT-5m-{day}.csv"
        unsafe = zip_bytes(f"../{expected_member}", b"payload")
        with self.assertRaisesRegex(ingest.IngestError, "ZIP_MEMBER_PATH_OR_NAME_INVALID"):
            ingest.verify_archive(unsafe, checksum_for(unsafe, filename), day)

        buffer = io.BytesIO()
        with zipfile.ZipFile(buffer, "w") as archive:
            archive.writestr(expected_member, b"one")
            archive.writestr("extra.csv", b"two")
        extra = buffer.getvalue()
        with self.assertRaisesRegex(ingest.IngestError, "ZIP_MEMBER_COUNT_INVALID"):
            ingest.verify_archive(extra, checksum_for(extra, filename), day)

        with self.assertRaisesRegex(ingest.IngestError, "ARCHIVE_SIZE_INVALID"):
            ingest.verify_archive(b"x" * (ingest.MAX_ARCHIVE_BYTES + 1), b"", day)

        content = (CSV_HEADER + csv_row(ingest.expected_times(day)[0])).encode()
        valid = bytearray(zip_bytes(expected_member, content))
        payload_index = valid.find(b"100.5")
        self.assertGreaterEqual(payload_index, 0)
        valid[payload_index] = ord("9")
        corrupted = bytes(valid)
        with self.assertRaisesRegex(ingest.IngestError, "ZIP_CRC_INVALID"):
            ingest.verify_archive(corrupted, checksum_for(corrupted, filename), day)

    def test_csv_rejects_wrong_schema_time_alignment_close_convention_and_duplicates(self) -> None:
        day = "2026-09-30"
        first = ingest.expected_times(day)[0]
        with self.assertRaisesRegex(ingest.IngestError, "CSV_SCHEMA_INVALID"):
            ingest.parse_klines_csv(b"symbol,interval\nBTCUSDT,5m\n", day)
        with self.assertRaisesRegex(ingest.IngestError, "CSV_OPEN_TIME_OUTSIDE_OR_UNALIGNED"):
            ingest.parse_klines_csv((CSV_HEADER + csv_row(first + 1)).encode(), day)
        with self.assertRaisesRegex(ingest.IngestError, "CSV_CLOSE_TIME_CONVENTION_INVALID"):
            ingest.parse_klines_csv((CSV_HEADER + csv_row(first, close_ms=first + 300_000)).encode(), day)
        with self.assertRaisesRegex(ingest.IngestError, "CSV_DUPLICATE_OPEN_TIME"):
            ingest.parse_klines_csv((CSV_HEADER + csv_row(first) + csv_row(first)).encode(), day)

    def test_missing_intervals_are_reported_without_filling_and_invalid_values_rejected(self) -> None:
        day = "2026-09-30"
        times = ingest.expected_times(day)
        rows, coverage = ingest.parse_klines_csv((CSV_HEADER + csv_row(times[0]) + csv_row(times[2])).encode(), day)
        self.assertEqual(len(rows), 2)
        self.assertEqual(coverage["observed_interval_count"], 2)
        self.assertFalse(coverage["complete"])
        self.assertEqual(len(coverage["missing_intervals_utc"]), 286)
        self.assertEqual(coverage["missing_intervals_utc"][0], ingest.utc_iso(times[1]))
        self.assertNotIn(times[1], [row["source_open_time_ms"] for row in rows])

        invalid_ohlc = f"{times[0]},100,99,98,100,1,{times[0] + 299_999},125,4,0.5,50,0\n"
        with self.assertRaisesRegex(ingest.IngestError, "CSV_OHLC_INCONSISTENT"):
            ingest.parse_klines_csv((CSV_HEADER + invalid_ohlc).encode(), day)
        invalid_numeric = f"{times[0]},NaN,101,99,100,1,{times[0] + 299_999},125,4,0.5,50,0\n"
        with self.assertRaisesRegex(ingest.IngestError, "CSV_VALUE_RANGE_INVALID|CSV_NUMERIC_FIELD_INVALID"):
            ingest.parse_klines_csv((CSV_HEADER + invalid_numeric).encode(), day)

    def test_missing_local_archive_fails_without_network_fallback_or_output(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            output_path = Path(temporary) / "output.json"
            with patch.object(ingest, "RAW_DIR", Path(temporary)), patch.object(ingest, "OUTPUT_PATH", output_path):
                stdout = io.StringIO()
                stderr = io.StringIO()
                with contextlib.redirect_stdout(stdout), contextlib.redirect_stderr(stderr):
                    status = ingest.main()
                self.assertEqual(status, 1)
                self.assertIn("No such file", stderr.getvalue())
                self.assertFalse(output_path.exists())


if __name__ == "__main__":
    unittest.main()
