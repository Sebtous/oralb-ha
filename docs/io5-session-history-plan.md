# Brushing history for the Oral-B iO Series 5

Implementation plan for firmware 42 and BLE protocol 9, based on Oral-B Live
`0.7.51b1` at `f5978ee`. No capture from this particular handle was available.

**Build the Brushing History card alongside Toothbrush Card.** Keep the
existing live timer and recap. Extend `oralb_live` to store each completed
session under a stable local ID, calculate its time and pressure score and
serve the last N records to the dashboard and automations.

**The first region work is option A only.** Reverse-engineer the Oral-B
app's live and offline data processing on this handle. Establish which
inputs and results we can recover and validate. Reproducing the vendor
model, training a personalized model and classifying individual surfaces
are deferred. The card can ship even if region data remains unavailable.

## Agreed architecture

```mermaid
flowchart TD
    Brush["iO 5"] --> Coordinator["oralb_live coordinator"]
    Coordinator --> Live["Live HA entities"] --> Timer["Toothbrush Card"]
    Coordinator --> Finalize["Finalize or reconcile session"]
    Coordinator --> Buffer["Bounded sample buffer"]
    Finalize -->|Summary and score| History["Per-brush session history"]
    Buffer --> Processor["Optional SessionProcessor"]
    Processor -->|Validated result for this revision| History
    History --> Query["oralb_live.get_sessions"]
    Query --> Card["Brushing History card"]
    Query --> Automations["HA automations"]
```

HA owns capture, session boundaries and persistence. The internal
[`SessionProcessor` interface](#replaceable-processing-api) lets the analysis
change independently of Bluetooth, storage, scoring and the public HA action.
Keep processing local and run the first capture trial alongside the card work.

## What is feasible?

These are engineering estimates for one developer familiar with Python and HA.
They exclude waiting for real sessions, upstream reviews and deployment to
other households. The numeric thresholds below are proposed acceptance tests.

| Deliverable | Feasibility | Effort | Deciding test |
|---|---|---|---|
| Inspect existing summaries and recover some recent history | High if recorded | A few hours | Two distinct starts and their pressure attributes survive a history query |
| Durable per-brush history and query action | High | 2–4 days | Late corrections, restarts and pauses leave exactly one row per session |
| Last-N card and a transparent time/pressure score | High | 2–4 days | Rows work on a phone, including missing readings and two sessions in one hour |
| Verify direct pressure and motion on firmware 42 | Promising | 1–2 days | Timestamped samples arrive continuously on the actual HA Bluetooth path |
| Reliable capture, replay, quality checks and optional timelines | Medium to high | 3–5 days | Packet loss is visible and the existing live card stays responsive |
| Replaceable processing interface and replay tests | High | 1–2 days | Two processors consume the same fixture without changes to the card, coordinator or history schema |
| Option A, trace the app and document live and offline processing | Promising for understanding the data path | 2–5 days for the first investigation | Identify which device produces each result and what is retrievable after a session |
| Display six-region estimates from the verified path | Conditional | Estimate after option A | A local source supplies validated region times or intervals. Otherwise show why estimates are unavailable |

### What the fork already knows

* [Last session](../custom_components/oralb_live/sensor.py) has a start time
  and attributes for duration, target, mode, pressure events and seconds,
  mean/peak force, source and optional display face. It also exposes battery
  diagnostics that can change **between** sessions. The
  [coordinator](../custom_components/oralb_live/coordinator.py) saves up to
  64 retained-record identities for deduplication. Those keys cannot
  reconstruct 64 summaries.
* The [connection options](../README.md#connection-options) matter. In
  **Home Assistant direct**, HA owns the handle's single active BLE connection
  and builds the result locally. The current direct path skips saved-record
  recovery. In **Charger/app compatible**, the phone can use the handle.
  Without a matched iO Sense, HA relies on any available advertisements while
  brushing and can briefly connect afterwards. The app can prevent live
  collection. Advertisements distinguish high from non-high pressure.
  They cannot distinguish low from normal pressure.
* [FF29](protocol.md#retained-session-summary-ff29) supplies the latest saved
  summary. FF22 supplies the brush clock to date it. The
  [decoder registry](../custom_components/oralb_live/protocol.py) maps protocol
  9 to the verified 7/8 layout. The [dispatch test](../tests/test_protocol.py)
  reuses a protocol-8 fixture. Validate duration, pressure units, target, ID
  and clock on the iO 5 before trusting all fields. FF29 contains no trajectory
  or list of sessions. Several sessions missed while HA was offline may be lost.
* [FF09 and FF26](protocol.md#pacer-numbering) describe timed prompts. The
  existing `sector` and `quadrants_covered` must keep their current meanings.
  Someone could brush the same side for every prompt. Never use these fields
  to train a position model or award spatial coverage.

## 1. Start collecting useful history

**Quick check on the installed version.** Inspect the brush's *Last session*
entity in Developer Tools → States after the normal 20-second pause window,
then again after a later sync. Check `duration_seconds`, `high_pressure_seconds`,
`low_pressure_seconds`, `source` and `session_id`. If Recorder includes it,
try the [history REST endpoint](https://contributors.home-assistant.io/core/internals/rest-api/)
with full attributes, for example from an authenticated HA frontend.

```text
GET /api/history/period/<start>?filter_entity_id=<last_session_entity_id>&end_time=<end>&significant_changes_only=0
```

Use URL-encoded dates. Omit `minimal_response` and `no_attributes`.
The [Recorder history action](https://www.home-assistant.io/actions/recorder.get_history/)
omits attributes, and [Recorder](https://www.home-assistant.io/integrations/recorder/)
normally keeps 10 days. A one-time import can group rows by brush and session
start **state**, retaining the latest coherent revision. Drop unavailable
states and battery-only repeats. Check clock corrections against the retained
ID and timing. Flag ambiguous matches for review. Avoid guessing missing
sessions from the duration sensor, which can repeat the same value.

**Durable implementation.** Add a small, testable `history.py` in
[`custom_components/oralb_live`](../custom_components/oralb_live/).

1. Assign an opaque local ID at session confirmation and carry it through
   the active, paused and resumed fragments. Use the existing boundary logic
   in `_finalize_pending_session` and `_resume_finalized_session`. Publish a
   snapshot at finalization and upsert the same ID on later changes.
2. In `_async_reconcile_session_record`, update the matched row even when
   `updates_latest_session` is false. Use the parsed record and the resolved
   match, since the latest entity may now describe a different brushing.
   Attach the existing (brush timestamp, session ID, user ID) tuple as an
   alias within that brush. Persist the unresolved local matches across
   reloads, retaining their current time limits and non-overlap checks.
   Keep the FF22 clock correction. Accept a genuinely new dated record once.
   Preserve matching live motion, face and pressure detail when totals
   are refined.
3. Extend the existing per-brush HA `Store` with versioned summary rows and
   aliases. Load before starting callbacks. Migrate the timestamp and key
   history, leaving old installs without invented rows. Serialize saves of
   rows and replay keys together, flush on unload, and protect newer revisions
   from late writes. Keep, for example, 100 summaries independently of the
   display limit of 10. Prune associated details and support clearing history.
4. Keep date/time in UTC and display locally. Record device and optional
   profile, active duration, target and its source, mode, pauses if known,
   pressure totals and counts, valid force statistics, per-field source,
   missing time, capture quality and analysis versions. Assign a profile to
   a dedicated handle or allow an explicit selection on a shared handle.
   Leave the person unknown when unassigned. The protocol user ID alone
   cannot establish who brushed.

## 2. Serve the dashboard and automations

Provide a read-only [HA action with a response](https://contributors.home-assistant.io/core/integrations/actions/).
Register it once in `async_setup` with `SupportsResponse.ONLY`, describe it
in `services.yaml` and translations, and resolve the selected brush device to
its coordinator. Validate access to the brush's Last session entity with
[HA permissions](https://contributors.home-assistant.io/core/internals/permissions/).
Return a clear error for a missing, unauthorized or unloaded device.

```yaml
# Proposed interface, available after implementation
action: oralb_live.get_sessions
data:
  device_id: "<brush device ID>"
  limit: 10
response_variable: brushing
```

Return `schema_version`, `revision` and `sessions` newest first by start,
with a stable ID tie-breaker. Bound the limit and support a single-session
detail query by local ID. Return null for unavailable measurements. Keep raw
packets out of this API. A small history revision sensor lets clients refresh
on changes to older rows without copying the whole list into entity attributes.

For example, if A ends at 07:10 and B at 07:45, then a late saved record
matches A and revises its duration, the query must still return B then A.
Only A's measurements and revision change. The daily count remains two.

### Brushing History card

![Brushing History design with a green 88, an estimated range, red and amber scores, and an unavailable score](images/io5-brushing-history-preview.png)

*Design reference with simulated sessions. The mouth graphic illustrates
the view when a validated processor can supply estimates.*

Build this [companion card](https://contributors.home-assistant.io/frontend/custom-ui/card/)
alongside [Toothbrush Card](https://github.com/mtheli/toothbrush-card#session-recap)
using the [WebSocket `call_service` response](https://contributors.home-assistant.io/core/internals/websocket-api/)
with `return_response: true`. Fetch on load, reconnect and revision change.
The card maintainer [requested a similar action for Oclean](https://github.com/deniskie/ha-oclean-integration/issues/214),
so the same interface could support a future upstream view.

* Keep the last-N selector and rows for local date/time, active duration,
  high-pressure seconds and score. Open the latest row initially. Keep the
  selected session by ID across refreshes and allow collapsing it.
* Make the **score** the strongest visual element in every row. Use a
  fixed-width tinted badge, bold tabular digits and a continuous gradient
  from red at 0 through amber at 50 to green at 100. In the expanded row,
  repeat the larger value out of 100 beside “Time and pressure only”.
  Preserve the number and an accessible label in both themes.
* Show both bounds for a range. Use its lower bound for color and explain
  the missing time. Give an unavailable score a neutral gray dash and a
  reason in the detail view. A measured zero still gets a red **0**.
  The backend supplies numeric bounds and the reason. The card owns color
  and formatting, so a change of theme cannot change the score.
* Expand one row at a time. Show the pressure bar and seconds for normal,
  low, high and unknown, along with source, target and pauses if known.
  Show the six-region mouth diagram only for validated estimates. Otherwise
  show the reason in that space. Stack the two panels on narrow screens.
  History remains usable while the brush is asleep.
* Color the teeth in each region using the same continuous red-to-amber-to-green
  gradient as the score. Divide the session target equally across six regions.
  For a two-minute target, 0 seconds is red, 10 seconds is amber and 20 seconds
  or more is green. Keep the actual seconds visible. Use neutral gray when
  the target or estimate is unknown. Region colors do not affect the score.

## 3. Verify firmware 42 and capture inputs

Run this experiment alongside the history work. Start with one opt-in capture
on the existing direct client. Keep the phone app disconnected for those runs.
Use a [connectable adapter or proxy](https://contributors.home-assistant.io/core/integrations/bluetooth/).
Avoid a second BLE client. [Oral-B Motion](https://github.com/hanansen/ha-oralb-motion)
is a useful iO 6 tilt demonstration with provisional axis mapping. Running two
active clients would compete for this handle.

| Signal | Starting point | Verify on the iO 5 |
|---|---|---|
| FF04, FF07, FF08, FF26 | State, mode, elapsed timer and pacing schedule | Align start, stop, pauses, target and active seconds against observed events |
| FF0B | [Pressure state, signed force and drive fields](protocol.md#pressure-payload) | Log payload lengths and raw timestamps, check state against the ring and exclude negative startup force from force statistics. The drive angle concerns the head oscillation |
| FF0D | [Existing Comino decoder](../custom_components/oralb_live/protocol.py) | Check for 20 bytes ending in `10 80`, two newest-first records and signed gyro then acceleration. Reject unmatched formats without breaking the live connection |
| FF29 and FF22 | Saved summary and clock | Compare several sessions of different lengths and modes with local totals and wall time, including a stale read and the later committed record |

[Kashyap's iO 5 experiment](https://abhay.fyi/teethmaxxing/) reports
overlapping FF0D pairs every 40 ms. A [firmware update report](https://www.reddit.com/r/homeassistant/comments/1xpmgd2/streaming_oralb_io5s_motion_sensor_data/)
describes the move to firmware 42 / protocol 9 and one pressure reading per
update instead of two. Treat both as leads. The repository also documents a
different 20-byte motion format and an approximate 30 Hz rate. Measure each
stream independently.

**First capture set**

1. Log firmware, protocol, transport, GATT capabilities and each relevant
   notification's characteristic, bytes and monotonic receive time, with a
   UTC anchor. Mark motor-off poses if available, deliberate turns and a short
   motor-on run in air. Compare stationary axes, movement and pressure.
2. Record three ordinary full sessions including one pause/resume and one
   change of starting region. Record pickup-to-first-sample latency. Compare
   against a nearby local adapter if the normal proxy loses samples.
3. Use the existing compatible mode to check recovery after an offline session.
   To compare **the same** live and saved session, use a separate diagnostic
   read of FF29 and FF22 after direct release and settling, before another
   brushing. Keep that experiment out of production scheduling. Check
   whether saved low/high totals partition active time as expected.
4. Replay the captures without BLE. If the timestamp unit proves to be
   milliseconds, handle a 16-bit wrap every 65.536 seconds. Reorder the
   records chronologically, deduplicate overlapping samples, check conflicting
   duplicates, and distinguish wraps from resets after reconnects. Verify
   clock offsets between FF0B and FF0D before joining them. Never assume
   that notification arrival time is sample time.

**Pass condition.** Report unique samples per second, initial time missed,
largest gap, missing fraction over the **entire** motor-on period and any
buffer drops. Aim for ≥95% valid motion time and no unexplained gap over
one second in each of the three runs. Check pressure separately. Benchmark
the current timer responsiveness and Recorder writes with capture off/on.
If the proxy fails, first move it closer or try a local adapter. If direct
capture fails, keep history and pressure, and investigate the app path below.

## 4. Keep high-rate data out of Recorder

At 25 notifications/s for each of two streams, a 120-second session produces
about 6,000 notifications. With 20-byte FF0D and 10-byte FF0B payloads that
is **90,000 bytes** before metadata and transport overhead. Overlapping motion
records could yield only 3,000 unique samples. This is a small buffer. The
avoidable cost comes from broadcasting each sample to every listener and
[recording changing attributes](https://contributors.home-assistant.io/core/entities/state-attributes/).

* In [`const.py`](../custom_components/oralb_live/const.py) `CHAR_SENSOR_DATA`
  exists but is absent from both subscription lists. Add an optional FF0D
  subscription in `_async_subscribe`, with the existing ownership check and a
  dedicated callback that skips `_push()`. Unavailable motion must leave
  required subscriptions intact.
* FF0B already calls `_apply_pressure` and then `_push()` on each notification.
  Keep full-rate processing. Coalesce **publication** of force, raw payload
  and drive attributes to around 1 Hz, preserving prompt pressure category
  transitions, stop and timer updates. Separate the internal latest sample
  from the published snapshot so unrelated updates cannot leak every packet.
  Check existing consumers of raw attributes before changing their cadence.
* Use a bounded per-session buffer in a separate `capture.py`. Preserve
  samples while a start is being confirmed, discard menu-only captures and
  separate paused intervals. Cap memory for long runs, flag truncation, and
  drop optional data before delaying the timer. Measure durations using
  timestamp deltas with a staleness limit derived from the observed cadence.
  Leave gaps unknown instead of holding the previous pressure across them.
* After stop, commit the basic record and score independently. Supply the
  processor with the full timestamped sequence. Derive one-second summaries
  for display separately. Run analysis [off the event loop](https://contributors.home-assistant.io/core/internals/blocking-operations/).
  Apply analysis only to its matching session ID and input revision. A late
  resume invalidates the old result.
  Use a separate local process only if inference dependencies or CPU cost
  justify it. That process receives batches and never owns Bluetooth.
* Keep summaries by default. Make raw logging opt-in with a short expiry,
  separate from entity attributes and normal logs. Allow explicit export of
  sanitized replay fixtures. Keep device addresses, names, videos and private
  model files out of the repository. Plan for incomplete captures after HA
  restarts. A recovered summary cannot recreate missing motion.

## 5. Score what can be measured

Start with a **time and pressure** score. Display the underlying seconds and
keep estimated location separate. This is a configurable routine measure.
It cannot establish teeth cleanliness or whether each tooth was reached.

Let `D` be active seconds, `T` the configured target, `N` confirmed normal
pressure seconds and `U` seconds with unknown pressure. For positive, valid
`D` and `T`, use the following proposed version 1.

```text
duration_fraction = min(D / T, 1)
lower = 100 × duration_fraction × N / D
upper = 100 × duration_fraction × (N + U) / D
```

Return `score` with numeric bounds `lower` and `upper`, a formula `version`
and a nullable `reason`. Round each bound to the nearest integer, with ties rounded up.
Show a single number when the rounded bounds agree. Otherwise show a range.
Return null bounds and a reason when more than 5% is missing, the target
is unknown, or the source cannot distinguish all three pressure states.
For verified FF29 totals
only, derive normal time as duration minus low and high after consistency
checks. A passive zero for low pressure is insufficient evidence. Do not mix
live and retained seconds or double-penalize event counts. Save the formula
version and the target used at the time.

For example, 120 seconds against a 120-second target, with 105 normal, 10 low
and 5 high, scores **88/100**. A long run in air could meet the timer target
but receive little credit if the brush correctly reports low pressure. Verify
this with the in-air test. Report pauses, longest high-pressure spell and
repeated short sessions as context when known. Keep frequency and consistency
as trends across sessions.

## 6. Reverse-engineer the Oral-B app's processing (option A)

**Question to resolve.** Does this firmware expose region results, recorded
motion that the app analyzes later, or only live samples and a saved summary?
The [existing research](protocol.md#motion-data-and-mouth-position-inference)
documents a vendor classifier. Its outputs and availability on this
particular app build and handle still need verification.

### Investigation and deliverables

1. **Compare live and offline sessions.** Record the app version, firmware,
   protocol, start and stop times and what the app displays. On an owned
   Android phone, use [Bluetooth HCI logging](https://source.android.com/docs/core/connect/bluetooth/verifying_debugging)
   with HA disconnected. Compare a live app session with two distinct
   sessions brushed while both clients are disconnected, followed by one
   sync. Use different durations so each can be identified. Filter locally
   to this brush and discard unrelated traffic.
2. **Trace each field back to its source.** Compare FF0B pressure, FF0D live
   motion, FF29 totals and FF22 time with the app result. Check whether the
   app requests [FF0E batches using FF21](protocol.md#motion-data-and-mouth-position-inference),
   which session IDs are returned and whether the payload contains raw
   motion, region totals or both. Observe the app's own exchanges. The HA
   integration stays read-only during this work.
3. **Document the transformations.** Compare BLE captures with the app's
   local parsing and preprocessing logic. Trace device timestamps, duplicate
   removal, axis order, scaling, sample rate, gaps and pressure alignment.
   Check the reported 26-sample windows against actual cadence. Identify
   recurrent state resets, voting, out-of-mouth rules and any mapping from
   detailed labels to the six displayed regions. Record which steps occur
   on the handle and which require the app. BLE logs alone cannot reveal
   app-side computations. Mark each finding as observed,
   inferred or unresolved. Keep proprietary code and weights out of the fork.
4. **Separate agreement with the app from accuracy.** Compare an interval
   spent on one side with one that changes sides at similar duration and
   pressure. Mark actual movements independently of the pacer. Check the
   result against these marks as well as the app display. A plausible map
   based on elapsed time alone must fail this test.
5. **Deliver a decision.** Save a firmware-specific signal map, sanitized
   replay fixtures, expected outputs and a short report on whether live
   capture is essential. Document what the supported HA path can reproduce
   locally. This investigation can succeed even if region data is unavailable.

| Finding | What to do in the first release |
|---|---|
| Verified region intervals or totals can be read locally | Map them through the processor, preserve their source and validate before displaying them |
| Motion is available but the vendor model is required to infer regions | Keep optional capture and replay. Show “Region estimation unavailable” while the model work is deferred |
| Only saved summaries can be recovered after brushing | Retain duration and pressure. Mark missing motion for offline sessions and test direct capture for future sessions |
| An unverified control write or app-only service would be needed | Document that dependency and keep the read-only fallback |

### Replaceable processing API

Define a small internal Python interface in `processing.py`. The coordinator
receives a processor selected by configuration from a registry of known
implementations. A pipeline may replace preprocessing, inference and
postprocessing together. The public `oralb_live.get_sessions` action remains
the same for every implementation.

```python
class SessionProcessor(Protocol):
    processor_id: str
    version: str
    input_schema_version: int

    def analyze(self, session: SessionInput) -> AnalysisResult: ...
```

* **Input.** Use an immutable, versioned `SessionInput` with local ID, input
  revision, firmware/protocol, optional profile, active intervals, target,
  pressure summary and capture quality. Include available timestamped
  pressure and six-axis samples at native resolution, units, gaps and any
  verified device-reported region data. Use elapsed milliseconds from a
  shared origin and preserve pause boundaries. Missing channels stay absent.
  Decoding packets, correcting clocks and removing transport duplicates
  belong to capture. Scaling for a particular model, resampling, windows,
  label mapping and confidence policy belong to the processor.
* **Output.** A versioned `AnalysisResult` carries status (`ok`, `unavailable`
  or `failed`), a reason when needed, source, processor ID/version and
  optional model version. An accepted result supplies six dwell times
  (upper/lower × the brusher's left/front/right), out-of-mouth and unknown
  time, plus optional confidence and labeled intervals. Keep aggregate-only
  results valid without fabricating a timeline. Represent durations in
  milliseconds internally and convert to seconds at the card API boundary.
* **Validation.** Require nonnegative, finite durations summing to active
  time within documented clock precision. Reject overlapping intervals,
  intervals outside motor-on time and unsupported label mappings. Account
  for unassigned time explicitly. Never infer location from FF09 or fill
  missing regions with zero. Only join pressure and location when their
  timestamps align. The history layer owns what gets published.
* **Execution.** The processor receives data only and has no BLE, HA or
  storage dependency. Run it in a worker with bounded concurrency. On a
  timeout, exception or invalid output, keep the summary and score and
  record why analysis failed. Reject stale results after a resume, corrected
  input, processor change or deletion. Store the processor and input versions
  with accepted output. Reprocessing is explicit and requires retained inputs.

Start with a **summary-only fallback** that returns `unavailable` for regions.
Use an **app-derived processor** only for transformations verified in option A.
A future model can implement the same contract and be registered under its
own ID. Test the interface by swapping in a test processor and replaying the
same fixture. The session ID, pressure values, score, HA action schema and
card code must remain unchanged.

### When to enable the map

The [iO 5 write-up](https://abhay.fyi/teethmaxxing/) reports 63% fine-label
accuracy across 14 electric sessions from three participants. Its side
and jaw scores are separate. They do not establish joint six-region accuracy
on this handle. Keep the map conditional on independent validation.

As initial acceptance targets, compare against a time/order baseline on
separate days. Aim for mean absolute dwell error ≤5 seconds per region on
two-minute sessions, ≥80% of motor-on time classified and ≤3 seconds
assigned to a deliberately absent region in each challenge. Count missing
time when evaluating coverage. If these checks fail, keep region estimates
out of the UI and retain the same time and pressure score.

## Delivery order and regression checks

1. **First change** — persisted rows and `get_sessions`. Extend
   [boundary](../tests/test_session_boundaries.py),
   [reconciliation](../tests/test_session_reconciliation.py) and
   [restart](../tests/test_sensor_restart.py) tests with reload, late
   continuation, clock correction across midnight, two quick sessions, an
   older correction, duplicate recovery, equal durations and pruning.
2. **In parallel with collecting evidence** — card, quality flags and score.
   Test unknown target, all-low pressure, negative startup force, a missing
   interval, passive-only data, device isolation, permission denial and a
   late change to a previous row. Enable scoring only for validated sources.
   Check 0, 50, 100, a range and a missing score in both themes at phone
   and desktop widths. The dashboard must work with region analysis disabled.
3. **Separate opt-in change** — FF0D capture and FF0B publication control.
   Add sanitized firmware-42 fixtures to [protocol tests](../tests/test_protocol.py)
   and replay duplicate, wrapped, malformed, missing and out-of-order frames.
   Simulate rejected subscriptions, a stale client, reconnect, buffer overflow
   and reload during analysis. Confirm there is no per-packet entity update.
4. **Processor interface** — register the fallback and a test implementation.
   Verify consistent replay, invalid output rejection, timeouts, missing
   channels and an old result arriving after the session has changed.
5. **Option A** — compare the live and offline app paths, document the
   transformations and replay the verified steps behind `SessionProcessor`.
   Enable the map only if the findings and accuracy checks support it.
   Leave model reproduction and training for a separate decision.
