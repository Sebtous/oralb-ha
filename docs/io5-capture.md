# iO 5 firmware 42 verification

The integration has been exercised with simulated Bluetooth traffic on HA
Core 2026.12.2. No recording from this handle has been used. These checks
separate live pressure, motion availability and the app investigation.

## First check on a direct connection

1. Install the [fork and card](../brushing-history-card/README.md). Keep
   **Home Assistant direct**. Leave raw capture off. Keep the phone app
   disconnected. No Android device is needed for these steps.
2. Check that the empty card reports no completed sessions. Complete an
   session by brushing past the target. Check that the timer continues until
   the motor stops, then look for the result immediately. For an early stop
   or an unknown target, allow about 20 seconds for possible resumption.
   Compare its duration, target, pressure and start with **Last session**
   and the handle timer. Reopening the dashboard should show the same row.
   If a score is missing, expand the session to see why.
3. For an optional signal check, open **Settings → Devices & services →
   Oral-B Live → Configure** while the brush is idle. Enable **Capture raw
   motion and pressure in direct mode**. This option reloads the entry.
   The integration uses the same direct connection and requests optional
   FF0D notifications. It makes no FF21 stream-control writes.
4. Record one full session. Note any delay before the HA timer starts.
   For a second run, pause briefly, then resume while the handle timer
   continues. Check for one row, one pause and no added motor-off time.
   For a third run, start on another side. Note the side and approximate
   change times independently of any pacer prompts.
5. Check **Developer Tools → Actions → Oral-B Live → Get brushing sessions**
   after each completed session. Select the handle and set the limit to 1.
   Look at `pressure`, `score`, `capture_quality` and `analysis`. Wait for
   processing to finish if the reason is `analysis_pending`.
6. For offline replay, an administrator can use **Export recent capture**
   within 15 minutes of finalization, before another session completes or
   the entry reloads. Save just the action response as a local JSON or YAML
   file. Disable raw capture after collecting the examples.

```yaml
action: oralb_live.export_capture
data:
  device_id: "replace_with_the_brush_device_id"
```

The export contains firmware and protocol, active intervals, relative
arrival times, FF0B/FF0D payloads and a drop count. It omits wall time,
Bluetooth address, owner label and local session ID. Motion data is personal.
Keep it private. Do not share HA credentials, logs, traces or backups.
The [offline report](../tools/README.md#replay-a-brushing-capture) usually
suffices to check transport quality.

## What to check

| Signal | Current interpretation | Firmware 42 evidence still needed |
|---|---|---|
| FF04, FF08, FF26 | State, timer and configured target | Compare timer and target before and after a pause |
| FF0B | 0 low, 1 normal, 2 high. Signed force. Direct pressure held for at most 200 ms | Compare with ring feedback and measured cadence. Negative startup force is excluded from force statistics |
| FF0D | Only 20-byte Comino pairs ending in `10 80` are decoded. Newest first, signed gyro XYZ then acceleration XYZ | Confirm marker, sample order, overlapping pairs, actual rate, gaps and clock units |
| FF29, FF22 | Saved summary and clock in compatible mode. Protocol 9 uses the 7/8 layout provisionally | Verify session identity, target, low/high tenths of a second and clock against independent observations |
| FF09 | Timed pacer | No spatial inference |
| FF0E, FF21 | Batched stream and control described in earlier [app research](protocol.md#motion-data-and-mouth-position-inference) | Establish whether the app uses this path on firmware 42 and what remains available after disconnect |

A full two-minute recording at 25 notifications per second on each channel
is about 6,000 notifications. The cap is 30,000 packets across both channels
and 128 fragments. Above the cap, optional data is dropped and counted.
A disconnect breaks the device-clock sequence without counting a pause.
Pressure coverage uses the observed category and bounded elapsed time even
with capture off. Missing observations, including a late join, remain unknown.

Look for at least 95% estimated motion coverage on each run, no unexplained
gap over one second, and zero dropped packets. Inspect pressure separately.
The gap estimates use notification arrival times. Device ticks are unwrapped
independently per channel and fragment. Their units and cross-stream
alignment are unverified. A high sample count alone cannot validate a map.
If there are no FF0D samples, check whether packets are absent or rejected
by the decoder before considering a different transport.

## Option A and processor boundary

The shipped `summary_only` processor returns an explicit unavailable reason.
No phone is needed for normal history or pressure scores. Without an
app-side trace or a verified local source of region results, we cannot
determine which positions the app inferred, or whether results can be
recovered after offline brushing. No model or app assets ship here.

The next app experiment compares a live session with two distinct offline
sessions followed by a sync. Collect evidence on a separate app connection
with HA disconnected. Do not compete for the handle's single connection.
Compare device records against the app's per-session results and independently
marked side changes. See the [experiment and accuracy criteria](io5-session-history-plan.md#6-reverse-engineer-the-oral-b-apps-processing-option-a).
Direct mode deliberately skips saved-record recovery. A comparison with
FF29 requires a separate compatible-mode test or diagnostic read.

A validated implementation can register a `SessionProcessor` in
[`PROCESSORS`](../custom_components/oralb_live/processing.py). A second
registered processor enables the options selector. Supply a processor ID,
version, input schema version and `analyze(session)`. The processor receives
immutable summaries, relative active intervals, sample tuples and quality.
Return six dwell times in `REGIONS` order, unknown and out-of-mouth time,
all in integer milliseconds. They must sum to the active duration. Optional
intervals must fit active fragments without overlap and agree with the
totals. The stored result contains aggregate seconds. A failed or timed-out
analysis leaves the score intact. Replaying a fixture with two processors
is covered in [the history tests](../tests/test_brushing_history.py).
