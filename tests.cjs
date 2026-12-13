const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');
(async () => {
  const url = process.env.TEST_URL || pathToFileURL('public/index.html').href;
  const dir = path.resolve('work');
  fs.mkdirSync(dir, { recursive: true });
  const profile = fs.mkdtempSync(path.join(dir, 'test-'));
  const b = await chromium.launch({
    channel: 'chrome',
    ignoreDefaultArgs: true,
    args: [
      '--user-data-dir=' + profile,
      '--headless=new',
      '--no-first-run',
      '--remote-debugging-pipe',
      '--no-default-browser-check',
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
      '--autoplay-policy=no-user-gesture-required',
    ],
  });
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 900 }, offline: url.startsWith('file:') });
    p.setDefaultTimeout(4000);
    const errors = [];
    p.context().on('page', (page) => page.on('pageerror', (err) => errors.push(err.message)));
    p.on('pageerror', (err) => {
      console.error(err);
      errors.push(err.message);
    });
    p.on('dialog', (dialog) => dialog.accept());
    p.on('console', (m) => {
      if (m.type() === 'error') console.error(m.text());
    });
    await p.addInitScript(() => {
      if (!localStorage.getItem('read-along-board-v1'))
        localStorage.setItem(
          'read-along-board-v1',
          JSON.stringify({ sentence: 'Go go go!', pointer: 'Arrow', ink: '#132755' }),
        );
    });
    await p.goto(url);
    const click = (id) => p.click('#' + id),
      press = (k) => p.keyboard.press(k),
      get = (fn) => p.evaluate(fn);
    const act = (name) => p.locator('#modal').getByRole('button', { name, exact: true }).click();
    const ready = () => p.waitForFunction(() => !document.body.inert && !!view);
    const check = async (fn) => assert(await get(fn), fn.toString());
    const snap = async (name) => {
      await p.waitForTimeout(250);
      await p.screenshot({ path: path.join(dir, name + '.png') });
    };
    await ready();
    await check(() => state.pointer === 'Arrow' && slide().text === 'Go go go!' && state.ink === '#132755');
    await click('sample');
    await check(() => lessons.size === 2 && lesson.slides.length === 6);
    await click('present');
    await p.waitForSelector('#stage:fullscreen');
    await check(() => presenting && !visible);
    await press('Space');
    const centers = await get(() =>
      boxes.map((b) => {
        const r = board.getBoundingClientRect();
        return [r.x + ((b.x + b.w / 2) * r.width) / 1600, r.y + ((b.y - b.size * 0.25) * r.width) / 1600];
      }),
    );
    for (let n = 0; n < 2; n++) {
      for (let i = 0; i < 4; i++) {
        const [x, y] = centers[i];
        for (const off of [-14, 0, 14]) await p.mouse.move(x + off, y);
        assert.equal(await get(() => marked.size), n ? 3 - i : i + 1);
      }
    }
    await press('h');
    await check(() => marked.size === 4);
    await press('b');
    await check(() => !visible && !marked.size);
    for (const k of ['1', '2', '3', '4', '5', '6', '7', '8']) {
      await press(k);
      await press('ArrowDown');
      await press('PageDown');
      await check(() => quiet() || wordAt === 1);
      if (k === '4') await check(() => reveal === 2);
    }
    await press('Enter');
    await check(() => phase === 2);
    await press('Enter');
    await check(() => phase === 3 && quiet());
    await press('Enter');
    await check(() => celebrate);
    await press('Enter');
    await check(() => lesson.index === 1);
    await press('1');
    await press('s');
    await press('s');
    await check(() => soundAt === 1 && boxes[1].pieces[0].part === 'sh');
    await press('ArrowRight');
    const lines = await get(() => {
      const r = board.getBoundingClientRect();
      return boxes.map((b) => [
        r.x + ((b.x + b.w / 2) * r.width) / 1600,
        r.y + ((b.y - b.size * 0.2) * r.width) / 1600,
      ]);
    });
    assert.equal(lines.length, 6);
    for (const xy of lines.slice(0, 3)) await p.mouse.move(...xy);
    await check(() => marked.size === 3 && wordAt === 2);
    await press('Meta+c');
    await press('Alt+Shift');
    await check(() => !parked && !pointerHidden);
    await press('Meta');
    await check(() => parked?.id === 3 && point.x < 100 && point.y > boxes[2].y && marked.size === 3);
    await snap('parked');
    await p.mouse.move(...lines[5]);
    await p.mouse.move(65, lines[3][1], { steps: 24 });
    await check(() => marked.size === 3 && wordAt === 2);
    await p.mouse.move(...lines[3]);
    await check(() => marked.size === 4 && wordAt === 3);
    await press('Meta');
    await check(() => parked?.id === 0 && point.x < 100 && marked.size === 4);
    await press('Alt');
    await check(() => pointerHidden);
    for (let i = 0; i <= 6; i++) {
      await press('ArrowUp');
      await p.mouse.move(...lines[(i + 2) % 6]);
      assert.deepEqual(await get(() => [...marked]), [i % 6]);
    }
    await snap('keyboard');
    await press('Alt');
    await check(() => !pointerHidden && point && wordAt === 0);
    await press('ArrowDown');
    await check(() => marked.size === 2 && wordAt === 1);
    await press('PageUp');
    await check(() => marked.size === 1 && wordAt === 0);
    await press('r');
    console.log(
      'PASS safe Command return, Option hover pause, single-word Up Arrow and shortcut combinations',
    );
    await press('a');
    await check(() => answer && boxes.filter(target).length === 2);
    await press('ArrowRight');
    await check(() => !answer && boxes.filter(target).length === 1);
    await press('a');
    await check(() => answer);
    await press('Escape');
    await p.waitForSelector('#stage:not(.show)');
    console.log('PASS migration, fullscreen, hover, games, phonics, keyboard and all reading modes');
    await click('library');
    await act('New lesson');
    await p.fill('#newName', 'Recording');
    await p.fill('#folder', 'Phonics');
    await act('Create lesson');
    await click('many');
    await p.fill(
      '#bulk',
      Array.from({ length: 60 }, (_, i) => 'A cat runs ' + i + '.\tNote ' + i).join('\n'),
    );
    await act('Add 60 slides');
    await check(() => lesson.slides.length === 60 && slide().notes === 'Note 0');
    await click('slides');
    await click('row0 [aria-label="Move down"]');
    await check(() => lesson.index === 1);
    await click('row1 [aria-label="Duplicate slide"]');
    await check(() => lesson.slides.length === 61);
    await click('slides');
    await click('row2 [aria-label="Delete slide"]');
    await check(() => lesson.slides.length === 60);
    await p.fill('#sentence', 'Ship and shell.');
    await click('sounds');
    await p.locator('#phrase').evaluate((el) => el.setSelectionRange(0, 2));
    await click('dot');
    await click('line');
    await click('applyMark');
    await click('blend');
    await act('Done');
    await check(() => slide().marks.length === 1 && slide().blend);
    await click('games');
    await p.selectOption('#gameType', 'Choose a sentence');
    await p.fill('#a0', 'The ship sails.');
    await p.fill('#a1', 'A ship runs.');
    await act('Save game');
    await check(() => slide().game.answers.length === 2);
    await click('pictures');
    await p.setInputFiles('#upload', {
      name: 'sample.png',
      mimeType: 'image/png',
      buffer: await p.locator('#scene').screenshot(),
    });
    await p.waitForSelector('#gallery img');
    await click('after');
    await p.selectOption('#position', 'Left');
    await act('Done');
    await click('logo');
    await click('wordmark');
    await act('Done');
    await click('templates');
    await p.fill('#templateName', 'Try it');
    await click('newPreset');
    await act('Chalkboard');
    await check(() => state.font === 'Andika');
    await click('templates');
    await act('Try it');
    await check(() => state.font === 'Fredoka' && state.logo === 'brand');
    await click('notes');
    await p.fill('#scriptText', 'Private notes');
    await act('Save notes');
    await click('t-text');
    await click('uniform');
    await click('t-pointer');
    for (const name of await get(() => Object.keys(cursors)))
      await click('pointer [data-value="' + name + '"]');
    await click('pointer [data-value="Pencil"]');
    await click('mode');
    await act('Read & Recite');
    await p.selectOption('#timer', '5');
    await act('Use mode');
    await p.waitForTimeout(350);
    await p.reload();
    await ready();
    await check(
      () =>
        state.timer === 5 &&
        slide().art.length === 1 &&
        slide().notes === 'Private notes' &&
        state.uniform &&
        lesson.slides.length === 60,
    );
    await click('library');
    const dl = p.waitForEvent('download');
    await p
      .locator('#lessonList .entry')
      .filter({ hasText: 'Recording' })
      .getByRole('button', { name: 'Export lesson' })
      .click();
    const data = await (await dl).path();
    await p.setInputFiles('#importFile', {
      name: 'import.json',
      mimeType: 'application/json',
      buffer: fs.readFileSync(data),
    });
    await p.waitForFunction(() => lessons.size === 4);
    await check(() => slide().art.length && slide().notes === 'Private notes' && state.uniform);
    console.log('PASS 60 slides, notes, pictures, logo, reordering, template, IDB and JSON roundtrip');
    const opened = p.waitForEvent('popup');
    await click('teacher');
    const teacher = await opened;
    await teacher.waitForSelector('#current');
    assert.equal(await teacher.locator('#notes').textContent(), 'Private notes');
    await click('present');
    await p.waitForFunction(() => presenting);
    await press('Space');
    await teacher.keyboard.press('Alt');
    await teacher.keyboard.press('ArrowUp');
    await check(() => pointerHidden && marked.size === 1 && wordAt === 0);
    await teacher.keyboard.press('Meta');
    await check(() => !!parked);
    await teacher.keyboard.press('Alt');
    await press('r');
    await press('p');
    await press('a');
    await snap('all-features');
    await teacher.locator('#cue').click();
    await check(() => phase === 2);
    await teacher.locator('#cue').click();
    await check(() => phase === 3 && count === 5);
    await p.waitForTimeout(1200);
    await check(() => count < 5);
    await teacher.locator('[data-key=escape]').click();
    await p.waitForFunction(() => !presenting);
    await teacher.close();
    await p.bringToFront();
    console.log('PASS presenter and countdown');
    await click('sample');
    for (const mic of [false, true]) {
      await click('record');
      if (mic) await click('mic');
      await act('Start recording');
      await p.waitForFunction(() => !!recording);
      await p.waitForTimeout(500);
      await press('Space');
      await press('ArrowDown');
      await p.waitForTimeout(680);
      await press('ArrowDown');
      await p.waitForTimeout(700);
      await press('Escape');
      await p.waitForSelector('#review');
      await p.waitForFunction(() => $('review').videoWidth === 1920);
      await check(() => $('review').videoHeight === 1080 && !microphone);
      const file = p.waitForEvent('download');
      await act('Download video');
      const take = await file;
      await take.saveAs(path.join(dir, (mic ? 'audio' : 'silent') + path.extname(take.suggestedFilename())));
      await click('close');
    }
    console.log('PASS 1080p recording, silent and simulated microphone, playback and download');
    await p.evaluate(() => {
      stage.requestFullscreen = () => Promise.reject();
    });
    await click('present');
    await check(() => presenting);
    await press('Escape');
    await check(() => !presenting);
    for (const width of [375, 600, 768, 900, 1080, 1280, 1600]) {
      await p.setViewportSize({ width, height: 850 });
      assert(
        await get(() => document.documentElement.scrollWidth <= innerWidth + 1),
        'viewport overflow ' + width,
      );
    }
    assert.deepEqual(errors, []);
    console.log('PASS responsive layout and window fallback');
  } finally {
    await b.close();
    fs.rmSync(profile, { recursive: true, force: true });
  }
})();
