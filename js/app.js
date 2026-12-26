import { SONGS, parseNotes } from './songs.js';
import { Players } from './players.js';
import { Practice } from './practice.js';
import { Keys } from './keys.js';
import { Mic, micProblem } from './mic.js';
import { Synth } from './synth.js';
import { drawClef, drawScore, HEIGHT } from './score.js';
import { noteName, LOWEST_MIDI, HIGHEST_MIDI } from './pitch.js';

const $ = (id) => document.getElementById(id);
const LEVELS = { 1: 'Easy', 2: 'Medium', 3: 'Tricky' };
const starText = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);

let storage;
try { storage = window.localStorage; } catch { storage = null; }
const players = new Players(storage);
const synth = new Synth();
const map = new Keys($('map'), LOWEST_MIDI, HIGHEST_MIDI);

// ---------- Home ----------

function showHome() {
  stopAll();
  song = null;
  $('play').hidden = true;
  $('home').hidden = false;
  const { current } = players;
  $('hello').textContent = `${players.total} of ${SONGS.length * 3} stars for ${current.name}`;

  $('players').replaceChildren(...players.list.map((p) => {
    const button = document.createElement('button');
    button.textContent = p.name;
    button.setAttribute('aria-pressed', p === current);
    button.onclick = () => { players.choose(p.id); showHome(); };
    return button;
  }), Object.assign(document.createElement('button'), {
    textContent: '+ Add player', className: 'plain', onclick: () => { $('add').hidden = false; $('nickname').focus(); },
  }));

  $('songs').replaceChildren(...SONGS.map((s) => {
    const button = document.createElement('button');
    const best = current.stars[s.id] ?? 0;
    button.innerHTML = `<span>${s.title}<small>${LEVELS[s.level]}</small></span><span class="stars" aria-label="${best} of 3 stars">${starText(best)}</span>`;
    button.onclick = () => openSong(s);
    return button;
  }));

  $('saving').hidden = players.saved;
  $('remove').hidden = current.id === 'test';
  $('remove').textContent = `Remove ${current.name}`;
  delete $('remove').dataset.sure;
}

$('add').onsubmit = (event) => {
  event.preventDefault();
  if (!players.add($('nickname').value)) return;
  $('add').reset();
  $('add').hidden = true;
  showHome();
};
$('cancel').onclick = () => { $('add').reset(); $('add').hidden = true; };
$('remove').onclick = () => {
  if ($('remove').dataset.sure) {
    players.remove(players.current.id);
    showHome();
  } else {
    $('remove').dataset.sure = 1;
    $('remove').textContent = `Tap again to remove ${players.current.name} and their stars`;
  }
};

// ---------- Player ----------

let song = null;
let notes = [];
let layout = null;
let keys = null;
let practice = null;
let stuck = false;
let stuckTimer = 0;
let mode = 'idle'; // idle, listen or turn

function openSong(s) {
  song = s;
  notes = parseNotes(s.notes);
  $('home').hidden = true;
  $('play').hidden = false;
  $('title').textContent = s.title;
  $('help').value = players.current.help;
  drawClef($('clef'), s.beats);
  layout = drawScore($('score'), notes);

  // Show whole octaves, so the pattern of black keys matches the real keyboard.
  const pitches = notes.map((n) => n.midi);
  const from = Math.floor(Math.min(...pitches) / 12) * 12;
  const to = Math.ceil((Math.max(...pitches) + 1) / 12) * 12;
  keys = new Keys($('keys'), from, to, { labels: true });
  map.zone(from, to);
  setMode('idle');
  say('Listen to the tune, or go straight to your turn.');
  window.scrollTo(0, 0);
}

const say = (text) => { $('message').textContent = text; };

function setMode(next) {
  mode = next;
  $('play').classList.toggle('playing', next === 'listen');
  $('turn').hidden = next === 'listen';
  $('listen').hidden = next === 'turn';
  $('turn').textContent = next === 'turn' ? 'Stop' : 'My turn';
  $('listen').textContent = next === 'listen' ? 'Stop' : 'Listen';
  $('skip').hidden = $('meter').hidden = next !== 'turn';
  $('stars').hidden = true;
  if (next === 'idle') {
    point(0, false);
    keys?.mark();
    map.mark();
  }
  showHelp();
}

function stopAll() {
  synth.stop();
  clearTimeout(stuckTimer);
  practice = null;
  mic.stop();
}

/** Scroll the music so x sits a third of the way across. */
let scrolledTo = 0;
function scrollTo(x) {
  scrolledTo = x;
  const scale = $('score').clientHeight / HEIGHT;
  const room = $('window').clientWidth;
  const most = Math.max(0, layout.width * scale - room);
  $('score').style.transform = `translateX(${-Math.min(most, Math.max(0, x * scale - room / 3))}px)`;
}

function moveBall(x, y) {
  const ball = $('score').querySelector('#ball');
  ball.setAttribute('cx', x);
  ball.setAttribute('cy', y);
}

/** Highlight note i and mark everything before it as done. */
function point(i, active = true) {
  $('score').querySelectorAll('.note').forEach((g, n) => {
    g.classList.toggle('done', active && n < i);
    g.classList.toggle('now', active && n === i);
    g.classList.toggle('reveal', false);
  });
  const x = layout.xs[Math.min(i, notes.length - 1)];
  moveBall(x, 30);
  scrollTo(x);
}

function helping() {
  const { help } = players.current;
  return help === 'all' || (help === 'stuck' && stuck);
}

function showHelp() {
  const all = players.current.help === 'all';
  $('score').classList.toggle('names-on', all);
  $('keys').classList.toggle('names-on', helping());
  if (mode === 'turn' && practice?.target) {
    $('score').querySelector('.now')?.classList.toggle('reveal', helping());
    const target = helping() ? practice.target.midi : null;
    keys.mark({ target });
    map.mark({ target });
  }
}

// Listen: the app plays, with the microphone off so it can't hear itself.

function startListen() {
  stopAll();
  setMode('listen');
  let shown = -1;
  const bpm = song.bpm * Number($('speed').value);
  synth.play(notes, { bpm, countIn: song.beats }, (position) => {
    if (position < 0) {
      say(`${song.beats - Math.ceil(-position) + 1}…`);
      return;
    }
    while (shown + 1 < notes.length && notes[shown + 1].start <= position) shown++;
    const note = notes[shown];
    if (shown !== startListen.last) {
      startListen.last = shown;
      point(shown);
      keys.mark({ target: note.midi });
      map.mark({ target: note.midi });
      say(players.current.help === 'none' ? 'Listen and follow the ball.' : note.name);
    }
    // Bounce from this note to the next one in time with the music.
    const part = Math.min(1, (position - note.start) / note.beats);
    const x = layout.xs[shown];
    const next = layout.xs[shown + 1] ?? x;
    moveBall(x + (next - x) * part, 30 - 20 * 4 * part * (1 - part));
    scrollTo(x + (next - x) * part);
  }, () => {
    setMode('idle');
    say('Now you try.');
  });
  startListen.last = -1;
}

// My turn: the app listens and waits for each note.

const mic = new Mic({
  onReady() {
    if (mode !== 'turn') return;
    practice = new Practice(notes);
    nextNote();
  },
  onNote({ midi }) {
    if (practice) heard(midi);
  },
  onLevel(level) {
    $('meter').firstChild.style.width = `${level * 100}%`;
  },
  onStop() {
    clearTimeout(stuckTimer);
    if (mode === 'turn') {
      practice = null;
      setMode('idle');
      say('Stopped listening. Tap "My turn" to start again.');
    }
  },
});

async function startTurn() {
  synth.stop();
  setMode('turn');
  say('Shh, listening to the room…');
  try {
    await mic.start();
  } catch (error) {
    say(micProblem(error));
  }
}

function nextNote(lead = '') {
  stuck = false;
  clearTimeout(stuckTimer);
  stuckTimer = setTimeout(getStuck, 6000);
  point(practice.index);
  showHelp();
  const { name, midi } = practice.target;
  const where = midi === 60 ? 'middle C' : name;
  say(lead + (players.current.help === 'all' ? `Play ${where}` : 'Play the red note'));
}

function getStuck() {
  if (!practice?.target || stuck) return;
  stuck = true;
  showHelp();
  if (players.current.help === 'stuck') say(`It's ${practice.target.name}. Press the yellow key.`);
}

function heard(midi) {
  const target = practice.target;
  const result = practice.hear(midi, performance.now());
  if (result === 'ignored') return;
  if (result === 'miss') {
    getStuck();
    keys.mark({ target: helping() ? target.midi : null, bad: midi });
    say(helping()
      ? `That was ${noteName(midi)}. Try ${target.name}, the yellow key.`
      : `That was ${noteName(midi)}. Look at the red note and try again.`);
    return;
  }
  advance(result === 'octave' ? 'Right letter! Your hand is in a different spot. ' : '');
}

function advance(lead) {
  if (!practice.done) {
    nextNote(lead);
    return;
  }
  const { stars, missed } = practice;
  practice = null;
  clearTimeout(stuckTimer);
  mode = 'idle'; // so stopping the mic doesn't show its own message
  mic.stop();
  setMode('idle');
  $('score').querySelectorAll('.note').forEach((g) => g.classList.add('done'));
  scrollTo(layout.width);
  moveBall(layout.xs.at(-1), 30);
  const best = players.award(song.id, stars);
  $('stars').hidden = false;
  $('stars').textContent = starText(stars);
  $('stars').setAttribute('aria-label', `${stars} of 3 stars`);
  const count = missed.size;
  say(count ? `You finished it! ${count} ${count === 1 ? 'note' : 'notes'} to practise.${best ? ' New best!' : ''}`
    : `Every note right first time!${best ? ' New best!' : ''}`);
  $('turn').textContent = 'Play again';
}

$('turn').onclick = () => {
  if (mode === 'turn') {
    stopAll();
    setMode('idle');
    say('Ready when you are.');
  } else startTurn();
};
$('listen').onclick = () => {
  if (mode === 'listen') {
    synth.stop();
    setMode('idle');
    say('Ready when you are.');
  } else startListen();
};
$('skip').onclick = () => {
  if (!practice) return;
  practice.skip(performance.now());
  advance('');
};
$('back').onclick = showHome;
$('help').onchange = () => {
  players.setHelp($('help').value);
  if (practice) nextNote();
  else showHelp();
};
window.addEventListener('resize', () => { if (song) scrollTo(scrolledTo); });
document.addEventListener('visibilitychange', () => {
  if (!document.hidden || !song) return;
  if (mode === 'listen') {
    synth.stop();
    setMode('idle');
    say('Paused. Tap "Listen" to start again.');
  } else mic.stop();
});

showHome();
