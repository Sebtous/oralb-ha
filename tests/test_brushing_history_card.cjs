// Run from the repository root with Node.js, Playwright and Chromium or Chrome.
const assert = require("node:assert/strict");
const path = require("node:path");
const { chromium } = require("playwright");

async function checkWarningLayout(page, revision, name) {
  for (const width of [320,390,720]) {
    await page.setViewportSize({width,height:820});
    for (const dark of [false,true]) {
      await page.evaluate(([rev,d]) => setHass(rev,d),[revision,dark]);
      assert.equal(await page.locator(".bh").evaluate(n => n.scrollWidth > n.clientWidth),false);
      assert.ok(await page.locator(".bh-warning").evaluateAll(nodes =>
        nodes.every(n => n.scrollWidth <= n.clientWidth + 1 &&
          n.getBoundingClientRect().right <= n.parentElement.getBoundingClientRect().right + 1)));
      if (process.env.CARD_SCREENSHOTS)
        await page.screenshot({path:path.join(process.env.CARD_SCREENSHOTS,name+"-"+width+"-"+dark+".png"),fullPage:true});
    }
  }
}

async function testCard(browser) {
  const page = await browser.newPage({offline:true, viewport:{width:720, height:760}});
  const failures = [];
  page.on("pageerror", e => failures.push(e.message));
  await page.setContent('<style>body{margin:0}</style>');
  await page.addScriptTag({path:path.resolve(__dirname, "../brushing-history-card/brushing-history-card.js")});
  await page.evaluate(() => {
    const card = window.card = document.createElement("brushing-history-card");
    card.setConfig({device_id:"handle", limit:7});
    document.body.append(card);
    window.rows = [100, 50, 0, 76, null].map((n, i) => ({
      id:String(i), start:"2026-12-19T07:0" + (5-i) + ":00Z",
      duration_seconds:120, target_duration_seconds:120, source:"direct_brush",
      pressure:{normal_seconds:100, high_seconds:4, low_seconds:15, unknown_seconds:1},
      score:{value:n, provisional:i === 1, reason:i===4?"unknown_target":null},
      analysis:i ? {status:"unavailable",reason:"capture_disabled"} : {
        status:"ok", regions:{upper_left:0,upper_front:10,upper_right:20,lower_left:21,lower_front:19,lower_right:15},
        unknown_seconds:25, out_of_mouth_seconds:10,
      },
    }));
    window.requests = [];
    window.setHass = (revision, dark = false) => {
      window.ha = {
        connection:window.ha?.connection ?? new EventTarget(),
        themes:{darkMode:dark}, language:"en-GB", config:{time_zone:"Europe/Amsterdam"},
        states:{"sensor.revision":{state:String(revision)}},
        devices:{handle:{name_by_user:"<b>iO Series 5</b>"}},
        async callWS(message) {
          window.requests.push(message);
          if (window.deny) throw new Error("Permission denied");
          return {response:{schema_version:1, revision_entity_id:window.noSensor ? null : "sensor.revision",
            sessions:structuredClone(window.rows.slice(0,message.service_data.limit))}};
        },
      };
      card.hass = window.ha;
    };
    window.setHass(1);
  });
  const button = page.locator("button.bh-cols");
  const score = page.locator(".bh-score");
  await button.first().waitFor();
  assert.equal(await button.count(), 5);
  assert.equal(await page.locator(".bh-warning").count(),0);
  assert.deepEqual(await page.evaluate(() => requests), [{
    type:"call_service",domain:"oralb_live",service:"get_sessions",
    service_data:{device_id:"handle",limit:7},return_response:true,
  }]);
  assert.equal(await page.locator("header b").count(),0);
  assert.match(await button.first().innerText(),/08:05/);
  assert.deepEqual(await score.allTextContents(), ["100","50Provisional","0","76","—"]);
  assert.deepEqual(await score.evaluateAll(nodes => nodes.map(n => n.style.getPropertyValue("--h"))),
    ["145","40","0","94.6",""]);
  assert.equal(await page.locator(".bh-mid path").count(),28);
  for (const width of [720, 390, 320]) {
    await page.setViewportSize({width,height:820});
    for (const dark of [false,true]) {
      await page.evaluate(d => setHass(1,d),dark);
      const colors = await page.locator(".bh-mid path").evaluateAll(nodes =>
        [2,0,9].map(i=>getComputedStyle(nodes[i]).fill.match(/\d+/g).map(Number)));
      const [[r,g],[a,b,c],[x,y]] = colors;
      assert.ok(r>g && a>b && b>c && x<y);
      assert.equal(await page.locator(".bh").evaluate(n => n.scrollWidth > n.clientWidth),false);
      assert.equal(await page.locator(".bh-body:visible").evaluate(n =>
        getComputedStyle(n).gridTemplateColumns.split(" ").length),width>565?2:1);
      if (process.env.CARD_SCREENSHOTS)
        await page.screenshot({path:path.join(process.env.CARD_SCREENSHOTS,"card-"+width+"-"+dark+".png"), fullPage:true});
    }
  }
  assert.equal(await page.evaluate(() => requests.length),1);
  await button.nth(1).click();
  assert.match(await page.locator(".bh-body:visible").innerText(), /Provisional/);
  assert.equal(await page.locator(".bh-mid").count(),0);
  await page.evaluate(() => {rows[1].score.value = 49; setHass(2);});
  assert.equal(await button.nth(1).getAttribute("aria-expanded"),"true");
  assert.equal(await score.nth(1).textContent(),"49Provisional");
  await button.nth(1).press("Enter");
  assert.equal(await page.locator(".bh-body:visible").count(),0);
  await button.nth(4).click();
  assert.match(await page.locator(".bh-body:visible").innerText(),/Target duration unavailable/);
  await page.evaluate(() => {
    // Both rows now use a saved summary. Only the first had live readings.
    Object.assign(rows[0], {source:"retained_session",live_pressure:{source:"direct_brush"}});
    rows[1].source = "retained_session";
    rows[3].source = "advertisement";
    rows[3].pressure.source = "charger_bridge";
    rows[4].source = "advertisement";
    rows[4].capture_quality = {motion:{unique_samples:25}};
    Object.assign(rows[2], {
      duration_seconds:150, target_source:"fallback", source:"advertisement",
      pressure:{source:"advertisement", direct_issue:"no_connectable_path", normal_seconds:null, low_seconds:null,
        high_seconds:14.5, unknown_seconds:135.5},
      score:{lower:null,upper:null,reason:"no_three_state_pressure"},
    });
    setHass(3);
  });
  assert.deepEqual(await page.locator("button:has(.bh-warning)").evaluateAll(
    nodes => nodes.map(n => n.dataset.id)), ["1","2"]);
  assert.match(await button.nth(2).getAttribute("aria-label"),/Live connection data was unavailable/);
  assert.equal(await button.nth(2).getAttribute("aria-expanded"),"false");
  await button.nth(1).click();
  assert.match(await page.locator(".bh-warning-note").innerText(),/saved summary/);
  assert.equal(await score.nth(1).textContent(),"49Provisional");
  await button.nth(2).click();
  const detail = await page.locator(".bh-body:visible").innerText();
  assert.match(detail,/2:00 target \(fallback\)/);
  assert.match(detail,/broadcasts can’t distinguish low from normal/);
  assert.match(detail,/no Bluetooth adapter or proxy/);
  assert.match(detail,/135\.5 s/);
  assert.equal(await score.nth(2).textContent(),"—");
  await checkWarningLayout(page,3,"warning");
  await page.evaluate(() => {
    rows[1].live_pressure = {source:"advertisement",direct_issue:"connection_failed"};
    rows[2].pressure = {source:"direct_brush",high_seconds:5,normal_seconds:125,low_seconds:20,unknown_seconds:0};
    rows[2].score = {lower:83,upper:83,reason:null};
    setHass(4);
  });
  assert.equal(await page.locator(".bh-warning").count(),1);
  assert.equal(await page.locator(".bh-warning-note").count(),0);
  await button.nth(1).click();
  assert.match(await page.locator(".bh-warning-note").innerText(),/connection attempt failed/);
  await page.evaluate(() => {
    // This session ended on a broadcast after direct pressure and motion samples.
    Object.assign(rows[0], {
      source:"advertisement", live_pressure:undefined, duration_seconds:122, pauses:1,
      pressure:{source:"direct_brush", normal_seconds:0, low_seconds:8.9, high_seconds:0, unknown_seconds:113.1},
      capture_quality:{motion:{unique_samples:180},pressure:{unique_samples:220}},
      score:{lower:null,upper:null,reason:"incomplete_pressure"},
      analysis:{status:"unavailable",reason:"no_validated_processor"},
    });
    rows[2].pressure.source = "mixed";
    rows[2].score = {lower:null,upper:null,reason:"sparse_pressure"};
    rows[4].pressure = {source:"direct_brush",normal_seconds:59.999,low_seconds:0,high_seconds:0,unknown_seconds:60.001};
    rows[3].pressure = {source:"direct_brush",normal_seconds:114,low_seconds:0,high_seconds:0,unknown_seconds:6};
    rows[3].score = {version:2,value:100,reason:null};
    rows[4].score = {value:null,reason:"incomplete_pressure",min_pressure_coverage:50};
    setHass(5);
  });
  assert.deepEqual(await page.locator(".bh-warning").allInnerTexts(), [
    "Insufficient live data","No live data","Insufficient live data","Insufficient live data",
  ]);
  assert.match(await button.first().getAttribute("aria-label"),/Insufficient live data.*7\.3%/);
  assert.equal(await button.first().getAttribute("aria-expanded"),"false");
  assert.equal(await score.nth(3).textContent(),"100");
  assert.match(await button.nth(3).getAttribute("aria-label"),/Score 100 out of 100/);
  await button.first().click();
  assert.match(await page.locator(".bh-warning-note").innerText(),/7\.3%.*at least 95%/);
  assert.match(await button.nth(4).getAttribute("aria-label"),/just under 50%.*at least 50%/);
  await checkWarningLayout(page,5,"partial");
  await page.evaluate(() => {
    rows[0].live_pressure = rows[0].pressure;
    rows[0].source = "retained_session";
    rows[0].pressure = {source:"retained_session",normal_seconds:102,low_seconds:20,high_seconds:0,unknown_seconds:0};
    rows[0].score = {lower:84,upper:84,provisional:true,reason:null};
    rows[4].score = {value:100,estimated:true,min_pressure_coverage:49};
    setHass(6);
  });
  assert.equal(await button.first().locator(".bh-warning").count(),0);
  assert.equal(await page.locator(".bh-warning-note").count(),0);
  assert.equal(await score.first().textContent(),"84Provisional");
  assert.equal(await score.nth(4).textContent(),"100Estimated");
  await page.locator("select").selectOption("3");
  assert.equal(await button.count(),3);
  assert.equal(await page.evaluate(()=>requests.at(-1).service_data.limit),3);
  await page.evaluate(()=>{window.deny = true; ha.connection.dispatchEvent(new Event("ready"));});
  assert.match(await page.locator(".bh-message").innerText(),/Permission denied/);
  await page.evaluate(()=>{window.deny = false; window.noSensor = true; window.rows = [];});
  await page.getByText("Retry").click();
  assert.match(await page.locator(".bh-message").innerText(),/No completed sessions/);
  await page.evaluate(()=>{card.remove();ha.connection.dispatchEvent(new Event("ready"));});
  assert.equal(await page.evaluate(()=>requests.length),9);
  assert.deepEqual(failures,[]);
}

(async () => {
  const browser = await chromium.launch({channel:process.env.CHROME_CHANNEL,headless:true});
  try { await testCard(browser); console.log("Brushing History card passed"); }
  finally { await browser.close(); }
})().catch(err => {console.error(err); process.exitCode = 1;});
