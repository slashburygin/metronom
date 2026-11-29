import { openTheoryReference } from './theory-reference.js';
import { initRecording } from './recording-controls.js';
import { initOffline } from './offline.js';
import { initLessons } from './lessons.js';
import { Tuner } from './tuner.js';
import { Metronome } from './metronome.js';
import { STRINGS, detectLang } from './i18n.js';
import { rhythmSvg } from './notation.js';
import { createSelect } from './select.js';
import { normalizeGap } from './gap-training.js';
import {
  DEFAULTS, DENOMINATORS, MAX_BEATS, MAX_BPM, MIN_BPM, PITCHES, SOUNDS, SUBDIVISIONS,
  TIMER_MINUTES, TapTempo, formatClock, nextAccent, resizeAccents, tempoMarking,
} from './tempo.js';

const STORAGE_KEY = 'metronome-settings';
const TEMPO_PRESETS = [60, 70, 80, 88, 100, 112, 116, 120, 130, 135, 140, 150, 160];
const THEME_KEY = 'metronome-theme';
const PENDULUM_MAX_DEG = 28;
const $ = (id) => document.getElementById(id);

const els = {
  bpm: $('bpm'),
  marking: $('marking'),
  signature: $('signature'),
  slider: $('bpm-slider'),
  up: $('bpm-up'),
  down: $('bpm-down'),
  beats: $('beats'),
  stressFirst: $('stress-first'),
  highlightBeat: $('highlight-beat'),
  play: $('play'),
  tap: $('tap'),
  reset: $('reset'),
  subdivision: $('subdivision'),
  remaining: $('remaining'),
  volume: $('volume'),
  lang: $('lang'),
  theme: $('theme'),
  fullscreen: $('fullscreen'),
  display: $('display'),
  focusMode: $('focus-mode'),
  signaturePresets: $('signature-presets'),
  pendulumArm: $('pendulum-arm'),
  pendulumWeight: $('pendulum-weight'),
};

// UI-only state; audio state lives on the metronome instance.
const ui = { lang: detectLang(), view: 'digital', noteValue: DEFAULTS.noteValue, focus: false, highlightBeat: true };

$('circle-reference').addEventListener('click', () => openTheoryReference('circle', ui.lang));
$('pentatonic-reference').addEventListener('click', () => openTheoryReference('pentatonics', ui.lang));

const offline = initOffline(() => ui.lang);

let activeDot = null;
let exerciseFocus = false;
let focusOrigin = null;
const metronome = new Metronome({
  onTick(beat, sub, silent) {
    if (sub !== 0) return;
    $('metronome-stage').classList.toggle('gap-hidden', silent && metronome.gap.hideVisual);
    activeDot?.classList.remove('active');
    activeDot = ui.highlightBeat ? els.beats.children[beat] : null;
    activeDot?.classList.add('active');
  },
  // The practice timer ended the run
  onStop() {
    renderPlay();
  },
});
const tapper = new TapTempo();
const t = () => STRINGS[ui.lang];
const tuner = new Tuner(renderTuner);
const lessons = initLessons(() => ui.lang, setBpm, {
  configureMetronome(settings) {
    lessons.stopPlayback();
    metronome.stop();
    apply(settings);
    lessons.setBpm(metronome.bpm);
    save();
    renderAll();
  },
  getBpm: () => metronome.bpm,
  stopMetronome() { metronome.stop();renderPlay(); },
  getContext() {
    metronome.stop();
    renderPlay();
    if (!metronome.ctx) metronome.initAudio();
    return metronome.ctx;
  },
});

const recording = initRecording({ getLang: () => ui.lang, getContext() { tuner.stop(); if (!metronome.ctx) metronome.initAudio(); return metronome.ctx; } });

function renderTuner() {
  const strings = t();
  const { state, note } = tuner;
  $('tuner-toggle').textContent = state === 'requesting' ? strings.tunerRequesting
    : state === 'listening' ? strings.tunerStop : strings.tunerStart;
  $('tuner-toggle').setAttribute('aria-pressed', state === 'listening');
  const russianName = note && strings.tunerNotes
    ? `${strings.tunerNotes[note.name[0]]}${note.name.slice(1)}` : null;
  $('tuner-note').textContent = note
    ? `${note.name}${note.octave}${russianName ? `/${russianName}${note.octave}` : ''}` : '—';
  $('tuner-note').classList.toggle('localized', Boolean(russianName));
  $('tuner-reading').textContent = note
    ? `${note.frequency.toFixed(1)} Hz · ${note.cents > 0 ? '+' : ''}${Math.round(note.cents)} ${strings.tunerCents}` : '—';
  const inTune = note && Math.abs(note.cents) <= 5;
  $('tuner-note').classList.toggle('in-tune', Boolean(inTune));
  $('tuner-needle').hidden = !note;
  if (note) $('tuner-needle').style.left = `${50 + Math.max(-50, Math.min(50, note.cents))}%`;
  const statuses = { idle: 'tunerIdle', requesting: 'tunerPermission', listening: 'tunerListening',
    denied: 'tunerDenied', unavailable: 'tunerUnavailable', unsupported: 'tunerUnsupported' };
  const message = note ? strings[inTune ? 'tunerInTune' : note.cents < 0 ? 'tunerFlat' : 'tunerSharp']
    : strings[statuses[state]];
  if ($('tuner-status').textContent !== message) $('tuner-status').textContent = message;
}


const selects = {
  beatsPerBar: createSelect($('beats-per-bar'), {
    onChange(value) {
      metronome.setBeatsPerBar(Number(value));
      renderBeats();
      renderSignature();
      save();
    },
  }),
  noteValue: createSelect($('note-value'), {
    onChange(value) {
      ui.noteValue = Number(value);
      metronome.setNoteValue(ui.noteValue);
      renderSignature();
      save();
    },
  }),
  sound: createSelect($('sound'), {
    onChange(value) { metronome.sound = value; save(); },
  }),
  pitch: createSelect($('pitch'), {
    onChange(value) { metronome.pitch = value; save(); },
  }),
  timer: createSelect($('timer'), {
    onChange(value) {
      metronome.timerMinutes = Number(value);
      // A timer set mid-run counts from that run's first click, so it may
      // already be over; the engine's own frame notices and stops.
      renderRemaining();
      save();
    },
  }),
};

// --- persistence ---

function save() {
  const { bpm, beatsPerBar, subdivision, accents, sound, pitch, volume, timerMinutes } = metronome;
  const data = { bpm, beatsPerBar, subdivision, accents, sound, pitch, volume, timerMinutes, gap: metronome.gap, ...ui };
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch { /* not persisted */ }
}

function load() {
  let s;
  try { s = JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch { return; }
  if (!s) return;
  apply(s);
}

// Applies a settings object, ignoring anything invalid.
function apply(s) {
  if (s.gap) metronome.gap = normalizeGap(s.gap);
  if (s.bpm) metronome.setBpm(s.bpm);
  if (Number.isInteger(s.beatsPerBar) && s.beatsPerBar >= 1 && s.beatsPerBar <= MAX_BEATS) {
    metronome.setBeatsPerBar(s.beatsPerBar);
  }
  if (Array.isArray(s.accents)) {
    s.accents.slice(0, metronome.beatsPerBar).forEach((a, i) => {
      if (['accent', 'normal', 'mute'].includes(a)) metronome.accents[i] = a;
    });
  }
  if (s.subdivision in SUBDIVISIONS) metronome.subdivision = s.subdivision;
  if (SOUNDS.includes(s.sound)) metronome.sound = s.sound;
  if (s.pitch in PITCHES) metronome.pitch = s.pitch;
  if (typeof s.volume === 'number') metronome.setVolume(s.volume);
  if (TIMER_MINUTES.includes(s.timerMinutes)) metronome.timerMinutes = s.timerMinutes;
  if (DENOMINATORS.includes(s.noteValue)) {
    ui.noteValue = s.noteValue;
    metronome.setNoteValue(ui.noteValue);
  }
  if (typeof s.highlightBeat === 'boolean') ui.highlightBeat = s.highlightBeat;
  if (s.lang in STRINGS) ui.lang = s.lang;
  if (s.view === 'digital' || s.view === 'pendulum') ui.view = s.view;
}

function reset() {
  metronome.gap = normalizeGap();
  lessons.stopPlayback();
  metronome.accents = resizeAccents([], DEFAULTS.beatsPerBar);
  apply({ ...DEFAULTS, lang: ui.lang, view: ui.view, highlightBeat: true });
  lessons.setBpm(metronome.bpm);
  tapper.taps = [];
  save();
  renderAll();
}

// --- rendering ---

function renderText() {
  offline.render();
  recording.render();
  const s = t();
  document.documentElement.lang = ui.lang;
  document.title = s.pageTitle;
  document.querySelector('meta[name="description"]').content = s.pageDescription;
  document.querySelector('meta[property="og:title"]').content = s.pageTitle;
  document.querySelector('meta[property="og:description"]').content = s.pageDescription;
  $('pdf-viewer').title = s.textbook;
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = s[el.dataset.i18n]; });
  document.querySelectorAll('[data-i18n-aria]').forEach((el) => {
    el.setAttribute('aria-label', s[el.dataset.i18nAria]);
  });
  selects.sound.setOptions(SOUNDS.map((k) => [k, s.sounds[k]]));
  selects.pitch.setOptions(Object.keys(PITCHES).map((k) => [k, s.pitches[k]]));
  selects.timer.setOptions(
    TIMER_MINUTES.map((m) => [m, m === 0 ? s.timerOff : `${m} ${s.minutesShort}`]),
  );
  for (const [name, select] of Object.entries(selects)) select.setLabel(labelFor(name));
  for (const b of els.lang.children) b.setAttribute('aria-pressed', b.dataset.lang === ui.lang);
  renderFocus();
  renderPlay();
  renderTuner();
  renderTempoPresets();
  lessons.render();
  renderBeats();
  renderSubdivisions();
}

function labelFor(name) {
  const s = t();
  return { beatsPerBar: s.timeSignature, noteValue: s.timeSignature, sound: s.sound,
    pitch: s.pitch, timer: s.timer }[name];
}

// Each rhythm is drawn from the very onsets the scheduler plays.
function renderSubdivisions() {
  els.subdivision.replaceChildren(...Object.entries(SUBDIVISIONS).map(([name, onsets]) => {
    const button = document.createElement('button');
    button.className = 'rhythm';
    button.type = 'button';
    button.dataset.subdivision = name;
    button.setAttribute('role', 'radio');
    button.title = t().subdivisions[name];
    button.setAttribute('aria-label', t().subdivisions[name]);
    button.innerHTML = rhythmSvg(onsets);
    button.addEventListener('click', () => {
      metronome.subdivision = name;
      renderSubdivisionState();
      save();
    });
    return button;
  }));
  renderSubdivisionState();
}

function renderSubdivisionState() {
  for (const b of els.subdivision.children) {
    b.setAttribute('aria-checked', b.dataset.subdivision === metronome.subdivision);
  }
}

function renderTempo() {
  els.bpm.value = metronome.bpm;
  els.slider.value = metronome.bpm;
  els.marking.textContent = tempoMarking(metronome.bpm);
  renderTempoPresets();
  // Like a real metronome: the weight slides up the rod for slower tempos.
  const f = (metronome.bpm - MIN_BPM) / (MAX_BPM - MIN_BPM);
  els.pendulumWeight.setAttribute('y', 30 + f * 130);
}

function renderTempoPresets() {
  $('tempo-presets').replaceChildren(...TEMPO_PRESETS.map((bpm) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn btn--secondary';
    button.textContent = String(bpm);
    button.setAttribute('aria-label', `${bpm} ${t().bpm}`);
    button.setAttribute('aria-pressed', bpm === metronome.bpm);
    button.addEventListener('click', () => setBpm(bpm));
    return button;
  }));
}

function renderSignature() {
  els.signature.textContent = `${metronome.beatsPerBar}/${ui.noteValue}`;
  for (const button of els.signaturePresets.children) {
    button.setAttribute('aria-pressed', button.dataset.signature === els.signature.textContent);
  }
}

function renderFocus() {
  document.body.classList.toggle('focus-mode', ui.focus);
  document.body.classList.toggle('exercise-focus', ui.focus && exerciseFocus);
  els.focusMode.setAttribute('aria-pressed', ui.focus);
  els.focusMode.textContent = ui.focus ? t().exitFocus : t().focusMode;
  els.focusMode.setAttribute('aria-label', ui.focus ? t().exitFocusLabel : t().focusModeLabel);
  els.focusMode.title = els.focusMode.getAttribute('aria-label');
}

function setFocus(enabled) {
  if (enabled) {
    focusOrigin = document.activeElement;
    const exercise = [...document.querySelectorAll('.pentatonic-material, #technique-practice')]
      .find(element => element.getClientRects().length);
    exerciseFocus = Boolean(exercise?.getClientRects().length);
    if (exerciseFocus) exercise.dispatchEvent(new Event('enter-practice-focus'));
    document.body.classList.toggle('exercise-paper', exerciseFocus && exercise.matches('.pentatonic-paper, .finger-paper'));
    lessons.stopPlayback();
    tuner.stop();
    renderTuner();
  }
  ui.focus = enabled;
  renderFocus();
  if (enabled) {
    els.focusMode.focus();
    window.scrollTo({ top: 0, behavior: 'instant' });
  } else {
    document.body.classList.remove('exercise-paper');
    (focusOrigin?.isConnected ? focusOrigin : els.focusMode).focus();
  }
}

function beatTitle(i, level) {
  return `${t().beat} ${i + 1}: ${t().accents[level]}`;
}

function renderBeats() {
  els.beats.replaceChildren(...metronome.accents.map((level, i) => {
    const dot = document.createElement('button');
    dot.className = `beat ${level}`;
    dot.textContent = i + 1;
    dot.title = beatTitle(i, level);
    dot.addEventListener('click', () => {
      const next = nextAccent(metronome.accents[i]);
      metronome.accents[i] = next;
      dot.className = `beat ${next}${dot === activeDot ? ' active' : ''}`;
      dot.title = beatTitle(i, next);
      renderStressFirst();
      save();
    });
    return dot;
  }));
  activeDot = null;
  renderStressFirst();
}

// The checkbox is a shortcut for beat 1's accent, so the two stay in step.
function renderStressFirst() {
  els.stressFirst.checked = metronome.accents[0] === 'accent';
}

function renderPlay() {
  if (!metronome.playing) $('metronome-stage').classList.remove('gap-hidden');
  els.play.textContent = metronome.playing ? t().stop : t().start;
  els.play.classList.toggle('playing', metronome.playing);
  els.play.setAttribute('aria-pressed',String(metronome.playing));
  if (!metronome.playing) {
    activeDot?.classList.remove('active');
    activeDot = null;
    els.pendulumArm.removeAttribute('transform');
  }
  renderRemaining();
}

function renderRemaining() {
  const left = metronome.remaining();
  els.remaining.hidden = left === null;
  if (left !== null) els.remaining.textContent = formatClock(left);
}

function renderView() {
  document.body.classList.toggle('view-pendulum', ui.view === 'pendulum');
  for (const b of els.display.children) b.setAttribute('aria-pressed', b.dataset.view === ui.view);
}

function renderTheme() {
  const dark = document.documentElement.classList.contains('dark');
  els.theme.setAttribute('aria-pressed', dark);
}

function renderFullscreen() {
  els.fullscreen.setAttribute('aria-pressed', document.fullscreenElement !== null);
}

function renderAll() {
  els.highlightBeat.checked = ui.highlightBeat;
  $('gap-enabled').checked = metronome.gap.enabled;
  $('gap-play').value = metronome.gap.playBars;
  $('gap-silent').value = metronome.gap.silentBars;
  $('gap-hide').checked = metronome.gap.hideVisual;
  selects.beatsPerBar.setValue(metronome.beatsPerBar);
  selects.noteValue.setValue(ui.noteValue);
  selects.sound.setValue(metronome.sound);
  selects.pitch.setValue(metronome.pitch);
  selects.timer.setValue(metronome.timerMinutes);
  els.volume.value = metronome.volume;
  renderText();
  renderTempo();
  renderSignature();
  renderView();
  renderTheme();
  renderFullscreen();
}

// Pendulum is at an extreme on every click and swings through the centre
// between clicks, alternating sides each beat.
function animateFrame() {
  requestAnimationFrame(animateFrame);
  if (!metronome.playing) return;
  renderRemaining();
  if (ui.view !== 'pendulum') return;
  const pos = metronome.position();
  if (pos === null) return;
  const angle = -PENDULUM_MAX_DEG * Math.cos(Math.PI * pos);
  els.pendulumArm.setAttribute('transform', `rotate(${angle.toFixed(2)} 100 196)`);
}

// --- actions ---

function setBpm(value) {
  metronome.setBpm(value);
  lessons.setBpm(metronome.bpm);
  renderTempo();
  save();
}

async function togglePlay() {
  lessons.stopPlayback();
  await metronome.toggle();
  renderPlay();
}

function tap() {
  const bpm = tapper.tap(performance.now());
  if (bpm) setBpm(bpm);
}

// --- wiring ---

selects.beatsPerBar.setOptions(
  Array.from({ length: MAX_BEATS }, (_, i) => [i + 1, String(i + 1)]),
);
selects.noteValue.setOptions(DENOMINATORS.map((d) => [d, String(d)]));

load();
renderAll();
requestAnimationFrame(animateFrame);

els.slider.addEventListener('input', () => setBpm(els.slider.value));
els.bpm.addEventListener('change', () => setBpm(els.bpm.value));
for (const [id, name] of [['gap-enabled', 'enabled'], ['gap-play', 'playBars'], ['gap-silent', 'silentBars'], ['gap-hide', 'hideVisual']]) {
  $(id).addEventListener('change', event => {
    const input = event.target;
    metronome.gap = normalizeGap({ ...metronome.gap, [name]: input.type === 'checkbox' ? input.checked : Number(input.value) });
    $('metronome-stage').classList.remove('gap-hidden');
    save(); renderAll();
  });
}
els.up.addEventListener('click', (e) => setBpm(metronome.bpm + (e.shiftKey ? 5 : 1)));
els.down.addEventListener('click', (e) => setBpm(metronome.bpm - (e.shiftKey ? 5 : 1)));
$('bpm-up-five').addEventListener('click', () => setBpm(metronome.bpm + 5));
$('bpm-down-five').addEventListener('click', () => setBpm(metronome.bpm - 5));
$('bpm-up-three').addEventListener('click', () => setBpm(metronome.bpm + 3));
$('bpm-down-three').addEventListener('click', () => setBpm(metronome.bpm - 3));
els.play.addEventListener('click', togglePlay);
els.tap.addEventListener('click', tap);
els.reset.addEventListener('click', reset);
els.focusMode.addEventListener('click', () => setFocus(!ui.focus));
document.addEventListener('request-practice-focus', () => setFocus(true));
els.signaturePresets.addEventListener('click', (event) => {
  const signature = event.target.closest('[data-signature]')?.dataset.signature;
  if (!signature) return;
  const [beats, note] = signature.split('/').map(Number);
  metronome.setBeatsPerBar(beats);
  metronome.setNoteValue(note);
  ui.noteValue = note;
  selects.beatsPerBar.setValue(beats);
  selects.noteValue.setValue(note);
  renderBeats();
  renderSignature();
  save();
});
els.volume.addEventListener('input', () => { metronome.setVolume(Number(els.volume.value)); save(); });
els.highlightBeat.addEventListener('change', () => {
  ui.highlightBeat = els.highlightBeat.checked;
  if (!ui.highlightBeat) {
    activeDot?.classList.remove('active');
    activeDot = null;
  }
  save();
});
els.stressFirst.addEventListener('change', () => {
  metronome.accents[0] = els.stressFirst.checked ? 'accent' : 'normal';
  renderBeats();
  save();
});

els.lang.addEventListener('click', (e) => {
  const lang = e.target.closest('[data-lang]')?.dataset.lang;
  if (!lang) return;
  ui.lang = lang;
  renderText();
  save();
});

els.display.addEventListener('click', (e) => {
  const view = e.target.closest('[data-view]')?.dataset.view;
  if (!view) return;
  ui.view = view;
  if (view === 'digital') els.pendulumArm.removeAttribute('transform');
  renderView();
  save();
});

els.theme.addEventListener('click', () => {
  const dark = document.documentElement.classList.toggle('dark');
  try { localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light'); } catch { /* not persisted */ }
  renderTheme();
});

els.fullscreen.addEventListener('click', () => {
  if (document.fullscreenElement) document.exitFullscreen?.();
  else document.documentElement.requestFullscreen?.().catch(() => { /* refused */ });
});
document.addEventListener('fullscreenchange', renderFullscreen);

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && ui.focus) {
    e.preventDefault();
    setFocus(false);
    return;
  }
  if (lessons.handleShortcut(e)) return;
  if (e.target.closest('.practice-column, #recording-panel, dialog, button, a, audio')) return;
  if (e.target.matches('input, select, textarea') || e.metaKey || e.ctrlKey || e.altKey) return;
  const step = e.shiftKey ? 5 : 1;
  switch (e.key) {
    case ' ':
      e.preventDefault(); // also stops Space from "clicking" a focused button
      togglePlay();
      break;
    case 'ArrowUp':
      e.preventDefault();
      setBpm(metronome.bpm + step);
      break;
    case 'ArrowDown':
      e.preventDefault();
      setBpm(metronome.bpm - step);
      break;
    case 't':
    case 'T':
    case 'е': // T key on a Russian layout
    case 'Е':
      tap();
      break;
  }
});

$('tuner-toggle').addEventListener('click', () => {
  if (tuner.state === 'listening' || tuner.state === 'requesting') tuner.stop();
  else tuner.start();
});
window.addEventListener('pagehide', () => tuner.stop());

// Local object URLs keep the textbook off the server and leave audio running.
let textbookUrl = null;
let textbookRequest = 0;
function closeTextbook() {
  textbookRequest++;
  $('pdf-viewer').removeAttribute('src');
  $('pdf-tab').removeAttribute('href');
  if (textbookUrl) URL.revokeObjectURL(textbookUrl);
  textbookUrl = null;
  $('textbook').classList.remove('has-pdf');
  $('pdf-help').hidden = false;
  for (const id of ['pdf-viewer', 'pdf-name', 'pdf-close', 'pdf-tab', 'pdf-error']) $(id).hidden = true;
  $('pdf-name').textContent = '';
  $('pdf-name').removeAttribute('title');
  $('pdf-file').value = '';
}
$('pdf-open').addEventListener('click', () => $('pdf-file').click());
$('pdf-close').addEventListener('click', closeTextbook);
async function openTextbook(file) {
  if (!file) return;
  const request = ++textbookRequest;
  $('pdf-error').hidden = true;
  try {
    const header = new TextDecoder().decode(await file.slice(0, 1024).arrayBuffer());
    if (request !== textbookRequest) return;
    if (!header.includes('%PDF-')) throw new Error('Invalid PDF');
    const nextUrl = URL.createObjectURL(new Blob([file], { type: 'application/pdf' }));
    const previousUrl = textbookUrl;
    textbookUrl = nextUrl;
    $('pdf-viewer').src = `${nextUrl}#view=FitH`;
    $('pdf-tab').href = nextUrl;
    $('pdf-name').textContent = file.name;
    $('pdf-name').title = file.name;
    $('textbook').classList.add('has-pdf');
    $('textbook-tab').click();
    $('pdf-help').hidden = true;
    for (const id of ['pdf-viewer', 'pdf-name', 'pdf-close', 'pdf-tab']) $(id).hidden = false;
    if (previousUrl) URL.revokeObjectURL(previousUrl);
  } catch {
    if (request === textbookRequest) $('pdf-error').hidden = false;
  } finally {
    if (request === textbookRequest) $('pdf-file').value = '';
  }
}
$('pdf-file').addEventListener('change', () => openTextbook($('pdf-file').files[0]));

// Disable iframe hit testing during file drags so an open PDF can be replaced.
const textbook = $('textbook');
function resetTextbookDrag() {
  textbook.classList.remove('file-drag', 'drop-active');
}
document.addEventListener('dragenter', (event) => {
  if (Array.from(event.dataTransfer?.types || []).includes('Files')) {
    textbook.classList.add('file-drag');
  }
});
document.addEventListener('dragover', (event) => {
  if (!Array.from(event.dataTransfer?.types || []).includes('Files')) return;
  event.preventDefault();
  const overTextbook = textbook.contains(event.target);
  textbook.classList.add('file-drag');
  textbook.classList.toggle('drop-active', overTextbook);
  event.dataTransfer.dropEffect = overTextbook ? 'copy' : 'none';
});
document.addEventListener('dragleave', (event) => {
  if (!event.relatedTarget) resetTextbookDrag();
});
document.addEventListener('dragend', resetTextbookDrag);
document.addEventListener('drop', (event) => {
  const files = event.dataTransfer?.files;
  if (files?.length) {
    event.preventDefault();
    if (textbook.contains(event.target)) openTextbook(files[0]);
  }
  resetTextbookDrag();
});
