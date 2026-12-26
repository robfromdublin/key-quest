// Draws piano keys. Used for the big keys and for the small map of the whole keyboard.
import { noteName } from './pitch.js';

const isBlack = (m) => [1, 3, 6, 8, 10].includes(m % 12);

export class Keys {
  constructor(svg, from, to, { labels = false } = {}) {
    this.svg = svg;
    const white = [];
    const black = [];
    const names = [];
    for (let m = from; m <= to; m++) {
      const x = white.length * 40;
      if (isBlack(m)) {
        black.push(`<rect class="black" data-m="${m}" x="${x - 12}" y="0" width="24" height="96" rx="3"/>`);
      } else {
        white.push(`<rect class="white" data-m="${m}" x="${x + 1}" y="0" width="38" height="158" rx="5"/>`);
        if (labels) names.push(`<text x="${x + 20}" y="146">${noteName(m)}</text>`);
      }
    }
    svg.setAttribute('viewBox', `0 0 ${white.length * 40} 160`);
    svg.innerHTML = white.join('') + black.join('') + `<g class="names">${names.join('')}</g>`;
  }

  /** marks: { target: midi, good: midi, bad: midi }, each optional. */
  mark(marks = {}) {
    this.svg.querySelectorAll('.target,.good,.bad').forEach((k) => k.classList.remove('target', 'good', 'bad'));
    for (const [name, midi] of Object.entries(marks)) {
      if (midi != null) this.svg.querySelector(`[data-m="${midi}"]`)?.classList.add(name);
    }
  }

  /** Shade the part of the keyboard this song uses. */
  zone(from, to) {
    this.svg.querySelectorAll('rect').forEach((k) => k.classList.toggle('outside', k.dataset.m < from || k.dataset.m > to));
  }
}
