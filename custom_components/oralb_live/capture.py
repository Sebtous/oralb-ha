"""Bounded local samples. Never forward raw notifications through HA state."""

from __future__ import annotations

from dataclasses import dataclass, field
from statistics import median

from .const import DATA_SOURCE_ADVERTISEMENT, DATA_SOURCE_CHARGER, DATA_SOURCE_DIRECT
from .history import new_id, pressure_summary
from .protocol import parse_comino_sensor_snapshot, parse_pressure_sample

MAX_PACKETS = 30_000
MAX_FRAGMENTS = 128
# Fail closed on a prolonged silent connection. Direct FF0B is expected
# every ~40ms. Bridge reads are sparse and are never scored as direct.
DIRECT_MAX_HOLD = 0.2
BRIDGE_MAX_HOLD = 1.5


@dataclass
class SessionCapture:
    """Track coverage even with raw capture off. Retain packets only by opt-in."""

    start: float
    enabled: bool = False
    id: str = field(default_factory=new_id)
    intervals: list[tuple[float, float]] = field(default_factory=list)
    packets: list[tuple[float, str, bytes]] = field(default_factory=list)
    dropped: int = 0
    pauses: int = 0
    low: float = 0
    normal: float = 0
    high: float = 0
    longest_high: float = 0
    _high_run: float = 0
    _passive_high: float | None = None
    sources: set[str] = field(default_factory=set)
    direct_issue: str | None = None
    _previous: tuple[float, str, float] | None = None

    def append(self, at: float, name: str, payload: bytes | bytearray) -> None:
        if not self.enabled:
            return
        if len(self.packets) >= MAX_PACKETS or len(payload) > 64:
            self.dropped += 1
            return
        self.packets.append((at, name, bytes(payload)))

    def _advance(self, at: float) -> None:
        if self._previous is None:
            return
        last, state, hold = self._previous
        seconds = min(max(0.0, at - last), hold)
        if state == "low":
            self.low += seconds
        elif state == "normal":
            self.normal += seconds
        elif state == "high":
            self.high += seconds
            self._high_run += seconds
            self.longest_high = max(self.longest_high, self._high_run)
        elif state == "passive_high":
            self._passive_high = (self._passive_high or 0) + seconds
        if state != "high" or at - last > hold:
            self._high_run = 0

    def observe(self, at: float, state: str, source: str | None) -> None:
        self._advance(at)
        self._previous = None
        if source == DATA_SOURCE_ADVERTISEMENT:
            # A clear high bit says nothing about low versus normal. Keep
            # this lower bound separate from three-state observations.
            if self._passive_high is None:
                self._passive_high = 0
            if state == "high":
                self._previous = at, "passive_high", BRIDGE_MAX_HOLD
        elif source in (DATA_SOURCE_DIRECT, DATA_SOURCE_CHARGER) and state in ("low", "normal", "high"):
            self.sources.add(source)
            hold = DIRECT_MAX_HOLD if source == DATA_SOURCE_DIRECT else BRIDGE_MAX_HOLD
            self._previous = at, state, hold
        if self._previous is None or self._previous[1] != "high":
            self._high_run = 0

    def finish(self, at: float) -> None:
        self._advance(at)
        self._previous = None
        self._high_run = 0
        if self.enabled and at > self.start:
            if len(self.intervals) < MAX_FRAGMENTS:
                self.intervals.append((self.start, at))
            else:
                self.dropped += 1

    def interrupt(self, at: float) -> None:
        """Break device clock continuity on disconnect without adding a pause."""
        self.finish(at)
        self.start = at

    def resume(self, previous: SessionCapture) -> None:
        """Combine fragments without attributing motor-off time to pressure."""
        self.id = previous.id
        self.pauses = previous.pauses + 1
        self.sources.update(previous.sources)
        self.direct_issue = self.direct_issue or previous.direct_issue
        self.low += previous.low
        self.normal += previous.normal
        self.high += previous.high
        self.longest_high = max(self.longest_high, previous.longest_high)
        if previous._passive_high is not None:
            self._passive_high = (self._passive_high or 0) + previous._passive_high
        self.intervals = previous.intervals.copy()
        remaining = MAX_PACKETS - len(previous.packets)
        self.dropped += previous.dropped + max(0, len(self.packets) - remaining)
        self.packets = previous.packets + self.packets[:remaining]

    def pressure(self, duration: int, source: str | None) -> dict:
        if not self.sources:
            result = pressure_summary(
                duration, DATA_SOURCE_ADVERTISEMENT if self._passive_high is not None else source,
                high=round(self._passive_high, 3) if self._passive_high is not None else None,
                reason="no_three_state_pressure",
            )
            if self.direct_issue:
                result["direct_issue"] = self.direct_issue
            return result
        source = next(iter(self.sources)) if len(self.sources) == 1 else "mixed"
        total = self.low + self.high + self.normal
        # The handle timer reports whole seconds. Reconcile only the last
        # fractional second, never stretch a partial capture to fill a gap.
        factor = duration / total if duration < total < duration + 1 else 1.0
        high = round(self.high * factor, 3)
        low = round(self.low * factor, 3)
        normal = round(self.normal * factor, 3)
        if total < duration + 1 and high + low + normal > duration:
            low = min(low, round(duration - high, 3))
            normal = max(0, round(duration - high - low, 3))
        result = pressure_summary(
            duration, source, high=high, low=low, normal=normal,
            reason=None if source == DATA_SOURCE_DIRECT else "sparse_pressure",
        )
        if result["high_seconds"] is not None:
            result["longest_high_seconds"] = round(self.longest_high * factor, 3)
        return result

    def export(self, protocol: int | None, firmware: int | None, duration: int) -> dict:
        """Only relative arrival times, no address, local ID, dates or profile."""
        origin = self.intervals[0][0] if self.intervals else self.start

        def ms(at: float) -> int:
            return round((at - origin) * 1000)

        return {
            "schema_version": 1, "protocol": protocol, "firmware": firmware,
            "duration_ms": duration * 1000, "dropped": self.dropped,
            "intervals": [[ms(a), ms(b)] for a, b in self.intervals],
            "packets": [[ms(at), name, raw.hex()] for at, name, raw in self.packets],
        }


@dataclass(frozen=True)
class Sample:
    """Native axes or pressure fields, with independent device and receipt clocks."""

    received_ms: int
    tick: int | None
    values: tuple[int, ...]
    fragment: int


@dataclass(frozen=True)
class Decoded:
    motion: tuple[Sample, ...]
    pressure: tuple[Sample, ...]
    quality: dict


def decode_capture(raw: dict) -> Decoded:
    """Decode for analysis or replay. Device ticks are *not* wall-clock times."""
    motion: list[Sample] = []
    pressure: list[Sample] = []
    intervals = raw["intervals"]
    previous: dict[tuple[int, str], tuple[int, int]] = {}
    seen: dict[tuple[int, str, int], tuple[int, ...]] = {}
    duplicates = conflicts = invalid = out_of_order = 0
    packets = raw["packets"]
    if len(packets) > MAX_PACKETS or len(intervals) > MAX_FRAGMENTS:
        raise ValueError("Capture exceeds limits")
    fragment = 0
    for received, name, value in packets:
        while fragment < len(intervals) and received > intervals[fragment][1]:
            fragment += 1
        if fragment >= len(intervals) or received < intervals[fragment][0]:
            continue
        try:
            payload = bytes.fromhex(value)
            if name == "FF0D":
                entries = [
                    (s.timestamp, (s.gyro_x, s.gyro_y, s.gyro_z,
                                   s.motion_x, s.motion_y, s.motion_z))
                    for s in reversed(parse_comino_sensor_snapshot(payload))
                ]
            elif name == "FF0B" and payload and payload[0] <= 2:
                tick = int.from_bytes(payload[1:3], "little") if len(payload) >= 3 else None
                force = parse_pressure_sample(payload)["pressure_force"]
                values = (payload[0],) if force is None else (payload[0], force)
                entries = [(tick, values)]
            else:
                invalid += 1
                continue
        except ValueError:
            invalid += 1
            continue
        for tick, values in entries:
            stream = fragment, name
            if tick is not None:
                if stream in previous:
                    last, unwrapped = previous[stream]
                    tick += ((unwrapped - tick + 32768) // 65536) * 65536
                    if received < last or tick < unwrapped:
                        if (fragment, name, tick) not in seen:
                            out_of_order += 1
                key = fragment, name, tick
                if key in seen:
                    duplicates += 1
                    conflicts += seen[key] != values
                    continue
                seen[key] = values
                if stream not in previous or tick > previous[stream][1]:
                    previous[stream] = received, tick
            samples = motion if name == "FF0D" else pressure
            samples.append(Sample(received, tick, values, fragment))

    motion.sort(key=lambda s: (s.fragment, s.tick))
    if all(s.tick is not None for s in pressure):
        pressure.sort(key=lambda s: (s.fragment, s.tick))
    duration = raw["duration_ms"]
    quality = {
        "packets": len(packets), "dropped": raw["dropped"], "invalid": invalid,
        "duplicates": duplicates, "conflicts": conflicts, "out_of_order": out_of_order,
        "clock_aligned": False,
    }
    for stream_name, samples in (("motion", motion), ("pressure", pressure)):
        arrivals = sorted({s.received_ms for s in samples})
        ticks = [b.tick - a.tick for a, b in zip(samples, samples[1:])
                 if b.fragment == a.fragment and a.tick is not None and b.tick is not None]
        gaps = []
        covered = 0
        for i, (start, end) in enumerate(intervals):
            times = sorted({s.received_ms for s in samples if s.fragment == i})
            gaps.extend(b - a for a, b in zip([start, *times], [*times, end]))
            # Arrival coverage is an estimate. Never invent device-clock alignment.
            if times:
                deltas = [b - a for a, b in zip(times, times[1:])]
                cadence = min(200, round(median(deltas))) if deltas else 0
                covered += sum(min(delta, cadence) for delta in [*deltas, end - times[-1]])
        quality[stream_name] = {
            "unique_samples": len(samples),
            "samples_per_second": round(1000 * len(samples) / duration, 2) if duration else None,
            "first_received_ms": arrivals[0] if arrivals else None,
            "largest_receive_gap_ms": max(gaps, default=None),
            "median_tick_delta": median(ticks) if ticks else None,
            "estimated_missing_ms": max(0, duration - covered),
            "estimated_missing_fraction": round(max(0, duration - covered) / duration, 4)
            if duration else None,
        }
    return Decoded(tuple(motion), tuple(pressure), quality)
