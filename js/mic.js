// Turns the microphone into "a key was pressed" events.
import { detectPitch, rms, NoteTracker } from './pitch.js';

const FFT = 4096;

export class Mic {
  /** Handlers: onReady(), onNote({ midi, cents, repeat }), onLevel(0..1), onStop(). */
  constructor(handlers) {
    this.on = handlers;
    this.running = false;
  }

  /** Call from a tap. Rejects when the microphone is missing or blocked. */
  async start() {
    if (this.running) return;
    this.running = true;
    try {
      this.context = new (window.AudioContext || window.webkitAudioContext)();
      this.context.resume();
      if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('', 'NotAllowedError');
      // These voice-call filters mangle music, so ask for them to be off.
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      if (!this.running) { // stopped while the permission prompt was open
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      this.stream = stream;
      await this.context.resume();
    } catch (error) {
      this.stop();
      throw error;
    }
    this.sampleRate = this.context.sampleRate;
    this.analyser = this.context.createAnalyser();
    this.analyser.fftSize = FFT;
    this.context.createMediaStreamSource(this.stream).connect(this.analyser);
    this.samples = new Float32Array(FFT);
    this.tracker = null;
    this.quiet = [];
    this.stream.getAudioTracks()[0].onended = () => this.stop();
    this.timer = setInterval(() => this.#listen(), 33);
  }

  stop() {
    if (!this.running) return;
    this.running = false;
    clearInterval(this.timer);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.context?.close();
    this.stream = this.context = null;
    this.on.onStop?.();
  }

  get threshold() {
    return this.tracker?.threshold ?? 0;
  }

  #listen() {
    this.analyser.getFloatTimeDomainData(this.samples);
    const level = rms(this.samples, FFT - 1024);
    this.on.onLevel?.(Math.min(1, Math.sqrt(level) * 1.8));
    if (!this.tracker) {
      this.quiet.push(level);
      if (this.quiet.length < 36) return;
      // Use the middle reading, so one bump doesn't make it deaf.
      const floor = this.quiet.slice(6).sort((a, b) => a - b)[15];
      this.tracker = new NoteTracker({ threshold: Math.min(0.02, Math.max(0.002, floor * 3)) });
      this.on.onReady?.();
      return;
    }
    const pitch = level > this.tracker.threshold ? detectPitch(this.samples, this.sampleRate) : null;
    const event = this.tracker.update({ pitch, level, time: performance.now() });
    if (event) this.on.onNote?.(event);
  }
}

export const micProblem = (error) => (error.name === 'NotFoundError'
  ? 'No microphone found on this device.'
  : 'The microphone is blocked. Allow it for this page in your browser settings, then try again.');
