"""Versioned session processor interface. No BLE, HA or persistence dependencies."""

from __future__ import annotations

from dataclasses import dataclass
from math import isfinite
from types import MappingProxyType
from typing import Mapping, Protocol

from .capture import Sample, decode_capture

REGIONS = (
    "upper_left", "upper_front", "upper_right",
    "lower_left", "lower_front", "lower_right",
)


@dataclass(frozen=True)
class SessionInput:
    id: str
    revision: int
    protocol: int | None
    firmware: int | None
    duration_ms: int
    target_ms: int | None
    active_intervals: tuple[tuple[int, int], ...]
    motion: tuple[Sample, ...]  # Native gyro XYZ, then accelerometer XYZ
    pressure: tuple[Sample, ...]  # State and optional signed force
    pressure_summary: Mapping
    quality: Mapping
    profile: str | None = None
    device_regions_ms: tuple[int, ...] | None = None
    schema_version: int = 1


@dataclass(frozen=True)
class AnalysisResult:
    status: str
    reason: str | None = None
    source: str | None = None
    regions_ms: tuple[int, ...] | None = None
    out_of_mouth_ms: int = 0
    unknown_ms: int = 0
    intervals: tuple[tuple[int, int, str], ...] = ()
    confidence: float | None = None
    model_version: str | None = None
    schema_version: int = 1


class SessionProcessor(Protocol):
    processor_id: str
    version: str
    input_schema_version: int

    def analyze(self, session: SessionInput) -> AnalysisResult: ...


class SummaryOnly:
    processor_id = "summary_only"
    version = "1"
    input_schema_version = 1

    def analyze(self, session: SessionInput) -> AnalysisResult:
        return AnalysisResult(
            "unavailable", "no_validated_processor" if session.motion else "no_motion"
        )


# Only implementations independently validated for display belong here.
PROCESSORS: dict[str, SessionProcessor] = {"summary_only": SummaryOnly()}


def validate_result(session: SessionInput, result: AnalysisResult) -> dict:
    """Reject fabricated, overlapping or impossible coverage at the boundary."""
    if result.schema_version != 1:
        raise ValueError("Unsupported output schema")
    if result.status in ("unavailable", "failed") and result.reason:
        return {"status": result.status, "reason": result.reason, "regions": None}
    regions = result.regions_ms
    if result.status != "ok" or not result.source or not regions or len(regions) != 6:
        raise ValueError("Incomplete analysis")
    durations = (*regions, result.out_of_mouth_ms, result.unknown_ms)
    if any(type(n) is not int or n < 0 for n in durations) or sum(durations) != session.duration_ms:
        raise ValueError("Invalid dwell times")
    if result.confidence is not None and (
        not isfinite(result.confidence) or not 0 <= result.confidence <= 1
    ):
        raise ValueError("Invalid confidence")
    labels = (*REGIONS, "out_of_mouth", "unknown")
    totals = dict.fromkeys(labels, 0)
    previous = 0
    for start, end, label in result.intervals:
        if (
            type(start) is not int or type(end) is not int or label not in totals
            or not previous <= start < end
            or not any(a <= start < end <= b for a, b in session.active_intervals)
        ):
            raise ValueError("Invalid analysis interval")
        totals[label] += end - start
        previous = end
    if result.intervals and tuple(totals.values()) != durations:
        raise ValueError("Inconsistent intervals")
    return {
        "status": "ok", "source": result.source, "model_version": result.model_version,
        "regions": {label: ms / 1000 for label, ms in zip(REGIONS, regions)},
        "out_of_mouth_seconds": result.out_of_mouth_ms / 1000,
        "unknown_seconds": result.unknown_ms / 1000, "confidence": result.confidence,
    }


def analyze_capture(raw: dict, row: dict, processor: SessionProcessor) -> tuple[dict, dict]:
    """Run on a worker, with only versioned data crossing the boundary."""
    if raw["schema_version"] != 1 or processor.input_schema_version != 1:
        raise ValueError("Unsupported input schema")
    decoded = decode_capture(raw)
    quality = decoded.quality
    session = SessionInput(
        id=row["id"], revision=row["revision"], protocol=raw["protocol"],
        firmware=raw["firmware"], duration_ms=raw["duration_ms"],
        target_ms=(row.get("target_duration_seconds") or 0) * 1000 or None,
        active_intervals=tuple((a, b) for a, b in raw["intervals"]),
        motion=decoded.motion, pressure=decoded.pressure,
        pressure_summary=MappingProxyType(row["pressure"]),
        quality=MappingProxyType({
            k: MappingProxyType(v) if isinstance(v, dict) else v for k, v in quality.items()
        }),
        profile=row.get("profile"),
    )
    result = processor.analyze(session)
    analysis = validate_result(session, result)
    analysis.update(
        processor_id=processor.processor_id, processor_version=processor.version,
        input_revision=session.revision, schema_version=result.schema_version,
    )
    return quality, analysis
