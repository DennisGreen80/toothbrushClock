/* Preview renderer for the toothbrush timer UI.
 *
 * Mirrors lib/brush_core (timer logic + layout) and src/ui (colors, segment digit
 * geometry, arc/label placement) so the SVG output matches what the device draws.
 * Used by preview/index.html (interactive) and preview/render.js (static screenshots).
 */
(function (root) {
  'use strict';

  // ---- Constants (keep in sync with src/ui/ui.cpp) --------------------------------------
  const SCREEN = 480;
  const MAX_TIMERS = 4;
  const QUADRANTS = 4;
  const TIMER_COLORS = ['#3DD6F5', '#FF7AB6', '#FFC24B', '#9B8CFF', '#F06B78', '#69C58A', '#6595EF'];
  const COLOR_TEXT = '#ECECEC';
  const COLOR_MUTED = '#8E8E93';
  const COLOR_FAINT = '#5A5A5E';
  const COLOR_SURFACE = '#1C1C1E';
  const COLOR_OUTLINE = '#3A3A3C';
  const COLOR_PRESSURE_OK = '#FFFFFF';
  const COLOR_PRESSURE_HIGH = '#FF453A';
  const PRESSURE_OK_OPA = 90 / 255;
  const TRACK_OPA = 40 / 255;
  const OFF_SEGMENT_OPA = 18 / 255;
  const SCREENSAVER_DRIFT_DELAY_MS = 5 * 60 * 1000;
  const CLOCK_FACES = ['classic', 'synthwave', 'flower-power', 'christmas', 'nineties', 'reindeer', 'heart', 'candy',
    'gingerbread', 'sleigh', 'tree', 'space-party', 'fairytale', 'snow-tree', 'snowman', 'snowmen', 'rustic', 'carol',
    'ornaments', 'presents', 'bokeh-lights'];
  // Mirrors brush_faces.c; IDs stay stable when entries are reordered.
  const defaultFaceList = () => CLOCK_FACES.map(id => ({ id, enabled: true }));
  const validFaceList = entries => Array.isArray(entries) && entries.length === CLOCK_FACES.length &&
    entries.every(e => e && CLOCK_FACES.includes(e.id) && typeof e.enabled === 'boolean') &&
    new Set(entries.map(e => e.id)).size === CLOCK_FACES.length && entries.some(e => e.enabled);
  function restoreFaceList(entries) {
    if (!Array.isArray(entries) || !entries.length || entries.length > CLOCK_FACES.length ||
        entries.some(e => !e || !CLOCK_FACES.slice(0, entries.length).includes(e.id) || typeof e.enabled !== 'boolean') ||
        new Set(entries.map(e => e.id)).size !== entries.length || !entries.some(e => e.enabled)) return null;
    return entries.map(e => ({ ...e })).concat(defaultFaceList().slice(entries.length));
  }
  function nextFace(entries, current, forward = true) {
    let position = entries.findIndex(e => e.id === current);
    if (position < 0) position = forward ? entries.length - 1 : 0;
    for (let i = 0; i < entries.length; i++) {
      position = (position + (forward ? 1 : entries.length - 1)) % entries.length;
      if (entries[position].enabled) return entries[position].id;
    }
    return current;
  }
  function toggleFace(entries, position) {
    if (!entries[position] || (entries[position].enabled && entries.filter(e => e.enabled).length === 1)) return false;
    entries[position].enabled = !entries[position].enabled;
    return true;
  }
  function moveFace(entries, position, up) {
    const other = position + (up ? -1 : 1);
    if (!entries[position] || !entries[other]) return false;
    [entries[position], entries[other]] = [entries[other], entries[position]];
    return true;
  }
  const FESTIVE_FACES = ['gingerbread', 'sleigh', 'tree', 'space-party', 'fairytale', 'snow-tree', 'snowman', 'snowmen', 'rustic', 'carol',
    'ornaments', 'presents', 'bokeh-lights'];
  const XMAS_FACES = ['christmas', 'reindeer', 'heart', 'candy', 'gingerbread', 'sleigh', 'tree', 'snow-tree', 'snowman', 'snowmen', 'rustic', 'carol',
    'ornaments', 'presents', 'bokeh-lights'];
  const EXTRA_FACES = ['nineties', 'reindeer', 'heart', 'candy', ...FESTIVE_FACES];
  // Mirrors kFacePalettes in src/ui/ui.cpp.
  const FACE_PALETTE = {
    classic: { clock: '#ECECEC', date: '#8E8E93', hint: '#5A5A5E', track: '#1A1A1C', ring: '#3DD6F5', hintTop: 372 },
    synthwave: { clock: '#FFD4F7', date: '#A4F5FF', hint: '#D6B2F2', track: '#321841', ring: '#3DD6F5', hintTop: 342, bg: '#241040', rim: '#FF53BB' },
    'flower-power': { clock: '#43223B', date: '#6C304A', hint: '#3D5C4E', track: '#43223B', ring: '#3DD6F5', hintTop: 348, bg: '#FFE9BA', rim: '#43223B', rimStyle: 'flower', ink: '#43223B' },
    christmas: { clock: '#FFF9E8', date: '#FFD58D', hint: '#A6C3B4', track: '#29443A', ring: '#FFD58D', hintTop: 344, bg: '#112A25', rim: '#36554A' },
    nineties: { clock: '#FFF2B0', date: '#63EBD0', hint: '#EFA7DB', track: '#473466', ring: '#FF69B4', hintTop: 344, bg: '#211638', rim: '#7A59C9' },
    reindeer: { clock: '#F1FAFF', date: '#A9D9F0', hint: '#A9C6D9', track: '#36536A', ring: '#D9F4FF', hintTop: 344, bg: '#102B43', rim: '#527897' },
    heart: { clock: '#F4EBD7', date: '#E9C99A', hint: '#9DBFA6', track: '#2E5E43', ring: '#D93A3A', hintTop: 344, bg: '#163A2A', rim: '#0E2A1D', rimStyle: 'stitch' },
    candy: { clock: '#B3122E', date: '#2E8B57', hint: '#C46B7D', track: '#F7C5CF', ring: '#D7263D', hintTop: 344, bg: '#FFF3E8', rim: '#D7263D', rimStyle: 'candy', ink: '#8A2A3A' },
    gingerbread: { clock: '#FFF1D6', date: '#FFD18A', hint: '#E8BFA9', track: '#5B3334', ring: '#FFD18A', hintTop: 344, bg: '#361F2A', rim: '#A65B42' },
    sleigh: { clock: '#F3F9FF', date: '#B9DFFA', hint: '#91B4D4', track: '#213F65', ring: '#FFD88A', hintTop: 344, bg: '#101F3B', rim: '#31507B' },
    tree: { clock: '#FFF7DC', date: '#FFDA8B', hint: '#A9CBB4', track: '#2F5942', ring: '#FFDA8B', hintTop: 344, bg: '#103B2C', rim: '#40724F' },
    'space-party': { clock: '#E3FBFF', date: '#78E5DE', hint: '#98B7DB', track: '#244B6E', ring: '#65D8F5', hintTop: 344, bg: '#101D3B', rim: '#38618E' },
    fairytale: { clock: '#8F275F', date: '#6B3D80', hint: '#9A628F', track: '#E3C6E8', ring: '#C9933E', hintTop: 344, bg: '#FFF0FA', rim: '#C49AD9', ink: '#702654' },
    'snow-tree': { clock: '#F4FAFF', date: '#C6E1F0', hint: '#A8C5D8', track: '#25465B', ring: '#DDECF6', hintTop: 344, bg: '#10283B', rim: '#63849B' },
    snowman: { clock: '#1F4F27', date: '#B0242F', hint: '#3F6B3A', track: '#B9DB92', ring: '#C8323F', hintTop: 344, bg: '#8CC45A', rim: '#5E9A3E', ink: '#1F4A26' },
    snowmen: { clock: '#4A3627', date: '#8E3B2E', hint: '#5F5E40', track: '#A9AF80', ring: '#8E3B2E', hintTop: 344, bg: '#C3C79A', rim: '#7E8656', ink: '#4A3627' },
    rustic: { clock: '#FFF4DF', date: '#FFD9A0', hint: '#F0D2B0', track: '#5E3A20', ring: '#D3263A', hintTop: 344, bg: '#8B5A34', rim: '#4E301B' },
    carol: { clock: '#221E1B', date: '#B3122E', hint: '#7A6F66', track: '#E3DDD2', ring: '#C8102E', hintTop: 344, bg: '#FBF8F1', rim: '#B9B2A4', ink: '#2A2522' },
    ornaments: { clock: '#FFF3DE', date: '#D9C78E', hint: '#9DB6A3', track: '#243B2C', ring: '#E7B95C', hintTop: 344, bg: '#0D2118', rim: '#456347' },
    presents: { clock: '#FFF3E0', date: '#F4D28C', hint: '#E2B5AE', track: '#5A2030', ring: '#F2C25B', hintTop: 344, bg: '#3A1020', rim: '#C99A45' },
    'bokeh-lights': { clock: '#F3F4FF', date: '#BBC9E2', hint: '#91A7C7', track: '#182D46', ring: '#71D8F3', hintTop: 344, bg: '#071626', rim: '#244766' },
  };
  const SYNTH_GRID_COLORS = ['#A43983', '#7051B1', '#368DA2', '#6357AD'];
  const SYNTH_RING_COLORS = ['#FF53BB', '#A685FF', '#54E8F7', '#FFAB6B'];
  const FLOWER = { ink: '#43223B', paper: '#FFE9BA', coral: '#E66A4E', pink: '#BA435F',
    gold: '#F5B640', green: '#527763', ring: ['#FFC557', '#F78E60', '#F48CA5', '#9CC18E'] };
  const CHRISTMAS = { gold: '#FFD58D', snow: '#FFF9E8', track: '#29443A' };
  const CANDY = { red: '#D7263D', white: '#FFFFFF' };
  // Mirrors face_fonts() in src/ui/ui.cpp. clock: font size per segment-digit height (126 / 130 / 110 px at 110),
  // sized so the widest time ("00:00" / "22:22") stays clear of the settings gear.
  const FACE_FONTS = {
    berkshire: { family: "'Berkshire Swash', serif", weight: 400, clock: 126 / 110 },
    fredoka: { family: "'Fredoka', sans-serif", weight: 600, clock: 130 / 110 },
    cinzel: { family: "'Cinzel Decorative', serif", weight: 700, clock: 110 / 110 },
    mountains: { family: "'Mountains of Christmas', cursive", weight: 700, clock: 150 / 110 },
    kalam: { family: "'Kalam', cursive", weight: 700, clock: 126 / 110 },
    alfa: { family: "'Alfa Slab One', serif", weight: 400, clock: 104 / 110 },
    playfair: { family: "'Playfair Display', serif", weight: 800, clock: 112 / 110 },
  };
  const faceFont = face => FACE_FONTS[{ christmas: 'berkshire', reindeer: 'cinzel', heart: 'berkshire', candy: 'fredoka',
    gingerbread: 'fredoka', sleigh: 'cinzel', tree: 'fredoka', 'space-party': 'fredoka', fairytale: 'cinzel', 'snow-tree': 'fredoka',
    snowman: 'mountains', snowmen: 'kalam', rustic: 'alfa', carol: 'playfair',
    ornaments: 'berkshire', presents: 'fredoka', 'bokeh-lights': 'playfair' }[face]];
  // Mirrors kFaceGroups in lib/brush_core/src/brush_faces.c.
  const FACE_GROUPS = ['everyday', 'christmas', 'birthday'];
  const faceGroup = face => ['classic', 'synthwave', 'flower-power', 'nineties'].includes(face) ? 'everyday'
    : ['space-party', 'fairytale'].includes(face) ? 'birthday' : 'christmas';
  // List positions of the faces in `filter` ('all' or a group), in list order.
  const filterFaces = (entries, filter = 'all') =>
    entries.flatMap((e, i) => filter === 'all' || faceGroup(e.id) === filter ? [i] : []);
  const groupEnabled = (entries, group) => entries.every(e => faceGroup(e.id) !== group || e.enabled);
  // Mirrors brush_faces_set_group(): refuses to disable the last enabled faces.
  function setFaceGroup(entries, group, enabled) {
    if (!enabled && entries.every(e => !e.enabled || faceGroup(e.id) === group)) return false;
    for (const e of entries) if (faceGroup(e.id) === group) e.enabled = enabled;
    return true;
  }
  const SETTINGS_GEAR = { cx: 432, cy: 240, r: 22 };
  const FLOWER_MARKS = Array.from({ length: 60 }, (_, i) => {
    const angle = 2 * Math.PI * i / 60;
    return [240 + Math.round(224 * Math.sin(angle)), 240 - Math.round(224 * Math.cos(angle))];
  });
  // Mirrors lib/brush_core/src/brush_i18n.c
  const STRINGS = {
    en: {
      language: 'English', hint: 'Tap to start brushing', paused: 'Paused', done: 'Done!', tooHard: 'Too hard', settings: 'Settings',
      dateLabel: 'Date', day: 'Day', month: 'Month', year: 'Year',
      countdown: 'Countdown', countUp: 'Count up', sound: 'Sound', muted: 'Muted', face: 'Face', themes: 'Themes',
      allThemes: 'All', groups: { everyday: 'Everyday', christmas: 'Christmas', birthday: 'Birthday' },
      enableAll: 'Enable all', disableAll: 'Disable all',
      classic: 'Classic', christmas: 'Christmas', reindeer: 'Reindeer', heart: 'Woven Heart', candy: 'Candy Cane', ok: 'Done',
      gingerbread: 'Gingerbread Village', sleigh: "Santa's Sleigh", tree: 'Christmas Tree', spaceParty: 'Space Party', fairytale: 'Fairytale Party',
      snowTree: 'Snowy Tree', snowman: 'Jolly Snowman', snowmen: 'Snowman Trio', rustic: 'Rustic Wood', carol: 'Christmas Carol',
      ornaments: 'Tree Ornaments', presents: 'Presents', bokehLights: 'Bokeh Lights',
      shower: 'Shower', showerFinished: 'Shower finished', showerWaiting: 'Waiting for water',
      temperature: 'Temperature', duration: 'Time', flow: 'Flow', total: 'Total', showerHint: 'Tap or swipe up to dismiss',
      updating: 'Updating firmware', updateFailed: 'Update failed',
      daysToDecember: 'days until December', dayToDecember: 'day until December',
      daysToChristmas: 'days until Christmas', dayToChristmas: 'day until Christmas', merryChristmas: 'Merry Christmas',
      quadrants: ['Upper right', 'Lower right', 'Lower left', 'Upper left'],
      weekdays: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
      months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
      date: (s, d) => `${s.weekdays[d.getDay()]}, ${d.getDate()} ${s.months[d.getMonth()]}`,
    },
    da: {
      language: 'Dansk', hint: 'Tryk for at børste', paused: 'Pause', done: 'Færdig!', tooHard: 'For hårdt', settings: 'Indstillinger',
      countdown: 'Nedtælling', countUp: 'Tæl op', sound: 'Lyd', muted: 'Lydløs', face: 'Urskive', themes: 'Temaer',
      allThemes: 'Alle', groups: { everyday: 'Hverdag', christmas: 'Jul', birthday: 'Fødselsdag' },
      enableAll: 'Slå alle til', disableAll: 'Slå alle fra',
      classic: 'Klassisk', christmas: 'Jul', reindeer: 'Rensdyr', heart: 'Julehjerte', candy: 'Slikstok', ok: 'Færdig',
      gingerbread: 'Honningkageby', sleigh: 'Julemandens kane', tree: 'Juletræ', spaceParty: 'Rumfest', fairytale: 'Eventyrfest',
      ornaments: 'Julekugler', presents: 'Gaver', bokehLights: 'Slørede julelys',
      snowTree: 'Sneklædt juletræ', snowman: 'Glad snemand', snowmen: 'Tre snemænd', rustic: 'Rustik jul', carol: 'Julesang',
      shower: 'Brusebad', showerFinished: 'Bad afsluttet', showerWaiting: 'Venter på vand',
      temperature: 'Temperatur', duration: 'Tid', flow: 'Vandflow', total: 'I alt', showerHint: 'Tryk eller stryg op for at lukke',
      updating: 'Opdaterer software', updateFailed: 'Opdatering mislykkedes',
      dateLabel: 'Dato', day: 'Dag', month: 'Måned', year: 'År',
      daysToDecember: 'dage til december', dayToDecember: 'dag til december',
      daysToChristmas: 'dage til jul', dayToChristmas: 'dag til jul', merryChristmas: 'Glædelig jul',
      quadrants: ['Øverst højre', 'Nederst højre', 'Nederst venstre', 'Øverst venstre'],
      weekdays: ['søndag', 'mandag', 'tirsdag', 'onsdag', 'torsdag', 'fredag', 'lørdag'],
      months: ['januar', 'februar', 'marts', 'april', 'maj', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'december'],
      date: (s, d) => `${s.weekdays[d.getDay()]} d. ${d.getDate()} ${s.months[d.getMonth()]}`,
    },
  };
  const LANGS = Object.keys(STRINGS);
  const strings = lang => STRINGS[lang] || STRINGS.en;
  const faceName = (face, txt) => face === 'gingerbread' ? txt.gingerbread : face === 'sleigh' ? txt.sleigh :
    face === 'snowman' ? txt.snowman : face === 'snowmen' ? txt.snowmen : face === 'rustic' ? txt.rustic : face === 'carol' ? txt.carol :
    face === 'ornaments' ? txt.ornaments : face === 'presents' ? txt.presents : face === 'bokeh-lights' ? txt.bokehLights :
    face === 'tree' ? txt.tree : face === 'snow-tree' ? txt.snowTree : face === 'space-party' ? txt.spaceParty : face === 'fairytale' ? txt.fairytale :
    face === 'candy' ? txt.candy : face === 'heart' ? txt.heart :
    face === 'reindeer' ? txt.reindeer : face === 'nineties' ? '90s' :
    face === 'christmas' ? txt.christmas : face === 'flower-power' ? 'Flower Power' :
    face === 'synthwave' ? 'Synthwave' : txt.classic;
  // Mirrors ui_date_key() in src/ui/ui.h: YYYYMMDD.
  const dateKey = d => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  const FONT = "Montserrat, 'Segoe UI', Helvetica, Arial, sans-serif";
  const LINE_H = { 14: 16, 20: 22, 28: 30 };

  // Mirrors brush_xmas_countdown() / brush_xmas_text() in lib/brush_core/src/brush_i18n.c.
  function xmasCountdown(date) {
    const y = date.getFullYear(), m = date.getMonth(), d = date.getDate();
    if (m === 11 && d >= 24 && d <= 26) return { phase: 'merry', days: 0 };
    if (m === 11 && d < 24) return { phase: 'christmas', days: 24 - d };
    const target = Date.UTC(m === 11 ? y + 1 : y, 11, 1);
    return { phase: 'december', days: Math.round((target - Date.UTC(y, m, d)) / 86400000) };
  }
  function xmasText(txt, { phase, days }) {
    if (phase === 'merry') return txt.merryChristmas;
    if (phase === 'christmas') return days === 1 ? txt.dayToChristmas : txt.daysToChristmas;
    return days === 1 ? txt.dayToDecember : txt.daysToDecember;
  }

  const idiv = (a, b) => Math.trunc(a / b);

  // ---- Core logic (port of lib/brush_core/src/brush_core.c) --------------------------------
  class BrushCore {
    constructor(cfg) {
      this.cfg = Object.assign({ durationMs: 120000, markMs: 30000, autoClearMs: 6000, finishHoldMs: 6000 }, cfg || {});
      this.timers = [];
    }
    get count() { return this.timers.length; }
    // Mirrors brush_set_duration(): marks at quarters of the brushing time.
    setDuration(ms) { this.cfg.durationMs = ms; this.cfg.markMs = idiv(ms, QUADRANTS); }

    add(now) { return this.addAt(now, 0, 'manual'); }
    addAt(now, elapsedMs, source) {
      if (this.timers.length >= MAX_TIMERS) return -1;
      let color = 0;
      if (this.timers.length === 0) color = (this.firstColor || 0) % MAX_TIMERS; // random in the simulator
      else while (this.timers.some(t => t.color === color)) color++;
      const availablePalettes = TIMER_COLORS.map((_, i) => i).filter(palette =>
        !this.timers.some(t => t.palette === palette));
      const palette = availablePalettes[Math.floor(Math.random() * availablePalettes.length)];
      this.nextId = ((this.nextId || 0) % 65535) + 1;
      this.timers.push({
        state: elapsedMs >= this.cfg.durationMs ? 'done' : 'running', start: now - elapsedMs, pausedTotal: 0,
        pauseStart: 0, marks: this.marksReached(elapsedMs), color, palette, source: source || 'manual', held: false,
        pressureHigh: false, id: this.nextId, finishing: false, finishMs: 0,
      });
      return this.timers.length - 1;
    }
    marksTotal() { return idiv(this.cfg.durationMs - 1, this.cfg.markMs); }
    marksReached(e) { return Math.min(idiv(e, this.cfg.markMs), this.marksTotal()); }
    remove(i) {
      if (i < 0 || i >= this.timers.length) return false;
      this.timers.splice(i, 1);
      return true;
    }
    isPaused(i) { const t = this.timers[i]; return !!t && (t.state === 'paused' || t.held); }
    setPaused(i, paused, now) {
      const t = this.timers[i];
      if (!t || paused === this.isPaused(i)) return false;
      if (paused) {
        t.pauseStart = now;
        if (t.state === 'running') t.state = 'paused'; else t.held = true;
      } else {
        t.pausedTotal += now - t.pauseStart;
        if (t.state === 'paused') t.state = 'running';
        t.held = false;
      }
      return true;
    }
    setElapsed(i, e, now) {
      const t = this.timers[i];
      if (!t) return;
      t.start += this.elapsed(i, now) - e;
      t.marks = Math.min(t.marks, this.marksReached(e));
    }
    indexOfId(id) { return this.timers.findIndex(t => t.id === id); }
    togglePause(i, now) {
      const t = this.timers[i];
      if (!t) return 'done';
      if (t.state !== 'done' && !t.finishing) this.setPaused(i, t.state === 'running', now);
      return t.state;
    }
    // Cancelled early: freeze and keep the timer for finishHoldMs so its smiley can show.
    finish(i, now) {
      const t = this.timers[i];
      if (!t) return false;
      if (t.state === 'done' || this.cfg.finishHoldMs === 0) { this.remove(i); return false; }
      if (!t.finishing) {
        this.setPaused(i, true, now);
        t.pressureHigh = false;
        t.finishing = true;
        t.finishMs = now;
      }
      return true;
    }
    // 0: under 1/4 of the target, 1: under 1/2, 2: under 3/4, 3: under the target, 4: target reached.
    rating(i, now) {
      const seconds = idiv(this.elapsed(i, now), 1000), quarter = idiv(idiv(this.cfg.durationMs, 1000), QUADRANTS);
      if (seconds < quarter) return 0;
      if (seconds < 2 * quarter) return 1;
      if (seconds < 3 * quarter) return 2;
      return seconds < idiv(this.cfg.durationMs, 1000) ? 3 : 4;
    }
    elapsed(i, now) {
      const t = this.timers[i];
      if (!t) return 0;
      const end = this.isPaused(i) ? t.pauseStart : now;
      return end - t.start - t.pausedTotal;
    }
    tick(now) {
      const events = [];
      const { durationMs, autoClearMs } = this.cfg;
      const marksTotal = this.marksTotal();
      this.timers.forEach((t, i) => {
        if (t.state !== 'running') return;
        const e = this.elapsed(i, now);
        if (e >= durationMs) {
          t.state = 'done';
          t.marks = marksTotal;
          events.push({ type: 'done', index: i, color: t.color });
          return;
        }
        const reached = this.marksReached(e);
        if (reached > t.marks) {
          t.marks = reached;
          events.push({ type: 'mark', index: i, mark: reached, color: t.color });
        }
      });
      for (let i = this.timers.length - 1; i >= 0; i--) {
        const t = this.timers[i];
        if (t.finishing && now - t.finishMs >= this.cfg.finishHoldMs) {
          this.remove(i);
          events.push({ type: 'cleared', index: i, color: t.color });
        }
      }
      if (autoClearMs > 0) {
        for (let i = this.timers.length - 1; i >= 0; i--) {
          const t = this.timers[i];
          if (t.state === 'done' && t.source === 'manual' && this.elapsed(i, now) >= durationMs + autoClearMs) {
            const color = this.timers[i].color;
            this.remove(i);
            events.push({ type: 'cleared', index: i, color });
          }
        }
      }
      return events;
    }
    quadrantPermille(i, q, now) {
      const e = this.elapsed(i, now);
      const len = idiv(this.cfg.durationMs, QUADRANTS);
      const start = q * len;
      if (e <= start) return 0;
      if (e >= start + len) return 1000;
      return idiv((e - start) * 1000, len);
    }
    currentQuadrant(i, now) {
      return Math.min(idiv(this.elapsed(i, now), idiv(this.cfg.durationMs, QUADRANTS)), QUADRANTS - 1);
    }
    displaySeconds(i, now, countUp) {
      const e = this.elapsed(i, now);
      const d = this.cfg.durationMs;
      const over = e >= d;
      if (countUp) return { secs: idiv(e, 1000), over };
      if (over) return { secs: idiv(e - d, 1000), over };
      return { secs: idiv(d - e + 999, 1000), over };
    }
  }

  function formatMMSS(seconds) {
    let m = idiv(seconds, 60), s = seconds % 60;
    if (m > 99) { m = 99; s = 59; }
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  // ---- Oras/Amphiro passive BLE (mirrors brush_shower.c) ------------------------------------
  const SHOWER = { companyId: 0xFAEE, stopMs: 15000, holdMs: 180000 };

  function parseShower(mfg) {
    if (!mfg || mfg.length !== 21 || mfg[0] !== 0xEE || mfg[1] !== 0xFA ||
        mfg[18] !== 0 || mfg[19] !== 0 || mfg[20] !== 0) return null;
    const p = mfg.slice(2);
    return { session: p[1] * 256 + p[2], seconds: p[3] * 256 + p[4],
      pulses: p[8] * 65536 + p[9] * 256 + p[10], temperatureC: p[11] };
  }

  function showerAdvert({ session, seconds, litres, temperatureC }) {
    const p = Array(19).fill(0), pulses = Math.floor(litres * 2560);
    p[1] = (session >> 8) & 255; p[2] = session & 255;
    p[3] = (Math.floor(seconds) >> 8) & 255; p[4] = Math.floor(seconds) & 255;
    p[8] = (pulses >> 16) & 255; p[9] = (pulses >> 8) & 255; p[10] = pulses & 255;
    p[11] = temperatureC; p[14] = 0x32; p[15] = 0x41;
    return [0xEE, 0xFA, ...p];
  }

  class ShowerTracker {
    constructor() {
      this.seen = this.running = this.dismissed = this.pending = this.flowValid = false;
      this.addr = null; this.reading = null; this.totalPulses = this.flowLpm = 0;
      this.flowSeconds = this.flowPulses = this.lastProgressMs = this.startMs = 0;
    }
    visible(now) {
      return this.seen && !this.dismissed && this.totalPulses > 0 &&
        (this.running || now - this.lastProgressMs < SHOWER.stopMs + SHOWER.holdMs);
    }
    onAdv(addr, adv, now) {
      if (this.seen && this.addr !== addr) return;
      const newSession = !this.seen || adv.session !== this.reading.session;
      if (newSession) {
        if (this.seen && now - this.lastProgressMs < SHOWER.stopMs + SHOWER.holdMs &&
            ((adv.session - this.reading.session) & 65535) >= 32768) return;
        const previousTotal = this.visible(now) ? this.totalPulses : 0;
        const previousProgress = this.lastProgressMs, previousStart = this.startMs, previousTemperature = this.reading?.temperatureC;
        Object.assign(this, new ShowerTracker());
        this.seen = true; this.addr = addr; this.reading = { ...adv };
        this.totalPulses = previousTotal + adv.pulses;
        this.flowSeconds = adv.seconds; this.flowPulses = adv.pulses; this.lastProgressMs = now;
        // Resumed within the hold: the break counts. Otherwise the DHS seconds date the water-on time.
        this.startMs = previousTotal > 0 ? previousStart : now - (adv.pulses > 0 ? Math.min(adv.seconds, 3600) * 1000 : 0);
        if (previousTotal > 0 && adv.pulses === 0) {
          this.lastProgressMs = previousProgress;
          this.reading.temperatureC = previousTemperature;
        }
        this.running = adv.pulses > 0; this.pending = this.running;
        return;
      }
      if (adv.seconds < this.reading.seconds || adv.pulses < this.reading.pulses) return;
      if (adv.pulses > this.reading.pulses) {
        if (!this.running && !this.visible(now) && !this.dismissed) this.totalPulses = 0;
        if (this.totalPulses === 0) this.startMs = now;
        this.totalPulses += adv.pulses - this.reading.pulses;
        if (!this.running && !this.dismissed) this.pending = true;
        this.running = true; this.lastProgressMs = now;
      }
      if (adv.seconds > this.flowSeconds) {
        this.flowLpm = (adv.pulses - this.flowPulses) * 60 / (2560 * (adv.seconds - this.flowSeconds));
        this.flowValid = true; this.flowSeconds = adv.seconds; this.flowPulses = adv.pulses;
      }
      const previousTemperature = this.reading.temperatureC;
      this.reading = { ...adv };
      if (adv.pulses === 0 && this.totalPulses > 0) this.reading.temperatureC = previousTemperature;
    }
    tick(now) {
      if (this.running && now - this.lastProgressMs >= SHOWER.stopMs) {
        this.running = false; this.flowLpm = 0;
      }
      if (!this.visible(now)) this.pending = false;
    }
    // Mirrors brush_shower_duration_ms(): until now while running, until the water stopped after.
    durationMs(now) {
      return this.seen && this.totalPulses > 0 ? (this.running ? now : this.lastProgressMs) - this.startMs : 0;
    }
    dismiss() { this.dismissed = true; this.pending = false; }
  }

  // ---- Oral-B passive BLE (port of lib/brush_core/src/brush_oralb.c) -------------------------
  const ORALB = { companyId: 0x00DC, running: 3, advTimeoutMs: 4000, resumeWindowMs: 30000, resyncMs: 1500 };

  // mfg: manufacturer data bytes including the 2 company id bytes.
  function parseOralb(mfg) {
    if (!mfg || mfg.length < 2 || (mfg[0] | (mfg[1] << 8)) !== ORALB.companyId) return null;
    const d = mfg.slice(2);
    if (d.length !== 9 && d.length !== 11) return null;
    return {
      protocol: d[0], model: d[1], state: d[3], running: d[3] === ORALB.running,
      pressureHigh: !!(d[4] & 0x80) && !(d[4] & 0x0C), brushTimeS: d[5] * 60 + d[6], mode: d[7],
    };
  }

  // Synthetic iO advertisement, handy for the simulator.
  function oralbAdvert({ running, pressureHigh, seconds }) {
    const s = Math.max(0, Math.floor(seconds || 0));
    return [0xDC, 0x00, 0x07, 0x34, 0x0C, running ? 3 : 2, pressureHigh ? 0x80 : 0x00,
      Math.min(idiv(s, 60), 255), s % 60, 0x02, 0x01, 0x00, 0x04];
  }

  class OralbTracker {
    constructor() { this.links = []; }

    pauseLink(l, core, now) {
      l.stopped = true;
      l.stoppedMs = now;
      const i = core.indexOfId(l.timerId);
      if (i < 0 || core.timers[i].finishing) return 'none';
      core.timers[i].pressureHigh = false;
      return core.setPaused(i, true, now) ? 'paused' : 'none';
    }

    onAdv(core, addr, adv, now) {
      let l = this.links.find(k => k.addr === addr);
      if (!adv.running) {
        if (l && !l.stopped) { l.lastSeen = now; return this.pauseLink(l, core, now); }
        return 'none';
      }
      const brushMs = adv.brushTimeS * 1000;
      if (!l) {
        if (this.links.length >= MAX_TIMERS) return 'full';
        const i = core.addAt(now, brushMs, 'oralb');
        if (i < 0) return 'full';
        core.timers[i].pressureHigh = adv.pressureHigh;
        this.links.push({ addr, timerId: core.timers[i].id, dismissed: false, stopped: false, lastSeen: now, stoppedMs: 0 });
        return 'started';
      }
      l.lastSeen = now;
      const wasStopped = l.stopped;
      l.stopped = false;
      if (l.dismissed) return 'none';
      const i = core.indexOfId(l.timerId);
      if (i < 0 || core.timers[i].finishing) { l.dismissed = true; return 'none'; }
      core.timers[i].pressureHigh = adv.pressureHigh;
      const action = core.setPaused(i, false, now) || wasStopped ? 'resumed' : 'none';
      const e = core.elapsed(i, now);
      if (e + ORALB.resyncMs < brushMs || e > brushMs + 1000 + ORALB.resyncMs) core.setElapsed(i, brushMs + 500, now);
      return action;
    }

    tick(core, now) {
      let result = 'none';
      for (const l of this.links.slice()) {
        if (!l.stopped && now - l.lastSeen > ORALB.advTimeoutMs) {
          if (this.pauseLink(l, core, l.lastSeen) === 'paused' && result === 'none') result = 'paused';
        }
        if (l.stopped && now - l.stoppedMs > ORALB.resumeWindowMs) {
          const i = core.indexOfId(l.timerId);
          if (!l.dismissed && i >= 0 && !core.timers[i].finishing) { core.remove(i); result = 'ended'; }
          this.links.splice(this.links.indexOf(l), 1);
        }
      }
      return result;
    }
  }

  function layout(n) {
    n = Math.max(0, Math.min(MAX_TIMERS, n));
    const c = (cx, cy, r) => ({ cx, cy, r });
    const out = { slots: [], add: c(0, 0, 0), addIsGhost: false, clockCy: 0, clockH: 0 };
    if (n === 0) { out.clockCy = 212; out.clockH = 110; }
    else if (n === 1) {
      out.slots = [c(240, 248, 160)]; out.add = c(240, 440, 26); out.clockCy = 52; out.clockH = 30;
    } else if (n === 2) {
      out.slots = [c(128, 240, 102), c(352, 240, 102)]; out.add = c(240, 392, 30); out.clockCy = 92; out.clockH = 36;
    } else {
      const grid = [[152, 182], [328, 182], [152, 352], [328, 352]];
      out.slots = grid.slice(0, n).map(([x, y]) => c(x, y, 80));
      if (n < MAX_TIMERS) { out.add = c(grid[n][0], grid[n][1], 80); out.addIsGhost = true; }
      out.clockCy = 60; out.clockH = 28;
    }
    return out;
  }

  // ---- Scene / transitions (port of lib/brush_core/src/brush_scene.c) -------------------------
  const EASE = {
    linear: t => t,
    outCubic: t => 1 - (1 - t) ** 3,
    inCubic: t => t ** 3,
    inOutCubic: t => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2),
    outBack: t => { const c1 = 1.2, c3 = c1 + 1, u = t - 1; return 1 + c3 * u ** 3 + c1 * u ** 2; },
  };
  const T = { move: 450, appear: 520, appearDelayFromIdle: 200, disappear: 280, clock: 420,
              idleOut: 220, idleIn: 400, idleInDelay: 250, addIn: 300, addInDelay: 380 };
  const PULSE = { mark: [30, 380], done: [80, 650], pressure: [22, 300] }; // [permille, ms] (src/ui/ui.cpp)
  const geom = (cx, cy, r, opa) => ({ cx, cy, r, opa });
  const slotGeom = (c, opa) => geom(c.cx, c.cy, c.r, opa);

  class Tween {
    constructor(g, now) { this.snap(g, now); }
    snap(g, now) { this.from = g; this.to = g; this.start = now; this.delay = 0; this.dur = 0; this.ease = EASE.linear; }
    tweenTo(g, now, delay, dur, ease) {
      this.from = this.value(now); this.to = g; this.start = now; this.delay = delay; this.dur = dur; this.ease = ease;
    }
    value(now) {
      const dt = now - this.start - this.delay;
      if (this.dur === 0 || dt >= this.dur) return this.to;
      if (dt <= 0) return this.from;
      const k = this.ease(dt / this.dur), f = this.from, t = this.to;
      return geom(f.cx + (t.cx - f.cx) * k, f.cy + (t.cy - f.cy) * k, f.r + (t.r - f.r) * k, f.opa + (t.opa - f.opa) * k);
    }
    running(now) { return this.dur > 0 && now - this.start < this.delay + this.dur; }
  }

  function slotsFor(core) {
    const slots = [-1, -1, -1, -1];
    core.timers.forEach((t, i) => { slots[t.color % MAX_TIMERS] = i; });
    return slots;
  }

  class BrushScene {
    constructor(core, now) {
      const l = layout(core.count);
      this.count = core.count;
      this.cardSlot = slotsFor(core);
      this.clock = new Tween(geom(240, l.clockCy, l.clockH, 1), now);
      this.idle = new Tween(geom(0, 0, 0, core.count === 0 ? 1 : 0), now);
      this.cards = this.cardSlot.map(s => new Tween(s >= 0 ? slotGeom(l.slots[s], 1) : geom(240, 240, 0, 0), now));
      this.add = new Tween(slotGeom(l.add, l.add.r > 0 ? 1 : 0), now);
      this.pulses = [null, null, null, null];
      this.content = [null, null, null, null]; // last drawn card content, kept for fade-outs
    }

    sync(core, now) {
      const slotOf = slotsFor(core);
      const n = core.count;
      if (n === this.count && slotOf.every((s, c) => s === this.cardSlot[c])) return false;
      const oldL = layout(this.count), l = layout(n);
      const fromIdle = this.count === 0 && n > 0, toIdle = this.count > 0 && n === 0;
      for (let c = 0; c < MAX_TIMERS; c++) {
        const was = this.cardSlot[c], slot = slotOf[c], tw = this.cards[c];
        if (slot >= 0) {
          const target = slotGeom(l.slots[slot], 1);
          if (was < 0) {
            const start = !fromIdle && oldL.add.r > 0 ? slotGeom(oldL.add, 0) : geom(target.cx, target.cy, target.r * 0.6, 0);
            tw.snap(start, now);
            tw.tweenTo(target, now, fromIdle ? T.appearDelayFromIdle : 0, T.appear, EASE.outBack);
          } else {
            tw.tweenTo(target, now, 0, T.move, EASE.inOutCubic);
          }
        } else if (was >= 0) {
          const cur = tw.value(now);
          tw.tweenTo(geom(cur.cx, cur.cy, cur.r * 0.75, 0), now, 0, T.disappear, EASE.inCubic);
        }
        this.cardSlot[c] = slot;
      }
      this.clock.tweenTo(geom(240, l.clockCy, l.clockH, 1), now, toIdle ? 80 : 0, T.clock, EASE.inOutCubic);
      if (fromIdle) this.idle.tweenTo(geom(0, 0, 0, 0), now, 0, T.idleOut, EASE.outCubic);
      else if (toIdle) this.idle.tweenTo(geom(0, 0, 0, 1), now, T.idleInDelay, T.idleIn, EASE.outCubic);
      this.add.snap(slotGeom(l.add, 0), now);
      if (l.add.r > 0) this.add.tweenTo(slotGeom(l.add, 1), now, T.addInDelay, T.addIn, EASE.outCubic);
      this.count = n;
      return true;
    }

    pulse(color, [amp, dur], now) { this.pulses[color % MAX_TIMERS] = { start: now, amp, dur }; }

    card(color, now) {
      const g = Object.assign({}, this.cards[color].value(now));
      const p = this.pulses[color];
      if (p && now - p.start < p.dur) g.r *= 1 + p.amp / 1000 * Math.sin(Math.PI * (now - p.start) / p.dur);
      return g;
    }

    animating(now) {
      return [this.clock, this.idle, this.add, ...this.cards].some(t => t.running(now)) ||
        this.pulses.some(p => p && now - p.start < p.dur);
    }
  }

  // ---- SVG primitives ------------------------------------------------------------------------
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  function rrect(x1, y1, x2, y2, fill, opa) {
    const w = x2 - x1, h = y2 - y1, r = Math.min(w, h) / 2;
    return `<rect x="${x1}" y="${y1}" width="${w}" height="${h}" rx="${r}" fill="${fill}" fill-opacity="${opa.toFixed(3)}"/>`;
  }

  function text(x, cy, size, color, str, weight, opa, family) {
    const o = opa === undefined ? '' : ` fill-opacity="${opa.toFixed(3)}"`;
    return `<text x="${x}" y="${cy}" font-family="${family || FONT}" font-size="${size}" font-weight="${weight || 500}" fill="${color}"${o} text-anchor="middle" dominant-baseline="central">${esc(str)}</text>`;
  }

  // LVGL angles: 0 deg = 3 o'clock, clockwise. Arc drawn inside a box of radius r with width w.
  function arcPath(cx, cy, r, w, a0, a1, color, opa, cap = 'round') {
    if (a1 <= a0) return '';
    const rr = r - w / 2;
    const p = a => [cx + rr * Math.cos(a * Math.PI / 180), cy + rr * Math.sin(a * Math.PI / 180)];
    if (a1 - a0 >= 359.99) {
      return `<circle cx="${cx}" cy="${cy}" r="${rr}" fill="none" stroke="${color}" stroke-opacity="${opa.toFixed(3)}" stroke-width="${w}"/>`;
    }
    const [x0, y0] = p(a0), [x1, y1] = p(a1);
    const large = a1 - a0 > 180 ? 1 : 0;
    return `<path d="M${x0.toFixed(2)} ${y0.toFixed(2)} A${rr} ${rr} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}" fill="none" stroke="${color}" stroke-opacity="${opa.toFixed(3)}" stroke-width="${w}" stroke-linecap="${cap}"/>`;
  }

  // ---- Segment digits (port of src/ui/seg_digits.cpp) --------------------------------------
  const SEGMENTS = [0x3F, 0x06, 0x5B, 0x4F, 0x66, 0x6D, 0x7D, 0x07, 0x7F, 0x6F];

  function segGeometry(h) {
    const t = Math.max(idiv(h * 10, 100), 2);
    return { h, w: idiv(h * 52, 100), t, gap: Math.max(idiv(t, 4), 1), spacing: idiv(h * 16, 100) };
  }
  const charWidth = (g, ch) => (ch === ':' ? g.t : g.w);
  function segWidth(h, str) {
    const g = segGeometry(h);
    let w = 0;
    for (const ch of str) w += charWidth(g, ch);
    return w + (str.length > 1 ? g.spacing * (str.length - 1) : 0);
  }

  function segDigits(x, y, h, str, color, opa = 1) {
    const g = segGeometry(h);
    const { w, t, gap } = g;
    let out = '';
    for (const ch of str) {
      if (ch === ':') {
        for (const c of [y + idiv(h * 32, 100), y + idiv(h * 68, 100)]) {
          out += rrect(x, c - idiv(t, 2), x + t, c - idiv(t, 2) + t, color, opa);
        }
      } else {
        const on = ch >= '0' && ch <= '9' ? SEGMENTS[+ch] : ch === '-' ? 0x40 : 0;
        const hx1 = x + idiv(t, 2) + gap, hx2 = x + w - idiv(t, 2) - gap, mid = y + idiv(h, 2);
        const segs = [
          [hx1, y, hx2, y + t],
          [x + w - t, y + idiv(t, 2) + gap, x + w, mid - gap],
          [x + w - t, mid + gap, x + w, y + h - idiv(t, 2) - gap],
          [hx1, y + h - t, hx2, y + h],
          [x, mid + gap, x + t, y + h - idiv(t, 2) - gap],
          [x, y + idiv(t, 2) + gap, x + t, mid - gap],
          [hx1, mid - idiv(t, 2), hx2, mid - idiv(t, 2) + t],
        ];
        segs.forEach((s, i) => { out += rrect(s[0], s[1], s[2], s[3], color, (on & (1 << i) ? 1 : OFF_SEGMENT_OPA) * opa); });
      }
      x += charWidth(g, ch) + g.spacing;
    }
    return out;
  }

  function segCentered(cx, top, h, str, color, opa = 1) {
    return segDigits(cx - idiv(segWidth(h, str), 2), top, h, str, color, opa);
  }

  function plusGlyph(cx, cy, size, color, opa = 1) {
    const s = size / 2;
    return `<path d="M${cx - s} ${cy} H${cx + s} M${cx} ${cy - s} V${cy + s}" stroke="${color}" stroke-opacity="${opa.toFixed(3)}" stroke-width="3.2" stroke-linecap="round"/>`;
  }

  function chevron(cx, cy, up, color) {
    const d = up ? -1 : 1;
    return `<path d="M${cx - 9} ${cy - 4 * d} L${cx} ${cy + 5 * d} L${cx + 9} ${cy - 4 * d}" fill="none" stroke="${color}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>`;
  }

  const mix = (hex, other, ratio) => {
    const a = parseInt(hex.slice(1), 16), b = parseInt(other.slice(1), 16);
    const ch = sh => Math.round(((a >> sh) & 255) * ratio + ((b >> sh) & 255) * (1 - ratio));
    return '#' + [16, 8, 0].map(sh => ch(sh).toString(16).padStart(2, '0')).join('');
  };

  function screensaverAccent(elapsedMs) {
    const segmentMs = 64000 / TIMER_COLORS.length, phaseMs = elapsedMs % 64000;
    const i = Math.floor(phaseMs / segmentMs);
    const t = (phaseMs % segmentMs) / segmentMs;
    const eased = t * t * (3 - 2 * t);
    return mix(TIMER_COLORS[i], TIMER_COLORS[(i + 1) % TIMER_COLORS.length], 1 - eased);
  }

  // ---- Screens -----------------------------------------------------------------------------------
  const pad2 = n => String(n).padStart(2, '0');
  const clockText = d => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;

  // ---- Main screen (mirrors src/ui/ui.cpp, driven by BrushScene) ---------------------------
  const clamp01 = v => Math.max(0, Math.min(1, v));

  function cardContent(core, i, now, countUp, txt, ink) {
    const t = core.timers[i];
    const quads = [0, 1, 2, 3].map(q => core.quadrantPermille(i, q, now));
    const { secs } = core.displaySeconds(i, now, countUp);
    const oralb = t.source === 'oralb';
    const tooHard = oralb && t.pressureHigh && t.state === 'running';
    const status = t.state === 'paused' ? txt.paused : t.state === 'done' ? txt.done
      : tooHard ? txt.tooHard : ''; // quadrant names hidden for now (mirrors ui.cpp)
    const smiley = t.state === 'done' || t.finishing;
    // Light dials (palette.ink): timer colors darkened 30 % (card_color() in ui.cpp).
    const base = TIMER_COLORS[t.palette];
    const color = ink ? mix(base, '#000000', 0.7) : base;
    return { id: t.id, state: t.state, color, quads, text: formatMMSS(secs), status, oralb, tooHard, smiley, ink };
  }

  // ---- Finish smiley (mirrors draw_smiley() in src/ui/ui.cpp and preview/smileys.html) --------
  const SMILEY = { gold: '#FFD58D', contentOutMs: 350, morphDelayMs: 200, morphMs: 700, eyeMs: [1000, 1100],
    eyePopMs: 400, mouthMs: 1300, mouthDrawMs: 450, bounceMs: 1800, bounceDurMs: 500, loopMs: 1600, unit: 213,
    eyes: [[-37, -25], [37, -25]], sparkles: [[-110, -100, 2000], [112, -90, 2500], [105, 100, 3000], [-112, 90, 2300]] };

  function smileyCard(content, g, now) {
    const r = Math.round(g.r), cx = Math.round(g.cx), cy = Math.round(g.cy);
    const opa = clamp01(g.opa);
    const { color, oralb } = content;
    const t = Math.max(0, now - content.smileyStart);
    const gold = content.ink ? '#D99A1E' : SMILEY.gold;
    const phase = (start, dur) => clamp01((t - start) / dur);
    const wave = start => t < start ? 0 : 0.5 - 0.5 * Math.cos(2 * Math.PI * ((t - start) % SMILEY.loopMs) / SMILEY.loopMs);
    const arcW = Math.max(6, idiv(r * 85, 1000));
    const halfGap = 2 + idiv(idiv(arcW * 2865, 100) + idiv(r, 2), r);
    let s = '';

    // Digits, status and toothbrush icon fade out.
    const contentOpa = clamp01(1 - t / SMILEY.contentOutMs) * opa;
    if (contentOpa > 0.01) {
      if (oralb) s += brushIcon(cx, cy - idiv(r * 48, 100), idiv(r * 46, 100), color, content.ink || '#FFFFFF', contentOpa);
      const digitH = idiv(r * 46, 100), digitsCy = cy - idiv(r * 6, 100);
      s += segCentered(cx, digitsCy - idiv(digitH, 2), digitH, content.frozenText, color, contentOpa);
      s += text(cx, digitsCy + idiv(digitH, 2) + idiv(r * 18, 100), r >= 120 ? 20 : 14, color, content.frozenStatus, 500, contentOpa);
    }

    // The quadrant arcs close their gaps, fill up and contract into the head.
    const bounce = t >= SMILEY.bounceMs && t < SMILEY.bounceMs + SMILEY.bounceDurMs
      ? 1 + 0.06 * Math.sin(Math.PI * (t - SMILEY.bounceMs) / SMILEY.bounceDurMs) : 1;
    const k = r / SMILEY.unit * bounce;
    const m = EASE.inOutCubic(phase(SMILEY.morphDelayMs, SMILEY.morphMs));
    const headW = arcW * 10 / 16;
    const width = (arcW + (headW - arcW) * m) * bounce;
    const outer = (r + (125 * r / SMILEY.unit + headW / 2 - r) * m) * bounce;
    if (m >= 1) {
      s += arcPath(cx, cy, outer, width, 0, 360, color, opa);
    } else {
      const gap = halfGap * (1 - m);
      for (let q = 0; q < QUADRANTS; q++) {
        const a0 = 270 + q * 90 + gap, span = 90 - 2 * gap;
        s += arcPath(cx, cy, outer, width, a0, a0 + span, color, TRACK_OPA * (1 - m) * opa);
        const fill = span * (content.quadFill[q] / 1000 + (1 - content.quadFill[q] / 1000) * m);
        if (fill >= 1) s += arcPath(cx, cy, outer, width, a0, a0 + fill, color, opa);
      }
    }

    const px = (x, y) => [cx + x * k, cy + y * k];
    const fmt = ([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`;
    SMILEY.eyes.forEach(([x, y], i) => {
      const p = phase(SMILEY.eyeMs[i], SMILEY.eyePopMs);
      const pop = p <= 0 ? 0 : EASE.outBack(p);
      if (pop <= 0.01) return;
      if (content.rating >= 4) {
        const tw = wave(SMILEY.eyeMs[i] + 600), sc = pop * (1 + 0.18 * tw);
        let d = '';
        for (let j = 0; j < 10; j++) {
          const rr = (j % 2 ? 8 : 19.5) * sc, a = (j * 36 - 90 + 18 * tw) * Math.PI / 180;
          d += (j ? 'L' : 'M') + fmt(px(x + rr * Math.cos(a), y + rr * Math.sin(a)));
        }
        s += `<path d="${d}Z" fill="${gold}" fill-opacity="${opa.toFixed(3)}"/>`;
      } else {
        const [ex, ey] = px(x, y);
        s += `<circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="${(11 * pop * k).toFixed(2)}" fill="${color}" fill-opacity="${opa.toFixed(3)}"/>`;
      }
    });

    const draw = EASE.outCubic(phase(SMILEY.mouthMs, SMILEY.mouthDrawMs));
    const mouthW = 10 * k;
    const line = (x1, x2, y) => `<path d="M${fmt(px(x1, y))} L${fmt(px(x2, y))}" stroke="${color}" stroke-opacity="${opa.toFixed(3)}" stroke-width="${mouthW.toFixed(2)}" stroke-linecap="round"/>`;
    const arc = (x, y, rc, a0, a1) => {
      const [ax, ay] = px(x, y);
      return a1 - a0 >= 1 ? arcPath(ax, ay, rc * k + mouthW / 2, mouthW, a0, a1, color, opa) : '';
    };
    if (draw > 0) {
      if (content.rating === 0) {
        s += line(-45, -45 + 90 * draw, 52);
      } else if (content.rating === 1) {
        const straight = 53, curve = 36 * Math.PI / 2, len = draw * (straight + curve);
        s += line(-45, -45 + Math.min(len, straight), 52);
        if (len > straight) s += arc(8, 16, 36, 90 - 90 * (len - straight) / curve, 90);
      } else if (content.rating === 3) {
        // Open grin: top edge, then the curve back underneath.
        const straight = 72, curve = 36 * Math.PI, len = draw * (straight + curve);
        s += line(-36, -36 + Math.min(len, straight), 24);
        if (len > straight) s += arc(0, 24, 36, 0, 180 * (len - straight) / curve);
      } else {
        s += arc(0, -4.6, 62, 155 - 130 * draw, 155);
      }
    }

    if (content.rating >= 4) {
      for (const [x, y, delay] of SMILEY.sparkles) {
        const w = wave(delay);
        if (w <= 0.02) continue;
        const l = 9 * (0.3 + 0.7 * w), n = 2 * (0.3 + 0.7 * w);
        const pts = [[0, -l], [n, -n], [l, 0], [n, n], [0, l], [-n, n], [-l, 0], [-n, -n]];
        s += `<path d="M${pts.map(([dx, dy]) => fmt(px(x + dx, y + dy))).join(' L')}Z" fill="${gold}" fill-opacity="${(w * opa).toFixed(3)}"/>`;
      }
    }
    return s;
  }

  // Toothbrush icon (src/ui/brush_icon.cpp): shapes in a 100 x 40 box.
  const ICON_BODY = [[0, 24, 62, 38], [56, 28, 78, 34], [72, 24, 99, 36]];
  const ICON_BRISTLES = [[74, 6, 81, 26], [83, 4, 90, 26], [92, 6, 99, 26]];

  function brushIcon(cx, cy, w, body, bristles, opa) {
    const h = idiv(w * 40, 100);
    const x = cx - idiv(w, 2), y = cy - idiv(h, 2);
    const shape = (s, fill) => rrect(x + idiv(s[0] * w, 100), y + idiv(s[1] * w, 100), x + idiv(s[2] * w, 100), y + idiv(s[3] * w, 100), fill, opa);
    return ICON_BODY.map(s => shape(s, body)).join('') + ICON_BRISTLES.map(s => shape(s, bristles)).join('');
  }

  function renderCard(content, g, now) {
    if (content.smiley) return smileyCard(content, g, now);
    const r = Math.round(g.r), cx = Math.round(g.cx), cy = Math.round(g.cy);
    const opa = clamp01(g.opa);
    const { color, state, oralb, tooHard } = content;
    const paused = state === 'paused';
    const dimmed = paused ? mix(color, '#000000', 0.5) : color;
    const arcW = Math.max(6, idiv(r * 85, 1000));
    const halfGap = 2 + idiv(idiv(arcW * 2865, 100) + idiv(r, 2), r);
    let s = '';
    for (let q = 0; q < QUADRANTS; q++) {
      const a0 = 270 + q * 90 + halfGap, a1 = 270 + (q + 1) * 90 - halfGap;
      s += arcPath(cx, cy, r, arcW, a0, a1, color, TRACK_OPA * opa);
      const v = content.quads[q];
      if (v > 0) s += arcPath(cx, cy, r, arcW, a0, a0 + (a1 - a0) * v / 1000, color, (paused ? 0.5 : 1) * opa);
    }
    if (oralb) {
      if (state !== 'done') {
        const pr = r - arcW - Math.max(4, idiv(r * 5, 100));
        s += arcPath(cx, cy, pr, Math.max(3, idiv(r * 25, 1000)), 0, 360,
          tooHard ? COLOR_PRESSURE_HIGH : content.ink || COLOR_PRESSURE_OK, (tooHard ? 1 : PRESSURE_OK_OPA) * opa);
      }
      s += brushIcon(cx, cy - idiv(r * 48, 100), idiv(r * 46, 100), dimmed, tooHard ? COLOR_PRESSURE_HIGH : content.ink || '#FFFFFF', opa);
    }
    const digitH = idiv(r * 46, 100);
    const digitsCy = cy - idiv(r * 6, 100);
    s += segCentered(cx, digitsCy - idiv(digitH, 2), digitH, content.text, dimmed, opa);
    const fontSize = r >= 120 ? 20 : 14;
    const statusColor = tooHard ? COLOR_PRESSURE_HIGH : state === 'running' ? content.ink || COLOR_MUTED : color;
    s += text(cx, digitsCy + idiv(digitH, 2) + idiv(r * 18, 100), fontSize, statusColor, content.status, 500, opa);
    return s;
  }

  // Mirrors s_flags / draw_birthday_flag() in src/ui/ui.cpp: two flags on the idle clock and one
  // bigger flag (scale 1.4) on the screensaver.
  const BIRTHDAY_FLAGS = [
    { x: 96, y: 70, scale: 1, offsetMs: 0 },
    { x: 302, y: 70, scale: 1, offsetMs: 800 },
    { x: 182, y: 40, scale: 1.4, offsetMs: 0, saver: true },
  ];
  function birthdayFlag(now, opa, flag, i, mirror, shiftX = 0, shiftY = 0) {
    const waveMs = 2400, frameMs = 50;
    const phaseMs = (Math.floor((now % waveMs) / frameMs) * frameMs + flag.offsetMs) % waveMs;
    const phase = 2 * Math.PI * phaseMs / waveMs;
    const rect = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}z`;
    let red = '', white = '';
    let redStops = '', whiteStops = '';
    for (let x = 0; x < 74; x += 2) {
      const u = x / 74, fold = phase - 7 * u;
      const y = 10 + 8 * u * Math.sin(fold);
      const light = 0.5 + (0.25 + 0.22 * u) * Math.cos(fold);
      const offset = ((x + 1) / 74).toFixed(4);
      redStops += `<stop offset="${offset}" stop-color="${mix('#DE2942', '#A81027', light)}"/>`;
      whiteStops += `<stop offset="${offset}" stop-color="${mix('#FFF9F8', '#E5DCE1', light)}"/>`;
      if (x >= 24 && x < 32) {
        white += rect(4 + x, y, 2, 56);
      } else {
        red += rect(4 + x, y, 2, 24) + rect(4 + x, y + 32, 2, 24);
        white += rect(4 + x, y + 24, 2, 8);
      }
    }
    const left = flag.x + shiftX, top = flag.y + shiftY, k = flag.scale;
    const transform = mirror ? `translate(${left + 82 * k} ${top}) scale(${-k} ${k})` : `translate(${left} ${top}) scale(${k})`;
    const gradient = (color, stops) =>
      `<linearGradient id="flag-${i}-${color}" gradientUnits="userSpaceOnUse" x1="4" y1="0" x2="78" y2="0">${stops}</linearGradient>`;
    return `<g class="birthday-flag" transform="${transform}" opacity="${opa.toFixed(3)}">` +
      `<defs>${gradient('red', redStops)}${gradient('white', whiteStops)}</defs>` +
      `<rect x="2" y="4" width="2" height="76" fill="#88818A"/>` +
      `<rect x="1" y="2" width="4" height="4" fill="#EAC77B"/>` +
      `<path d="${red}" fill="url(#flag-${i}-red)"/><path d="${white}" fill="url(#flag-${i}-white)"/></g>`;
  }

  function paletteColor(colors, progress) {
    const phase = progress * colors.length, i = Math.floor(phase);
    return mix(colors[(i + 1) % colors.length], colors[i], phase - i);
  }

  function synthRing(startFrac, secFrac, opa) {
    let s = '<g class="synth-ring">';
    const first = Math.floor(startFrac * 360), sweep = Math.floor(secFrac * 360), step = 5;
    for (let start = first - first % step; start < sweep; start += step) {
      const end = Math.min(start + step, sweep);
      const color = paletteColor(SYNTH_RING_COLORS, (start + step / 2) / 360);
      s += arcPath(240, 240, 234, 4, 270 + Math.max(start, first), 270 + end, color, opa, 'butt');
    }
    return s + '</g>';
  }

  function settingsGear(color, opa) {
    const { cx, cy } = SETTINGS_GEAR;
    let teeth = '';
    for (let i = 0; i < 8; i++) {
      teeth += `<rect x="${cx - 2.5}" y="${cy - 10}" width="5" height="6" rx="1" transform="rotate(${i * 45} ${cx} ${cy})"/>`;
    }
    return `<g class="settings-gear" fill="${color}" opacity="${opa.toFixed(3)}">${teeth}` +
      `<circle cx="${cx}" cy="${cy}" r="5.5" fill="none" stroke="${color}" stroke-width="4"/></g>`;
  }

  function synthBackdrop(opa, now) {
    let s = `<g class="synth-backdrop" opacity="${opa.toFixed(3)}">`;
    const stars = [[137, 65, 2], [172, 115, 3], [307, 56, 2], [343, 92, 3],
      [118, 130, 2], [383, 145, 2], [94, 210, 2], [387, 244, 2]];
    for (const [x, y, d] of stars) s += rrect(x, y, x + d, y + d, '#5D467E', 1);
    for (let dy = -50; dy <= 50; dy += 2) {
      if ((dy >= 14 && dy < 18) || (dy >= 26 && dy < 32) || (dy >= 38 && dy < 46)) continue;
      const half = Math.floor(Math.sqrt(51 ** 2 - dy ** 2));
      s += `<rect x="${240 - half}" y="${97 + dy}" width="${2 * half + 1}" height="2" fill="${mix('#FFB660', '#F02D91', (50 - dy) / 100)}"/>`;
    }

    const horizon = 366, clipR = 228;
    const grid = paletteColor(SYNTH_GRID_COLORS, (now % 24000) / 24000);
    const horizonColor = mix('#EFD4FF', grid, 0.3);
    const line = (x, y, endX, endY, color, width) =>
      `<path d="M${x} ${y} L${endX} ${endY}" stroke="${color}" stroke-width="${width}"/>`;
    for (let ray = -8; ray <= 8; ++ray) {
      const x = ray * 11, y = horizon - 240, dx = ray * 43, dy = 148;
      const a = dx * dx + dy * dy, b = x * dx + y * dy, c = x * x + y * y - clipR * clipR;
      const end = (Math.sqrt(b * b - a * c) - b) / a;
      s += line(240 + x, horizon, 240 + x + Math.round(dx * end), horizon + Math.round(dy * end), grid, 1);
    }
    for (const y of [horizon, 371, 379, 391, 408, 431, 460]) {
      const half = Math.floor(Math.sqrt(clipR ** 2 - (y - 240) ** 2));
      s += line(240 - half, y, 240 + half, y, y === horizon ? horizonColor : grid, y === horizon ? 2 : 1);
    }
    return s + '</g>';
  }

  function flowerBackdrop(opa, ringOpa, second) {
    const { ink, paper, coral, pink, gold, green, ring } = FLOWER;
    let s = '<g class="flower-backdrop">';
    let alpha = opa.toFixed(3);
    const circle = (x, y, r, color) => {
      s += `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" opacity="${alpha}"/>`;
    };
    const daisy = (x, y, reach, petal, color, middle) => {
      const d = Math.round(reach * 0.71);
      for (const [dx, dy] of [[0, -reach], [d, -d], [reach, 0], [d, d],
        [0, reach], [-d, d], [-reach, 0], [-d, -d]]) {
        circle(x + dx, y + dy, petal, color);
      }
      circle(x, y, idiv(reach, 2) + 1, middle);
    };
    circle(240, 240, 238, ink);
    circle(240, 240, 211, gold);
    circle(240, 240, 207, paper);
    for (const [radius, color] of [[191.5, pink], [177.5, coral], [163.5, gold]]) {
      s += arcPath(240, 240, radius, 11, 50, 130, color, opa);
    }

    daisy(236, 99, 24, 18, coral, ink);
    circle(236, 99, 8, gold);
    daisy(278, 124, 11, 8, pink, gold);
    daisy(193, 124, 8, 6, gold, ink);
    daisy(115, 358, 14, 10, pink, gold);
    daisy(143, 379, 9, 6, coral, ink);
    daisy(364, 358, 14, 10, gold, ink);
    daisy(341, 379, 9, 6, green, gold);
    circle(185, 98, 3, green);
    circle(282, 89, 4, green);
    circle(297, 111, 2, coral);
    circle(91, 342, 3, coral);
    circle(389, 342, 3, pink);
    s += '</g>';

    if (ringOpa > 0.01) {
      s += '<g class="flower-ring">';
      alpha = ringOpa.toFixed(3);
      FLOWER_MARKS.forEach(([x, y], i) => {
        const current = i === second, past = i < second;
        const color = current || past ? ring[idiv(i, 15)] : '#916478';
        s += `<g class="flower-mark${current ? ' current' : past ? ' elapsed' : ''}">`;
        if (i % 5 === 0) {
          daisy(x, y, current ? 5 : 4, current ? 3 : 2, color, current ? paper : ink);
        } else {
          circle(x, y, current ? 4 : past ? 2 : 1, color);
          if (current) circle(x, y, 1, paper);
        }
        s += '</g>';
      });
      s += '</g>';
    }
    return s;
  }

  function christmasBackdrop(opa) {
    const { gold, snow } = CHRISTMAS;
    const alpha = opa.toFixed(3);
    let s = '<g class="christmas-backdrop">';
    const circle = (x, y, r, color) => {
      s += `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" opacity="${alpha}"/>`;
    };
    const line = (x, y, endX, endY, width, color) => {
      s += `<path d="M${x} ${y} L${endX} ${endY}" stroke="${color}" stroke-width="${width}" opacity="${alpha}"/>`;
    };
    circle(240, 240, 221, '#36554A');
    circle(240, 240, 219, '#112A25');
    for (const [x, y, r] of [[137, 64, 2], [166, 115, 2], [125, 141, 2], [87, 181, 2],
      [69, 251, 2], [129, 342, 2], [107, 360, 1], [156, 385, 2], [323, 63, 2],
      [312, 109, 2], [359, 135, 2], [388, 181, 2], [414, 242, 2], [360, 348, 2],
      [377, 360, 1], [323, 376, 2]]) {
      circle(x, y, r, '#789F90');
    }

    for (const x of [203, 277]) {
      line(x, 54, x, 101, 1, '#A08354');
      circle(x, 111, 12, '#AD3C46');
      circle(x - 3, 107, 3, '#E08C85');
      line(x - 6, 99, x + 6, 99, 3, gold);
    }
    line(240, 41, 240, 68, 1, '#A08354');
    line(226, 94, 254, 94, 2, gold);
    line(240, 68, 240, 120, 3, gold);
    line(227, 81, 253, 107, 2, gold);
    line(227, 107, 253, 81, 2, gold);
    circle(240, 94, 6, snow);

    for (const [x, top, span, step, color] of [[169, 385, 15, 7, '#648C7A'],
      [204, 377, 18, 9, '#9CC2AF'], [240, 369, 26, 13, '#C5E0C8'],
      [276, 377, 18, 9, '#9CC2AF'], [311, 385, 15, 7, '#648C7A']]) {
      line(x, top, x, top + 5 * step, 2, color);
      for (let i = 0; i < 3; i++) {
        const y = top + i * step;
        const w = idiv(span * (i + 2), 4);
        line(x, y, x - w, y + 2 * step, 3, color);
        line(x, y, x + w, y + 2 * step, 3, color);
      }
    }
    for (const [x, y] of [[233, 399], [245, 396], [249, 412], [228, 407]]) circle(x, y, 2, gold);
    s += arcPath(240, 240, 196, 2, 63, 117, '#648C7A', opa);
    s += arcPath(240, 240, 203, 2, 71, 109, '#36554A', opa);
    return s + '</g>';
  }

  // Danish woven Christmas heart in felt (mirrors draw_heart_face() in src/ui/ui.cpp).
  function heartFace(circle, line, poly, arc, snowflake) {
    const felt = '#163A2A', feltRim = '#0E2A1D', green = '#3E8A55', cream = '#F1E6CC';
    const stitchGreen = '#2B6640', red = '#D6343B', darkRed = '#9E2229', muted = '#7FA58B';
    circle(240, 240, 221, feltRim);
    circle(240, 240, 219, felt);
    for (let a = 0; a < 360; a += 6) arc(240, 240, 212, 2, a, a + 3, cream);

    poly([[234, 28], [246, 28], [246, 70], [234, 70]], green);
    circle(240, 34, 6, green);
    for (let y = 32; y < 62; y += 7) {
      line(237, y, 237, y + 4, 1, cream);
      line(243, y, 243, y + 4, 1, cream);
    }

    const hx = 240, hy = 106, d = 38, lobe = d * 0.70710678;
    circle(Math.round(hx - d / 2), Math.round(hy - d / 2), Math.round(lobe), green);
    circle(Math.round(hx + d / 2), Math.round(hy - d / 2), Math.round(lobe), cream);
    const at = (a, b) => [Math.round(hx - d + (a + b) * d), Math.round(hy + (b - a) * d)];
    const n = 4;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const a0 = i / n, a1 = (i + 1) / n, b0 = j / n, b1 = (j + 1) / n;
        const light = (i + j) % 2 !== 0;
        poly([at(a0, b0), at(a1, b0), at(a1, b1), at(a0, b1)], light ? cream : green);
        if (light) {
          const [cx, cy] = at((a0 + a1) / 2, (b0 + b1) / 2);
          line(cx - 3, cy, cx + 3, cy, 1, stitchGreen);
          line(cx, cy - 3, cx, cy + 3, 1, stitchGreen);
        }
      }
    }
    const lobeR = Math.round(lobe) + 5;
    for (let a = 135; a < 315; a += 15) {
      arc(Math.round(hx - d / 2), Math.round(hy - d / 2), lobeR, 2, a, a + 7, cream);
      arc(Math.round(hx + d / 2), Math.round(hy - d / 2), lobeR, 2, a + 90, a + 97, cream);
    }
    for (let k = 0; k < 6; k++) {
      const t0 = (k + 0.15) / 6, t1 = (k + 0.6) / 6, off = 3.5;
      line(Math.round(hx - d + t0 * d - off), Math.round(hy + t0 * d + off),
        Math.round(hx - d + t1 * d - off), Math.round(hy + t1 * d + off), 2, cream);
      line(Math.round(hx + d - t0 * d + off), Math.round(hy + t0 * d + off),
        Math.round(hx + d - t1 * d + off), Math.round(hy + t1 * d + off), 2, cream);
    }

    snowflake(Math.round(hx - d / 2 - 3), Math.round(hy - d / 2 - 3), 8, cream);
    line(259, 104, 266, 78, 1, stitchGreen);
    line(263, 92, 256, 86, 1, stitchGreen);
    for (const [x, y] of [[266, 76], [270, 84], [255, 84], [262, 98], [268, 94]]) circle(x, y, 2, red);

    poly([[237, 70], [226, 90], [233, 92], [240, 74]], red);
    poly([[243, 70], [254, 90], [247, 92], [240, 74]], red);
    circle(229, 64, 9, red);
    circle(251, 64, 9, red);
    circle(229, 64, 3, darkRed);
    circle(251, 64, 3, darkRed);
    circle(240, 68, 5, darkRed);
    circle(236, 74, 4, '#FAF6EE');
    circle(244, 74, 4, '#FAF6EE');

    const leaf = (bx, by, tx, ty) => {
      const vx = tx - bx, vy = ty - by, len = Math.hypot(vx, vy), nx = -vy / len * 7, ny = vx / len * 7;
      poly([[bx, by], [bx + vx / 3 + nx, by + vy / 3 + ny], [bx + vx * 2 / 3 + nx, by + vy * 2 / 3 + ny],
        [tx, ty], [bx + vx * 2 / 3 - nx, by + vy * 2 / 3 - ny], [bx + vx / 3 - nx, by + vy / 3 - ny]], green);
      line(bx, by, tx, ty, 1, stitchGreen);
    };
    leaf(240, 398, 203, 386);
    leaf(240, 398, 277, 386);
    leaf(240, 398, 240, 372);
    circle(234, 402, 5, red);
    circle(246, 402, 5, red);
    circle(240, 394, 5, red);
    circle(232, 400, 1, '#F6B0B0');
    circle(244, 400, 1, '#F6B0B0');

    snowflake(110, 128, 7, muted);
    snowflake(370, 128, 7, muted);
    snowflake(98, 342, 6, muted);
    snowflake(382, 342, 6, muted);
  }

  // Candy canes bent into a heart, peppermints and sprinkles (mirrors draw_candy_face()).
  function candyFace(circle, line, poly, arc) {
    const cream = '#FFF3E8', rim = '#C8102E', outline = '#E7B9C1';
    circle(240, 240, 221, rim);
    circle(240, 240, 217, cream);
    for (const [x, y, dx, dy, color] of [[126, 118, 7, -4, '#F48FB1'], [150, 92, 7, 3, '#7FD8BE'],
      [336, 94, -7, 3, '#FFD166'], [360, 120, 6, 5, '#7EC8E3'], [62, 205, 3, 7, '#FFD166'],
      [418, 292, -3, 7, '#F48FB1'], [112, 334, 7, 2, '#7EC8E3'], [368, 334, -7, 2, '#7FD8BE'],
      [80, 280, 6, -4, '#7FD8BE'], [404, 172, -6, -4, '#F48FB1'], [196, 52, 7, 2, '#FFD166'],
      [286, 52, -7, 2, '#7EC8E3']]) {
      line(x - idiv(dx, 2), y - idiv(dy, 2), x + idiv(dx, 2), y + idiv(dy, 2), 4, color);
    }

    const r = 18, w = 9, cy = 84, tipY = 148;
    for (const side of [-1, 1]) {
      const cx = 240 + side * r, outerX = 240 + side * 2 * r;
      arc(cx, cy, r + idiv(w, 2) + 2, w + 4, 180, 360, outline);
      line(outerX, cy, 240, tipY, w + 4, outline);
      let stripe = 0;
      for (let a = 180; a < 360; a += 30, stripe++) arc(cx, cy, r + idiv(w, 2), w, a, a + 30, stripe % 2 ? CANDY.white : CANDY.red);
      const pieces = 8;
      for (let k = 0; k < pieces; k++, stripe++) {
        line(outerX + idiv((240 - outerX) * k, pieces), cy + idiv((tipY - cy) * k, pieces),
          outerX + idiv((240 - outerX) * (k + 1), pieces), cy + idiv((tipY - cy) * (k + 1), pieces), w,
          stripe % 2 ? CANDY.white : CANDY.red);
      }
    }

    const peppermint = (x, y, pr) => {
      circle(x, y, pr + 2, CANDY.red);
      circle(x, y, pr, CANDY.white);
      for (let a = 0; a < 360; a += 45) arc(x, y, pr - 2, pr - 4, a, a + 22, CANDY.red);
      circle(x, y, Math.max(3, idiv(pr, 5)), CANDY.white);
    };
    peppermint(176, 392, 16);
    peppermint(304, 392, 16);
    peppermint(240, 404, 22);
    poly([[214, 404], [204, 396], [204, 412]], '#F7C5CF');
    poly([[266, 404], [276, 396], [276, 412]], '#F7C5CF');
  }

  function candyRing(startFrac, secFrac, opa) {
    let s = '<g class="candy-ring">';
    const first = Math.floor(startFrac * 360), sweep = Math.floor(secFrac * 360), step = 6;
    for (let start = first - first % step; start < sweep; start += step) {
      const end = Math.min(start + step, sweep);
      s += arcPath(240, 240, 234, 4, 270 + Math.max(start, first), 270 + end,
        (start / step) % 2 ? CANDY.white : CANDY.red, opa, 'butt');
    }
    return s + '</g>';
  }

  // Mirrors draw_festive_face() in src/ui/ui.cpp.
  function festiveFace(face, now, second, circle, softCircle, line, poly, rect, arc) {
    const p = FACE_PALETTE[face], time = Math.floor(now / 100) * 100;
    circle(240, 240, 224, p.rim);
    circle(240, 240, 221, p.bg);
    const sparkle = (x,y,r,color) => {
      poly([[x,y-r],[x+idiv(r,3),y],[x,y+r],[x-idiv(r,3),y]],color);
      poly([[x-r,y],[x,y-idiv(r,3)],[x+r,y],[x,y+idiv(r,3)]],color);
    };
    const flag = (x,y) => {
      line(x,y-2,x,y+35,2,'#FFD18A');
      rect(x+2,y,30,22,1,'#D82C44');
      rect(x+11,y,4,22,0,'#FFF9EF');
      rect(x+2,y+9,30,4,0,'#FFF9EF');
    };
    const balloon = (x,y,color) => {
      line(x,y+18,x-4,y+53,1,p.date);
      circle(x,y,15,color);
      circle(x,y-8,11,color);
      poly([[x,y+15],[x-4,y+21],[x+4,y+21]],color);
      line(x-6,y-11,x-8,y-4,2,'#FFF9EF');
    };
    const cake = fairy => {
      const icing = fairy ? '#FFF8E9' : '#CBF4FF', cakeColor = fairy ? '#E689B7' : '#318FBA';
      rect(194,397,92,33,7,cakeColor);
      rect(194,389,92,14,6,icing);
      for (const x of [200,218,240,262,280]) circle(x,402,5,icing);
      line(183,433,297,433,4,p.date);
      for (const x of [220,240,260]) {
        rect(x-2,373,4,17,1,fairy ? '#BD7FD4' : '#74DBCC');
        sparkle(x,368,5,'#FFD276');
      }
      flag(134,387);
      flag(314,387);
    };
    const house = (x,y,w,h,color,ginger) => {
      rect(x,y,w,h,3,color);
      poly([[x-5,y],[x+idiv(w,2),y-idiv(h,2)],[x+w+5,y]],color);
      line(x-5,y,x+idiv(w,2),y-idiv(h,2),5,'#FFF1D6');
      line(x+idiv(w,2),y-idiv(h,2),x+w+5,y,5,'#FFF1D6');
      rect(x+idiv(w,2)-6,y+h-18,12,18,3,ginger ? '#64372F' : '#F9C878');
      for (const wx of [x+7,x+w-17]) {
        rect(wx,y+7,10,12,2,'#FFD276');
        line(wx+5,y+7,wx+5,y+19,1,'#FFF1D6');
        line(wx,y+13,wx+10,y+13,1,'#FFF1D6');
      }
      if (ginger) {
        for (let dx=3;dx<w;dx+=9) circle(x+dx,y+h-2,2,'#FFF1D6');
        circle(x+idiv(w,2),y-4,5,'#D84B52');
        circle(x+idiv(w,2),y-4,2,'#FFF1D6');
      }
    };
    // Five-pointed star from convex pieces: a pentagon core plus one triangle per point.
    const star5 = (x,y,r,color) => {
      const outer=[], inner=[];
      for (let k=0;k<5;k++) {
        const a=1.2566371*k-1.5707963, b=a+0.6283185;
        outer.push([Math.round(x+r*Math.cos(a)),Math.round(y+r*Math.sin(a))]);
        inner.push([Math.round(x+r*0.45*Math.cos(b)),Math.round(y+r*0.45*Math.sin(b))]);
      }
      poly(inner,color);
      for (let k=0;k<5;k++) poly([inner[(k+4)%5],outer[k],inner[k]],color);
    };
    // Horizontal line clipped to the dial, `inset` px inside its edge.
    const chord = (y,width,inset,color) => {
      const r=221-inset, dy=Math.min(Math.abs(y-240)+idiv(width,2),r);
      const half=Math.floor(Math.sqrt(r*r-dy*dy));
      line(240-half,y,240+half,y,width,color);
    };
    // Roman hour numeral drawn from strokes, its top facing the rim like a clock dial.
    const ROMAN=['XII','I','II','III','IIII','V','VI','VII','VIII','IX','X','XI'];
    const roman = (hour,radius,h,width,color) => {
      const text=ROMAN[hour%12], angle=6.2831853*hour/12, c=Math.cos(angle), s=Math.sin(angle);
      const cx=240+radius*s, cy=240-radius*c;
      const narrow=h*0.22, wide=h*0.62, gap=h*0.1, half=h/2;
      let total=-gap;
      for (const ch of text) total+=(ch==='I' ? narrow : wide)+gap;
      const stroke=(x1,y1,x2,y2,w) => line(Math.round(cx+x1*c-y1*s),Math.round(cy+x1*s+y1*c),
        Math.round(cx+x2*c-y2*s),Math.round(cy+x2*s+y2*c),w,color);
      let x=-total/2;
      for (const ch of text) {
        const w=ch==='I' ? narrow : wide;
        if (ch==='I') stroke(x+w/2,-half,x+w/2,half,width);
        else if (ch==='V') { stroke(x,-half,x+w/2,half,width); stroke(x+w/2,half,x+w,-half,width); }
        else { stroke(x,-half,x+w,half,width); stroke(x+w,-half,x,half,width); }
        x+=w+gap;
      }
      stroke(-total/2-2,-half,total/2+2,-half,Math.max(1,width-1));
      stroke(-total/2-2,half,total/2+2,half,Math.max(1,width-1));
    };
    // Pine sprig: a stem with needles angled forward on both sides.
    const sprig = (x1,y1,x2,y2,dark,light) => {
      const dx=x2-x1, dy=y2-y1, len=Math.sqrt(dx*dx+dy*dy), ux=dx/len, uy=dy/len;
      line(x1,y1,x2,y2,3,dark);
      for (let i=0;i*6<Math.trunc(len)-4;i++) {
        const t=i*6, x=x1+ux*t, y=y1+uy*t, n=13-5*t/len;
        for (let side=-1;side<=1;side+=2) {
          line(Math.round(x),Math.round(y),Math.round(x+n*(ux*0.6-side*uy*0.8)),
            Math.round(y+n*(uy*0.6+side*ux*0.8)),2,(i+side)%2 ? light : dark);
        }
      }
    };
    const berry = (x,y,r) => {
      circle(x,y,r,'#C8102E');
      circle(x-idiv(r,3),y-idiv(r,3),Math.max(1,idiv(r,3)),'#F39AA5');
    };
    if (face === 'snowman') {
      // Bright glow, lightest towards the centre and lower left.
      circle(232,234,200,'#A3D36E');
      circle(222,230,168,'#BCE08A');
      circle(214,226,132,'#D2EBA5');
      circle(206,224,92,'#E6F5C8');
      for (let i=0;i<12;i++) {
        if (i===3 || i===7 || i===8) continue; // settings gear, snowman
        const a=6.2831853*i/12;
        circle(240+Math.round(204*Math.sin(a)),240-Math.round(204*Math.cos(a)),i%3 ? 3 : 5,'#2E6B34');
      }
      sprig(40,150,92,98,'#2E6B34','#4C9A4A');
      sprig(28,200,98,140,'#2E6B34','#4C9A4A');
      sprig(32,246,94,214,'#2E6B34','#4C9A4A');
      berry(70,196,6);
      berry(80,205,5);
      berry(66,209,5);
      const swing=Math.sin(6.2831853*(time%4000)/4000);
      // Gold ribbon curling down to a bauble with a shine and an optional red bow.
      const bauble=(x,top,y,r,color,shine,reach,bow) => {
        const dx=Math.round(swing*reach), cap=y-r-6, curls=Math.max(1,idiv(cap-top,10));
        for (let j=0;j<curls;j++) {
          const cx=x+Math.trunc(dx*j/curls), cy=top+5+idiv(j*(cap-top),curls);
          if (j%2) arc(cx,cy,6,2,90,270,'#D8B45A');
          else { arc(cx,cy,6,2,270,360,'#D8B45A'); arc(cx,cy,6,2,0,90,'#D8B45A'); }
        }
        rect(x+dx-6,cap,12,8,2,'#D8B45A');
        circle(x+dx,y,r,color);
        circle(x+dx-idiv(r,3),y-idiv(r,3),idiv(r,4),shine);
        circle(x+dx-idiv(r,2),y-idiv(r,8),Math.max(1,idiv(r,10)),shine);
        if (bow) {
          poly([[x+dx-15,cap-6],[x+dx,cap+1],[x+dx-15,cap+8]],'#C8323F');
          poly([[x+dx+15,cap-6],[x+dx,cap+1],[x+dx+15,cap+8]],'#C8323F');
          circle(x+dx,cap+1,4,'#A8202C');
        }
      };
      bauble(250,24,60,13,'#C8323F','#F6A9B0',3,false);
      bauble(296,30,86,28,'#4DA34A','#C8F0B0',4,true);
      bauble(362,60,128,30,'#D8C7A2','#FFF6E2',-5,true);
      const sx=[150,190,122,214,176], sy=[80,58,118,92,128];
      for (let i=0;i<5;i++) sparkle(sx[i],sy[i],4+(Math.floor(time/400)+i*3)%4,'#FFFFFF');
      // A cheerful snowman waving both arms in the snow.
      const wave=Math.round(4*Math.sin(6.2831853*(time%1200)/1200));
      line(75,388,52,348+wave,4,'#7A5532');
      line(125,386,155,356-wave,4,'#7A5532');
      circle(50,344+wave,9,'#E8B83A');
      circle(58,337+wave,4,'#E8B83A');
      circle(158,352-wave,9,'#E8B83A');
      circle(150,345-wave,4,'#E8B83A');
      circle(99,404,40,'#D5E8EF');
      circle(99,404,38,'#FFFFFF');
      for (const y of [394,412]) circle(99,y,4,'#2E8B3E');
      circle(88,482,62,'#F4FAF2');
      circle(95,340,31,'#D5E8EF');
      circle(95,340,29,'#FFFFFF');
      const hat=[], mouth=[];
      for (let k=0;k<8;k++) {
        const a=Math.PI*(1+k/7), b=Math.PI*k/7;
        hat.push([Math.round(95+30*Math.cos(a)),Math.round(330+30*Math.sin(a))]);
        mouth.push([Math.round(95+8*Math.cos(b)),Math.round(356+8*Math.sin(b))]);
      }
      poly(hat,'#2E8B3E');
      circle(85,312,6,'#4CAF50');
      rect(65,324,60,10,5,'#FFFFFF');
      circle(95,297,9,'#FFFFFF');
      for (let side=-1;side<=1;side+=2) {
        circle(95+side*10,343,4,'#1E2620');
        circle(95+side*10-1,341,1,'#FFFFFF');
        circle(95+side*18,352,5,'#F4A6A6');
      }
      poly([[95,348],[111,352],[95,355]],'#F08A24');
      poly(mouth,'#5C2324');
      circle(95,361,3,'#E77B7B');
      poly([[95,372],[79,363],[79,381]],'#E8B83A');
      poly([[95,372],[111,363],[111,381]],'#E8B83A');
      circle(95,372,5,'#C9962A');
      for (let i=0;i<16;i++) {
        const x=80+(i*83)%320+(Math.floor(time/500)+i*7)%13-6;
        const y=i%2 ? 40+(Math.floor(time/140)+i*23)%100 : 380+(Math.floor(time/180)+i*13)%56;
        circle(x,y,i%3 ? 2 : 3,'#FFFFFF');
      }
      return;
    }
    if (face === 'snowmen') {
      for (let x=40;x<=440;x+=30) {
        const edge=Math.abs(x-240)+6; // stripe edge furthest from the centre
        const h=Math.floor(Math.sqrt(219*219-edge*edge))-2;
        line(x,240-h,x,240+h,12,'#CDD1A6');
      }
      [[120,110],[180,70],[300,64],[360,104],[80,180],[400,168]].forEach(([x,y],i) => star5(x,y,7,i%2 ? '#D9A441' : '#C9785F'));
      const snowman=(x,bodyY,bodyR,headR,scarf,stripe) => {
        const headY=bodyY-bodyR-headR+8;
        // Twig arms raised in cheer.
        for (let side=-1;side<=1;side+=2) {
          const sx=x+side*(bodyR-4), ex=x+side*(bodyR+18);
          line(sx,bodyY-10,ex,bodyY-34,3,'#6B4E33');
          line(ex-side*6,bodyY-27,ex-side*2,bodyY-40,2,'#6B4E33');
          line(ex-side*6,bodyY-27,ex+side*6,bodyY-32,2,'#6B4E33');
        }
        circle(x,bodyY,bodyR+2,'#CBBF9F');
        circle(x,bodyY,bodyR,'#F4ECD6');
        circle(x,headY,headR+2,'#CBBF9F');
        circle(x,headY,headR,'#F7F0DD');
        for (let side=-1;side<=1;side+=2) {
          circle(x+idiv(side*headR,3),headY-3,3+idiv(headR,24),'#3A2A1E');
          circle(x+idiv(side*headR,3)-1,headY-4,1,'#FFFFFF');
          circle(x+side*(idiv(headR,2)+2),headY+6,4,'#F09A9A');
        }
        arc(x,headY+3,idiv(headR,2),3,25,155,'#5A3A2A');
        poly([[x,headY+1],[x+13,headY+4],[x,headY+6]],'#D9822B');
        rect(x-headR-2,headY+headR-4,headR*2+4,9,4,scarf);
        rect(x+idiv(headR,3),headY+headR,9,22,3,scarf);
        for (let dx=-headR+4;dx<headR;dx+=8) line(x+dx,headY+headR-4,x+dx,headY+headR+4,2,stripe);
        for (let dy=6;dy<22;dy+=7) line(x+idiv(headR,3),headY+headR+dy,x+idiv(headR,3)+9,headY+headR+dy,2,stripe);
        for (const dy of [10,22]) circle(x,headY+headR+dy,3,'#5A4632');
      };
      // Each snowman bobs happily, slightly out of step with its neighbours.
      const bob=[0,1,2].map(i => Math.round(2*Math.sin(6.2831853*(time%1500)/1500+2.1*i)));
      snowman(154,448+bob[0],32,21,'#A8473A','#EBDDC3');
      snowman(326,448+bob[2],32,21,'#A8473A','#EBDDC3');
      // Middle snowman (head radius 25) with a floppy knitted hat and holly.
      const hy=386+bob[1];
      snowman(240,440+bob[1],37,25,'#7C8A55','#B9C190');
      poly([[214,hy-9],[221,hy-31],[259,hy-31],[266,hy-9]],'#7C8A55');
      poly([[250,hy-31],[288,hy-21],[278,hy-11]],'#7C8A55');
      circle(289,hy-16,6,'#EBDDC3');
      for (let x=-22;x<=22;x+=11) line(240+x,hy-11,242+x,hy-28,1,'#95A26B');
      poly([[220,hy-20],[230,hy-26],[240,hy-20],[230,hy-14]],'#3F7A3A');
      poly([[235,hy-22],[245,hy-30],[254,hy-24],[244,hy-16]],'#3F7A3A');
      circle(237,hy-19,4,'#B8322A');
      circle(244,hy-15,4,'#B8322A');
      circle(240,880,446,'#EFE6CC');
      for (const [x,y] of [[168,452],[312,452],[240,470]]) star5(x,y,6,'#DCCDA9');
      for (let i=0;i<12;i++) {
        const x=96+(i*89)%290+(Math.floor(time/600)+i*5)%9-4;
        const y=40+(Math.floor(time/160)+i*31)%104;
        circle(x,y,i%3 ? 2 : 3,'#F7F0DD');
      }
      return;
    }
    if (face === 'rustic') {
      for (let y=60;y<=420;y+=60) chord(y,58,2,idiv(y,60)%2 ? '#94623A' : '#87562F');
      for (let y=90;y<=450;y+=60) chord(y,3,2,'#5A3720');
      for (let i=0;i<14;i++) {
        const y=60+(i%7)*60+(i*13)%30-15;
        const r=205, dy=Math.abs(y-240), half=dy<r ? Math.floor(Math.sqrt(r*r-dy*dy)) : 0;
        const len=50+(i*31)%40;
        const x=Math.max(240-half,Math.min(240+half-len,40+(i*97)%360));
        line(x,y,x+len,y+(i%3)-1,2,'#A3713F');
      }
      for (const [x,y] of [[150,296],[338,186]]) {
        circle(x,y,6,'#6E4528');
        circle(x,y,3,'#5A3720');
      }
      for (let h=0;h<12;h++) if (h!==3) roman(h,194,22,3,'#2A180C');
      sprig(66,176,140,86,'#2F5A2E','#3F8A45');
      sprig(140,86,250,46,'#2F5A2E','#3F8A45');
      sprig(338,52,252,46,'#2F5A2E','#3F8A45');
      sprig(84,330,152,414,'#2F5A2E','#3F8A45');
      sprig(404,300,372,384,'#2F5A2E','#3F8A45');
      star5(300,80,30,'#FFF4E6');
      star5(300,80,25,'#D3263A');
      star5(118,136,24,'#FFF4E6');
      star5(118,136,20,'#D3263A');
      star5(378,142,25,'#FFF4E6');
      star5(378,142,22,'#C98A4B');
      for (const [x,y] of [[378,130],[369,146],[387,146]]) circle(x,y,2,'#FFF4E6');
      star5(338,402,22,'#FFF4E6');
      star5(338,402,18,'#D3263A');
      for (const [x,y,r] of [[196,62,6],[210,70,7],[186,74,5],[70,206,6],[82,216,5],[64,220,5],[130,398,7],
        [144,410,6],[124,414,5],[248,428,6],[262,434,5],[388,368,6],[396,380,5],[262,58,5]]) berry(x,y,r);
      const glints=[[326,60],[100,116],[224,46],[360,420],[160,380],[290,432]];
      for (let i=0;i<6;i++) {
        const phase=(Math.floor(time/300)+i*5)%9;
        if (phase<4) sparkle(glints[i][0],glints[i][1],3+phase,'#FFF4E6');
      }
      return;
    }
    if (face === 'carol') {
      for (let i=0;i<60;i++) {
        const a=6.2831853*i/60, s=Math.sin(a), c=Math.cos(a), r=i%5 ? 213 : 206;
        line(240+Math.round(r*s),240-Math.round(r*c),240+Math.round(219*s),240-Math.round(219*c),i%5 ? 1 : 3,'#3A332E');
      }
      for (let k=0;k<5;k++) {
        chord(84+k*9,1,34,'#B8B0A4');
        chord(382+k*9,1,34,'#B8B0A4');
      }
      for (let h=0;h<12;h++) if (h!==3) roman(h,186,18,2,'#1E1B18');
      const note=(x,y,color) => {
        circle(x,y,5,color);
        line(x+4,y,x+4,y-24,2,color);
      };
      note(196,111,'#221E1B');
      note(282,102,'#221E1B');
      note(306,116,'#221E1B');
      note(268,404,'#221E1B');
      note(226,395,'#221E1B');
      // Red beamed quavers, top left and bottom.
      const quavers=(x,y,x2,y2) => {
        circle(x,y,7,'#C8102E');
        circle(x2,y2,7,'#C8102E');
        line(x+6,y,x+6,y-36,3,'#C8102E');
        line(x2+6,y2,x2+6,y2-36,3,'#C8102E');
        line(x+6,y-36,x2+6,y2-36,7,'#C8102E');
      };
      quavers(116,144,150,134);
      quavers(178,418,204,409);
      sprig(420,150,330,56,'#2F5A2E','#3F8A45');
      sprig(404,96,312,112,'#2F5A2E','#3F8A45');
      sprig(372,42,360,136,'#2F5A2E','#3F8A45');
      circle(340,94,10,'#8A5A2E');
      for (let dy=-6;dy<=6;dy+=4) line(332,94+dy,348,94+dy,1,'#5E3A1C');
      circle(364,122,12,'#C8102E');
      circle(360,118,3,'#F6A9B0');
      circle(398,156,9,'#C8102E');
      berry(318,78,5);
      berry(326,70,4);
      // Treble clef in glittering red: stem, top loop, diagonal, spiral body and tail.
      line(346,344,340,430,5,'#C8102E');
      arc(357,346,14,5,180,360,'#C8102E');
      line(369,348,322,400,5,'#C8102E');
      arc(346,402,26,5,0,180,'#C8102E');
      arc(346,402,26,5,290,360,'#C8102E');
      arc(348,402,14,5,150,290,'#C8102E');
      arc(333,430,8,5,0,180,'#C8102E');
      circle(327,429,5,'#C8102E');
      const glints=[[356,370],[330,410],[364,410],[96,120],[150,386],[300,400]];
      for (let i=0;i<6;i++) {
        const phase=(Math.floor(time/280)+i*4)%8;
        if (phase<4) sparkle(glints[i][0],glints[i][1],3+phase,i<3 ? '#FFFFFF' : '#E4B54A');
      }
      return;
    }
    if (face === 'ornaments') {
      const gold='#E7B95C', thread='#C9A060', cream='#FFF4DC';
      sprig(60,118,170,56,'#183D29','#39734A');
      sprig(420,118,310,56,'#183D29','#39734A');
      sprig(84,350,176,420,'#183D29','#39734A');
      sprig(396,350,304,420,'#183D29','#39734A');
      [[84,104],[112,88],[140,72],[340,72],[368,88],[396,104],[104,372],[376,372],[150,410],[330,410]].forEach(([x,y],i) => {
        const lit=(Math.floor(time/500)+i*3)%5!==0;
        if (lit) softCircle(x,y,7,'#FFD27A',0.35);
        circle(x,y,3,lit ? '#FFF1C4' : '#8A7A52');
      });
      const hang=(x,top,bottom) => line(x,top,x,bottom,1,thread);
      const bauble=(x,y,r,color,shine) => {
        hang(x,y-r-26,y-r-3);
        rect(x-5,y-r-5,10,7,2,gold);
        circle(x,y,r,color);
        arc(x,y,r-4,2,208,326,shine);
        circle(x-idiv(r,3),y-idiv(r,3),Math.max(2,idiv(r,6)),shine);
      };
      const bell=(x,y,color,shade) => {
        hang(x,y-28,y-2);
        circle(x,y+10,10,color);
        poly([[x-10,y+10],[x+10,y+10],[x+16,y+30],[x-16,y+30]],color);
        rect(x-18,y+28,36,5,2,shade);
        circle(x,y+35,4,shade);
        line(x-5,y+8,x-8,y+24,2,cream);
        poly([[x,y],[x-9,y-6],[x-8,y+4]],'#C8102E');
        poly([[x,y],[x+9,y-6],[x+8,y+4]],'#C8102E');
      };
      const heart=(x,y,color,edge) => {
        hang(x,y-34,y-9);
        circle(x-8,y,11,edge);
        circle(x+8,y,11,edge);
        poly([[x-19,y+3],[x+19,y+3],[x,y+25]],edge);
        circle(x-8,y,9,color);
        circle(x+8,y,9,color);
        poly([[x-16,y+3],[x+16,y+3],[x,y+21]],color);
        circle(x-10,y-3,2,cream);
      };
      const cane=(x,y) => {
        hang(x-10,y-40,y-13);
        for (let k=0;k<6;k++) arc(x-10,y,13,6,180+k*30,210+k*30,k%2 ? CANDY.white : CANDY.red);
        for (let k=0;k<5;k++) line(x,y+k*10,x,y+k*10+10,6,k%2 ? CANDY.white : CANDY.red);
      };
      bauble(124,146,26,'#A91F38','#F48A91');
      bell(186,92,gold,'#B8862E');
      hang(240,34,52);
      star5(240,76,24,'#B3122E');
      star5(240,76,14,'#E84A5F');
      circle(240,76,3,gold);
      heart(296,100,'#D6344B','#F2C25B');
      cane(356,118);
      bauble(402,172,14,'#286F4E','#8ED0A5');
      bauble(140,394,22,'#286F4E','#8ED0A5');
      bell(340,372,'#D9DCE3','#9DA3AE');
      const flick=Math.floor(time/120)%4;
      softCircle(240,378,18,'#FFD27A',0.22+0.04*flick);
      rect(228,392,24,46,3,'#F4E6C8');
      rect(228,404,24,5,0,'#C8102E');
      rect(228,414,24,2,0,gold);
      line(240,392,240,386,2,'#3A2A1E');
      poly([[240,364+flick],[248,380],[240,390],[232,380]],'#F6A23C');
      poly([[240,372+flick],[244,382],[240,388],[236,382]],'#FFF1B0');
      poly([[240,436],[222,428],[204,436],[222,444]],'#2E7A44');
      poly([[240,436],[258,428],[276,436],[258,444]],'#2E7A44');
      circle(236,434,4,'#C8102E');
      circle(244,434,4,'#C8102E');
      circle(240,440,4,'#C8102E');
      const glints=[[62,250],[214,138],[270,150],[96,300]];
      for (let i=0;i<4;i++) {
        const phase=(Math.floor(time/250)+i*3)%8;
        if (phase<4) sparkle(glints[i][0],glints[i][1],3+phase,'#FFF9E8');
      }
      return;
    }
    if (face === 'presents') {
      for (let i=0;i<16;i++) {
        const x=64+(i*71)%352, y=34+(Math.floor(time/140)+i*23)%118;
        if (i%3===0) line(x,y,x+4,y+4,2,'#F2C25B');
        else circle(x,y,i%2 ? 2 : 1,i%2 ? '#FFF3E0' : '#F2C25B');
      }
      const bulbs=['#E5484D','#FFD58D','#5BBF7A','#6CB6FF'], SWAG=8;
      for (const side of [-1,1]) {
        const x0=240+side*22, y0=96, x1=240+side*172, y1=130;
        const at=i => [x0+idiv((x1-x0)*i,SWAG), y0+idiv((y1-y0)*i,SWAG)+idiv(88*i*(SWAG-i),SWAG*SWAG)];
        for (let i=1;i<=SWAG;i++) {
          const [ax,ay]=at(i-1), [bx,by]=at(i);
          line(ax,ay,bx,by,2,'#6B4A2A');
        }
        for (let i=1;i<=SWAG;i++) {
          const [x,y]=at(i), color=bulbs[(i+(side>0 ? 2 : 0))%4];
          const lit=(Math.floor(time/450)+i*3+(side>0 ? 5 : 0))%6!==0;
          if (lit) softCircle(x,y+4,8,color,0.3);
          circle(x,y+4,4,lit ? color : '#5A3A3A');
        }
      }
      const velvet='#D21F3C', shade='#8E0B22';
      for (const side of [-1,1]) {
        const m=(x,y) => [240+side*(x-240),y];
        poly([m(236,88),m(194,62),m(186,84),m(196,108)],velvet);
        poly([m(234,88),m(204,72),m(200,86),m(206,100)],shade);
        poly([m(234,94),m(212,140),m(224,144),m(240,98)],velvet);
      }
      circle(240,92,11,shade);
      circle(240,92,8,velvet);
      [[204,74],[196,90],[210,98],[276,74],[284,90],[270,98],[220,126],[260,126]].forEach(([x,y],i) => {
        const lit=(Math.floor(time/600)+i)%4!==0;
        softCircle(x,y,6,'#FFD58D',lit ? 0.45 : 0.15);
        circle(x,y,2,lit ? '#FFF3C4' : '#C9A060');
      });
      sprig(92,352,176,436,'#1E4A2E','#4C8752');
      sprig(388,352,304,436,'#1E4A2E','#4C8752');
      const bauble=(x,y,r,color) => {
        circle(x,y,r,color);
        circle(x-idiv(r,3),y-idiv(r,3),Math.max(2,idiv(r,4)),'#FFF3E0');
      };
      bauble(126,392,10,'#F2C25B');
      bauble(354,392,10,'#E5484D');
      bauble(146,414,7,'#5BBF7A');
      bauble(334,414,7,'#F2C25B');
      const gift=(x,y,w,h,body,trim,ribbon,pattern) => {
        rect(x,y+6,w,h-6,3,body);
        if (pattern===1) {
          for (let dy=y+14,row=0;dy<y+h-3;dy+=8,row++) {
            for (let dx=x+5+(row%2)*5;dx<x+w-3;dx+=10) circle(dx,dy,2,trim);
          }
        } else if (pattern===2) {
          for (let sx=x+6;sx<x+w-3;sx+=10) line(sx,y+9,sx,y+h-2,3,trim);
        }
        rect(x-3,y,w+6,9,2,trim);
        rect(x+idiv(w,2)-3,y,6,h,0,ribbon);
        rect(x,y+6+idiv(h-6,2)-2,w,5,0,ribbon);
        const cx=x+idiv(w,2);
        poly([[cx,y],[cx-13,y-9],[cx-11,y+3]],ribbon);
        poly([[cx,y],[cx+13,y-9],[cx+11,y+3]],ribbon);
        circle(cx,y,3,ribbon);
      };
      gift(157,410,52,32,'#D9A441','#F2C25B','#C8102E',0);
      gift(213,404,54,38,'#1E7A4E','#2E9A62','#FFF3E0',2);
      gift(271,410,52,32,'#E58FB0','#F6B8CE','#1F2A5C',0);
      gift(186,376,50,30,'#C8102E','#F6D7A8','#F2C25B',1);
      gift(242,378,52,28,'#D9DCE3','#B9BEC9','#2E9A62',2);
      [[108,356],[372,356],[306,386],[170,388]].forEach(([x,y],i) => {
        const phase=(Math.floor(time/260)+i*3)%8;
        if (phase<4) sparkle(x,y,3+phase,'#FFF3E0');
      });
      return;
    }
    if (face === 'bokeh-lights') {
      const lights=[
        [57,62,15,'#F2A62D'],[139,54,10,'#ED3F58'],[227,67,14,'#27C99B'],[348,60,17,'#3B92EA'],
        [421,111,12,'#EF4D53'],[63,154,11,'#29BADD'],[412,202,16,'#D52E58'],[53,259,16,'#E7484B'],
        [425,294,12,'#D344A6'],[72,354,13,'#36C9A0'],[153,413,16,'#E9A02E'],[239,427,11,'#F4EAD0'],
        [329,412,15,'#27B9D2'],[411,371,16,'#F06037'],[113,104,8,'#D94FA8'],[375,102,9,'#29C9A1'],
        [102,293,8,'#E5C044'],[376,264,9,'#53A4F4'],[187,348,7,'#E33E51'],[298,104,7,'#F2A62D'],
      ];
      lights.forEach(([x,y,base,color],i) => {
        const r=base+Math.round(1.5*Math.sin(time/1400+i*1.7));
        softCircle(x,y,r+10,color,0.12);
        softCircle(x,y,r+4,color,0.28);
        softCircle(x,y,r,color,0.78);
        softCircle(x-idiv(r,4),y-idiv(r,4),Math.max(2,idiv(r,5)),'#FFF2DB',0.58);
      });
      return;
    }
    if (face === 'gingerbread') {
      arc(240,240,214,2,0,360,'#E8BFA9');
      house(94,102,64,42,'#A95D3E',true);
      house(200,81,80,63,'#BA724B',true);
      house(322,102,64,42,'#A95D3E',true);
      rect(142,424,196,13,6,'#FFF1D6');
      house(154,399,50,30,'#B66A44',true);
      house(215,392,50,37,'#D08B58',true);
      house(276,399,50,30,'#B66A44',true);
      for (const side of [56,414]) {
        line(side,184,side,289,7,'#FFF1D6');
        for (let y=188;y<288;y+=18) line(side-3,y,side+3,y+5,4,'#D84B52');
        arc(side+9,186,13,7,180,360,'#FFF1D6');
      }
      for (let i=0;i<18;i++) {
        const x=95+(i*67)%290, y=42+(Math.floor(time/100)+i*37)%102;
        circle(x,y,i%3===0 ? 2 : 1,'#FFF1D6');
      }
      return;
    }
    if (face === 'sleigh') {
      circle(348,76,30,'#E8E6CA');
      circle(359,68,27,p.bg);
      for (let i=0;i<17;i++) sparkle(105+(i*71)%275,43+(i*43)%100,2+(Math.floor(time/600)+i)%3,'#A9CDEA');
      const sx=176+Math.round(45*Math.sin(2*Math.PI*(time%18000)/18000));
      rect(sx-43,104,66,26,9,'#C53D51');
      arc(sx-9,121,38,3,15,155,'#FFD18A');
      line(sx-47,133,sx+28,133,3,'#FFD18A');
      circle(sx-22,94,15,'#C53D51');
      circle(sx-22,78,9,'#F2C8A6');
      circle(sx-22,85,8,'#FFF1D6');
      poly([[sx-34,73],[sx-14,73],[sx-13,54]],'#D84956');
      circle(sx-12,55,4,'#FFF1D6');
      circle(sx+6,97,16,'#947249');
      line(sx+18,108,sx+113,91,1,'#FFD18A');
      for (const dx of [57,105]) {
        line(sx+dx-14,102,sx+dx+6,94,7,'#C79461');
        circle(sx+dx+9,84,7,'#C79461');
        line(sx+dx+3,89,sx+dx+7,84,5,'#C79461');
        line(sx+dx-10,103,sx+dx-18,114,2,'#C79461');
        line(sx+dx+2,98,sx+dx+10,109,2,'#C79461');
        line(sx+dx+7,79,sx+dx+3,66,2,'#E9C99A');
        line(sx+dx+3,73,sx+dx-3,70,2,'#E9C99A');
        circle(sx+dx+16,83,2,'#E95358');
      }
      house(125,400,61,31,'#354966',false);
      house(197,392,78,39,'#416080',false);
      house(287,400,61,31,'#354966',false);
      line(133,435,348,435,8,'#DBE9F0');
      return;
    }
    if (face === 'snow-tree') {
      circle(344,91,19,'#DDECF6');
      circle(352,84,18,p.bg);
      for (const [x,y] of [[94,355],[382,380]]) {
        poly([[x,y],[x+27,y+74],[x-22,y+69]],'#315668');
        poly([[x,y],[x+7,y+19],[x-6,y+19]],'#BCD5E3');
      }
      circle(240,646,220,'#DDECF6');
      line(240,73,240,438,9,'#5C7475');
      const branches=[[240,49,25,136,33,126],[240,96,49,192,63,184],
        [240,137,86,253,82,235],[240,184,112,311,102,286],
        [240,231,143,374,125,353],[240,286,154,430,137,415]];
      for (let i=0;i<branches.length;i++) {
        const [x,y,left,bottom,right,end]=branches[i];
        poly([[x,y],[x-left,bottom],[x-idiv(left,3),bottom-21],[x+4,y+27]],i%2 ? '#18464B' : '#20575A');
        poly([[x,y+12],[x+right,end],[x+idiv(right,3),end-14],[x-5,y+33]],i%2 ? '#29616A' : '#24555D');
        if (i===0 || i>=4) {
          for (let j=0;j<6;j++) {
            circle(x-left+j*5,bottom-3-j*3-j%2,4+j%3,'#E8F3FA');
          }
        }
        if (i===0 || i===5) {
          for (let j=0;j<6;j++) {
            circle(x+right-j*5,end-3-idiv(j*13,5),3+j%2,'#E8F3FA');
          }
        }
      }
      circle(238,63,3,'#E8F3FA');
      circle(237,68,3,'#E8F3FA');
      circle(235,73,4,'#E8F3FA');
      circle(233,78,3,'#E8F3FA');
      for (let j=0;j<8;j++) {
        circle(126+idiv(j*32,7),405-idiv(j*8,7)-j%2,4+j%3,'#E8F3FA');
        circle(290+idiv(j*33,7),396+idiv(j*9,7)-j%2,4+j%3,'#E8F3FA');
      }
      const glints=[[126,113],[185,81],[319,128],[375,166],[249,92],[217,128],[271,153],
        [158,287],[362,285],[303,372],[173,389],[255,414],[118,414],[353,407]];
      for (let i=0;i<glints.length;i++) {
        const phase=(Math.floor(time/350)+i*11)%8;
        sparkle(glints[i][0],glints[i][1],2+(Math.floor(time/450)+i*3)%4,
          phase<3 ? '#F4FAFF' : '#7DADBD');
      }
      for (let i=0;i<28;i++) {
        const x=69+(i*79)%343+(Math.floor(time/450)+i*9)%17-8;
        const y=i%2 ? 45+(Math.floor(time/130)+i*29)%92 : 377+(Math.floor(time/170)+i*17)%54;
        circle(x,y,i%3 ? 2 : 3,'#C6E1F0');
      }
      for (let j=0;j<29;j++) {
        circle(143+idiv(j*169,28),440+idiv(j*5,28)-j%2,5+j%3,'#F4FAFF');
      }
      return;
    }
    if (face === 'tree') {
      rect(227,401,26,37,3,'#91603D');
      for (let i=0;i<7;i++) {
        const y=43+i*48, half=40+i*22;
        poly([[240,y],[240+half,y+104],[240-half,y+104]],i%2 ? '#1D633E' : '#247449');
      }
      for (const x of [132,348]) {
        line(x,62,x,101,1,'#C99A52');
        circle(x,119,17,x===132 ? '#D84956' : '#D2A753');
        circle(x-5,113,5,x===132 ? '#F6B0B0' : '#FFE1A4');
      }
      sparkle(240,48,20,'#FFD889');
      const rows=[105,133,379,402,428];
      for (let row=0;row<5;row++) {
        const half=row<2 ? 44+row*22 : 132+(row-2)*12;
        arc(240,rows[row]-idiv(half,2),half+10,1,35,145,'#C99A52');
        for (let i=0;i<12;i++) {
          const x=240-half+idiv(i*half*2,11), y=rows[row]-idiv(Math.abs(i*2-11),3);
          const colors=['#FFD889','#EC6170','#A8E3D0'];
          circle(x,y,row<2 ? 3 : 4,row*12+i<=second ? colors[i%3] : '#39644B');
        }
      }
      for (const side of [77,403]) {
        circle(side,279,10,'#D84956');
        circle(side-2,276,3,'#F6B0B0');
      }
      rect(139,408,42,29,3,'#BD3950');
      rect(298,405,39,32,3,'#BD8545');
      for (const x of [159,317]) line(x,406,x,437,4,'#FFD889');
      return;
    }
    const fairy=face==='fairytale';
    for (let i=0;i<22;i++) {
      const x=90+(i*73)%306, y=i%2 ? 375+(Math.floor(time/150)+i*19)%58 : 44+(Math.floor(time/150)+i*19)%96;
      if (i%3===0) sparkle(x,y,4,fairy ? '#BE8A35' : '#79CDD9');
      else line(x,y,x+4,y+5,2,i%2 ? '#E4A3CF' : '#73D9CA');
    }
    if (fairy) {
      rect(152,121,176,37,3,'#D7B4E8');
      for (const x of [160,240,320]) {
        const y=x===240 ? 82 : 104;
        rect(x-17,y,34,55,3,'#E8C4EC');
        poly([[x-24,y],[x,y-34],[x+24,y]],'#BB75AD');
        rect(x-5,y+12,10,17,5,'#9665AD');
        line(x,y-33,x,y-43,1,'#C9933E');
        poly([[x,y-43],[x+15,y-38],[x,y-33]],'#EBA6C4');
      }
      balloon(101,91,'#ED94BD');
      balloon(379,91,'#BFA1E5');
    } else {
      arc(240,92,64,5,18,162,'#62D8D5');
      circle(240,92,38,'#3380B4');
      circle(228,81,11,'#64B7CB');
      circle(252,103,14,'#245988');
      arc(240,92,64,5,198,342,'#62D8D5');
      balloon(109,88,'#4F9CE0');
      balloon(84,124,'#64D9C7');
      balloon(371,88,'#64D9C7');
      balloon(397,124,'#4F9CE0');
    }
    cake(fairy);
    const angle=2*Math.PI*second/60, rx=240+Math.round(207*Math.sin(angle)), ry=240-Math.round(207*Math.cos(angle));
    if (fairy) {
      sparkle(rx,ry,9,'#C9933E');
      sparkle(rx-6,ry+9,3,'#C9933E');
    } else {
      const at=(x,y)=>[rx+x*Math.cos(angle)-y*Math.sin(angle),ry+x*Math.sin(angle)+y*Math.cos(angle)];
      poly([at(-6,9),at(6,9),at(6,-5),at(-6,-5)],'#DCF8FF');
      poly([at(-6,-5),at(0,-15),at(6,-5)],'#62D8D5');
      poly([at(-6,2),at(-12,12),at(-6,10)],'#62D8D5');
      poly([at(6,2),at(12,12),at(6,10)],'#62D8D5');
      poly([at(-4,10),at(0,22),at(4,10)],'#FFD276');
      circle(rx,ry,3,'#3380B4');
    }
  }

  function extraBackdrop(face, opa, now = 0, second = 0) {
    const alpha = opa.toFixed(3);
    let s = `<g class="${face}-backdrop">`;
    const circle = (x, y, r, color) => {
      s += `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" opacity="${alpha}"/>`;
    };
    const softCircle = (x, y, r, color, fraction) => {
      s += `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" opacity="${(fraction * opa).toFixed(3)}"/>`;
    };
    const line = (x, y, endX, endY, width, color) => {
      s += `<path d="M${x} ${y} L${endX} ${endY}" stroke="${color}" stroke-width="${width}" opacity="${alpha}"/>`;
    };
    const poly = (pts, color) => {
      s += `<path d="M${pts.map(([x, y]) => `${Math.round(x)} ${Math.round(y)}`).join(' L')}Z" fill="${color}" opacity="${alpha}"/>`;
    };
    const arc = (x, y, r, w, a0, a1, color) => { s += arcPath(x, y, r, w, a0, a1, color, opa, 'butt'); };
    const snowflake = (x, y, r, color) => {
      const d = idiv(r * 7, 8), h = idiv(r, 2);
      line(x, y - r, x, y + r, 1, color);
      line(x - d, y - h, x + d, y + h, 1, color);
      line(x - d, y + h, x + d, y - h, 1, color);
    };
    if (FESTIVE_FACES.includes(face)) {
      const rect = (x,y,w,h,radius,color) => {
        s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="${color}" opacity="${alpha}"/>`;
      };
      festiveFace(face, now, second, circle, softCircle, line, poly, rect, arc);
      return s + '</g>';
    }
    if (face === 'heart') {
      heartFace(circle, line, poly, arc, snowflake);
      return s + '</g>';
    }
    if (face === 'candy') {
      candyFace(circle, line, poly, arc);
      return s + '</g>';
    }
    if (face === 'nineties') {
      circle(240, 240, 221, '#7A59C9');
      circle(240, 240, 218, '#211638');
      for (const [x, y, r, color] of [[150, 100, 5, '#FF69B4'], [330, 100, 5, '#FFE56D'],
        [75, 190, 4, '#63EBD0'], [405, 205, 5, '#FF69B4'], [105, 290, 5, '#FFE56D'],
        [375, 295, 4, '#63EBD0'], [160, 382, 5, '#FF69B4'], [320, 382, 5, '#FFE56D']]) {
        circle(x, y, r, color);
      }
      for (const [x, y, endX, endY, width, color] of [
        [192, 88, 206, 75, 4, '#63EBD0'], [206, 75, 220, 88, 4, '#63EBD0'],
        [220, 88, 234, 75, 4, '#63EBD0'], [252, 81, 266, 96, 4, '#FF69B4'],
        [266, 96, 280, 81, 4, '#FF69B4'], [280, 81, 294, 96, 4, '#FF69B4'],
        [189, 391, 210, 375, 4, '#FFE56D'], [210, 375, 228, 391, 4, '#FFE56D'],
        [252, 391, 270, 375, 4, '#63EBD0'], [270, 375, 291, 391, 4, '#63EBD0'],
        [120, 139, 131, 150, 3, '#FFE56D'], [131, 139, 120, 150, 3, '#FFE56D'],
        [349, 139, 360, 150, 3, '#63EBD0'], [360, 139, 349, 150, 3, '#63EBD0']]) {
        line(x, y, endX, endY, width, color);
      }
    } else {
      circle(240, 240, 221, '#527897');
      circle(240, 240, 218, '#102B43');
      for (const [x, y, r] of [[150, 92, 3], [188, 65, 2], [240, 57, 3], [293, 67, 2],
        [330, 94, 3], [116, 145, 2], [363, 145, 2], [79, 205, 3], [400, 205, 3],
        [75, 274, 2], [404, 274, 2], [112, 325, 3], [368, 325, 3],
        [158, 367, 2], [322, 367, 2], [183, 401, 3], [297, 401, 3]]) {
        circle(x, y, r, '#B9DAE8');
      }
      for (const [x, y, endX, endY] of [[224, 401, 209, 380], [209, 380, 208, 367],
        [211, 384, 198, 379], [256, 401, 271, 380], [271, 380, 272, 367], [269, 384, 282, 379]]) {
        line(x, y, endX, endY, 4, '#D8B08A');
      }
      circle(216, 406, 9, '#B7794E');
      circle(264, 406, 9, '#B7794E');
      circle(240, 412, 25, '#B7794E');
      circle(232, 408, 2, '#172638');
      circle(248, 408, 2, '#172638');
      circle(240, 421, 10, '#E2B993');
      circle(240, 419, 5, '#E74F5F');
    }
    return s + '</g>';
  }

  function renderMain(state) {
    const { core, scene, now, date, countUp } = state;
    const txt = strings(state.lang);
    const t = state.animNow !== undefined ? state.animNow : now;
    scene.sync(core, t);
    let s = '';

    const saverLevel = clamp01(state.saverLevel || 0);
    const saverElapsed = state.saverElapsedMs || 0;
    const saverAccent = screensaverAccent(saverElapsed);
    const ringFade = Math.min(saverLevel * 2, 1);
    const driftMs = Math.max(0, saverElapsed - SCREENSAVER_DRIFT_DELAY_MS);
    const shiftAngle = 2 * Math.PI * (driftMs % 90000) / 90000;
    const radius = 8 * EASE.inOutCubic(clamp01(driftMs / 1400)) * Math.max((saverLevel - 0.5) * 2, 0);
    const shiftX = Math.round(radius * Math.sin(shiftAngle));
    const shiftY = Math.round(radius * Math.cos(shiftAngle));
    const idleOpa = clamp01(scene.idle.value(t).opa);
    const themeOpa = idleOpa * (1 - saverLevel);
    const face = FACE_PALETTE[state.clockFace] ? state.clockFace : 'classic';
    const synthFace = face === 'synthwave', flowerFace = face === 'flower-power';
    const christmasFace = face === 'christmas', candyFace = face === 'candy';
    const synth = synthFace ? themeOpa : 0;
    const ringOpa = idleOpa * (1 - ringFade);
    const palette = FACE_PALETTE[face];
    const themed = key => face === 'classic' ? palette[key] : mix(palette[key], FACE_PALETTE.classic[key], themeOpa);
    // While timers run, the decorated face fades into a plain dial in the face's colors (draw_timer_bg()).
    if (palette.bg && idleOpa < 0.99) {
      const a = 1 - idleOpa;
      const candyRim = palette.rimStyle === 'candy';
      s += `<g class="timer-bg" opacity="${a.toFixed(3)}"><circle cx="240" cy="240" r="${candyRim ? 214 : 219}" fill="${palette.bg}"` +
        (candyRim ? '/>' : ` stroke="${palette.rim}" stroke-width="4"/>`);
      if (candyRim) {
        for (let deg = 0; deg < 360; deg += 8) s += arcPath(240, 240, 221, 6, deg, deg + 8, (deg / 8) % 2 ? CANDY.white : CANDY.red, 1, 'butt');
      } else if (palette.rimStyle === 'stitch') {
        for (let deg = 0; deg < 360; deg += 6) s += arcPath(240, 240, 212, 2, deg, deg + 3, '#F1E6CC', 1, 'butt');
      } else if (palette.rimStyle === 'flower') {
        s += arcPath(240, 240, 217, 4, 0, 360, FLOWER.gold, 1);
      }
      s += '</g>';
    }
    if (synth > 0.01) s += synthBackdrop(synth, t);
    if (flowerFace && themeOpa > 0.01) s += flowerBackdrop(themeOpa, ringOpa, date.getSeconds());
    if (christmasFace && themeOpa > 0.01) s += christmasBackdrop(themeOpa);
    if (EXTRA_FACES.includes(face) && themeOpa > 0.01) s += extraBackdrop(face, themeOpa, t, date.getSeconds());
    const ff = state.customFont !== false ? faceFont(face) : undefined;
    const clk = scene.clock.value(t);
    const h = Math.round(clk.r), top = Math.round(clk.cy - clk.r / 2);
    if (idleOpa > 0.01) {
      if (!flowerFace && ringOpa > 0.01) {
        s += arcPath(240, 240, 234, 4, 0, 360, themed('track'), ringOpa * (1 - saverLevel / 3));
        // Second 0 erases the previous minute clockwise (see ui_update in src/ui/ui.cpp).
        const sec = date.getSeconds(), ms = date.getMilliseconds();
        const startFrac = sec === 0 ? Math.floor(ms * 360 / 1000) / 360 : 0;
        const secFrac = sec === 0 ? 1 : (sec * 10 + idiv(ms, 100)) / 600;
        s += synth > 0.01 ? synthRing(startFrac, secFrac, ringOpa) :
          candyFace && themeOpa > 0.01 ? candyRing(startFrac, secFrac, ringOpa) :
          arcPath(240, 240, 234, 4, 270 + 360 * startFrac, 270 + 360 * secFrac, mix(saverAccent, themed('ring'), saverLevel), ringOpa);
      }
      // Fonts: face fonts (state.customFont !== false) or explicit experiments from preview/fonts.html
      // (state.textFont / state.clockFont = { family, weight, scale }; textFont also styles the hint).
      const tf = state.textFont || (ff && { family: ff.family, weight: ff.weight, scale: 1 });
      const dateColor = mix(themed('date'), saverAccent, 1 - saverLevel * 3 / 8);
      s += text(240 + shiftX, top + shiftY + h + 34 + LINE_H[28] / 2, tf ? Math.round(28 * tf.scale) : 28, dateColor,
        txt.date(txt, date), tf ? tf.weight : 500, idleOpa, tf && tf.family);
      const hintOpa = themeOpa;
      if (hintOpa > 0.01) {
        const size = face !== 'classic' ? 14 : 20;
        const hintColor = themed('hint');
        const hf = state.textFont;
        if (face !== 'snowmen') { // the snowman trio fills that space
          s += text(240 + shiftX, palette.hintTop + shiftY + LINE_H[size] / 2, hf ? Math.round(size * hf.scale) : size,
            hintColor, txt.hint, hf ? hf.weight : 500, hintOpa, hf && hf.family);
        }
        s += settingsGear(hintColor, hintOpa);
      }
    }
    const clockColor = mix(mix(themed('clock'), COLOR_MUTED, Math.round(idleOpa * 255) / 255),
      saverAccent, 1 - saverLevel);
    // The font clock stays at the idle position and fades out while the segment clock shrinks into the header.
    const cf = state.clockFont || (ff && { family: ff.family, weight: ff.weight, scale: ff.clock });
    const fontOpa = cf ? idleOpa : 0;
    if (fontOpa > 0.01) {
      s += text(240 + shiftX, 212 + shiftY, Math.round(110 * cf.scale), clockColor, clockText(date), cf.weight, fontOpa, cf.family);
    }
    if (fontOpa < 0.99) s += segCentered(240 + shiftX, top + shiftY, h, clockText(date), clockColor, 1 - fontOpa);

    // Listed birthdays, or the day the flags were switched on in settings (update_birthday_flags()).
    const isBirthday = state.flagsDate === dateKey(date) ||
      state.birthdayDates?.some(([month, day]) => month === date.getMonth() + 1 && day === date.getDate());
    if (core.count === 0 && isBirthday && !FESTIVE_FACES.includes(face)) {
      BIRTHDAY_FLAGS.forEach((flag, i) => {
        const opa = idleOpa * (flag.saver ? saverLevel : 1 - saverLevel);
        if (opa > 0.01) {
          s += flag.saver ? birthdayFlag(t, opa, flag, i, false, shiftX, shiftY)
            : birthdayFlag(t, opa, flag, i, state.mirrorBirthdayFlags && i === 0);
        }
      });
    }

    for (let c = 0; c < MAX_TIMERS; c++) {
      const g = scene.card(c, t);
      const i = core.timers.findIndex(tm => tm.color === c);
      if (i >= 0) {
        const prev = scene.content[c];
        const next = cardContent(core, i, now, countUp, txt, palette.ink);
        if (next.smiley) {
          const same = prev && prev.id === next.id;
          if (same && prev.smiley) {
            Object.assign(next, { smileyStart: prev.smileyStart, rating: prev.rating, quadFill: prev.quadFill,
              frozenText: prev.frozenText, frozenStatus: prev.frozenStatus });
          } else {
            // Static renders (docs) can start part-way into the animation via smileyAgeMs.
            Object.assign(next, { smileyStart: t - (same ? 0 : state.smileyAgeMs || 0), rating: core.rating(i, now),
              quadFill: next.quads, frozenText: same ? prev.text : next.text, frozenStatus: same ? prev.status : '' });
          }
        }
        scene.content[c] = next;
        if (next.tooHard && prev && !prev.tooHard) scene.pulse(c, PULSE.pressure, t);
      }
      if (g.opa <= 0.01 || g.r < 10 || !scene.content[c]) continue;
      s += renderCard(scene.content[c], g, t);
    }

    const a = scene.add.value(t);
    const aOpa = clamp01(a.opa);
    if (aOpa > 0.01 && a.r > 0) {
      const { cx, cy, r } = a;
      s += layout(core.count).addIsGhost
        ? `<circle cx="${cx}" cy="${cy}" r="${r - 1.5}" fill="none" stroke="${COLOR_OUTLINE}" stroke-opacity="${aOpa.toFixed(3)}" stroke-width="3"/>`
        : `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${COLOR_SURFACE}" fill-opacity="${aOpa.toFixed(3)}"/>`;
      s += plusGlyph(cx, cy, 20, COLOR_MUTED, aOpa);
    }
    return s;
  }

  // Settings screen geometry (src/ui/ui.cpp build_settings)
  const SETTINGS_BUTTONS = [
    { id: 'hourUp', x: 182 - 36, y: 108 - 22, w: 72, h: 44 },
    { id: 'hourDown', x: 182 - 36, y: 252 - 22, w: 72, h: 44 },
    { id: 'minUp', x: 298 - 36, y: 108 - 22, w: 72, h: 44 },
    { id: 'minDown', x: 298 - 36, y: 252 - 22, w: 72, h: 44 },
    { id: 'wifi', x: 40, y: 168, w: 88, h: 44 },
    { id: 'mode', x: 44, y: 286, w: 140, h: 44 },
    { id: 'sound', x: 192, y: 286, w: 128, h: 44 },
    { id: 'bright', x: 328, y: 286, w: 108, h: 44 },
    { id: 'face', x: 32, y: 338, w: 220, h: 44 },
    { id: 'font', x: 259, y: 338, w: 50, h: 44 },
    { id: 'flags', x: 316, y: 338, w: 50, h: 44 },
    { id: 'date', x: 373, y: 338, w: 75, h: 44 },
    { id: 'duration', x: 99, y: 390, w: 90, h: 44 },
    { id: 'lang', x: 195, y: 390, w: 90, h: 44 },
    { id: 'done', x: 291, y: 390, w: 90, h: 44 },
  ];

  function renderSettings(st) {
    const txt = strings(st.lang);
    let s = text(240, 48 + LINE_H[20] / 2, 20, COLOR_MUTED, txt.settings);
    s += segCentered(240, 144, 72, `${pad2(st.hour)}:${pad2(st.minute)}`, COLOR_TEXT);
    for (const b of SETTINGS_BUTTONS) {
      const fill = b.id === 'done' ? '#1F8A4C' : COLOR_SURFACE;
      s += rrect(b.x, b.y, b.x + b.w, b.y + b.h, fill, 1);
      const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      if (b.id.endsWith('Up')) s += chevron(cx, cy, true, COLOR_TEXT);
      else if (b.id.endsWith('Down')) s += chevron(cx, cy, false, COLOR_TEXT);
      else if (b.id === 'wifi') {
        s += text(cx, cy, 20, COLOR_TEXT, `Wi\u2011Fi ${st.wifi ? '\u2713' : '\u2715'}`);
        // Address below the button (ui_set_wifi_address); the simulator shows an example.
        if (st.wifi) s += text(cx, 216 + LINE_H[14] / 2, 14, COLOR_MUTED, st.ip || '192.168.1.42');
      }
      else if (b.id === 'mode') s += text(cx, cy, 20, COLOR_TEXT, st.countUp ? `\u2191 ${txt.countUp}` : `\u2193 ${txt.countdown}`);
      else if (b.id === 'sound') s += text(cx, cy, 20, COLOR_TEXT, st.sound ? `\u266A ${txt.sound}` : `\u00D7 ${txt.muted}`);
      else if (b.id === 'bright') s += text(cx, cy, 20, COLOR_TEXT, `\u25D0 ${st.brightness || 100}%`);
      else if (b.id === 'face') s += text(cx, cy, 14, COLOR_TEXT, `${txt.themes}: ${faceName(st.clockFace, txt)}`);
      else if (b.id === 'font') s += text(cx, cy, 14, COLOR_TEXT, `Aa ${st.customFont === false ? '\u2715' : '\u2713'}`);
      else if (b.id === 'flags') {
        // Small Dannebrog + check mark (build_settings() in src/ui/ui.cpp).
        const fx = b.x + 9, fy = b.y + 13;
        s += `<rect x="${fx}" y="${fy}" width="25" height="18" fill="#C8102E"/>` +
          `<rect x="${fx + 8}" y="${fy}" width="3" height="18" fill="#FFFFFF"/>` +
          `<rect x="${fx}" y="${fy + 7}" width="25" height="3" fill="#FFFFFF"/>`;
        s += text(b.x + 35, cy, 14, COLOR_TEXT, st.flagsDate && st.flagsDate === st.today ? '\u2713' : '\u2715');
      }
      else if (b.id === 'date') s += text(cx, cy, 14, COLOR_TEXT, txt.dateLabel);
      else if (b.id === 'duration') {
        const d = st.duration || 120;
        s += text(cx, cy, 20, COLOR_TEXT, `\u{1F514}\uFE0E ${Math.floor(d / 60)}:${pad2(d % 60)}`);
      }
      else if (b.id === 'lang') s += text(cx, cy, 20, COLOR_TEXT, txt.language);
      else s += text(cx, cy, 20, '#FFFFFF', txt.ok);
    }
    // Firmware version under the bottom row (build_settings()); only the device knows its build time.
    if (st.version) s += text(240, 442 + LINE_H[14] / 2, 14, COLOR_MUTED, `v${st.version}`);
    return s;
  }

  const DATE_SETTINGS_BUTTONS = [
    { id: 'dayUp', x: 69, y: 152, w: 72, h: 44 },
    { id: 'monthUp', x: 204, y: 152, w: 72, h: 44 },
    { id: 'yearUp', x: 339, y: 152, w: 72, h: 44 },
    { id: 'dayDown', x: 69, y: 276, w: 72, h: 44 },
    { id: 'monthDown', x: 204, y: 276, w: 72, h: 44 },
    { id: 'yearDown', x: 339, y: 276, w: 72, h: 44 },
    { id: 'dateBack', x: 185, y: 366, w: 110, h: 44 },
  ];

  function renderDateSettings(st) {
    const txt = strings(st.lang);
    let s = text(240, 48 + LINE_H[20] / 2, 20, COLOR_MUTED, txt.dateLabel);
    for (const [x, label, value] of [[105, txt.day, st.day], [240, txt.month, st.month], [375, txt.year, st.year]]) {
      s += text(x, 122 + LINE_H[14] / 2, 14, COLOR_MUTED, label);
      s += text(x, 218 + LINE_H[28] / 2, 28, COLOR_TEXT, String(value).padStart(label === txt.year ? 4 : 2, '0'));
    }
    for (const b of DATE_SETTINGS_BUTTONS) {
      const fill = b.id === 'dateBack' ? '#1F8A4C' : COLOR_SURFACE;
      s += rrect(b.x, b.y, b.x + b.w, b.y + b.h, fill, 1);
      const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      if (b.id === 'dateBack') s += text(cx, cy, 20, '#FFFFFF', txt.ok);
      else s += chevron(cx, cy, b.id.endsWith('Up'), COLOR_TEXT);
    }
    return s;
  }

  const THEME_ROWS = 3;
  const THEME_FILTERS = ['all', ...FACE_GROUPS];
  // Mirrors the theme screen built in src/ui/ui.cpp.
  const THEME_BUTTONS = Array.from({ length: THEME_ROWS }, (_, row) =>
    ['select', 'toggle', 'up', 'down'].map((control, column) => ({
      id: control, row, x: column === 0 ? 73 : 241 + (column - 1) * 52,
      y: 140 + row * 60, w: column === 0 ? 160 : 44, h: 44,
    }))).flat().concat(THEME_FILTERS.map((filter, chip) => ({ id: 'filter', filter, x: 63 + chip * 90, y: 86, w: 84, h: 36 })), [
      { id: 'group', x: 150, y: 322, w: 180, h: 36 },
      { id: 'prev', x: 117, y: 366, w: 52, h: 44 },
      { id: 'back', x: 185, y: 366, w: 110, h: 44 },
      { id: 'next', x: 311, y: 366, w: 52, h: 44 },
    ]);

  // Visible list positions for the theme screen's current filter.
  const themePositions = st => filterFaces(st.faces, st.themeFilter || 'all');
  const themePages = st => Math.max(1, Math.ceil(themePositions(st).length / THEME_ROWS));

  function themeButtonEnabled(st, button) {
    const page = st.themePage || 0, filter = st.themeFilter || 'all', visible = themePositions(st);
    if (button.id === 'prev') return page > 0;
    if (button.id === 'next') return page + 1 < themePages(st);
    if (button.id === 'back' || button.id === 'filter') return true;
    if (button.id === 'group') {
      if (filter === 'all') return false;
      return setFaceGroup(st.faces.map(e => ({ ...e })), filter, !groupEnabled(st.faces, filter));
    }
    const index = page * THEME_ROWS + button.row, entry = st.faces[visible[index]];
    if (!entry) return false;
    if (button.id === 'select') return entry.enabled;
    if (button.id === 'toggle') return !entry.enabled || st.faces.filter(e => e.enabled).length > 1;
    return button.id === 'up' ? index > 0 : index < visible.length - 1;
  }

  function renderThemeSettings(st) {
    const txt = strings(st.lang), page = st.themePage || 0, filter = st.themeFilter || 'all', visible = themePositions(st);
    let s = text(240, 48 + LINE_H[20] / 2, 20, COLOR_MUTED, `${txt.themes} ${page + 1}/${themePages(st)}`);
    for (const b of THEME_BUTTONS) {
      const entry = b.row !== undefined ? st.faces[visible[page * THEME_ROWS + b.row]] : undefined;
      if (b.row !== undefined && !entry) continue;
      if (b.id === 'group' && filter === 'all') continue;
      const enabled = themeButtonEnabled(st, b), cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      const fill = b.id === 'back' || (b.id === 'select' && entry.id === st.clockFace) ? '#1F8A4C'
        : b.id === 'filter' && b.filter === filter ? '#2C5F8A' : COLOR_SURFACE;
      s += `<g opacity="${enabled ? 1 : 0.4}">` + rrect(b.x, b.y, b.x + b.w, b.y + b.h, fill, 1);
      if (b.id === 'up' || b.id === 'down') s += chevron(cx, cy, b.id === 'up', COLOR_TEXT);
      else if (b.id === 'select' && filter === 'all') {
        s += text(cx, cy - 8, 14, COLOR_TEXT, faceName(entry.id, txt));
        s += text(cx, cy + 10, 14, COLOR_MUTED, txt.groups[faceGroup(entry.id)]);
      } else s += text(cx, cy, b.id === 'prev' || b.id === 'next' || b.id === 'back' ? 20 : 14, COLOR_TEXT,
        b.id === 'select' ? faceName(entry.id, txt) : b.id === 'toggle' ? entry.enabled ? '\u2713' : '\u2715' :
        b.id === 'filter' ? (b.filter === 'all' ? txt.allThemes : txt.groups[b.filter]) :
        b.id === 'group' ? (groupEnabled(st.faces, filter) ? txt.disableAll : txt.enableAll) :
        b.id === 'prev' ? '\u2039' : b.id === 'next' ? '\u203A' : txt.ok);
      s += '</g>';
    }
    return s;
  }

  // Mirrors init_bulbs() / bulb_level() / paint_countdown_extras() in src/ui/ui.cpp.
  const TWINKLE_STEPS = 12;
  const BULBS = [200, 290].flatMap((start, s) => Array.from({ length: 8 }, (_, i) => {
    const n = s * 8 + i, a = (start + 3 + i * 6.3) * Math.PI / 180, period = 3600 + (n % 3) * 700;
    return { x: 240 + Math.round(203 * Math.cos(a)), y: 240 + Math.round(203 * Math.sin(a)),
      color: ['#E5484D', '#FFD58D', '#5BBF7A', '#6CB6FF'][(i + Math.floor(start / 10)) % 4],
      period, phase: (n * 1663) % period };
  }));
  function countdownExtras(now) {
    let s = '';
    const circle = (x, y, r, color, opa = 1) => {
      s += `<circle cx="${x}" cy="${y}" r="${r + 0.5}" fill="${color}"${opa < 1 ? ` fill-opacity="${opa.toFixed(3)}"` : ''}/>`;
    };
    const line = (x, y, ex, ey, w, color) => {
      s += `<path d="M${x} ${y} L${ex} ${ey}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
    };
    const star = (cx, cy, r) => {
      const pts = [];
      for (let i = 0; i < 10; i++) {
        const a = Math.PI * i / 5 - Math.PI / 2, rr = i % 2 ? r * 0.42 : r;
        pts.push(`${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`);
      }
      s += `<polygon points="${pts.join(' ')}" fill="${CHRISTMAS.gold}"/>`;
    };
    for (const start of [200, 290]) s += arcPath(240, 240, 211, 1, start, start + 50, '#A08354', 1);
    for (const b of BULBS) {
      const p = ((now + b.phase) % b.period) / b.period;
      const level = Math.round((0.5 + 0.5 * Math.cos(2 * Math.PI * p)) * TWINKLE_STEPS);
      circle(b.x, b.y, 4, mix(b.color, '#112A25', (90 + idiv(165 * level, TWINKLE_STEPS)) / 255));
      circle(b.x - 1, b.y - 1, 1, CHRISTMAS.snow, level / TWINKLE_STEPS);
    }
    for (const [x, y, r] of [[78, 258, 12], [402, 258, 12], [108, 200, 7], [372, 200, 7]]) {
      for (let k = 0; k < 3; k++) {
        const a = k * Math.PI / 3 + Math.PI / 2;
        const dx = Math.round(r * Math.cos(a)), dy = Math.round(r * Math.sin(a));
        line(x - dx, y - dy, x + dx, y + dy, 2, '#CFE3DA');
      }
      circle(x, y, 2, CHRISTMAS.snow);
    }
    star(240, 364, 9);
    for (const [x, y, w, h, color] of [[136, 405, 20, 16, '#C0392B'], [324, 408, 17, 13, '#2E8B57']]) {
      s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="${color}"/>`;
      s += `<rect x="${x + idiv(w, 2) - 1}" y="${y}" width="3" height="${h}" fill="${CHRISTMAS.gold}"/>`;
      s += `<rect x="${x}" y="${y + idiv(h, 2) - 1}" width="${w}" height="3" fill="${CHRISTMAS.gold}"/>`;
      circle(x + idiv(w, 2) - 3, y - 2, 3, CHRISTMAS.gold);
      circle(x + idiv(w, 2) + 3, y - 2, 3, CHRISTMAS.gold);
    }
    return s;
  }

  // Christmas countdown screen (mirrors build_countdown() / update_countdown() in src/ui/ui.cpp).
  function renderCountdown(state) {
    const txt = strings(state.lang);
    const cd = xmasCountdown(state.date);
    const face = XMAS_FACES.includes(state.clockFace) ? state.clockFace : 'christmas';
    const palette = FACE_PALETTE[face];
    const font = state.customFont !== false ? faceFont(face) : null;
    let s = face === 'christmas' ?
      christmasBackdrop(1) + countdownExtras(state.animNow !== undefined ? state.animNow : state.now || 0) :
      extraBackdrop(face, 1, state.animNow !== undefined ? state.animNow : state.now || 0, state.date.getSeconds());
    if (cd.phase === 'merry') {
      const pts = [];
      for (let i = 0; i < 10; i++) {
        const a = Math.PI * i / 5 - Math.PI / 2, r = i % 2 ? 62 * 0.42 : 62;
        pts.push(`${(240 + r * Math.cos(a)).toFixed(1)},${(212 + r * Math.sin(a)).toFixed(1)}`);
      }
      s += `<polygon points="${pts.join(' ')}" fill="${face === 'snow-tree' ? palette.ring : CHRISTMAS.gold}"/>`;
    } else if (font) {
      // The lone "1" on the last day is drawn 1.35x bigger (tb_font_berkshire_one).
      s += text(240, 212, cd.days === 1 && font === FACE_FONTS.berkshire ? 170 : Math.round(110 * font.clock),
        palette.clock, String(cd.days), font.weight, 1, font.family);
    } else {
      const h = cd.days === 1 ? idiv(110 * 135, 100) : 110;
      s += segCentered(240, 212 - idiv(h, 2), h, String(cd.days), palette.clock);
    }
    s += text(240, 301 + LINE_H[28] / 2, 28, palette.date, xmasText(txt, cd), font ? font.weight : 500, 1, font && font.family);
    return s;
  }

  function renderShower(state) {
    const face = FACE_PALETTE[state.clockFace] ? state.clockFace : 'classic';
    const palette = FACE_PALETTE[face], txt = strings(state.lang);
    const time = state.animNow !== undefined ? state.animNow : state.now;
    const font = state.customFont !== false ? faceFont(face) : null;
    let s = face === 'christmas' ? christmasBackdrop(1) :
      face === 'synthwave' ? synthBackdrop(1, time) :
      face === 'flower-power' ? flowerBackdrop(1, 1, state.date.getSeconds()) :
      face !== 'classic' ? extraBackdrop(face, 1, time, state.date.getSeconds()) : '';
    s += `<g class="shower-readings"><rect x="64" y="130" width="352" height="252" rx="20" fill="${palette.bg || '#1C1C1E'}" fill-opacity="0.9" stroke="${palette.date}" stroke-opacity="0.4"/>`;
    const shower = state.shower, visible = shower && shower.visible(state.now), running = visible && shower.running;
    s += text(240, 140 + LINE_H[28] / 2, 28, palette.clock,
      visible && !running ? txt.showerFinished : txt.shower, font ? font.weight : 500, 1, font && font.family);
    if (visible) {
      // Mirrors update_shower() in src/ui/ui.cpp: time first, then temperature / flow / litres.
      const secs = Math.floor(shower.durationMs(state.now) / 1000);
      s += text(240, 180 + LINE_H[14] / 2, 14, palette.date, txt.duration);
      s += segCentered(240, 204, 70, `${pad2(Math.floor(secs / 60))}:${pad2(secs % 60)}`, palette.clock);
      const size = running ? 20 : 28, valueY = running ? 320 : 317;
      const tempX = running ? 128 : 155, totalX = running ? 352 : 325;
      const cell = (x, label, value) =>
        text(x, 294 + LINE_H[14] / 2, 14, palette.date, label) + text(x, valueY + LINE_H[size] / 2, size, palette.clock, value);
      s += cell(tempX, txt.temperature, `${shower.reading.temperatureC} \u00B0C`);
      if (running) s += cell(240, txt.flow, `${shower.flowValid ? shower.flowLpm.toFixed(1) : '--'} L/min`);
      s += cell(totalX, txt.total, `${(shower.totalPulses / 2560).toFixed(1)} L`);
    } else {
      s += text(240, 224 + LINE_H[28] / 2, 28, palette.clock, txt.showerWaiting);
    }
    s += text(240, 359 + LINE_H[14] / 2, 14, palette.date, txt.showerHint);
    return s + '</g>';
  }

  function renderScreen(state, screen) {
    if (screen === 'settings') return renderSettings(state.settings);
    if (screen === 'date-settings') return renderDateSettings(state.settings);
    if (screen === 'theme-settings') return renderThemeSettings(state.settings);
    if (screen === 'countdown') return renderCountdown(state);
    if (screen === 'shower') return renderShower(state);
    return renderMain(Object.assign({}, state, { scene: state.scene || new BrushScene(state.core, state.animNow !== undefined ? state.animNow : state.now) }));
  }

  /**
   * Renders a full device frame.
   * state: { screen: 'main'|'settings'|'date-settings'|'theme-settings'|'countdown'|'shower', core, scene?, shower?, now, animNow?, date, countUp, lang: 'en'|'da',
   *          clockFace?, customFont?, flagsDate?, saverLevel?, saverElapsedMs?, birthdayDates?: [month, day][],
   *          mirrorBirthdayFlags?, settings: {hour, minute, day?, month?, year?, countUp, sound, lang, clockFace?},
   *          slide?: { from: screen, progress: 0..1, up: bool } (LV_SCREEN_LOAD_ANIM_MOVE_TOP/BOTTOM) }
   * Without a scene the main screen is drawn fully settled (no transition in progress).
   */
  function renderSVG(state, opts) {
    const bezel = (opts && opts.bezel) || 20;
    const size = SCREEN + bezel * 2;
    let content = renderScreen(state, state.screen);
    if (state.slide && state.slide.progress < 1) {
      // The new screen moves in from below (up) or above (down) and pushes the old one out.
      const p = EASE.inOutCubic(clamp01(state.slide.progress)), dir = state.slide.up ? 1 : -1;
      const from = renderScreen(state, state.slide.from);
      content = `<g transform="translate(0 ${(-dir * 480 * p).toFixed(1)})"><rect width="480" height="480" fill="#000"/>${from}</g>` +
        `<g transform="translate(0 ${(dir * 480 * (1 - p)).toFixed(1)})"><rect width="480" height="480" fill="#000"/>${content}</g>`;
    }
    // state.fontCss: optional @font-face rules embedded so standalone SVGs (docs) show the face fonts.
    // Either one string (embedded when any face font is used) or { family: rule } (only used families).
    let fontCss = '';
    if (typeof state.fontCss === 'string') {
      if (/font-family="'(Berkshire Swash|Fredoka|Cinzel Decorative|Mountains of Christmas|Kalam|Alfa Slab One|Playfair Display)'/.test(content)) fontCss = `<style>${state.fontCss}</style>`;
    } else if (state.fontCss) {
      const used = Object.keys(state.fontCss).filter(family => content.includes(`font-family="'${family}'`));
      if (used.length) fontCss = `<style>${used.map(family => state.fontCss[family]).join('')}</style>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">` +
      `<defs>${fontCss}<clipPath id="screen"><circle cx="240" cy="240" r="240"/></clipPath>` +
      `<radialGradient id="bezel" cx="50%" cy="40%" r="60%"><stop offset="80%" stop-color="#2A2A2D"/><stop offset="100%" stop-color="#111113"/></radialGradient></defs>` +
      `<circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}" fill="url(#bezel)"/>` +
      `<g transform="translate(${bezel} ${bezel})" clip-path="url(#screen)"><rect width="480" height="480" fill="#000"/>${content}</g></svg>`;
  }

  const api = { BrushCore, BrushScene, ShowerTracker, parseShower, showerAdvert, SHOWER, OralbTracker, parseOralb, oralbAdvert, ORALB, layout, formatMMSS, renderSVG, segWidth, SETTINGS_BUTTONS, DATE_SETTINGS_BUTTONS, THEME_BUTTONS, THEME_ROWS, themeButtonEnabled, themePositions, FACE_GROUPS, faceGroup, filterFaces, groupEnabled, setFaceGroup, defaultFaceList, validFaceList, restoreFaceList, nextFace, toggleFace, moveFace, MAX_TIMERS, PULSE, STRINGS, LANGS, CLOCK_FACES, SETTINGS_GEAR, xmasCountdown, dateKey, faceName, strings };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BrushSim = api;
})(typeof window !== 'undefined' ? window : globalThis);
