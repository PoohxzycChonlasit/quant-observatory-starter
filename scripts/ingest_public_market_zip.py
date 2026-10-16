#!/usr/bin/env python3
"""Verify the one authorized Binance USD-M archive and emit its v1 candle contract."""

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
ARCHIVE_NAME = "BTCUSDT-5m-2026-10-01.zip"
CSV_NAME = "BTCUSDT-5m-2026-10-01.csv"
ARCHIVE_PATH = ROOT / "missions" / "QO-PD001" / "data" / "raw" / ARCHIVE_NAME
CHECKSUM_PATH = ARCHIVE_PATH.with_name(ARCHIVE_NAME + ".CHECKSUM")
OUTPUT_PATH = ROOT / "src" / "data" / "public-market" / "btcusdt-5m-2026-10-01.json"
ARCHIVE_URL = (
    "https://data.binance.vision/data/futures/um/daily/klines/"
    "BTCUSDT/5m/BTCUSDT-5m-2026-10-01.zip"
)
CHECKSUM_URL = ARCHIVE_URL + ".CHECKSUM"
HOST = "data.binance.vision"
SOURCE_LAST_MODIFIED_UTC = "2026-10-02T09:20:12.000Z"
TRANSFORM_VERSION = "qo-public-market-ingest/1.0.0"
RESOLUTION_MS = 300_000
MAX_ARCHIVE_BYTES = 5 * 1024 * 1024
MAX_CSV_BYTES = 5 * 1024 * 1024
MAX_ROWS = 2_000
MAX_COMPRESSION_RATIO = 100
EXPECTED_COLUMNS = [
    "open_time", "open", "high", "low", "close", "volume", "close_time",
    "quote_volume", "count", "taker_buy_volume", "taker_buy_quote_volume", "ignore",
]
EXPECTED_START = datetime.combine(date(2026, 10, 1), time.min, tzinfo=timezone.utc)
EXPECTED_END = EXPECTED_START + timedelta(days=1)
EXPECTED_INTERVAL_COUNT = 288
CANDLE_DIGEST_FIELDS = (
    "source_open_time_ms", "source_close_time_ms", "start_utc", "source_close_utc",
    "end_utc_exclusive", "open", "high", "low", "close", "volume",
)
CANDLE_DIGEST_FLOAT_FIELDS = frozenset(("open", "high", "low", "close", "volume"))


class IngestError(ValueError):
    """A fixed, reviewable source or data validation failure."""


def _sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def _canonical_candles_bytes(candles: list[dict]) -> bytes:
    """Encode fixed candle fields and binary64 values for a cross-runtime digest."""
    rows = []
    for candle in candles:
        fields = []
        for field in CANDLE_DIGEST_FIELDS:
            value = candle[field]
            fields.append(struct.pack(">d", value).hex() if field in CANDLE_DIGEST_FLOAT_FIELDS else str(value))
        rows.append("|".join(fields))
    return "\n".join(rows).encode("utf-8")


def _parse_checksum(checksum_bytes: bytes) -> str:
    try:
        checksum_text = checksum_bytes.decode("ascii")
    except UnicodeDecodeError as exc:
        raise IngestError("CHECKSUM_ENCODING_INVALID") from exc
    match = re.fullmatch(r"([0-9a-f]{64})  " + re.escape(ARCHIVE_NAME) + r"\r?\n?", checksum_text)
    if not match:
        raise IngestError("CHECKSUM_FORMAT_OR_FILENAME_INVALID")
    return match.group(1)


def verify_archive(archive_bytes: bytes, checksum_bytes: bytes) -> tuple[bytes, str]:
    """Check bounded archive bytes, official checksum binding, and safe ZIP member shape."""
    if not isinstance(archive_bytes, bytes) or not 1 <= len(archive_bytes) <= MAX_ARCHIVE_BYTES:
        raise IngestError("ARCHIVE_SIZE_INVALID")
    expected_digest = _parse_checksum(checksum_bytes)
    archive_digest = _sha256(archive_bytes)
    if not hmac.compare_digest(archive_digest, expected_digest):
        raise IngestError("OFFICIAL_CHECKSUM_MISMATCH")

    try:
        with zipfile.ZipFile(io.BytesIO(archive_bytes), "r") as archive:
            members = archive.infolist()
            if len(members) != 1:
                raise IngestError("ZIP_MEMBER_COUNT_INVALID")
            member = members[0]
            path = PurePosixPath(member.filename)
            if (member.filename != CSV_NAME or path.is_absolute()
                    or ".." in path.parts or "\\" in member.filename or ":" in member.filename
                    or member.is_dir()):
                raise IngestError("ZIP_MEMBER_PATH_OR_NAME_INVALID")
            file_type = stat.S_IFMT(member.external_attr >> 16)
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


def _decimal(raw: str, field: str) -> Decimal:
    if not raw or raw.strip() != raw:
        raise IngestError("CSV_NUMERIC_FIELD_INVALID:" + field)
    try:
        value = Decimal(raw)
    except InvalidOperation as exc:
        raise IngestError("CSV_NUMERIC_FIELD_INVALID:" + field) from exc
    if not value.is_finite():
        raise IngestError("CSV_NUMERIC_FIELD_INVALID:" + field)
    return value


def _utc(milliseconds: int) -> str:
    instant = datetime(1970, 1, 1, tzinfo=timezone.utc) + timedelta(milliseconds=milliseconds)
    return instant.isoformat(timespec="milliseconds").replace("+00:00", "Z")


def _number(value: Decimal) -> float:
    number = float(value)
    if not math.isfinite(number):
        raise IngestError("CSV_NUMERIC_VALUE_OUT_OF_RANGE")
    return number


def parse_klines_csv(
    csv_bytes: bytes,
    *,
    archive_sha256: str,
    archive_bytes_length: int,
    ingested_at_utc: str,
) -> dict:
    """Validate Binance's twelve-column CSV and map it to half-open UTC candles."""
    if not isinstance(csv_bytes, bytes) or not 1 <= len(csv_bytes) <= MAX_CSV_BYTES:
        raise IngestError("CSV_SIZE_INVALID")
    if not re.fullmatch(r"[0-9a-f]{64}", archive_sha256):
        raise IngestError("ARCHIVE_DIGEST_INVALID")
    if not isinstance(archive_bytes_length, int) or not 1 <= archive_bytes_length <= MAX_ARCHIVE_BYTES:
        raise IngestError("ARCHIVE_SIZE_INVALID")
    try:
        parsed_ingestion = datetime.fromisoformat(ingested_at_utc.replace("Z", "+00:00"))
        if parsed_ingestion.tzinfo is None or parsed_ingestion.utcoffset() != timedelta(0):
            raise ValueError
        ingested_at_utc = parsed_ingestion.astimezone(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")
    except (ValueError, AttributeError) as exc:
        raise IngestError("INGESTION_TIMESTAMP_INVALID") from exc
    try:
        text = csv_bytes.decode("utf-8-sig")
        reader = csv.reader(io.StringIO(text, newline=""), strict=True)
        header = next(reader)
        if header != EXPECTED_COLUMNS:
            raise IngestError("CSV_SCHEMA_INVALID")
        rows: list[dict] = []
        previous_open_ms: int | None = None
        observed_open_times: set[int] = set()
        expected_start_ms = int(EXPECTED_START.timestamp() * 1000)
        expected_end_ms = int(EXPECTED_END.timestamp() * 1000)
        for source_row_number, row in enumerate(reader, start=2):
            if len(rows) >= MAX_ROWS:
                raise IngestError("CSV_ROW_LIMIT_EXCEEDED")
            if len(row) != len(EXPECTED_COLUMNS) or any(value == "" for value in row):
                raise IngestError(f"CSV_ROW_SHAPE_INVALID:{source_row_number}")
            if not re.fullmatch(r"\d+", row[0]) or not re.fullmatch(r"\d+", row[6]) or not re.fullmatch(r"\d+", row[8]):
                raise IngestError(f"CSV_TIMESTAMP_OR_COUNT_INVALID:{source_row_number}")
            open_ms = int(row[0])
            close_ms = int(row[6])
            trade_count = int(row[8])
            if open_ms < expected_start_ms or open_ms >= expected_end_ms or open_ms % RESOLUTION_MS != 0:
                raise IngestError(f"CSV_OPEN_TIME_OUTSIDE_OR_UNALIGNED:{source_row_number}")
            if open_ms in observed_open_times:
                raise IngestError(f"CSV_DUPLICATE_OPEN_TIME:{source_row_number}")
            if previous_open_ms is not None and open_ms <= previous_open_ms:
                raise IngestError(f"CSV_OUT_OF_ORDER:{source_row_number}")
            if close_ms != open_ms + RESOLUTION_MS - 1:
                raise IngestError(f"CSV_CLOSE_TIME_CONVENTION_INVALID:{source_row_number}")
            if trade_count < 0:
                raise IngestError(f"CSV_TRADE_COUNT_INVALID:{source_row_number}")

            opened, high, low, closed, volume = (_decimal(row[index], EXPECTED_COLUMNS[index]) for index in range(1, 6))
            quote_volume = _decimal(row[7], "quote_volume")
            taker_buy_volume = _decimal(row[9], "taker_buy_volume")
            taker_buy_quote_volume = _decimal(row[10], "taker_buy_quote_volume")
            _decimal(row[11], "ignore")
            if min(opened, high, low, closed) <= 0 or min(volume, quote_volume, taker_buy_volume, taker_buy_quote_volume) < 0:
                raise IngestError(f"CSV_VALUE_RANGE_INVALID:{source_row_number}")
            if high < max(opened, closed) or low > min(opened, closed) or high < low:
                raise IngestError(f"CSV_OHLC_INCONSISTENT:{source_row_number}")

            rows.append({
                "source_open_time_ms": open_ms,
                "source_close_time_ms": close_ms,
                "start_utc": _utc(open_ms),
                "source_close_utc": _utc(close_ms),
                "end_utc_exclusive": _utc(open_ms + RESOLUTION_MS),
                "open": _number(opened),
                "high": _number(high),
                "low": _number(low),
                "close": _number(closed),
                "volume": _number(volume),
            })
            observed_open_times.add(open_ms)
            previous_open_ms = open_ms
        if not rows:
            raise IngestError("CSV_NO_DATA_ROWS")
    except IngestError:
        raise
    except (UnicodeDecodeError, csv.Error, StopIteration, OverflowError, OSError) as exc:
        raise IngestError("CSV_PARSE_INVALID") from exc

    expected_times = list(range(expected_start_ms, expected_end_ms, RESOLUTION_MS))
    missing_times = [timestamp for timestamp in expected_times if timestamp not in observed_open_times]
    return {
        "schema_version": "qo.public-market-candles.v1",
        "dataset_kind": "PUBLIC_HISTORICAL_MARKET",
        "source_status": "AVAILABLE",
        "market": {
            "venue": "BINANCE",
            "market_type": "USD-M FUTURES",
            "contract_type": "USD-M",
            "symbol": "BTCUSDT",
        },
        "resolution": {"interval": "5m", "interval_ms": RESOLUTION_MS},
        "period": {
            "start_utc": EXPECTED_START.isoformat(timespec="milliseconds").replace("+00:00", "Z"),
            "end_utc_exclusive": EXPECTED_END.isoformat(timespec="milliseconds").replace("+00:00", "Z"),
        },
        "source": {
            "host": HOST,
            "archive_url": ARCHIVE_URL,
            "checksum_url": CHECKSUM_URL,
            "archive_filename": ARCHIVE_NAME,
            "archive_sha256": archive_sha256,
            "official_sha256": archive_sha256,
            "checksum_verified": True,
            "archive_bytes": archive_bytes_length,
            "csv_member": CSV_NAME,
            "csv_sha256": _sha256(csv_bytes),
            "csv_bytes": len(csv_bytes),
            "archive_last_modified_utc": SOURCE_LAST_MODIFIED_UTC,
            "raw_storage_path": "missions/QO-PD001/data/raw/" + ARCHIVE_NAME,
            "redirects_followed": False,
        },
        "time_semantics": {
            "source_timestamp_unit": "UNIX_MILLISECONDS",
            "source_timezone": "UTC",
            "source_close_convention": "INCLUSIVE_LAST_MILLISECOND",
            "normalized_interval": "HALF_OPEN",
        },
        "completeness": {
            "expected_interval_count": EXPECTED_INTERVAL_COUNT,
            "observed_interval_count": len(rows),
            "missing_intervals_utc": [_utc(timestamp) for timestamp in missing_times],
            "duplicate_count": 0,
            "ordered": True,
            "complete": not missing_times and len(rows) == EXPECTED_INTERVAL_COUNT,
        },
        "ingestion": {
            "ingested_at_utc": ingested_at_utc,
            "transform_version": TRANSFORM_VERSION,
            "normalized_candles_sha256": _sha256(_canonical_candles_bytes(rows)),
        },
        "candles": rows,
    }


def main() -> int:
    try:
        archive_bytes = ARCHIVE_PATH.read_bytes()
        checksum_bytes = CHECKSUM_PATH.read_bytes()
        csv_bytes, archive_digest = verify_archive(archive_bytes, checksum_bytes)
        ingestion_time = datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")
        document = parse_klines_csv(
            csv_bytes,
            archive_sha256=archive_digest,
            archive_bytes_length=len(archive_bytes),
            ingested_at_utc=ingestion_time,
        )
        OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
        OUTPUT_PATH.write_text(json.dumps(document, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print(
            f"PASS: checksum verified; {len(document['candles'])} candles; "
            f"complete={document['completeness']['complete']}; output={OUTPUT_PATH.relative_to(ROOT)}"
        )
        return 0
    except (OSError, IngestError) as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
