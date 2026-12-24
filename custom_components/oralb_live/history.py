"""Bounded per-brush history and time/pressure scores, independent of HA."""

from __future__ import annotations

from copy import deepcopy
from datetime import datetime, timezone
from math import isfinite
from typing import Any
from uuid import uuid4

from .const import DEFAULT_HISTORY_FALLBACK_SECONDS, DEFAULT_MIN_PRESSURE_COVERAGE

HISTORY_LIMIT = 100
SCHEMA_VERSION = 1
SCORE_VERSION = 3
RecordKey = tuple[int, int, int]


def score(
    duration: int, target: int | None, pressure: dict,
    min_pressure_coverage: int = DEFAULT_MIN_PRESSURE_COVERAGE,
) -> dict:
    """Score target completion times the observed normal-pressure fraction."""
    result = {
        "version": SCORE_VERSION, "value": None, "main_loss": None, "reason": None,
        # Older installed cards read these fields. Both always mean the same score.
        "lower": None, "upper": None,
        "min_pressure_coverage": min_pressure_coverage,
        "provisional": pressure.get("provisional", False),
    }
    if type(target) is not int or target < 1:
        return {**result, "reason": "unknown_target"}
    if reason := pressure.get("reason"):
        return {**result, "reason": reason}
    values = tuple(
        pressure.get(f"{key}_seconds") for key in ("normal", "unknown", "high", "low")
    )
    if any(type(n) not in (int, float) or not isfinite(n) or n < 0 for n in values):
        return {**result, "reason": "invalid_pressure"}
    normal, missing, high, low = (round(n * 1000) for n in values)
    observed = duration * 1000 - missing
    # Each of the four times is independently rounded to a millisecond.
    if normal > observed or abs(normal + high + low - observed) > 2:
        return {**result, "reason": "invalid_pressure"}
    if observed <= 0 or observed * 100 < duration * 1000 * min_pressure_coverage:
        return {**result, "reason": "incomplete_pressure"}
    # Project the measured ratio over gaps without changing the saved
    # pressure times. Round only the final score, with ties rounded up.
    denominator = max(duration, target) * observed
    value = (200 * normal * duration + denominator) // (2 * denominator)
    # All three losses use the same denominator. Missing readings are not
    # themselves a fault and cannot be the reason for an improvement tip.
    losses = {
        "duration": max(0, target - duration) * observed,
        "high_pressure": high * duration,
        "low_pressure": low * duration,
    }
    return {
        **result, "value": value, "lower": value, "upper": value,
        "estimated": missing > 0,
        "main_loss": max(losses, key=losses.get) if value < 100 else None,
    }


def pressure_summary(
    duration: int,
    source: str | None,
    *,
    high: float | None = None,
    low: float | None = None,
    normal: float | None = None,
    reason: str | None = None,
) -> dict:
    """Keep unknown time separate, including the unobserved part of late joins."""
    measured = (high, low, normal)
    invalid = any(
        v is not None and (not isfinite(v) or v < 0) for v in measured
    )
    known = sum(v or 0 for v in measured)
    if invalid or known > duration + 1e-6:
        high = low = normal = None
        known = 0
        reason = "invalid_pressure"
    return {
        "source": source,
        "high_seconds": high,
        "low_seconds": low,
        "normal_seconds": normal,
        "unknown_seconds": round(max(0, duration - known), 3),
        "reason": reason or ("incomplete_pressure" if None in measured else None),
    }


def retained_pressure(parsed: dict, protocol: int, source: str) -> dict:
    """Keep protocol 9 results distinguishable until verified on hardware."""
    duration = parsed["duration"]
    high, low = parsed["high_pressure_time"], parsed["low_pressure_time"]
    if protocol not in (7, 8, 9):
        return pressure_summary(duration, source, reason="unverified_record")
    pressure = pressure_summary(
        duration, source, high=high, low=low, normal=round(duration - high - low, 3)
    )
    pressure["provisional"] = protocol == 9
    return pressure


def new_id() -> str:
    return uuid4().hex


def unavailable(reason: str) -> dict:
    return {"status": "unavailable", "reason": reason, "regions": None}


class SessionHistory:
    """One immutable-by-replacement row per logical session, newest first."""

    def __init__(
        self, fallback_seconds: int = DEFAULT_HISTORY_FALLBACK_SECONDS,
        min_pressure_coverage: int = DEFAULT_MIN_PRESSURE_COVERAGE,
    ) -> None:
        self.min_pressure_coverage = min_pressure_coverage
        self.fallback_seconds = fallback_seconds
        self.revision = 0
        self.rows: dict[str, dict[str, Any]] = {}

    def restore(self, data: Any) -> None:
        """Old stores contain replay identities only. Never synthesize rows."""
        if not isinstance(data, dict) or data.get("schema_version") != SCHEMA_VERSION:
            return
        revision = data.get("revision")
        rows = data.get("sessions")
        if type(revision) is not int or revision < 0 or not isinstance(rows, list):
            return
        valid = []
        for row in rows:
            if not isinstance(row, dict):
                continue
            try:
                start = datetime.fromisoformat(row["start"])
                if (
                    not start.tzinfo or not isinstance(row["id"], str)
                    or type(row["duration_seconds"]) is not int
                    or row["duration_seconds"] <= 0
                    or type(row["revision"]) is not int
                    or not isinstance(row["pressure"], dict)
                    or not isinstance(row["score"], dict)
                    or not isinstance(row["analysis"], dict)
                ):
                    continue
            except (KeyError, ValueError, TypeError):
                continue
            valid.append(row)
        self.revision = revision
        self._replace(valid)

    def _replace(self, rows: list[dict]) -> None:
        rows.sort(key=lambda r: (r["start"], r["id"]), reverse=True)
        self.rows = {r["id"]: r for r in rows[:HISTORY_LIMIT]}

    def snapshot(self) -> dict:
        return {
            "schema_version": SCHEMA_VERSION, "revision": self.revision,
            "sessions": list(self.rows.values()),
        }

    def query(self, limit: int, session_id: str | None = None) -> dict:
        """Do not expose native brush/user IDs or internal matching metadata."""
        rows = list(self.rows.values())[:limit]
        if session_id is not None:
            rows = [self.rows[session_id]] if session_id in self.rows else []
        return {
            **self.snapshot(),
            "sessions": [
                {k: deepcopy(v) for k, v in row.items() if not k.startswith("_")}
                for row in rows
            ],
        }

    def by_key(self, key: RecordKey) -> dict | None:
        return next((r for r in self.rows.values() if r.get("_key") == list(key)), None)

    def local_at(self, start: datetime | None) -> dict | None:
        if start is None:
            return None
        stamp = start.astimezone(timezone.utc).isoformat()
        return next(
            (r for r in self.rows.values() if r["start"] == stamp and not r.get("_key")),
            None,
        )

    def refresh_scores(self) -> None:
        """Apply updated scoring options without replacing brush targets."""
        for row in list(self.rows.values()):
            if (
                row["score"].get("version") != SCORE_VERSION
                or row["score"].get("min_pressure_coverage") != self.min_pressure_coverage
                or not row.get("target_duration_seconds")
                or row.get("target_source") == "fallback"
            ):
                self.save(row["id"])

    def save(self, session_id: str, **fields: Any) -> dict:
        previous = self.rows.get(session_id, {})
        row = {**previous, **fields, "id": session_id}
        # A zero FF29 target or a resumed fragment with no schedule must
        # never erase a target already reported for this same brushing.
        if not row.get("target_duration_seconds") and previous.get("target_duration_seconds"):
            row["target_duration_seconds"] = previous["target_duration_seconds"]
            row["target_source"] = previous.get("target_source")
        if not row.get("target_duration_seconds") or row.get("target_source") == "fallback":
            row["target_duration_seconds"] = self.fallback_seconds
            row["target_source"] = "fallback"
        row["score"] = score(
            row["duration_seconds"], row.get("target_duration_seconds"),
            row["pressure"], self.min_pressure_coverage,
        )
        if self.rows.get(session_id) == row:
            return row
        self.revision += 1
        row["revision"] = self.revision
        self.rows[session_id] = row
        self._replace(list(self.rows.values()))
        return row

    def clear(self) -> None:
        self.rows.clear()
        self.revision += 1
