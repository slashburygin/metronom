// Formula reference (no upstream code copied): tonaljs/tonal, commit
// e555422aef910daa87cb924028f71f0a013f3ed7, packages/scale-type/data.ts:5,11,40.
// Tonal is a reference only; the app has no runtime dependency on it.
// Note spelling follows the supplied chart, with G♯ minor (relative to B)
// instead of mixing A♭ and G♯ minor spellings in its final row.
const ROWS = [
  ['C D E G A', 'A C D E G', 'E♭'],
  ['D♭ E♭ F A♭ B♭', 'B♭ D♭ E♭ F A♭', 'E'],
  ['D E F♯ A B', 'B D E F♯ A', 'F'],
  ['E♭ F G B♭ C', 'C E♭ F G B♭', 'G♭'],
  ['E F♯ G♯ B C♯', 'C♯ E F♯ G♯ B', 'G'],
  ['F G A C D', 'D F G A C', 'A♭'],
  ['G♭ A♭ B♭ D♭ E♭', 'E♭ G♭ A♭ B♭ D♭', 'A'],
  ['G A B D E', 'E G A B D', 'B♭'],
  ['A♭ B♭ C E♭ F', 'F A♭ B♭ C E♭', 'B'],
  ['A B C♯ E F♯', 'F♯ A B C♯ E', 'C'],
  ['B♭ C D F G', 'G B♭ C D F', 'D♭'],
  ['B C♯ D♯ F♯ G♯', 'G♯ B C♯ D♯ F♯', 'D'],
];
const CIRCLE = [
  ['C', 'Am', '0'], ['G', 'Em', '1♯'], ['D', 'Bm', '2♯'],
  ['A', 'F♯m', '3♯'], ['E', 'C♯m', '4♯'], ['B / C♭', 'G♯m / A♭m', '5♯ / 7♭'],
  ['F♯ / G♭', 'D♯m / E♭m', '6♯ / 6♭'], ['D♭ / C♯', 'B♭m / A♯m', '5♭ / 7♯'],
  ['A♭', 'Fm', '4♭'], ['E♭', 'Cm', '3♭'], ['B♭', 'Gm', '2♭'], ['F', 'Dm', '1♭'],
];
const el = (tag, text = '', className = '') => {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
};
function pentatonics(ru) {
  const wrap = el('div', '', 'theory-table-wrap');
  wrap.tabIndex = 0;
  const table = el('table', '', 'theory-table');
  const caption = el('caption', ru
    ? 'В каждой строке — мажорная и параллельная минорная пентатоники. Нота в скобках добавляет блюзовый звук.'
    : 'Each row pairs major and relative minor pentatonics. Add the note in parentheses for the minor blues scale.');
  const head = el('thead'), row = el('tr');
  for (const [title, formula] of [[ru ? 'Мажор' : 'Major', '1 · 2 · 3 · 5 · 6'],
    [ru ? 'Минор / блюз' : 'Minor / blues', '1 · ♭3 · 4 · (♭5) · 5 · ♭7']]) {
    const th = el('th', title); th.scope = 'col';
    th.append(el('small', formula)); row.append(th);
  }
  head.append(row);
  const body = el('tbody');
  for (const [major, minor, blue] of ROWS) {
    const tr = el('tr');
    for (const [notes, blues] of [[major, false], [minor, true]]) {
      const td = el('td');
      notes.split(' ').forEach((note, index) => {
        if (blues && index === 3) td.append(el('span', `(${blue})`, 'blue-note'));
        td.append(el(index === 0 ? 'strong' : 'span', note));
      });
      tr.append(td);
    }
    body.append(tr);
  }
  table.append(caption, head, body); wrap.append(table);
  return wrap;
}
function circle(ru) {
  const root = el('div');
  root.append(el('p', ru ? 'По часовой стрелке — квинты → · Против — кварты ←'
    : 'Clockwise: fifths → · Counterclockwise: fourths ←', 'theory-hint'));
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 640 640');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', ru ? 'Круг тональностей: мажор снаружи, параллельный минор внутри, число знаков у ключа.'
    : 'Circle of keys: major outside, relative minor inside, number of key signature accidentals.');
  const node = (tag, attrs, text) => {
    const n = document.createElementNS(svg.namespaceURI, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (text) n.textContent = text;
    svg.append(n);
  };
  node('circle', { cx: 320, cy: 320, r: 265, class: 'theory-ring' });
  node('circle', { cx: 320, cy: 320, r: 196, class: 'theory-ring theory-ring--minor' });
  CIRCLE.forEach(([major, minor, signs], index) => {
    const angle = index * Math.PI / 6 - Math.PI / 2;
    for (const [text, radius, cls] of [[major, 265, 'circle-major'], [minor, 196, 'circle-minor'], [signs, 143, 'circle-signs']]) {
      node('text', { x: 320 + Math.cos(angle) * radius, y: 320 + Math.sin(angle) * radius,
        'text-anchor': 'middle', 'dominant-baseline': 'central', class: cls }, text);
    }
  });
  node('text', { x: 320, y: 308, 'text-anchor': 'middle', class: 'circle-center' }, ru ? 'Мажор · минор' : 'Major · minor');
  node('text', { x: 320, y: 337, 'text-anchor': 'middle', class: 'circle-signs' }, ru ? 'Знаки у ключа' : 'Key signatures');
  root.append(svg, el('p', ru ? 'Соседние тональности отличаются одним знаком. Тональности на одном радиусе — параллельные: у них одинаковые знаки у ключа. Через / указаны энгармонические варианты.'
    : 'Adjacent keys differ by one accidental. Keys on the same radius are relative major and minor, sharing a key signature. A slash separates enharmonic alternatives.', 'theory-hint'));
  return root;
}
export function openTheoryReference(kind, lang = 'ru') {
  const ru = lang === 'ru', isCircle = kind === 'circle';
  const dialog = el('dialog', '', 'theory-reference');
  const heading = el('div', '', 'theory-heading');
  const title = el('h2', isCircle ? (ru ? 'Кварто-квинтовый круг' : 'Circle of fifths')
    : (ru ? 'Пентатоники и блюзовые гаммы' : 'Pentatonic & blues scales'));
  title.id = 'theory-reference-title';
  dialog.setAttribute('aria-labelledby', title.id);
  const close = el('button', ru ? 'Закрыть' : 'Close', 'btn btn--secondary');
  close.type = 'button'; close.autofocus = true;
  close.addEventListener('click', () => dialog.close());
  heading.append(title, close);
  dialog.append(heading, isCircle ? circle(ru) : pentatonics(ru));
  dialog.addEventListener('close', () => dialog.remove());
  // Keep the app's practice/focus shortcuts from consuming Escape in this modal.
  dialog.addEventListener('keydown', event => event.stopPropagation());
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}
