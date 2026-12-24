# Oral-B Live card

A standalone Lovelace card for the [Oral-B Live integration in this fork](../README.md).
It follows the Home Assistant user's language (Dutch or English) and theme.
All artwork and translations are in [oralb-live-card.js](oralb-live-card.js).
The card works independently of Toothbrush Card and Brushing History.

## Install on Home Assistant OS

1. Keep this fork's `oralb_live` integration installed. For iO Series 5, use
   **Home Assistant direct** for three-state pressure. Keep **Last session**
   and **History revision** enabled on the brush.
2. Copy [oralb-live-card.js](oralb-live-card.js) to
   `/config/www/oralb-live-card.js`. If you create the `www` directory for the
   first time, restart Home Assistant. No build step is required.
3. Under **Settings → Dashboards → ⋮ → Resources**, register
   `/local/oralb-live-card.js?v=4` as a **JavaScript module**. Enable
   Advanced mode in your profile if the resource controls are hidden.
   Refresh the dashboard on the panel. On updates, replace the file and
   increment the URL's version.
4. Add **Oral-B Live** to the dashboard. Select the toothbrush and arrange
   the sectors by dragging or using the arrows. For a square NSPanel Pro,
   use one full-width card in a dedicated view with the usual HA header.
   The layout reserves space for the header and dashboard margins.

## Installeren in het Nederlands

Kopieer [oralb-live-card.js](oralb-live-card.js) naar
`/config/www/oralb-live-card.js`. Voeg onder **Instellingen → Dashboards →
⋮ → Bronnen** de URL `/local/oralb-live-card.js?v=4` toe als JavaScript-module.
Vernieuw het dashboard, voeg **Oral-B Live** toe en kies je tandenborstel.
Zet de taal van het Home Assistant-profiel op het wandpaneel op Nederlands.
De kaart en de instellingen volgen die taal automatisch.

Het aantal sectoren van de borstel heeft voorrang. De kleuren tonen hoeveel
tijd er voor elke sector is verstreken. De kaart meet geen tandpositie.

Een geel Bluetooth-pictogram met een waarschuwing rechtsboven betekent
dat de borstel wakker is en Home Assistant alleen Bluetooth-uitzendingen
ontvangt. Een geel antennepictogram betekent dat er een directe verbinding
is, maar dat het laatst gemeten signaal zwak was. De standaarddrempel
is −80 dBm. Je kunt deze aanpassen in de kaartinstellingen. De waarschuwing
verdwijnt 30 seconden na de meting. Beide pictogrammen verschijnen alleen
in de directe verbindingsmodus.

Drie grijze balkjes betekenen dat de druk onbekend is. Bij een pauze
verdwijnt de drukindicator en knippert de verstreken poetstijd.
De timer loopt door als je het poetsdoel bereikt. Stop je daarna, dan
verschijnt het resultaat meteen. Onder de confettidrempel zie je één tip
voor de volgende poetsbeurt. Bij een onbereikbare borstel toont de kaart
een grijze batterij met een korte uitleg.

## Optional YAML configuration

The only required option is the device ID of the handle, available at the
end of its device page URL. The example uses the default orders.

```yaml
type: custom:oralb-live-card
device_id: "replace_with_the_brush_device_id"
num_sectors: 4
sector_order: [lower_left, lower_right, upper_left, upper_right]
sector_order_6: [lower_left, lower_front, lower_right, upper_right, upper_front, upper_left]
confetti_threshold: 80
rssi_threshold: -80
```

- **Sectors** selects 4 or 6. The reported count wins when the brush
  supplies a supported count. The configured count is the fallback.
- **Sector order** maps successive timed prompts to the brusher's left,
  front and right. Use each zone once. `sector_order` applies to the selected
  count. Optionally use `sector_order_6` for the other layout, or
  `sector_order_4` if you selected 6. The editor remembers both orders.
- **Confetti above** accepts integers from 0 to 100. Only a confirmed single
  score strictly above the threshold triggers confetti. Set it to 100 to
  disable the effect. The card respects reduced motion.
- **Weak signal at or below** accepts whole numbers from −127 to −1 dBm.
  At the default of −80 dBm, a recent −90 dBm reading triggers the warning
  and a −70 dBm reading clears it.

## What to expect

- **Charging** shows the reported battery percentage. The last bar pulses
  until full. At 100% only the battery graphic and percentage remain.
  A dash means no battery reading.
- **Unavailable** shows a gray battery without a percentage when the brush
  is asleep, unreachable or only has a retained state. Press the on/off
  button to wake it.
- **Bluetooth warning** appears at the top right in Home Assistant direct
  mode when the brush is awake and the direct link is down, even if the
  last reading came from a direct connection. During brushing it also
  warns when the integration reports `live_pressure_stale` on a connected
  brush. The warning takes priority over weak signal and clears when
  pressure returns. It tracks the current connection
  even on the pause and recap screens. Retained states, sleep and
  charger/app-compatible mode suppress the warning.
- **Antenna warning** appears instead when the direct link is active and
  the last advertisement had a weak signal. It clears on a stronger reading
  or 30 seconds after the sample, whichever comes first. The card uses
  `rssi` and `rssi_read_at` on the main toothbrush sensor. It skips
  undated readings from older integrations. A connected brush may stop
  advertising, and the receiving scanner may differ from the connected
  adapter. A weak broadcast alone cannot establish packet loss.
- **Start brushing** shows the brush's target when available. Start the
  brush to begin. The card sends no commands to the brush.
- **Brushing** counts up using the brush timer. The blue outline follows
  the pacer. Colors progress from pink through amber to green as each
  prompt runs. The card uses reported sector timing, then the schedule or
  equal divisions of the target as available. These are timed prompts,
  independent of actual tooth position. With no target, the teeth stay
  neutral and the timer shows elapsed time without a progress bar.
- **Pressure** highlights the short bar red for low, middle green for normal
  or tall red for high. All three are gray when the reading is inconclusive.
  Bluetooth broadcasts can establish high pressure only.
- **Paused** freezes and flashes the elapsed time and hides pressure.
  Stopping early or without a known brush target leaves 20 seconds to resume.
  Four seconds of timer inactivity can also look like a pause. A continuing
  timer resumes the live display.
- **Session complete** appears immediately when the motor stops at or beyond
  the brush's target. Keep brushing past the target and the timer keeps
  counting up. In direct mode, if the brush restarts within two minutes
  and its timer continues, the next recap updates the same session.
  A timer reset starts a new session.
  The card reads the confirmed result from `oralb_live.get_sessions`.
  It shows the same duration, single score and provisional status as
  [Brushing History](../brushing-history-card/README.md#reading-the-card).
  **Estimated** means the score projects the measured pressure ratio over
  gaps. Adjust **Minimum pressure coverage for a score (%)** in the brush's
  integration options. The default is 95%.
  The integration may score a session using its history fallback even when
  the live target was unknown. Below the confetti threshold, one tip highlights
  the largest loss from duration, high pressure or low pressure. At the
  threshold there is no effect. Above it, confirmed scores get repeating
  confetti. The recap lasts 30 seconds from confirmation unless a new
  brushing session starts first.

The card looks up sensors by device and translation key, so custom entity
names work. It reads completed history after a stop and on relevant changes.
A stale or missing result never generates a local score. If the recap is
missing, check that the panel's user can read **Last session**, and inspect
the brush's `oralb_live.get_sessions` action response in Developer Tools.

## Development

From the repository root with Node.js, Playwright and Chromium installed,
run `node tests/test_oralb_live_card.cjs`. Set `CHROME_CHANNEL=chrome` to
use installed Chrome. The offline test simulates HA and a brush. To capture
screenshots set `CARD_SCREENSHOTS` to an existing output directory.

Tooth contours are adapted from [mtheli's Toothbrush Card](https://github.com/mtheli/toothbrush-card/blob/main/src/toothbrush-svg.js).
The MIT notice is included in the JavaScript file.
