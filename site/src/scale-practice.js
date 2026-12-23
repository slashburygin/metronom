import { createChordModeMaterial } from './chord-mode-exercises.js';
import { createPentatonicMaterial } from './pentatonic-exercises.js';
import { parseChord } from './chords.js';
import { openChordReference } from './chord-reference-ui.js';
import { createTaskHelp } from './practice-help.js';
import { SCALE_TYPES, keysFor, randomScaleKey, scaleHarmony } from './harmony.js';
import { createPracticePlayer } from './practice-player.js';

const COPY = {
  ru: {
    key: 'Исходная тоника (концерт)', scaleType: 'Гамма', randomKey: 'Случайная тоника', types: ['Мажор', 'Минор натуральный', 'Минор гармонический', 'Минор мелодический (джаз)'], steps: ['Гамма', 'Аккорды', 'ii–V–I', 'Импровизация', 'Пентатоника'],
    times: ['5 мин', '7 мин', '5 мин', '13 мин', '10 мин'],
    help: 'Учебные таблицы указаны в исходной концертной тональности; в сетке аккомпанемента отображается выбранная партия инструмента. Буквы: C — до, D — ре, E — ми, F — фа, G — соль, A — ля, B — си. ♯♯ — дубль-диез.',
    tasks: [
      ['Спойте гамму, затем сыграйте вверх и вниз в удобном регистре.', 'Начните с каждой ступени. Затем играйте терциями: 1–3, 2–4, 3–5…', 'Придумайте короткий ритм и сыграйте его на трёх соседних нотах.'],
      ['Сыграйте арпеджио каждой ступени: 1–3–5–7 и обратно.', 'Повторите с терции, квинты и септимы: 3–5–7–1, 5–7–1–3, 7–1–3–5. Поднимайте ноты в следующую октаву по необходимости.', 'Назовите и спойте терцию и септиму каждого аккорда, затем проверьте на инструменте.'],
      ['Играйте по одному такту на аккорд в размере 4/4. Повторите тонику ещё один такт: получится цикл из четырёх тактов.', 'Сначала сыграйте каждую опорную линию длинными нотами. Сохраняйте общие звуки и ведите остальные к ближайшей ноте.', 'Соедините опорные ноты двумя-тремя звуками гаммы. Затем сыграйте арпеджио без остановки на границах аккордов.'],
      ['3 мин: импровизируйте на ii–V–I только звуками аккордов. Один аккорд на такт, тоника — два такта.', '5 мин: добавьте проходящие ноты гаммы. Повторяйте короткий мотив, меняйте ритм и оставляйте паузы.', '5 мин: снимите короткую фразу на слух или запишите своё соло. Спойте фразу и найдите её опорные аккордовые звуки.'],
    ],
    tones: 'Опорные линии: терции и септимы', criterion: 'Готово, когда можете сыграть без остановок, услышать смену аккордов и закончить фразу на аккордовом звуке.',
    tempo: 'Установить 60 BPM', tempoDone: 'Темп установлен: 60 BPM', previous: 'Назад', next: 'Далее', done: 'Шаг освоен', finish: 'Повторить цикл', formula: 'Ступень · аккорд · звуки 1–3–5–7',
  },
  en: {
    key: 'Source tonic (concert)', scaleType: 'Scale', randomKey: 'Random tonic', types: ['Major', 'Natural minor', 'Harmonic minor', 'Melodic minor (jazz)'], steps: ['Scale', 'Chords', 'ii–V–I', 'Improvisation', 'Pentatonic'],
    times: ['5 min', '7 min', '5 min', '13 min', '10 min'],
    help: 'Study tables use the original concert key; the backing chart shows the selected instrument part. B means B natural; ♭ = flat, ♯ = sharp, ♯♯ = double sharp.',
    tasks: [
      ['Sing the scale, then play up and down in a comfortable register.', 'Start on each degree. Then play thirds: 1–3, 2–4, 3–5…', 'Invent a short rhythm and play it using three neighbouring notes.'],
      ['Play each diatonic arpeggio: 1–3–5–7, then descend.', 'Start on the third, fifth and seventh: 3–5–7–1, 5–7–1–3, 7–1–3–5. Raise notes an octave as needed.', 'Name and sing the third and seventh of each chord, then check on your instrument.'],
      ['Play one bar per chord in 4/4. Hold the tonic for an extra bar to make a four-bar loop.', 'Play each guide-tone line in long notes. Keep common tones and move to the nearest next note.', 'Connect guide tones with two or three scale notes. Then play arpeggios without stopping at chord changes.'],
      ['3 min: improvise on ii–V–I using chord tones only. One bar per chord, two bars on the tonic.', '5 min: add passing scale notes. Repeat a short motif, vary its rhythm and leave space.', '5 min: learn a short phrase by ear or record your solo. Sing a phrase and identify its target chord tones.'],
    ],
    tones: 'Guide-tone lines: thirds and sevenths', criterion: 'Move on when you can play without stopping, hear the changes and resolve a phrase to a chord tone.',
    tempo: 'Set 60 BPM', tempoDone: 'Tempo set: 60 BPM', previous: 'Back', next: 'Next', done: 'Step mastered', finish: 'Repeat cycle', formula: 'Degree · chord · tones 1–3–5–7',
  },
};

const CHORD_NAMES = {
  maj7: ['большой мажорный септаккорд', 'major seventh chord'],
  m7: ['малый минорный септаккорд', 'minor seventh chord'],
  '7': ['доминантсептаккорд', 'dominant seventh chord'],
  m7b5: ['полууменьшённый септаккорд', 'half-diminished seventh chord'],
  'm(maj7)': ['большой минорный септаккорд', 'minor major seventh chord'],
  augmaj7: ['увеличенный септаккорд с большой септимой', 'augmented major seventh chord'],
  dim7: ['уменьшённый септаккорд', 'diminished seventh chord'],
};
function chordName(symbol, lang) {
  const { root, quality } = parseChord(symbol);
  const tonic = lang === 'ru'
    ? root.replace(/[A-G]/, letter => ({ C: 'до', D: 'ре', E: 'ми', F: 'фа', G: 'соль', A: 'ля', B: 'си' })[letter])
      .replaceAll('♯', '-диез').replaceAll('♭', '-бемоль')
    : root;
  return `${tonic} — ${CHORD_NAMES[quality][lang === 'ru' ? 0 : 1]}`;
}

export function initScalePractice(getLang, onTempo, playback) {
  const root = document.getElementById('scale-practice');
  const backing = createPracticePlayer({ ...playback, getLang, onTempo });
  let key = 'C';
  let type = 'major';
  let step = 0;
  let modeDegree = 0;
  let mastered = {};
  try {
    const saved = JSON.parse(localStorage.getItem('metronome-scale-practice'));
    if (Number.isInteger(saved?.modeDegree) && saved.modeDegree >= 0 && saved.modeDegree < 7) modeDegree = saved.modeDegree;
    if (SCALE_TYPES.includes(saved?.type)) type = saved.type;
    if (saved && keysFor(type).includes(saved.key)) key = saved.key;
    if (saved?.mastered && typeof saved.mastered === 'object') mastered = saved.mastered;
  } catch { /* Use defaults when storage is unavailable. */ }
  function save() {
    try { localStorage.setItem('metronome-scale-practice', JSON.stringify({ key, type, mastered, modeDegree })); } catch {}
  }
  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }
  function render() {
    const s = COPY[getLang()];
    const harmony = scaleHarmony(key, type);
    const progressKey = (index) => type === 'major' ? `${key}:${index}` : `${type}:${key}:${index}`;
    const stepNames = [...s.steps];
    stepNames[2] = harmony.progressionLabel;
    root.replaceChildren();
    const toolbar = element('div', '', 'scale-toolbar');
    const label = element('label', s.key);
    const select = element('select');
    for (const value of keysFor(type)) {
      const option = element('option', value);
      option.value = value;
      option.selected = key === value;
      select.append(option);
    }
    label.append(select);
    select.addEventListener('change', () => { key = select.value; save(); render(); root.querySelector('select').focus(); });
    const randomKey = element('button', s.randomKey, 'btn btn--secondary');
    randomKey.id = 'scale-random-key';
    randomKey.type = 'button';
    randomKey.addEventListener('click', () => {
      key = randomScaleKey(type, key);
      save(); render(); root.querySelector('#scale-random-key').focus();
    });
    const tempo = element('button', s.tempo, 'btn btn--secondary');
    tempo.addEventListener('click', () => { onTempo(60); tempo.textContent = s.tempoDone; });
    const typeLabel = element('label', s.scaleType);
    const typeSelect = element('select');
    typeSelect.id = 'scale-type';
    SCALE_TYPES.forEach((value, index) => {
      const option = element('option', s.types[index]);
      option.value = value;
      option.selected = type === value;
      typeSelect.append(option);
    });
    typeSelect.addEventListener('change', () => {
      const pitch = keysFor(type).indexOf(key);
      type = typeSelect.value;
      key = keysFor(type)[pitch];
      save(); render(); root.querySelector('#scale-type').focus();
    });
    typeLabel.append(typeSelect);
    select.id = 'scale-root';
    toolbar.append(label, typeLabel, randomKey, tempo);
    const steps = element('div', '', 'scale-steps');
    steps.setAttribute('role', 'group');
    steps.setAttribute('aria-label', getLang() === 'ru' ? 'Шаг занятия' : 'Practice step');
    stepNames.forEach((name, index) => {
      const button = element('button', `${index + 1}. ${name}${mastered[progressKey(index)] === true ? ' ✓' : ''}`, 'btn btn--secondary');
      button.setAttribute('aria-pressed', index === step);
      button.addEventListener('click', () => { step = index; render(); root.querySelectorAll('.scale-steps button')[index].focus(); });
      steps.append(button);
    });
    const heading = element('h3', `${stepNames[step]} · ${s.times[step]}`);
    const score = element('div', '', 'scale-material');
    function appendChordModePlan() {
      const modeLabel = element('label', getLang() === 'ru' ? 'Аккорд / лад от ступени гаммы' : 'Chord / mode from scale degree');
      const modeSelect = element('select'); modeSelect.id = 'chord-mode-degree';
      const modeNames = getLang() === 'ru'
        ? ['Ионийский', 'Дорийский', 'Фригийский', 'Лидийский', 'Миксолидийский', 'Эолийский', 'Локрийский']
        : ['Ionian', 'Dorian', 'Phrygian', 'Lydian', 'Mixolydian', 'Aeolian', 'Locrian'];
      harmony.chords.forEach((chord, i) => {
        const option = element('option', `${chord.roman} · ${chord.symbol}${type === 'major' ? ' · ' + modeNames[i] : ''}`);
        option.value = i; option.selected = modeDegree === i; modeSelect.append(option);
      });
      modeSelect.addEventListener('change', () => { modeDegree = Number(modeSelect.value); save(); render(); root.querySelector('#chord-mode-degree').focus(); });
      modeLabel.append(modeSelect);
      const modeControls = element('div', '', 'scale-toolbar'); modeControls.append(modeLabel); score.append(modeControls);
      const taskKey = id => `mode:${type}:${key}:${modeDegree}:task:${id}`;
      const completed = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [i + 1, mastered[taskKey(i + 1)]]));
      score.append(createChordModeMaterial({ key, type, start: modeDegree, lang: getLang(), completed,
        onComplete(id, value) { mastered[taskKey(id)] = value; save(); } }));
    }
    if (step === 4) {
      score.append(createPentatonicMaterial(key, type, getLang()));
    } else if (step === 0) {
      score.append(element('p', [...harmony.notes, harmony.notes[0]].join(' — '), 'scale-notes'));
      score.append(element('p', '1 — 2 — 3 — 4 — 5 — 6 — 7 — 1', 'field-label'));
    } else if (step === 1) {
      const table = element('table');
      const caption = element('caption', s.formula);
      table.append(caption);
      const body = element('tbody');
      harmony.chords.forEach((chord) => {
        const row = element('tr');
        const name = element('th');
        const reference=element('button',`${chord.roman} · ${chord.symbol}`,'btn btn--ghost');reference.type='button';reference.addEventListener('click',()=>openChordReference(chord.symbol,getLang()));name.append(reference, element('div', chordName(chord.symbol, getLang()), 'textbook-help'));
        name.scope = 'row';
        row.append(name, element('td', chord.notes.join(' – ')));
        body.append(row);
      });
      table.append(body);
      score.append(table);
      score.append(element('h4', getLang() === 'ru' ? 'План работы над аккордами и ладами · 12 упражнений' : 'Chords and modes · 12 exercises'));
      appendChordModePlan();
    } else {
      const reference = element('div', '', 'song-toolbar');
      for (const chord of harmony.progression) {
        const item = element('div');
        const button = element('button', chord.symbol, 'btn btn--secondary');
        button.type = 'button';
        button.addEventListener('click', () => openChordReference(chord.symbol, getLang()));
        item.append(button, element('div', chordName(chord.symbol, getLang()), 'textbook-help'));
        reference.append(item);
      }
      score.append(reference);
      score.append(element('p', s.tones, 'field-label'));
      for (const line of harmony.guideTones) score.append(element('p', line.join(' → '), 'scale-notes'));
    }
    const tasks = element('ol', '', 'scale-tasks');
    const pentatonicTasks = getLang() === 'ru'
      ? ['2 мин: спойте пять нот, затем сыграйте вверх и вниз. Заканчивайте на тонике.',
        '5 мин: сыграйте группы по три, по четыре и скачки. Повторите каждый рисунок четыре раза без остановки; ускоряйтесь только при ровной игре.',
        '3 мин: придумайте фразу из трёх нот на два такта, оставьте два такта тишины, затем ответьте другой фразой. Используйте только пять нот пентатоники.']
      : ['2 min: sing the five notes, then ascend and descend. Finish on the tonic.',
        '5 min: play groups of three, groups of four and skips. Repeat each pattern four times without stopping; speed up only when steady.',
        '3 min: invent a two-bar phrase using three notes, rest for two bars, then answer with another phrase. Use only the five pentatonic notes.'];
    (step === 1 ? [] : step === 4 ? pentatonicTasks : s.tasks[step]).forEach((task, index) => {
      const item = element('li', task.replaceAll('ii–V–I', harmony.progressionLabel));
      if (step !== 4) item.append(' ', ...createTaskHelp(harmony, step, index, getLang()));
      tasks.append(item);
    });
    const checkLabel = element('label', '', 'check');
    const check = element('input');
    check.type = 'checkbox';
    check.checked = mastered[progressKey(step)] === true;
    check.addEventListener('change', () => {
      mastered[progressKey(step)] = check.checked; save();
      root.querySelectorAll('.scale-steps button')[step].textContent = `${step + 1}. ${stepNames[step]}${check.checked ? ' ✓' : ''}`;
    });
    checkLabel.append(check, element('span', s.done));
    const navigation = element('div', '', 'scale-navigation');
    const previous = element('button', s.previous, 'btn btn--secondary');
    previous.disabled = step === 0;
    const next = element('button', step === stepNames.length - 1 ? s.finish : s.next, 'btn btn--primary');
    previous.addEventListener('click', () => { step--; render(); root.querySelector('h3').focus(); });
    next.addEventListener('click', () => { step = (step + 1) % stepNames.length; render(); root.querySelector('h3').focus(); });
    navigation.append(previous, next);
    heading.tabIndex = -1;
    const modeHelp = element('p', type === 'melodicMinor'
      ? (getLang() === 'ru' ? 'Джазовый мелодический минор: VI и VII повышены вверх и вниз.' : 'Jazz melodic minor: raised sixth and seventh ascending and descending.')
      : type === 'harmonicMinor'
        ? (getLang() === 'ru' ? 'Гармонический минор: повышенная VII ступень. m(maj7) — минорный аккорд с большой септимой; +maj7 — увеличенный с большой септимой; dim7 — уменьшённый септаккорд.' : 'Harmonic minor: raised seventh. m(maj7) = minor major seventh; +maj7 = augmented major seventh; dim7 = diminished seventh.')
        : type === 'naturalMinor'
          ? (getLang() === 'ru' ? `Натуральный минор: VI и VII понижены относительно мажора. В iiø–V–i на ${harmony.progression[1].symbol} используйте ${harmony.progression[1].notes[1]} вместо ${harmony.notes[6]}: это повышенная VII ступень из гармонического минора.` : `Natural minor: lowered sixth and seventh relative to major. In iiø–V–i, use ${harmony.progression[1].notes[1]} instead of ${harmony.notes[6]} on ${harmony.progression[1].symbol}: the raised seventh from harmonic minor.`)
          : '', 'textbook-help scale-mode-help');
    if (step === 4 && type !== 'major') modeHelp.textContent = getLang() === 'ru'
      ? 'Здесь используется обычная минорная пентатоника 1–♭3–4–5–♭7: VII ступень не повышается даже при выбранном гармоническом или мелодическом миноре.'
      : 'This step uses standard minor pentatonic, 1–♭3–4–5–♭7: the seventh stays lowered even with harmonic or melodic minor selected.';
    modeHelp.hidden = type === 'major' || step === 1;
    root.append(toolbar, modeHelp, steps, heading, score);
    if (step === 2 || step === 3) {
      backing.setHarmony(harmony);
      root.append(backing.element);
    } else backing.stop();
    const criterion = step === 1 ? (getLang() === 'ru' ? 'Переходите дальше, когда можете сыграть рисунки без остановок, назвать ступени и услышать возвращение к тонике лада.' : 'Move on when you can play the patterns without stopping, name the degrees and hear the return to the mode tonic.') : step === 4 ? (getLang() === 'ru' ? 'Готово, когда можете сыграть все рисунки ровно вверх и обратно, спеть пять нот и закончить свою фразу на тонике.' : 'Move on when you can play every pattern steadily in both directions, sing the five notes and resolve your phrase to the tonic.') : s.criterion;
    root.append(tasks, element('p', criterion, 'textbook-help'), checkLabel, navigation, element('p', s.help, 'textbook-help'));
  }
  return { render, stop: backing.stop, setBpm: backing.setBpm };
}
