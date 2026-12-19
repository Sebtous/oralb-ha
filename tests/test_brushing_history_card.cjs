// Run from the repository root with Node.js, Playwright and Chromium or Chrome.
const assert = require("node:assert/strict");
const path = require("node:path");
const { chromium } = require("playwright");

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
      score:{lower:n, upper:i === 3 ? 77 : n, provisional:i === 1, reason:i===4?"unknown_target":null},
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
  assert.deepEqual(await page.evaluate(() => requests), [{
    type:"call_service",domain:"oralb_live",service:"get_sessions",
    service_data:{device_id:"handle",limit:7},return_response:true,
  }]);
  assert.equal(await page.locator("header b").count(),0);
  assert.match(await button.first().innerText(),/08:05/);
  assert.deepEqual(await score.allTextContents(), ["100","50Provisional","0","76–77","—"]);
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
  await page.evaluate(() => {rows[1].score.lower = 49; setHass(2);});
  assert.equal(await button.nth(1).getAttribute("aria-expanded"),"true");
  assert.match(await score.nth(1).textContent(),/49–50/);
  await button.nth(1).press("Enter");
  assert.equal(await page.locator(".bh-body:visible").count(),0);
  await button.nth(4).click();
  assert.match(await page.locator(".bh-body:visible").innerText(),/Target duration unavailable/);
  await page.locator("select").selectOption("3");
  assert.equal(await button.count(),3);
  assert.equal(await page.evaluate(()=>requests.at(-1).service_data.limit),3);
  await page.evaluate(()=>{window.deny = true; ha.connection.dispatchEvent(new Event("ready"));});
  assert.match(await page.locator(".bh-message").innerText(),/Permission denied/);
  await page.evaluate(()=>{window.deny = false; window.noSensor = true; window.rows = [];});
  await page.getByText("Retry").click();
  assert.match(await page.locator(".bh-message").innerText(),/No completed sessions/);
  await page.evaluate(()=>{card.remove();ha.connection.dispatchEvent(new Event("ready"));});
  assert.equal(await page.evaluate(()=>requests.length),5);
  assert.deepEqual(failures,[]);
}

(async () => {
  const browser = await chromium.launch({channel:process.env.CHROME_CHANNEL,headless:true});
  try { await testCard(browser); console.log("Brushing History card passed"); }
  finally { await browser.close(); }
})().catch(err => {console.error(err); process.exitCode = 1;});
