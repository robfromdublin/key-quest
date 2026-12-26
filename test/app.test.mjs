import test from 'node:test';
import assert from 'node:assert/strict';
import { SONGS, parseNotes } from '../js/songs.js';
import { Practice } from '../js/practice.js';
import { Players } from '../js/players.js';

for (const song of SONGS) {
  test(`${song.title}: every bar is full`, () => {
    const bars = [];
    for (const n of parseNotes(song.notes)) bars[n.bar] = (bars[n.bar] ?? 0) + n.beats;
    assert.deepEqual(bars, bars.map(() => song.beats));
  });
}

test('reads sharps, flats and middle C', () => {
  assert.deepEqual(parseNotes('C4:1 F#4:1 Bb3:2').map((n) => n.midi), [60, 66, 58]);
  assert.throws(() => parseNotes('H4:1'), /H4/);
});

const notes = parseNotes('C4:1 C4:1 D4:1');

test('waits for the right note', () => {
  const p = new Practice(notes);
  assert.equal(p.hear(62, 0), 'miss');
  assert.equal(p.index, 0);
  assert.equal(p.hear(60, 1000), 'hit');
  assert.equal(p.hear(64, 1100), 'ignored');
  assert.equal(p.hear(72, 2000), 'octave');
  assert.equal(p.hear(62, 3000), 'hit');
  assert.ok(p.done);
  assert.equal(p.stars, 2);
});

test('gives three stars for a clean run and one for skipping it all', () => {
  const clean = new Practice(notes);
  [60, 60, 62].forEach((m, i) => clean.hear(m, i * 1000));
  assert.equal(clean.stars, 3);
  const skipped = new Practice(notes);
  notes.forEach((_, i) => skipped.skip(i));
  assert.equal(skipped.stars, 1);
});

const memory = () => {
  const map = new Map();
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) };
};

test('starts with only Test Player, and remembers players and best stars', () => {
  const storage = memory();
  const players = new Players(storage);
  assert.deepEqual(players.list.map((p) => p.name), ['Test Player']);
  players.add('  Nickname ');
  players.award('twinkle', 2);
  assert.equal(players.award('twinkle', 1), false);
  const again = new Players(storage);
  assert.equal(again.current.name, 'Nickname');
  assert.equal(again.current.stars.twinkle, 2);
});

test('still works when storage is blocked', () => {
  const fail = () => { throw new Error('blocked'); };
  const players = new Players({ getItem: fail, setItem: fail });
  players.add('Someone');
  assert.equal(players.current.name, 'Someone');
  assert.equal(players.saved, false);
});
