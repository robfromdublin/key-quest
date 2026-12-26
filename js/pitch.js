// Single-note pitch detection. No browser APIs here, so it can be tested in Node.

const NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];

export const LOWEST_MIDI = 36; // C2, bottom key of a 61-key keyboard
export const HIGHEST_MIDI = 96; // C7, top key

export const midiToFreq = (midi) => 440 * 2 ** ((midi - 69) / 12);
export const freqToMidi = (freq) => 69 + 12 * Math.log2(freq / 440);
export const noteName = (midi) => NAMES[midi % 12];
export const noteOctave = (midi) => Math.floor(midi / 12) - 1;
export const fullName = (midi) => noteName(midi) + noteOctave(midi);

export function rms(samples, from = 0) {
  let sum = 0;
  for (let i = from; i < samples.length; i++) sum += samples[i] * samples[i];
  return Math.sqrt(sum / (samples.length - from));
}

/**
 * McLeod pitch method: compares the sound with delayed copies of itself and
 * takes the first delay that matches nearly as well as the best one.
 * Returns { freq, clarity } (clarity 0..1), or null when no pitch is found.
 */
export function detectPitch(samples, sampleRate) {
  const minLag = Math.floor(sampleRate / midiToFreq(HIGHEST_MIDI + 1));
  const maxLag = Math.ceil(sampleRate / midiToFreq(LOWEST_MIDI - 1));
  const width = samples.length - maxLag;
  if (width < maxLag) throw new Error('Sample buffer too short');

  const score = new Float32Array(maxLag + 1);
  for (let lag = 0; lag <= maxLag; lag++) {
    let match = 0;
    let energy = 0;
    for (let i = 0; i < width; i++) {
      const a = samples[i];
      const b = samples[i + lag];
      match += a * b;
      energy += a * a + b * b;
    }
    score[lag] = energy > 0 ? (2 * match) / energy : 0;
  }

  // Skip the peak at zero delay, then collect the top of each positive hump.
  let lag = 1;
  while (lag < maxLag && score[lag] > 0) lag++;
  const peaks = [];
  let best = -1;
  for (; lag < maxLag; lag++) {
    if (score[lag] > 0) {
      if (best < 0 || score[lag] > score[best]) best = lag;
    } else if (best >= 0) {
      peaks.push(best);
      best = -1;
    }
  }
  if (best >= 0) peaks.push(best);

  const usable = peaks.filter((p) => p >= minLag && p < maxLag);
  if (!usable.length) return null;
  const top = Math.max(...usable.map((p) => score[p]));
  const pick = usable.find((p) => score[p] >= top * 0.9);

  // Fit a curve through the peak for finer accuracy than one sample.
  const l = score[pick - 1];
  const m = score[pick];
  const r = score[pick + 1];
  const bend = l - 2 * m + r;
  const shift = bend === 0 ? 0 : (0.5 * (l - r)) / bend;
  return { freq: sampleRate / (pick + shift), clarity: Math.min(1, m) };
}

/**
 * Turns a stream of frames into "a key was pressed" events, including the
 * same key pressed twice in a row.
 */
export class NoteTracker {
  constructor({ threshold = 0.004, minClarity = 0.85, framesNeeded = 3 } = {}) {
    this.threshold = threshold;
    this.minClarity = minClarity;
    this.framesNeeded = framesNeeded;
    this.current = null;
    this.candidate = null;
    this.count = 0;
    this.lastHeard = 0;
    this.startedAt = 0;
    this.quietest = Infinity;
  }

  /** frame: { pitch, level, time in ms }. Returns { midi, cents, repeat } or null. */
  update({ pitch, level, time }) {
    const exact = pitch ? freqToMidi(pitch.freq) : null;
    const midi = exact === null ? null : Math.round(exact);
    const heard =
      midi !== null &&
      midi >= LOWEST_MIDI &&
      midi <= HIGHEST_MIDI &&
      level > this.threshold &&
      pitch.clarity >= this.minClarity;

    if (!heard) {
      this.candidate = null;
      this.count = 0;
      if (this.current !== null && time - this.lastHeard > 90) this.current = null;
      if (this.current !== null) this.quietest = Math.min(this.quietest, level);
      return null;
    }
    this.lastHeard = time;
    const cents = Math.round((exact - midi) * 100);

    if (midi === this.current) {
      this.candidate = null;
      this.count = 0;
      if (time - this.startedAt < 150) {
        this.quietest = level; // still in the note's attack
      } else if (level > this.quietest * 1.7) {
        return this.#start(midi, cents, level, time, true);
      } else {
        this.quietest = Math.min(this.quietest, level);
      }
      return null;
    }

    if (midi === this.candidate) this.count++;
    else {
      this.candidate = midi;
      this.count = 1;
    }
    return this.count >= this.framesNeeded ? this.#start(midi, cents, level, time, false) : null;
  }

  #start(midi, cents, level, time, repeat) {
    this.current = midi;
    this.candidate = null;
    this.count = 0;
    this.startedAt = time;
    this.quietest = level;
    return { midi, cents, repeat };
  }
}
