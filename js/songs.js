// Songs are plain text: note, colon, length in beats. "C4:1" is middle C for one beat.
// "|" marks a bar line and is checked by the tests. All of these tunes are public domain.

export const SONGS = [
  {
    id: 'hot-cross-buns', title: 'Hot Cross Buns', level: 1, bpm: 90, beats: 4,
    notes: 'E4:1 D4:1 C4:2 | E4:1 D4:1 C4:2 | C4:.5 C4:.5 C4:.5 C4:.5 D4:.5 D4:.5 D4:.5 D4:.5 | E4:1 D4:1 C4:2',
  },
  {
    id: 'mary-lamb', title: 'Mary Had a Little Lamb', level: 1, bpm: 100, beats: 4,
    notes: 'E4:1 D4:1 C4:1 D4:1 | E4:1 E4:1 E4:2 | D4:1 D4:1 D4:2 | E4:1 G4:1 G4:2 | E4:1 D4:1 C4:1 D4:1 | E4:1 E4:1 E4:1 E4:1 | D4:1 D4:1 E4:1 D4:1 | C4:4',
  },
  {
    id: 'twinkle', title: 'Twinkle Twinkle Little Star', level: 2, bpm: 100, beats: 4,
    notes: 'C4:1 C4:1 G4:1 G4:1 | A4:1 A4:1 G4:2 | F4:1 F4:1 E4:1 E4:1 | D4:1 D4:1 C4:2 | G4:1 G4:1 F4:1 F4:1 | E4:1 E4:1 D4:2 | G4:1 G4:1 F4:1 F4:1 | E4:1 E4:1 D4:2 | C4:1 C4:1 G4:1 G4:1 | A4:1 A4:1 G4:2 | F4:1 F4:1 E4:1 E4:1 | D4:1 D4:1 C4:2',
  },
  {
    id: 'ode-to-joy', title: 'Ode to Joy', level: 2, bpm: 108, beats: 4,
    notes: 'E4:1 E4:1 F4:1 G4:1 | G4:1 F4:1 E4:1 D4:1 | C4:1 C4:1 D4:1 E4:1 | E4:1.5 D4:.5 D4:2 | E4:1 E4:1 F4:1 G4:1 | G4:1 F4:1 E4:1 D4:1 | C4:1 C4:1 D4:1 E4:1 | D4:1.5 C4:.5 C4:2',
  },
  {
    id: 'jingle-bells', title: 'Jingle Bells', level: 3, bpm: 120, beats: 4,
    notes: 'E4:1 E4:1 E4:2 | E4:1 E4:1 E4:2 | E4:1 G4:1 C4:1.5 D4:.5 | E4:4 | F4:1 F4:1 F4:1.5 F4:.5 | F4:1 E4:1 E4:1 E4:.5 E4:.5 | E4:1 D4:1 D4:1 E4:1 | D4:2 G4:2 | E4:1 E4:1 E4:2 | E4:1 E4:1 E4:2 | E4:1 G4:1 C4:1.5 D4:.5 | E4:4 | F4:1 F4:1 F4:1.5 F4:.5 | F4:1 E4:1 E4:1 E4:.5 E4:.5 | G4:1 G4:1 F4:1 D4:1 | C4:4',
  },
];

const SEMITONES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** Returns notes as { name, step, accidental, midi, beats, start, bar, barStart }. */
export function parseNotes(text) {
  const notes = [];
  let start = 0;
  let bar = 0;
  let barStart = 0;
  for (const token of text.trim().split(/\s+/)) {
    if (token === '|') {
      bar++;
      barStart = start;
      continue;
    }
    const match = /^([A-G])([#b]?)(\d):(\d*\.?\d+)$/.exec(token);
    if (!match) throw new Error(`Can't read the note "${token}"`);
    const [, letter, accidental, octave, length] = match;
    const beats = Number(length);
    if (!(beats > 0)) throw new Error(`Note length must be above zero in "${token}"`);
    notes.push({
      name: letter + { '#': '♯', b: '♭', '': '' }[accidental],
      step: Number(octave) * 7 + 'CDEFGAB'.indexOf(letter),
      accidental,
      midi: 12 * (Number(octave) + 1) + SEMITONES[letter] + { '#': 1, b: -1, '': 0 }[accidental],
      beats, start, bar, barStart,
    });
    start += beats;
  }
  return notes;
}
