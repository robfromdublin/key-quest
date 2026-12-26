// Plays a song out loud. Only used while the microphone is off.
import { midiToFreq } from './pitch.js';

export class Synth {
  /** onBeat(position in beats) runs every frame; it is negative during the count-in. */
  play(notes, { bpm, countIn }, onBeat, onEnd) {
    this.stop();
    const context = new (window.AudioContext || window.webkitAudioContext)();
    this.context = context;
    context.resume();
    const beat = 60 / bpm;
    const zero = context.currentTime + 0.15 + countIn * beat;
    const last = notes.at(-1);
    const end = last.start + last.beats;
    for (let i = 0; i < countIn; i++) this.#tone(1000, zero - (countIn - i) * beat, 0.05, 0.12);
    for (const n of notes) this.#tone(midiToFreq(n.midi), zero + n.start * beat, n.beats * beat * 0.95, 0.35);
    const frame = () => {
      if (this.context !== context) return;
      const position = (context.currentTime - zero) / beat;
      if (position >= end) {
        this.stop();
        onEnd();
        return;
      }
      onBeat(position);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  stop() {
    this.context?.close();
    this.context = null;
  }

  #tone(freq, at, length, volume) {
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + 0.01);
    gain.gain.exponentialRampToValueAtTime(volume * 0.3, at + length);
    gain.gain.linearRampToValueAtTime(0, at + length + 0.03);
    osc.connect(gain).connect(this.context.destination);
    osc.start(at);
    osc.stop(at + length + 0.05);
  }
}
