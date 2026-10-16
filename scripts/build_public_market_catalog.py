#!/usr/bin/env python3
"""Build a fixed 30-day catalog from verified retained archive bytes only."""

from __future__ import annotations

import hashlib
import json
import os
import sys
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

if __package__:
    from .acquire_public_market_catalog import (
        AcquisitionError,
        DATA_DIR,
        LEDGER_PATH,
        HOST,
        MAX_ARCHIVE_BYTES,
        MAX_CHECKSUM_BYTES,
        MAX_DAILY_ARCHIVES,
        RAW_DIR,
        START_DATE,
        END_DATE,
        SYMBOL,
        INTERVAL,
        source_urls,
        target_dates,
        load_ledger_events,
        validate_daily_archive,
    )
    from .ingest_public_market_multiday import (
        IngestError,
        canonical_candles_bytes,
        parse_http_date,
        sha256,
    )
else:
    from acquire_public_market_catalog import (
        AcquisitionError,
        DATA_DIR,
        LEDGER_PATH,
        HOST,
        MAX_ARCHIVE_BYTES,
        MAX_CHECKSUM_BYTES,
        MAX_DAILY_ARCHIVES,
        RAW_DIR,
        START_DATE,
        END_DATE,
        SYMBOL,
        INTERVAL,
        source_urls,
        target_dates,
        load_ledger_events,
        validate_daily_archive,
    )
    from ingest_public_market_multiday import (
        IngestError,
        canonical_candles_bytes,
        parse_http_date,
        sha256,
    )


CATALOG_PATH = DATA_DIR / "catalog.json"
NORMALIZED_DIR = DATA_DIR / "normalized"
BUILD_RECEIPT_PATH = DATA_DIR / "catalog-build-receipt.json"
ACQUISITION_RECEIPT_PATH = DATA_DIR / "acquisition-receipt.json"
ACCEPTED_MULTIDAY_PATH = Path(__file__).resolve().parents[1] / "src" / "data" / "public-market" / "btcusdt-5m-2026-09-30--2026-10-02.json"
ACCEPTED_NORMALIZED_SHA256 = "8996cf1c50c31dba4a1e06e818b340322d957a0969134f39bef687a79c49a8ab"
TRANSFORM_VERSION = "qo-public-market-catalog-ingest/1.0.0"
CATALOG_SCHEMA = "qo.public-market-catalog.v1"
DAY_SCHEMA = "qo.public-market-catalog-day.v1"
INTERVAL_MS = 300_000
EXPECTED_ROWS_PER_DAY = 288


class CatalogBuildError(ValueError):
    """A local source, provenance, or output-integrity failure."""


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def iso_time(milliseconds: int) -> str:
    return (datetime(1970, 1, 1, tzinfo=timezone.utc) + timedelta(milliseconds=milliseconds)).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def expected_times(day: str) -> list[int]:
    start = datetime.fromisoformat(day).replace(tzinfo=timezone.utc)
    first = int(start.timestamp() * 1000)
    return list(range(first, first + 86_400_000, INTERVAL_MS))


def missing_intervals(day: str, candles: list[dict[str, Any]]) -> list[str]:
    present = {item["source_open_time_ms"] for item in candles}
    return [iso_time(timestamp) for timestamp in expected_times(day) if timestamp not in present]


def _read_fixed_file(path: Path, *, limit: int) -> bytes:
    try:
        if path.is_symlink() or not path.is_file() or path.stat().st_size > limit:
            raise CatalogBuildError("FIXED_SOURCE_FILE_UNSAFE_OR_TOO_LARGE")
        resolved = path.resolve(strict=True)
        if resolved != path.absolute():
            raise CatalogBuildError("FIXED_SOURCE_PATH_CHANGED")
        content = path.read_bytes()
        if len(content) > limit:
            raise CatalogBuildError("FIXED_SOURCE_FILE_TOO_LARGE")
        return content
    except OSError as exc:
        raise CatalogBuildError("FIXED_SOURCE_FILE_UNAVAILABLE") from exc


def _atomic_immutable_write(path: Path, content: bytes) -> None:
    if path.exists():
        if path.is_symlink() or not path.is_file() or _read_fixed_file(path, limit=len(content) + 1) != content:
            raise CatalogBuildError("OUTPUT_ALREADY_EXISTS_WITH_DIFFERENT_BYTES")
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.parent.is_symlink() or not path.parent.is_dir():
        raise CatalogBuildError("OUTPUT_DIRECTORY_UNSAFE")
    temporary = path.with_name(f".{path.name}.{uuid.uuid4().hex}.tmp")
    try:
        descriptor = os.open(temporary, os.O_WRONLY | os.O_CREAT | os.O_EXCL | getattr(os, "O_BINARY", 0), 0o600)
        with os.fdopen(descriptor, "wb") as output:
            output.write(content)
            output.flush()
            os.fsync(output.fileno())
        if path.exists():
            raise CatalogBuildError("OUTPUT_PATH_APPEARED_DURING_WRITE")
        temporary.rename(path)
    except Exception:
        if temporary.exists() and not temporary.is_symlink() and temporary.is_file():
            temporary.unlink()
        raise


def _load_build_time() -> str:
    if BUILD_RECEIPT_PATH.exists():
        try:
            value = json.loads(_read_fixed_file(BUILD_RECEIPT_PATH, limit=4_096).decode("utf-8"))
        except (UnicodeError, json.JSONDecodeError) as exc:
            raise CatalogBuildError("CATALOG_BUILD_RECEIPT_INVALID") from exc
        if (not isinstance(value, dict) or value.get("schema_version") != "qo.public-market-catalog-build.v1"
                or not isinstance(value.get("cataloged_at_utc"), str)):
            raise CatalogBuildError("CATALOG_BUILD_RECEIPT_INVALID")
        return value["cataloged_at_utc"]
    value = {"schema_version": "qo.public-market-catalog-build.v1", "cataloged_at_utc": utc_now()}
    _atomic_immutable_write(BUILD_RECEIPT_PATH, (json.dumps(value, sort_keys=True, indent=2) + "\n").encode("utf-8"))
    return value["cataloged_at_utc"]


def _source_base(day: str) -> dict[str, Any]:
    archive_url, checksum_url = source_urls(day)
    archive_filename = f"BTCUSDT-5m-{day}.zip"
    return {
        "host": HOST,
        "archive_url": archive_url,
        "checksum_url": checksum_url,
        "archive_filename": archive_filename,
        "checksum_filename": archive_filename + ".CHECKSUM",
        "archive_sha256": None,
        "official_sha256": None,
        "checksum_file_sha256": None,
        "checksum_verified": False,
        "archive_bytes": None,
        "checksum_file_bytes": None,
        "csv_member": None,
        "csv_sha256": None,
        "csv_bytes": None,
        "archive_last_modified_header": None,
        "archive_last_modified_utc": None,
        "checksum_last_modified_header": None,
        "checksum_last_modified_utc": None,
        "metadata_observed_at_utc": None,
        "archive_etag": None,
        "checksum_etag": None,
        "archive_http_date": None,
        "checksum_http_date": None,
        "archive_http_status": None,
        "checksum_http_status": None,
        "archive_effective_url": None,
        "checksum_effective_url": None,
        "archive_response_sha256": None,
        "checksum_response_sha256": None,
        "raw_archive_path": None,
        "raw_checksum_path": None,
        "redirects_followed": False,
    }


def _capture_source_fields(source: dict[str, Any], archive_response: dict[str, Any], checksum_response: dict[str, Any]) -> None:
    for prefix, response in (("archive", archive_response), ("checksum", checksum_response)):
        if not isinstance(response, dict):
            continue
        source[f"{prefix}_http_status"] = response.get("http_status")
        source[f"{prefix}_effective_url"] = response.get("effective_url")
        source[f"{prefix}_http_date"] = response.get("http_date")
        source[f"{prefix}_last_modified_header"] = response.get("last_modified_header")
        raw_last_modified = response.get("last_modified_header")
        if raw_last_modified:
            try:
                source[f"{prefix}_last_modified_utc"] = parse_http_date(raw_last_modified)
            except IngestError as exc:
                raise CatalogBuildError("SOURCE_LAST_MODIFIED_INVALID") from exc
        source[f"{prefix}_etag"] = response.get("etag")
        source[f"{prefix}_response_sha256"] = response.get("response_sha256")


def _canonical_utc(value: Any) -> bool:
    if not isinstance(value, str):
        return False
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return False
    return (parsed.tzinfo is not None
            and parsed.astimezone(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z") == value)


def _ledger_success_event(ledger_events: list[dict[str, Any]], url: str, response: dict[str, Any]) -> dict[str, Any]:
    attempt_number = response.get("attempt_count", response.get("attempt_number"))
    candidates = [
        event for event in ledger_events
        if event.get("schema_version") == "qo.acquisition-attempt.v1"
        and event.get("url") == url
        and event.get("attempt_number") == attempt_number
        and event.get("http_status") == 200
        and event.get("error_code") is None
        and event.get("redirects_followed") is False
        and event.get("effective_url") == url
        and event.get("response_sha256") == response.get("response_sha256")
        and event.get("captured_at_utc") == response.get("captured_at_utc")
    ]
    if len(candidates) != 1 or not isinstance(attempt_number, int) or not 1 <= attempt_number <= 3:
        raise CatalogBuildError("ACQUISITION_LEDGER_RESPONSE_MISMATCH")
    return candidates[0]


def _available_day_from_new_acquisition(
    day: str,
    acquisition: dict[str, Any],
    ledger_events: list[dict[str, Any]],
) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    source = _source_base(day)
    archive_url, checksum_url = source_urls(day)
    expected_archive = f"missions/QO-AC001/data/raw/{day}/BTCUSDT-5m-{day}.zip"
    expected_checksum = expected_archive + ".CHECKSUM"
    if acquisition.get("archive_storage_path") != expected_archive or acquisition.get("checksum_storage_path") != expected_checksum:
        raise CatalogBuildError("ACQUISITION_STORAGE_PATH_INVALID")
    archive_path = Path(__file__).resolve().parents[1] / expected_archive
    checksum_path = Path(__file__).resolve().parents[1] / expected_checksum
    archive_bytes = _read_fixed_file(archive_path, limit=MAX_ARCHIVE_BYTES)
    checksum_bytes = _read_fixed_file(checksum_path, limit=MAX_CHECKSUM_BYTES)
    archive_response = acquisition.get("archive_response")
    checksum_response = acquisition.get("checksum_response")
    if (not isinstance(archive_response, dict) or not isinstance(checksum_response, dict)
            or archive_response.get("http_status") != 200 or checksum_response.get("http_status") != 200
            or archive_response.get("effective_url") != archive_url or checksum_response.get("effective_url") != checksum_url
            or archive_response.get("response_sha256") != sha256(archive_bytes)
            or checksum_response.get("response_sha256") != sha256(checksum_bytes)
            or archive_response.get("redirects_followed") is not False
            or checksum_response.get("redirects_followed") is not False):
        raise CatalogBuildError("ACQUISITION_RESPONSE_PROVENANCE_INVALID")
    ledger_responses = []
    for url, response in ((archive_url, archive_response), (checksum_url, checksum_response)):
        if not _canonical_utc(response.get("captured_at_utc")):
            raise CatalogBuildError("ACQUISITION_CAPTURE_TIME_INVALID")
        ledger_event = _ledger_success_event(ledger_events, url, response)
        for key in (
            "http_status", "effective_url", "captured_at_utc", "http_date",
            "last_modified_header", "etag", "content_length", "response_bytes",
            "response_sha256", "redirects_followed",
        ):
            if response.get(key) != ledger_event.get(key):
                raise CatalogBuildError("ACQUISITION_LEDGER_RESPONSE_MISMATCH")
        ledger_responses.append(ledger_event)
    if (acquisition.get("archive_captured_at_utc") != archive_response.get("captured_at_utc")
            or acquisition.get("checksum_captured_at_utc") != checksum_response.get("captured_at_utc")):
        raise CatalogBuildError("ACQUISITION_CAPTURE_TIME_MISMATCH")
    candles, completeness, digests = validate_daily_archive(day, archive_bytes, checksum_bytes)
    if (acquisition.get("archive_sha256") != digests["archive_sha256"]
            or acquisition.get("checksum_file_sha256") != digests["checksum_file_sha256"]
            or acquisition.get("csv_sha256") != digests["csv_sha256"]
            or acquisition.get("normalized_candles_sha256") != digests["normalized_candles_sha256"]
            or acquisition.get("rows") != len(candles)
            or acquisition.get("completeness") != completeness):
        raise CatalogBuildError("ACQUISITION_RECEIPT_DATA_MISMATCH")
    _capture_source_fields(source, ledger_responses[0], ledger_responses[1])
    source.update({
        "archive_sha256": digests["archive_sha256"],
        "official_sha256": digests["official_sha256"],
        "checksum_file_sha256": digests["checksum_file_sha256"],
        "checksum_verified": True,
        "archive_bytes": len(archive_bytes),
        "checksum_file_bytes": len(checksum_bytes),
        "csv_member": digests["csv_member"],
        "csv_sha256": digests["csv_sha256"],
        "csv_bytes": digests["csv_bytes"],
        "raw_archive_path": expected_archive,
        "raw_checksum_path": expected_checksum,
    })
    acquisition_entry = {
        "source_origin": "ACQUIRED_THIS_CAMPAIGN",
        "archive_captured_at_utc": acquisition.get("archive_captured_at_utc"),
        "checksum_captured_at_utc": acquisition.get("checksum_captured_at_utc"),
        "archive_attempt_count": ledger_responses[0].get("attempt_number"),
        "checksum_attempt_count": ledger_responses[1].get("attempt_number"),
        "capture_time_for_accepted_v1_archive": None,
    }
    capture_times = [value for value in (acquisition_entry["archive_captured_at_utc"], acquisition_entry["checksum_captured_at_utc"]) if isinstance(value, str)]
    source["metadata_observed_at_utc"] = max(capture_times) if capture_times else None
    return (source, acquisition_entry, completeness, digests), candles


def _accepted_day(day: str, old_document: dict[str, Any]) -> tuple[dict[str, Any], dict[str, Any], dict[str, Any], list[dict[str, Any]]]:
    day_entry = next((item for item in old_document["days"] if item.get("date_utc") == day), None)
    if not isinstance(day_entry, dict):
        raise CatalogBuildError("ACCEPTED_DAY_MANIFEST_MISSING")
    source_old = day_entry["source"]
    expected_path = f"missions/QO-PD001/data/raw/BTCUSDT-5m-{day}.zip" if day == "2026-10-01" else f"missions/QO-MD002/data/raw/BTCUSDT-5m-{day}.zip"
    if source_old.get("raw_storage_path") != expected_path:
        raise CatalogBuildError("ACCEPTED_RAW_PATH_INVALID")
    repo_root = Path(__file__).resolve().parents[1]
    archive_path = repo_root / expected_path
    checksum_path = repo_root / (expected_path + ".CHECKSUM")
    archive_bytes = _read_fixed_file(archive_path, limit=MAX_ARCHIVE_BYTES)
    checksum_bytes = _read_fixed_file(checksum_path, limit=MAX_CHECKSUM_BYTES)
    candles, completeness, digests = validate_daily_archive(day, archive_bytes, checksum_bytes)
    if (source_old.get("archive_sha256") != digests["archive_sha256"]
            or source_old.get("official_sha256") != digests["official_sha256"]
            or source_old.get("checksum_file_sha256") != digests["checksum_file_sha256"]
            or source_old.get("csv_sha256") != digests["csv_sha256"]
            or day_entry["ingestion"].get("normalized_candles_sha256") != digests["normalized_candles_sha256"]
            or day_entry.get("completeness") != completeness):
        raise CatalogBuildError("ACCEPTED_DAY_SOURCE_MISMATCH")
    source = _source_base(day)
    source.update({
        "archive_sha256": digests["archive_sha256"],
        "official_sha256": digests["official_sha256"],
        "checksum_file_sha256": digests["checksum_file_sha256"],
        "checksum_verified": True,
        "archive_bytes": len(archive_bytes),
        "checksum_file_bytes": len(checksum_bytes),
        "csv_member": digests["csv_member"],
        "csv_sha256": digests["csv_sha256"],
        "csv_bytes": digests["csv_bytes"],
        "archive_last_modified_utc": source_old.get("archive_last_modified_utc"),
        "checksum_last_modified_utc": source_old.get("checksum_last_modified_utc"),
        "metadata_observed_at_utc": source_old.get("metadata_observed_at_utc"),
        "archive_etag": source_old.get("archive_etag"),
        "checksum_etag": source_old.get("checksum_etag"),
        "archive_http_date": source_old.get("http_date"),
        "archive_http_status": source_old.get("archive_http_status"),
        "checksum_http_status": source_old.get("checksum_http_status"),
        "archive_effective_url": source_old.get("archive_effective_url"),
        "checksum_effective_url": source_old.get("checksum_effective_url"),
        "raw_archive_path": expected_path,
        "raw_checksum_path": expected_path + ".CHECKSUM",
        "redirects_followed": source_old.get("redirects_followed"),
    })
    acquisition_old = day_entry["acquisition"]
    acquisition = {
        "source_origin": "EXISTING_ACCEPTED",
        "archive_captured_at_utc": acquisition_old.get("archive_captured_at_utc"),
        "checksum_captured_at_utc": acquisition_old.get("checksum_captured_at_utc"),
        "archive_attempt_count": None,
        "checksum_attempt_count": None,
        "capture_time_for_accepted_v1_archive": "UNKNOWN" if day == "2026-10-01" else None,
    }
    if (day == "2026-10-01" and (acquisition["archive_captured_at_utc"] is not None
            or acquisition["checksum_captured_at_utc"] is not None)):
        raise CatalogBuildError("ACCEPTED_V1_CAPTURE_TIME_MUST_REMAIN_UNKNOWN")
    ingestion = {
        "ingested_at_utc": day_entry["ingestion"].get("ingested_at_utc"),
        "transform_version": day_entry["ingestion"].get("transform_version"),
        "normalized_candles_sha256": digests["normalized_candles_sha256"],
    }
    return (source, acquisition, completeness, ingestion), candles


def _missing_day(day: str, result: dict[str, Any], cataloged_at: str) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    status = result.get("status")
    if status not in ("MISSING", "UNKNOWN", "BLOCKED", "ERROR"):
        raise CatalogBuildError("UNAVAILABLE_ACQUISITION_STATUS_INVALID")
    source = _source_base(day)
    archive_response = result.get("archive_response")
    checksum_response = result.get("checksum_response")
    if isinstance(archive_response, dict) or isinstance(checksum_response, dict):
        _capture_source_fields(source, archive_response, checksum_response)
    archive_path = result.get("archive_storage_path")
    checksum_path = result.get("checksum_storage_path")
    if archive_path is not None or checksum_path is not None:
        raise CatalogBuildError("UNVERIFIED_SOURCE_BYTES_MUST_NOT_BE_INDEXED")
    expected = expected_times(day)
    completeness = {
        "expected_interval_count": EXPECTED_ROWS_PER_DAY,
        "observed_interval_count": 0,
        "missing_intervals_utc": [iso_time(timestamp) for timestamp in expected],
        "duplicate_count": 0,
        "ordered": True,
        "complete": False,
    }
    entry = {
        "date_utc": day,
        "status": status,
        "reason_code": result.get("reason_code") or "SOURCE_NOT_AVAILABLE",
        "source": source,
        "acquisition": {
            "source_origin": "NOT_AVAILABLE",
            "archive_captured_at_utc": result.get("archive_captured_at_utc"),
            "checksum_captured_at_utc": result.get("checksum_captured_at_utc"),
            "archive_attempt_count": result.get("archive_attempt_count"),
            "checksum_attempt_count": result.get("checksum_attempt_count"),
            "capture_time_for_accepted_v1_archive": None,
        },
        "completeness": completeness,
        "ingestion": {
            "ingested_at_utc": cataloged_at,
            "transform_version": TRANSFORM_VERSION,
            "normalized_candles_sha256": None,
            "day_data_path": None,
            "day_data_sha256": None,
        },
    }
    observed_times = [value for value in (
        result.get("archive_captured_at_utc"), result.get("checksum_captured_at_utc"),
    ) if isinstance(value, str)]
    source["metadata_observed_at_utc"] = max(observed_times) if observed_times else None
    return entry, []


def _write_json_bytes(value: Any) -> bytes:
    return (json.dumps(value, indent=2, ensure_ascii=False, allow_nan=False) + "\n").encode("utf-8")


def _write_immutable_json(path: Path, value: Any) -> bytes:
    body = _write_json_bytes(value)
    _atomic_immutable_write(path, body)
    return body


def build_catalog() -> dict[str, Any]:
    if (DATA_DIR.is_symlink() or not DATA_DIR.is_dir()
            or CATALOG_PATH.is_symlink()):
        raise CatalogBuildError("CAMPAIGN_DATA_ROOT_UNSAFE")
    cataloged_at = _load_build_time()
    try:
        old_document = json.loads(_read_fixed_file(ACCEPTED_MULTIDAY_PATH, limit=5 * 1024 * 1024).decode("utf-8"))
        if sha256(canonical_candles_bytes(old_document.get("candles", []))) != ACCEPTED_NORMALIZED_SHA256:
            raise CatalogBuildError("ACCEPTED_MULTIDAY_DIGEST_MISMATCH")
    except (UnicodeError, json.JSONDecodeError, TypeError, KeyError) as exc:
        raise CatalogBuildError("ACCEPTED_MULTIDAY_DOCUMENT_INVALID") from exc

    try:
        acquisition_receipt = json.loads(_read_fixed_file(ACQUISITION_RECEIPT_PATH, limit=2 * 1024 * 1024).decode("utf-8"))
    except (UnicodeError, json.JSONDecodeError) as exc:
        raise CatalogBuildError("ACQUISITION_RECEIPT_INVALID") from exc
    if (not isinstance(acquisition_receipt, dict)
            or acquisition_receipt.get("schema_version") != "qo.public-market-acquisition-receipt.v1"
            or acquisition_receipt.get("authorized_host") != HOST
            or acquisition_receipt.get("max_daily_archives") != MAX_DAILY_ARCHIVES
            or acquisition_receipt.get("max_retries_per_url") != 2):
        raise CatalogBuildError("ACQUISITION_RECEIPT_SCOPE_INVALID")
    acquisition_by_day = {item.get("date_utc"): item for item in acquisition_receipt.get("results", []) if isinstance(item, dict)}
    ledger_events = load_ledger_events(LEDGER_PATH)

    days: list[dict[str, Any]] = []
    all_candles: list[dict[str, Any]] = []
    for day in target_dates():
        if day in ("2026-09-30", "2026-10-01", "2026-10-02"):
            (source, acquisition, completeness, source_ingestion), candles = _accepted_day(day, old_document)
            ingested_at = source_ingestion["ingested_at_utc"]
            transform_version = source_ingestion["transform_version"]
            normalized_digest = source_ingestion["normalized_candles_sha256"]
            status = "AVAILABLE" if completeness["complete"] else "PARTIAL"
            reason_code = None if completeness["complete"] else "SOURCE_COVERAGE_INCOMPLETE"
        else:
            result = acquisition_by_day.get(day)
            if not isinstance(result, dict):
                raise CatalogBuildError("ACQUISITION_RESULT_MISSING")
            if result.get("status") in ("AVAILABLE", "PARTIAL"):
                (source, acquisition, completeness, digests), candles = _available_day_from_new_acquisition(day, result, ledger_events)
                ingested_at = cataloged_at
                transform_version = TRANSFORM_VERSION
                normalized_digest = digests["normalized_candles_sha256"]
                status = "AVAILABLE" if completeness["complete"] else "PARTIAL"
                if result.get("status") != status:
                    raise CatalogBuildError("ACQUISITION_COMPLETENESS_STATUS_MISMATCH")
                reason_code = None if completeness["complete"] else "SOURCE_COVERAGE_INCOMPLETE"
            else:
                missing, candles = _missing_day(day, result, cataloged_at)
                days.append(missing)
                continue

        expected = expected_times(day)
        present = {item["source_open_time_ms"] for item in candles}
        day_missing = [iso_time(timestamp) for timestamp in expected if timestamp not in present]
        day_manifest = {
            "date_utc": day,
            "status": status,
            "reason_code": reason_code,
            "source": source,
            "acquisition": acquisition,
            "completeness": completeness,
            "ingestion": {
                "ingested_at_utc": ingested_at,
                "transform_version": transform_version,
                "normalized_candles_sha256": normalized_digest,
                "day_data_path": None,
                "day_data_sha256": None,
            },
        }
        if day_missing != completeness["missing_intervals_utc"]:
            raise CatalogBuildError("DAY_MISSING_INTERVALS_INCONSISTENT")
        if candles:
            day_document = {
                "schema_version": DAY_SCHEMA,
                "dataset_id": "binance-usdm-btcusdt-5m-2026-09-15--2026-10-14",
                "date_utc": day,
                "source_archive_sha256": source["archive_sha256"],
                "source_checksum_sha256": source["checksum_file_sha256"],
                "normalized_candles_sha256": normalized_digest,
                "candles": candles,
            }
            day_bytes = _write_json_bytes(day_document)
            day_path_rel = f"missions/QO-AC001/data/normalized/{day}.json"
            _atomic_immutable_write(DATA_DIR / "normalized" / f"{day}.json", day_bytes)
            day_manifest["ingestion"]["day_data_path"] = day_path_rel
            day_manifest["ingestion"]["day_data_sha256"] = sha256(day_bytes)
            all_candles.extend(candles)
        days.append(day_manifest)

    if len(days) != MAX_DAILY_ARCHIVES:
        raise CatalogBuildError("CATALOG_DATE_COUNT_INVALID")
    all_candles.sort(key=lambda item: item["source_open_time_ms"])
    previous = None
    for candle in all_candles:
        opened = candle["source_open_time_ms"]
        if previous is not None and opened <= previous:
            raise CatalogBuildError("CATALOG_CANDLE_ORDER_OR_DUPLICATE_INVALID")
        previous = opened

    expected_total = MAX_DAILY_ARCHIVES * EXPECTED_ROWS_PER_DAY
    missing_days = [item["date_utc"] for item in days if item["completeness"]["observed_interval_count"] == 0]
    incomplete_days = [item["date_utc"] for item in days if not item["completeness"]["complete"]]
    missing_count = sum(len(item["completeness"]["missing_intervals_utc"]) for item in days)
    complete = not incomplete_days and len(all_candles) == expected_total
    catalog = {
        "schema_version": CATALOG_SCHEMA,
        "dataset_id": "binance-usdm-btcusdt-5m-2026-09-15--2026-10-14",
        "dataset_kind": "PUBLIC_HISTORICAL_MARKET_CATALOG",
        "source_status": "AVAILABLE" if complete else "PARTIAL",
        "market": {"venue": "BINANCE", "market_type": "USD-M FUTURES", "contract_type": "USD-M", "symbol": SYMBOL},
        "resolution": {"interval": INTERVAL, "interval_ms": INTERVAL_MS},
        "period": {"start_utc": f"{START_DATE.isoformat()}T00:00:00.000Z", "end_utc_exclusive": f"{(END_DATE + timedelta(days=1)).isoformat()}T00:00:00.000Z"},
        "source_policy": {
            "host": HOST,
            "path_prefix": "/data/futures/um/daily/klines/BTCUSDT/5m/",
            "maximum_daily_archives": MAX_DAILY_ARCHIVES,
            "maximum_archive_bytes": MAX_ARCHIVE_BYTES,
            "maximum_extracted_bytes": 5 * 1024 * 1024,
            "maximum_rows_per_archive": 2_000,
            "maximum_total_archive_bytes": MAX_DAILY_ARCHIVES * MAX_ARCHIVE_BYTES,
            "redirects_to_other_hosts_allowed": False,
            "license": "CC BY-NC-SA 4.0",
            "use_scope": "ATTRIBUTED_LOCAL_NONCOMMERCIAL_RESEARCH",
        },
        "time_semantics": {
            "source_timestamp_unit": "UNIX_MILLISECONDS",
            "source_timezone": "UTC",
            "source_close_convention": "INCLUSIVE_LAST_MILLISECOND",
            "normalized_interval": "HALF_OPEN",
        },
        "days": days,
        "completeness": {
            "expected_interval_count": expected_total,
            "observed_interval_count": len(all_candles),
            "missing_day_dates_utc": missing_days,
            "incomplete_day_dates_utc": incomplete_days,
            "missing_interval_count": missing_count,
            "duplicate_count": 0,
            "ordered": True,
            "complete": complete,
        },
        "ingestion": {
            "cataloged_at_utc": cataloged_at,
            "transform_version": TRANSFORM_VERSION,
            "normalized_candles_sha256": sha256(canonical_candles_bytes(all_candles)),
        },
    }
    _atomic_immutable_write(CATALOG_PATH, _write_json_bytes(catalog))
    return {
        "catalog_path": str(CATALOG_PATH.relative_to(Path(__file__).resolve().parents[1])).replace("\\", "/"),
        "source_status": catalog["source_status"],
        "days": len(days),
        "complete_days": sum(1 for item in days if item["completeness"]["complete"]),
        "observed_rows": len(all_candles),
        "missing_intervals": missing_count,
        "normalized_candles_sha256": catalog["ingestion"]["normalized_candles_sha256"],
    }


def main() -> int:
    try:
        print(json.dumps(build_catalog(), sort_keys=True))
        return 0
    except (AcquisitionError, CatalogBuildError, IngestError, OSError, ValueError, KeyError, TypeError) as exc:
        print("ERROR: " + (str(exc) or type(exc).__name__), file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
