const paths = {
  home: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  folder: 'M3 19V5q0-1 1-1h6l2 3h8q1 0 1 1v11q0 1-1 1H4q-1 0-1-1zM3 10h18',
  task: 'M4 5h16v16H4zm4-2h8v4H8z M8 14l3 3 5-6',
  workflow: 'M3 3h6v6H3z M15 15h6v6h-6z M6 9v6q0 3 3 3h6M9 6h6q3 0 3 3v6',
  session: 'M12 2a10 10 0 1 0 .1 0zM10 8l6 4-6 4z',
  migrate: 'M3 7h17m-4-4 4 4-4 4M21 17H4m4-4-4 4 4 4',
  activity: 'M2 12h5l3-9 4 18 3-9h5',
  bot: 'M5 7h14q2 0 2 2v9q0 2-2 2H5q-2 0-2-2V9q0-2 2-2z M12 7V3h-2M8 12v3m8-3v3M1 12v3m22-3v3',
  model: 'm12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5',
  cube: 'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5M12 12v10',
  chat: 'M3 19V6q0-2 2-2h14q2 0 2 2v10q0 2-2 2H8l-5 3z M7 9h10m-10 4h6',
  review: 'M12 2 4 5v6q0 7 8 11 8-4 8-11V5z M8 11l3 3 5-5',
  git: 'M6 3v12M6 15a3 3 0 1 0 .1 0 M9 18q9 0 9-9 M18 3a3 3 0 1 0 .1 0',
  log: 'M5 3h10l4 4v14H5z M14 3v5h5M9 12h6m-6 4h4',
  book: 'M12 6Q6 2 2 5v14q5-3 10 1 5-4 10-1V5q-4-3-10 1v14',
  monitor: 'M3 4h18v13H3zM12 17v4m-5 0h10 M6 11h3l2-4 2 7 2-4h3',
  tools: 'M14 4q3-2 6 0l-4 4 2 2 4-4q2 9-7 8l-7 7-4-4 7-7q-1-4 3-6z',
  stats: 'M4 19V9m8 10V4m8 15v-7',
  replay: 'M4 5v6h6M4 11a8 8 0 1 1 2 7 M12 7v6l3 2',
  theme: 'M11 3a9 9 0 1 0 1 18q2 0 2-2l-1-3q0-2 2-2h3q4 0 3-5-3-6-10-6 M7 11h.1 M11 7h.1 M16 9h.1 M8 16h.1',
  settings:
    'M9 3h6l.5 2.4 2 1.1 2.4-.7 2.5 4.4-1.9 1.7v2.2l1.5 1.8-2.6 4.2-2.4-.8-2 1-.6 1.7H9.6L9 20.3l-2-1-2.4.8L2 15.9l1.5-1.8v-2.2L2 10.2l2.5-4.4 2.4.7 2-1.1z M12 9a3.5 3.5 0 1 0 .1 0',
  add: 'M12 5v14M5 12h14',
  right: 'M9 6l6 6-6 6',
  down: 'M6 9l6 6 6-6',
  arrow: 'M3 12h18m-6-6 6 6-6 6',
  menu: 'M3 6h18M3 12h18M3 18h18',
  close: 'M6 6l12 12M6 18 18 6',
  search: 'M10 3a7 7 0 1 0 .01 0M15 15l6 6',
  stop: 'M8 2h8l6 6v8l-6 6H8l-6-6V8zM9 9h6v6H9z',
  check: 'M4 12l5 5L20 6',
  refresh: 'M20 5v6h-6 M20 11a8 8 0 1 0-2 7',
  clock: 'M12 2a10 10 0 1 0 .01 0M12 6v6l4 2',
  terminal: 'M4 6l6 6-6 6M13 18h7',
  pause: 'M8 5v14m8-14v14',
  edit: 'M16 4l4 4-12 12H4v-4z M13 7l4 4',
  play: 'M6 4l13 8L6 20z',
  alert: 'M12 3 2 21h20z M12 9v4m0 4h.01',
  star: 'm12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z',
  data: 'M3 6c0-5 18-5 18 0s-18 5-18 0v12c0 5 18 5 18 0V6M3 12c0 5 18 5 18 0',
  export: 'M12 3v12m-5-5 5 5 5-5M4 15v6h16v-6',
  bell: 'M3 17q2-1 2-7a7 7 0 1 1 14 0q0 6 2 7zM10 20q2 3 4 0',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3',
  panel: 'M3 4h18v16H3zM9 4v16',
  link: 'M9 15l6-6M13 6l2-2a4 4 0 0 1 6 6l-3 3M6 11l-3 3a4 4 0 1 0 6 6l2-2',
  eye: 'M2 12q10-15 20 0-10 15-20 0M12 9a3 3 0 1 0 .01 0',
  plus: 'M12 5v14M5 12h14',
  spark: 'M10 5q0 8 8 8-8 0-8 8 0-8-8-8 8 0 8-8ZM19 2v6m-3-3h6',
  server: 'M3 4h18v6H3zM3 14h18v6H3zM7 7h.1M7 17h.1',
};
export const icon = (name, size = 18) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name] || paths.cube}"/></svg>`;

// Perspektivisches, deterministisches Höhenfeld für die Projekttitel.
export function landscape() {
  let mesh = '',
    stars = '';
  const rnd = (i) => Math.abs(Math.sin(i * 133.74) * 7919) % 1;
  for (let i = 0; i < 97; i++)
    stars += `<circle cx="${Math.floor(230 + rnd(i) * 490)}" cy="${Math.floor(rnd(i + 3) * 135)}" r="${i % 9 ? 0.65 : 1.35}" opacity="${0.25 + rnd(i) * 0.6}"/>`;
  const height = (x, z) =>
    Math.exp(-((x - 525 + z * 2) ** 2) / 4300 - (z - 10) ** 2 / 55) * 80 +
    Math.exp(-((x - 653 - z) ** 2) / 5600 - (z - 15) ** 2 / 65) * 52 +
    Math.exp(-((x - 397 - z * 1.5) ** 2) / 2900 - (z - 13) ** 2 / 59) * 46;
  for (let z = 0; z < 33; z++) {
    const pts = [];
    for (let i = 0; i < 74; i++) {
      const x = 230 + i * 7.2 + z * 1.15;
      const h = height(x, z);
      const y =
        110 +
        z * 3.48 -
        h * (1 + 0.07 * Math.sin(x * 0.33 + z * 0.35) + 0.052 * Math.cos(x * 0.94 + z * 0.43)) +
        11 * Math.sin(x * 0.036 + z * 0.091) +
        4 * Math.cos(x * 0.087 - z * 0.12) +
        9 * Math.sin(x * 0.018 - z * 0.25);
      pts.push(x.toFixed(1) + ',' + y.toFixed(1));
    }
    mesh += `<path d="M${pts.join(' L')}V250H180Z" fill="url(#ridge)" stroke="url(#trace)" stroke-width="${z === 10 ? 1.6 : 0.85}" opacity="${0.45 + 0.53 * Math.sin(z * 0.1)}"/>`;
  }
  return `<svg aria-hidden="true" class="landscape" viewBox="0 0 740 216" preserveAspectRatio="xMaxYMid slice">
    <defs>
      <linearGradient id="trace"><stop stop-color="#39377c"/><stop offset=".38" stop-color="#9f88fd"/><stop offset=".65" stop-color="#80d3ff"/><stop offset="1" stop-color="#6550e3"/></linearGradient>
      <linearGradient id="ridge" x2="0" y2="1"><stop stop-color="#4846ab"/><stop offset=".7" stop-color="#191a43"/><stop offset="1" stop-color="#111727"/></linearGradient>
      <radialGradient id="sun"><stop stop-color="#646eff" stop-opacity=".65"/><stop offset="1" stop-color="#201e50" stop-opacity="0"/></radialGradient>
      <linearGradient id="fade"><stop stop-color="black"/><stop offset=".28" stop-color="black"/><stop offset=".69" stop-color="white"/></linearGradient>
      <mask id="f"><rect width="100%" height="100%" fill="url(#fade)"/></mask>
    </defs>
    <g mask="url(#f)"><ellipse cx="535" cy="111" rx="305" ry="180" fill="url(#sun)"/><g fill="#e1e9ff">${stars}</g>
    <g stroke="#c3cdff" stroke-width=".8" opacity=".23" fill="none"><circle cx="514" cy="118" r="94"/><circle cx="514" cy="118" r="120" stroke-dasharray="2 6"/><path d="M514 5v119M307 111h430"/></g>
    ${mesh}</g></svg>`;
}
