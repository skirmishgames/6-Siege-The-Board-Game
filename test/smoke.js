// Playwright smoke test. Serve the site first: python3 -m http.server 8765
// Usage: node test/smoke.js [base url]
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://localhost:8765/';
(async () => {
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const check = async (hash, sel, label) => {
    await page.goto(base + hash);
    await page.waitForSelector(sel, { timeout: 5000 });
    console.log('ok', label);
  };
  await check('#/', '.tiles', 'home');
  await check('#/operators', '#list .card', 'operators');
  await check('#/operator/ash', '.board-img', 'operator detail');
  await check('#/maps', '.grid .card', 'maps');
  await check('#/map/bank', '#mapImg', 'map detail');
  await check('#/missions', '.mission', 'missions');
  await check('#/randomiser', '.slot', 'randomiser');
  await check('#/cards', '.card-pick input', 'cards');
  await check('#/tips', '.tip', 'tips');
  await check('#/resources', '.linklist li', 'resources');
  await check('#/about', '.panel', 'about');
  await check('#/faq', '.faq-item', 'faq');
  {
    const n = async () => (await page.$$('.faq-item')).length;
    const all = await n();
    await page.click('[data-src="official"]');
    const off = await n();
    await page.click('[data-src="community"]');
    const com = await n();
    if (!(off === 35 && com === 54 && all === off + com)) throw new Error('faq counts ' + all + '/' + off + '/' + com);
    await page.click('[data-src="all"]');
    const tags = await page.$$eval('.faq-q .tag.off, .faq-q .tag.com', els => els.length);
    if (tags !== all) throw new Error('faq source tags ' + tags);
    await page.fill('#fq', 'Gemini');
    if ((await n()) < 2) throw new Error('faq search');
    console.log('ok faq filters');
  }
  // Fan missions: design one, place markers, open its share link, build the submission email.
  await check('#/fan-missions', '#fmlist', 'fan missions');
  await check('#/fan/split-deposit', 'details.focus li', 'fan mission detail');
  await page.goto(base + '#/newmission/bank');
  await page.waitForSelector('.fm-layer');
  await page.waitForFunction(() => document.querySelector('.fm-board img').complete);
  await page.fill('[data-f=title]', 'Smoke test mission');
  await page.fill('[data-f=author]', 'Tester');
  await page.fill('[data-f=briefing]', 'Test briefing.');
  await page.click('[data-tool=bomb]');
  const L = page.locator('.fm-layer'), lb = await L.boundingBox();
  await L.click({ position: { x: lb.width * .3, y: lb.height * .4 } });
  await L.click({ position: { x: lb.width * .6, y: lb.height * .5 } });
  await page.waitForTimeout(400);
  const checksOk = await page.$eval('#fmChecks', el => el.textContent.includes('Looks complete'));
  if (!checksOk) throw new Error('designer checks');
  await page.click('#fmShare');
  await page.waitForFunction(() => document.querySelector('#fmLinkBox').value.includes('#/shared/'));
  const link = await page.inputValue('#fmLinkBox');
  await page.goto(link);
  await page.waitForSelector('.fm-legend li');
  if ((await page.$$('.fm-legend li')).length !== 2) throw new Error('shared mission markers');
  console.log('ok designer and share link');
  const mid = await page.evaluate(() => JSON.parse(localStorage.getItem('siege-missions-v1'))[0].id);
  await page.goto(base + '#/submit/' + mid);
  await page.waitForSelector('#subConsent');
  await page.check('#subConsent');
  const href = await page.getAttribute('#subEmail', 'href');
  if (!href.includes('6Siege%20fan%20mission%20submission') || !href.includes('6siege-fan-mission-submission') || !href.includes('shared%2F')) throw new Error('submission email');
  console.log('ok submit email');
  // Solo AI: set up, start, walk one activation, shoot check.
  await page.goto(base + '#/solo');
  await page.evaluate(() => localStorage.removeItem('siege-solo-v1'));
  await page.goto(base + '#/');
  await page.goto(base + '#/solo');
  await page.waitForSelector('#soloDraw');
  await page.click('#soloDraw');
  await page.click('#soloStart');
  await page.waitForSelector('.solo-op');
  await page.click('#soloAct [data-act="0"]');
  for (let i = 0; i < 4; i++) await page.click('#soloNo');
  await page.click('#soloDestDone');
  await page.click('#soloEnd');
  if ((await page.$$('.tag.st-activated')).length !== 1) throw new Error('solo activation');
  await page.selectOption('#shTarget', { index: 2 });
  if (!(await page.textContent('#shOut')).includes('expected hits')) throw new Error('solo shoot check');
  console.log('ok solo AI');
  await check('#/boxes', '.grid .card', 'boxes');
  await check('#/box/y1', '.box-sheet', 'box detail');
  await check('#/operator/sledge', '.optips', 'operator tips');
  // Timer: run through deployment, a round with a reaction and a challenge, then upkeep.
  await page.goto(base + '#/timer');
  await page.waitForSelector('#start');
  await page.click('#start');
  await page.waitForSelector('.tscreen');
  await page.click('[data-act="endDeploy"]');
  await page.click('[data-act="endDeploy"]');
  await page.click('[data-act="startRound"]');
  await page.click('[data-act="react"]');
  await page.click('[data-act="endReact"]');
  await page.click('[data-act="challenge"]');
  await page.click('[data-ch="A+"]');
  for (let i = 0; i < 4; i++) await page.click('[data-act="endPhase"]');
  await page.waitForSelector('[data-act="nextRound"]');
  await page.click('[data-act="lost"][data-side="D"][data-d="1"]');
  await page.click('[data-act="nextRound"]');
  const txt = await page.textContent('.tsheet');
  if (!txt.includes('Round 2') || !txt.includes('4:00')) throw new Error('Round 2 time wrong: ' + txt);
  await page.click('.tsheet [data-act="menu"]'); await page.click('[data-m="exit"]');
  await page.waitForSelector('#resume');
  console.log('ok timer');
  // Build a small PDF
  await page.goto(base + '#/cards');
  await page.click('[data-none="0"]'); await page.click('[data-none="1"]');
  for (let g = 2; g < 5; g++) { const b = await page.$(`[data-none="${g}"]`); if (b) await b.click(); }
  await page.click('.card-pick label >> nth=0'); if (!(await page.isChecked('.card-pick input >> nth=0'))) throw new Error('card did not toggle');
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), page.click('#makePdf')]);
  console.log('ok pdf', await dl.suggestedFilename());
  await browser.close();
  if (errors.length) { console.error('Console errors:\n' + errors.join('\n')); process.exit(1); }
  console.log('All checks passed');
})().catch(e => { console.error(e); process.exit(1); });
