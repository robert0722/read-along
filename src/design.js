'use strict';
const $ = (id) => document.getElementById(id),
  svgNS = 'http://www.w3.org/2000/svg';
const icons = { check: '[icon:check]', plus: '[icon:plus]' };
const themes = [
  ['Sunshine', '#fff6d8', '#29284e', '#ff9348'],
  ['Blue sky', '#dcf1ff', '#194b9c', '#ffffff'],
  ['Meadow', '#def8e8', '#09634f', '#ffca43'],
  ['Lilac', '#eee4ff', '#6435a9', '#ff96cf'],
  ['Midnight', '#2c2b56', '#fff9e7', '#f26ba3'],
];
const inks = ['#29284e', '#ffffff', '#15161e', '#f34d67', '#ff9348', '#ffca43', '#24b992', '#407cf4'];
const rainbow = ['#ffbe32', '#ff7885', '#56b6f8', '#9b81fa', '#46cda2', '#ff9146'];
const palettes = {
  bg: [
    '#ffffff',
    '#fff6d8',
    '#ffe7d4',
    '#ffdfeb',
    '#eee4ff',
    '#dcf1ff',
    '#def8e8',
    '#2c2b56',
    '#ffce46',
    '#ff9758',
    '#ff728d',
    '#ab8afa',
    '#58bafa',
    '#42d7c4',
    '#9bde69',
    '#e8e8ec',
    '#191928',
  ],
  ink: inks,
  outline: ['#ff9348', '#ffca43', '#f34d67', '#a16afa', '#407cf4', '#24b992', '#29284e', '#ffffff'],
  edge: ['multi', '#ffbe32', '#ff7885', '#9b81fa', '#56b6f8', '#46cda2', '#29284e', '#ffffff'],
};
const fonts = { Fredoka: 560, Nunito: 830, Andika: 700, Literata: 700 };
const styles = ['None', 'Solid', 'Rainbow', 'Dots', 'Stars', 'Crayons', 'Scallops', 'Dashes'];
const cursors = {
  Hand: `<svg viewBox="0 0 100 110" xmlns="${svgNS}"><g stroke="#202036" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"><path fill="white" d="M31 88C25 82 22 75 15 66L5 54C-1 46 8 37 16 42L30 54V12C30 -1 48 -1 48 12V33C49 23 65 23 65 35V39C66 29 81 30 81 42V46C84 38 97 41 96 52L94 69Q93 79 83 89Z"/><path fill="#e1dcff" d="M32 87Q57 83 83 87Q89 97 83 104Q58 109 32 104Q26 95 32 87Z"/><path d="M48 31V43M65 36V46M81 41V50" fill="none"/></g></svg>`,
  Arrow: `<svg viewBox="0 0 100 110" xmlns="${svgNS}"><path fill="white" stroke="#202036" stroke-width="6" stroke-linejoin="round" d="M5 5L94 59L56 65L79 96L61 107L39 74L15 101Z"/></svg>`,
};
const pointerSizes = { Medium: 68, Large: 96, 'Extra large': 130 };
const defaults = {
  sentence: 'The cat is big.',
  bg: themes[0][1],
  ink: themes[0][2],
  outline: themes[0][3],
  border: 'Stars',
  edge: 'multi',
  font: 'Fredoka',
  size: 100,
  thickness: 'Medium',
  pointer: 'Hand',
  pointerSize: 'Large',
};
function star() {
  return '<path d="M-6-40Q0-56 7-40L17-20L40-17Q56-15 44-3L27 13L31 36Q34 52 20 44L0 33L-21 44Q-35 51-31 36L-27 13L-44-4Q-55-16-40-17L-17-20Z"/>';
}
function border(style, edge, mini = false) {
  const w = mini ? 112 : 1600,
    h = mini ? 68 : 900;
  const multi = edge === 'multi',
    color = (i) => (multi ? rainbow[i % 6] : edge);
  const main = multi ? '#9474f8' : edge;
  let s = '';
  const rect = (inset, r, width, c, attrs = '') =>
    `<rect x="${inset}" y="${inset}" width="${w - 2 * inset}" height="${h - 2 * inset}" rx="${r}" fill="none" stroke="${c}" stroke-width="${width}" ${attrs}/>`;
  if (style === 'None')
    return mini
      ? rect(3, 11, 3, '#a9abbc', 'stroke-dasharray="8 8"') +
          '<path d="M47 44L65 24" stroke="#a9abbc" stroke-width="4" stroke-linecap="round"/>'
      : '';
  if (style === 'Solid') return rect(mini ? 4 : 22, mini ? 12 : 55, mini ? 8 : 29, main);
  if (style === 'Rainbow') {
    const band = mini ? 3.3 : 9;
    return ['#ff7878', '#ff9d44', '#ffda50', '#56d99d', '#51b4ff', '#a18bfa']
      .map((c, i) => rect((i + 0.5) * band, (7 - i) * band, band + 0.6, c))
      .join('');
  }
  // Traverse the perimeter clockwise without repeating the corners.
  const inset = style === 'Scallops' ? 0 : mini ? 6 : style === 'Crayons' ? 36 : 50;
  const counts = { Stars: [13, 7], Crayons: [10, 5], Dots: [24, 13], Scallops: [16, 9], Dashes: [16, 9] };
  let [nx, ny] = counts[style];
  if (mini)
    [nx, ny] = style === 'Dots' ? [7, 4] : style === 'Stars' ? [4, 2] : style === 'Crayons' ? [3, 2] : [6, 3];
  let n = 0;
  for (let side = 0; side < 4; side++) {
    const span = side % 2 ? ny : nx,
      step = ((side % 2 ? h : w) - 2 * inset) / span;
    const x = [inset, w - inset, w - inset, inset][side],
      y = [inset, inset, h - inset, h - inset][side];
    s += `<g transform="translate(${x} ${y}) rotate(${side * 90})">`;
    for (let j = 0; j < span; j++, n++) {
      const c = color((n * 5 + side * 2) % 6);
      const pos = step * j;
      if (style === 'Stars') {
        const size = mini ? 16 : !j ? 78 : [60, 68, 48, 70, 52, 65, 58][n % 7];
        const rotation = [-16, 12, -7, 22, -12, 4, -20][n % 7];
        s += `<g fill="${c}" transform="translate(${pos} ${mini || !j ? 0 : [4, -6, 6, -7][n % 4]}) rotate(${rotation}) scale(${size / 100})">${star()}</g>`;
        if (!mini) {
          const a = pos + step * 0.49,
            b = [18, -15, 7, -8][n % 4];
          s +=
            n % 3 === 0
              ? `<path fill="${color(n + 2)}" transform="translate(${a} ${b})" d="M0-18Q3-3 15 0Q3 3 0 18Q-3 3-15 0Q-3-3 0-18Z"/>`
              : `<circle cx="${a}" cy="${b}" r="${n % 2 ? 8 : 10}" fill="${color(n + 2)}"/>`;
        }
      } else if (style === 'Crayons') {
        const scale = (step * 0.86) / 134;
        s += `<g fill="${c}" transform="translate(${pos + step / 2} 0) rotate(${n % 2 ? 4 : -4}) scale(${scale})">
     <path d="M-62-17H39L68-3Q73 0 68 3L39 17H-62Q-67 17-67 12V-12Q-67-17-62-17Z"/>
     <path fill="#fff" opacity=".42" d="M-53-17H33V17H-53Z"/>
     <path stroke="black" stroke-opacity=".5" stroke-width="4" d="M-47-17V17M26-17V17"/>
     <ellipse cx="-10" rx="22" ry="10"/></g>`;
      } else if (style === 'Dashes') {
        s += `<path stroke="${c}" d="M${pos + step * 0.23} 0h${step * 0.54}" stroke-width="${mini ? 6 : 26}" stroke-linecap="round"/>`;
      } else
        s += `<circle cx="${pos}" cy="0" r="${style === 'Scallops' ? step * 0.53 : mini ? 5.6 : 17}" fill="${c}"/>`;
    }
    s += '</g>';
  }
  return s;
}
const vector = (path) =>
  `<svg xmlns="${svgNS}" viewBox="0 0 100 110" stroke="#24233f" stroke-width="4" stroke-linejoin="round">${path}</svg>`;
Object.assign(cursors, {
  Pencil: vector(
    '<path fill="#ffe0ba" d="M4 4L35 19L19 35Z"/><path fill="#ffc331" d="M35 18L87 70L70 87L18 35Z"/><path d="M27 28L77 78" stroke="#f09322"/><path fill="#ff8198" d="M87 70L97 80L80 97L70 87Z"/><path d="M4 4L15 9L9 15Z" fill="#24233f"/>',
  ),
  Wand: vector(
    '<path stroke="#252242" stroke-width="17" stroke-linecap="round" d="M27 29L89 98"/><path stroke="#ae83ff" stroke-width="9" stroke-linecap="round" d="M27 29L89 98"/><path fill="#ffd453" d="M29 3L38 20L58 23L43 37L47 56L29 47L11 56L14 37L2 23L21 20Z"/><path fill="#ff9d58" stroke="none" d="M72 7Q74 18 85 20Q74 22 72 33Q70 22 59 20Q70 18 72 7Z"/>',
  ),
  Pointer: vector(
    '<path stroke-width="10" stroke-linecap="round" d="M15 16L87 98"/><path stroke="#fff" d="M15 16L87 98"/><path stroke-width="16" stroke-linecap="round" d="M64 72L87 98"/><circle fill="#ff5262" cx="15" cy="16" r="12"/>',
  ),
  Underline: vector(
    '<path stroke="#f45865" stroke-width="10" stroke-linecap="round" d="M8 70 Q48 62 92 70"/>',
  ),
  Ball: vector(
    '<circle fill="#fb526b" cx="50" cy="53" r="25"/><circle cx="43" cy="45" r="7" fill="#fff" stroke="none"/>',
  ),
  Invisible: vector(
    '<path fill="white" stroke="#73728c" d="M13 18L86 60L53 63L70 91L55 98L38 70L21 89Z"/><path stroke="#f36c7d" stroke-width="8" d="M8 94L92 10"/>',
  ),
});
const modes = {
  Classic: 'Touch a word to toggle its outline. Leave and return to toggle it again.',
  'Follow along': 'Outline one word at a time as you move the pointer.',
  Progressive: 'Keep each word outlined as you read. Press R to start over.',
  'Word reveal': 'Press ↓ to show one word at a time. Press Page Up to go back.',
  Spotlight: 'Focus on one word while the rest of the sentence fades.',
  Independent: 'Hide the pointer and outlines for a quiet read.',
  'Fill in the blank': 'Hide the word selected in Game, or the last word. Press A to reveal.',
  'Read & Recite': 'Press Enter for each step. Listen, read together, try alone, then celebrate.',
};
const builtin = [
  ['Teacher Stephie Classic', '#fff6d8', '#29284e', '#ff9348', 'Stars', 'Fredoka'],
  ['Sight Word Stories', '#dcf1ff', '#153a79', '#ffa347', 'Rainbow', 'Nunito'],
  ['Phonics Practice', '#ffffff', '#202442', '#78bdff', 'None', 'Andika'],
  ['Read & Recite', '#fff5ba', '#303258', '#34ceb1', 'Crayons', 'Fredoka'],
  ['Storybook', '#fff0e6', '#5e3062', '#f99980', 'Scallops', 'Literata'],
  ['Chalkboard', '#174b45', '#fffde3', '#f99b85', 'Solid', 'Andika', '#9fd5ba'],
  ['Christmas', '#f7fffa', '#135641', '#ff8188', 'Stars', 'Fredoka', '#ee454b'],
  ['Halloween', '#fff0d5', '#312244', '#ffa344', 'Dots', 'Fredoka', '#ff9048'],
  ['Easter', '#fcf1ff', '#72478d', '#ffb469', 'Scallops', 'Nunito', '#b89bff'],
  ['Valentine’s Day', '#ffebf0', '#8f1947', '#ffaabe', 'Dashes', 'Fredoka', '#ee6594'],
].map(([name, bg, ink, outline, border, font, edge = 'multi']) => ({
  name,
  style: { bg, ink, outline, border, font, edge },
}));
Object.assign(defaults, {
  uniform: false,
  logo: '',
  corner: 'Bottom right',
  logoSize: 145,
  second: '#29bb9c',
  timer: 0,
  cheer: true,
  mode: 'Classic',
});
const gameTypes = ['Missing word', 'Choose a sentence', 'Find a word', 'Comprehension'];
const artLayouts = ['Above', 'Below', 'Left', 'Right'];
const newSlide = (text = '') => ({
  text,
  notes: '',
  marks: [],
  blend: false,
  art: [],
  layout: 'Above',
  after: false,
  game: null,
});
const newId = () => crypto.randomUUID();
const newLesson = (name = 'My lesson', slides = [newSlide('')]) => ({
  id: newId(),
  name,
  folder: '',
  style: { ...defaults },
  slides,
  index: 0,
});
delete defaults.sentence;
const escapeHTML = (v) =>
  String(v).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const opt = (list, current) =>
  list.map((v) => `<option ${v === current ? 'selected' : ''}>${escapeHTML(v)}</option>`).join('');
const colorOK = (c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);
let lesson = newLesson('My first lesson', [newSlide('The cat is big.')]),
  state = lesson.style;
const slide = () => lesson.slides[lesson.index];
const sentence = $('sentence'),
  stage = $('stage'),
  board = $('board'),
  canvas = $('scene'),
  modal = $('modal');
let presenting = false,
  mode = 'Classic',
  visible = true,
  phase = 0,
  marked = new Set(),
  inside = -1,
  wordAt = -1,
  reveal = 0,
  soundAt = -1,
  answer = false,
  picture = false,
  celebrate = false,
  count = 0;
let point = null,
  teacherWindow = null,
  recording = null,
  recordPending = false,
  framePending = false,
  anim = null;
