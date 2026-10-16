from __future__ import annotations

import hashlib
import io
import json
import sys
import unittest
import zipfile
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from scripts.ingest_public_market_zip import (  # noqa: E402
    ARCHIVE_NAME,
    ARCHIVE_PATH,
    CHECKSUM_PATH,
    CSV_NAME,
    IngestError,
    parse_klines_csv,
    verify_archive,
)


INGESTED_AT = "2026-10-16T10:00:00.000Z"
ARCHIVE_DIGEST = "a" * 64
HEADER = "open_time,open,high,low,close,volume,close_time,quote_volume,count,taker_buy_volume,taker_buy_quote_volume,ignore\n"


def make_row(open_ms: int, *, close_ms: int | None = None, opened: str = "100.0", high: str = "101.0",
             low: str = "99.0", closed: str = "100.5") -> str:
    if close_ms is None:
        close_ms = open_ms + 299_999
    return f"{open_ms},{opened},{high},{low},{closed},1.25,{close_ms},125.0,4,0.5,50.0,0\n"


def zip_bytes(member_name: str = CSV_NAME, content: bytes = b"sample") -> bytes:
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        archive.writestr(member_name, content)
    return buffer.getvalue()


def checksum_for(data: bytes, filename: str = ARCHIVE_NAME) -> bytes:
    return f"{hashlib.sha256(data).hexdigest()}  {filename}\n".encode("ascii")


class PublicMarketIngestTests(unittest.TestCase):
    def test_authorized_archive_matches_official_checksum_and_safe_member(self) -> None:
        archive = ARCHIVE_PATH.read_bytes()
        checksum = CHECKSUM_PATH.read_bytes()
        member, digest = verify_archive(archive, checksum)
        self.assertEqual(len(member), 33_753)
        self.assertEqual(digest, "10cd0734819af381d7cd032c84ba4a9a080a57bba1f97e8e71d45a16f27b067e")

    def test_checksum_filename_binding_and_digest_mismatch_fail_closed(self) -> None:
        archive = zip_bytes()
        with self.assertRaisesRegex(IngestError, "CHECKSUM_FORMAT_OR_FILENAME_INVALID"):
            verify_archive(archive, checksum_for(archive, "other.zip"))
        with self.assertRaisesRegex(IngestError, "OFFICIAL_CHECKSUM_MISMATCH"):
            verify_archive(archive, b"0" * 64 + b"  " + ARCHIVE_NAME.encode() + b"\n")

    def test_zip_rejects_unsafe_names_and_unexpected_member_counts(self) -> None:
        archive = zip_bytes("../BTCUSDT-5m-2026-10-01.csv")
        with self.assertRaisesRegex(IngestError, "ZIP_MEMBER_PATH_OR_NAME_INVALID"):
            verify_archive(archive, checksum_for(archive))
        buffer = io.BytesIO()
        with zipfile.ZipFile(buffer, "w") as output:
            output.writestr(CSV_NAME, b"a")
            output.writestr("extra.txt", b"b")
        archive = buffer.getvalue()
        with self.assertRaisesRegex(IngestError, "ZIP_MEMBER_COUNT_INVALID"):
            verify_archive(archive, checksum_for(archive))

    def test_archive_limit_is_enforced_before_opening_zip(self) -> None:
        with self.assertRaisesRegex(IngestError, "ARCHIVE_SIZE_INVALID"):
            verify_archive(b"x" * (5 * 1024 * 1024 + 1), b"")

    def test_csv_maps_verified_inclusive_source_close_to_exclusive_end(self) -> None:
        start = 1_790_812_800_000
        document = parse_klines_csv(
            (HEADER + make_row(start)).encode(),
            archive_sha256=ARCHIVE_DIGEST,
            archive_bytes_length=100,
            ingested_at_utc=INGESTED_AT,
        )
        candle = document["candles"][0]
        self.assertEqual(candle["start_utc"], "2026-10-01T00:00:00.000Z")
        self.assertEqual(candle["source_close_time_ms"], start + 299_999)
        self.assertEqual(candle["source_close_time_ms"] + 1, start + 300_000)
        self.assertEqual(candle["end_utc_exclusive"], "2026-10-01T00:05:00.000Z")
        self.assertFalse(document["completeness"]["complete"])
        self.assertEqual(document["completeness"]["missing_intervals_utc"][0], "2026-10-01T00:05:00.000Z")

    def test_missing_interval_is_reported_without_fabricating_a_row(self) -> None:
        start = 1_790_812_800_000
        csv_bytes = (HEADER + make_row(start) + make_row(start + 2 * 300_000)).encode()
        document = parse_klines_csv(csv_bytes, archive_sha256=ARCHIVE_DIGEST, archive_bytes_length=100, ingested_at_utc=INGESTED_AT)
        self.assertEqual(document["completeness"]["observed_interval_count"], 2)
        self.assertEqual(document["completeness"]["missing_intervals_utc"][0], "2026-10-01T00:05:00.000Z")
        self.assertEqual(len(document["completeness"]["missing_intervals_utc"]), 286)
        self.assertEqual(len(document["candles"]), 2)

    def test_duplicate_and_out_of_order_rows_are_rejected(self) -> None:
        start = 1_790_812_800_000
        duplicate = (HEADER + make_row(start) + make_row(start)).encode()
        with self.assertRaisesRegex(IngestError, "CSV_DUPLICATE_OPEN_TIME"):
            parse_klines_csv(duplicate, archive_sha256=ARCHIVE_DIGEST, archive_bytes_length=100, ingested_at_utc=INGESTED_AT)
        out_of_order = (HEADER + make_row(start + 300_000) + make_row(start)).encode()
        with self.assertRaisesRegex(IngestError, "CSV_OUT_OF_ORDER"):
            parse_klines_csv(out_of_order, archive_sha256=ARCHIVE_DIGEST, archive_bytes_length=100, ingested_at_utc=INGESTED_AT)

    def test_schema_ohlc_close_time_and_timestamp_are_strict(self) -> None:
        start = 1_790_812_800_000
        bad_header = ("open_time,open,high,low,close,volume\n" + make_row(start)).encode()
        with self.assertRaisesRegex(IngestError, "CSV_SCHEMA_INVALID"):
            parse_klines_csv(bad_header, archive_sha256=ARCHIVE_DIGEST, archive_bytes_length=100, ingested_at_utc=INGESTED_AT)
        bad_ohlc = (HEADER + make_row(start, high="99.5")).encode()
        with self.assertRaisesRegex(IngestError, "CSV_OHLC_INCONSISTENT"):
            parse_klines_csv(bad_ohlc, archive_sha256=ARCHIVE_DIGEST, archive_bytes_length=100, ingested_at_utc=INGESTED_AT)
        bad_close_time = (HEADER + make_row(start, close_ms=start + 300_000)).encode()
        with self.assertRaisesRegex(IngestError, "CSV_CLOSE_TIME_CONVENTION_INVALID"):
            parse_klines_csv(bad_close_time, archive_sha256=ARCHIVE_DIGEST, archive_bytes_length=100, ingested_at_utc=INGESTED_AT)
        unaligned = (HEADER + make_row(start + 1)).encode()
        with self.assertRaisesRegex(IngestError, "CSV_OPEN_TIME_OUTSIDE_OR_UNALIGNED"):
            parse_klines_csv(unaligned, archive_sha256=ARCHIVE_DIGEST, archive_bytes_length=100, ingested_at_utc=INGESTED_AT)

    def test_row_and_provenance_limits_are_enforced(self) -> None:
        start = 1_790_812_800_000
        overflow = (HEADER + "".join(make_row(start + index * 300_000) for index in range(3))).encode()
        with patch("scripts.ingest_public_market_zip.MAX_ROWS", 2):
            with self.assertRaisesRegex(IngestError, "CSV_ROW_LIMIT_EXCEEDED"):
                parse_klines_csv(overflow, archive_sha256=ARCHIVE_DIGEST, archive_bytes_length=100, ingested_at_utc=INGESTED_AT)
        with self.assertRaisesRegex(IngestError, "ARCHIVE_DIGEST_INVALID"):
            parse_klines_csv((HEADER + make_row(start)).encode(), archive_sha256="not-a-hash", archive_bytes_length=100, ingested_at_utc=INGESTED_AT)
        with self.assertRaisesRegex(IngestError, "INGESTION_TIMESTAMP_INVALID"):
            parse_klines_csv((HEADER + make_row(start)).encode(), archive_sha256=ARCHIVE_DIGEST, archive_bytes_length=100, ingested_at_utc="not-time")

    def test_emitted_contract_matches_saved_artifact(self) -> None:
        artifact = ROOT / "src" / "data" / "public-market" / "btcusdt-5m-2026-10-01.json"
        document = json.loads(artifact.read_text(encoding="utf-8"))
        self.assertEqual(document["schema_version"], "qo.public-market-candles.v1")
        self.assertEqual(document["source"]["archive_bytes"], 13_773)
        self.assertEqual(document["completeness"]["observed_interval_count"], 288)
        self.assertTrue(document["completeness"]["complete"])


if __name__ == "__main__":
    unittest.main()
