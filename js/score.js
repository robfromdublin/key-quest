// Draws a single line of music on a treble staff. One staff space is 12 units.

export const HEIGHT = 190;
const BOTTOM = 112; // bottom line, E4
const BOTTOM_STEP = 4 * 7 + 2;
const STEM = 40;
const staff = (width) => [0, 1, 2, 3, 4]
  .map((i) => `<path class="line" d="M0 ${BOTTOM - i * 12}H${width}"/>`).join('');

const noteY = (note) => BOTTOM - (note.step - BOTTOM_STEP) * 6;

export function drawClef(svg, beats) {
  svg.setAttribute('viewBox', `0 0 78 ${HEIGHT}`);
  svg.innerHTML = `${staff(78)}
    <g transform="translate(28 ${BOTTOM - 12}) scale(12)">
      <path class="clef" d="M.1 .5C-.6 .42-.62-.55 .12-.62C1-.7 1.18 .9 .08 .98C-1.35 1.05-1.7-.55-.8-1.5C-.15-2.15 .68-2.75 .62-3.75C.57-4.5 .12-4.55-.08-4C-.34-3.2-.1-2.2 .08-1.2L.5 1.55C.62 2.45-.45 2.7-.65 2.1"/>
      <circle class="ink" cx="-.45" cy="2" r=".26"/>
    </g>
    <text class="time" x="60" y="${BOTTOM - 25}">${beats}</text><text class="time" x="60" y="${BOTTOM - 1}">4</text>`;
}

/** Returns the x position of each note. Every note is a <g class="note" data-i>. */
export function drawScore(svg, notes) {
  const xs = [];
  const parts = [];
  let x = 34;
  notes.forEach((note, i) => {
    if (i && note.bar !== notes[i - 1].bar) {
      parts.push(`<path class="line" d="M${x - 14} ${BOTTOM - 48}V${BOTTOM}"/>`);
      x += 16;
    }
    if (note.accidental) x += 12;
    xs.push(x);
    x += 30 + 24 * Math.sqrt(note.beats);
  });
  const width = x + 6;

  const beamed = new Map(); // index -> y where the stems of a pair of quavers meet
  for (let i = 0; i + 1 < notes.length; i++) {
    const [a, b] = [notes[i], notes[i + 1]];
    if (a.beats === 0.5 && b.beats === 0.5 && a.bar === b.bar && (a.start - a.barStart) % 1 === 0) {
      const top = Math.min(noteY(a), noteY(b)) - STEM + 4;
      beamed.set(i, top).set(i + 1, top);
      parts.push(`<rect class="ink" x="${xs[i] + 5.6}" y="${top}" width="${xs[i + 1] - xs[i] + 1.6}" height="6"/>`);
      i++;
    }
  }

  notes.forEach((note, i) => {
    const cx = xs[i];
    const y = noteY(note);
    let g = '';
    for (let l = BOTTOM + 12; l <= y; l += 12) g += `<path class="line" d="M${cx - 13} ${l}H${cx + 13}"/>`;
    for (let l = BOTTOM - 60; l >= y; l -= 12) g += `<path class="line" d="M${cx - 13} ${l}H${cx + 13}"/>`;
    const open = note.beats >= 2;
    g += `<ellipse class="${open ? 'open' : 'head'}" cx="${cx}" cy="${y}" rx="${open ? 6.4 : 7.4}" ry="${open ? 4.4 : 5.4}" transform="rotate(-20 ${cx} ${y})"/>`;
    if (note.beats < 4) {
      const up = beamed.has(i) || y > BOTTOM - 24;
      const sx = up ? cx + 6.4 : cx - 6.4;
      const end = beamed.get(i) ?? (up ? y - STEM : y + STEM);
      g += `<path class="stem" d="M${sx} ${y + (up ? -2 : 2)}V${end}"/>`;
      if (note.beats < 1 && !beamed.has(i)) {
        const d = up ? 1 : -1;
        g += `<path class="stem" d="M${sx} ${end}q2 ${9 * d} 8 ${13 * d}q4 ${5 * d} 0 ${13 * d}"/>`;
      }
    }
    if ([0.75, 1.5, 3].includes(note.beats)) g += `<circle class="head" cx="${cx + 14}" cy="${y % 12 === BOTTOM % 12 ? y - 5 : y}" r="2.4"/>`;
    if (note.accidental) g += `<text class="accidental" x="${cx - 17}" y="${y + 6}">${note.accidental === '#' ? '♯' : '♭'}</text>`;
    g += `<text class="name" x="${cx}" y="${HEIGHT - 22}">${note.name}</text>`;
    parts.push(`<g class="note" data-i="${i}">${g}</g>`);
  });
  parts.push(`<path class="line" d="M${width - 9} ${BOTTOM - 48}V${BOTTOM}"/><rect class="ink" x="${width - 5}" y="${BOTTOM - 48}" width="5" height="48"/>`);

  svg.setAttribute('viewBox', `0 0 ${width} ${HEIGHT}`);
  svg.innerHTML = staff(width) + parts.join('') + '<circle id="ball" r="8" cx="34" cy="30"/>';
  return { xs, width };
}
