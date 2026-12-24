// Standalone HA dashboard module. No third-party runtime or live BLE access.
const STYLE = `
  .history {display:block;container-type:inline-size}
  .history .bh {
    --bg:light-dark(#fff,#1c1e22); --ink:light-dark(#172c39,#edf4fa); --soft:light-dark(#526775,#afc3cf);
    --line:light-dark(#dce5eb,#39444d); --tile:light-dark(#f5f9fc,#232e36); --active:light-dark(#e4f3fc,#203f50);
    --ok:light-dark(#118677,#44c5ae); --warning:light-dark(#875000,#ffca70);
    --lo:light-dark(#dfa137,#f2bd61); --hi:light-dark(#d95f51,#ff897e); --miss:light-dark(#b4c3ce,#7c8b97);
    --neutral:light-dark(#d3e2ec,#445866); --gap:17px;
    background:var(--bg);color:var(--ink);border-radius:var(--ha-card-border-radius, 14px);overflow:hidden;
    font:14px/1.35 var(--primary-font-family, Roboto, system-ui, sans-serif);font-variant-numeric:tabular-nums;letter-spacing:normal;text-align:left
  }
  .history .bh * {box-sizing:border-box}
  .history header {display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:16px var(--gap) 13px}
  .history .bh h2 {margin:0;font:500 20px/1.25 Roboto,system-ui,sans-serif;color:var(--ink)}
  .history .bh-sub {font-size:12px;color:var(--soft);margin-top:4px}
  .history .bh select {font:inherit;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:7px 9px}
  .history .bh-cols {display:grid;grid-template-columns:1.55fr .85fr 1.15fr .9fr 18px;gap:10px;align-items:center;padding:0 var(--gap);text-align:right}
  .history .bh-cols>span:first-child {text-align:left}
  .history .bh-key {font-size:12px;color:var(--soft);min-height:34px;padding-bottom:5px}
  .history .bh-entry {border-top:1px solid var(--line)}
  .history button.bh-cols {font:inherit;width:100%;border:0;border-radius:0;color:var(--ink);background:var(--bg);min-height:48px;padding-block:6px}
  .history button.bh-cols:hover {background:var(--tile)}
  .history button.bh-cols[aria-expanded=true] {background:var(--active);font-weight:550}
  .history .bh-when {display:flex;column-gap:8px;align-items:baseline;flex-wrap:wrap}
  .history .bh-when small {font-size:12px;color:var(--soft);font-weight:400}
  .history .bh-warning {color:var(--warning);display:inline-flex;align-items:center;gap:4px;
    font-size:11px;font-weight:600;line-height:1.25;overflow-wrap:normal;text-wrap:balance}
  .history .bh-warning svg {flex:none}
  .history .bh-warning-note {color:var(--warning);font-size:12px;line-height:1.45;margin-top:8px;text-wrap:pretty}
  .history .bh-key>span:nth-child(4),.history .bh-score {justify-self:end;text-align:center;width:76px}
  .history .bh-key>span:nth-child(4) {font-weight:600;color:var(--ink)}
  .history .bh-colour {
    --score-ink:light-dark(hsl(var(--h) 86% var(--depth)),hsl(var(--h) 90% 78%));
    --score-fill:light-dark(hsl(var(--h) 86% 89%),hsl(var(--h) 47% 20%));
    color:var(--score-ink)
  }
  .history .bh-score {font-size:18px;line-height:32px;letter-spacing:-.4px;font-weight:700;border-radius:10px;background:var(--score-fill);white-space:nowrap}
  .history .bh-missing {background:var(--line);color:var(--soft);font-weight:500}
  .history .bh-arrow {width:8px;height:8px;justify-self:end;margin:0 3px 4px 0;border-right:1.8px solid var(--soft);border-bottom:1.8px solid var(--soft);transform:rotate(45deg)}
  .history [aria-expanded=true] .bh-arrow {transform:rotate(225deg);margin:4px 3px 0 0}
  .history .bh-body {background:var(--tile);padding:16px var(--gap);display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);align-items:start;gap:24px}
  .history .bh-body[hidden] {display:none}
  .history .bh h3 {font-size:14px;font-weight:600;line-height:1.4;margin:0;color:var(--ink)}
  .history .bh-bar {height:10px;display:flex;overflow:hidden;border-radius:6px;margin:14px 0 11px;background:var(--neutral)}
  .history .bh-line {display:flex;align-items:center;font-size:13px;gap:8px;min-height:23px}
  .history .bh-line span:last-child {margin-left:auto;font-weight:500}
  .history .bh-dot {width:9px;height:9px;border-radius:50%}
  .history .bh-score-note {border-top:1px solid var(--line);padding-top:10px;margin-top:10px;font-size:12px;color:var(--soft);display:flex;align-items:center;gap:10px;flex-wrap:wrap}
  .history .bh-score-note strong {font-size:26px;letter-spacing:-.7px;font-weight:700;line-height:1.2}
  .history .bh-score-note small {font-size:13px;font-weight:500;letter-spacing:normal;color:var(--soft)}
  .history .bh-note {color:var(--soft);font-size:12px;line-height:1.5;margin-top:5px}
  .history .bh-teeth {position:relative;display:grid;grid-template-columns:1fr 132px 1fr;align-items:center;margin:10px auto 0;max-width:330px}
  .history .bh-side {display:grid;height:168px;grid-template-rows:1fr 1fr 1fr;justify-items:center;align-items:center;font-size:12px;color:var(--soft)}
  .history .bh b {font-weight:550;font-size:14px;color:var(--ink)}
  .history .bh-mid {height:168px;position:relative;display:flex;flex-direction:column;justify-content:center;align-items:center;font-size:12px;color:var(--soft)}
  .history .bh-mid svg {position:absolute;width:132px;height:168px;top:0;left:0}
  .history .bh-mid span {margin:7px 0}
  .history .bh-mid b {display:block}
  .history .bh-mid div {text-align:center;line-height:1.3}
  .history .bh-no-motion {border:1px dashed var(--line);padding:18px 12px;border-radius:12px;margin:13px 0;font-size:13px;text-align:center}
  @container (max-width:565px) {
    .history .bh-body {grid-template-columns:1fr;gap:18px}
    .history .bh {--gap:12px}
    .history .bh-cols {gap:6px;grid-template-columns:1.4fr .95fr 1fr 68px 14px}
    .history .bh-key>span:nth-child(4),.history .bh-score {width:68px}
    .history .bh-key {min-height:39px}
    .history .bh h2 {font-size:18px}
    .history .bh-when {flex-direction:column}
    .history .bh-no-motion {margin-bottom:0}
  }
  @container (max-width:370px) {
    .history .bh {--gap:9px;font-size:13px}
    .history .bh-key {font-size:11px}
    .history .bh-cols {gap:4px;grid-template-columns:1.25fr 1fr 1fr 64px 11px}
    .history .bh-key>span:nth-child(4),.history .bh-score {width:64px}
    .history .bh-when small {font-size:11px}
    .history .bh-warning {font-size:10px;gap:2px}
  }
  @media(pointer:coarse){.history .bh select{min-height:44px;font-size:16px}}

  :host {display:block}
  button, select {cursor:pointer}
  .bh-entry button:focus-visible {outline:2px solid var(--primary-color);outline-offset:-3px}
  .history .bh-message {padding:16px var(--gap);color:var(--soft)}
  .history .bh-message button {font:inherit;background:var(--tile);color:var(--ink);border:1px solid var(--line);border-radius:8px;padding:8px}
  .history .bh-when {min-width:0;overflow-wrap:anywhere}
  .history .bh-score {display:flex;flex-direction:column;justify-content:center;align-items:center}
  .history .bh-score small {font-size:10px;font-weight:500;line-height:14px;margin-top:-5px;padding-bottom:3px;letter-spacing:normal}
  .history .bh-key>span:nth-child(4),.history .bh-score {max-width:100%}
  @container (max-width:370px) {
    .history .bh-score small {font-size:9px}
  }
`;

const REGIONS = ["upper_left","upper_front","upper_right","lower_left","lower_front","lower_right"];
const SOURCES = {
  direct_brush:"Direct Bluetooth", retained_session:"Saved by brush",
  charger_bridge:"Charger bridge", advertisement:"Bluetooth broadcast", mixed:"Mixed sources",
};
const DIRECT_ISSUES = {
  no_connectable_path:"HA found no Bluetooth adapter or proxy able to connect to the brush.",
  connection_failed:"A direct Bluetooth connection attempt failed.",
  setup_failed:"The brush connected, but Bluetooth setup failed.",
};
const WARNING_ICON = `<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"
  fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
  <path d="M8 1.5 15 14H1Z M8 6v3.2 M8 11.6v.1"/></svg>`;

function liveWarning(row) {
  // A later saved summary can replace the totals while preserving live readings.
  const observed = row.live_pressure ?? row.pressure;
  const source = observed.source ?? row.source;
  const quality = row.capture_quality;
  const captured = quality?.motion?.unique_samples > 0 || quality?.pressure?.unique_samples > 0;
  if (!captured && (source === "advertisement" || source === "retained_session" || observed.direct_issue)) {
    const detail = DIRECT_ISSUES[observed.direct_issue] ||
      (row.source === "retained_session" ? "The brush supplied a saved summary." :
        source === "advertisement" ? "HA received only Bluetooth broadcasts." : "");
    return {label:"No live data", detail:("Live connection data was unavailable for this session. " + detail).trim()};
  }

  // Use the integration's scoring decision. Motion alone doesn't establish pressure coverage.
  const reason = row.score?.reason;
  if (!["incomplete_pressure", "sparse_pressure", "no_three_state_pressure"].includes(reason)) return null;
  let detail = "HA received live data, but too few usable pressure readings for a reliable score.";
  const missing = row.pressure.unknown_seconds;
  const duration = row.duration_seconds;
  const minimum = row.score.min_pressure_coverage ?? 95;
  if (reason === "incomplete_pressure" && Number.isFinite(missing) && duration > 0 &&
      Number.isInteger(minimum) && missing > 0 && missing <= duration) {
    const coverage = Number((100 * (duration - missing) / duration).toFixed(1));
    const measured = coverage === minimum ? `just under ${minimum}%` : coverage + "%";
    detail = `Pressure coverage was ${measured}. Scoring requires at least ${minimum}%.`;
  }
  return {label:"Insufficient live data", detail};
}

const REASONS = {
  unknown_target:"Target duration unavailable",
  incomplete_pressure:"Incomplete pressure data",
  invalid_pressure:"Inconsistent pressure readings",
  no_three_state_pressure:"Low and normal pressure could not be distinguished",
  sparse_pressure:"Pressure readings too sparse",
  unverified_record:"Unverified session format",
  no_motion:"No usable motion recording",
  capture_disabled:"Motion capture disabled",
  no_validated_processor:"Motion captured. Region estimation is unavailable.",
  duration_corrected:"Duration changed after analysis",
  processing_failed:"Analysis failed",
  analysis_busy:"Analysis unavailable",
  analysis_pending:"Processing motion data…",
  analysis_interrupted:"Analysis was interrupted",
};
const escapeText = text => String(text).replace(/[&<>"']/g, c =>
  ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const gradientHue = pct => pct <= 50 ? pct * .8 : 40 + (pct - 50) * 2.1;
const seconds = n => Number.isFinite(n) ? Number(n.toFixed(1)) + " s" : "—";
const duration = n => Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");

function badge(score) {
  const {lower, upper, provisional} = score || {};
  // During a rolling update only accept an old score if it was unambiguous.
  const value = score?.value ?? (lower === upper ? lower : null);
  if (!Number.isInteger(value) || value < 0 || value > 100 || score.reason) {
    return {markup:'<span class="bh-score bh-missing">—</span>', label:"Score unavailable",
      note:REASONS[score?.reason] || "Score unavailable"};
  }
  const status = provisional ? "Provisional" : score.estimated ? "Estimated" : "";
  const text = String(value);
  const depth = value <= 50 ? 36 - value * .23 : 24.5 - Math.min(5,(value - 50)*.25);
  const style = `--h:${gradientHue(value)};--depth:${depth}%`;
  return {
    markup:`<span class="bh-score bh-colour" style="${style}">${text}${status ? `<small>${status}</small>` : ""}</span>`,
    label:(status ? status + " score " : "Score ") + text + " out of 100",
    note:`<strong class="bh-colour" style="${style}">${text}<small> / 100</small></strong>
      <span>Time and pressure only
      ${score.estimated ? "<br>Missing time estimated from measured pressure" : ""}
      ${provisional ? "<br>Provisional · protocol 9 saved summary" : ""}</span>`,
  };
}

function arches(z, targetSeconds){
  const tooth='M-5.8 -4.1 Q-5.2 -7.3 0 -7.3 Q5.6 -7.3 5.9 -4 L5.3 3.8 Q4.7 6.9 1.7 6.3 Q0 5.7 -1.6 6.4 Q-5.2 7.1 -5.6 3.2 Z';
  const positions=[[7,10,5],[21,13,16],[34,19,32],[44.5,29,53],[51.3,42.1,69],[55,56.5,81],[56,71.5,88]];
  let paths='';
  for(let jaw=0;jaw<2;jaw++){
    for(const sign of [-1,1]){
      positions.forEach(([x,y,a],i)=>{
        const v=z[jaw*3+(i<2?1:sign<0?0:2)];
        const pct=Math.min(100,100*v/(targetSeconds/6));
        const hue=gradientHue(pct);
        const color=Number.isFinite(v)&&v>=0&&targetSeconds>0
          ?'light-dark(hsl('+hue+' 78% '+(51-pct*.16)+'%),hsl('+hue+' 76% 63%))'
          :'var(--miss)';
        const transform='translate('+(66+x*sign)+' '+(jaw?168-y:y)+') scale('+sign+' '+(jaw?-1:1)+') rotate('+a+')';
        paths+='<path d="'+tooth+'" fill="'+color+'" transform="'+transform+'"/>';
      });
    }
  }
  return '<svg viewBox="0 0 132 168" aria-hidden="true">'+paths+'</svg>';
}

function regionView(row) {
  const title = "<h3>Estimated time by region</h3>";
  const result = row.analysis;
  const z = REGIONS.map(name => result?.regions?.[name]);
  if (result?.status !== "ok" || z.some(n => !Number.isFinite(n) || n < 0)) {
    const reason = REASONS[result?.reason] || "No validated estimates for this session";
    return title + `<div class="bh-no-motion">Region data unavailable<div class="bh-note">${escapeText(reason)}</div></div>`;
  }
  const side = (label,i) => `<div class="bh-side"><b>${seconds(z[i])}</b><span>${label}</span><b>${seconds(z[i+3])}</b></div>`;
  const middle = `<div class="bh-mid">${arches(z,row.target_duration_seconds)}
    <div>Upper<b>${seconds(z[1])}</b></div><span>Front</span><div><b>${seconds(z[4])}</b>Lower</div></div>`;
  return title + `<div class="bh-teeth">${side("Your left",0)}${middle}${side("Your right",2)}</div>
    <div class="bh-note" style="text-align:center">${seconds(result.unknown_seconds)} unassigned · ${seconds(result.out_of_mouth_seconds)} out of mouth</div>`;
}

function details(row, score, warning) {
  const p = row.pressure;
  const states = [
    ["Normal",p.normal_seconds,"ok"], ["Low",p.low_seconds,"lo"],
    ["High",p.high_seconds,"hi"], ["Unknown",p.unknown_seconds,"miss"],
  ];
  const source = SOURCES[p.source] || SOURCES[row.source] || "Local summary";
  const target = row.target_duration_seconds > 0
    ? duration(row.target_duration_seconds) + (row.target_source === "fallback" ? " target (fallback)" : " target")
    : "Target unavailable";
  const context = [row.profile, source, target];
  if (row.pauses > 0) context.push(row.pauses + (row.pauses === 1 ? " pause" : " pauses"));
  if (p.longest_high_seconds > 0)
    context.push("Longest high pressure " + seconds(p.longest_high_seconds));
  const segments = states.map(([,n,key]) => {
    const percent = Number.isFinite(n) ? 100 * n / row.duration_seconds : 0;
    return `<span style="width:${percent}%;background:var(--${key})"></span>`;
  }).join("");
  const lines = states.map(([name,n,key]) =>
    `<div class="bh-line"><i class="bh-dot" style="background:var(--${key})"></i>${name}<span>${seconds(n)}</span></div>`).join("");
  const note = row.score?.reason === "no_three_state_pressure" && p.source === "advertisement"
    ? "No score. Bluetooth broadcasts can’t distinguish low from normal pressure."
    : score.note;
  return `<div><h3>Pressure</h3><div class="bh-sub">${escapeText(context.filter(Boolean).join(" · "))}</div>
    ${warning ? `<div class="bh-warning-note">${escapeText(warning.detail)}</div>` : ""}
    <div class="bh-bar" aria-hidden="true">${segments}</div>${lines}
    <div class="bh-score-note">${note}</div>
    </div><div>${regionView(row)}</div>`;
}

class BrushingHistoryCard extends HTMLElement {
  static getConfigElement() { return document.createElement("brushing-history-card-editor"); }
  static getStubConfig() { return {limit:10}; }

  constructor() {
    super();
    this.attachShadow({mode:"open"});
    this._request = 0;
    this._reconnect = () => this._fetch();
  }

  setConfig(config) {
    const limit = config.limit ?? 10;
    if (!Number.isInteger(limit) || limit < 1 || limit > 100)
      throw new Error("Choose a session limit between 1 and 100.");
    this._config = config;
    this._limit = limit;
    this._rows = [];
    this._loaded = false;
    this._error = null;
    this._selected = undefined;
    this._revisionId = null;
    this._request++;
    this._render();
    this._fetch();
  }

  set hass(hass) {
    const changed = !this._hass || this._hass.connection !== hass.connection;
    const relocalize = this._hass?.language !== hass.language ||
      this._hass?.config?.time_zone !== hass.config?.time_zone;
    this._hass = hass;
    this.style.colorScheme = hass.themes?.darkMode ? "dark" : "light";
    if (!this.isConnected || !this._config) return;
    if (changed) {
      this._listen();
      this._fetch();
    } else if (this._revisionId && this._revisionState !== hass.states[this._revisionId]?.state) {
      this._fetch();
    } else if (relocalize) this._render();
  }

  _listen() {
    this._connection?.removeEventListener("ready", this._reconnect);
    this._connection = this._hass?.connection;
    this._connection?.addEventListener("ready", this._reconnect);
  }

  connectedCallback() {
    this._listen();
    this._fetch();
  }

  disconnectedCallback() {
    this._connection?.removeEventListener("ready", this._reconnect);
    this._request++;
  }

  async _fetch() {
    if (!this._hass || !this.isConnected || !this._config?.device_id) return;
    const request = ++this._request;
    const states = this._hass.states;
    this._revisionState = states[this._revisionId]?.state;
    try {
      const result = await this._hass.callWS({
        type:"call_service", domain:"oralb_live", service:"get_sessions",
        service_data:{device_id:this._config.device_id, limit:this._limit},
        return_response:true,
      });
      if (request !== this._request) return;
      const response = result.response;
      if (response?.schema_version !== 1 || !Array.isArray(response.sessions))
        throw new Error("Update the Brushing History card and Oral-B Live integration.");
      this._revisionId = response.revision_entity_id;
      this._revisionState = states[this._revisionId]?.state;
      this._loaded = true;
      this._error = null;
      this._rows = response.sessions;
      if (this._selected !== null && !this._rows.some(row => row.id === this._selected))
        this._selected = this._rows[0]?.id;
      this._render();
      if (this._revisionId && this._revisionState !== this._hass.states[this._revisionId]?.state)
        this._fetch();
    } catch (error) {
      if (request !== this._request) return;
      this._rows = [];
      this._error = error?.message || "Unable to load sessions.";
      this._render();
    }
  }

  _render() {
    const title = this._config.title || "Brushing history";
    const name = this._hass?.devices?.[this._config.device_id];
    const label = name?.name_by_user || name?.name || "Oral-B Live";
    const options = [...new Set([3,5,10,20,50,100,this._limit,this._config.limit ?? 10])].sort((a,b)=>a-b);
    const zone = this._hass?.config?.time_zone;
    const locale = this._hass?.language;
    const day = new Intl.DateTimeFormat(locale,{timeZone:zone, month:"short",day:"numeric",year:"numeric"});
    const clock = new Intl.DateTimeFormat(locale,{timeZone:zone,hour:"2-digit",minute:"2-digit"});
    const focus = this.shadowRoot.activeElement;
    const focusId = focus?.dataset.id;
    let message = "";
    if (!this._config.device_id) message = "Select an Oral-B Live toothbrush in the card settings.";
    else if (this._error) message = escapeText(this._error) + ' <button type="button" class="retry">Retry</button>';
    else if (!this._rows.length) message = this._loaded ? "No completed sessions yet." : "Loading sessions…";
    this.shadowRoot.innerHTML = `<style>${STYLE}</style><ha-card class="history">
      <section class="bh" aria-label="${escapeText(title)}">
        <header><div><h2>${escapeText(title)}</h2><div class="bh-sub">${escapeText(label)}</div></div>
          <select aria-label="Recent sessions">
            ${options.map(n=>`<option value="${n}" ${n===this._limit?"selected":""}>Last ${n}</option>`).join("")}
          </select>
        </header>
        ${message ? `<div class="bh-message" role="status">${message}</div>` :
          '<div class="bh-cols bh-key" aria-hidden="true"><span>Session</span><span>Duration</span><span>High pressure</span><span>Score</span><span></span></div>'}
        <div class="bh-list">${this._rows.map((row,index) => {
          const value = badge(row.score);
          const date = new Date(row.start);
          const when = day.format(date), time = clock.format(date);
          const active = duration(row.duration_seconds);
          const high = seconds(row.pressure.high_seconds);
          const open = this._selected === row.id;
          const warning = liveWarning(row);
          const aria = `${when} ${time}, duration ${active}, high pressure ${high}, ${value.label}` +
            (warning ? `. ${warning.label}. ${warning.detail}` : "");
          return `<div class="bh-entry">
            <button type="button" class="bh-cols" data-id="${escapeText(row.id)}" aria-label="${escapeText(aria)}"
                aria-expanded="${open}" aria-controls="detail-${index}">
              <span class="bh-when">${escapeText(when)}<small>${escapeText(time)}</small>
                ${warning ? `<span class="bh-warning" title="${escapeText(warning.detail)}">${WARNING_ICON}${warning.label}</span>` : ""}
              </span>
              <span>${active}</span><span>${high}</span>${value.markup}<span class="bh-arrow" aria-hidden="true"></span>
            </button>
            <div class="bh-body" id="detail-${index}" ${open?"":"hidden"}>${open?details(row,value,warning):""}</div>
          </div>`;
        }).join("")}</div>
      </section></ha-card>`;
    const select = this.shadowRoot.querySelector("select");
    select.onchange = () => {this._limit = Number(select.value); this._fetch();};
    if (focus?.tagName === "SELECT") select.focus({preventScroll:true});
    this.shadowRoot.querySelector(".retry")?.addEventListener("click", this._reconnect);
    for (const button of this.shadowRoot.querySelectorAll("button.bh-cols")) {
      button.onclick = () => {
        this._selected = this._selected === button.dataset.id ? null : button.dataset.id;
        this._render();
      };
      if (focusId === button.dataset.id) button.focus({preventScroll:true});
    }
  }
}

class BrushingHistoryEditor extends HTMLElement {
  setConfig(config) {
    this._config = config;
    this._update();
  }
  set hass(hass) {
    this._hass = hass;
    this._update();
  }
  _update() {
    if (!this._hass || !this._config) return;
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.schema = [
        {name:"device_id",required:true,selector:{device:{filter:[{integration:"oralb_live"}]}}},
        {name:"title",selector:{text:{}}},
        {name:"limit",selector:{number:{min:1,max:100,mode:"box"}}},
      ];
      this._form.computeLabel = field => ({device_id:"Toothbrush",title:"Title",limit:"Recent sessions"})[field.name];
      this._form.addEventListener("value-changed", event=>{
        this.dispatchEvent(new CustomEvent("config-changed", {
          detail:{config:{...this._config,...event.detail.value}},bubbles:true,composed:true,
        }));
      });
      this.append(this._form);
    }
    this._form.hass = this._hass;
    this._form.data = this._config;
  }
}

if (!customElements.get("brushing-history-card")) {
  customElements.define("brushing-history-card-editor", BrushingHistoryEditor);
  customElements.define("brushing-history-card", BrushingHistoryCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type:"brushing-history-card", name:"Brushing History",
    description:"Browse Oral-B Live sessions, pressure and time scores.",
  });
}
