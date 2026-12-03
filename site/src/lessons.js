import { renderTheoryReference } from './theory-reference.js';
import { initScalePractice } from './scale-practice.js';
import { initSongEditor } from './song-editor.js';
import { initFingerPractice } from './finger-practice.js';
import { initRecallPractice } from './recall-practice.js';
import { initJazzPractice } from './jazz-practice.js';

const BASE = 'lessons/haimovich/';
const DAYS = {
  ru: ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
};

export function initLessons(getLang, onTempo, playback) {
  const $ = (id) => document.getElementById(id);
  const scales = initScalePractice(getLang, onTempo, { ...playback, getContext() { songs.stop(); jazz.stop(); return playback.getContext(); } });
  const songs = initSongEditor({ getLang, getContext() { scales.stop(); jazz.stop(); return playback.getContext(); } });
  const technique = initFingerPractice(getLang, playback.configureMetronome);
  const recall = initRecallPractice(getLang);
  let mode = 'daily';
  const jazz = initJazzPractice(getLang, { ...playback, getContext() { scales.stop(); songs.stop(); return playback.getContext(); } }, () => { mode = 'scales'; renderMode(); });
  for (const name of ['daily', 'scales', 'technique', 'recall', 'jazz']) {
    $(`${name}-mode`).addEventListener('click', () => {
      mode = name;
      if (name === 'recall') recall.render();
      if (name === 'jazz') jazz.render();
      renderMode();
    });
  }
  function renderMode() {
    if (mode !== 'jazz') jazz.stop();
    $('jazz-practice').hidden = mode !== 'jazz';
    $('jazz-mode').setAttribute('aria-pressed', mode === 'jazz');
    if (mode !== 'scales') scales.stop();
    $('daily-practice').hidden = mode !== 'daily';
    $('scale-practice').hidden = mode !== 'scales';
    $('daily-mode').setAttribute('aria-pressed', mode === 'daily');
    $('scales-mode').setAttribute('aria-pressed', mode === 'scales');
    $('technique-practice').hidden = mode !== 'technique';
    $('technique-mode').setAttribute('aria-pressed', mode === 'technique');
    $('recall-practice').hidden = mode !== 'recall';
    $('recall-mode').setAttribute('aria-pressed', mode === 'recall');
  }
  let day = new Date().getDay();
  let schedule;
  let failed = false;
  let active = 'lessons';
  let practiceOpen = false;
  let panelView = 'practice';
  const app = document.querySelector('.app');
  const referenceButtons = { circle: $('circle-reference'), pentatonics: $('pentatonic-reference') };
  function renderReference() {
    if (panelView === 'practice') return;
    renderTheoryReference($('theory-panel'), panelView, getLang(), () => {
      const opener = referenceButtons[panelView];
      setPracticeOpen(false, panelView);
      opener.focus();
    });
  }
  function setPracticeOpen(open, view = 'practice') {
    practiceOpen = open;
    panelView = view;
    $('practice-content').hidden = view !== 'practice';
    $('theory-panel').hidden = view === 'practice';
    for (const [kind, button] of Object.entries(referenceButtons)) {
      button.setAttribute('aria-expanded', open && view === kind);
    }
    if (open) renderReference();
    $('practice-panel').hidden = !open;
    $('practice-toggle').setAttribute('aria-expanded', open && view === 'practice');
    app.classList.toggle('practice-open', open);
    app.classList.toggle('songs-workspace', open && view === 'practice' && active === 'songs');
    if (!open || view !== 'practice') { scales.stop(); songs.stop(); jazz.stop(); }
  }
  $('practice-toggle').addEventListener('click', () => setPracticeOpen(!practiceOpen || panelView !== 'practice'));
  for (const [kind, button] of Object.entries(referenceButtons)) {
    button.addEventListener('click', () => setPracticeOpen(!practiceOpen || panelView !== kind, kind));
  }
  const tabs = ['lessons', 'songs', 'textbook'];
  function showTab(id, open = true) {
    if (id !== 'lessons') jazz.stop();
    if (id !== 'lessons') scales.stop();
    if (id !== 'songs') songs.stop();
    if(id==='songs')playback.stopMetronome?.();
    active = id;
    setPracticeOpen(open);
    for (const name of tabs) {
      $(`${name}-tab`).setAttribute('aria-selected', name === id);
      $(`${name}-tab`).tabIndex = name === id ? 0 : -1;
      $(name).hidden = name !== id;
    }
  }
  tabs.forEach((id, index) => {
    $(`${id}-tab`).addEventListener('click', () => showTab(id));
    $(`${id}-tab`).addEventListener('keydown', (event) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const next = event.key === 'Home' ? tabs[0] : event.key === 'End' ? tabs.at(-1) : tabs[(index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
      showTab(next);
      $(`${next}-tab`).focus();
    });
  });
  function render() {
    renderReference();
    scales.render();
    technique.render();
    recall.render();
    jazz.render();
    songs.render();
    renderMode();
    const lang = getLang();
    const ru = lang === 'ru';
    const focusedDay = document.activeElement?.dataset.day;
    $('lesson-days').replaceChildren(...[1, 2, 3, 4, 5, 6, 0].map((value) => {
      const button = document.createElement('button');
      button.className = 'btn btn--secondary';
      button.textContent = DAYS[lang][value];
      button.dataset.day = value;
      button.setAttribute('aria-pressed', value === day);
      const date = new Date(2024, 0, 7 + value);
      button.setAttribute('aria-label', new Intl.DateTimeFormat(lang, { weekday: 'long' }).format(date));
      button.addEventListener('click', () => { day = value; render(); });
      return button;
    }));
    if (focusedDay !== undefined) $('lesson-days').querySelector(`[data-day="${focusedDay}"]`)?.focus();
    $('lesson-status').hidden = Boolean(schedule);
    $('lesson-status').textContent = failed
      ? (ru ? 'Не удалось загрузить занятия. Обновите страницу, чтобы повторить.' : 'Could not load practice materials. Reload to retry.')
      : (ru ? 'Загрузка занятий…' : 'Loading practice materials…');
    if (!schedule) return;
    const content = $('lesson-content');
    content.replaceChildren();
    const session = schedule.sessions.find((item) => item.days.includes(day));
    for (const item of [session, schedule.daily].filter(Boolean)) {
      const section = document.createElement('section');
      section.setAttribute('aria-label', item.title[lang]);
      for (const page of item.pages) {
        const figure = document.createElement('figure');
        const link = document.createElement('a');
        link.href = `${BASE}page-${page}.webp`;
        link.target = '_blank';
        link.rel = 'noopener';
        const image = document.createElement('img');
        image.src = link.href;
        image.alt = `${item.title[lang]} · ${ru ? 'страница' : 'page'} ${page}`;
        image.loading = 'lazy';
        image.width = 1414;
        image.height = 2000;
        link.append(image);
        const caption = document.createElement('figcaption');
        const daily = item === schedule.daily ? `${ru ? 'Ежедневно' : 'Daily'} · ` : '';
        caption.textContent = `${daily}${ru ? 'Стр.' : 'Page'} ${page} · ${ru ? 'Нажмите на ноты, чтобы увеличить' : 'Click the score to enlarge'}`;
        figure.append(link, caption);
        section.append(figure);
      }
      content.append(section);
    }
    if (panelView === 'practice') showTab(active, practiceOpen);
  }
  fetch(`${BASE}schedule.json`).then((response) => {
    if (!response.ok) throw new Error(response.status);
    return response.json();
  }).then((data) => { schedule = data; render(); }).catch(() => { failed = true; render(); });
  return { handleShortcut: event => practiceOpen && panelView === 'practice' && active==='songs' && songs.handleShortcut(event), render, stopPlayback() { scales.stop(); songs.stop(); jazz.stop(); }, setBpm: scales.setBpm };
}
