const ctx = canvas.getContext('2d', { alpha: false });
const images = new Map(),
  layouts = new Map(),
  measure = document.createElement('canvas').getContext('2d');
let boxes = [],
  view,
  unitCount = 0,
  boardScale = 1;
function imageFor(key, make) {
  if (!images.has(key)) {
    if (images.size >= 24) images.delete(images.keys().next().value);
    const image = new Image();
    image.onload = redraw;
    image.src = make ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(make()) : key;
    images.set(key, image);
  }
  return images.get(key);
}
function putImage(image, x, y, w, h) {
  if (!image?.naturalWidth || !image.complete) return;
  const scale = Math.min(w / image.naturalWidth, h / image.naturalHeight);
  const iw = image.naturalWidth * scale,
    ih = image.naturalHeight * scale;
  ctx.drawImage(image, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
}
const fontStyle = (size, style = state) =>
  fonts[style.font] + ' ' + size + 'px "' + style.font + '", sans-serif';
const norm = (s) => s.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
function tokensFor(s) {
  measure.font = fontStyle(256);
  let pos = 0,
    id = 0;
  return s.text.split('\n').map((line) => {
    const lineStart = pos;
    pos += line.length + 1;
    return [...line.matchAll(/\S+/gu)].map((match) => {
      const text = match[0],
        start = lineStart + match.index,
        end = start + text.length;
      const pieces = [];
      const marks = s.marks.filter((m) => m.end > start && m.start < end);
      for (let i = start; i < end; ) {
        const mark = marks.find((m) => i >= m.start && i < m.end);
        let next = mark ? Math.min(mark.end, end) : i + String.fromCodePoint(s.text.codePointAt(i)).length;
        const part = s.text.slice(i, next);
        pieces.push({ part, mark, width: measure.measureText(part).width / 256 });
        i = next;
      }
      for (const piece of pieces.slice(0, -1)) if (piece.mark?.split) piece.width += 0.14;
      const sum = pieces.reduce((v, p) => v + p.width, 0);
      const width = Math.max(0.02, marks.length ? sum : measure.measureText(text).width / 256);
      return { id: id++, text, start, width, pieces, decorated: !!marks.length };
    });
  });
}
function areas(s) {
  const g = s.game,
    ask = g?.question || g?.kind === 'Find a word';
  const top = state.logo && state.corner.startsWith('Top') ? 185 : 115;
  const bottom = state.logo && state.corner.startsWith('Bottom') ? 185 : 115;
  const area = { x: 150, y: top, w: 1300, h: 900 - top - bottom };
  if (mode === 'Read & Recite') {
    area.y += 82;
    area.h -= 82;
  }
  const labelY = area.y;
  if (ask) area.h -= 84;
  const a = g?.answers || [];
  const hasLong = a.some((v) => v.length > 18);
  const columns = hasLong ? 1 : a.length || 1;
  const choiceH = a.length ? (hasLong ? a.length * 62 : 100) : 0;
  area.h -= choiceH;
  const choiceY = area.y + area.h + (ask ? 84 : 0);
  let art = null;
  if (s.art.length) {
    const side = ['Left', 'Right'].includes(s.layout);
    const width = side ? Math.min(area.w * 0.39, area.h * 1.1) : area.w,
      height = side ? area.h : area.h * 0.43;
    art = {
      x: area.x + (s.layout === 'Right' ? area.w - width : 0),
      y: area.y + (s.layout === 'Below' ? area.h - height : 0),
      w: width,
      h: height,
    };
    if (side) {
      area.w -= width + 34;
      if (s.layout === 'Left') area.x += width + 34;
    } else {
      area.h -= height + 20;
      if (s.layout === 'Above') area.y += height + 20;
    }
  }
  return { area, art, choiceY, columns, questionY: choiceY - 46, labelY, top };
}
function compute(s, cap = Infinity) {
  const { area, ...other } = areas(s),
    rows = tokensFor(s);
  while (rows.length && !rows[0].length) rows.shift();
  while (rows.length && !rows.at(-1).length) rows.pop();
  const decorated = s.blend || s.marks.some((m) => m.dot || m.line);
  const gap = 0.28,
    leading = decorated ? 1.55 : 1.31;
  const widthOf = (row) => row.reduce((a, t) => a + t.width + gap, 0) - gap;
  const oneLine = area.w / Math.max(0.01, ...rows.map(widthOf));
  const natural = oneLine >= 112 ? Math.min(268, oneLine) : Math.min(167, area.w * 0.21);
  function wrap(size, balance) {
    const lines = [],
      limit = area.w / size;
    for (const row of rows) {
      const first = lines.length;
      let line = { items: [], w: 0 };
      for (const t of row) {
        if (t.width > limit) return null;
        if (line.items.length && line.w + gap + t.width > limit) {
          lines.push(line);
          line = { items: [], w: 0 };
        }
        line.w += t.width + (line.items.length ? gap : 0);
        line.items.push(t);
      }
      lines.push(line);
      if (balance)
        for (let i = lines.length - 1; i > first; i--) {
          const prev = lines[i - 1],
            next = lines[i];
          while (prev.items.length > 1) {
            const w = prev.items.at(-1).width + gap;
            if (prev.w - next.w <= w || next.w + w > limit) break;
            next.items.unshift(prev.items.pop());
            prev.w -= w;
            next.w += w;
          }
        }
    }
    return ((lines.length - 1) * leading + (decorated ? 1.5 : 1.18)) * size <= area.h ? lines : null;
  }
  let lo = 0,
    hi = Math.min(cap, (natural * state.size) / 100);
  if (wrap(hi)) lo = hi;
  else
    for (let i = 0; i < 26; i++) {
      const mid = (lo + hi) / 2;
      if (wrap(mid)) lo = mid;
      else hi = mid;
    }
  const size = lo,
    lines = wrap(size, true),
    items = [];
  const base = area.y + area.h / 2 + size * ((decorated ? 0.16 : 0.25) - (leading * (lines.length - 1)) / 2);
  let units = 0;
  lines.forEach((line, n) => {
    let x = area.x + (area.w - size * line.w) / 2;
    const y = base + n * leading * size;
    for (const t of line.items) {
      const w = t.width * size;
      const b = {
        ...t,
        x,
        y,
        w,
        size,
        x1: x - size * 0.035,
        x2: x + w + size * 0.035,
        y1: y - 0.82 * size,
        y2: y + 0.265 * size,
      };
      let px = x;
      for (const piece of b.pieces) {
        piece.x = px;
        piece.w = piece.width * size;
        px += piece.w;
        if (/[\p{L}\p{N}]/u.test(piece.part)) units++;
        piece.unit = Math.max(0, units - 1);
      }
      items.push(b);
      x += w + gap * size;
    }
  });
  return { area, ...other, items, size, units };
}
function layout() {
  let cap = Infinity;
  if (state.uniform) {
    for (const s of lesson.slides)
      if (s.text.trim()) {
        if (!layouts.has(s)) layouts.set(s, compute(s).size);
        cap = Math.min(cap, layouts.get(s));
      }
  }
  view = compute(slide(), cap);
  boxes = view.items;
  unitCount = view.units;
  resizeBoard();
  redraw();
}
function resizeBoard() {
  const width =
    recording || recordPending
      ? 1920
      : Math.min(3840, Math.max(1600, Math.round((board.clientWidth * devicePixelRatio) / 16) * 16));
  if (canvas.width !== width) {
    canvas.width = width;
    canvas.height = (width * 9) / 16;
    boardScale = width / 1600;
  }
  redraw();
}
new ResizeObserver(resizeBoard).observe(board);
function redraw() {
  if (!framePending) {
    framePending = true;
    requestAnimationFrame(() => {
      framePending = false;
      paint();
    });
  }
}
function line(x1, y1, x2, y2, width, color, bend = 0) {
  ctx.beginPath();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 + bend, x2, y2);
  ctx.stroke();
}
function circle(x, y, r, c) {
  ctx.fillStyle = c;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 2 * Math.PI);
  ctx.fill();
}
function label(text, x, y, maxW, size, color, face = 'Fredoka') {
  ctx.save();
  ctx.font = (face === 'Fredoka' ? '550 ' : '700 ') + size + 'px "' + face + '"';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y, maxW);
  ctx.restore();
}
function target(b) {
  const g = slide().game;
  if (g?.kind === 'Find a word' || g?.kind === 'Missing word')
    return !!norm(g.target) && norm(g.target) === norm(b.text);
  return mode === 'Fill in the blank' && b.id === boxes.length - 1;
}
function drawWord(b) {
  const s = slide(),
    g = s.game,
    id = b.id;
  const { x, y, w, size } = b;
  const blank =
    target(b) && (g?.kind === 'Missing word' || (mode === 'Fill in the blank' && g?.kind !== 'Find a word'));
  const test = target(b) && (blank || g?.kind === 'Find a word');
  if (presenting && mode === 'Word reveal' && id >= reveal) return;
  if (blank && !answer) {
    line(x, y + size * 0.06, x + w, y + size * 0.06, 0.035 * size, state.ink);
    return;
  }
  const ink = phase === 2 ? state.second : state.outline;
  const lit = (marked.has(id) && (!quiet() || !presenting)) || (test && answer);
  ctx.save();
  if (mode === 'Spotlight' && wordAt !== -1 && id !== wordAt && !marked.has(id)) ctx.globalAlpha = 0.22;
  ctx.font = fontStyle(size);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.strokeStyle = ink;
  ctx.lineWidth = size * { Thin: 0.046, Medium: 0.082, Thick: 0.126 }[state.thickness];
  if (soundAt < 0 && !b.decorated) {
    if (lit) ctx.strokeText(b.text, x, y);
    ctx.fillStyle = state.ink;
    ctx.fillText(b.text, x, y);
  } else {
    for (const p of b.pieces) {
      if (soundAt >= 0 && p.unit > soundAt) continue;
      const c = p.mark?.color || state.ink;
      if (lit || p.unit === soundAt) ctx.strokeText(p.part, p.x, y);
      ctx.fillStyle = c;
      ctx.fillText(p.part, p.x, y);
      if (p.mark?.line)
        line(p.x + 0.02 * size, y + 0.255 * size, p.x + p.w - 0.02 * size, y + 0.255 * size, 0.025 * size, c);
      if (p.mark?.dot) circle(p.x + p.w / 2, y + size * 0.335, size * 0.032, c);
      if (p.mark?.split && p.x + p.w < x + w - 0.1)
        circle(p.x + p.w - 0.07 * size, y - 0.24 * size, 0.024 * size, c);
    }
  }
  if (s.blend) line(x, y + 0.365 * size, x + w, y + 0.365 * size, 0.021 * size, state.ink, size * 0.18);
  ctx.restore();
}
function drawExtras() {
  const s = slide(),
    g = s.game,
    { art, choiceY, columns, questionY, top } = view;
  if (art && (picture || !s.after || !presenting)) {
    const n = s.art.length,
      cols = art.h > art.w && n > 1 ? (n === 2 ? 1 : 2) : n;
    const tw = art.w / cols,
      th = art.h / Math.ceil(n / cols);
    s.art.forEach((src, i) =>
      putImage(
        imageFor(src),
        art.x + (i % cols) * tw + 5,
        art.y + Math.floor(i / cols) * th + 5,
        tw - 10,
        th - 10,
      ),
    );
  }
  if (mode === 'Read & Recite') {
    const cue = ['Listen', 'Listen', 'Read with me', 'Your turn', 'Great job!'][phase];
    label(cue, 800, top + 29, 740, 51, state.ink);
    if (phase === 3 && count > 0) {
      for (let i = 0; i < 5; i++)
        label('★', 1010 + i * 49, top + 27, 46, 42, i < count ? '#ffad22' : '#d7d4ce', 'DM Sans');
    }
  }
  if (g) {
    const q = g.kind === 'Find a word' ? 'Find “' + g.target + '”' : g.question;
    if (q) label(q, 800, questionY, 1290, 52, state.ink);
    const width = 1300 / columns,
      h = columns === 1 && g.answers.length > 1 ? 54 : 84;
    g.answers.forEach((v, i) => {
      const x = 150 + width * (i % columns),
        y = choiceY + Math.floor(i / columns) * 62;
      const win = answer && i === g.correct;
      ctx.beginPath();
      ctx.roundRect(x + 8, y, width - 16, h, 23);
      ctx.fillStyle = win ? '#b0f5cd' : '#ffffff';
      ctx.fill();
      ctx.lineWidth = win ? 6 : 3;
      ctx.strokeStyle = win ? '#0d9955' : '#d6d6e6';
      ctx.stroke();
      label((win ? '✓  ' : '') + v, x + width / 2, y + h * 0.5, width - 45, h * 0.62, '#25233f');
    });
  }
}
function pointerAt(t) {
  if (!anim) return point;
  const f = Math.min(1, (t - anim.time) / 240),
    k = 0.5 - 0.5 * Math.cos(Math.PI * f);
  const p = { x: anim.x + (point.x - anim.x) * k, y: anim.y + (point.y - anim.y) * k };
  if (state.pointer === 'Ball') p.y += 35 * Math.sin(Math.PI * f);
  if (f >= 1) anim = null;
  else redraw();
  return p;
}
function drawPointer(t) {
  if (pointerHidden || quiet() || !point || state.pointer === 'Invisible') return;
  const p = pointerAt(t),
    kind = state.pointer,
    w = pointerSizes[state.pointerSize],
    b = parked ? null : boxes[wordAt];
  ctx.save();
  ctx.shadowColor = '#17173140';
  ctx.shadowBlur = 4 * boardScale;
  ctx.shadowOffsetY = 3 * boardScale;
  if (kind === 'Underline') {
    const y =
      b && (inside >= 0 || Math.abs(p.x - b.x - b.w / 2) < 1)
        ? b.y + b.size * (slide().blend ? 0.51 : 0.29)
        : p.y;
    line(b ? b.x : p.x - w / 2, y, b ? b.x + b.w : p.x + w / 2, y, w * 0.085, '#f45865');
  } else if (kind === 'Ball') {
    const y = p.y + w * 0.22;
    circle(p.x, y, w * 0.23, '#322743');
    ctx.shadowColor = 'transparent';
    circle(p.x, y, w * 0.19, '#fb526b');
    circle(p.x - w * 0.065, y - w * 0.07, w * 0.054, 'white');
  } else {
    const [dx, dy] = { Hand: [0.39, 0.035], Pointer: [0.15, 0.16], Wand: [0.29, 0.1] }[kind] || [0.04, 0.04];
    putImage(
      imageFor('pointer' + kind, () => cursors[kind].replace('<svg ', '<svg width="400" height="440" ')),
      p.x - w * dx,
      p.y - w * dy,
      w,
      w * 1.1,
    );
  }
  ctx.restore();
}
function paint() {
  if (!view) return;
  const key = state.border + state.edge;
  ctx.setTransform(boardScale, 0, 0, boardScale, 0, 0);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.fillStyle = state.bg;
  ctx.fillRect(0, 0, 1600, 900);
  if (state.border !== 'None')
    putImage(
      imageFor(
        'edge' + key,
        () =>
          `<svg xmlns="${svgNS}" width="3840" height="2160" viewBox="0 0 1600 900">${border(state.border, state.edge)}</svg>`,
      ),
      0,
      0,
      1600,
      900,
    );
  if (state.logo) {
    const w = state.logoSize,
      x = state.corner.endsWith('right') ? 1470 - w : 130,
      y = state.corner.startsWith('Top') ? 97 : 725;
    if (state.logo === 'brand')
      label('Teacher Stephie', x + w / 2, y + 39, w, Math.min(43, w * 0.145), state.ink);
    else putImage(imageFor(state.logo), x, y, w, 78);
  }
  if (visible) {
    boxes.forEach(drawWord);
    drawExtras();
    if (celebrate) {
      const y = mode === 'Read & Recite' ? view.top + 27 : 64;
      if (mode !== 'Read & Recite') {
        ctx.beginPath();
        ctx.roundRect(585, y - 45, 430, 90, 40);
        ctx.fillStyle = '#fff3ca';
        ctx.fill();
        label('Great job!', 800, y, 260, 50, '#433267');
      }
      for (const x of [635, 965]) label('★', x, y, 55, 53, '#f8aa16', 'DM Sans');
    }
  }
  canvas.setAttribute('aria-label', visible ? slide().text : 'Blank reading board');
  drawPointer(performance.now());
}
