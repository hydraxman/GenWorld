import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import { output } from './build.mjs';
import { scenes } from '../src/scenes.js';
import { checkWindPrint } from '../../wind-print/scripts/browser-check.mjs';
import { checkKnowledgeAtlas } from '../../knowledge-atlas/scripts/browser-check.mjs';
import { checkMorning } from '../../mars-lab/scripts/browser-check.mjs';
import { checkCampusInspection, checkCampusExpansion, checkCampusZijing, checkCampusArchitecture, checkCampusPhotoAppearances, checkCampusLandscape } from '../../tsinghua-campus/scripts/browser-check.mjs';

const screenshots = path.resolve(import.meta.dirname, '..', 'qa');
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript',
  '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.json': 'application/json', '.glb': 'model/gltf-binary' };
const server = createServer(async (request, response) => {
  const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  const relative = pathname.slice('/GenWorld/'.length);
  const file = path.resolve(output, relative, relative.endsWith('/') || !relative ? 'index.html' : '');
  if (!pathname.startsWith('/GenWorld/') || !file.startsWith(output + path.sep)) {
    response.writeHead(404).end();
    return;
  }
  try {
    const data = await readFile(file);
    response.writeHead(200, { 'Content-Type': types[path.extname(file)] ?? 'text/plain; charset=utf-8' })
      .end(data);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    response.writeHead(404).end();
  }
});
let browser;
try {
  const candidates = [process.env.CHROME_PATH,
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'].filter(Boolean);
  let executablePath;
  for (const candidate of candidates) {
    try { await access(candidate); executablePath = candidate; break; }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  assert.ok(executablePath, 'Set CHROME_PATH to a Chrome or Edge executable');
  await mkdir(screenshots, { recursive: true });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = process.env.PAGES_URL ?? `http://127.0.0.1:${server.address().port}/GenWorld/`;
  const angle = process.env.CAMPUS_QA_ANGLE || 'swiftshader';
  browser = await puppeteer.launch({ executablePath, headless: true, protocolTimeout: 180000,
    args: ['--enable-webgl', '--use-gl=angle', `--use-angle=${angle}`,
      // Keep full-frame canvas copies out of SwiftShader's WebGL queue during capture.
      ...(angle === 'swiftshader' ? ['--disable-accelerated-2d-canvas'] : []),
      '--enable-unsafe-swiftshader', '--no-proxy-server', '--disable-quic'] });
  const page = await browser.newPage();
  page.setDefaultTimeout(120000);
  page.setDefaultNavigationTimeout(120000);
  const errors = [];
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('requestfailed', request => errors.push(`${request.url()}: ${request.failure()?.errorText}`));
  page.on('response', response => { if (response.status() >= 400) errors.push(`${response.status()}: ${response.url()}`); });
  await page.setViewport({ width: 1440, height: 1000 });
  assert.equal((await page.goto(base, { waitUntil: 'networkidle0' })).status(), 200);
  assert.equal(await page.$$eval('.scene-card', cards => cards.length), scenes.length);
  await page.screenshot({ path: path.join(screenshots, 'home-desktop.png'), fullPage: true });
  for (const width of [411, 390, 320]) {
    await page.setViewport({ width, height: 844 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Homepage overflows at ${width}px`);
    assert.ok(await page.evaluate(() => {
      const card = document.querySelector('.edition-pair').getBoundingClientRect();
      const label = document.createRange();
      label.selectNodeContents(document.querySelector('.edition-pair .card-detail'));
      const first = label.getBoundingClientRect();
      const second = document.querySelector('.edition-link').getBoundingClientRect();
      return second.left >= card.left && second.right <= card.right && second.bottom <= card.bottom
        && (first.right <= second.left || first.bottom <= second.top);
    }), `Mars lab links must fit side by side or stack at ${width}px`);
  }
  await page.screenshot({ path: path.join(screenshots, 'home-mobile.png'), fullPage: true });
  await page.setViewport({ width: 1440, height: 1000 });
  const selected = process.env.PAGES_SCENE
    ? scenes.filter(scene => scene.id === process.env.PAGES_SCENE || scene.alternate?.id === process.env.PAGES_SCENE) : scenes;
  assert.ok(selected.length, 'PAGES_SCENE must identify a registered scene');
  for (const scene of selected) {
    if (scene.id === 'mars-lab') {
      await page.click('.scene-card.mars-lab');
      await page.waitForSelector('body.showing #theater[data-shot] #picture');
      assert.equal(page.url(), new URL(scene.source, base).href);
      assert.ok(await page.evaluate(() => [...document.querySelectorAll('input[type="range"], .view-tools, footer')]
        .every(element => !element.getClientRects().length)));
      const first = await page.$eval('#theater', el => el.dataset.shot);
      await page.screenshot({ path: path.join(screenshots, 'mars-lab.png') });
      await page.waitForFunction(id => document.getElementById('theater').dataset.shot !== id, { timeout: 10000 }, first);
      await page.keyboard.press('e');
      await page.waitForSelector('nav [aria-current="step"]', { visible: true });
      await page.keyboard.press('e');
      await page.waitForSelector('body.showing #theater', { visible: true });
      await page.goBack();
      await page.waitForSelector('.scene-grid');
      await page.goto(new URL(`scene.html?scene=${scene.id}`, base).href, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('body.showing #theater[data-shot] #picture');
      assert.equal(page.url(), new URL(scene.source, base).href);
      await checkMorning({ page, base, edition: scene.alternate, screenshots });
      continue;
    }
    if (scene.id === 'quant-analysis') {
      await page.goto(new URL(scene.source, base).href, { waitUntil: 'networkidle0' });
      await page.waitForFunction(() => window.__sceneReady === true && window.__quantStats?.optProblems === 10);
      assert.equal(await page.evaluate(() => window.__quantStats.conceptNodes), 12);
      assert.equal(await page.evaluate(() => window.__quantStats.statProblems), 11);
      await page.click('[data-cg-focus="dual"]');
      assert.match(await page.$eval('#concept-inspector', el => el.textContent), /影子价格/);
      await page.screenshot({ path: path.join(screenshots, 'quant-analysis-concept.png'), fullPage: false });
      assert.match(await page.$eval('#cflp-readout', el => el.textContent), /北京 · 上海 · 广州 · 武汉/);
      await page.click('[data-cflp-preset="1.0,900"]');
      assert.match(await page.$eval('#cflp-insight', el => el.textContent), /四站方案均不可行/);
      await page.click('[data-cflp-preset="1.15,1500"]');
      assert.match(await page.$eval('#cflp-readout', el => el.textContent), /重庆/);
      assert.match(await page.$eval('#cflp-insight', el => el.textContent), /482\.09.*16\.03%/);
      await page.click('[data-opt-tab="o2"]');
      await page.click('[data-o2-c3="90"]');
      assert.match(await page.$eval('#o2-insight', el => el.textContent), /多个最优方案/);
      await page.click('[data-opt-tab="o3"]');
      await page.click('#o3-final');
      assert.match(await page.$eval('#o3-step-label', el => el.textContent), /v = 25/);
      await page.click('[data-stat-tab="s3"]');
      assert.match(await page.$eval('#s3-readout', el => el.textContent), /31,579/);
      await page.evaluate(() => document.getElementById('report').scrollIntoView({ behavior: 'instant' }));
      await page.screenshot({ path: path.join(screenshots, 'quant-analysis.png'), fullPage: false });
      await page.setViewport({ width: 390, height: 844 });
      await page.evaluate(() => window.scrollTo(0, 0));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'quant-analysis overflows on mobile');
      await page.screenshot({ path: path.join(screenshots, 'quant-analysis-mobile.png'), fullPage: false });
      await Promise.all([page.waitForNavigation(), page.click('.hero-actions a[href="dispatch.html"]')]);
      await page.waitForSelector('main:not([hidden])');
      await page.click('[data-guess="5"]');
      await page.click('#next');
      await page.click('[data-hub="3"]');
      await page.click('#check');
      assert.match(await page.$eval('#result', el => el.textContent), /多花 89\.48/);
      await page.click('[data-step="3"]');
      await page.click('[data-hub="4"]');
      await page.click('#check');
      assert.match(await page.$eval('#result', el => el.textContent), /省下 482\.09.*16\.03%/);
      await page.click('[data-step="4"]');
      assert.match(await page.$eval('#chart', el => el.textContent), /重庆收不到货/);
      await page.click('[data-hub="4"]');
      assert.match(await page.$eval('#info', el => el.textContent), /重庆发货 96\.64/);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'dispatch overflows on mobile');
      await page.screenshot({ path: path.join(screenshots, 'dispatch-mobile.png'), fullPage: true });
      await page.setViewport({ width: 1440, height: 1000 });
      await page.click('#tour');
      await page.click('#pause');
      await page.click('#forward');
      assert.equal(await page.$eval('#layer', el => el.value), '5');
      await page.click('#tour');
      await page.click('[data-step="2"]');
      await page.$eval('#growth', el => { el.value = '2.35'; el.dispatchEvent(new Event('input')); });
      await page.click('#check');
      assert.match(await page.$eval('#result', el => el.textContent), /过关.*98\.91/);
      await page.screenshot({ path: path.join(screenshots, 'dispatch.png'), fullPage: true });
      await page.goto(base, { waitUntil: 'networkidle0' });
      continue;
    }
    await page.goto(new URL(`scene.html?scene=${scene.id}`, base).href, { waitUntil: 'networkidle0' });
    await page.waitForFunction(() => document.getElementById('preview-status').hidden
      || document.getElementById('preview-status').getAttribute('role') === 'alert');
    const frame = await (await page.$('#scene-frame')).contentFrame();
    assert.equal(await page.$eval('#preview-status', element => element.hidden), true,
      `${scene.id} did not initialize: ${JSON.stringify({ errors, status: await page.$eval('#preview-status', element => element.textContent),
        engine: await frame.evaluate(() => ({ error: window.__sceneError, ready: window.__sceneReady, p5: typeof window.p5 })) })}`);
    assert.ok(frame.url().startsWith(new URL(scene.source, base).href));
    assert.equal(await page.$eval(`[data-scene="${scene.id}"]`, element => element.getAttribute('aria-current')), 'page');
    if (scene.id === 'knowledge') {
      assert.equal(await frame.evaluate(() => window.__knowledgeStats.rooms), 64);
      await frame.click('#floor-nav [data-floor="16"]');
      assert.equal(await frame.evaluate(() => window.__knowledgeState.floor), 16);
      await frame.click('#open-plan');
      await frame.waitForFunction(() => document.querySelector('#plan-text').textContent.includes('16 层'));
      await frame.click('#close-plan');
    } else if (scene.id === 'campus') {
      assert.ok(await frame.evaluate(() => window.campusApp.stats.buildings > 100));
      assert.equal(await frame.$eval('#references', element => element.hidden), true);
      const landscape = await checkCampusLandscape({page, frame, screenshots});
      await writeFile(path.join(screenshots, 'campus-landscape.json'), JSON.stringify(landscape, null, 2));
      await checkCampusInspection({page, frame, screenshots});
      const appearance = await checkCampusExpansion({page, frame, screenshots});
      const zijing = await checkCampusZijing({page, frame, screenshots});
      const architecture = await checkCampusArchitecture({page, frame, screenshots});
      const photoAppearances = await checkCampusPhotoAppearances({page, frame, screenshots});
      await writeFile(path.join(screenshots, 'campus-photo-appearances.json'), JSON.stringify(photoAppearances, null, 2));
      await writeFile(path.join(screenshots, 'campus-architecture.json'), JSON.stringify(architecture, null, 2));
      await writeFile(path.join(screenshots, 'campus-zijing.json'), JSON.stringify(zijing, null, 2));
      await writeFile(path.join(screenshots, 'campus-appearance.json'), JSON.stringify(appearance, null, 2));
      await frame.click('#view-plan');
      assert.equal(await frame.$eval('#view-plan', element => element.getAttribute('aria-pressed')), 'true');
      await frame.click('#view-shunde');
      assert.match(await frame.$eval('#selection-name', element => element.textContent), /舜德/);
    } else if (scene.id === 'wind-print') {
      await checkWindPrint({ page, frame, browser, screenshots });
    } else if (scene.id === 'knowledge-atlas') {
      await checkKnowledgeAtlas({ page, frame, screenshots });
    } else if (scene.id === 'mars-rover') {
      await frame.click('[data-rover="zhurong"]');
      await frame.waitForFunction(() => __marsDemo.loaded.includes('zhurong') && document.querySelector('#loadingVeil').classList.contains('done'));
      await frame.click('#subList button');
      await frame.click('#btnExplode');
      await frame.waitForFunction(() => __marsDemo.state.explodeVal > .98);
      await frame.click('#transferLink');
      await frame.waitForFunction(()=>window.__sceneReady && document.querySelector('#gap')?.textContent.endsWith('AU'));
      const radialRanges=await frame.evaluate(()=>{
        const sun=document.querySelector('#diagram circle[fill="url(#sunlight)"]');
        return ['earthOrbit','marsOrbit'].map(id=>{
          const orbit=document.getElementById(id),length=orbit.getTotalLength();
          const radii=Array.from({length:360},(_,i)=>{
            const {x,y}=orbit.getPointAtLength(length*i/360);
            return Math.hypot(x-sun.cx.baseVal.value,y-sun.cy.baseVal.value);
          });
          return Math.max(...radii)/Math.min(...radii);
        });
      });
      assert.ok(Math.abs(radialRanges[0]-1.034)<.002 && Math.abs(radialRanges[1]-1.206)<.002,
        `2D heliocentric orbits lost their actual eccentricities: ${radialRanges}`);
      await frame.click('[data-stage="2"]');
      assert.ok(await frame.evaluate(()=>{
        const [a,b]=['#earth text','#ship text'].map(s=>document.querySelector(s).getBoundingClientRect());
        return a.right<=b.left || b.right<=a.left || a.bottom<=b.top || b.bottom<=a.top;
      }), 'Earth and spacecraft labels should be distinguishable during coast');
      await frame.click('[data-stage="3"]');
      assert.equal(await frame.$eval('#gap', el => el.textContent), '0.00 AU');
      await frame.click('#aligned');
      assert.equal(await frame.$eval('#gap', el => el.textContent), '0.76 AU');
      await frame.click('#space');
      await frame.waitForFunction(()=>window.__sceneReady && document.querySelector('#sky'));
      assert.equal(await frame.$eval('#Q',el=>el.textContent),'1.666 AU');
      await frame.click('[data-look="earth"]');
      await frame.click('[data-look="top"]');
      await frame.click('[data-measure="earth"]');
      assert.equal(await frame.$eval('#q',el=>el.textContent),'0.983 AU');
      await frame.click('[data-step="arrival"]');
      await frame.waitForFunction(()=>document.querySelector('[data-step="arrival"]').getAttribute('aria-pressed')==='true');
      assert.equal(await frame.$eval('#gap',el=>el.textContent),'0.00 AU');
      await frame.click('[data-model="ideal"]');
      assert.equal(await frame.$eval('#Q',el=>el.textContent),'1.000 AU');
      await frame.click('#flat');
      await frame.waitForFunction(()=>window.__sceneReady && document.querySelector('#progress'));
      await frame.click('#back');
      await frame.waitForFunction(() => window.__marsDemo?.state.activeId === 'zhurong');
      await frame.click('#knowledgeLink');
      await frame.waitForFunction(()=>window.__sceneReady && window.__courseRenderMode==='3d');
      assert.ok(await frame.evaluate(()=>{
        const canvas=document.getElementById('roverCanvas').getBoundingClientRect();
        return ['chassis','avoid'].every(id=>document.querySelector(`[data-mode="${id}"]`).getBoundingClientRect().bottom<=canvas.top+1);
      }), 'Both driving trials must be discoverable above the canvas, including on narrow screens');
      assert.equal(await frame.$eval('[data-mode="chassis"]',el=>el.getAttribute('aria-pressed')),'true');
      const readWheel=async n=>frame.evaluate(async n=>{
        const el=document.getElementById('lessonSeek');el.value=n;el.dispatchEvent(new Event('input'));
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        const dot=document.querySelector('#pointerLine circle');return [Number(dot.getAttribute('cx')),Number(dot.getAttribute('cy'))];
      },n);
      await frame.waitForFunction(()=>getComputedStyle(document.getElementById('pointerLine')).visibility==='visible');
      const p0=await readWheel(0),p1=await readWheel(14);
      assert.ok(Math.hypot(p1[0]-p0[0],p1[1]-p0[1])>9,'The front axle must visibly advance in the default road camera');
      await frame.$eval('#lessonSeek',el=>{el.value=40;el.dispatchEvent(new Event('input'))});
      await frame.waitForFunction(()=>document.querySelector('#lessonMeter').textContent.includes('俯仰'));
      await frame.click('#driveLens');assert.equal(await frame.$eval('#lessonSeek',el=>el.value),'40');
      await frame.click('#driveLens');
      await frame.click('[data-mode="avoid"]');await frame.click('#switchBlock');
      await frame.waitForFunction(()=>document.querySelector('#lessonExplain').textContent.includes('没有挡块'));
      await frame.click('[data-demo="grab"][data-team="g37"]');
      assert.equal(await frame.$eval('[data-variant="g37"]',el=>el.getAttribute('aria-pressed')),'true');
    } else {
      assert.ok(await frame.evaluate(() => window.__modelStats.triangles > 0));
      await frame.click('[data-shot="40.5"]');
      assert.equal(await frame.evaluate(() => window.__getExplosionState().active), true);
    }
    await page.screenshot({ path: path.join(screenshots, `${scene.id}.png`) });
    await page.setViewport({ width: 390, height: 844 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${scene.id} shell overflows on mobile`);
    assert.ok(await page.$eval('#scene-frame', element => element.getBoundingClientRect().height > 400));
    await page.screenshot({ path: path.join(screenshots, `${scene.id}-mobile.png`) });
    await page.setViewport({ width: 1440, height: 1000 });
    await page.click('.preview-home');
    await page.waitForSelector('.scene-grid');
  }
  for (const removed of ['unknown', 'shunde']) {
    await page.goto(new URL(`scene.html?scene=${removed}`, base).href);
    assert.equal(await page.$eval('#preview-status', element => element.getAttribute('role')), 'alert');
    assert.equal(await page.$eval('#scene-frame', element => element.hasAttribute('src')), false);
  }
  await page.goto(new URL('credits.html', base).href, { waitUntil: 'networkidle0' });
  assert.match(await page.$eval('main', element => element.textContent), /ODbL/);
  assert.deepEqual(errors, []);
  console.log('Pages browser checks passed: all entries, 3D interactions, p5 print tools and PNG export, subpath assets, mobile navigation, unknown route and credits.');
} finally {
  if (browser) await browser.close();
  if (server.listening) await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
}
