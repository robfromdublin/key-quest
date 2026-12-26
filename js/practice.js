// "Wait for me" practice: stay on a note until it is played.

export class Practice {
  constructor(notes) {
    this.notes = notes;
    this.index = 0;
    this.missed = new Set();
    this.movedAt = -Infinity;
  }

  get target() {
    return this.notes[this.index] ?? null;
  }

  get done() {
    return this.index >= this.notes.length;
  }

  /** Returns 'hit', 'octave' (right letter, elsewhere on the keyboard), 'miss' or 'ignored'. */
  hear(midi, time) {
    if (this.done) return 'ignored';
    const { midi: wanted } = this.target;
    if ((midi - wanted) % 12 === 0) {
      this.#move(time);
      return midi === wanted ? 'hit' : 'octave';
    }
    // The last key can still be ringing just after a right note.
    if (time - this.movedAt < 250) return 'ignored';
    this.missed.add(this.index);
    return 'miss';
  }

  skip(time) {
    if (this.done) return;
    this.missed.add(this.index);
    this.#move(time);
  }

  get stars() {
    const share = this.missed.size / this.notes.length;
    return share <= 0.1 ? 3 : share <= 0.35 ? 2 : 1;
  }

  #move(time) {
    this.index++;
    this.movedAt = time;
  }
}
