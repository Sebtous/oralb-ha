# Brushing History

A standalone Lovelace card for the [Oral-B Live integration in this fork](../README.md).
Use the [Oral-B Live card](../oralb-live-card/README.md) or Toothbrush Card
for the live timer. Brushing History reads completed
sessions from Home Assistant, including when the toothbrush is asleep.

## Install on Home Assistant OS

1. Back up the existing integration before testing this fork. Install this
   checkout's `custom_components/oralb_live` folder under
   `/config/custom_components/`. If using `oralb_live.zip`, extract its
   contents directly into `/config/custom_components/oralb_live/`. Verify
   that `manifest.json` is directly inside that folder. Restart Home Assistant.
   Keep the existing brush entry and **Home Assistant direct** mode.
2. Copy [brushing-history-card.js](brushing-history-card.js) to
   `/config/www/brushing-history-card.js`. Create `www` if needed. If creating
   it for the first time, restart HA after copying. There is no build step.
3. Enable **Advanced mode** in your HA user profile if the resource controls
   are hidden. Under **Settings → Dashboards → ⋮ → Resources**, add
   `/local/brushing-history-card.js?v=5` as a **JavaScript module**. Refresh
   the dashboard. For a YAML-managed dashboard, register the same URL with
   `type: module` in your Lovelace resources.
4. Edit your dashboard, add **Brushing History**, and select the toothbrush.
   Pick the handle, even if a charger is also listed. Keep **Last session**
   and **History revision** enabled. To configure manually, use the device ID
   at the end of the toothbrush device page URL.

```yaml
type: custom:brushing-history-card
device_id: "replace_with_the_brush_device_id"
title: Brushing history
limit: 10
```

The title and limit are optional. The selector changes the displayed limit
for the current view. The configured limit is restored on dashboard reload.
Use 1–100. To update the card, replace the JS file, increment the URL's
`v` value and refresh. The card installs independently of the Python files.
Updating the integration from upstream can replace the fork and its actions.

## Reading the card

History begins with new sessions after installation. A confirmed stop at or
beyond the brush's target adds the session immediately. Earlier stops and
sessions with an unknown brush target have a 20-second pause window.
The newest session opens first.
Select a row to expand or collapse it. Dates use the HA time zone. The
card refreshes on reconnect and when the brush's history revision changes.

* **⚠ No live data** marks sessions with only Bluetooth broadcasts or a
  saved brush summary. Expand the row for details, including any recorded
  connection problem. A saved summary can still supply a score.
* **⚠ Insufficient live data** means HA captured some live readings but
  lacked enough usable pressure data to score the session. Direct pressure
  measurements must cover at least 95% of active time by default. Change
  **Minimum pressure coverage for a score (%)** in the brush's **Configure**
  dialog (1 to 100). This recalculates saved sessions too. Expand the row
  to see the measured coverage and required minimum when available. Motion
  samples alone cannot establish pressure coverage. A later saved summary that supplies a score clears
  this warning.
* **Target** uses the brush's pacer schedule or its saved session target.
  When neither supplied a positive value, the card shows **2:00 target
  (fallback)** by default. Change **History fallback target (seconds)** under
  **Settings → Devices & services → Oral-B Live → Configure** for that brush.
  The integration updates existing and new sessions with missing targets
  and recalculates eligible scores. It preserves brush-reported targets.
  A later saved record with an actual target replaces the fallback. No
  brush setting, live target entity or Recorder data is changed.
* **Score** multiplies the fraction of target time completed (capped at 100%)
  by the percentage of measured pressure time that was normal. Round once,
  with halves rounded up. **Estimated** means the measured ratio was used for
  missing time. The pressure bar still shows those seconds as unknown. A
  shorter sample may be less representative of the whole session. For example,
  90 normal seconds out of 114 measured during a 120-second session with a
  120-second target gives 79. This metric cannot establish cleanliness or
  coverage. Existing history is rescored on integration startup.
* **—** means the data was insufficient for a score.
  **0** means there was enough data to calculate zero.
* **Provisional** identifies a score based on the protocol 9 saved record
  layout pending hardware verification. Direct mode uses the observed
  pressure stream. Brief gaps remain unknown. Charger and advertisement
  readings alone cannot produce a score.
* **Estimated time by region** explains any unavailable estimate. The
  current processor does not infer position. With a validated processor,
  each region is red at zero, amber at half its share of the target and
  green at or above that share. For a two-minute target each share is
  20 seconds. The brusher's left is shown on the left. Region times never
  change the score.

### Bluetooth broadcast with no score

The **Target duration** entity can show a restored value even when there
was no schedule available for a particular session. A fallback fills that
gap. Broadcasts carry only a high-pressure flag. The other seconds remain
unknown because they could be low or normal. Changing the target cannot
recover those readings.

If you selected **Home Assistant direct**, check **Developer Tools → States**
while the motor is running. Look for `live_connection: true` and
`data_source: direct_brush` on **Toothbrush state** and `source: direct_brush`
on **Pressure**. The card can show connection failures recorded during new
sessions without three-state readings. If HA has no connectable path, check
the Bluetooth adapter or proxy. If the connection fails, check whether
another client such as the phone app has the brush's single connection.

## Automations and privacy

Use **Developer Tools → Actions → Oral-B Live → Get brushing sessions** to
inspect a result. In an automation, request the response with this action.

```yaml
action: oralb_live.get_sessions
data:
  device_id: "replace_with_the_brush_device_id"
  limit: 10
response_variable: brushing
```

The response includes `schema_version`, `revision`, `revision_entity_id` and
`sessions` in descending start order. Pass an optional `session_id` from
`brushing.sessions[0].id` to retrieve one row by its stable local ID. Each
row includes UTC start, duration and target in seconds, `target_source`
(`FF26`, `FF29` or `fallback`), pressure totals,
`score.value`, `score.main_loss` and analysis status. A later correction
can revise an older row.
Missing measurements are null. No raw packets are returned.

People with read access to the brush's Last session entity can read its
history, including any optional owner label. Each handle keeps its most
recent 100 summaries in HA storage. HA backups can include those summaries.
The administrator action `oralb_live.clear_history` requires the brush's
`device_id` and `confirm: true`. It removes that brush's history and recent
diagnostic capture and resets the cutoff. Existing sensors, Recorder,
backups and the handle's memory are separate.

See the [hardware test guide](../docs/io5-capture.md) for recording and replay.

## Browser regression test

With Node.js, Playwright and its Chromium browser installed, run
`node tests/test_brushing_history_card.cjs` from the repository root.
Set `CHROME_CHANNEL=chrome` to use an installed Chrome browser. The test
supplies simulated HA responses and runs offline in both themes at three widths.
