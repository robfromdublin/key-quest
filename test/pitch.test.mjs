import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectPitch, midiToFreq, freqToMidi, rms, fullName, NoteTracker, LOWEST_MIDI, HIGHEST_MIDI,
} from '../js/pitch.js';

const FFT = 4096;

// A decaying, harmonically rich tone with room noise: roughly a cheap keyboard's piano sound.
function render(notes, seconds, rate, noise = 0.002) {
  const out = new Float32Array(Math.round(seconds * rate));
  let seed = 1;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  for (let i = 0; i < out.length; i++) out[i] = noise * random();
  for (const { midi, at, length } of notes) {
    const f = midiToFreq(midi);
    for (let i = 0; i < length * rate; i++) {
      const t = i / rate;
      const release = Math.min(1, (length - t) / 0.03);
      const env = 0.15 * Math.min(1, t / 0.005) * Math.exp(-2.5 * t) * release;
      let s = 0;
      for (let h = 1; h <= 6 && f * h < rate / 2; h++) s += Math.sin(2 * Math.PI * f * h * t) / h;
      const j = Math.round(at * rate) + i;
      if (j < out.length) out[j] += env * s;
    }
  }
  return out;
}

function listen(audio, rate, fps = 30) {
  const tracker = new NoteTracker();
  const events = [];
  for (let end = FFT; end <= audio.length; end += Math.round(rate / fps)) {
    const frame = audio.subarray(end - FFT, end);
    const time = (end / rate) * 1000;
    const event = tracker.update({ pitch: detectPitch(frame, rate), level: rms(frame, FFT - 1024), time });
    if (event) events.push({ ...event, time });
  }
  return events;
}

for (const rate of [44100, 48000]) {
  test(`names every key on a 61-key keyboard at ${rate} Hz`, () => {
    for (let midi = LOWEST_MIDI; midi <= HIGHEST_MIDI; midi++) {
      const audio = render([{ midi, at: 0, length: 0.5 }], 0.3, rate);
      const pitch = detectPitch(audio.subarray(2000, 2000 + FFT), rate);
      assert.equal(Math.round(freqToMidi(pitch.freq)), midi, fullName(midi));
    }
  });
}

test('hears a scale as one event per key', () => {
  const scale = [60, 62, 64, 65, 67, 69, 71, 72];
  const notes = scale.map((midi, i) => ({ midi, at: 0.3 + i * 0.4, length: 0.36 }));
  assert.deepEqual(listen(render(notes, 4, 48000), 48000).map((e) => e.midi), scale);
});

test('hears the same key pressed three times', () => {
  const notes = [0, 1, 2].map((i) => ({ midi: 60, at: 0.3 + i * 0.5, length: 0.45 }));
  assert.deepEqual(listen(render(notes, 2.2, 48000), 48000).map((e) => e.midi), [60, 60, 60]);
});

test('responds within 150 ms', () => {
  for (const midi of [48, 60, 72, 84]) {
    const [event] = listen(render([{ midi, at: 0.5, length: 0.5 }], 1.2, 48000), 48000);
    assert.equal(event.midi, midi);
    assert.ok(event.time - 500 < 150, `${fullName(midi)} took ${event.time - 500} ms`);
  }
});

test('ignores silence and room noise', () => {
  assert.deepEqual(listen(render([], 2, 48000), 48000), []);
  assert.deepEqual(listen(render([], 2, 48000, 0.05), 48000), []);
});
