from __future__ import annotations

import io
import json
import tempfile
import unittest
import urllib.error
import zipfile
from pathlib import Path

from scripts import acquire_public_market_catalog as acquire
from scripts.ingest_public_market_multiday import EXPECTED_COLUMNS, expected_times, sha256


def csv_row(open_ms: int) -> str:
    return ",".join((
        str(open_ms), "100.0", "101.0", "99.0", "100.5", "0.25",
        str(open_ms + 299_999), "25.0", "4", "0.1", "10.0", "0",
    ))


def complete_archive(day: str, *, omit_last: bool = False) -> tuple[bytes, bytes]:
    times = expected_times(day)
    if omit_last:
        times = times[:-1]
    body = (",".join(EXPECTED_COLUMNS) + "\n" + "\n".join(csv_row(value) for value in times) + "\n").encode("utf-8")
    filename = f"BTCUSDT-5m-{day}.csv"
    archive = io.BytesIO()
    with zipfile.ZipFile(archive, "w", compression=zipfile.ZIP_DEFLATED) as container:
        container.writestr(filename, body)
    archive_bytes = archive.getvalue()
    checksum = f"{sha256(archive_bytes)}  BTCUSDT-5m-{day}.zip\n".encode("ascii")
    return archive_bytes, checksum


class FakeResponse:
    def __init__(self, body: bytes, url: str, *, headers: dict[str, str] | None = None, status: int = 200, read_error=None):
        self.body = body
        self.status = status
        self.url = url
        self.headers = {"Content-Length": str(len(body)), **(headers or {})}
        self.closed = False
        self.read_error = read_error

    def geturl(self) -> str:
        return self.url

    def read(self, limit: int = -1) -> bytes:
        if self.read_error is not None:
            raise self.read_error
        return self.body if limit < 0 else self.body[:limit]

    def close(self) -> None:
        self.closed = True


class FakeOpener:
    def __init__(self, outcomes):
        self.outcomes = list(outcomes)
        self.calls = 0

    def open(self, request, timeout: int):
        self.calls += 1
        outcome = self.outcomes.pop(0)
        if isinstance(outcome, BaseException):
            raise outcome
        return outcome


class PublicMarketCatalogAcquisitionTests(unittest.TestCase):
    def test_target_window_and_fixed_url_allowlist_are_exact(self):
        dates = acquire.target_dates()
        self.assertEqual(len(dates), 30)
        self.assertEqual(dates[0], "2026-09-15")
        self.assertEqual(dates[-1], "2026-10-14")
        archive_url, checksum_url = acquire.source_urls("2026-09-15")
        self.assertEqual(archive_url, "https://data.binance.vision/data/futures/um/daily/klines/BTCUSDT/5m/BTCUSDT-5m-2026-09-15.zip")
        self.assertEqual(checksum_url, archive_url + ".CHECKSUM")
        acquire.assert_allowed_source_url(archive_url)
        acquire.assert_allowed_source_url(checksum_url)
        for forbidden in (
            archive_url.replace("data.binance.vision", "evil.invalid"),
            archive_url.replace("/BTCUSDT/5m/", "/BTCUSDT/1m/"),
            archive_url + "?redirect=1",
            "http://data.binance.vision" + archive_url.split("data.binance.vision", 1)[1],
        ):
            with self.subTest(url=forbidden):
                with self.assertRaises(acquire.AcquisitionError):
                    acquire.assert_allowed_source_url(forbidden)
        with self.assertRaisesRegex(acquire.AcquisitionError, "OUTSIDE_AUTHORIZED_RANGE"):
            acquire.source_urls("2026-09-14")

    def test_verified_complete_archive_checks_checksum_zip_schema_and_rows(self):
        archive, checksum = complete_archive("2026-09-15")
        candles, completeness, digests = acquire.validate_daily_archive("2026-09-15", archive, checksum)
        self.assertEqual(len(candles), 288)
        self.assertTrue(completeness["complete"])
        self.assertEqual(completeness["missing_intervals_utc"], [])
        self.assertTrue(digests["checksum_verified"])
        self.assertEqual(digests["archive_sha256"], sha256(archive))
        self.assertEqual(digests["checksum_file_sha256"], sha256(checksum))
        self.assertEqual(digests["csv_member"], "BTCUSDT-5m-2026-09-15.csv")

    def test_missing_interval_is_explicit_and_not_filled(self):
        archive, checksum = complete_archive("2026-09-15", omit_last=True)
        candles, completeness, _ = acquire.validate_daily_archive("2026-09-15", archive, checksum)
        self.assertEqual(len(candles), 287)
        self.assertFalse(completeness["complete"])
        self.assertEqual(completeness["observed_interval_count"], 287)
        self.assertEqual(completeness["missing_intervals_utc"], ["2026-09-15T23:55:00.000Z"])

    def test_bad_checksum_and_unsafe_zip_member_fail_closed(self):
        archive, checksum = complete_archive("2026-09-15")
        wrong_checksum = ("0" * 64 + "  BTCUSDT-5m-2026-09-15.zip\n").encode("ascii")
        with self.assertRaisesRegex(acquire.AcquisitionError, "OFFICIAL_CHECKSUM_MISMATCH"):
            acquire.validate_daily_archive("2026-09-15", archive, wrong_checksum)

        csv_bytes = (",".join(EXPECTED_COLUMNS) + "\n" + csv_row(expected_times("2026-09-15")[0]) + "\n").encode()
        unsafe = io.BytesIO()
        with zipfile.ZipFile(unsafe, "w", compression=zipfile.ZIP_DEFLATED) as container:
            container.writestr("../BTCUSDT-5m-2026-09-15.csv", csv_bytes)
        unsafe_bytes = unsafe.getvalue()
        unsafe_checksum = f"{sha256(unsafe_bytes)}  BTCUSDT-5m-2026-09-15.zip\n".encode()
        with self.assertRaisesRegex(acquire.AcquisitionError, "ZIP_MEMBER_PATH_OR_NAME_INVALID"):
            acquire.validate_daily_archive("2026-09-15", unsafe_bytes, unsafe_checksum)

    def test_retries_are_counted_across_calls_and_never_exceed_two(self):
        url, _ = acquire.source_urls("2026-09-15")
        body = b"safe-size-check"
        opener = FakeOpener([
            urllib.error.HTTPError(url, 503, "busy", {}, None),
            urllib.error.URLError("temporary network failure"),
            FakeResponse(body, url),
        ])
        delays = []
        with tempfile.TemporaryDirectory() as directory:
            ledger = Path(directory) / "attempts.jsonl"
            result = acquire.fetch_bounded(url, max_bytes=64, ledger_path=ledger, opener=opener, sleep_fn=delays.append)
            self.assertEqual(result.body, body)
            self.assertEqual(result.metadata["attempt_count"], 3)
            self.assertEqual(opener.calls, 3)
            self.assertEqual(len(delays), 2)
            events = [json.loads(line) for line in ledger.read_text(encoding="utf-8").splitlines()]
            completed = [event for event in events if event["schema_version"] == "qo.acquisition-attempt.v1"]
            reservations = [event for event in events if event["schema_version"] == "qo.acquisition-attempt-reservation.v1"]
            self.assertEqual([event["attempt_number"] for event in completed], [1, 2, 3])
            self.assertEqual([event["attempt_number"] for event in reservations], [1, 2, 3])
            self.assertEqual([event["reservation_id"] for event in completed], [event["reservation_id"] for event in reservations])
            exhausted = FakeOpener([FakeResponse(body, url)])
            with self.assertRaisesRegex(acquire.AcquisitionError, "ATTEMPT_BUDGET_EXHAUSTED"):
                acquire.fetch_bounded(url, max_bytes=64, ledger_path=ledger, opener=exhausted, sleep_fn=delays.append)
            self.assertEqual(exhausted.calls, 0)

    def test_interrupted_open_request_consumes_a_durable_attempt_reservation(self):
        url, _ = acquire.source_urls("2026-09-15")
        body = b"verified-after-restart"
        with tempfile.TemporaryDirectory() as directory:
            ledger = Path(directory) / "attempts.jsonl"
            interrupted = FakeOpener([FakeResponse(body, url, read_error=KeyboardInterrupt())])
            with self.assertRaises(KeyboardInterrupt):
                acquire.fetch_bounded(url, max_bytes=64, ledger_path=ledger, opener=interrupted, sleep_fn=lambda _: None)
            events = [json.loads(line) for line in ledger.read_text(encoding="utf-8").splitlines()]
            self.assertEqual(len(events), 1)
            self.assertEqual(events[0]["schema_version"], "qo.acquisition-attempt-reservation.v1")
            self.assertEqual(events[0]["attempt_number"], 1)

            resumed = FakeOpener([FakeResponse(body, url)])
            result = acquire.fetch_bounded(url, max_bytes=64, ledger_path=ledger, opener=resumed, sleep_fn=lambda _: None)
            self.assertEqual(result.metadata["attempt_count"], 2)
            self.assertEqual(resumed.calls, 1)

    def test_not_found_and_redirect_are_recorded_without_following(self):
        url, _ = acquire.source_urls("2026-09-15")
        with tempfile.TemporaryDirectory() as directory:
            ledger = Path(directory) / "attempts.jsonl"
            missing = FakeOpener([urllib.error.HTTPError(url, 404, "missing", {}, None)])
            with self.assertRaisesRegex(acquire.AcquisitionError, "SOURCE_HTTP_STATUS_INVALID") as caught:
                acquire.fetch_bounded(url, max_bytes=64, ledger_path=ledger, opener=missing, sleep_fn=lambda _: None)
            self.assertEqual(acquire.classify_source_failure(caught.exception, last_status=404), ("MISSING", "SOURCE_FILE_NOT_FOUND"))
            self.assertEqual(missing.calls, 1)

            redirect_url = "https://evil.invalid/redirected"
            redirect = FakeOpener([urllib.error.HTTPError(url, 302, "redirect", {"Location": redirect_url}, None)])
            with self.assertRaisesRegex(acquire.AcquisitionError, "SOURCE_REDIRECT_REFUSED"):
                acquire.fetch_bounded(url, max_bytes=64, ledger_path=ledger, opener=redirect, sleep_fn=lambda _: None)
            self.assertEqual(redirect.calls, 1)
            events = [json.loads(line) for line in ledger.read_text(encoding="utf-8").splitlines()]
            self.assertEqual(events[-1]["redirect_target_host"], "evil.invalid")
            self.assertFalse(events[-1]["redirects_followed"])

    def test_oversized_response_is_logged_without_accepting_bytes(self):
        url, _ = acquire.source_urls("2026-09-15")
        with tempfile.TemporaryDirectory() as directory:
            ledger = Path(directory) / "attempts.jsonl"
            opener = FakeOpener([FakeResponse(b"x" * 17, url)])
            with self.assertRaisesRegex(acquire.AcquisitionError, "SOURCE_RESPONSE_SIZE_LIMIT"):
                acquire.fetch_bounded(url, max_bytes=16, ledger_path=ledger, opener=opener, sleep_fn=lambda _: None)
            events = [json.loads(line) for line in ledger.read_text(encoding="utf-8").splitlines()]
            event = events[-1]
            self.assertEqual(event["response_bytes"], 17)
            self.assertIsNone(event["response_sha256"])


if __name__ == "__main__":
    unittest.main()
