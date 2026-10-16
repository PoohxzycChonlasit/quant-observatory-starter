#!/usr/bin/env python3
"""Acquire and validate the campaign-authorized BTCUSDT 5m daily archives.

This script is intentionally pinned to one public HTTPS host, one symbol,
one interval, and one 30-day UTC range. It does not run on import.
"""

from __future__ import annotations

import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
import uuid
from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

if __package__:
    from .ingest_public_market_multiday import (
        IngestError,
        canonical_candles_bytes,
        parse_klines_csv,
        sha256,
        verify_archive,
    )
else:
    from ingest_public_market_multiday import (
        IngestError,
        canonical_candles_bytes,
        parse_klines_csv,
        sha256,
        verify_archive,
    )


ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "missions" / "QO-AC001" / "data"
RAW_DIR = DATA_DIR / "raw"
RECEIPT_PATH = DATA_DIR / "acquisition-receipt.json"
LEDGER_PATH = DATA_DIR / "acquisition-ledger.jsonl"
LOCK_PATH = DATA_DIR / ".acquisition.lock"

HOST = "data.binance.vision"
BASE_PATH = "/data/futures/um/daily/klines/BTCUSDT/5m/"
BASE_URL = f"https://{HOST}{BASE_PATH}"
SYMBOL = "BTCUSDT"
INTERVAL = "5m"
START_DATE = date(2026, 9, 15)
END_DATE = date(2026, 10, 14)
MAX_DAILY_ARCHIVES = 30
MAX_RETRIES_PER_URL = 2
MAX_URL_ATTEMPTS = MAX_RETRIES_PER_URL + 1
MAX_ARCHIVE_BYTES = 5 * 1024 * 1024
MAX_TOTAL_ARCHIVE_BYTES = MAX_DAILY_ARCHIVES * MAX_ARCHIVE_BYTES
MAX_CHECKSUM_BYTES = 4_096
TIMEOUT_SECONDS = 20
BACKOFF_SECONDS = (0.5, 1.0)


class AcquisitionError(RuntimeError):
    """A bounded acquisition, provenance, or local storage failure."""


@dataclass(frozen=True)
class FetchResult:
    body: bytes
    metadata: dict[str, Any]


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def target_dates() -> list[str]:
    count = (END_DATE - START_DATE).days + 1
    if count != MAX_DAILY_ARCHIVES:
        raise AcquisitionError("TARGET_ARCHIVE_COUNT_INVALID")
    return [(START_DATE + timedelta(days=offset)).isoformat() for offset in range(count)]


def source_urls(day: str) -> tuple[str, str]:
    try:
        parsed = date.fromisoformat(day)
    except (TypeError, ValueError) as exc:
        raise AcquisitionError("SOURCE_DATE_INVALID") from exc
    if parsed.isoformat() != day or not START_DATE <= parsed <= END_DATE:
        raise AcquisitionError("SOURCE_DATE_OUTSIDE_AUTHORIZED_RANGE")
    base = f"{SYMBOL}-{INTERVAL}-{day}.zip"
    return BASE_URL + base, BASE_URL + base + ".CHECKSUM"


def assert_allowed_source_url(url: str) -> None:
    try:
        parsed = urlsplit(url)
        if (parsed.scheme != "https" or parsed.hostname != HOST or parsed.port not in (None, 443)
                or parsed.username is not None or parsed.password is not None or parsed.query or parsed.fragment
                or not parsed.path.startswith(BASE_PATH)):
            raise AcquisitionError("SOURCE_URL_OUTSIDE_ALLOWLIST")
        tail = parsed.path[len(BASE_PATH):]
        match = re.fullmatch(r"BTCUSDT-5m-(\d{4}-\d{2}-\d{2})\.zip(?:\.CHECKSUM)?", tail)
        if not match or source_urls(match.group(1)) != (
            f"https://{HOST}{parsed.path.removesuffix('.CHECKSUM')}",
            f"https://{HOST}{parsed.path.removesuffix('.CHECKSUM')}.CHECKSUM",
        ):
            raise AcquisitionError("SOURCE_URL_OUTSIDE_ALLOWLIST")
    except ValueError as exc:
        raise AcquisitionError("SOURCE_URL_OUTSIDE_ALLOWLIST") from exc


class RefuseRedirects(urllib.request.HTTPRedirectHandler):
    """Reject all redirects so no destination host is ever contacted."""

    def redirect_request(self, req, fp, code, msg, headers, newurl):  # noqa: ANN001
        raise urllib.error.HTTPError(req.full_url, code, "redirect refused", headers, fp)


def load_ledger_events(ledger_path: Path) -> list[dict[str, Any]]:
    if not ledger_path.exists():
        return []
    if ledger_path.is_symlink() or not ledger_path.is_file() or ledger_path.stat().st_size > 2 * 1024 * 1024:
        raise AcquisitionError("ACQUISITION_LEDGER_UNSAFE_OR_TOO_LARGE")
    events: list[dict[str, Any]] = []
    try:
        for line in ledger_path.read_text(encoding="utf-8").splitlines():
            record = json.loads(line)
            if not isinstance(record, dict) or record.get("schema_version") not in (
                "qo.acquisition-attempt.v1", "qo.acquisition-attempt-reservation.v1",
            ):
                raise AcquisitionError("ACQUISITION_LEDGER_INVALID")
            events.append(record)
    except (OSError, UnicodeError, json.JSONDecodeError) as exc:
        raise AcquisitionError("ACQUISITION_LEDGER_INVALID") from exc
    return events


def append_attempt_event(ledger_path: Path, event: dict[str, Any]) -> None:
    if ledger_path.exists() and (ledger_path.is_symlink() or not ledger_path.is_file()):
        raise AcquisitionError("ACQUISITION_LEDGER_UNSAFE")
    ledger_path.parent.mkdir(parents=True, exist_ok=True)
    encoded = (json.dumps(event, sort_keys=True, separators=(",", ":"), allow_nan=False) + "\n").encode("utf-8")
    if ledger_path.exists() and ledger_path.stat().st_size + len(encoded) > 2 * 1024 * 1024:
        raise AcquisitionError("ACQUISITION_LEDGER_SIZE_LIMIT")
    descriptor = os.open(ledger_path, os.O_WRONLY | os.O_CREAT | os.O_APPEND | getattr(os, "O_BINARY", 0), 0o600)
    try:
        with os.fdopen(descriptor, "ab", closefd=False) as output:
            output.write(encoded)
            output.flush()
            os.fsync(output.fileno())
    finally:
        os.close(descriptor)


def _attempt_number(ledger_path: Path, url: str) -> int:
    events = [event for event in load_ledger_events(ledger_path) if event.get("url") == url]
    # Prior campaign events were written after a request and therefore have no
    # reservation_id. New requests reserve durably before contacting the host.
    legacy_completions = sum(
        1 for event in events
        if event.get("schema_version") == "qo.acquisition-attempt.v1"
        and "reservation_id" not in event
    )
    reservations = sum(
        1 for event in events
        if event.get("schema_version") == "qo.acquisition-attempt-reservation.v1"
    )
    return legacy_completions + reservations + 1


def _last_event(ledger_path: Path, url: str) -> dict[str, Any]:
    return next((
        event for event in reversed(load_ledger_events(ledger_path))
        if event.get("url") == url and event.get("schema_version") == "qo.acquisition-attempt.v1"
    ), {})


def _header_int(headers: Any, name: str) -> int | None:
    value = headers.get(name)
    if value is None:
        return None
    try:
        parsed = int(value)
        return parsed if parsed >= 0 else None
    except (TypeError, ValueError):
        return None


def _redirect_target_host(location: str | None) -> str | None:
    if not location:
        return None
    try:
        return urlsplit(location).hostname
    except ValueError:
        return None


def fetch_bounded(
    url: str,
    *,
    max_bytes: int,
    ledger_path: Path = LEDGER_PATH,
    opener: Any | None = None,
    sleep_fn=time.sleep,
) -> FetchResult:
    """Fetch one exact allowlisted URL with durable, campaign-wide attempt bounds."""
    assert_allowed_source_url(url)
    if not 1 <= max_bytes <= MAX_ARCHIVE_BYTES:
        raise AcquisitionError("SOURCE_RESPONSE_LIMIT_INVALID")
    opener = opener or urllib.request.build_opener(RefuseRedirects())

    while True:
        attempt = _attempt_number(ledger_path, url)
        if attempt > MAX_URL_ATTEMPTS:
            raise AcquisitionError("URL_ATTEMPT_BUDGET_EXHAUSTED")
        requested_at = utc_now()
        reservation_id = uuid.uuid4().hex
        append_attempt_event(ledger_path, {
            "schema_version": "qo.acquisition-attempt-reservation.v1",
            "url": url,
            "attempt_number": attempt,
            "reservation_id": reservation_id,
            "requested_at_utc": requested_at,
        })
        request = urllib.request.Request(url, headers={"Accept-Encoding": "identity"}, method="GET")
        try:
            response = opener.open(request, timeout=TIMEOUT_SECONDS)
        except urllib.error.HTTPError as exc:
            status = int(exc.code)
            headers = exc.headers or {}
            location = headers.get("Location")
            retryable = status in (408, 429) or 500 <= status <= 599
            event = {
                "schema_version": "qo.acquisition-attempt.v1",
                "url": url,
                "attempt_number": attempt,
                "reservation_id": reservation_id,
                "requested_at_utc": requested_at,
                "captured_at_utc": utc_now(),
                "http_status": status,
                "effective_url": exc.geturl(),
                "redirects_followed": False,
                "redirect_target_host": _redirect_target_host(location),
                "http_date": headers.get("Date"),
                "last_modified_header": headers.get("Last-Modified"),
                "etag": headers.get("ETag"),
                "content_length": _header_int(headers, "Content-Length"),
                "response_bytes": 0,
                "response_sha256": None,
                "error_code": "SOURCE_REDIRECT_REFUSED" if 300 <= status < 400 else "SOURCE_HTTP_STATUS_INVALID",
            }
            append_attempt_event(ledger_path, event)
            if retryable and attempt < MAX_URL_ATTEMPTS:
                sleep_fn(BACKOFF_SECONDS[min(attempt - 1, len(BACKOFF_SECONDS) - 1)])
                continue
            raise AcquisitionError(event["error_code"]) from exc
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            retryable = True
            event = {
                "schema_version": "qo.acquisition-attempt.v1",
                "url": url,
                "attempt_number": attempt,
                "reservation_id": reservation_id,
                "requested_at_utc": requested_at,
                "captured_at_utc": utc_now(),
                "http_status": None,
                "effective_url": None,
                "redirects_followed": False,
                "redirect_target_host": None,
                "http_date": None,
                "last_modified_header": None,
                "etag": None,
                "content_length": None,
                "response_bytes": None,
                "response_sha256": None,
                "error_code": "SOURCE_NETWORK_ERROR",
            }
            append_attempt_event(ledger_path, event)
            if retryable and attempt < MAX_URL_ATTEMPTS:
                sleep_fn(BACKOFF_SECONDS[min(attempt - 1, len(BACKOFF_SECONDS) - 1)])
                continue
            raise AcquisitionError("SOURCE_NETWORK_ERROR") from exc

        try:
            status = int(response.status)
            effective_url = response.geturl()
            headers = response.headers
            content_length = _header_int(headers, "Content-Length")
            metadata = {
                "http_status": status,
                "effective_url": effective_url,
                "captured_at_utc": None,
                "http_date": headers.get("Date"),
                "last_modified_header": headers.get("Last-Modified"),
                "etag": headers.get("ETag"),
                "content_length": content_length,
                "attempt_count": attempt,
                "redirects_followed": False,
            }
            error_code = None
            body = b""
            if status != 200:
                error_code = "SOURCE_HTTP_STATUS_INVALID"
            elif effective_url != url:
                error_code = "SOURCE_EFFECTIVE_URL_MISMATCH"
            elif content_length is not None and content_length > max_bytes:
                error_code = "SOURCE_RESPONSE_SIZE_LIMIT"
            else:
                body = response.read(max_bytes + 1)
                if len(body) > max_bytes:
                    error_code = "SOURCE_RESPONSE_SIZE_LIMIT"
                elif len(body) == 0:
                    error_code = "SOURCE_RESPONSE_EMPTY"
                elif content_length is not None and len(body) != content_length:
                    error_code = "SOURCE_CONTENT_LENGTH_MISMATCH"
            metadata["captured_at_utc"] = utc_now()
            metadata["response_bytes"] = len(body) if error_code != "SOURCE_RESPONSE_SIZE_LIMIT" else max_bytes + 1
            metadata["response_sha256"] = sha256(body) if body and error_code is None else None
            event = {
                "schema_version": "qo.acquisition-attempt.v1",
                "url": url,
                "attempt_number": attempt,
                "reservation_id": reservation_id,
                "requested_at_utc": requested_at,
                **metadata,
                "error_code": error_code,
            }
            event["reservation_id"] = reservation_id
            append_attempt_event(ledger_path, event)
            if error_code is not None:
                retryable = status in (408, 429) or 500 <= status <= 599
                if retryable and attempt < MAX_URL_ATTEMPTS:
                    sleep_fn(BACKOFF_SECONDS[min(attempt - 1, len(BACKOFF_SECONDS) - 1)])
                    continue
                raise AcquisitionError(error_code)
            return FetchResult(body=body, metadata=metadata)
        finally:
            response.close()


def validate_daily_archive(day: str, archive_bytes: bytes, checksum_bytes: bytes) -> tuple[list[dict], dict, dict]:
    """Apply the accepted bounded ZIP/checksum/CSV validator to one target date."""
    archive_url, checksum_url = source_urls(day)
    assert_allowed_source_url(archive_url)
    assert_allowed_source_url(checksum_url)
    if len(archive_bytes) > MAX_ARCHIVE_BYTES or len(checksum_bytes) > MAX_CHECKSUM_BYTES:
        raise AcquisitionError("SOURCE_RESPONSE_SIZE_LIMIT")
    try:
        csv_bytes, archive_digest = verify_archive(archive_bytes, checksum_bytes, day)
        candles, completeness = parse_klines_csv(csv_bytes, day)
    except IngestError as exc:
        raise AcquisitionError(str(exc)) from exc
    checksum_digest = sha256(checksum_bytes)
    normalized_digest = sha256(canonical_candles_bytes(candles))
    return candles, completeness, {
        "archive_sha256": archive_digest,
        "official_sha256": archive_digest,
        "checksum_file_sha256": checksum_digest,
        "checksum_verified": True,
        "archive_bytes": len(archive_bytes),
        "checksum_file_bytes": len(checksum_bytes),
        "csv_member": f"BTCUSDT-5m-{day}.csv",
        "csv_sha256": sha256(csv_bytes),
        "csv_bytes": len(csv_bytes),
        "normalized_candles_sha256": normalized_digest,
    }


def _write_exclusive(path: Path, content: bytes) -> None:
    descriptor = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL | getattr(os, "O_BINARY", 0), 0o600)
    try:
        with os.fdopen(descriptor, "wb", closefd=False) as output:
            output.write(content)
            output.flush()
            os.fsync(output.fileno())
    finally:
        os.close(descriptor)


def store_verified_pair(day: str, archive_bytes: bytes, checksum_bytes: bytes, raw_root: Path = RAW_DIR) -> tuple[str, str]:
    validate_daily_archive(day, archive_bytes, checksum_bytes)
    raw_root.mkdir(parents=True, exist_ok=True)
    if raw_root.is_symlink() or not raw_root.is_dir():
        raise AcquisitionError("RAW_ROOT_UNSAFE")
    final_dir = raw_root / day
    if final_dir.exists():
        raise AcquisitionError("RAW_DAY_ALREADY_EXISTS")
    if list(raw_root.glob(f".{day}.*.partial")):
        raise AcquisitionError("RAW_DAY_STAGING_EXISTS")
    existing_archive_bytes = 0
    for target_day in target_dates():
        candidate = raw_root / target_day / f"BTCUSDT-5m-{target_day}.zip"
        if candidate.exists():
            if candidate.is_symlink() or not candidate.is_file():
                raise AcquisitionError("RAW_ARCHIVE_PATH_UNSAFE")
            existing_archive_bytes += candidate.stat().st_size
    if existing_archive_bytes + len(archive_bytes) > MAX_TOTAL_ARCHIVE_BYTES:
        raise AcquisitionError("TOTAL_ARCHIVE_STORAGE_LIMIT")
    staging_dir = raw_root / f".{day}.{uuid.uuid4().hex}.partial"
    staging_dir.mkdir()
    archive_name = f"BTCUSDT-5m-{day}.zip"
    checksum_name = archive_name + ".CHECKSUM"
    try:
        _write_exclusive(staging_dir / archive_name, archive_bytes)
        _write_exclusive(staging_dir / checksum_name, checksum_bytes)
        staging_dir.rename(final_dir)
    except Exception:
        for filename in (archive_name, checksum_name):
            candidate = staging_dir / filename
            if candidate.exists() and not candidate.is_symlink() and candidate.is_file():
                candidate.unlink()
        if staging_dir.exists():
            staging_dir.rmdir()
        raise
    return (
        str((final_dir / archive_name).relative_to(ROOT)).replace("\\", "/"),
        str((final_dir / checksum_name).relative_to(ROOT)).replace("\\", "/"),
    )


def classify_source_failure(error: AcquisitionError, *, last_status: int | None = None) -> tuple[str, str]:
    code = str(error)
    if last_status == 404:
        return "MISSING", "SOURCE_FILE_NOT_FOUND"
    if last_status in (401, 403):
        return "BLOCKED", "SOURCE_ACCESS_BLOCKED"
    if (code in ("SOURCE_NETWORK_ERROR", "URL_ATTEMPT_BUDGET_EXHAUSTED", "SOURCE_CONTENT_LENGTH_MISMATCH")
            or last_status in (408, 429) or (last_status is not None and 500 <= last_status <= 599)):
        return "UNKNOWN", code
    return "ERROR", code


def load_existing_day_result(day: str, *, data_dir: Path = DATA_DIR) -> dict[str, Any] | None:
    """Recover a successfully verified day after a process interruption without fetching it again."""
    day_dir = data_dir / "raw" / day
    if not day_dir.exists():
        return None
    archive_name = f"BTCUSDT-5m-{day}.zip"
    checksum_name = archive_name + ".CHECKSUM"
    archive_path = day_dir / archive_name
    checksum_path = day_dir / checksum_name
    if (day_dir.is_symlink() or not day_dir.is_dir() or archive_path.is_symlink() or checksum_path.is_symlink()
            or not archive_path.is_file() or not checksum_path.is_file()):
        raise AcquisitionError("RAW_DAY_PAIR_INCOMPLETE_OR_UNSAFE")
    if sorted(item.name for item in day_dir.iterdir()) != sorted((archive_name, checksum_name)):
        raise AcquisitionError("RAW_DAY_CONTENT_INVALID")
    if archive_path.stat().st_size > MAX_ARCHIVE_BYTES or checksum_path.stat().st_size > MAX_CHECKSUM_BYTES:
        raise AcquisitionError("SOURCE_RESPONSE_SIZE_LIMIT")
    archive_bytes, checksum_bytes = archive_path.read_bytes(), checksum_path.read_bytes()
    candles, completeness, digests = validate_daily_archive(day, archive_bytes, checksum_bytes)
    archive_url, checksum_url = source_urls(day)
    ledger_path = data_dir / "acquisition-ledger.jsonl"
    archive_event = _last_event(ledger_path, archive_url)
    checksum_event = _last_event(ledger_path, checksum_url)
    if (archive_event.get("http_status") != 200 or checksum_event.get("http_status") != 200
            or archive_event.get("response_sha256") != digests["archive_sha256"]
            or checksum_event.get("response_sha256") != digests["checksum_file_sha256"]
            or archive_event.get("effective_url") != archive_url or checksum_event.get("effective_url") != checksum_url):
        raise AcquisitionError("RAW_DAY_PROVENANCE_NOT_IN_LEDGER")
    return {
        "date_utc": day,
        "archive_url": archive_url,
        "checksum_url": checksum_url,
        "source_origin": "ACQUIRED_THIS_CAMPAIGN",
        "archive_captured_at_utc": archive_event.get("captured_at_utc"),
        "checksum_captured_at_utc": checksum_event.get("captured_at_utc"),
        "archive_response": archive_event,
        "checksum_response": checksum_event,
        "archive_storage_path": str(archive_path.relative_to(ROOT)).replace("\\", "/"),
        "checksum_storage_path": str(checksum_path.relative_to(ROOT)).replace("\\", "/"),
        "rows": len(candles),
        "completeness": completeness,
        "normalized_candles_sha256": digests["normalized_candles_sha256"],
        "archive_sha256": digests["archive_sha256"],
        "checksum_file_sha256": digests["checksum_file_sha256"],
        "csv_sha256": digests["csv_sha256"],
        "status": "AVAILABLE" if completeness["complete"] else "PARTIAL",
        "reason_code": None if completeness["complete"] else "SOURCE_COVERAGE_INCOMPLETE",
    }


def acquire_day(day: str, *, opener: Any | None = None, sleep_fn=time.sleep, data_dir: Path = DATA_DIR) -> dict[str, Any]:
    archive_url, checksum_url = source_urls(day)
    ledger_path = data_dir / "acquisition-ledger.jsonl"
    existing = load_existing_day_result(day, data_dir=data_dir)
    if existing is not None:
        return existing
    base = {
        "date_utc": day,
        "archive_url": archive_url,
        "checksum_url": checksum_url,
        "source_origin": "ACQUIRED_THIS_CAMPAIGN",
        "archive_captured_at_utc": None,
        "checksum_captured_at_utc": None,
        "archive_response": None,
        "checksum_response": None,
        "archive_storage_path": None,
        "checksum_storage_path": None,
        "rows": 0,
        "completeness": None,
        "normalized_candles_sha256": None,
        "status": "UNKNOWN",
        "reason_code": None,
    }
    try:
        checksum_fetch = fetch_bounded(checksum_url, max_bytes=MAX_CHECKSUM_BYTES, ledger_path=ledger_path, opener=opener, sleep_fn=sleep_fn)
        base["checksum_captured_at_utc"] = checksum_fetch.metadata["captured_at_utc"]
        base["checksum_response"] = checksum_fetch.metadata
        archive_fetch = fetch_bounded(archive_url, max_bytes=MAX_ARCHIVE_BYTES, ledger_path=ledger_path, opener=opener, sleep_fn=sleep_fn)
        base["archive_captured_at_utc"] = archive_fetch.metadata["captured_at_utc"]
        base["archive_response"] = archive_fetch.metadata
        candles, completeness, digests = validate_daily_archive(day, archive_fetch.body, checksum_fetch.body)
        archive_path, checksum_path = store_verified_pair(day, archive_fetch.body, checksum_fetch.body, data_dir / "raw")
        base.update({
            "archive_storage_path": archive_path,
            "checksum_storage_path": checksum_path,
            "rows": len(candles),
            "completeness": completeness,
            "normalized_candles_sha256": digests["normalized_candles_sha256"],
            "archive_sha256": digests["archive_sha256"],
            "checksum_file_sha256": digests["checksum_file_sha256"],
            "csv_sha256": digests["csv_sha256"],
            "status": "AVAILABLE" if completeness["complete"] else "PARTIAL",
            "reason_code": None if completeness["complete"] else "SOURCE_COVERAGE_INCOMPLETE",
        })
        return base
    except AcquisitionError as exc:
        last_checksum = _last_event(ledger_path, checksum_url)
        last_archive = _last_event(ledger_path, archive_url)
        last_status = (last_archive if last_archive else last_checksum).get("http_status")
        status, reason = classify_source_failure(exc, last_status=last_status)
        base["checksum_response"] = last_checksum or None
        base["archive_response"] = last_archive or None
        base["checksum_captured_at_utc"] = last_checksum.get("captured_at_utc")
        base["archive_captured_at_utc"] = last_archive.get("captured_at_utc")
        base["checksum_attempt_count"] = _attempt_number(ledger_path, checksum_url) - 1
        base["archive_attempt_count"] = _attempt_number(ledger_path, archive_url) - 1
        base["status"], base["reason_code"] = status, reason
        return base


def write_json_atomic(path: Path, value: Any) -> None:
    if path.exists() and (path.is_symlink() or not path.is_file()):
        raise AcquisitionError("CHECKPOINT_PATH_UNSAFE")
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_name(f".{path.name}.{uuid.uuid4().hex}.tmp")
    try:
        with temp.open("x", encoding="utf-8", newline="\n") as output:
            json.dump(value, output, indent=2, ensure_ascii=False, allow_nan=False)
            output.write("\n")
            output.flush()
            os.fsync(output.fileno())
        os.replace(temp, path)
    except Exception:
        if temp.exists() and not temp.is_symlink() and temp.is_file():
            temp.unlink()
        raise


def acquire_missing_days(*, opener: Any | None = None, sleep_fn=time.sleep) -> dict[str, Any]:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    if DATA_DIR.is_symlink() or not DATA_DIR.is_dir():
        raise AcquisitionError("CAMPAIGN_DATA_DIR_UNSAFE")
    identity = uuid.uuid4().hex
    try:
        with LOCK_PATH.open("x", encoding="utf-8") as lock_file:
            lock_file.write(json.dumps({"identity": identity, "pid": os.getpid(), "started_at_utc": utc_now()}))
            lock_file.flush()
            os.fsync(lock_file.fileno())
    except FileExistsError as exc:
        raise AcquisitionError("ACQUISITION_LOCK_EXISTS; inspect the owning process and lock before retrying") from exc

    try:
        existing_results: dict[str, dict[str, Any]] = {}
        if RECEIPT_PATH.exists():
            if RECEIPT_PATH.is_symlink() or not RECEIPT_PATH.is_file():
                raise AcquisitionError("ACQUISITION_RECEIPT_UNSAFE")
            saved = json.loads(RECEIPT_PATH.read_text(encoding="utf-8"))
            if saved.get("schema_version") != "qo.public-market-acquisition-receipt.v1":
                raise AcquisitionError("ACQUISITION_RECEIPT_INVALID")
            existing_results = {item["date_utc"]: item for item in saved.get("results", []) if isinstance(item, dict) and isinstance(item.get("date_utc"), str)}
        for day in target_dates():
            if day in ("2026-09-30", "2026-10-01", "2026-10-02"):
                continue
            result = existing_results.get(day)
            if result and result.get("status") == "BLOCKED":
                continue
            if result and result.get("status") in ("AVAILABLE", "PARTIAL"):
                recovered = load_existing_day_result(day)
                if recovered is None:
                    result = {**result, "status": "BLOCKED", "reason_code": "ACCEPTED_LOCAL_BYTES_MISSING"}
                    existing_results[day] = result
                    write_json_atomic(RECEIPT_PATH, {
                        "schema_version": "qo.public-market-acquisition-receipt.v1",
                        "market": {"venue": "BINANCE", "market_type": "USD-M FUTURES", "symbol": SYMBOL},
                        "resolution": {"interval": INTERVAL, "interval_ms": 300_000},
                        "period": {"start_date_utc": START_DATE.isoformat(), "end_date_utc_inclusive": END_DATE.isoformat()},
                        "authorized_host": HOST,
                        "max_daily_archives": MAX_DAILY_ARCHIVES,
                        "max_retries_per_url": MAX_RETRIES_PER_URL,
                        "updated_at_utc": utc_now(),
                        "results": [existing_results[key] for key in sorted(existing_results)],
                    })
                    continue
                if recovered.get("archive_sha256") != result.get("archive_sha256") or recovered.get("checksum_file_sha256") != result.get("checksum_file_sha256"):
                    raise AcquisitionError("ACCEPTED_LOCAL_BYTES_CHANGED")
                existing_results[day] = recovered
                continue
            recovered = load_existing_day_result(day)
            if recovered is not None:
                existing_results[day] = recovered
                write_json_atomic(RECEIPT_PATH, {
                    "schema_version": "qo.public-market-acquisition-receipt.v1",
                    "market": {"venue": "BINANCE", "market_type": "USD-M FUTURES", "symbol": SYMBOL},
                    "resolution": {"interval": INTERVAL, "interval_ms": 300_000},
                    "period": {"start_date_utc": START_DATE.isoformat(), "end_date_utc_inclusive": END_DATE.isoformat()},
                    "authorized_host": HOST,
                    "max_daily_archives": MAX_DAILY_ARCHIVES,
                    "max_retries_per_url": MAX_RETRIES_PER_URL,
                    "updated_at_utc": utc_now(),
                    "results": [existing_results[key] for key in sorted(existing_results)],
                })
                continue
            existing_results[day] = acquire_day(day, opener=opener, sleep_fn=sleep_fn)
            receipt = {
                "schema_version": "qo.public-market-acquisition-receipt.v1",
                "market": {"venue": "BINANCE", "market_type": "USD-M FUTURES", "symbol": SYMBOL},
                "resolution": {"interval": INTERVAL, "interval_ms": 300_000},
                "period": {"start_date_utc": START_DATE.isoformat(), "end_date_utc_inclusive": END_DATE.isoformat()},
                "authorized_host": HOST,
                "max_daily_archives": MAX_DAILY_ARCHIVES,
                "max_retries_per_url": MAX_RETRIES_PER_URL,
                "updated_at_utc": utc_now(),
                "results": [existing_results[key] for key in sorted(existing_results)],
            }
            write_json_atomic(RECEIPT_PATH, receipt)
            result = existing_results[day]
            print(
                f"{day} {result.get('status')} rows={result.get('rows', 0)} "
                f"checksum_attempts={result.get('checksum_response', {}).get('attempt_count', result.get('checksum_response', {}).get('attempt_number', 0)) if result.get('checksum_response') else 0} "
                f"archive_attempts={result.get('archive_response', {}).get('attempt_count', result.get('archive_response', {}).get('attempt_number', 0)) if result.get('archive_response') else 0} "
                f"reason={result.get('reason_code') or 'NONE'}",
                flush=True,
            )
        final = json.loads(RECEIPT_PATH.read_text(encoding="utf-8")) if RECEIPT_PATH.exists() else {
            "schema_version": "qo.public-market-acquisition-receipt.v1", "results": []
        }
        return final
    finally:
        try:
            lock_value = json.loads(LOCK_PATH.read_text(encoding="utf-8"))
            if lock_value.get("identity") == identity:
                LOCK_PATH.unlink()
        except (OSError, json.JSONDecodeError):
            pass


def main() -> int:
    if sys.argv[1:] != ["--acquire"]:
        print("Usage: py -3 scripts/acquire_public_market_catalog.py --acquire", file=sys.stderr)
        print("Network access is limited to the campaign-approved Binance USD-M BTCUSDT 5m archive host.", file=sys.stderr)
        return 2
    try:
        receipt = acquire_missing_days()
        counts: dict[str, int] = {}
        for item in receipt.get("results", []):
            counts[item.get("status", "UNKNOWN")] = counts.get(item.get("status", "UNKNOWN"), 0) + 1
        summary = {
            "receipt": str(RECEIPT_PATH.relative_to(ROOT)).replace("\\", "/"),
            "ledger": str(LEDGER_PATH.relative_to(ROOT)).replace("\\", "/"),
            "new_date_results": len(receipt.get("results", [])),
            "status_counts": counts,
            "network_host": HOST,
        }
        print(json.dumps(summary, sort_keys=True))
        return 0
    except (AcquisitionError, OSError, ValueError) as exc:
        print("ERROR: " + (str(exc) or type(exc).__name__), file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
