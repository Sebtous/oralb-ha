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
   `/local/oralb-live-card.js?v=1` as a **JavaScript module**. Enable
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
⋮ → Bronnen** de URL `/local/oralb-live-card.js?v=1` toe als JavaScript-module.
Vernieuw het dashboard, voeg **Oral-B Live** toe en kies je tandenborstel.
Zet de taal van het Home Assistant-profiel op het wandpaneel op Nederlands.
De kaart en de instellingen volgen die taal automatisch.

Het aantal sectoren van de borstel heeft voorrang. De kleuren tonen hoeveel
tijd er voor elke sector is verstreken. De kaart meet geen tandpositie.
Drie grijze balkjes betekenen dat de poetsdruk onbekend is. Bij een pauze
verdwijnt de drukindicator en knippert de verstreken poetstijd.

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

## What to expect

- **Charging** shows the reported battery percentage. The last bar pulses
  until full. A dash means no battery reading.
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
  The card infers a pause from a motor stop or four seconds of timer
  inactivity. A gap in Bluetooth updates can briefly look like a pause.
  A continuing timer resumes the live display.
- **Session complete** appears after an observed session is confirmed by
  `oralb_live.get_sessions`, normally about 20 seconds after stopping.
  The card shows the same duration, score, range or provisional status as
  [Brushing History](../brushing-history-card/README.md#reading-the-card).
  The integration may score a session using its history fallback even when
  the live target was unknown. Confetti repeats throughout the 30-second
  recap. A new brushing session takes priority. The display then returns
  to charging when docked or the start prompt otherwise.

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
