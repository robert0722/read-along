function button(id, label, html, action) {
  const el = document.createElement('button');
  el.type = 'button';
  el.setAttribute('aria-label', label);
  el.title = label;
  el.innerHTML = html;
  el.onclick = action;
  $(id).append(el);
  return el;
}
function option(id, v, html, key = id) {
  const el = button(id, v, html, () => change({ [key]: v }));
  el.dataset.value = v;
  return el;
}
for (const [name, bg, ink, outline] of themes) {
  const el = button('themes', name, 'Aa', () => change({ bg, ink, outline }));
  el.style.background = bg;
  el.style.color = ink;
  el.dataset.value = bg;
}
for (const b of styles)
  option(
    'borders',
    b,
    `<svg viewBox="0 0 112 68" aria-hidden="true">${border(b, 'multi', true)}</svg>${b}`,
    'border',
  );
for (const f in fonts) {
  const el = option('font', f, f);
  el.style.fontFamily = f;
  el.style.fontWeight = fonts[f];
}
for (const v of ['Thin', 'Medium', 'Thick']) option('thickness', v, v);
for (const k in cursors) option('pointer', k, cursors[k] + k);
for (const k in pointerSizes) option('pointerSize', k, k);
function contrast(v) {
  if (v === 'multi') return '#29284e';
  const [r, g, b] = v
    .slice(1)
    .match(/../g)
    .map((h) => parseInt(h, 16));
  return r * 0.299 + g * 0.587 + b * 0.114 > 152 ? '#242439' : 'white';
}
const colors = { bg: 'background', ink: 'letter', outline: 'highlight', edge: 'border' };
for (const [id, list] of Object.entries(palettes)) {
  for (const v of list) {
    const el = option(id, v, icons.check);
    el.className = 'color';
    el.style.background =
      v === 'multi' ? 'conic-gradient(#ff7885,#ffbe32,#46cda2,#56b6f8,#9b81fa,#ff7885)' : v;
    el.style.color = contrast(v);
    el.title = v === 'multi' ? 'Multicolor' : v.toUpperCase();
    el.setAttribute('aria-label', colors[id] + ' ' + el.title);
  }
  const label = document.createElement('label');
  label.className = 'custom';
  label.title = 'Custom ' + colors[id] + ' color';
  label.innerHTML = icons.plus + '<input type="color" aria-label="' + label.title + '">';
  $(id).append(label);
  label.lastChild.oninput = (e) => change({ [id]: e.target.value });
}
function sync() {
  syncLesson();
  for (const id of [
    'borders',
    'font',
    'pointer',
    'pointerSize',
    'thickness',
    'themes',
    ...Object.keys(palettes),
  ]) {
    for (const el of $(id).querySelectorAll('button')) {
      const active =
        id === 'themes'
          ? themes.some(
              ([, b, t, o]) =>
                b === el.dataset.value && state.bg === b && state.ink === t && state.outline === o,
            )
          : el.dataset.value === state[id === 'borders' ? 'border' : id];
      el.setAttribute('aria-pressed', active);
      if (palettes[id]) el.firstChild.style.visibility = active ? 'visible' : 'hidden';
    }
    if (palettes[id]) {
      const custom = $(id).lastElementChild,
        chosen = !palettes[id].includes(state[id]);
      custom.classList.toggle('chosen', chosen);
      custom.style.setProperty('--selected', chosen ? state[id] : 'white');
      custom.lastChild.value = state[id] === 'multi' ? rainbow[0] : state[id];
      custom.style.color = contrast(chosen ? state[id] : '#ffffff');
    }
  }
  $('borderColor').hidden = ['None', 'Rainbow'].includes(state.border);
  $('edge').firstChild.hidden = state.border === 'Solid';
  $('edge').style.gridTemplateColumns = state.border === 'Solid' ? 'repeat(8,minmax(0,1fr))' : '';
  $('size').value = state.size;
  $('auto').textContent = state.size === 100 ? 'Auto fit ✓' : 'Auto fit';
  $('size').setAttribute('aria-valuetext', state.size + '% of automatic size');
  $('clear').disabled = $('preview').disabled = !slide().text.trim();
  $('pointerDemo').style.background = state.bg;
  $('pointerDemo').firstChild.innerHTML = cursors[state.pointer];
  $('pointerDemo').firstChild.style.width = pointerSizes[state.pointer] + 'px';
}
const tabs = Array.from(document.querySelectorAll('[role=tab]'));
function chooseTab(active) {
  for (const tab of tabs) {
    const selected = tab === active;
    tab.setAttribute('aria-selected', selected);
    tab.tabIndex = selected ? 0 : -1;
    $(tab.getAttribute('aria-controls')).hidden = !selected;
  }
}
tabs.forEach((tab, i) => {
  tab.onclick = () => chooseTab(tab);
  tab.onkeydown = (e) => {
    if (!['ArrowRight', 'ArrowLeft'].includes(e.key)) return;
    e.preventDefault();
    const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : 2)) % 3];
    chooseTab(next);
    next.focus();
  };
});
function change(props) {
  if (props.border === 'Solid' && state.edge === 'multi') props.edge = '#9b81fa';
  Object.assign(state, props);
  layouts.clear();
  if (images.size > 24) images.clear();
  sync();
  layout();
  save();
}
function syncLesson() {
  $('slides').querySelector('span').textContent =
    'Slide ' + (lesson.index + 1) + ' of ' + lesson.slides.length;
  $('prev').disabled = lesson.index === 0;
  $('next').disabled = lesson.index === lesson.slides.length - 1;
  $('mode').querySelector('span').textContent = state.mode;
  $('sample').lastChild.textContent = lesson.practice ? 'Practice tips' : 'Try a lesson';
  $('uniform').checked = state.uniform;
  const s = slide();
  $('record').disabled = $('present').disabled = !s.text.trim() && !s.art.length && !s.game;
  for (const [id, flag] of Object.entries({
    sounds: s.marks.length || s.blend,
    pictures: s.art.length,
    games: s.game,
    notes: s.notes,
    logo: state.logo,
  }))
    $(id).classList.toggle('active', !!flag);
  const tip =
    state.mode === 'Read & Recite'
      ? 'Enter advances each reading stage.'
      : state.mode === 'Classic'
        ? 'Hover to toggle words, or press ↑ to highlight one at a time.'
        : modes[state.mode];
  $('tip').textContent =
    'Full screen starts blank. Press Space to begin. ' +
    tip +
    (s.game ? ' A reveals the answer.' : '') +
    (s.after && s.art.length ? ' P reveals pictures.' : '') +
    (lesson.slides.length > 1 ? ' → changes slides.' : '');
  if (lesson.practice && s.notes) $('tip').textContent = 'Practice • ' + s.notes;
  notifyTeacher();
}
function editText(text) {
  const s = slide(),
    old = s.text;
  let left = 0,
    end = 0;
  while (left < Math.min(old.length, text.length) && old[left] === text[left]) left++;
  while (
    end < Math.min(old.length, text.length) - left &&
    old[old.length - end - 1] === text[text.length - end - 1]
  )
    end++;
  const diff = text.length - old.length;
  s.marks = s.marks.flatMap((m) =>
    m.end <= left
      ? [m]
      : m.start >= old.length - end
        ? [{ ...m, start: m.start + diff, end: m.end + diff }]
        : [],
  );
  s.text = text;
  if (s.game?.target && !text.split(/\s+/).some((v) => norm(v) === norm(s.game.target))) {
    s.game = null;
    notice('The target word changed. Choose a new one in Game.');
  }
  layouts.delete(s);
  resetRun(true);
  sync();
  layout();
  save();
}
sentence.oninput = () => editText(sentence.value);
$('clear').onclick = () => {
  sentence.value = '';
  editText('');
  sentence.focus();
};
$('size').oninput = (e) => change({ size: Number(e.target.value) });
$('auto').onclick = () => change({ size: 100 });
$('uniform').onchange = (e) => change({ uniform: e.target.checked });
$('reset').onclick = resetView;
$('preview').onclick = () => {
  const on = $('preview').getAttribute('aria-checked') !== 'true';
  reveal = on ? boxes.length : 0;
  answer = on;
  markAll(on);
};
$('notes').onclick = () => {
  panel(
    'Teaching notes',
    '<p>Only shown in the presenter window. These stay out of your video.</p><textarea id="scriptText" placeholder="Pause here and ask…"></textarea>',
  );
  $('scriptText').value = slide().notes;
  $('scriptText').focus();
  action('Save notes', () => {
    slide().notes = $('scriptText').value;
    syncLesson();
    save();
    closePanel();
  });
};
$('mode').onclick = () => {
  panel(
    'Reading mode',
    `<p>Choose a mode for this lesson. During a presentation, use keys 1–8 to switch.</p><div id="modes" class="choiceList"></div>
 <div id="recite" class="note">
 <h3>Read &amp; Recite settings</h3>
 <label>Second outline color <input type="color" id="second"></label>
 <label>Independent reading<select id="timer">${[0, 5, 10, 15, 20, 30].map((n) => '<option value="' + n + '">' + (n ? n + ' seconds • five stars' : 'No countdown') + '</option>').join('')}</select></label>
 <label class="tick"><input type="checkbox" id="cheer">Include a “Great job!” step</label></div>`,
    true,
  );
  let selected = state.mode;
  const choose = (k) => {
    selected = k;
    for (const b of $('modes').children) b.setAttribute('aria-pressed', b.dataset.value === k);
    $('recite').hidden = k !== 'Read & Recite';
  };
  Object.entries(modes).forEach(([name, desc], i) => {
    const b = button('modes', name, '<b>' + name + '</b><span>' + desc + '</span>', () => choose(name));
    b.dataset.value = name;
  });
  choose(selected);
  $('second').value = state.second;
  $('timer').value = state.timer;
  $('cheer').checked = state.cheer;
  action('Use mode', () => {
    state.mode = selected;
    state.second = $('second').value;
    state.timer = Number($('timer').value);
    state.cheer = $('cheer').checked;
    layouts.clear();
    closePanel();
    resetView();
    sync();
    save();
  });
};
$('sounds').onclick = () => {
  const s = slide();
  let marks = structuredClone(s.marks);
  panel(
    'Phonics',
    `<p>Select letters in the sentence below. Mark one sound at a time, like <b>sh</b> in <b>ship</b>. Press S in full screen to reveal each sound.</p>
 <textarea id="phrase" aria-label="Select letters" readonly></textarea>
 <div class="inline phonics"><label>Color <input type="color" id="soundColor" value="#d53d58"></label>
 <label class="tick"><input id="line" type="checkbox">Underline</label>
 <label class="tick"><input id="dot" type="checkbox">Dot</label>
 <label class="tick"><input id="split" type="checkbox">Syllable end</label></div>
 <div class="inline bar"><button id="unmark" class="small">Clear marks</button><button id="applyMark" class="soft">[icon:plus]Mark selection</button></div>
 <div id="markedText"></div><label class="tick"><input type="checkbox" id="blend">Add curved blending lines under words</label>`,
    true,
  );
  const field = $('phrase');
  field.value = s.text;
  $('blend').checked = s.blend;
  const show = () => {
    $('markedText').replaceChildren();
    for (let i = 0; i < s.text.length; ) {
      const m = marks.find((m) => m.start === i);
      if (!m) {
        const c = String.fromCodePoint(s.text.codePointAt(i));
        $('markedText').append(c);
        i += c.length;
        continue;
      }
      const v = document.createElement('button');
      v.textContent = s.text.slice(m.start, m.end) + (m.split ? '·' : '');
      v.style.color = m.color;
      v.style.textDecoration = m.line ? 'underline' : '';
      v.title = 'Remove this sound';
      v.onclick = () => {
        marks = marks.filter((x) => x !== m);
        show();
      };
      if (m.dot) v.className = 'dotted';
      $('markedText').append(v);
      i = m.end;
    }
  };
  show();
  field.focus();
  field.setSelectionRange(sentence.selectionStart, sentence.selectionEnd);
  $('unmark').onclick = () => {
    marks = [];
    show();
  };
  $('applyMark').onclick = () => {
    const start = field.selectionStart,
      end = field.selectionEnd;
    if (start === end || /\s/.test(s.text.slice(start, end)))
      return error('Select one letter or a group within a single word.');
    $('error').textContent = '';
    marks = marks.filter((m) => m.start >= end || m.end <= start);
    marks.push({
      start,
      end,
      color: $('soundColor').value,
      line: $('line').checked,
      dot: $('dot').checked,
      split: $('split').checked,
    });
    show();
  };
  action('Done', () => {
    s.marks = marks;
    s.blend = $('blend').checked;
    slideChanged();
  });
};
function slideChanged() {
  layouts.delete(slide());
  closePanel();
  resetView();
  sync();
  save();
}
$('games').onclick = () => {
  const s = slide(),
    g = s.game;
  panel(
    'Reading game',
    `<p>Press A in full screen to show or hide the answer.</p>
 <label>Activity<select id="gameType">${opt(gameTypes, g?.kind)}</select></label>
 <label id="targetLabel">Target word<select id="target">${opt([...new Set(s.text.split(/\s+/).map(norm).filter(Boolean))], g?.target)}</select></label>
 <label id="questionLabel">Question<input id="question" placeholder="Where did Sam go?" maxlength="100"></label>
 <div id="answerFields"><p>Choose the correct answer with the circle next to it. Leave unused choices empty.</p>
 ${[0, 1, 2, 3].map((i) => `<div class="inline answer"><input type="radio" name="correct" value="${i}" aria-label="Correct answer ${i + 1}" ${(g?.correct || 0) === i ? 'checked' : ''}><input id="a${i}" placeholder="Choice ${i + 1}" maxlength="90"></div>`).join('')}</div>`,
  );
  $('question').value = g?.question || '';
  for (let i = 0; i < 4; i++) $('a' + i).value = g?.answers[i] || '';
  const update = () => {
    const kind = $('gameType').value;
    $('targetLabel').hidden = !['Missing word', 'Find a word'].includes(kind);
    $('questionLabel').hidden = !$('targetLabel').hidden;
    $('answerFields').hidden = kind === 'Find a word';
    for (const radio of document.querySelectorAll('[name=correct]')) radio.hidden = kind === 'Missing word';
    $('answerFields').querySelector('p').textContent =
      kind === 'Missing word'
        ? 'The target word is filled in. Add optional wrong answers below.'
        : 'Choose the correct answer with the circle next to it. Leave unused choices empty.';
    if (kind === 'Missing word') {
      $('a0').value = $('target').value;
      $('a0').readOnly = true;
      document.querySelector('[name=correct]').checked = true;
    } else $('a0').readOnly = false;
  };
  $('gameType').onchange = () => {
    for (let i = 0; i < 4; i++) $('a' + i).value = '';
    $('question').value = $('gameType').value === 'Choose a sentence' ? 'Which sentence is correct?' : '';
    update();
  };
  $('target').onchange = update;
  if (g?.kind === 'Missing word') {
    const x = g.answers.filter((_, i) => i !== g.correct);
    for (let i = 1; i < 4; i++) $('a' + i).value = x[i - 1] || '';
  }
  update();
  if (g)
    action(
      'Remove game',
      () => {
        s.game = null;
        slideChanged();
      },
      'soft',
    );
  action('Save game', () => {
    const kind = $('gameType').value,
      target = $('targetLabel').hidden ? '' : $('target').value,
      question = $('questionLabel').hidden ? '' : $('question').value.trim();
    if (!target && !$('targetLabel').hidden) return error('First write a sentence with a word to find.');
    if (!question && kind === 'Comprehension') return error('Add a question about this story.');
    const vals = [0, 1, 2, 3].map((i) => $('a' + i).value.trim());
    const right = Number(document.querySelector('[name=correct]:checked').value);
    const answers = $('answerFields').hidden ? [] : vals.filter(Boolean);
    let correct = 0;
    if (kind === 'Missing word') {
      if (answers.length === 1) answers.length = 0;
      else {
        correct = Math.floor(answers.length / 2);
        answers.splice(correct, 0, answers.shift());
      }
    } else if (kind !== 'Find a word') {
      if (answers.length < 2 || !vals[right])
        return error('Enter at least two choices and select a correct answer.');
      correct = vals.slice(0, right).filter(Boolean).length;
    }
    s.game = { kind, question, target, answers, correct };
    slideChanged();
  });
};
async function readArt(file) {
  if (!/^image\/(png|webp|jpeg)$/.test(file.type)) throw Error('Choose a PNG, JPEG or WebP picture.');
  const bmp = await createImageBitmap(file),
    scale = Math.min(1, 1500 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * scale));
  c.height = Math.max(1, Math.round(bmp.height * scale));
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c.toDataURL('image/webp', 0.94);
}
function artwork(brand) {
  let art = brand ? (state.logo ? [state.logo] : []) : [...slide().art];
  panel(
    brand ? 'Logo & branding' : 'Slide pictures',
    `
 <p>${brand ? 'Add a logo to every slide, or use the Teacher Stephie name.' : 'Add up to four pictures. They stay in your browser and lesson exports.'}</p>
 <div class="inline bar"><label class="soft upload">[icon:upload]Upload ${brand ? 'logo' : 'pictures'}<input type="file" id="upload" hidden accept="image/png,image/jpeg,image/webp" ${brand ? '' : 'multiple'}></label>
 ${brand ? '<button id="wordmark" class="soft">Use channel name</button>' : ''}</div>
 <div id="gallery"></div>
 ${
   brand
     ? `<label>Position<select id="position">${opt(['Top left', 'Top right', 'Bottom left', 'Bottom right'], state.corner)}</select></label>
 <label>Logo size<input type="range" id="logoSize" min="80" max="320" value="${state.logoSize}"></label>`
     : `<label>Position<select id="position">${opt(artLayouts, slide().layout)}</select></label>
 <label class="tick"><input type="checkbox" id="after" ${slide().after ? 'checked' : ''}>Keep hidden until I press P</label>`
 }`,
  );
  const show = () => {
    $('gallery').replaceChildren();
    art.forEach((src, i) => {
      const b = button(
        'gallery',
        'Remove picture ' + (i + 1),
        src === 'brand' ? 'Teacher Stephie ×' : '<img alt="Selected picture"> ×',
        () => {
          art.splice(i, 1);
          show();
        },
      );
      if (src !== 'brand') b.firstChild.src = src;
    });
  };
  show();
  if (brand)
    $('wordmark').onclick = () => {
      art = ['brand'];
      show();
    };
  const done = action('Done', () => {
    if (brand) {
      change({ logo: art[0] || '', corner: $('position').value, logoSize: Number($('logoSize').value) });
      closePanel();
    } else {
      Object.assign(slide(), { art, layout: $('position').value, after: $('after').checked && !!art.length });
      slideChanged();
    }
  });
  $('upload').onchange = async (e) => {
    const files = [...e.target.files];
    if (!files.length) return;
    if (!brand && files.length + art.length > 4) return error('Choose up to four pictures per slide.');
    done.disabled = true;
    const gallery = $('gallery');
    try {
      const all = await Promise.all(files.map(readArt));
      if (gallery !== $('gallery')) return;
      art = brand ? all : [...art, ...all];
      show();
      $('error').textContent = '';
    } catch {
      error('Could not load the picture. Try a PNG, JPEG or WebP file.');
    } finally {
      done.disabled = false;
      e.target.value = '';
    }
  };
}
$('pictures').onclick = () => artwork(false);
$('logo').onclick = () => artwork(true);
function templates() {
  panel(
    'Lesson templates',
    `<p>Choose a look for every slide. Your sentences and activities stay in place.</p>
 <div id="presetList" class="choiceList"></div>
 <div class="inline bar"><input id="templateName" placeholder="Name this look" maxlength="50"><button id="newPreset" class="soft">Save current look</button></div>`,
    true,
  );
  for (const [id, item] of [...presets, ...builtin.map((t) => [null, t])]) {
    const b = button(
      'presetList',
      item.name,
      `<span class="mini">Aa</span><b>${escapeHTML(item.name)}</b>`,
      () => {
        change(item.style);
        closePanel();
      },
    );
    const sample = b.firstChild;
    sample.style.background = item.style.bg;
    sample.style.fontFamily = item.style.font;
    sample.style.color = item.style.ink;
    if (id) {
      const row = document.createElement('div');
      row.className = 'inline';
      row.id = id;
      $('presetList').append(row);
      row.append(b);
      button(id, 'Remove template', '[icon:trash-2]', () => {
        if (confirm('Remove this saved template?')) {
          presets.delete(id);
          storeItem(id);
          templates();
        }
      });
    }
  }
  $('newPreset').onclick = () => {
    const name = $('templateName').value.trim();
    if (!name) return error('Give your template a name.');
    const id = 'preset:' + newId(),
      { mode, timer, cheer, ...style } = state,
      item = { name, style };
    presets.set(id, item);
    storeItem(id, item);
    templates();
  };
}
$('templates').onclick = templates;
