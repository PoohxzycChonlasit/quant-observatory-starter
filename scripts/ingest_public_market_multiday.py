#!/usr/bin/env python3
"""Build the fixed, local three-day Binance market artifact from retained bytes."""

from __future__ import annotations

import csv
import hashlib
import hmac
import io
import json
import math
import re
import stat
import struct
import sys
import zipfile
from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal, InvalidOperation
from pathlib import Path, PurePosixPath


ROOT = Path(__file__).resolve().parents[1]
RAW_DIR = ROOT / "missions" / "QO-MD002" / "data" / "raw"
RECEIPT_PATH = ROOT / "missions" / "QO-MD002" / "data" / "acquisition-receipt.json"
OLD_RAW_DIR = ROOT / "missions" / "QO-PD001" / "data" / "raw"
OLD_DATA_PATH = ROOT / "src" / "data" / "public-market" / "btcusdt-5m-2026-10-01.json"
OUTPUT_PATH = ROOT / "src" / "data" / "public-market" / "btcusdt-5m-2026-09-30--2026-10-02.json"

DATES = ("2026-09-30", "2026-10-01", "2026-10-02")
HOST = "data.binance.vision"
BASE_URL = f"https://{HOST}/data/futures/um/daily/klines/BTCUSDT/5m/"
INTERVAL_MS = 300_000
EXPECTED_ROWS_PER_DAY = 288
MAX_ARCHIVE_BYTES = 5 * 1024 * 1024
MAX_CHECKSUM_BYTES = 4_096
MAX_CSV_BYTES = 5 * 1024 * 1024
MAX_ROWS_PER_DAY = 2_000
MAX_COMPRESSION_RATIO = 100
TRANSFORM_VERSION = "qo-public-market-multiday-ingest/1.0.0"
EXPECTED_COLUMNS = [
    "open_time", "open", "high", "low", "close", "volume", "close_time",
    "quote_volume", "count", "taker_buy_volume", "taker_buy_quote_volume", "ignore",
]
CANDLE_FIELDS = (
    "source_open_time_ms", "source_close_time_ms", "start_utc", "source_close_utc",
    "end_utc_exclusive", "open", "high", "low", "close", "volume",
)
CANDLE_FLOAT_FIELDS = frozenset(("open", "high", "low", "close", "volume"))

# Captured input digests pin the exact raw artifacts used for this fixed mission.
SOURCE_PINS = {
    "2026-09-30": {
        "archive_sha256": "07fe062df71b841bbc022c0ecd8d0496ac53bb5099c82ab9df199ee1374b1afe",
        "checksum_file_sha256": "1204cdd1d153eda6abfecd867642c2b17230f000ffaa9916f1d4b98b34a35b4d",
        "csv_sha256": "e97e88df8fc5846644883db897defbedc80e57d71cf3843859bcb54c2b3b94ca",
        "archive_bytes": 13_729,
        "checksum_file_bytes": 92,
        "csv_bytes": 33_726,
        "archive_last_modified_utc": "2026-10-01T09:37:24.000Z",
        "checksum_last_modified_utc": "2026-10-01T09:37:24.000Z",
        "archive_etag": '"d82618e790989c07eca28eb4f790d18c"',
        "checksum_etag": '"f43bb693b923c3ca6961606c8f89ccb4"',
    },
    "2026-10-01": {
        "archive_sha256": "10cd0734819af381d7cd032c84ba4a9a080a57bba1f97e8e71d45a16f27b067e",
        "checksum_file_sha256": "684be13388dea631957e8685b2afda5e0b0be566f0c3c38ae57dd33960a88961",
        "csv_sha256": "77f4af057831db20ac57bfc50fee3c73a63d0b474d21c89e08d51ec1f2588243",
        "archive_bytes": 13_773,
        "checksum_file_bytes": 92,
        "csv_bytes": 33_753,
        "archive_last_modified_utc": "2026-10-02T09:20:12.000Z",
        "checksum_last_modified_utc": "2026-10-02T09:20:12.000Z",
        "archive_etag": "6fd2b4e7fa2fd75de70166612ac5a90c",
        "checksum_etag": "d5e6112ab18ba68ad1b576f9c131ee44",
    },
    "2026-10-02": {
        "archive_sha256": "2a492563746eba6c3689b90c00a081bfce3ceab86a06493e80f22c4d55e8c7ea",
        "checksum_file_sha256": "08a44ce37d64a18ebe83ee1b7eb5e1307314134c4b9b509227dddea5ba0bf3e1",
        "csv_sha256": "14dc88dd66d78f44b73daa9243d62e35d539ace64d26adb0ba4b32aefb599c73",
        "archive_bytes": 14_036,
        "checksum_file_bytes": 92,
        "csv_bytes": 33_990,
        "archive_last_modified_utc": "2026-10-03T08:50:51.000Z",
        "checksum_last_modified_utc": "2026-10-03T08:50:51.000Z",
        "archive_etag": '"4470ee3ea3fc955bfcbbc57fd634a465"',
        "checksum_etag": '"2b44abc8541b8f84718bc463ede5aa99"',
    },
}


class IngestError(ValueError):
    """A fixed, reviewable source or data validation failure."""


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def canonical_candles_bytes(candles: list[dict]) -> bytes:
    rows = []
    for candle in candles:
        fields = []
        for field in CANDLE_FIELDS:
            value = candle[field]
            fields.append(struct.pack(">d", value).hex() if field in CANDLE_FLOAT_FIELDS else str(value))
        rows.append("|".join(fields))
    return "\n".join(rows).encode("utf-8")


def utc_iso(milliseconds: int) -> str:
    instant = datetime(1970, 1, 1, tzinfo=timezone.utc) + timedelta(milliseconds=milliseconds)
    return instant.isoformat(timespec="milliseconds").replace("+00:00", "Z")


def canonical_time(value: str | None) -> bool:
    if value is None:
        return False
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
        return parsed.tzinfo is not None and parsed.utcoffset() == timedelta(0)
    except (ValueError, AttributeError):
        return False


def parse_http_date(value: str) -> str:
    try:
        parsed = datetime.strptime(value, "%a, %d %b %Y %H:%M:%S GMT").replace(tzinfo=timezone.utc)
    except ValueError as exc:
        raise IngestError("SOURCE_LAST_MODIFIED_INVALID") from exc
    return parsed.isoformat(timespec="milliseconds").replace("+00:00", "Z")


def expected_times(day: str) -> list[int]:
    day_start = datetime.combine(date.fromisoformat(day), time.min, tzinfo=timezone.utc)
    start_ms = int(day_start.timestamp() * 1000)
    return list(range(start_ms, start_ms + 86_400_000, INTERVAL_MS))


def parse_checksum(checksum_bytes: bytes, archive_name: str) -> str:
    if not 1 <= len(checksum_bytes) <= MAX_CHECKSUM_BYTES:
        raise IngestError("CHECKSUM_SIZE_INVALID")
    try:
        checksum_text = checksum_bytes.decode("ascii")
    except UnicodeDecodeError as exc:
        raise IngestError("CHECKSUM_ENCODING_INVALID") from exc
    match = re.fullmatch(r"([0-9a-f]{64})  " + re.escape(archive_name) + r"\r?\n?", checksum_text)
    if not match:
        raise IngestError("CHECKSUM_FORMAT_OR_FILENAME_INVALID")
    return match.group(1)


def verify_archive(archive_bytes: bytes, checksum_bytes: bytes, day: str) -> tuple[bytes, str]:
    archive_name = f"BTCUSDT-5m-{day}.zip"
    csv_name = f"BTCUSDT-5m-{day}.csv"
    if not 1 <= len(archive_bytes) <= MAX_ARCHIVE_BYTES:
        raise IngestError("ARCHIVE_SIZE_INVALID")
    expected_digest = parse_checksum(checksum_bytes, archive_name)
    archive_digest = sha256(archive_bytes)
    if not hmac.compare_digest(archive_digest, expected_digest):
        raise IngestError("OFFICIAL_CHECKSUM_MISMATCH")
    try:
        with zipfile.ZipFile(io.BytesIO(archive_bytes), "r") as archive:
            members = archive.infolist()
            if len(members) != 1:
                raise IngestError("ZIP_MEMBER_COUNT_INVALID")
            member = members[0]
            path = PurePosixPath(member.filename)
            file_type = stat.S_IFMT(member.external_attr >> 16)
            if (member.filename != csv_name or path.is_absolute() or ".." in path.parts
                    or "\\" in member.filename or ":" in member.filename or member.is_dir()):
                raise IngestError("ZIP_MEMBER_PATH_OR_NAME_INVALID")
            if file_type not in (0, stat.S_IFREG):
                raise IngestError("ZIP_MEMBER_TYPE_INVALID")
            if member.flag_bits & 0x1:
                raise IngestError("ZIP_ENCRYPTED_MEMBER_NOT_ALLOWED")
            if member.compress_type not in (zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED):
                raise IngestError("ZIP_COMPRESSION_UNSUPPORTED")
            if not 1 <= member.file_size <= MAX_CSV_BYTES or not 1 <= member.compress_size <= MAX_ARCHIVE_BYTES:
                raise IngestError("ZIP_EXPANSION_SIZE_INVALID")
            if member.file_size / member.compress_size > MAX_COMPRESSION_RATIO:
                raise IngestError("ZIP_COMPRESSION_RATIO_INVALID")
            if archive.testzip() is not None:
                raise IngestError("ZIP_CRC_INVALID")
            with archive.open(member, "r") as source:
                csv_bytes = source.read(MAX_CSV_BYTES + 1)
            if len(csv_bytes) != member.file_size or len(csv_bytes) > MAX_CSV_BYTES:
                raise IngestError("ZIP_MEMBER_READ_SIZE_INVALID")
            return csv_bytes, archive_digest
    except IngestError:
        raise
    except (OSError, RuntimeError, zipfile.BadZipFile, EOFError) as exc:
        raise IngestError("ZIP_INVALID") from exc


def decimal_value(raw: str, field: str) -> Decimal:
    if not raw or raw.strip() != raw:
        raise IngestError("CSV_NUMERIC_FIELD_INVALID:" + field)
    try:
        value = Decimal(raw)
    except InvalidOperation as exc:
        raise IngestError("CSV_NUMERIC_FIELD_INVALID:" + field) from exc
    if not value.is_finite():
        raise IngestError("CSV_NUMERIC_FIELD_INVALID:" + field)
    return value


def parse_klines_csv(csv_bytes: bytes, day: str) -> tuple[list[dict], dict]:
    if not 1 <= len(csv_bytes) <= MAX_CSV_BYTES:
        raise IngestError("CSV_SIZE_INVALID")
    expected = expected_times(day)
    start_ms = expected[0]
    end_ms = expected[-1] + INTERVAL_MS
    rows: list[dict] = []
    observed: set[int] = set()
    previous: int | None = None
    try:
        text = csv_bytes.decode("utf-8-sig")
        reader = csv.reader(io.StringIO(text, newline=""), strict=True)
        if next(reader) != EXPECTED_COLUMNS:
            raise IngestError("CSV_SCHEMA_INVALID")
        for row_number, row in enumerate(reader, start=2):
            if len(rows) >= MAX_ROWS_PER_DAY:
                raise IngestError("CSV_ROW_LIMIT_EXCEEDED")
            if len(row) != len(EXPECTED_COLUMNS) or any(value == "" for value in row):
                raise IngestError(f"CSV_ROW_SHAPE_INVALID:{row_number}")
            if not re.fullmatch(r"\d+", row[0]) or not re.fullmatch(r"\d+", row[6]) or not re.fullmatch(r"\d+", row[8]):
                raise IngestError(f"CSV_TIMESTAMP_OR_COUNT_INVALID:{row_number}")
            open_ms, close_ms, trade_count = int(row[0]), int(row[6]), int(row[8])
            if open_ms < start_ms or open_ms >= end_ms or open_ms % INTERVAL_MS:
                raise IngestError(f"CSV_OPEN_TIME_OUTSIDE_OR_UNALIGNED:{row_number}")
            if open_ms in observed:
                raise IngestError(f"CSV_DUPLICATE_OPEN_TIME:{row_number}")
            if previous is not None and open_ms <= previous:
                raise IngestError(f"CSV_OUT_OF_ORDER:{row_number}")
            if close_ms != open_ms + INTERVAL_MS - 1:
                raise IngestError(f"CSV_CLOSE_TIME_CONVENTION_INVALID:{row_number}")
            if trade_count < 0:
                raise IngestError(f"CSV_TRADE_COUNT_INVALID:{row_number}")

            opened, high, low, closed, volume = (
                decimal_value(row[index], EXPECTED_COLUMNS[index]) for index in range(1, 6)
            )
            quote_volume = decimal_value(row[7], "quote_volume")
            taker_buy_volume = decimal_value(row[9], "taker_buy_volume")
            taker_buy_quote_volume = decimal_value(row[10], "taker_buy_quote_volume")
            decimal_value(row[11], "ignore")
            if min(opened, high, low, closed) <= 0 or min(volume, quote_volume, taker_buy_volume, taker_buy_quote_volume) < 0:
                raise IngestError(f"CSV_VALUE_RANGE_INVALID:{row_number}")
            if high < max(opened, closed) or low > min(opened, closed) or high < low:
                raise IngestError(f"CSV_OHLC_INCONSISTENT:{row_number}")
            converted = [float(value) for value in (opened, high, low, closed, volume)]
            if not all(math.isfinite(value) for value in converted):
                raise IngestError("CSV_NUMERIC_VALUE_OUT_OF_RANGE")

            rows.append({
                "source_open_time_ms": open_ms,
                "source_close_time_ms": close_ms,
                "start_utc": utc_iso(open_ms),
                "source_close_utc": utc_iso(close_ms),
                "end_utc_exclusive": utc_iso(open_ms + INTERVAL_MS),
                "open": converted[0],
                "high": converted[1],
                "low": converted[2],
                "close": converted[3],
                "volume": converted[4],
            })
            observed.add(open_ms)
            previous = open_ms
    except IngestError:
        raise
    except (UnicodeDecodeError, csv.Error, StopIteration, OverflowError, OSError) as exc:
        raise IngestError("CSV_PARSE_INVALID") from exc
    if not rows:
        raise IngestError("CSV_NO_DATA_ROWS")
    missing = [utc_iso(timestamp) for timestamp in expected if timestamp not in observed]
    completeness = {
        "expected_interval_count": EXPECTED_ROWS_PER_DAY,
        "observed_interval_count": len(rows),
        "missing_intervals_utc": missing,
        "duplicate_count": 0,
        "ordered": True,
        "complete": not missing and len(rows) == EXPECTED_ROWS_PER_DAY,
    }
    return rows, completeness


def receipt_for(receipt: dict, day: str, kind: str) -> dict:
    found = [item for item in receipt.get("results", []) if item.get("date_utc") == day and item.get("kind") == kind]
    if len(found) != 1:
        raise IngestError("ACQUISITION_RECEIPT_ENTRY_INVALID:" + day + ":" + kind)
    item = found[0]
    filename = f"BTCUSDT-5m-{day}.zip" + (".CHECKSUM" if kind == "checksum" else "")
    expected_url = BASE_URL + f"BTCUSDT-5m-{day}.zip" + (".CHECKSUM" if kind == "checksum" else "")
    if (item.get("filename") != filename or item.get("url") != expected_url
            or item.get("status") != "HTTP_200" or item.get("effective_url") != expected_url
            or item.get("redirects_followed") is not False
            or item.get("attempt_count") not in (1, 2, 3)
            or not canonical_time(item.get("captured_at_utc"))):
        raise IngestError("ACQUISITION_RECEIPT_INVALID:" + day + ":" + kind)
    return item


def source_template(day: str, ingested_at_utc: str) -> tuple[dict, list[dict]]:
    archive_name = f"BTCUSDT-5m-{day}.zip"
    checksum_name = archive_name + ".CHECKSUM"
    source_url = BASE_URL + archive_name
    checksum_url = source_url + ".CHECKSUM"
    pin = SOURCE_PINS[day]

    if day == "2026-10-01":
        document = json.loads(OLD_DATA_PATH.read_text(encoding="utf-8"))
        if (document.get("schema_version") != "qo.public-market-candles.v1"
                or document.get("source_status") != "AVAILABLE"
                or document.get("source", {}).get("archive_url") != source_url
                or document.get("source", {}).get("checksum_url") != checksum_url
                or document.get("source", {}).get("archive_sha256") != pin["archive_sha256"]
                or document.get("source", {}).get("csv_sha256") != pin["csv_sha256"]
                or len(document.get("candles", [])) != EXPECTED_ROWS_PER_DAY):
            raise IngestError("ACCEPTED_V1_SOURCE_CONTRACT_INVALID")
        candles = document["candles"]
        if sha256(canonical_candles_bytes(candles)) != document["ingestion"]["normalized_candles_sha256"]:
            raise IngestError("ACCEPTED_V1_NORMALIZED_DIGEST_INVALID")
        checksum_bytes = (OLD_RAW_DIR / checksum_name).read_bytes()
        archive_bytes = (OLD_RAW_DIR / archive_name).read_bytes()
        if (len(archive_bytes) != pin["archive_bytes"] or sha256(archive_bytes) != pin["archive_sha256"]
                or len(checksum_bytes) != pin["checksum_file_bytes"]
                or sha256(checksum_bytes) != pin["checksum_file_sha256"]
                or parse_checksum(checksum_bytes, archive_name) != pin["archive_sha256"]):
            raise IngestError("ACCEPTED_V1_RAW_EVIDENCE_INVALID")
        archive_etag = pin["archive_etag"]
        checksum_etag = pin["checksum_etag"]
        archive_capture = None
        checksum_capture = None
        metadata_observed_at = "2026-10-16T10:03:13.000Z"
        http_date = None
        source_last_modified = document["source"]["archive_last_modified_utc"]
        checksum_last_modified = pin["checksum_last_modified_utc"]
        source_ingested_at = document["ingestion"]["ingested_at_utc"]
        archive_status = checksum_status = 200
        archive_effective_url = source_url
        checksum_effective_url = checksum_url
        source_storage_path = document["source"]["raw_storage_path"]
        csv_bytes = pin["csv_bytes"]
        checksum_verified = document["source"]["checksum_verified"] is True
    else:
        archive_response = receipt_for(json.loads(RECEIPT_PATH.read_text(encoding="utf-8")), day, "archive")
        checksum_response = receipt_for(json.loads(RECEIPT_PATH.read_text(encoding="utf-8")), day, "checksum")
        archive_path = RAW_DIR / archive_name
        checksum_path = RAW_DIR / checksum_name
        archive_bytes = archive_path.read_bytes()
        checksum_bytes = checksum_path.read_bytes()
        if (len(archive_bytes) != pin["archive_bytes"] or len(checksum_bytes) != pin["checksum_file_bytes"]
                or sha256(archive_bytes) != pin["archive_sha256"]
                or sha256(checksum_bytes) != pin["checksum_file_sha256"]):
            raise IngestError("CAPTURED_SOURCE_DIGEST_CHANGED:" + day)
        csv_member, archive_digest = verify_archive(archive_bytes, checksum_bytes, day)
        if archive_digest != pin["archive_sha256"] or sha256(csv_member) != pin["csv_sha256"] or len(csv_member) != pin["csv_bytes"]:
            raise IngestError("CAPTURED_CSV_EVIDENCE_CHANGED:" + day)
        candles, completeness = parse_klines_csv(csv_member, day)
        if not completeness["complete"]:
            # The source rows remain real but an incomplete series is not emitted as an accepted bundle.
            raise IngestError("SOURCE_COVERAGE_INCOMPLETE:" + day)
        archive_etag = archive_response.get("etag")
        checksum_etag = checksum_response.get("etag")
        archive_capture = archive_response["captured_at_utc"]
        checksum_capture = checksum_response["captured_at_utc"]
        metadata_observed_at = archive_capture
        http_date = archive_response.get("http_date")
        source_last_modified = parse_http_date(archive_response["last_modified"])
        checksum_last_modified = parse_http_date(checksum_response["last_modified"])
        source_ingested_at = ingested_at_utc
        archive_status = checksum_status = 200
        archive_effective_url = archive_response["effective_url"]
        checksum_effective_url = checksum_response["effective_url"]
        source_storage_path = f"missions/QO-MD002/data/raw/{archive_name}"
        csv_bytes = len(csv_member)
        checksum_verified = True

    if day == "2026-10-01":
        # The accepted v1 document remains the canonical normalized source for its day.
        candles = document["candles"]
        completeness = document["completeness"]
    day_digest = sha256(canonical_candles_bytes(candles))
    if day == "2026-10-01" and day_digest != "e3b1971428cb65e7bb512e0aa631fc92cf4715fac765a67827e49e598a853edb":
        raise IngestError("ACCEPTED_V1_NORMALIZED_DIGEST_INVALID")

    manifest = {
        "date_utc": day,
        "status": "AVAILABLE",
        "source": {
            "host": HOST,
            "archive_url": source_url,
            "checksum_url": checksum_url,
            "archive_filename": archive_name,
            "archive_sha256": pin["archive_sha256"],
            "official_sha256": pin["archive_sha256"],
            "checksum_file_sha256": pin["checksum_file_sha256"],
            "checksum_verified": checksum_verified,
            "archive_bytes": pin["archive_bytes"],
            "checksum_file_bytes": pin["checksum_file_bytes"],
            "csv_member": f"BTCUSDT-5m-{day}.csv",
            "csv_sha256": pin["csv_sha256"],
            "csv_bytes": csv_bytes,
            "archive_last_modified_utc": source_last_modified,
            "checksum_last_modified_utc": checksum_last_modified,
            "archive_etag": archive_etag,
            "checksum_etag": checksum_etag,
            "metadata_observed_at_utc": metadata_observed_at,
            "http_date": http_date,
            "archive_http_status": archive_status,
            "checksum_http_status": checksum_status,
            "archive_effective_url": archive_effective_url,
            "checksum_effective_url": checksum_effective_url,
            "raw_storage_path": source_storage_path,
            "redirects_followed": False,
        },
        "acquisition": {
            "archive_captured_at_utc": archive_capture,
            "checksum_captured_at_utc": checksum_capture,
            "capture_time_for_accepted_v1_archive": "UNKNOWN" if day == "2026-10-01" else None,
        },
        "completeness": completeness,
        "ingestion": {
            "ingested_at_utc": source_ingested_at,
            "transform_version": "qo-public-market-ingest/1.0.0" if day == "2026-10-01" else TRANSFORM_VERSION,
            "normalized_candles_sha256": day_digest,
        },
    }
    if (len(archive_bytes) != pin["archive_bytes"] or len(checksum_bytes) != pin["checksum_file_bytes"]
            or len(candles) != completeness["observed_interval_count"]):
        raise IngestError("DAY_MANIFEST_COUNTS_INVALID:" + day)
    return manifest, candles


def build_multiday_document(ingested_at_utc: str | None = None) -> dict:
    if ingested_at_utc is None:
        ingested_at_utc = datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")
    if not canonical_time(ingested_at_utc):
        raise IngestError("INGESTION_TIMESTAMP_INVALID")
    receipt = json.loads(RECEIPT_PATH.read_text(encoding="utf-8"))
    day_manifests = []
    candles = []
    for day in DATES:
        manifest, day_candles = source_template(day, ingested_at_utc)
        day_manifests.append(manifest)
        candles.extend(day_candles)

    if len(candles) > 2_000:
        raise IngestError("MULTIDAY_ROW_LIMIT_EXCEEDED")
    previous = None
    for candle in candles:
        opened = candle["source_open_time_ms"]
        if previous is not None and opened <= previous:
            raise IngestError("MULTIDAY_CANDLE_ORDER_INVALID")
        previous = opened
    start_ms = expected_times(DATES[0])[0]
    end_ms = expected_times(DATES[-1])[-1] + INTERVAL_MS
    expected = list(range(start_ms, end_ms, INTERVAL_MS))
    present = {candle["source_open_time_ms"] for candle in candles}
    missing = [utc_iso(timestamp) for timestamp in expected if timestamp not in present]
    per_day_counts = [item["completeness"]["observed_interval_count"] for item in day_manifests]
    if per_day_counts != [EXPECTED_ROWS_PER_DAY] * len(DATES):
        raise IngestError("MULTIDAY_SOURCE_ROW_COUNTS_INVALID")
    for left, right in zip(candles, candles[1:]):
        if right["source_open_time_ms"] - left["source_open_time_ms"] != INTERVAL_MS:
            raise IngestError("MULTIDAY_SOURCE_GAP_INVALID")

    return {
        "schema_version": "qo.public-market-multiday.v1",
        "dataset_kind": "PUBLIC_HISTORICAL_MARKET",
        "source_status": "AVAILABLE",
        "market": {
            "venue": "BINANCE",
            "market_type": "USD-M FUTURES",
            "contract_type": "USD-M",
            "symbol": "BTCUSDT",
        },
        "resolution": {"interval": "5m", "interval_ms": INTERVAL_MS},
        "period": {
            "start_utc": "2026-09-30T00:00:00.000Z",
            "end_utc_exclusive": "2026-10-03T00:00:00.000Z",
        },
        "time_semantics": {
            "source_timestamp_unit": "UNIX_MILLISECONDS",
            "source_timezone": "UTC",
            "source_close_convention": "INCLUSIVE_LAST_MILLISECOND",
            "normalized_interval": "HALF_OPEN",
        },
        "days": day_manifests,
        "completeness": {
            "expected_interval_count": len(expected),
            "observed_interval_count": len(candles),
            "missing_intervals_utc": missing,
            "duplicate_count": 0,
            "ordered": True,
            "complete": not missing and len(candles) == len(expected),
        },
        "ingestion": {
            "ingested_at_utc": ingested_at_utc,
            "transform_version": TRANSFORM_VERSION,
            "normalized_candles_sha256": sha256(canonical_candles_bytes(candles)),
        },
        "candles": candles,
    }


def main() -> int:
    try:
        if OUTPUT_PATH.exists():
            raise IngestError("MULTIDAY_OUTPUT_ALREADY_EXISTS")
        document = build_multiday_document()
        OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
        with OUTPUT_PATH.open("x", encoding="utf-8", newline="\n") as output:
            json.dump(document, output, indent=2, ensure_ascii=False, allow_nan=False)
            output.write("\n")
        summary = {
            "output": str(OUTPUT_PATH.relative_to(ROOT)),
            "source_status": document["source_status"],
            "dates": DATES,
            "daily_rows": [day["completeness"]["observed_interval_count"] for day in document["days"]],
            "combined_rows": len(document["candles"]),
            "complete": document["completeness"]["complete"],
            "normalized_candles_sha256": document["ingestion"]["normalized_candles_sha256"],
            "per_day_digests": [day["ingestion"]["normalized_candles_sha256"] for day in document["days"]],
        }
        print(json.dumps(summary, sort_keys=True))
        return 0
    except (OSError, IngestError, KeyError, TypeError, ValueError) as exc:
        print("ERROR: " + (str(exc) or type(exc).__name__), file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
