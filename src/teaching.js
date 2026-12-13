let clock,
  cheerTimer,
  started = 0,
  lastPointer = null;
const quiet = () => mode === 'Independent' || phase >= 3;
function resetRun(show) {
  clearInterval(clock);
  clearTimeout(cheerTimer);
  visible = show;
  phase = mode === 'Read & Recite' && show ? 1 : 0;
  point = anim = null;
  answer = picture = celebrate = false;
  inside = wordAt = soundAt = -1;
  reveal = count = 0;
  marked.clear();
  update();
}
function resetView() {
  mode = state.mode;
  sentence.value = slide().text;
  resetRun(true);
  layout();
}
function update() {
  if (!presenting) {
    $('preview').setAttribute('aria-checked', !!marked.size && marked.size === boxes.length);
    $('reset').disabled = !(marked.size || answer || reveal || wordAt >= 0 || soundAt >= 0);
  }
  redraw();
  notifyTeacher();
}
function markAll(on) {
  marked = new Set(on ? boxes.map((b) => b.id) : []);
  if (on) reveal = boxes.length;
  soundAt = -1;
  update();
}
function focusWord(id, step = false, back = false) {
  const b = boxes[id];
  if (!b || quiet()) return;
  const prev = point || { x: Math.max(95, b.x - 65), y: b.y + b.size * 0.285 };
  wordAt = id;
  soundAt = -1;
  if (step) {
    point = { x: b.x + b.w / 2, y: b.y + b.size * (slide().blend ? 0.51 : 0.285) };
    anim = prev ? { ...prev, time: performance.now() } : null;
  }
  switch (mode) {
    case 'Classic':
      if (back) {
        marked.delete(id + 1);
        marked.add(id);
      } else if (marked.has(id)) marked.delete(id);
      else marked.add(id);
      break;
    case 'Word reveal':
      reveal = id + 1;
      marked.clear();
      break;
    case 'Read & Recite':
    case 'Progressive':
      if (back) marked.delete(id + 1);
      marked.add(id);
      break;
    default:
      marked = new Set([id]);
  }
  update();
}
function stepWord(delta) {
  if (!visible) {
    resetRun(true);
  }
  if (quiet()) return;
  const i = wordAt + delta;
  if (i < 0) {
    resetRun(true);
    return;
  }
  inside = -1;
  focusWord(i, true, delta < 0);
}
function stepSound() {
  if (!visible) resetRun(true);
  if (quiet() || !unitCount) return;
  marked.clear();
  point = anim = null;
  wordAt = inside = -1;
  reveal = boxes.length;
  soundAt = soundAt >= unitCount - 1 ? -1 : soundAt + 1;
  update();
}
function recite() {
  if (mode !== 'Read & Recite') {
    stepWord(1);
    return;
  }
  if (!visible) {
    resetRun(true);
    return;
  }
  const next = phase + 1;
  if (next > 4 || (next === 4 && !state.cheer)) {
    if (lesson.index < lesson.slides.length - 1) selectSlide(lesson.index + 1);
    else resetRun(false);
    return;
  }
  resetRun(true);
  phase = next;
  if (phase === 3 && state.timer) {
    const end = Date.now() + state.timer * 1000;
    count = 5;
    clock = setInterval(() => {
      count = Math.max(0, Math.ceil((end - Date.now()) / (state.timer * 200)));
      if (!count) clearInterval(clock);
      redraw();
    }, 120);
  }
  celebrate = phase === 4;
  update();
}
function setMode(name) {
  mode = name;
  layouts.clear();
  resetRun(true);
  layout();
}
function command(k) {
  if (!presenting) return;
  if (/^[1-8]$/.test(k)) {
    setMode(Object.keys(modes)[Number(k) - 1]);
    return;
  }
  switch (k) {
    case ' ':
      visible = !visible;
      inside = -1;
      if (visible && mode === 'Word reveal' && !reveal && boxes.length) {
        reveal = 1;
        wordAt = 0;
      }
      if (visible && !phase && mode === 'Read & Recite') phase = 1;
      update();
      break;
    case 'r': {
      const savedPhase = phase;
      if (mode === 'Read & Recite' && savedPhase === 2) {
        resetRun(true);
        phase = savedPhase;
        update();
      } else resetRun(true);
      break;
    }
    case 'h':
      visible = true;
      markAll(true);
      break;
    case 'b':
      resetRun(false);
      break;
    case 'arrowleft':
      selectSlide(lesson.index - 1);
      break;
    case 'arrowright':
      selectSlide(lesson.index + 1);
      break;
    case 'arrowdown':
    case 'pagedown':
      stepWord(1);
      break;
    case 'arrowup':
    case 'pageup':
      stepWord(-1);
      break;
    case 'enter':
      recite();
      break;
    case 's':
      stepSound();
      break;
    case 'p':
      visible = true;
      picture = !picture;
      update();
      break;
    case 'a':
      visible = true;
      answer = !answer;
      reveal = boxes.length;
      update();
      break;
    case 'c':
      clearTimeout(cheerTimer);
      celebrate = true;
      visible = true;
      update();
      cheerTimer = setTimeout(() => {
        celebrate = false;
        redraw();
      }, 1800);
      break;
    case 'escape':
    case 'end':
      leave();
      break;
  }
}
function keys(e) {
  if (!presenting || e.metaKey || e.altKey || e.ctrlKey) return;
  if (e.currentTarget === teacherWindow && e.key === ' ' && e.target.tagName === 'BUTTON') return;
  e.preventDefault();
  if (!e.repeat) command(e.key.toLowerCase());
}
document.addEventListener('keydown', keys);
function move(e) {
  if (!view || (!board.contains(e.target) && !presenting)) return;
  const bounds = board.getBoundingClientRect();
  const x = ((e.clientX - bounds.left) * 1600) / bounds.width,
    y = ((e.clientY - bounds.top) * 900) / bounds.height;
  if (
    e.pointerType !== 'touch' &&
    lastPointer &&
    lastPointer[0] === e.clientX &&
    lastPointer[1] === e.clientY
  )
    return;
  lastPointer = [e.clientX, e.clientY];
  point = { x, y };
  anim = null;
  redraw();
  if (!visible || quiet() || mode === 'Word reveal' || soundAt >= 0) return;
  const hit = boxes.findIndex((b) => x >= b.x1 && x <= b.x2 && y >= b.y1 && y <= b.y2);
  if (hit === inside) return;
  inside = hit;
  if (hit >= 0) focusWord(hit);
  else if (mode === 'Follow along' || mode === 'Spotlight') {
    wordAt = -1;
    marked.clear();
    update();
  }
}
stage.onpointermove = move;
stage.onpointerdown = (e) => {
  if (e.pointerType === 'touch') move(e);
};
stage.onpointerleave = () => {
  inside = -1;
  point = anim = lastPointer = null;
  if (mode === 'Follow along' || mode === 'Spotlight') {
    wordAt = -1;
    marked.clear();
    update();
  } else redraw();
};
stage.oncontextmenu = (e) => e.preventDefault();
function start() {
  if (presenting) return;
  presenting = true;
  started = Date.now();
  stage.classList.add('show');
  stage.focus({ preventScroll: true });
  mode = state.mode;
  layouts.clear();
  resetRun(false);
  layout();
  point = { x: 205, y: 640 };
  lastPointer = null;
  paint();
  if (recordPending) startCapture();
  notifyTeacher();
}
async function present() {
  try {
    await stage.requestFullscreen({ navigationUI: 'hide' });
    if (document.fullscreenElement === stage) start();
  } catch {
    start();
  }
}
function stop() {
  if (!presenting) return;
  presenting = false;
  if (recording) endCapture();
  stage.classList.remove('show');
  layouts.clear();
  resetView();
  sync();
  $('present').focus({ preventScroll: true });
  notifyTeacher();
}
function leave() {
  if (document.fullscreenElement === stage) document.exitFullscreen().catch(stop);
  else stop();
}
$('present').onclick = present;
document.addEventListener('fullscreenchange', () =>
  document.fullscreenElement === stage ? start() : stop(),
);
$('help').onclick = () => {
  panel(
    'Full-screen shortcuts',
    `<p>Start with a blank board. Your pointer follows the mouse, or you can step through words with the keyboard.</p>` +
      [
        ['Show or hide the sentence', 'Space'],
        ['Next or previous slide', '→ / ←'],
        ['Next or previous word', '↓ / ↑'],
        ['Presentation remote • step words', 'PgDn / PgUp'],
        ['Read & Recite • next stage', 'Enter'],
        ['Next sound, then blend', 'S'],
        ['Show or hide game answer', 'A'],
        ['Reveal a delayed picture', 'P'],
        ['Celebrate', 'C'],
        ['Reset / highlight all / blank', 'R / H / B'],
        ['Finish & return to editor', 'Esc'],
        ...Object.keys(modes).map((name, i) => [name, i + 1]),
      ]
        .map(([name, key]) => '<div class="keyrow">' + name + '<kbd>' + key + '</kbd></div>')
        .join(''),
  );
  action('Done', closePanel);
};
