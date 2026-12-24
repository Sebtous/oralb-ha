"""Replay direct-mode wakeups, missing notifications and late pressure."""

import asyncio
from types import SimpleNamespace
from unittest.mock import patch

from tests.test_battery_refresh import _service_info, const, coordinator
from tests.test_post_session_beta import brush


def start_direct(h):
    h.c.mode = const.CONNECTION_MODE_LIVE
    h.c.charger = None
    h.c.async_start()


def notify(h, uuid, *payload):
    h.c._on_notify(SimpleNamespace(uuid=uuid), bytearray(payload))


def test_sleep_then_deduplicated_pickup_retries_without_another_callback():
    async def exercise():
        async with brush() as h:
            start_direct(h)
            await h._feed(115)
            await h._advance(90)
            assert not h.connections
            wake = _service_info(8, 0, h.clock.now)
            h.responses[const.CHAR_STATE] = b"\x08"
            h.connection_error = coordinator.BleakError("proxy busy")
            with (
                patch.object(coordinator.bluetooth, "async_last_service_info", return_value=wake),
                patch.object(coordinator.bluetooth, "async_ble_device_from_address", return_value=wake.device),
            ):
                await h._advance(2)
                assert len(h.connections) == 1 and not h.c.data["live"]
                h.connection_error = None
                await h._advance(2)
                assert len(h.connections) == 2 and h.c.data["live"]
                assert h.c.data["state"] == "selection_menu"
                assert not h.c._session_active

    asyncio.run(exercise())


def test_fresh_wake_replaces_silent_owner_but_delayed_packet_does_not():
    async def exercise():
        async with brush() as h:
            start_direct(h)
            await h._feed(4)
            old = _service_info(8, 0, h.clock.now)
            h.clock.now += 8 * 3600
            before = len(h.connections)
            assert h.c.data["live"]
            h.c._async_advertisement(old, None)
            await h._ready()
            assert len(h.connections) == before
            await h._feed(8)
            assert len(h.connections) == before + 1
            assert h.c.data["state"] == "selection_menu"
            assert h.c.data["live"]

    asyncio.run(exercise())


def test_missing_disconnect_callback_releases_client_and_recovers():
    async def exercise():
        async with brush() as h:
            start_direct(h)
            await h._feed(8)
            h.client.is_connected = False
            await h._advance(const.DIRECT_CHECK_SECONDS)
            h.client.disconnect.assert_awaited_once()
            assert len(h.connections) == 2 and h.c.data["live"]
            assert any(
                data["data_source"] == const.DATA_SOURCE_DIRECT and not data["live"]
                for data in h.publications
            )
            notify(h, const.CHAR_STATE, 115)
            await h._advance(1)
            await h._feed(3)
            await h._advance(2)
            assert h.c.data["state"] == "running" and h.c.data["live"]

    asyncio.run(exercise())


def test_running_read_before_optional_setup_recovers_missed_motor_start():
    async def exercise():
        async with brush() as h:
            await h.c.async_initialize_history()
            h.c.history.min_pressure_coverage = 50
            h.c.data["target_duration"] = 120
            h.responses[const.CHAR_STATE] = b"\x03\x00"

            async def subscribe(uuid, callback):
                if uuid == const.CHAR_STATUS_BLOB:
                    assert h.c.data["live"] and h.c._session_active

            h.client.start_notify.side_effect = subscribe
            start_direct(h)
            await h._feed(8)
            assert h.c.data["state"] == "running"
            start = h.clock.now
            for i in range(600):
                h.clock.now = start + i / 10
                notify(h, const.CHAR_PRESSURE, 1 if i < 480 else 2)
            h.clock.now = start + 60
            notify(h, const.CHAR_BRUSH_TIME, 2, 0)
            notify(h, const.CHAR_STATE, 9)
            row, = h.c.history.query(1)["sessions"]
            assert row["pressure"]["normal_seconds"] == 48
            assert row["pressure"]["unknown_seconds"] == 60
            assert row["score"]["value"] == 80
            assert row["score"]["estimated"]

    asyncio.run(exercise())


def test_state_notification_wins_over_delayed_initial_state_read():
    async def exercise():
        async with brush() as h:
            async def read(uuid):
                if uuid == const.CHAR_STATE:
                    notify(h, const.CHAR_STATE, 3)
                    return b"\x02"
                return None

            h.read_hook = read
            start_direct(h)
            await h._feed(8)
            assert h.c.data["state"] == "running"
            assert h.c._session_active

    asyncio.run(exercise())


def test_reconnected_timer_at_target_counts_even_without_another_tick():
    async def exercise():
        async with brush() as h:
            await h.c.async_initialize_history()
            h.c.data["target_duration"] = 120
            start_direct(h)
            await h._feed(3, 118)
            h.responses[const.CHAR_BRUSH_TIME] = bytes((2, 1))
            h.client.is_connected = False
            await h._advance(const.DIRECT_CHECK_SECONDS)
            assert h.c.data["time"] == 121
            assert not h.c.history.rows
            notify(h, const.CHAR_STATE, 8)
            row, = h.c.history.query(1)["sessions"]
            assert row["duration_seconds"] == 121
            assert h.c.data["sessions_today"] == 1

    asyncio.run(exercise())


def test_silent_timer_after_target_checks_for_a_missed_motor_stop():
    async def exercise():
        async with brush() as h:
            await h.c.async_initialize_history()
            h.c.data["target_duration"] = 90
            start_direct(h)
            await h._feed(3, 89)
            notify(h, const.CHAR_BRUSH_TIME, 1, 30)
            await h._advance(2)
            assert not h.c.history.rows  # FF04 still reports running.
            notify(h, const.CHAR_BRUSH_TIME, 1, 31)
            h.responses[const.CHAR_STATE] = bytes((9, 0))
            await h._advance(2)
            row, = h.c.history.query(1)["sessions"]
            assert row["duration_seconds"] == 91
            assert h.c.data["state"] == "session_summary"
            assert len(h.connections) == 1

    asyncio.run(exercise())


def test_unknown_then_confirmed_stop_at_target_does_not_wait_for_grace():
    async def exercise():
        async with brush() as h:
            await h.c.async_initialize_history()
            h.c.data["target_duration"] = 120
            start_direct(h)
            await h._feed(3, 123)
            notify(h, const.CHAR_STATE, 0)
            assert not h.c.history.rows
            notify(h, const.CHAR_STATE, 9)
            assert h.c.data["last_session_duration"] == 123
            await h._advance(21)
            assert len(h.c.history.rows) == h.c.data["sessions_today"] == 1

    asyncio.run(exercise())


def test_late_final_timer_read_cannot_complete_a_resumed_session():
    async def exercise():
        async with brush() as h:
            await h.c.async_initialize_history()
            h.c.data["target_duration"] = 120
            start_direct(h)
            await h._feed(3, 119)
            entered, release = asyncio.Event(), asyncio.Event()

            async def read(uuid):
                if uuid == const.CHAR_BRUSH_TIME:
                    entered.set()
                    await release.wait()
                    return bytes((2, 0))
                return None

            h.read_hook = read
            notify(h, const.CHAR_STATE, 9)
            await h._ready()
            assert entered.is_set()
            notify(h, const.CHAR_STATE, 3)
            release.set()
            await h._ready()
            assert not h.c.history.rows and h.c.data["time"] == 119
            notify(h, const.CHAR_BRUSH_TIME, 1, 59)
            notify(h, const.CHAR_BRUSH_TIME, 2, 1)
            notify(h, const.CHAR_STATE, 9)
            row, = h.c.history.query(1)["sessions"]
            assert row["duration_seconds"] == 121 and row["pauses"] == 1

    asyncio.run(exercise())


def test_stop_one_tick_short_requires_confirmation_before_skipping_grace():
    async def exercise():
        for reply in (120, 119, 0, 170, None):
            async with brush() as h:
                await h.c.async_initialize_history()
                h.c.data["target_duration"] = 120
                start_direct(h)
                await h._feed(3, 119)
                h.responses[const.CHAR_BRUSH_TIME] = (
                    bytes(divmod(reply, 60)) if reply is not None else None
                )
                notify(h, const.CHAR_STATE, 9)
                await h._ready()
                assert bool(h.c.history.rows) == (reply == 120)
                await h._advance(20)
                row, = h.c.history.query(1)["sessions"]
                assert row["duration_seconds"] == (120 if reply == 120 else 119)
                assert h.c.data["sessions_today"] == 1

    asyncio.run(exercise())


def test_stale_pressure_warns_without_dropping_working_timer_then_recovers():
    async def exercise():
        async with brush() as h:
            start_direct(h)
            await h._feed(3)
            notify(h, const.CHAR_PRESSURE, 1)
            for second in range(1, 7):
                await h._advance(1)
                notify(h, const.CHAR_BRUSH_TIME, 0, second)
            assert h.c.data["live_pressure_stale"] and h.c.data["pressure"] is None
            assert len(h.connections) == 1
            notify(h, const.CHAR_PRESSURE, 1)
            assert not h.c.data["live_pressure_stale"]
            assert h.c.data["pressure"] == "normal"
            await h._advance(16)
            assert len(h.connections) == 2  # One recovery for complete silence.
            assert h.c._session_active

    asyncio.run(exercise())


def test_hung_connection_attempt_is_bounded_during_pickup():
    async def exercise():
        async with brush() as h:
            attempts = []

            async def connect(*args, **kwargs):
                attempts.append(h.clock.now)
                if len(attempts) == 1:
                    await asyncio.Future()
                return await h._connect(*args, **kwargs)

            h.c._async_establish_brush_connection.side_effect = connect
            start_direct(h)
            await h._feed(8)
            await h._advance(const.DIRECT_CONNECT_TIMEOUT_SECONDS + const.DIRECT_CHECK_SECONDS)
            assert len(attempts) == 2 and h.c.data["live"]

    asyncio.run(exercise())
