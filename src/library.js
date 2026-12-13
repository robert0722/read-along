// The public site has no application server. Store lessons and media on this device.
const lessons = new Map(),
  presets = new Map();
let database, noticeTimer, modalExit, saveTimer;
function notice(msg) {
  $('toast').textContent = msg;
  $('toast').hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => ($('toast').hidden = true), 4200);
}
function error(msg) {
  if (modal.open) $('error').textContent = msg;
  else notice(msg);
}
function closePanel() {
  if (!modal.open) return;
  if (modalExit && modalExit() === false) return;
  modalExit = null;
  modal.close();
}
$('close').onclick = closePanel;
modal.oncancel = (e) => {
  e.preventDefault();
  closePanel();
};
modal.onclick = (e) => {
  const r = modal.getBoundingClientRect();
  if (
    e.target === modal &&
    (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
  )
    closePanel();
};
function panel(title, html, wide = false) {
  modalExit = null;
  $('modalTitle').textContent = title;
  $('fields').innerHTML = html;
  $('error').textContent = '';
  $('foot').replaceChildren();
  modal.classList.toggle('wide', wide);
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
function action(text, fn, cls = 'primary', parent = 'foot') {
  const el = document.createElement('button');
  el.textContent = text;
  el.className = cls;
  el.onclick = fn;
  $(parent).append(el);
  return el;
}
function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
function storeItem(key, value) {
  if (!database) return;
  try {
    const tx = database.transaction('items', 'readwrite'),
      store = tx.objectStore('items');
    if (value === undefined) store.delete(key);
    else store.put(value, key);
    tx.oncomplete = () => {
      $('saved').lastChild.textContent = 'Saved locally';
    };
    tx.onabort = storageError;
  } catch {
    storageError();
  }
}
function storageError() {
  $('saved').lastChild.textContent = 'Unsaved';
  notice('Local storage is unavailable or full. Export your lesson from Lessons before closing.');
}
function flush() {
  if (!saveTimer) return;
  clearTimeout(saveTimer);
  saveTimer = null;
  storeItem(lesson.id, lesson);
}
function save() {
  lessons.set(lesson.id, lesson);
  if (!database) return;
  $('saved').lastChild.textContent = 'Saving…';
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, 180);
}
window.addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) flush();
});
function openLesson(l, saveOld = true) {
  if (saveOld) flush();
  lesson = l;
  state = l.style;
  $('lessonName').value = l.name;
  closePanel();
  images.clear();
  layouts.clear();
  chooseTab(tabs[0]);
  resetView();
  sync();
  save();
  storeItem('active', l.id);
}
const validImage = (v) =>
  typeof v === 'string' && /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(v);
function cleanStyle(raw = {}) {
  const style = { ...defaults };
  for (const key of ['bg', 'ink', 'outline', 'edge', 'second']) if (colorOK(raw[key])) style[key] = raw[key];
  for (const [k, list] of Object.entries({
    border: styles,
    font: Object.keys(fonts),
    mode: Object.keys(modes),
    pointer: Object.keys(cursors),
    pointerSize: Object.keys(pointerSizes),
    thickness: ['Thin', 'Medium', 'Thick'],
    corner: ['Top left', 'Top right', 'Bottom left', 'Bottom right'],
  }))
    if (list.includes(raw[k])) style[k] = raw[k];
  for (const [k, min, max] of [
    ['timer', 0, 30],
    ['size', 25, 175],
    ['logoSize', 80, 320],
  ])
    if (Number.isInteger(raw[k]) && raw[k] >= min && raw[k] <= max) style[k] = raw[k];
  for (const k of ['uniform', 'cheer']) if (typeof raw[k] === 'boolean') style[k] = raw[k];
  if (raw.logo === 'brand' || validImage(raw.logo)) style.logo = raw.logo;
  return style;
}
function cleanLesson(data) {
  if (!Array.isArray(data?.slides) || !data.slides.length) throw Error('Choose an exported lesson file.');
  const slides = data.slides.map((s) => {
    if (typeof s.text !== 'string') throw Error('Invalid slide');
    const a = newSlide(s.text);
    a.notes = typeof s.notes === 'string' ? s.notes : '';
    if (Array.isArray(s.art)) a.art = s.art.filter(validImage).slice(0, 4);
    a.after = !!s.after;
    a.blend = !!s.blend;
    if (artLayouts.includes(s.layout)) a.layout = s.layout;
    if (Array.isArray(s.marks))
      for (const m of s.marks) {
        if (
          Number.isInteger(m.start) &&
          Number.isInteger(m.end) &&
          m.start >= 0 &&
          m.end > m.start &&
          m.end <= s.text.length &&
          colorOK(m.color)
        )
          a.marks.push({
            start: m.start,
            end: m.end,
            color: m.color,
            line: !!m.line,
            dot: !!m.dot,
            split: !!m.split,
          });
      }
    const g = s.game;
    if (gameTypes.includes(g?.kind) && Array.isArray(g.answers)) {
      const answers = g.answers.slice(0, 4).map(String);
      a.game = {
        kind: g.kind,
        target: String(g.target || ''),
        question: String(g.question || ''),
        answers,
        correct: Number.isInteger(g.correct) && answers[g.correct] ? g.correct : 0,
      };
    }
    return a;
  });
  const l = newLesson(String(data.name || 'Imported lesson').slice(0, 100), slides);
  l.folder = String(data.folder || '').slice(0, 64);
  l.style = cleanStyle(data.style);
  if (Number.isInteger(data.index) && slides[data.index]) l.index = data.index;
  return l;
}
async function init() {
  document.body.inert = true;
  try {
    await Promise.all(Object.entries(fonts).map(([f, w]) => document.fonts.load(w + ' 200px ' + f)));
    const entries = await new Promise((resolve, reject) => {
      const req = indexedDB.open('teacher-stephie-studio', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('items');
      req.onerror = reject;
      req.onblocked = reject;
      req.onsuccess = () => {
        database = req.result;
        const tx = database.transaction('items'),
          store = tx.objectStore('items'),
          keys = store.getAllKeys(),
          vals = store.getAll();
        tx.oncomplete = () => resolve(new Map(keys.result.map((key, i) => [key, vals.result[i]])));
        tx.onabort = reject;
      };
    });
    for (const [id, item] of entries) {
      if (id.startsWith('preset:')) presets.set(id, item);
      else if (item?.slides) lessons.set(id, item);
    }
    if (lessons.size) lesson = lessons.get(entries.get('active')) || lessons.values().next().value;
    else {
      const old = JSON.parse(localStorage.getItem('read-along-board-v1') || 'null');
      if (old && typeof old.sentence === 'string') {
        lesson.style = cleanStyle(old);
        lesson.slides[0].text = old.sentence;
      }
    }
  } catch {
    storageError();
  }
  document.body.inert = false;
  openLesson(lesson, false);
  if (location.hash === '#practice') {
    sample();
    history.replaceState(null, '', location.pathname + location.search);
  }
}
function library() {
  panel(
    'My lessons',
    `<div class="inline bar"><input id="search" placeholder="Search lessons or folders" aria-label="Search lessons"><button class="soft" id="try">[icon:play]Sample lesson</button></div>
 <div id="lessonList"></div><p class="note">Lessons save in this browser. Export a copy to back it up or open it on another device. Only export files you want to share, including any notes and pictures.</p>
 <input type="file" accept=".json" hidden id="importFile">`,
    true,
  );
  const populate = () => {
    $('lessonList').replaceChildren();
    const query = $('search').value.toLowerCase();
    const matches = [...lessons.values()]
      .filter((l) => (l.name + ' ' + l.folder).toLowerCase().includes(query))
      .sort((a, b) => a.folder.localeCompare(b.folder) || a.name.localeCompare(b.name));
    let group = null;
    for (const l of matches) {
      if (l.folder !== group) {
        group = l.folder;
        const label = document.createElement('h3');
        label.textContent = group || 'Lessons';
        $('lessonList').append(label);
      }
      const row = document.createElement('div');
      row.className = 'entry';
      $('lessonList').append(row);
      const open = document.createElement('button');
      open.className = 'rowtitle';
      open.innerHTML =
        '<b>' +
        escapeHTML(l.name || 'Untitled lesson') +
        '</b><small>' +
        l.slides.length +
        ' slide' +
        (l.slides.length === 1 ? '' : 's') +
        (l === lesson ? ' • Open' : '') +
        '</small>';
      open.onclick = () => openLesson(l);
      row.append(open);
      const make = (label, icon, fn) => {
        const el = document.createElement('button');
        el.title = label;
        el.setAttribute('aria-label', label);
        el.innerHTML = icon;
        el.onclick = fn;
        row.append(el);
      };
      make('Rename or move', '[icon:folder-pen]', () => editLesson(l));
      make('Duplicate lesson', '[icon:copy]', () =>
        openLesson({ ...structuredClone(l), name: l.name + ' copy', practice: false, id: newId() }),
      );
      make('Export lesson', '[icon:download]', () =>
        download(new Blob([JSON.stringify(l)], { type: 'application/json' }), (l.name || 'Lesson') + '.json'),
      );
      make('Delete lesson', '[icon:trash-2]', () => {
        if (!confirm('Delete “' + (l.name || 'Untitled lesson') + '” and all its slides?')) return;
        lessons.delete(l.id);
        storeItem(l.id);
        if (l === lesson) {
          clearTimeout(saveTimer);
          openLesson(lessons.values().next().value || newLesson(), false);
        }
        library();
      });
    }
    if (!matches.length) $('lessonList').textContent = 'No matching lessons.';
  };
  $('try').onclick = sample;
  $('search').oninput = populate;
  populate();
  $('importFile').onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      openLesson(cleanLesson(JSON.parse(await f.text())));
      notice('Imported as a new lesson.');
    } catch {
      error('Choose a valid lesson JSON file exported from this studio.');
    }
  };
  action('Import file', () => $('importFile').click(), 'soft');
  action('New lesson', () => editLesson(null));
}
function editLesson(l) {
  panel(
    l ? 'Lesson details' : 'New lesson',
    `<label>Lesson name<input id="newName" maxlength="100" value="${escapeHTML(l?.name || '')}" placeholder="Short vowels"></label>
 <label>Folder (optional)<input id="folder" maxlength="64" list="folders" value="${escapeHTML(l?.folder || '')}" placeholder="Type a new or existing folder"></label>
 <datalist id="folders">${opt([...new Set([...lessons.values()].map((v) => v.folder).filter(Boolean))])}</datalist>`,
  );
  action('Back', library, 'soft');
  const go = action(l ? 'Save' : 'Create lesson', () => {
    const item = l || newLesson();
    item.name = $('newName').value.trim() || 'Untitled lesson';
    item.folder = $('folder').value.trim();
    if (!l) {
      item.style = { ...state };
      openLesson(item);
      sentence.focus();
    } else {
      storeItem(l.id, l);
      if (l === lesson) $('lessonName').value = l.name;
      library();
    }
  });
  $('newName').onkeydown = (e) => {
    if (e.key === 'Enter') go.click();
  };
  $('newName').focus();
}
function sample() {
  const previous = [...lessons.values()].find((l) => l.practice);
  if (previous) {
    previous.index = 0;
    openLesson(previous);
    return;
  }
  const cue = (text, notes, extra = {}) => ({ ...newSlide(text), notes, ...extra });
  const list = [
    cue(
      'The cat is big.',
      'Press Space. Move the hand across each word, or tap ↓. Press → for the next slide.',
    ),
    cue(
      'A ship is on the sea.',
      'Press S for each sound. The sh and ea letters stay together. Press H to blend.',
      {
        marks: [
          { start: 2, end: 4, color: '#dc435a', line: true, dot: true },
          { start: 18, end: 20, color: '#1472b9', line: true, dot: true },
        ],
        blend: true,
      },
    ),
    cue('I can jump.\nCan you jump?', 'Ask the children to find “can”. Press A to show both words.', {
      game: { kind: 'Find a word', target: 'can', answers: [], correct: 0, question: '' },
    }),
    cue('I can kick a ball.', 'Give them time to decide, then press A.', {
      game: {
        kind: 'Missing word',
        target: 'kick',
        answers: ['blue', 'kick', 'big'],
        correct: 1,
        question: '',
      },
    }),
    cue(
      'Sam has a red ball.\nHe runs to the park.',
      'Read both sentences and ask the question. Press A for the answer.',
      {
        game: {
          kind: 'Comprehension',
          question: 'Where does Sam go?',
          answers: ['The park', 'School', 'Home'],
          correct: 0,
          target: '',
        },
      },
    ),
    cue('I can read!', 'Press 8 to try Read & Recite. Use Enter to advance each stage.'),
  ];
  const l = newLesson('Try it • Reading together', list);
  l.folder = 'Practice';
  l.practice = true;
  openLesson(l);
  notice('Sample opened. Your previous lesson is safe in Lessons.');
}
$('library').onclick = library;
$('sample').onclick = () => {
  if (!lesson.practice) return sample();
  panel(
    'Try the practice lesson',
    `<p>Click Full screen and press Space. Use → for the next slide, ← to go back, and Esc to return to editing.</p><div id="jumpTo"></div>
 <p class="note">Open Presenter before full screen to see these cues on a second display. Your notes never appear on the recording.</p>`,
  );
  lesson.slides.forEach((s, i) => {
    const b = action('', () => selectSlide(i), 'rowtitle', 'jumpTo');
    b.innerHTML =
      '<b>' + (i + 1) + '. ' + escapeHTML(s.text) + '</b><span>' + escapeHTML(s.notes) + '</span>';
  });
  action('Start from slide 1', () => {
    selectSlide(0);
    present();
  });
};
$('lessonName').oninput = (e) => {
  lesson.name = e.target.value;
  save();
};
function selectSlide(index) {
  if (!lesson.slides[index]) return;
  lesson.index = index;
  if (presenting) {
    resetRun(true);
    layout();
    if (mode === 'Word reveal' && boxes.length) {
      wordAt = 0;
      reveal = 1;
    }
    notifyTeacher();
  } else {
    closePanel();
    resetView();
    sync();
  }
  save();
}
function addSlides(list) {
  const empty =
    lesson.slides.length === 1 && !slide().text && !slide().notes && !slide().art.length && !slide().game;
  const start = empty ? 0 : lesson.index + 1;
  lesson.slides.splice(start, empty ? 1 : 0, ...list);
  layouts.clear();
  selectSlide(start);
}
$('prev').onclick = () => selectSlide(lesson.index - 1);
$('next').onclick = () => selectSlide(lesson.index + 1);
$('add').onclick = () => {
  addSlides([newSlide()]);
  sentence.focus();
};
$('many').onclick = () => {
  panel(
    'Paste a list',
    `<p>Paste sentences from a document or spreadsheet. Each row becomes a slide. A second spreadsheet column becomes your private notes.</p>
 <textarea id="bulk" placeholder="The cat is big.&#10;I can jump.&#10;Look at the dog."></textarea>
 <label class="tick"><input type="checkbox" id="groups">Use blank lines to separate multi-line slides</label>`,
  );
  const parse = () =>
    $('bulk')
      .value.trim()
      .split($('groups').checked ? /\n[ \t]*\n+/ : /\n/)
      .filter((s) => s.trim())
      .map((s) => {
        const [text, ...notes] = s.split('\t');
        return { ...newSlide(text.trim()), notes: notes.join(' ').trim() };
      })
      .filter((s) => s.text);
  const add = action('Add slides', () => {
    const items = parse();
    if (items.length) addSlides(items);
    else error('Paste at least one sentence.');
  });
  const update = () => {
    const n = parse().length;
    add.textContent = n ? 'Add ' + n + ' slide' + (n === 1 ? '' : 's') : 'Add slides';
  };
  $('bulk').oninput = $('groups').onchange = update;
  $('bulk').focus();
};
function slideList() {
  panel(
    'Slides',
    `<p>Choose a slide to edit it. Use the arrows to move a slide up or down.</p><div id="slideList"></div>`,
    true,
  );
  const list = lesson.slides;
  list.forEach((s, i) => {
    const row = document.createElement('div');
    row.className = 'entry' + (i === lesson.index ? ' current' : '');
    row.id = 'row' + i;
    $('slideList').append(row);
    button(
      row.id,
      'Open slide ' + (i + 1),
      '<b>' + (i + 1) + '. ' + escapeHTML(s.text || 'Empty slide') + '</b>',
      () => selectSlide(i),
    ).className = 'rowtitle';
    const swap = (dir) => {
      const active = slide();
      [list[i], list[i + dir]] = [list[i + dir], list[i]];
      lesson.index = list.indexOf(active);
      save();
      sync();
      slideList();
      $('row' + (i + dir)).scrollIntoView({ block: 'nearest' });
    };
    button(row.id, 'Move up', '[icon:arrow-up]', () => swap(-1)).disabled = i === 0;
    button(row.id, 'Move down', '[icon:arrow-down]', () => swap(1)).disabled = i === list.length - 1;
    button(row.id, 'Duplicate slide', '[icon:copy]', () => {
      list.splice(i + 1, 0, structuredClone(s));
      layouts.clear();
      selectSlide(i + 1);
    });
    button(row.id, 'Delete slide', '[icon:trash-2]', () => {
      if (!confirm('Delete slide ' + (i + 1) + '?')) return;
      const active = slide();
      list.splice(i, 1);
      if (!list.length) list.push(newSlide());
      layouts.clear();
      selectSlide(list.includes(active) ? list.indexOf(active) : Math.min(i, list.length - 1));
    });
  });
  action('Paste list', () => $('many').click(), 'soft');
  action('Add slide', () => $('add').click());
  $('row' + lesson.index).scrollIntoView({ block: 'nearest' });
}
$('slides').onclick = slideList;
