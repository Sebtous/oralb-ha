// Run from the repository root with Node.js, Playwright and Chromium or Chrome.
const assert = require("node:assert/strict");
const path = require("node:path");
const { chromium } = require("playwright");

async function testCard(browser) {
  const page = await browser.newPage({offline:true,viewport:{width:480,height:480}});
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.clock.install({time:new Date("2026-12-20T10:00:00Z")});
  await page.clock.pauseAt(new Date("2026-12-20T10:00:01Z"));
  await page.setContent(`<style>
    body {margin:0;padding:64px 8px 8px;font-family:Arial;--primary-color:#148fcf}
    body.dark {background:#0e1013;--divider-color:#45484d;--primary-text-color:#f4f7fb;
      --secondary-background-color:#292c33;--secondary-text-color:#b0bfce}
    ha-card {border:1px solid #7e839340;border-radius:14px}
    oralb-live-card-editor {display:block;padding:12px}
  </style>`);
  await page.addScriptTag({type:"module",path:path.resolve(__dirname,"../oralb-live-card/oralb-live-card.js")});
  await page.waitForFunction(() => customElements.get("oralb-live-card") !== undefined);
  await page.evaluate(() => {
    const entities = {}, states = {};
    const keys = ["toothbrush_state","pressure","battery","brushing_time","sector","sector_timer",
      "routine_length","number_of_sectors","history_revision","last_session"];
    // No entity IDs derived from device names or English labels.
    for (const device of ["a","b"]) keys.forEach((key,i) => {
      const id = "sensor.custom_" + device + i;
      entities[id] = {device_id:device,translation_key:key,platform:"oralb_live"};
      states[id] = {state:"unknown",attributes:{}};
    });
    entities["sensor.charger"] = {device_id:"charger",translation_key:"charger_state",platform:"oralb_live"};
    entities["sensor.foreign"] = {device_id:"other",translation_key:"toothbrush_state",platform:"oralb"};
    window.historyCalls = [];
    window.latest = [];
    window.connection = new EventTarget();
    window.ha = {
      language:"en-GB", themes:{darkMode:true}, entities, states, connection,
      devices:{a:{name_by_user:"Tandenborstel <b>A</b>"},b:{name:"Oral-B B"}},
      async callWS(message) {
        historyCalls.push(message);
        if (window.deny) throw new Error("Permission denied");
        const response = {schema_version:1,sessions:structuredClone(window.latest)};
        if (window.hold) await new Promise(resolve => { window.release = resolve; });
        return {response};
      },
    };
    window.card = document.createElement("oralb-live-card");
    card.setConfig({device_id:"a"});
    document.body.append(card);
    window.feed = (values={}, options={}) => {
      const states = {...ha.states};
      for (const [k,v] of Object.entries(values)) {
        const id = "sensor.custom_" + (options.device || "a") + keys.indexOf(k);
        const [value,attributes={}] = Array.isArray(v) ? v : [v];
        states[id] = {state:String(value),attributes};
      }
      window.ha = {...ha,states,language:options.lang ?? ha.language,
        themes:{darkMode:options.dark ?? ha.themes.darkMode}};
      document.body.classList.toggle("dark", ha.themes.darkMode);
      card.hass = ha;
    };
    window.publish = (id, score, duration=122, extra={}) => {
      const stamp = new Date(Date.UTC(2026,11,20,10,id,0));
      window.latest = [{id:String(id),start:stamp.toISOString().replace(".000",".853"),
        score:{provisional:false,...score},pressure:{source:"direct_brush"},duration_seconds:duration,...extra}];
      feed({last_session:[stamp.toISOString(),{duration_seconds:duration}],history_revision:id});
    };
    feed({toothbrush_state:"charging",battery:86,brushing_time:0,history_revision:1,
      last_session:["2026-12-20T09:10:00Z",{duration_seconds:99}],routine_length:120});
  });
  const feed = (values,options) => page.evaluate(([v,o]) => feed(v,o),[values,options]);
  const publish = (...args) => page.evaluate(args => publish(...args),args);
  const config = patch => page.evaluate(patch => card.setConfig({device_id:"a",...patch}),patch);
  const loc = selector => page.locator(selector);
  const text = selector => loc(selector).innerText();
  const clock = () => text(".bb-clock-value");
  const count = selector => loc(selector).count();
  const advance = ms => page.clock.fastForward(ms);
  const broadcast = {connection_mode:"live",live_connection:false,data_source:"advertisement"};
  const direct = {connection_mode:"live",live_connection:true,data_source:"direct_brush"};
  const warning = loc(".bb-broadcast");
  const weak = loc(".bb-weak-signal");
  const sampleTime = (age=0) => page.evaluate(ms=>new Date(Date.now()-ms).toISOString(),age);
  const screenshot = async name => {
    if (process.env.CARD_SCREENSHOTS) await page.screenshot({
      path:path.join(process.env.CARD_SCREENSHOTS, name+".png"),fullPage:true});
  };
  const fit = async () => {
    const boxes = await page.evaluate(() => {
      const stage = card.shadowRoot.querySelector(".stage");
      const area = stage.getBoundingClientRect();
      return {
        scroll:document.documentElement.scrollHeight > innerHeight || document.documentElement.scrollWidth > innerWidth,
        clipped:[...stage.querySelectorAll(".bb-screen > *, .bb-center > *, .bb-total > *, .bb-dial > *")]
          .filter(el => {
            const rect = el.getBoundingClientRect();
            return rect.left < area.left-1 || rect.top < area.top-1 || rect.right > area.right+1 || rect.bottom > area.bottom+1;
          }).map(el=>el.className),
      };
    });
    assert.deepEqual(boxes,{scroll:false,clipped:[]});
  };

  assert.equal(await count(".bb-charge .bb-pulsing"),1);
  assert.match(await text(".bb-charge"),/86%/);
  await fit();
  await screenshot("charging");
  await feed({battery:100});
  assert.equal(await count(".bb-pulsing,.bb-charge .bb-title"),0);
  assert.equal(await text(".bb-charge .bb-big"),"100%");
  assert.equal(await count('.bb-battery rect[height="90"]'),10);
  await fit();
  await screenshot("charged");
  await feed({toothbrush_state:["charging",broadcast]});
  assert.equal(await warning.count(),1);
  assert.match(await warning.getAttribute("aria-label"),/Only Bluetooth broadcasts/);
  await screenshot("broadcast-charged");
  for (const attrs of [direct, {}, {...broadcast,live_connection:true},
      {...broadcast,connection_mode:"charger_priority"}, {...broadcast,live_connection:undefined}]) {
    await feed({toothbrush_state:["charging",attrs]});
    assert.equal(await warning.count(),0);
  }
  await feed({battery:99});
  assert.equal(await text(".bb-charge .bb-title"),"Charging");
  assert.equal(await count(".bb-title svg,.bb-pulsing"),2);
  await feed({battery:"unknown"});
  assert.match(await text(".bb-charge"),/—/);
  for (const state of ["unavailable","unknown","sleeping","transport","charging","idle"]) {
    const assumed_state = ["charging","idle"].includes(state);
    await feed({toothbrush_state:[state,{...broadcast,assumed_state}],battery:86});
    assert.equal(await warning.count(),0);
    assert.equal(await text(".bb-title"),"Unavailable");
    assert.match(await text(".bb-wake"),/on\/off button/);
    assert.equal(await count(".bb-unavailable .bb-big,.bb-pulsing"),0);
    assert.equal(await count('.bb-battery rect[fill="var(--rail)"]'),10);
    await fit();
  }
  await screenshot("unavailable");
  await feed({},{lang:"nl",dark:false});
  assert.equal(await text(".bb-title"),"Niet beschikbaar");
  assert.match(await text(".bb-wake"),/slaapstand/);
  await fit();
  await screenshot("unavailable-nl");
  await feed({toothbrush_state:"charging"},{lang:"en",dark:true});
  assert.equal(await count(".bb-pulsing"),1);
  await feed({toothbrush_state:["selection_menu",broadcast],brushing_time:99});
  assert.equal(await warning.count(),1);
  assert.equal(await clock(),"2:00");
  await screenshot("ready");
  await feed({toothbrush_state:["idle",broadcast]});
  assert.equal(await warning.count(),1);
  await feed({toothbrush_state:["idle",direct]});
  assert.equal(await warning.count(),0);
  assert.equal(await count(".bb-ready"),1);
  // The direct link's most recent advertisement may predate the dashboard.
  const signal = {...direct,rssi:-80,rssi_read_at:await sampleTime(10000)};
  for (const attrs of [{...signal,rssi:-79},{...signal,rssi:-999},{...signal,rssi:null},
      {...signal,rssi_read_at:undefined},{...signal,rssi_read_at:"unknown"},
      {...signal,rssi_read_at:await sampleTime(30000)},{...signal,rssi_read_at:await sampleTime(-1000)},
      {...signal,connection_mode:"charger_priority"},
      {...signal,assumed_state:true},{...signal,data_source:"advertisement"}]) {
    await feed({toothbrush_state:["idle",attrs]});
    assert.equal(await count(".bb-connection"),0);
  }
  await feed({toothbrush_state:["selection_menu",{...signal,live_connection:false}]});
  assert.match(await warning.getAttribute("aria-label"),/connection lost/);
  await feed({toothbrush_state:["idle",signal]});
  assert.match(await weak.getAttribute("aria-label"),/last Bluetooth broadcast \(-80 dBm\)/);
  await advance(15000);
  await feed({toothbrush_state:["charging",signal],battery:98});
  await advance(4999);
  assert.equal(await weak.count(),1);
  await advance(1);
  assert.equal(await weak.count(),0);
  await feed({toothbrush_state:["charging",{...signal,rssi_read_at:await sampleTime()}]});
  assert.equal(await weak.count(),1);
  await config({rssi_threshold:-85});
  assert.equal(await weak.count(),0);
  await advance(5000);
  const weakReading = {...direct,rssi:-90,rssi_read_at:await sampleTime()};
  await feed({toothbrush_state:["charging",weakReading]},{lang:"nl",dark:false});
  assert.match(await weak.getAttribute("title"),/Zwak signaal.*-90 dBm/);
  await screenshot("weak-signal-nl");
  await advance(20000);
  await feed({toothbrush_state:["charging",{...weakReading,rssi_read_at:await sampleTime()}]});
  await advance(10000);
  assert.equal(await weak.count(),1);
  await feed({toothbrush_state:["sleeping",{...weakReading,rssi_read_at:await sampleTime()}]});
  assert.equal(await weak.count(),0);
  await feed({toothbrush_state:["idle",direct]},{lang:"en",dark:true});
  await config({});
  assert.equal(await page.evaluate(()=>historyCalls.length),0);
  await feed({toothbrush_state:"running",brushing_time:0,pressure:["normal",{source:"direct_brush"}]});
  assert.equal(await clock(),"0:00");
  assert.equal(await count(".bb-mouth defs path"),32);
  await feed({brushing_time:74});
  assert.equal(await clock(),"1:14");
  assert.equal(await text(".bb-center .bb-title"),"Upper left");
  assert.equal(await count(".bb-gap"),1);
  const marker = await loc(".bb-lit").elementHandle();
  await feed({brushing_time:75});
  assert.ok(await marker.evaluate(node=>node.isConnected));
  assert.equal(await loc(".bb-fill").getAttribute("aria-valuenow"),"75");
  await screenshot("brushing");
  const lastSignal = {...direct,rssi:-90,rssi_read_at:await sampleTime()};
  await feed({toothbrush_state:["running",lastSignal]});
  assert.equal(await weak.count(),1);
  await screenshot("weak-signal-running");
  await feed({toothbrush_state:["running",{...lastSignal,live_pressure_stale:true}]});
  assert.match(await warning.getAttribute("aria-label"),/pressure readings/);
  assert.equal(await weak.count(),0);
  await feed({toothbrush_state:["running",{...lastSignal,rssi:-65}]});
  assert.equal(await weak.count(),0);
  await feed({toothbrush_state:["running",{...lastSignal,...broadcast}]});
  assert.equal(await warning.count(),1);
  assert.equal(await weak.count(),0);
  assert.ok(await marker.evaluate(node=>node.isConnected));
  assert.equal(await clock(),"1:15");
  await screenshot("broadcast-running");
  for (const [pressure,source,index] of [["normal","direct_brush",1],["high","advertisement",2],
      ["low","direct_brush",0],["normal","advertisement",-1],["unknown",null,-1]]) {
    await feed({pressure:[pressure,{source}]});
    const colors = await loc(".bb-bars i").evaluateAll(nodes=>nodes.map(el=>getComputedStyle(el).backgroundColor));
    assert.equal(colors.length,3);
    assert.equal(new Set(colors).size,index < 0 ? 1 : 2);
    if(index>=0) assert.notEqual(colors[index],colors[(index+1)%3]);
  }
  await advance(4100);
  assert.equal(await count(".bb-paused"),1);
  assert.equal(await count(".bb-press"),0);
  assert.equal(await clock(),"1:15");
  assert.equal(await warning.count(),1);
  await feed({toothbrush_state:["running",direct]});
  assert.equal(await warning.count(),0);
  assert.equal(await count(".bb-paused"),1);
  await screenshot("paused");
  await feed({brushing_time:76});
  assert.equal(await count(".bb-press"),1);
  await feed({brushing_time:120});
  assert.equal(await count(".bb-recap,.bb-paused"),0);
  assert.equal(await clock(),"2:00");
  await advance(4100);
  assert.equal(await count(".bb-recap"),0);
  await feed({brushing_time:122});
  assert.equal(await clock(),"2:02");
  assert.equal(await loc(".bb-fill i").evaluate(e=>e.style.width),"100%");
  await feed({brushing_time:0});
  await feed({toothbrush_state:["charging",broadcast],battery:74});
  assert.equal(await warning.count(),1);
  assert.equal(await count(".bb-paused"),0);
  assert.equal(await count(".bb-recap"),1);
  assert.equal(await clock(),"2:02");
  assert.equal(await text(".bb-dial strong"),"…");
  assert.equal(await count(".bb-confetti,.bb-tip"),0);
  await publish(2,{value:88});
  assert.deepEqual(await page.evaluate(()=>historyCalls.at(-1)),{
    type:"call_service",domain:"oralb_live",service:"get_sessions",service_data:{device_id:"a",limit:1},return_response:true,
  });
  assert.equal(await text(".bb-dial strong"),"88");
  assert.equal(await warning.count(),1);
  const celebration = await loc(".bb-confetti").elementHandle();
  await feed({toothbrush_state:["sleeping",broadcast]});
  assert.equal(await warning.count(),0);
  await feed({toothbrush_state:["post_brushing_summary",broadcast]});
  assert.equal(await warning.count(),1);
  await feed({toothbrush_state:["charging",lastSignal]});
  assert.equal(await weak.count(),1);
  await feed({toothbrush_state:["charging",direct]});
  assert.ok(await celebration.evaluate(node=>node.isConnected));
  assert.equal(await warning.count(),0);
  assert.equal(await clock(),"2:02");
  assert.equal(await count(".bb-confetti"),1);
  await page.clock.runFor(550);
  await screenshot("recap");
  await advance(3500);
  assert.equal(await count(".bb-confetti"),1);
  assert.ok(await loc(".bb-confetti").evaluate(canvas=>canvas.getContext("2d").getImageData(0,0,928,816).data.some(v=>v)));
  await feed({history_revision:3});
  await advance(25900);
  assert.equal(await count(".bb-recap"),1);
  await advance(100);
  assert.equal(await count(".bb-charge"),1);
  assert.equal(await count(".bb-confetti"),0);

  // The brush restarts after the recap and continues its own timer. A
  // revised row with the original start and ID must supply the new score.
  await advance(60000);
  await feed({toothbrush_state:"running",brushing_time:123});
  assert.equal(await count(".bb-recap"),0);
  await feed({brushing_time:132});
  assert.equal(await clock(),"2:12");
  await feed({toothbrush_state:"session_summary"});
  await publish(2,{value:81,estimated:true},132);
  assert.equal(await text(".bb-reason"),"Estimated");
  assert.equal(await clock(),"2:12");
  assert.equal(await text(".bb-dial strong"),"81");
  await page.evaluate(()=>{card.remove();document.body.append(card);card.hass=ha;});
  await feed({toothbrush_state:"running",brushing_time:133});
  await feed({brushing_time:137});
  await feed({toothbrush_state:"idle"});
  await publish(2,{value:82},137,{pauses:2});
  assert.equal(await text(".bb-dial strong"),"82");

  // A non-default target and a late timer sample. No completion on signal loss.
  await feed({toothbrush_state:"running",routine_length:90,brushing_time:90});
  await feed({toothbrush_state:["running",{assumed_state:true}]});
  assert.equal(await count(".bb-unavailable"),1);
  assert.equal(await count(".bb-recap"),0);
  await feed({toothbrush_state:"running",brushing_time:89});
  await feed({toothbrush_state:"session_summary"});
  assert.equal(await count(".bb-paused"),1);
  await feed({brushing_time:90});
  assert.equal(await count(".bb-recap"),1);
  await publish(3,{value:65,main_loss:"high_pressure"},90,{pressure:{high_seconds:31.5}});
  assert.equal(await count(".bb-tip svg"),1);
  assert.match(await text(".bb-tip"),/Ease off.*31.5 s/);
  await fit();
  await screenshot("tip");
  await feed({routine_length:120});

  // A stalled timer, a stale row or an unrelated history revision cannot finish a run.
  await feed({toothbrush_state:"running",brushing_time:45,routine_length:60});
  await feed({toothbrush_state:"session_summary",history_revision:4});
  await advance(21100);
  assert.equal(await count(".bb-paused"),1);
  await feed({toothbrush_state:"running",brushing_time:48});
  assert.equal(await count(".bb-paused"),0);
  await feed({toothbrush_state:"idle"});
  await publish(5,{value:80,main_loss:"duration"},48,{target_duration_seconds:60});
  assert.equal(await count(".bb-confetti,.bb-tip"),0);
  assert.equal(await text(".bb-dial strong"),"80");
  await advance(30000);
  assert.equal(await count(".bb-ready"),1);
  await feed({toothbrush_state:"selection_menu",brushing_time:0,routine_length:120});
  await feed({brushing_time:2});
  assert.equal(await clock(),"0:02");
  await feed({toothbrush_state:"idle"});
  await page.evaluate(()=>{window.hold=true});
  await publish(6,{lower:100,upper:100},2);
  await feed({toothbrush_state:"running",brushing_time:1});
  await page.evaluate(()=>{window.hold=false;window.release()});
  assert.equal(await clock(),"0:01");
  assert.equal(await count(".bb-recap"),0);

  // The pending result arrives during the next run. It must not be used
  // as the new score. Preserve the final second through the dock's reset.
  await publish(7,{lower:95,upper:95},9);
  await feed({brushing_time:11});
  await feed({toothbrush_state:"session_summary",brushing_time:12});
  await feed({toothbrush_state:"charging",brushing_time:0,history_revision:8});
  assert.equal(await count(".bb-recap"),0);
  assert.equal(await clock(),"0:12");
  await publish(8,{lower:12,upper:12},12);
  assert.equal(await text(".bb-dial strong"),"12");
  // The integration can reopen and extend the same history record.
  await feed({toothbrush_state:"running",brushing_time:13});
  await feed({toothbrush_state:"idle"});
  await publish(8,{lower:13,upper:13},13);
  assert.equal(await text(".bb-dial strong"),"13");
  await feed({toothbrush_state:"running",brushing_time:1});
  // Timed sectors follow the real count and unequal durations when reported.
  await config({num_sectors:4,sector_order:["upper_left","upper_right","lower_right","lower_left"]});
  await feed({brushing_time:30,number_of_sectors:6,routine_length:[2,{unit_of_measurement:"min",
    sector_times_seconds:[35,5,20,20,20,20]}]});
  assert.equal(await text(".bb-center .bb-title"),"Lower left");
  await feed({brushing_time:36});
  assert.equal(await text(".bb-center .bb-title"),"Lower front");
  await feed({},{lang:"nl"});
  assert.equal(await text(".bb-center .bb-title"),"Voortanden onder");
  await fit();
  await screenshot("nl-front");
  await feed({},{lang:"en"});
  await feed({sector:["sector_4",{sector_timer_seconds:9}]});
  assert.equal(await text(".bb-center .bb-title"),"Upper right");
  await feed({number_of_sectors:4,sector:"no_sector",routine_length:120,brushing_time:14});
  assert.equal(await text(".bb-center .bb-title"),"Upper left");
  await feed({routine_length:"unknown"});
  assert.equal(await clock(),"0:14");
  assert.equal(await count(".bb-fill,.bb-lit"),0);
  await feed({routine_length:120,pressure:["high",{source:"direct_brush"}],brushing_time:74});
  for (const width of [320,390,480]) {
    await page.setViewportSize({width,height:width});
    for (const dark of [true,false]) {
      await feed({toothbrush_state:["running",broadcast]},{lang:"nl-NL",dark});
      assert.match(await warning.getAttribute("title"),/Geen directe verbinding/);
      assert.ok(await warning.evaluate(node=>{
        const box = node.getBoundingClientRect(), stage = node.parentElement.getBoundingClientRect();
        return box.right <= stage.right && box.left > stage.left + stage.width * .8 &&
          box.top >= stage.top && box.bottom < stage.top + stage.height * .2;
      }));
      assert.equal(await text(".bb-press"),"DRUK");
      assert.equal(await text(".bb-center .bb-title"),"Rechtsonder");
      await fit();
      await screenshot("nl-"+width+"-"+dark);
      await feed({toothbrush_state:"idle"});
      assert.match(await text(".bb-center"),/Gepauzeerd/);
      await fit();
      await feed({toothbrush_state:"running",brushing_time:74});
    }
  }
  await page.setViewportSize({width:480,height:480});
  const scoreTests = [
    [{value:79,main_loss:"low_pressure"},"79",""],
    [{lower:82,upper:82,provisional:true},"82","Voorlopig"],
    [{lower:null,upper:null,reason:"incomplete_pressure"},"—","Onvoldoende livegegevens"],
    [{lower:null,upper:null,reason:"no_three_state_pressure"},"—","Geen livegegevens","advertisement"],
    [{value:0,main_loss:"high_pressure",provisional:true},"0","Voorlopig"],
  ];
  for (const [i,[score,value,note,source]] of scoreTests.entries()) {
    await feed({toothbrush_state:"running",brushing_time:121});
    await feed({toothbrush_state:"charging"});
    const pressure = {source:source || "direct_brush"};
    if (i===0) Object.assign(pressure,{low_seconds:25.5,high_seconds:0,normal_seconds:95.5});
    if (i===4) Object.assign(pressure,{low_seconds:0,high_seconds:121,normal_seconds:0});
    await publish(10+i,score,121,{pressure});
    assert.equal(await count(".bb-confetti"),0);
    assert.equal(await text(".bb-dial strong"),value);
    assert.match(await text(".bb-recap"),/Poetsbeurt voltooid/);
    if(note) assert.equal(await text(".bb-reason"),note);
    await fit();
    if (i===0) {
      assert.match(await text(".bb-tip"),/iets harder.*25,5 s/);
      await screenshot("nl-tip");
    } else if (i===4) {
      assert.match(await text(".bb-tip"),/minder hard.*121 s/);
      await page.setViewportSize({width:320,height:320});
      await fit();
      await screenshot("nl-tip-small");
      await page.setViewportSize({width:480,height:480});
    } else assert.equal(await count(".bb-tip"),0);
  }
  await feed({toothbrush_state:"running",brushing_time:80});
  await feed({toothbrush_state:"idle"});
  await publish(15,{value:67,main_loss:"duration"},80,{target_duration_seconds:120});
  assert.match(await text(".bb-tip"),/40 s langer/);
  assert.equal(await count(".bb-tip"),1);
  await fit();
  // A corrected saved summary may change which factor cost the most points.
  await page.evaluate(()=>{
    Object.assign(latest[0], {
      score:{value:23,main_loss:"low_pressure",provisional:true},
      pressure:{source:"retained_session",low_seconds:52,high_seconds:0,normal_seconds:28},
    });
    feed({history_revision:16});
  });
  assert.equal(await text(".bb-dial strong"),"23");
  assert.match(await text(".bb-tip"),/iets harder.*52 s/);
  assert.equal(await count(".bb-tip"),1);
  await config({confetti_threshold:22});
  assert.equal(await count(".bb-tip,.bb-confetti"),0);
  await config({confetti_threshold:79});
  await feed({toothbrush_state:"running",brushing_time:15});
  await feed({toothbrush_state:"idle"});
  await publish(20,{lower:80,upper:80},15);
  assert.equal(await count(".bb-confetti"),1);
  await page.emulateMedia({reducedMotion:"reduce"});
  await loc(".bb-confetti").waitFor({state:"detached"});
  await page.emulateMedia({reducedMotion:"no-preference"});
  await loc(".bb-confetti").waitFor();
  await feed({toothbrush_state:"running",brushing_time:3});
  await feed({toothbrush_state:"charging"});
  await page.evaluate(()=>{window.deny=true});
  await publish(21,{lower:99,upper:99},3);
  assert.equal(await count(".bb-confetti"),0);
  assert.match(await text(".history-error"),/niet beschikbaar/);
  await page.evaluate(()=>{window.deny=false;connection.dispatchEvent(new Event("ready"))});
  assert.equal(await text(".bb-dial strong"),"99");

  // FF04 may return to the menu before FF08 delivers its final second.
  // The timer tail belongs to the stopped run, even across a Bluetooth update.
  await feed({toothbrush_state:["running",direct],brushing_time:119,routine_length:120});
  await feed({toothbrush_state:["selection_menu",direct]});
  assert.equal(await count(".bb-paused"),1);
  await feed({brushing_time:120});
  await advance(4100);
  assert.equal(await count(".bb-paused"),0);
  assert.equal(await count(".bb-recap"),1);
  await publish(22,{value:90},120);
  assert.equal(await text(".bb-dial strong"),"90");
  await feed({brushing_time:121});
  assert.equal(await count(".bb-recap"),1);

  // A stalled timer alone doesn't prove a stop. A later motor stop must
  // request the score immediately even if the revision event was missed.
  await feed({toothbrush_state:["running",direct],brushing_time:125});
  await advance(4100);
  assert.equal(await count(".bb-recap"),0);
  const beforeStop = await page.evaluate(()=>historyCalls.length);
  await feed({toothbrush_state:["session_summary",direct]});
  assert.equal(await page.evaluate(()=>historyCalls.length),beforeStop + 1);
  assert.equal(await count(".bb-recap"),1);
  await publish(23,{value:89},125);
  assert.equal(await text(".bb-dial strong"),"89");

  // Stop beyond target. An extra tick must not turn a completed routine
  // back into a live run followed by the timer-stall pause screen.
  await feed({toothbrush_state:["running",direct],brushing_time:122});
  await feed({toothbrush_state:["selection_menu",direct]});
  assert.equal(await count(".bb-recap"),1);
  await feed({brushing_time:123});
  await publish(24,{value:94},123);
  await advance(4100);
  assert.equal(await count(".bb-paused"),0);
  assert.equal(await text(".bb-dial strong"),"94");
  await config({device_id:"b"});
  assert.equal(await count(".bb-recap"),0);
  await feed({toothbrush_state:"selection_menu",routine_length:"unknown"},{device:"b"});
  assert.equal(await count(".bb-clock"),0);
  assert.equal(await text(".bb-title"),"Begin met poetsen");
  await feed({toothbrush_state:"charging",battery:55},{device:"b"});
  assert.match(await text(".bb-charge"),/Opladen/);
  await page.evaluate(()=>card.remove());
  const calls = await page.evaluate(()=>historyCalls.length);
  await page.evaluate(()=>connection.dispatchEvent(new Event("ready")));
  await advance(50000);
  assert.equal(await page.evaluate(()=>historyCalls.length),calls);

  await page.evaluate(()=>{
    const ctor = customElements.get("oralb-live-card");
    window.editor = ctor.getConfigElement();
    window.edits = [];
    editor.addEventListener("config-changed",e=>edits.push(e.detail.config));
    editor.setConfig(ctor.getStubConfig());
    editor.hass = ha;
    document.body.append(editor);
  });
  assert.equal(await count("select option"),3);
  assert.equal(await count("select b"),0);
  assert.equal(await text("h3"),"Volgorde van de sectoren");
  await loc("select").selectOption("a");
  await loc(".down").first().click();
  assert.equal(await text("li:first-child span"),"Rechtsonder");
  await loc("[data-n='6']").click();
  assert.equal(await count("li"),6);
  await loc(".down").first().click();
  await loc("#threshold").fill("93");
  assert.equal(await loc("#rssi").inputValue(),"-80");
  await loc("#rssi").fill("-85");
  assert.equal(await text('output[for="rssi"]'),"-85 dBm");
  await page.setViewportSize({width:480,height:940});
  await screenshot("editor");
  await loc("[data-n='4']").click();
  const edit = await page.evaluate(()=>edits.at(-1));
  assert.equal(edit.confetti_threshold,93);
  assert.equal(edit.rssi_threshold,-85);
  assert.equal(edit.device_id,"a");
  assert.equal(edit.sector_order_6[0],"lower_front");
  assert.equal(edit.sector_order[0],"lower_right");
  for (const patch of [{sector_order:["upper_left"]},{num_sectors:5},{confetti_threshold:101}]) {
    await assert.rejects(config(patch),/Kies 4 of 6/);
  }
  for (const rssi_threshold of [-128,-80.5,0,"-80"]) {
    await assert.rejects(config({rssi_threshold}),/signaaldrempel/);
  }

  // Two shadow roots can reuse SVG IDs. An older panel can also size the
  // drawing via ResizeObserver when its WebView lacks container units.
  await page.evaluate(() => {
    editor.remove();
    const nativeSupports = CSS.supports.bind(CSS);
    CSS.supports = (...args) => args[1] === "1cqw" ? false : nativeSupports(...args);
    window.second = document.createElement("oralb-live-card");
    second.setConfig({device_id:"b", num_sectors:6});
    CSS.supports = nativeSupports;
    document.body.append(card,second);
    card.setConfig({device_id:"a"});
    feed({toothbrush_state:"running", brushing_time:40, pressure:"low"});
    feed({toothbrush_state:"running", brushing_time:99, routine_length:120, pressure:"high"}, {device:"b"});
    second.hass = ha;
  });
  await page.evaluate(() => new Promise(resolve => {
    const observer = new ResizeObserver(() => { observer.disconnect(); resolve(); });
    observer.observe(second);
  }));
  assert.deepEqual(await loc(".bb-clock-value").allTextContents(),["0:40","1:39"]);
  assert.deepEqual(await loc(".bb-title").allTextContents(),["Rechtsonder","Voortanden boven"]);
  const widths = await loc(".bb-mouth").evaluateAll(nodes=>nodes.map(el=>el.getBoundingClientRect().width));
  assert.ok(widths[0] > 350 && Math.abs(widths[0]-widths[1]) < 1);
  assert.deepEqual(await loc(".bb-press").evaluateAll(nodes=>nodes.map(n=>n.dataset.pressure)),["low","high"]);
  await page.evaluate(()=>{
    const entities = {...ha.entities};
    entities["sensor.renamed"] = entities["sensor.custom_a3"];
    delete entities["sensor.custom_a3"];
    ha = {...ha, entities, states:{...ha.states, "sensor.renamed":{state:"41"}}};
    card.hass = ha;
    second.hass = ha;
  });
  assert.deepEqual(await loc(".bb-clock-value").allTextContents(),["0:41","1:39"]);
  await page.evaluate(()=>{card.remove();second.remove()});
  await advance(50000);
  assert.equal(await page.evaluate(()=>historyCalls.length),calls);
  assert.deepEqual(errors,[]);
  await page.close();
}

(async () => {
  const browser = await chromium.launch({channel:process.env.CHROME_CHANNEL || undefined});
  try {
    await testCard(browser);
    console.log("Oral-B Live card browser tests passed");
  } finally {
    await browser.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
