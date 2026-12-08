const assert = require('node:assert/strict');
const { test } = require('node:test');
const { renderSVG, STRINGS, BrushCore, defaultFaceList, validFaceList, nextFace, toggleFace, moveFace,
  THEME_BUTTONS, themeButtonEnabled, restoreFaceList, BrushScene, ShowerTracker, parseShower, showerAdvert, SHOWER } = require('../preview/sim.js');

const render = (clockFace, date, customFont = true) =>
  renderSVG({ screen: 'countdown', clockFace, date, customFont, lang: 'da', now: 0 });

test('countdown follows each Christmas face across countdown phases and font settings', () => {
  const faces = [
    ['christmas', 'Berkshire Swash', '#FFF9E8', '#FFD58D'],
    ['reindeer', 'Cinzel Decorative', '#F1FAFF', '#A9D9F0'],
    ['heart', 'Berkshire Swash', '#F4EBD7', '#E9C99A'],
    ['candy', 'Fredoka', '#B3122E', '#2E8B57'],
    ['gingerbread', 'Fredoka', '#FFF1D6', '#FFD18A'],
    ['sleigh', 'Cinzel Decorative', '#F3F9FF', '#B9DFFA'],
    ['tree', 'Fredoka', '#FFF7DC', '#FFDA8B'],
    ['snow-tree', 'Fredoka', '#F4FAFF', '#C6E1F0'],
    ['snowman', 'Mountains of Christmas', '#1F4F27', '#B0242F'],
    ['snowmen', 'Kalam', '#4A3627', '#8E3B2E'],
    ['rustic', 'Alfa Slab One', '#FFF4DF', '#FFD9A0'],
    ['carol', 'Playfair Display', '#221E1B', '#B3122E'],
  ];
  for (const [face, font, numberColor, textColor] of faces) {
    for (const [month, day, message] of [[10, 30, 'dag til december'], [11, 7, 'dage til jul'], [11, 23, 'dag til jul'], [11, 24, 'Glædelig jul']]) {
      for (const customFont of [true, false]) {
        const svg = render(face, new Date(2026, month, day), customFont);
        assert.ok(svg.includes(`class="${face}-backdrop"`), face);
        assert.ok(svg.includes(message));
        assert.ok(svg.includes(`fill="${textColor}"`));
        if (day !== 24) assert.ok(svg.includes(`fill="${numberColor}"`));
        assert.equal(svg.includes(font), customFont);
        if (face === 'snow-tree') assert.ok(!svg.includes('#FFD58D'));
        if (face !== 'christmas') assert.ok(!svg.includes('class="christmas-backdrop"'));
      }
    }
  }
});

test('non-Christmas faces retain the default Christmas countdown', () => {
  const date = new Date(2026, 11, 7);
  for (const face of ['classic', 'synthwave', 'flower-power', 'nineties', undefined]) {
    assert.equal(render(face, date), render('christmas', date));
  }
});

test('idle dates use full month names and Danish day spacing', () => {
  const date = new Date(2026, 11, 7);
  assert.equal(STRINGS.da.date(STRINGS.da, date), 'mandag d. 7 december');
  assert.equal(STRINGS.en.date(STRINGS.en, date), 'Monday, 7 December');
  assert.ok(renderSVG({ core: new BrushCore(), now: 0, date, lang: 'da' }).includes('mandag d. 7 december'));
});

test('tree and fairytale use their approved idle fonts only when custom fonts are enabled', () => {
  for (const [clockFace, family, size] of [['tree', 'Fredoka', 130], ['fairytale', 'Cinzel Decorative', 110]]) {
    const state = { core: new BrushCore(), now: 0, date: new Date(2026, 11, 7, 7, 42), lang: 'da', clockFace };
    const svg = renderSVG({ ...state, customFont: true });
    const clock = svg.match(/<text\b[^>]*>07:42<\/text>/)?.[0];
    const date = svg.match(/<text\b[^>]*>mandag d. 7 december<\/text>/)?.[0];
    const hint = svg.match(/<text\b[^>]*>Tryk for at børste<\/text>/)?.[0];
    assert.ok(clock?.includes(family));
    assert.ok(clock.includes(`font-size="${size}"`));
    assert.ok(date?.includes(family));
    assert.ok(hint?.includes('Montserrat'));
    assert.ok(!renderSVG({ ...state, customFont: false }).includes(family));
  }
});

test('theme cycling follows reordered entries and skips disabled themes both ways', () => {
  const faces = defaultFaceList();
  assert.ok(moveFace(faces, 3, true));
  assert.ok(moveFace(faces, 2, true));
  assert.ok(toggleFace(faces, 2));
  assert.equal(nextFace(faces, 'classic'), 'christmas');
  assert.equal(nextFace(faces, 'christmas'), 'flower-power');
  assert.equal(nextFace(faces, 'flower-power', false), 'christmas');
  assert.equal(nextFace(faces, 'classic', false), faces.at(-1).id);
  assert.equal(nextFace(faces, faces.at(-1).id), 'classic');
  assert.ok(!moveFace(faces, 0, true));
  assert.ok(!moveFace(faces, faces.length - 1, false));
  assert.ok(validFaceList(faces));
});

test('theme controls prevent disabling the last theme and allow restoring disabled themes', () => {
  const faces = defaultFaceList();
  for (let i = 1; i < faces.length; i++) assert.ok(toggleFace(faces, i));
  assert.ok(!toggleFace(faces, 0));
  assert.equal(nextFace(faces, 'classic'), 'classic');
  const settings = { faces, clockFace: 'classic', themePage: 0, lang: 'en' };
  const button = (row, id) => THEME_BUTTONS.find(b => b.row === row && b.id === id);
  assert.ok(!themeButtonEnabled(settings, button(0, 'toggle')));
  assert.ok(!themeButtonEnabled(settings, button(1, 'select')));
  assert.ok(themeButtonEnabled(settings, button(1, 'toggle')));
  assert.ok(toggleFace(faces, 3));
  assert.ok(toggleFace(faces, 0));
  assert.equal(nextFace(faces, 'classic'), 'christmas');
  settings.themePage = 2;
  const svg = renderSVG({ screen: 'theme-settings', settings });
  assert.ok(svg.includes('Woven Heart'));
  assert.ok(svg.includes('Candy Cane'));
  assert.ok(!svg.includes('undefined'));
  assert.ok(!themeButtonEnabled(settings, button(2, 'select')));
});

test('saved theme lists validate IDs and retain order and enabled flags on round trip', () => {
  const faces = defaultFaceList();
  moveFace(faces, 7, true);
  toggleFace(faces, 0);
  const restored = JSON.parse(JSON.stringify(faces));
  assert.ok(validFaceList(restored));
  assert.deepEqual(restored, faces);
  restored[1].id = restored[0].id;
  assert.ok(!validFaceList(restored));
  assert.ok(!validFaceList(defaultFaceList().map(e => ({ ...e, enabled: false }))));
  assert.ok(!validFaceList(defaultFaceList().slice(1)));
});

test('older saved theme lists retain selection IDs, order and disabled states when new themes are appended', () => {
  const old = defaultFaceList().slice(0, 8);
  moveFace(old, 3, true);
  toggleFace(old, 0);
  const restored = restoreFaceList(old);
  assert.ok(validFaceList(restored));
  assert.deepEqual(restored.slice(0, 8), old);
  assert.deepEqual(restored.slice(8).map(e => e.id), ['gingerbread', 'sleigh', 'tree', 'space-party', 'fairytale', 'snow-tree',
    'snowman', 'snowmen', 'rustic', 'carol']);
  assert.ok(restored.slice(8).every(e => e.enabled));
  assert.equal(restoreFaceList(old.slice(1)), null);
});

test('new festive scenes suppress standalone birthday flags and still simplify while timers run', () => {
  const date = new Date(2026, 11, 24, 7, 42, 18);
  for (const face of ['gingerbread', 'sleigh', 'tree', 'space-party', 'fairytale', 'snow-tree', 'snowman', 'snowmen', 'rustic', 'carol']) {
    const state = { core: new BrushCore(), now: 1000, date, lang: 'da', clockFace: face };
    const svg = renderSVG(state);
    assert.ok(svg.includes(`class="${face}-backdrop"`));
    assert.equal(renderSVG({ ...state, birthdayDates: [[12, 24]], flagsDate: 20261224 }), svg);
    const core = new BrushCore();
    core.add(0);
    const scene = new BrushScene(core, 0);
    const timers = renderSVG({ ...state, core, scene, now: 3000 });
    assert.ok(timers.includes('class="timer-bg"'));
    assert.ok(!timers.includes(`class="${face}-backdrop"`));
  }
});

test('festive scenes animate and the tree lights follow seconds rather than animation time', () => {
  const date = new Date(2026, 11, 7, 7, 42, 18);
  for (const face of ['gingerbread', 'sleigh', 'space-party', 'fairytale', 'snow-tree', 'snowman', 'snowmen', 'rustic', 'carol']) {
    const state = { core: new BrushCore(), date, lang: 'da', clockFace: face };
    assert.notEqual(renderSVG({ ...state, now: 1000 }), renderSVG({ ...state, now: 2000 }));
  }
  const early = new Date(2026, 11, 7, 7, 42, 0), late = new Date(2026, 11, 7, 7, 42, 59);
  const tree = date => renderSVG({ core: new BrushCore(), date, lang: 'da', clockFace: 'tree', now: 0 });
  const unlit = svg => (svg.match(/fill="#39644B"/g) || []).length;
  assert.ok(unlit(tree(early)) > 0);
  assert.equal(unlit(tree(late)), 0);
});

test('irregular snowy fir boughs remain convex for the firmware polygon renderer', () => {
  const svg = renderSVG({ core: new BrushCore(), date: new Date(2026, 11, 7), clockFace: 'snow-tree', now: 0 });
  const boughs = [...svg.matchAll(/<path d="M([^"]+)Z" fill="(?:#18464B|#20575A|#29616A|#24555D)"/g)];
  assert.ok(boughs.length > 0);
  for (const bough of boughs) {
    const points = bough[1].split(' L').map(p => p.trim().split(/\s+/).map(Number));
    const turns = points.map((a, i) => {
      const b = points[(i + 1) % points.length], c = points[(i + 2) % points.length];
      return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    });
    assert.ok(turns.every(t => t >= 0) || turns.every(t => t <= 0), bough[1]);
  }
});

test('snowy tree is appended without changing an existing thirteen-theme configuration', () => {
  const saved = defaultFaceList().slice(0, 13);
  moveFace(saved, 10, true);
  toggleFace(saved, 2);
  const restored = restoreFaceList(saved);
  assert.deepEqual(restored.slice(0, 13), saved);
  assert.deepEqual(restored[13], { id: 'snow-tree', enabled: true });
  assert.equal(nextFace(restored, 'fairytale'), 'snow-tree');
  const settings = { faces: restored, clockFace: 'snow-tree', themePage: 4, lang: 'da' };
  assert.ok(renderSVG({ screen: 'theme-settings', settings }).includes('Sneklædt juletræ'));
});

test('card-inspired themes are appended after a fourteen-theme configuration and their shapes stay convex', () => {
  const saved = defaultFaceList().slice(0, 14);
  moveFace(saved, 13, true);
  toggleFace(saved, 1);
  const restored = restoreFaceList(saved);
  assert.deepEqual(restored.slice(0, 14), saved);
  assert.deepEqual(restored.slice(14).map(e => e.id), ['snowman', 'snowmen', 'rustic', 'carol']);
  const page = renderSVG({ screen: 'theme-settings', settings: { faces: restored, clockFace: 'carol', themePage: 5, lang: 'da' } });
  for (const name of ['Tre snemænd', 'Rustik jul', 'Julesang']) assert.ok(page.includes(name), name);
  for (const clockFace of ['snowman', 'snowmen', 'rustic', 'carol']) {
    const svg = renderSVG({ core: new BrushCore(), date: new Date(2026, 11, 7), clockFace, now: 0 });
    const backdrop = svg.slice(svg.indexOf(`class="${clockFace}-backdrop"`));
    const shapes = [...backdrop.matchAll(/<path d="M([^"A]+)Z" fill=/g)];
    assert.ok(shapes.length > 0, clockFace);
    for (const shape of shapes) {
      const points = shape[1].split(' L').map(p => p.trim().split(/\s+/).map(Number));
      const turns = points.map((a, i) => {
        const b = points[(i + 1) % points.length], c = points[(i + 2) % points.length];
        return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
      });
      assert.ok(turns.every(t => t >= 0) || turns.every(t => t <= 0), `${clockFace}: ${shape[1]}`);
    }
  }
});

test('finish smiley keeps star eyes for a completed brushing time and grins just before it', () => {
  const core = new BrushCore();
  core.add(0);
  assert.deepEqual([29999, 30000, 60000, 89999, 90000, 119999, 120000].map(t => core.rating(0, t)), [0, 1, 2, 2, 3, 3, 4]);
  const smiley = (elapsedMs, done) => {
    const c = new BrushCore();
    c.add(0);
    if (done) c.tick(elapsedMs);
    else c.finish(0, elapsedMs);
    const scene = new BrushScene(c, elapsedMs);
    return renderSVG({ core: c, scene, now: elapsedMs + 3000, smileyAgeMs: 3000, date: new Date(2026, 11, 7), lang: 'da' });
  };
  assert.ok(!smiley(119000, false).includes('fill="#FFD58D"'));
  assert.ok(smiley(120000, true).includes('fill="#FFD58D"'));
});

test('verified Amphiro payload decodes temperature and litres; flow ignores duplicate and stale packets', () => {
  const bytes = [...Buffer.from('eefa0000080027000027004e752b002c3241000000', 'hex')];
  const adv = parseShower(bytes);
  assert.deepEqual(adv, { session: 8, seconds: 39, pulses: 20085, temperatureC: 43 });
  assert.equal(parseShower(bytes.slice(0, -1)), null);
  assert.equal(parseShower([...bytes.slice(0, -1), 1]), null);
  assert.equal(parseShower([0, 0, ...bytes.slice(2)]), null);
  const shower = new ShowerTracker();
  shower.onAdv('DHS', adv, 0);
  assert.equal(shower.flowValid, false);
  shower.onAdv('DHS', { ...adv, seconds: 40, pulses: 20341 }, 1000);
  assert.equal(shower.flowLpm, 6);
  shower.onAdv('DHS', adv, 2000);
  shower.onAdv('DHS', { ...adv, seconds: 40, pulses: 20341 }, 9000);
  assert.equal(shower.totalPulses, 20341);
  assert.equal(shower.lastProgressMs, 1000);
  shower.onAdv('other shower', { ...adv, session: 9 }, 9500);
  assert.equal(shower.reading.session, 8);
});

test('stopped shower keeps final readings for exactly three minutes without duplicate packets extending it', () => {
  const shower = new ShowerTracker();
  const adv = parseShower(showerAdvert({ session: 1, seconds: 60, litres: 8, temperatureC: 38 }));
  shower.onAdv('DHS', adv, 1000);
  shower.tick(1000 + SHOWER.stopMs - 1);
  assert.equal(shower.running, true);
  shower.tick(1000 + SHOWER.stopMs);
  assert.equal(shower.running, false);
  shower.onAdv('DHS', adv, 100000);
  const state = { screen: 'shower', shower, clockFace: 'tree', date: new Date(2026, 11, 7), lang: 'da' };
  const summary = renderSVG({ ...state, now: 1000 + SHOWER.stopMs });
  assert.ok(summary.includes('Bad afsluttet'));
  assert.ok(summary.includes('8.0 L'));
  assert.ok(!summary.includes('L/min'));
  assert.equal(shower.reading.temperatureC, 38);
  const expiry = 1000 + SHOWER.stopMs + SHOWER.holdMs;
  shower.tick(expiry - 1);
  assert.equal(shower.visible(expiry - 1), true);
  shower.tick(expiry);
  assert.equal(shower.visible(expiry), false);
  assert.equal(shower.pending, false);
  assert.ok(renderSVG({ ...state, now: expiry }).includes('Venter på vand'));
});

test('shower resumes within the hold across DHS session resets and resets totals after expiry', () => {
  const shower = new ShowerTracker();
  const adv = (session, seconds, litres) => parseShower(showerAdvert({ session, seconds, litres, temperatureC: 38 }));
  shower.onAdv('DHS', adv(1, 60, 8), 0);
  shower.pending = false;
  shower.tick(SHOWER.stopMs);
  shower.onAdv('DHS', adv(1, 62, 8.2), 20000);
  assert.equal(shower.running, true);
  assert.equal(shower.pending, true);
  assert.equal(shower.totalPulses, Math.floor(8.2 * 2560));
  shower.tick(35000);
  shower.onAdv('DHS', adv(2, 0, 0), 40000);
  assert.equal(shower.visible(40000), true);
  assert.equal(shower.reading.temperatureC, 38);
  shower.onAdv('DHS', { ...adv(2, 0, 0), temperatureC: 0 }, 41000);
  assert.equal(shower.reading.temperatureC, 38);
  shower.onAdv('DHS', adv(2, 5, 1), 45000);
  assert.equal(shower.totalPulses, Math.floor(8.2 * 2560) + 2560);
  shower.onAdv('DHS', adv(1, 62, 8.2), 46000);
  assert.equal(shower.reading.session, 2);
  shower.tick(45000 + SHOWER.stopMs + SHOWER.holdMs);
  shower.onAdv('DHS', adv(3, 5, 1), 250000);
  assert.equal(shower.totalPulses, 2560);
});

test('dismissal suppresses ongoing advertisements; a new shower can open again and all faces render readings', () => {
  const shower = new ShowerTracker();
  const adv = parseShower(showerAdvert({ session: 1, seconds: 10, litres: 1, temperatureC: 38 }));
  shower.onAdv('DHS', adv, 0);
  shower.dismiss();
  shower.onAdv('DHS', { ...adv, seconds: 11, pulses: adv.pulses + 256 }, 1000);
  assert.equal(shower.visible(1000), false);
  assert.equal(shower.pending, false);
  shower.onAdv('DHS', { ...adv, session: 2 }, 2000);
  assert.equal(shower.pending, true);
  shower.dismiss();
  shower.onAdv('DHS', adv, 2100);
  assert.equal(shower.pending, false);
  shower.onAdv('DHS', { ...adv, session: 3 }, 2200);
  for (const clockFace of defaultFaceList().map(e => e.id)) {
    const svg = renderSVG({ screen: 'shower', shower, clockFace, date: new Date(2026, 11, 7), now: 2000, lang: 'da' });
    assert.ok(svg.includes('Brusebad'));
    assert.ok(svg.includes('-- L/min'));
    assert.ok(svg.includes('1.0 L'));
    assert.ok(!svg.includes('Tryk for at børste'));
  }
});
