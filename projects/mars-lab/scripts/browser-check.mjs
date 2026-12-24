import assert from 'node:assert/strict';
import path from 'node:path';

export async function checkMorning({ page, base, edition, screenshots }) {
  const url = new URL(edition.source, base);
  const shot = id => page.waitForSelector(`body.showing #theater[data-shot="${id}"]`, { timeout: 30000 });
  const advance = async (seconds, id) => {
    const state = await page.evaluate(async ms => {
      window.filmTime += ms;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const note = document.getElementById('handoff');
      return {
        shot: document.getElementById('theater').dataset.shot,
        handoff: note.hidden ? '' : note.innerText,
        stage: document.getElementById('folio').innerText,
        tools: [...document.querySelectorAll('input[type=range],.view-tools,footer')]
          .some(element => element.getClientRects().length),
      };
    }, seconds * 1000);
    assert.equal(state.shot, id);
    assert.equal(state.tools, false);
    return state;
  };
  // A software-rendered screenshot can take longer than an entire shot.
  // Step only the film's clock; leave rendering and browser events running.
  const { identifier } = await page.evaluateOnNewDocument(() => {
    window.filmTime = 0;
    performance.now = () => window.filmTime;
  });
  const duplicates = [];
  const checkRuntime = message => {
    if (message.type() === 'warn' && message.text().includes('Multiple instances of Three.js')) {
      duplicates.push(message.text());
    }
  };
  page.on('console', checkRuntime);
  try {
    await page.goto(base);
    await page.click('.edition-link');
    await shot('departure');
    assert.equal(page.url(), url.href);
    assert.deepEqual(duplicates, [], 'The lab and campus gate must use the same Three.js runtime');
    assert.ok(await page.evaluate(() => ['previousTake', 'nextTake'].every(id =>
      getComputedStyle(document.getElementById(id)).opacity === '0')));
    await page.mouse.click(720, 500);
    await advance(.4, 'observer');
    await page.mouse.click(80, 500);
    await advance(.4, 'departure');
    await page.keyboard.press('Space');
    await page.waitForSelector('body.paused');
    await page.keyboard.press('ArrowLeft');
    await advance(8, 'window');
    await page.keyboard.press('ArrowRight');
    await advance(2, 'departure');
    await page.keyboard.press('Space');
    await advance(3.5, 'question');
    assert.match((await advance(23, 'brief')).handoff, /我的原则.*证据/s);
    assert.match((await advance(3, 'design')).handoff, /项目记忆.*32\.0 mm/s);
    assert.equal((await advance(6, 'firmware')).handoff, '');
    assert.match((await advance(3, 'dawn')).handoff, /每天 06:00/);
    await page.goto(new URL(`scene.html?scene=${edition.id}`, base).href, { waitUntil: 'domcontentloaded' });
    await shot('departure');
    assert.equal(page.url(), url.href);
    // A fragment-only navigation would not initialize a new player.
    await page.goto('about:blank');
    await page.goto(url.href + '#morning');
    await shot('dawn');
  } finally {
    page.off('console', checkRuntime);
    await page.removeScriptToEvaluateOnNewDocument(identifier);
  }
  await advance(10, 'measure');
  await page.keyboard.press('e');
  await page.waitForSelector('#replayMorning', { visible: true });
  assert.equal(await page.$eval('#phaseRail [aria-current]', el => el.dataset.index), '4');
  await page.click('#replayMorning');
  assert.match((await advance(1, 'dawn')).handoff, /每天 06:00/);
  await page.screenshot({ path: path.join(screenshots, 'mars-lab-v2-dawn.png') });
  assert.match((await advance(3, 'preheat')).handoff, /核准.*值守/s);
  await advance(4, 'print');
  await page.screenshot({ path: path.join(screenshots, 'mars-lab-v2-print.png') });
  const receipt = await advance(2, 'measure');
  assert.match(receipt.handoff, /临时记忆.*待验收/s);
  assert.match(receipt.stage, /共享工作区.*手机/s);
  await page.screenshot({ path: path.join(screenshots, 'mars-lab-v2-measure.png') });
  const next = await advance(2, 'station');
  assert.equal(next.handoff, '');
  assert.match(next.stage, /智能交互/);
  await advance(31, 'lift');
  await advance(5, 'arrival');
  await advance(3, 'departure');
  for (const id of ['observer', 'summon', 'brief', 'design', 'circuit', 'firmware', 'dawn', 'station',
    'vision', 'outage', 'retest', 'demo', 'traverse', 'window', 'departure']) {
    await page.mouse.click(1120, 500);
    await advance(.42, id);
  }
  await page.goto(base);
}
