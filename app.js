/* ============================================================
   Vocabulary Trainer — Illia Hudz
   Leitner spaced repetition · localStorage persistence · EN/DE UI
   ============================================================ */

const STORE_KEY = 'vocab:v2';

/* ---------- Starter decks ---------- */
function starterDecks() {
  const mk = (deckId, cards) => cards.map((c, i) => ({ id: deckId + '-' + i, a: c[0], b: c[1], box: 1 }));
  return [
    {
      id: 'fr-de', name: 'Français → Deutsch', a: 'Français', b: 'Deutsch', aLabel: 'FR', bLabel: 'DE',
      cards: mk('fr-de', [
        ['le travail', 'die Arbeit'], ['apprendre', 'lernen'], ['le logiciel', 'die Software'],
        ["l'ordinateur", 'der Computer'], ['le réseau', 'das Netzwerk'], ['la base de données', 'die Datenbank'],
        ['le fichier', 'die Datei'], ['enregistrer', 'speichern'], ['le clavier', 'die Tastatur'],
        ["l'écran", 'der Bildschirm'], ['développer', 'entwickeln'], ['le projet', 'das Projekt'],
        ['la semaine', 'die Woche'], ["aujourd'hui", 'heute'], ['toujours', 'immer'],
        ['bientôt', 'bald'], ['comprendre', 'verstehen'], ['essayer', 'versuchen'],
        ['le langage', 'die Sprache'], ['résoudre', 'lösen']
      ])
    },
    {
      id: 'mine', name: 'My Words', nameDe: 'Meine Wörter',
      a: 'Term', b: 'Translation', aDe: 'Begriff', bDe: 'Übersetzung', aLabel: 'A', bLabel: 'B', cards: []
    }
  ];
}

/* ---------- Strings (EN / DE) ---------- */
const STR = {
  en: {
    boxLabel: (n) => 'Box ' + n, mastered: 'Mastered',
    statLine: (m, t, r) => '<strong>' + m + '</strong> / ' + t + ' mastered' + (r > 0 ? ' · <strong>' + r + '</strong> to review' : ''),
    doneEmpty: 'No cards in this deck yet — add some words above to start.',
    doneAll: '🎉 All words mastered! Great work.',
    resetConfirm: (name) => 'Reset progress for “' + name + '”? All words go back to Box 1.'
  },
  de: {
    boxLabel: (n) => 'Box ' + n, mastered: 'Gemeistert',
    statLine: (m, t, r) => '<strong>' + m + '</strong> / ' + t + ' gemeistert' + (r > 0 ? ' · <strong>' + r + '</strong> offen' : ''),
    doneEmpty: 'Noch keine Karten in diesem Deck — füge oben ein paar Wörter hinzu.',
    doneAll: '🎉 Alle Wörter gemeistert! Super gemacht.',
    resetConfirm: (name) => 'Fortschritt für „' + name + '“ zurücksetzen? Alle Wörter gehen zurück in Box 1.'
  }
};

let lang = 'en';
try { if (localStorage.getItem('lang') === 'de') lang = 'de'; } catch (e) {}
function t() { return STR[lang]; }
function deckName(d) { return (lang === 'de' && d.nameDe) ? d.nameDe : d.name; }
function deckLabelA(d) { return (lang === 'de' && d.aDe) ? d.aDe : d.a; }
function deckLabelB(d) { return (lang === 'de' && d.bDe) ? d.bDe : d.b; }

/* ---------- State ---------- */
let state = load();
function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const s = JSON.parse(raw);
      if (s && Array.isArray(s.decks) && s.decks.length) return s;
    }
  } catch (e) {}
  return { decks: starterDecks(), current: 'fr-de', dir: 'a2b' };
}
function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {} }
function currentDeck() { return state.decks.find((d) => d.id === state.current) || state.decks[0]; }

/* ---------- Elements ---------- */
const deckSelect = document.getElementById('deck-select');
const dirBtn = document.getElementById('dir-btn');
const dirLabel = document.getElementById('dir-label');
const addBtn = document.getElementById('add-btn');
const resetBtn = document.getElementById('reset-btn');
const addForm = document.getElementById('add-form');
const termA = document.getElementById('term-a');
const termB = document.getElementById('term-b');
const statsEl = document.getElementById('stats');
const cardArea = document.getElementById('card-area');
const flashcard = document.getElementById('flashcard');
const frontLang = document.getElementById('front-lang');
const frontTerm = document.getElementById('front-term');
const backLang = document.getElementById('back-lang');
const backTerm = document.getElementById('back-term');
const fcHint = document.getElementById('fc-hint');
const gradeEl = document.getElementById('grade');
const doneEl = document.getElementById('done');
const doneText = document.getElementById('done-text');

/* ---------- Session ---------- */
let queue = [];
let activeCard = null;
let flipped = false;

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
function buildQueue() {
  const pool = currentDeck().cards.filter((c) => c.box < 5);
  pool.sort((x, y) => (x.box - y.box) || (Math.random() - 0.5));
  queue = pool.map((c) => c.id);
}
function advance() {
  if (queue.length === 0) buildQueue();
  if (queue.length === 0) { showDone(); return; }
  const id = queue.shift();
  activeCard = currentDeck().cards.find((c) => c.id === id);
  if (!activeCard) { advance(); return; }
  showCard();
}
function showCard() {
  const d = currentDeck();
  const frontIsA = state.dir === 'a2b';
  frontLang.textContent = frontIsA ? d.aLabel : d.bLabel;
  frontTerm.textContent = frontIsA ? activeCard.a : activeCard.b;
  backLang.textContent = frontIsA ? d.bLabel : d.aLabel;
  backTerm.textContent = frontIsA ? activeCard.b : activeCard.a;
  flipped = false;
  flashcard.classList.remove('flipped');
  gradeEl.hidden = true;
  fcHint.hidden = false;
  cardArea.hidden = false;
  doneEl.hidden = true;
}
function flip() {
  if (!activeCard || flipped) return;
  flipped = true;
  flashcard.classList.add('flipped');
  fcHint.hidden = true;
  gradeEl.hidden = false;
}
function grade(correct) {
  if (!activeCard || !flipped) return;
  activeCard.box = correct ? Math.min(5, activeCard.box + 1) : 1;
  save();
  renderStats();
  advance();
}
function showDone() {
  activeCard = null;
  cardArea.hidden = true;
  doneEl.hidden = false;
  doneText.textContent = currentDeck().cards.length === 0 ? t().doneEmpty : t().doneAll;
}

/* ---------- Stats ---------- */
function renderStats() {
  const d = currentDeck();
  const counts = [0, 0, 0, 0, 0];
  d.cards.forEach((c) => { counts[Math.min(5, Math.max(1, c.box)) - 1]++; });
  const total = d.cards.length;
  const mastered = counts[4];
  const toReview = total - mastered;

  const boxes = counts.map((c, i) => {
    const cls = 'box' + (c > 0 ? ' has' : '') + (i === 4 ? ' mastered' : '');
    const label = i === 4 ? t().mastered : t().boxLabel(i + 1);
    return '<div class="' + cls + '"><span class="box-n">' + label + '</span><span class="box-c">' + c + '</span></div>';
  }).join('');

  statsEl.innerHTML = '<div class="boxes">' + boxes + '</div><p class="stat-line">' + t().statLine(mastered, total, toReview) + '</p>';
}

/* ---------- Controls ---------- */
function populateDecks() {
  deckSelect.innerHTML = state.decks.map((d) =>
    '<option value="' + d.id + '"' + (d.id === state.current ? ' selected' : '') + '>' + deckName(d) + '</option>'
  ).join('');
}
function updateDirLabel() {
  const d = currentDeck();
  dirLabel.textContent = state.dir === 'a2b' ? d.aLabel + ' → ' + d.bLabel : d.bLabel + ' → ' + d.aLabel;
}
function updatePlaceholders() {
  const d = currentDeck();
  termA.placeholder = deckLabelA(d) + (d.cards[0] ? ' (' + (lang === 'de' ? 'z. B. ' : 'e.g. ') + d.cards[0].a + ')' : '');
  termB.placeholder = deckLabelB(d) + (d.cards[0] ? ' (' + (lang === 'de' ? 'z. B. ' : 'e.g. ') + d.cards[0].b + ')' : '');
}
function refreshDynamic() {
  populateDecks();
  updateDirLabel();
  updatePlaceholders();
  renderStats();
  if (!doneEl.hidden) showDone();
}
function onDeckChange() {
  refreshDynamic();
  buildQueue();
  advance();
}

deckSelect.addEventListener('change', () => { state.current = deckSelect.value; save(); onDeckChange(); });
dirBtn.addEventListener('click', () => {
  state.dir = state.dir === 'a2b' ? 'b2a' : 'a2b';
  save(); updateDirLabel();
  if (activeCard) showCard(); else advance();
});
addBtn.addEventListener('click', () => {
  const open = addForm.hidden;
  addForm.hidden = !open;
  addBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  if (open) termA.focus();
});
addForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const a = termA.value.trim(), b = termB.value.trim();
  if (!a || !b) return;
  const d = currentDeck();
  d.cards.push({ id: d.id + '-' + Date.now(), a: a, b: b, box: 1 });
  save();
  termA.value = ''; termB.value = ''; termA.focus();
  updatePlaceholders(); renderStats();
  if (!doneEl.hidden) { buildQueue(); advance(); }
});
resetBtn.addEventListener('click', () => {
  if (!confirm(t().resetConfirm(deckName(currentDeck())))) return;
  currentDeck().cards.forEach((c) => { c.box = 1; });
  save(); renderStats(); buildQueue(); advance();
});
document.getElementById('miss-btn').addEventListener('click', () => grade(false));
document.getElementById('got-btn').addEventListener('click', () => grade(true));
document.getElementById('again-btn').addEventListener('click', () => {
  queue = shuffle(currentDeck().cards.map((c) => c.id));
  doneEl.hidden = true;
  advance();
});

/* ---------- Flip interactions ---------- */
flashcard.addEventListener('click', flip);
document.addEventListener('keydown', (e) => {
  const tag = (e.target.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
  if (!doneEl.hidden) return;
  if (!flipped) {
    if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); flip(); }
  } else {
    if (e.key === '1' || e.key === 'ArrowLeft') { e.preventDefault(); grade(false); }
    else if (e.key === '2' || e.key === 'ArrowRight') { e.preventDefault(); grade(true); }
  }
});

/* ---------- Language toggle (EN / DE) ---------- */
function applyLang(next) {
  lang = next;
  document.documentElement.lang = next;
  document.querySelectorAll('[data-de]').forEach((el) => {
    if (el.dataset.en === undefined) el.dataset.en = el.innerHTML;
    el.innerHTML = next === 'de' ? el.dataset.de : el.dataset.en;
  });
  const lt = document.getElementById('lang-toggle');
  if (lt) lt.textContent = next === 'de' ? 'EN' : 'DE';
  refreshDynamic();
}
const langToggle = document.getElementById('lang-toggle');
if (langToggle) {
  langToggle.addEventListener('click', () => {
    const next = lang === 'de' ? 'en' : 'de';
    try { localStorage.setItem('lang', next); } catch (e) {}
    applyLang(next);
  });
}

/* ---------- Chrome: theme, nav, year ---------- */
document.getElementById('year').textContent = new Date().getFullYear();
const nav = document.getElementById('nav');
const onScroll = () => nav.classList.toggle('scrolled', window.scrollY > 8);
onScroll();
window.addEventListener('scroll', onScroll, { passive: true });
const themeToggle = document.getElementById('theme-toggle');
if (themeToggle) {
  themeToggle.addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem('theme', next); } catch (e) {}
  });
}

/* ---------- Init ---------- */
applyLang(lang);          // translate static UI + set toggle label
populateDecks();
onDeckChange();
