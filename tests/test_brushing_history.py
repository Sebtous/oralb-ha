"""Exercise the actual session lifecycle, store and service boundary on HA Core."""

import asyncio
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
import yaml
from homeassistant.exceptions import ServiceValidationError, Unauthorized

from custom_components.oralb_live import config_flow, services
from custom_components.oralb_live.capture import SessionCapture, decode_capture
from custom_components.oralb_live.history import SessionHistory, pressure_summary, score
from custom_components.oralb_live.processing import (
    AnalysisResult, SummaryOnly, analyze_capture,
)
from tests import test_session_reconciliation as fixtures

const = fixtures.const


@pytest.mark.parametrize("duration,target,normal,low,high,expected", [
    (120, 120, 105, 10, 5, (88, "low_pressure")),
    (120, 120, 0, 120, 0, (0, "low_pressure")),
    (60, 120, 60, 0, 0, (50, "duration")),
    (240, 120, 240, 0, 0, (100, None)),
    (120, 120, 114, 0, 0, (100, None)),
    (120, 120, 90, 8, 16, (79, "high_pressure")),
    (100, 120, 75.5, 19.5, 0, (66, "low_pressure")),
    (100, 120, 76.5, 18.5, 0, (67, "duration")),
    (120, 120, 113.999, 0, 0, (None, None)),
    (120, 120, 113, 0, 0, (None, None)),
    (120, 120, 120, 1, 0, (None, None)),
    (120, None, 120, 0, 0, (None, None)),
])
def test_score_boundaries(duration, target, normal, low, high, expected):
    result = score(duration, target, pressure_summary(
        duration, "direct_brush", normal=normal, low=low, high=high
    ))
    assert (result["value"], result["main_loss"]) == expected
    assert result["lower"] == result["upper"] == result["value"]


def test_pressure_threshold_rescores_measured_targets_without_filling_gaps():
    history = SessionHistory()
    pressure = pressure_summary(120, "direct_brush", normal=48, high=8, low=4)
    row = history.save(
        "late", start="2026-12-20T07:22:00+00:00", duration_seconds=120,
        pressure=pressure, target_duration_seconds=120, target_source="FF26", analysis={},
    )
    assert row["score"]["reason"] == "incomplete_pressure"
    assert row["score"]["min_pressure_coverage"] == 95

    relaxed = SessionHistory(min_pressure_coverage=50)
    relaxed.restore(history.snapshot())
    relaxed.refresh_scores()
    updated = relaxed.rows["late"]
    assert updated["score"]["value"] == 80
    assert updated["score"]["main_loss"] == "high_pressure"
    assert updated["score"]["estimated"]
    assert updated["score"]["min_pressure_coverage"] == 50
    assert updated["pressure"] == pressure and pressure["unknown_seconds"] == 60
    assert updated["target_source"] == "FF26"
    relaxed.refresh_scores()
    assert relaxed.revision == 2

    history.restore(relaxed.snapshot())
    history.refresh_scores()
    assert history.rows["late"]["score"]["value"] is None
    assert history.revision == 3


def test_pressure_coverage_is_exact_and_still_requires_usable_samples():
    for measured, threshold, expected in (
        (0, 1, None), (1.2, 1, 100), (59.999, 50, None),
        (60, 50, 100), (119.999, 100, None), (120, 100, 100),
    ):
        pressure = pressure_summary(120, "direct_brush", normal=measured, high=0, low=0)
        assert score(120, 120, pressure, threshold)["value"] == expected
    for reason in ("sparse_pressure", "no_three_state_pressure", "invalid_pressure"):
        assert score(120, 120, {**pressure, "reason": reason}, 1)["reason"] == reason


def test_upgrade_old_score_on_startup_preserves_measurements_and_session_id():
    async def exercise():
        async with fixtures._brush() as h:
            c = h.c
            start = h.clock.utcnow().isoformat()
            pressure = pressure_summary(120, "direct_brush", normal=90, high=16, low=8)
            row = dict(
                id="kept", start=start, duration_seconds=120, pressure=pressure,
                target_duration_seconds=120, target_source="FF26", analysis={},
                score={"version": 1, "lower": 75, "upper": 80}, revision=1,
            )
            await c._store.async_save({
                "history_since": start,
                "history": {"schema_version": 1, "revision": 1, "sessions": [row]},
            })
            await c.async_initialize_history()
            saved = (await c._store.async_load())["history"]
            upgraded, = saved["sessions"]
            assert upgraded["id"] == "kept" and upgraded["pressure"] == pressure
            assert upgraded["score"]["value"] == 79
            assert upgraded["score"]["main_loss"] == "high_pressure"
            assert saved["revision"] == 2
            await c.async_initialize_history()
            assert c.history.revision == 2
    asyncio.run(exercise())


@pytest.mark.parametrize("target,seconds,late,immediate", [
    (120, 120, None, True), (90, 123, None, True), (120, 119, 120, True),
    (150, 122, None, False), (None, 122, None, False),
])
def test_direct_target_requires_motor_stop(target, seconds, late, immediate):
    async def exercise():
        async with fixtures._brush() as h:
            c = h.c
            await c.async_initialize_history()
            c.mode = const.CONNECTION_MODE_LIVE
            c.data["target_duration"] = target

            def notify(uuid, data):
                c._on_notify(SimpleNamespace(uuid=uuid), bytearray(data))

            notify(const.CHAR_STATE, [3, 0])
            if target and target < seconds:
                notify(const.CHAR_BRUSH_TIME, divmod(target, 60))
                await h._advance(21)
                assert c._session_active and not c.history.rows
            notify(const.CHAR_BRUSH_TIME, divmod(seconds, 60))
            c._async_unavailable(None)  # Advertisements can cease during a direct connection.
            assert c._session_active and not c.history.rows
            notify(const.CHAR_STATE, [9, 0])
            if late:
                assert not c.history.rows
                notify(const.CHAR_BRUSH_TIME, divmod(late, 60))
            assert bool(c.history.rows) == immediate
            assert c.data["sessions_today"] == (1 if immediate else None)
            await h._advance(21)
            row, = c.history.query(1)["sessions"]
            assert row["duration_seconds"] == (late or seconds)
            assert c.data["sessions_today"] == 1
    asyncio.run(exercise())


@pytest.mark.parametrize("delay", [1, 90, 119])
def test_direct_top_up_revises_the_published_session(delay):
    from tests.test_session_boundaries import _notify, _send

    async def exercise():
        async with fixtures._brush() as h:
            c = h.c
            await c.async_initialize_history()
            c.mode = const.CONNECTION_MODE_LIVE
            c.data.update(live=True, target_duration=120)

            def pressure(seconds, state, force):
                start = h.clock.now
                for i in range(seconds * 10):
                    h.clock.now = start + i / 10
                    _notify(c, const.CHAR_PRESSURE, state, 0, 0, force, 0)
                h.clock.now = start + seconds

            _send(h, True, 3, 0)
            pressure(121, 1, 100)
            _send(h, True, 9, 121)
            first, = c.history.query(1)["sessions"]
            assert first["duration_seconds"] == 121
            assert first["score"]["value"] == 100
            await h._advance(delay)
            _send(h, True, 3, 121)
            _send(h, True, 3, 121)
            assert c._capture.id != first["id"]
            pressure(2, 0, 200)
            _send(h, True, 3, 123)
            assert c._capture.id == first["id"]
            assert c.history.query(1)["sessions"] == [first]
            pressure(8, 0, 200)
            _send(h, True, 2, 131)
            final, = c.history.query(10)["sessions"]
            assert final["id"] == first["id"] and final["start"] == first["start"]
            assert final["revision"] > first["revision"]
            assert final["pauses"] == 1 and final["duration_seconds"] == 131
            assert final["pressure"]["normal_seconds"] == 121
            assert final["pressure"]["low_seconds"] == 10
            assert final["pressure"]["unknown_seconds"] == 0
            assert final["score"]["value"] == 92
            assert c.data["last_session_duration"] == 131
            assert c.data["last_session_average_pressure"] == final["average_pressure_millinewtons"] == 108
            assert c.data["sessions_today"] == 1
    asyncio.run(exercise())


@pytest.mark.parametrize("delay,samples,merged", [
    (5, [0, 1, 9], False),
    (5, [121, 121, 0, 1, 9], False),
    (5, [121, 1, 3, 9], False),
    (45, [0, 122, 123, 130], True),
    (45, [122, 123, 130], True),
    (121, [121, 122, 130], False),
])
def test_direct_restart_uses_timer_evidence_and_respects_window(delay, samples, merged):
    from tests.test_session_boundaries import _send

    async def exercise():
        async with fixtures._brush() as h:
            c = h.c
            await c.async_initialize_history()
            c.mode = const.CONNECTION_MODE_LIVE
            c.data.update(live=True, target_duration=120)
            _send(h, True, 3, 0)
            await h._advance(121)
            _send(h, True, 9, 121)
            first, = c.history.query(1)["sessions"]
            await h._advance(delay)
            for sample in samples[:-1]:
                _send(h, True, 3, sample)
                await h._advance(1)
            _send(h, True, 9, samples[-1])
            await h._advance(21)
            rows = c.history.query(10)["sessions"]
            assert len(rows) == c.data["sessions_today"] == (1 if merged else 2)
            assert rows[0]["duration_seconds"] == samples[-1]
            assert rows[0]["pauses"] == int(merged)
            if merged:
                assert rows[0]["id"] == first["id"]
            else:
                assert rows[1] == first
    asyncio.run(exercise())


def test_missing_targets_upgrade_existing_sessions_and_preserve_brush_targets():
    async def exercise():
        async with fixtures._brush() as h:
            c = h.c
            start = h.clock.utcnow().isoformat()
            broadcast = pressure_summary(
                150, "advertisement", high=14.5, reason="no_three_state_pressure"
            )
            direct = pressure_summary(90, "direct_brush", high=0, low=0, normal=90)
            rows = []
            for name, duration, pressure, target, source in (
                ("broadcast", 150, broadcast, None, None),
                ("direct", 90, direct, None, None),
                ("measured", 90, direct, 180, "FF26"),
            ):
                rows.append(dict(
                    id=name, start=start, duration_seconds=duration, pressure=pressure,
                    target_duration_seconds=target, target_source=source,
                    analysis={"status": "unavailable", "reason": "no_motion"},
                    score=score(duration, target, pressure), revision=len(rows) + 1,
                ))
            await c._store.async_save({
                "history_since": start, "session_records": [[123, 34, 0]],
                "history": {"schema_version": 1, "revision": 3, "sessions": rows},
            })
            await c.async_initialize_history()
            assert c.data["history_revision"] == 5
            assert c.data["target_duration"] is None
            assert c.data["last_session_target_duration"] is None
            by_id = c.history.rows
            assert by_id["measured"] == rows[2]
            assert by_id["direct"]["target_duration_seconds"] == 120
            assert by_id["direct"]["score"]["value"] == 75
            assert by_id["broadcast"]["target_source"] == "fallback"
            assert by_id["broadcast"]["pressure"] == broadcast
            assert by_id["broadcast"]["score"]["reason"] == "no_three_state_pressure"
            assert by_id["broadcast"]["score"]["value"] is None
            saved = await c._store.async_load()
            assert saved["session_records"] == [[123, 34, 0]]
            assert saved["history"] == c.history.snapshot()

            other = fixtures.coordinator.OralBLiveCoordinator(
                h.hass, c.address, "test", const.CONNECTION_MODE_LIVE,
                history_fallback_seconds=150,
            )
            other._store = c._store
            await other.async_initialize_history()
            assert other.history.rows["measured"] == rows[2]
            assert other.history.rows["broadcast"]["target_duration_seconds"] == 150
            assert other.history.rows["direct"]["score"]["value"] == 60
            assert other.history.revision == 7
            other.history.refresh_scores()
            assert other.history.revision == 7
    asyncio.run(exercise())


def test_missing_target_replaced_by_measured_target_on_same_session():
    history = SessionHistory(150)
    row = history.save(
        "one", start="2026-12-20T07:22:00+00:00", duration_seconds=90,
        pressure=pressure_summary(90, "direct_brush", high=0, low=0, normal=90),
        target_duration_seconds=None, target_source=None, analysis={},
    )
    assert row["target_source"] == "fallback"
    assert row["score"]["value"] == 60
    measured = history.save("one", target_duration_seconds=120, target_source="FF29")
    assert measured["target_source"] == "FF29"
    assert measured["score"]["value"] == 75
    assert history.save("one", target_duration_seconds=None, target_source=None) == measured
    assert len(history.rows) == 1


def test_history_target_options_schema():
    async def exercise():
        flow = config_flow.OralBLiveOptionsFlow()
        with patch.object(type(flow), "config_entry", SimpleNamespace(options={})):
            form = await flow.async_step_init()
        schema = form["data_schema"]
        field = const.CONF_HISTORY_FALLBACK_SECONDS
        assert schema({})[field] == 120
        assert schema({field: "150"})[field] == 150
        coverage = const.CONF_MIN_PRESSURE_COVERAGE
        assert schema({})[coverage] == 95
        assert schema({coverage: "50"})[coverage] == 50
        for invalid in (0, -1, 101):
            with pytest.raises(config_flow.vol.Invalid):
                schema({coverage: invalid})
        for invalid in (0, -1, const.MAX_SESSION_SECONDS + 1):
            with pytest.raises(config_flow.vol.Invalid):
                schema({field: invalid})
    asyncio.run(exercise())


@pytest.mark.parametrize("issue", ["no_connectable_path", "connection_failed", "setup_failed"])
def test_direct_mode_broadcast_history_reports_connection_problem(issue):
    async def exercise():
        async with fixtures._brush() as h:
            await h.c.async_initialize_history()
            h.c.mode = const.CONNECTION_MODE_LIVE
            connectable = issue != "no_connectable_path"
            if issue == "connection_failed":
                h.connection_error = fixtures.coordinator.BleakError("Connection refused")
            elif issue == "setup_failed":
                h.client.start_notify.side_effect = fixtures.coordinator.BleakError("Rejected")
            await h._feed(3, 0, connectable=connectable)
            await h._advance(10)
            await h._feed(9, 10, connectable=connectable)
            await h._advance(21)
            row, = h.c.history.query(1)["sessions"]
            assert row["pressure"]["source"] == "advertisement"
            assert row["pressure"]["direct_issue"] == issue
            assert row["target_source"] == "fallback"
            assert row["target_duration_seconds"] == 120
            assert row["score"]["reason"] == "no_three_state_pressure"
    asyncio.run(exercise())


def test_reload_then_older_retained_correction_updates_only_that_row():
    async def exercise():
        async with fixtures._brush() as h:
            await h.c.async_initialize_history()
            h.c.data["target_duration"] = 120
            first, second = await fixtures._two_sessions(h)
            before = h.c.history.query(10)["sessions"]
            assert len(before) == 2
            assert before[0]["start"] == second.isoformat()
            assert before[1]["score"]["reason"] == "no_three_state_pressure"
            await fixtures._reload(h)
            await h.c.async_initialize_history()
            h.c.data["protocol_version"] = 9
            record = fixtures._record(first, 140, fixtures.FIRST_ID)
            rtc = fixtures._native_time(h.clock.utcnow()).to_bytes(4, "little")
            assert await h.c._async_apply_session_record(record, rtc) == "new"
            rows = h.c.history.query(10)["sessions"]
            assert len(rows) == h.c.data["sessions_today"] == 2
            assert rows[0] == before[0]
            assert rows[1]["id"] == before[1]["id"]
            assert rows[1]["duration_seconds"] == 140
            assert rows[1]["display_face"] == before[1]["display_face"]
            assert rows[1]["score"]["provisional"] is True
            assert rows[1]["score"]["value"] == 92
            assert "_key" not in rows[1]
            revision = h.c.history.revision
            assert await h.c._async_apply_session_record(record, rtc) == "duplicate"
            assert h.c.history.revision == revision
            assert h.c.history.query(1, rows[1]["id"])["sessions"] == [rows[1]]
            await h.c.async_clear_history()
            assert not h.c.history.rows
            assert await h.c._async_apply_session_record(record, rtc) == "duplicate"
            assert not h.c.history.rows
    asyncio.run(exercise())


def test_history_pruning_and_legacy_storage():
    history = SessionHistory()
    history.restore({"last_session_ts": 12, "session_records": [[12, 1, 0]]})
    assert not history.rows
    for i in range(105):
        start = datetime(2026, 1, 1, tzinfo=timezone.utc) + timedelta(minutes=i)
        history.save(str(i), start=start.isoformat(), duration_seconds=60,
                     pressure=pressure_summary(60, None), analysis={})
    assert len(history.rows) == 100
    assert list(history.rows)[:2] == ["104", "103"]
    assert "4" not in history.rows
    other = SessionHistory()
    other.restore(history.snapshot())
    assert other.query(10) == history.query(10)


def _imu(tick):
    def item(t):
        return (t % 65536).to_bytes(2, "little") + bytes.fromhex("01ff03040506")
    return item(tick) + item(tick - 40) + bytes.fromhex("00001080")


def test_capture_replay_and_processor_contract():
    c = SessionCapture(100, True)
    for i, t in enumerate([65520, 24, 104, 64]):
        c.append(100 + .04 * i, "FF0D", _imu(t))
    c.append(100.2, "FF0D", b"bad")
    c.finish(101)
    raw = c.export(9, 42, 1)
    result = decode_capture(raw)
    assert [s.tick for s in result.motion] == [65480, 65520, 65560, 65600, 65640]
    assert result.quality["duplicates"] == 3
    assert result.quality["invalid"] == 1
    assert result.quality["motion"]["median_tick_delta"] == 40
    assert result.motion[0].values[1] == -1
    assert result.quality["motion"]["estimated_missing_ms"] > 500

    class Demo(SummaryOnly):
        processor_id = "fixture"

        def analyze(self, session):
            return AnalysisResult("ok", source="fixture", regions_ms=(100,)*6, unknown_ms=400)

    row = {"id": c.id, "revision": 1, "pressure": {}}
    assert analyze_capture(raw, row, SummaryOnly())[1]["status"] == "unavailable"
    quality, analysis = analyze_capture(raw, row, Demo())
    assert analysis["regions"]["lower_right"] == .1
    assert analysis["processor_id"] == "fixture"
    assert quality == result.quality
    invalid = Demo()
    invalid.analyze = lambda _: AnalysisResult("ok", source="bad", regions_ms=(200,)*6)
    with pytest.raises(ValueError):
        analyze_capture(raw, row, invalid)


def test_direct_full_rate_capture_and_coalesced_publication():
    async def exercise():
        async with fixtures._brush() as h:
            c = h.c
            await c.async_initialize_history()
            c.mode = const.CONNECTION_MODE_LIVE
            c.capture_motion = True
            c.data.update(target_duration=10, protocol_version=9, firmware_revision=42)
            h.hass.async_add_executor_job = AsyncMock(side_effect=lambda fn, *args: fn(*args))
            def notify(uuid, data):
                c._on_notify(SimpleNamespace(uuid=uuid), bytearray(data))
            notify(const.CHAR_STATE, [3, 0])
            start = h.clock.now
            baseline = len(h.publications)
            for i in range(250):
                h.clock.now = start + i * .04
                notify(const.CHAR_SENSOR_DATA, _imu(i * 40))
                notify(const.CHAR_PRESSURE, bytes([int(i < 225)]) + (i*40).to_bytes(2, "little") + bytes([i, 1]))
            assert len(h.publications) - baseline <= 12
            h.clock.now = start + 10
            notify(const.CHAR_BRUSH_TIME, [0, 10])
            notify(const.CHAR_STATE, [9, 0])
            await h._advance(21)
            row, = c.history.query(10)["sessions"]
            assert row["target_source"] == "FF26"
            assert row["target_duration_seconds"] == 10
            assert row["score"]["value"] == 90
            assert row["score"]["provisional"] is False
            assert row["pressure"]["low_seconds"] == 1
            assert row["capture_quality"]["motion"]["unique_samples"] == 251
            assert row["analysis"]["reason"] == "no_validated_processor"
            assert len(c.export_capture()["packets"]) == 500
            assert "packets" not in row
            assert "FF0D" not in str(c._store.async_save.call_args)
            await h._advance(901)
            assert c.export_capture() is None
            assert not c._capture.packets
    asyncio.run(exercise())


def test_service_registration_and_device_permissions():
    async def exercise():
        hass = MagicMock()
        brush = MagicMock(address="AA:BB")
        brush.history = SessionHistory()
        hass.data = {"oralb_live": {"brush": brush}}
        user = MagicMock(is_admin=False)
        hass.auth.async_get_user = AsyncMock(return_value=user)
        services.async_setup_services(hass)
        registered = {a.args[1]: a for a in hass.services.async_register.call_args_list}
        get = registered["get_sessions"]
        with pytest.raises(services.vol.Invalid):
            get.kwargs["schema"]({"device_id": "handle", "limit": 101})
        with pytest.raises(services.vol.Invalid):
            registered["clear_history"].kwargs["schema"]({"device_id": "handle", "confirm": False})
        call = SimpleNamespace(context=SimpleNamespace(user_id="me"),
                               data={"device_id": "handle", "limit": 3})
        with patch.object(services.er, "async_get") as registry:
            registry.return_value.async_get.return_value = SimpleNamespace(
                device_id="handle", config_entry_id="brush", disabled_by=None
            )
            registry.return_value.async_get_entity_id.return_value = "sensor.last_session"
            user.permissions.check_entity.return_value = False
            with pytest.raises(Unauthorized):
                await get.args[2](call)
            user.permissions.check_entity.return_value = True
            assert (await get.args[2](call))["sessions"] == []
            for name in ("clear_history", "export_capture"):
                with pytest.raises(Unauthorized):
                    await registered[name].args[2](call)
            call.data["device_id"] = "other"
            with pytest.raises(ServiceValidationError):
                await get.args[2](call)
    asyncio.run(exercise())


def test_yaml_actions_and_options():
    from pathlib import Path
    root = Path(config_flow.__file__).parent
    descriptions = yaml.safe_load((root / "services.yaml").read_text())
    assert set(descriptions) == {"get_sessions", "clear_history", "export_capture"}
    assert callable(config_flow.vol.Strip)


def test_real_ha_storage_service_and_revision_when_brush_asleep(tmp_path):
    from custom_components import oralb_live
    from tests import test_sensor_restart as ha

    async def exercise():
        hass = await ha._home(tmp_path)
        assert await oralb_live.async_setup(hass, {})
        brush = ha._brush(hass)
        await brush.async_initialize_history()
        since = brush._history_since
        brush.history.save(
            "one", start=since.isoformat(), duration_seconds=10, target_duration_seconds=20,
            pressure=pressure_summary(10, "direct_brush", high=0, normal=10, low=0),
            analysis={"status": "unavailable", "reason": "analysis_pending"},
        )
        brush._history_changed()
        await brush._history_task
        restored = ha._brush(hass)
        await restored.async_initialize_history()
        assert restored._history_since == since
        assert restored.history.rows["one"]["analysis"]["reason"] == "analysis_interrupted"
        revision = await ha._add(restored, "history_revision")
        await ha._update(restored)
        assert ha._state(revision).state == str(restored.history.revision)
        assert not ha._state(revision).attributes.get("assumed_state")
        other = ha._brush(hass, address=ha.OTHER_ADDRESS)
        await other.async_initialize_history()
        assert not other.history.rows
        hass.data[const.DOMAIN] = {"brush": restored}
        entry = SimpleNamespace(device_id="handle", config_entry_id="brush", disabled_by=None)
        with patch.object(services.er, "async_get") as registry:
            registry.return_value.async_get.return_value = entry
            registry.return_value.async_get_entity_id.side_effect = ["sensor.last_session", revision.entity_id]
            result = await hass.services.async_call(
                const.DOMAIN, "get_sessions", {"device_id": "handle"},
                blocking=True, return_response=True,
            )
        assert result["revision_entity_id"] == revision.entity_id
        assert result["sessions"][0]["score"]["value"] == 50
        await hass.async_block_till_done()

    asyncio.run(exercise())


def test_history_starts_at_enrollment_and_clear_resets_cutoff():
    async def exercise():
        async with fixtures._brush() as h:
            c = h.c
            await c.async_initialize_history()
            c.data["protocol_version"] = 9
            now = h.clock.utcnow()
            old = fixtures._record(now - timedelta(minutes=15), 90, fixtures.FIRST_ID)
            rtc = fixtures._native_time(now).to_bytes(4, "little")
            assert await c._async_apply_session_record(old, rtc) == "new"
            assert c.data["last_session_duration"] == 90
            assert not c.history.rows
            await h._advance(135)
            record = fixtures._record(now + timedelta(seconds=1), 120, fixtures.SECOND_ID)
            rtc = fixtures._native_time(h.clock.utcnow()).to_bytes(4, "little")
            assert await c._async_apply_session_record(record, rtc) == "new"
            assert len(c.history.rows) == 1
            await c.async_clear_history()
            assert c._history_since == h.clock.utcnow()
            assert not c.history.rows
    asyncio.run(exercise())


def test_optional_subscription_failure_and_replaced_client():
    async def exercise():
        async with fixtures._brush() as h:
            h.c.capture_motion = True
            client = h.c._client = h.client
            client.is_connected = True
            callbacks = {}

            async def subscribe(uuid, callback):
                callbacks[uuid] = callback
                if uuid == const.CHAR_SENSOR_DATA:
                    raise fixtures.coordinator.BleakError("No motion here")

            client.start_notify = subscribe
            await h.c._async_subscribe(client)
            await h.c._async_subscribe(client, optional=True)
            assert set(const.NOTIFY_CHARS + const.OPTIONAL_NOTIFY_CHARS) <= callbacks.keys()
            h.c._client = None
            h.c._session_active = True
            h.c._capture = SessionCapture(h.clock.now, True)
            callbacks[const.CHAR_SENSOR_DATA](SimpleNamespace(uuid=const.CHAR_SENSOR_DATA), _imu(10))
            assert h.c._capture.packets == []
            h.c._session_active = False
            client.is_connected = False
    asyncio.run(exercise())


def test_fragment_pressure_gaps_reconnect_clock_and_buffer_limit():
    from custom_components.oralb_live import capture
    first = SessionCapture(0, True)
    with patch.object(capture, "MAX_PACKETS", 2):
        first.observe(0, "high", const.DATA_SOURCE_DIRECT)
        first.append(0, "FF0D", _imu(40))
        first.interrupt(.5)
        first.observe(.6, "normal", const.DATA_SOURCE_DIRECT)
        first.append(.6, "FF0D", _imu(40))
        first.append(.7, "FF0D", _imu(120))
        first.finish(1)
    final = SessionCapture(4, True)
    final.observe(4, "low", const.DATA_SOURCE_DIRECT)
    final.finish(5)
    final.resume(first)
    assert final.pauses == 1
    assert final.dropped == 1
    assert final.pressure(2, None)["unknown_seconds"] == 1.4
    assert final.pressure(2, None)["longest_high_seconds"] == .2
    assert [s.fragment for s in decode_capture(final.export(9,42,2)).motion] == [0,0,1,1]
    passive = SessionCapture(0)
    passive.observe(0, "high", const.DATA_SOURCE_ADVERTISEMENT)
    passive.observe(.5, "normal", const.DATA_SOURCE_ADVERTISEMENT)
    passive.finish(1)
    summary = passive.pressure(1, None)
    assert summary["high_seconds"] == .5
    assert summary["low_seconds"] is None and summary["normal_seconds"] is None
    assert score(1,1,summary)["value"] is None


@pytest.mark.parametrize("restart_at, expected_count", [(18, 1), (21, 2)])
def test_history_late_timer_evidence(restart_at, expected_count):
    from tests.test_session_boundaries import _send

    async def exercise():
        async with fixtures._brush() as h:
            c = h.c
            await c.async_initialize_history()
            c.mode = const.CONNECTION_MODE_LIVE
            c.data["live"] = True
            _send(h, True, 3, 0)
            session_id = c._capture.id
            await h._advance(60)
            _send(h, True, 2, 60)
            await h._advance(restart_at)
            _send(h, True, 3, 61)
            await h._advance(5)
            assert c.history.rows[session_id]["duration_seconds"] == 60
            _send(h, True, 3, 66)
            await h._advance(3)
            _send(h, True, 2, 69)
            await h._advance(21)
            assert len(c.history.rows) == c.data["sessions_today"] == expected_count
            if expected_count == 1:
                assert c.history.rows[session_id]["pauses"] == 1
                assert c.history.rows[session_id]["duration_seconds"] == 69
    asyncio.run(exercise())


@pytest.mark.parametrize("outcome", ["cleared", "face", "timeout", "new_input"])
def test_background_analysis_checks_input_revision_and_timeout(outcome):
    async def exercise():
        async with fixtures._brush() as h:
            c = h.c
            await c.async_initialize_history()
            captured = SessionCapture(0, True)
            captured.append(.04, "FF0D", _imu(40))
            captured.finish(1)
            row = c.history.save(
                captured.id, _input_revision=1, start=h.clock.utcnow().isoformat(),
                duration_seconds=1, pressure=pressure_summary(1, None),
                analysis={"reason":"analysis_pending"},
            )
            gate = asyncio.Event()

            async def delayed(fn, *args):
                await gate.wait()
                return fn(*args)

            h.hass.async_add_executor_job = delayed
            c._start_analysis(captured, row)
            await h._ready()
            if outcome == "cleared":
                await c.async_clear_history()
            elif outcome == "face":
                c.history.save(captured.id, display_face="smile")
            elif outcome == "timeout":
                await h._advance(11)
            else:
                c.history.save(captured.id, _input_revision=2, analysis={"reason":"newer"})
            gate.set()
            await c._analysis_task
            if outcome == "cleared":
                assert not c.history.rows and c.export_capture() is None
            elif outcome == "face":
                assert c.history.rows[captured.id]["display_face"] == "smile"
                assert c.history.rows[captured.id]["capture_quality"]["packets"] == 1
            elif outcome == "timeout":
                assert c.history.rows[captured.id]["analysis"]["status"] == "failed"
            else:
                assert c.history.rows[captured.id]["analysis"] == {"reason":"newer"}
                assert c.export_capture() is None
    asyncio.run(exercise())


def test_offline_export_replay(tmp_path):
    import json
    from pathlib import Path
    import subprocess
    import sys

    capture = SessionCapture(100, True)
    capture.append(100, "FF0B", b"\x01\x00\x00\xff\xff")
    capture.append(100, "FF0D", _imu(123))
    capture.finish(101)
    document = {"response": {"capture": capture.export(9,42,1)}}
    script = Path(__file__).parents[1] / "tools" / "replay_capture.py"
    for extension, data in [("json", json.dumps(document)), ("yaml", yaml.safe_dump(document))]:
        export = tmp_path / f"capture.{extension}"
        export.write_text(data)
        output = subprocess.check_output([sys.executable, str(script), str(export)], text=True)
        summary = json.loads(output)
        assert summary["negative_force_readings"] == 1
        assert summary["quality"]["motion"]["unique_samples"] == 2
        assert summary["payload_lengths_bytes"]["FF0D"] == {"20":1}
        assert "010000ffff" not in output
