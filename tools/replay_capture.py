#!/usr/bin/env python3
"""Replay an Oral-B Live diagnostic export offline, without importing HA."""

from __future__ import annotations

import argparse
from collections import Counter
import json
from pathlib import Path
import sys
from types import ModuleType


# Load the actual integration decoders without running the HA setup module.
_package = ModuleType("_oralb_replay")
_package.__path__ = [str(Path(__file__).resolve().parents[1] / "custom_components" / "oralb_live")]
sys.modules[_package.__name__] = _package
from _oralb_replay.capture import decode_capture  # noqa: E402


def report(document: dict) -> dict:
    response = document.get("response", document)
    raw = response.get("capture", response)
    if raw.get("schema_version") != 1 or not 0 < raw["duration_ms"] <= 7_200_000:
        raise ValueError("Expected a version 1 capture with a positive duration")
    decoded = decode_capture(raw)
    lengths = {"FF0B": Counter(), "FF0D": Counter()}
    for _, name, value in raw["packets"]:
        if name in lengths:
            try:
                lengths[name][len(bytes.fromhex(value))] += 1
            except ValueError:
                continue  # Already counted as invalid by the decoder.
    return {
        "firmware": raw.get("firmware"),
        "protocol": raw.get("protocol"),
        "duration_ms": raw["duration_ms"],
        "fragments": len(raw["intervals"]),
        "payload_lengths_bytes": lengths,
        "negative_force_readings": sum(
            len(sample.values) > 1 and sample.values[1] < 0 for sample in decoded.pressure
        ),
        "quality": decoded.quality,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("file", type=Path, help="Local export_capture response as JSON or YAML")
    args = parser.parse_args()
    try:
        text = args.file.read_text(encoding="utf-8-sig")
        try:
            document = json.loads(text)
        except json.JSONDecodeError:
            try:
                import yaml
            except ImportError:
                parser.error("Use JSON or install PyYAML to read a YAML response")
            try:
                document = yaml.safe_load(text)
            except yaml.YAMLError:
                parser.error("Invalid YAML export")
        print(json.dumps(report(document), indent=2))
    except OSError as err:
        parser.error(str(err))
    except (AttributeError, KeyError, TypeError, ValueError):
        parser.error("Expected an Oral-B Live version 1 export_capture response")


if __name__ == "__main__":
    main()
