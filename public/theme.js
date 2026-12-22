import { h, btn, panel } from './view.js';
import { options } from './forms.js';
const dark = {
  color_mode: 'dark',
  color_bg_canvas: '#0c0e14',
  color_bg_surface: '#151820',
  color_border: '#292d3a',
  color_text_primary: '#f0f2fb',
  color_text_muted: '#9ba3b7',
  color_accent: '#aaa3ff',
  color_accent_2: '#77c5ff',
  color_action: '#6e60dc',
};
const light = {
  color_mode: 'light',
  color_bg_canvas: '#f3f5fa',
  color_bg_surface: '#ffffff',
  color_border: '#d9dfeb',
  color_text_primary: '#182139',
  color_text_muted: '#5b6580',
  color_accent: '#5e4dcb',
  color_accent_2: '#3067ba',
  color_action: '#6552dc',
};
const presets = [
  ['Orbit', dark],
  ['Porzellan', light],
  [
    'Nordlicht',
    {
      ...dark,
      color_accent: '#5de0cb',
      color_accent_2: '#7bbaff',
      color_bg_canvas: '#081416',
      color_bg_surface: '#102123',
      color_border: '#22393c',
      color_action: '#16776e',
      fx_ambient_aurora: true,
    },
  ],
  [
    'Kupfer',
    {
      ...dark,
      color_bg_canvas: '#181416',
      color_bg_surface: '#221d1f',
      color_border: '#413237',
      color_accent: '#ffb989',
      color_text_primary: '#fff8eb',
      color_text_muted: '#bfb1aa',
      color_action: '#a04d32',
    },
  ],
  [
    'Tinte',
    {
      ...light,
      color_bg_canvas: '#f8f6f1',
      color_border: '#dad8ce',
      color_accent: '#355956',
      color_action: '#355956',
      font_heading: 'Georgia',
    },
  ],
];
const colors = {
  color_bg_canvas: 'Hintergrund',
  color_bg_surface: 'Flächen',
  color_border: 'Kanten',
  color_text_primary: 'Text',
  color_text_muted: 'Hinweise',
  color_accent: 'Akzent',
  color_accent_2: 'Zweitakzent',
  color_action: 'Aktionen',
};
const fonts = [
  'Segoe UI',
  'Arial',
  'Calibri',
  'Verdana',
  'Georgia',
  'Trebuchet MS',
  'Tahoma',
  'Consolas',
  'Courier New',
  'System Standard',
];
const fontLabels = {
  font_ui: 'Oberfläche',
  font_heading: 'Überschriften',
  font_nav: 'Navigation',
  font_controls: 'Bedienelemente',
  font_mono: 'Code',
};
const ranges = {
  font_size_base: ['Grundgröße', 12, 18, 14],
  font_size_mono: ['Codegröße', 11, 18, 12],
  heading_scale: ['Titel in %', 85, 130, 100],
  line_height: ['Zeilenhöhe', 1.25, 1.9, 1.5, 0.05],
  letter_spacing: ['Laufweite', -0.02, 0.08, 0, 0.005],
  radius_card: ['Kartenradius', 0, 26, 15],
  radius_control: ['Elementradius', 0, 18, 8],
  logo_symbol_height: ['Logohöhe', 20, 42, 32],
  surface_opacity: ['Deckkraft in %', 50, 100, 100],
  sidebar_opacity: ['Seitenleiste in %', 50, 100, 100],
  glass_blur: ['Weichzeichnung', 0, 30, 10],
  fx_intensity: ['Effektstärke', 20, 100, 70],
  fx_speed: ['Tempo', 25, 180, 100],
  fx_spotlight_size: ['Lichtkegel', 100, 700, 390],
  fx_particle_density: ['Partikeldichte', 25, 150, 90],
  fx_border_width: ['Linienstärke', 1, 4, 1],
  fx_tilt_strength: ['Neigung', 1, 8, 3],
};
const effects = {
  logo_glow: 'Logolicht',
  ambient_aurora: 'Polarlicht',
  cyber_grid: 'Raster',
  sparkle_particles: 'Partikel',
  animated_borders: 'Leuchtrahmen',
  card_sheen: 'Glanz',
  cursor_spotlight: 'Mauslicht',
  neon_glow: 'Neon',
  card_lift: 'Anheben',
  glassmorphism: 'Glas',
  input_aura: 'Fokuslicht',
  smooth_motion: 'Übergänge',
  card_tilt: 'Neigung',
  button_ripple: 'Klickwelle',
  text_shimmer: 'Titelschimmer',
  edge_pulse: 'Puls',
  magnetic_nav: 'Navigation',
  scanlines: 'Scanlinien',
  floating_badges: 'Schwebende Statuswerte',
  click_sparks: 'Klickfunken',
};
function sanitize(x) {
  const t = { is_custom: true, color_mode: x.color_mode === 'light' ? 'light' : 'dark' };
  const palette = t.color_mode === 'dark' ? dark : light;
  for (const k in colors) t[k] = /^#[a-f\d]{6}$/i.test(x[k]) ? x[k] : palette[k];
  for (const k in fontLabels)
    t[k] = fonts.includes(x[k])
      ? x[k]
      : k === 'font_mono'
        ? 'Consolas'
        : k === 'font_ui'
          ? 'Segoe UI'
          : 'Wie UI-Schrift';
  for (const [k, [, min, max, def]] of Object.entries(ranges))
    t[k] = Number.isFinite(+x[k]) ? Math.min(max, Math.max(min, +x[k])) : def;
  for (const k in effects) t['fx_' + k] = x['fx_' + k] === true;
  t.spacing_density = ['compact', 'normal', 'wide'].includes(x.spacing_density)
    ? x.spacing_density
    : 'normal';
  return t;
}
const key = 'nexus.theme.v1';
export function current() {
  try {
    return sanitize(JSON.parse(localStorage.getItem(key)) || dark);
  } catch {
    return sanitize(dark);
  }
}
export function apply(t) {
  const clean = sanitize(t);
  window.NexusTheme.apply(clean);
  document.documentElement.style.setProperty('--primary', clean.color_action);
  if (!clean.fx_card_tilt) document.querySelectorAll('.sys-card').forEach((e) => (e.style.transform = ''));
}
export function editor(state, t = current()) {
  const range = ([key, [label, min, max, , step = 1]]) =>
    `<label>${label}<span class="opt"><input type="range" min="${min}" max="${max}" step="${step}" value="${t[key]}" name="${key}"><output>${t[key]}</output></span></label>`;
  const group = (title, body) => panel(title, `<div class="pad fields">${body}</div>`);
  const items = [...presets, ...state.themes.map((t) => [t.name, t.theme])];
  return `<div class="page" id="theme">
    ${panel(
      'Designs',
      `<div class="pad actions">${items
        .map(([name, raw], i) => {
          const x = sanitize(raw);
          return `<button data-theme="${i}" class="preset"><i style="background:${x.color_accent}"></i><i style="background:${x.color_accent_2}"></i>${h(name)}</button>`;
        })
        .join(
          ''
        )}</div>${state.themes.length ? `<div class="pad"><details><summary>Eigene Designs verwalten</summary>${state.themes.map((item) => `<div class="spread">${h(item.name)}${btn('theme-delete', 'Entfernen', 'close', item.id)}</div>`).join('')}</details></div>` : ''}`,
      btn('theme-reset', 'Zurücksetzen', 'refresh')
    )}
    <div class="twocol"><div class="column">
    ${group(
      'Farben',
      Object.entries(colors)
        .map(
          ([k, label]) =>
            `<label>${label}<span class="opt"><input type="color" name="${k}" value="${t[k]}"><output>${t[k]}</output></span></label>`
        )
        .join('')
    )}
    ${group(
      'Schriften',
      Object.entries(fontLabels)
        .map(
          ([k, label]) =>
            `<label>${label}<select name="${k}">${options([...fonts, 'Wie UI-Schrift'], t[k])}</select></label>`
        )
        .join('') + Object.entries(ranges).slice(0, 5).map(range).join('')
    )}
    ${group(
      'Layout',
      `<label>Dichte<select name="spacing_density">${options(
        [
          ['normal', 'Normal'],
          ['compact', 'Kompakt'],
          ['wide', 'Großzügig'],
        ],
        t.spacing_density
      )}</select></label>` + Object.entries(ranges).slice(5, 11).map(range).join('')
    )}
    </div><div class="column">
    ${panel(
      'Live-Vorschau',
      `<div class="pad formstack"><p class="muted">Vorschau auf der gesamten Seite. Speichere das Design, um es dauerhaft zu verwenden.</p>
      <input id="themeName" placeholder="Name des Designs" aria-label="Name des Designs" maxlength="50">
      <div class="actions">${btn('theme-save', 'Design speichern', 'check', '', 'primary')}${btn('theme-export', 'Exportieren', 'export')}${btn('theme-import', 'Importieren', 'log')}<input type="file" id="themeFile" accept=".json" hidden></div></div>`,
      btn('theme-mode', t.color_mode === 'light' ? 'Dunkel' : 'Hell', 'theme')
    )}
    ${group(
      'Effekte aus SysCore',
      Object.entries(effects)
        .map(
          ([k, title]) =>
            `<label class="checkline"><input type="checkbox" name="fx_${k}" ${t['fx_' + k] ? 'checked' : ''}>${title}</label>`
        )
        .join('') + Object.entries(ranges).slice(11).map(range).join('')
    )}
    </div></div></div>`;
}
export function bind(state, post, toast, t = current()) {
  const el = document.querySelector('#theme');
  const reload = (x) => {
    t = sanitize(x);
    apply(t);
    const name = el.querySelector('#themeName').value;
    el.outerHTML = editor(state, t);
    bind(state, post, toast, t);
    document.querySelector('#themeName').value = name;
  };
  el.oninput = (e) => {
    const f = e.target;
    if (!f.name) return;
    t[f.name] = f.type === 'checkbox' ? f.checked : f.value;
    if (f.nextElementSibling?.tagName === 'OUTPUT') f.nextElementSibling.value = f.value;
    apply(t);
  };
  el.querySelector('#themeFile').onchange = async (e) => {
    try {
      const file = e.target.files[0];
      if (!file) return;
      if (file.size > 30000) throw Error('Datei ist zu groß');
      const data = JSON.parse(await file.text());
      if (!data.color_bg_canvas) throw Error('Unbekanntes Format');
      reload(data);
    } catch (error) {
      toast(error.message, true);
    }
  };
  el.onclick = async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    e.stopPropagation();
    if (b.dataset.theme != null) {
      const p = [...presets, ...state.themes.map((t) => [t.name, t.theme])][b.dataset.theme];
      reload(p[1]);
      document.querySelector('#themeName').value = p[0];
      return;
    }
    const clean = sanitize(t);
    try {
      switch (b.dataset.action) {
        case 'theme-delete': {
          if (!confirm('Gespeichertes Design entfernen? Die aktuelle Ansicht bleibt erhalten.')) return;
          await post('remove', { kind: 'themes', id: b.dataset.id });
          state.themes = state.themes.filter((i) => i.id !== b.dataset.id);
          reload(t);
          toast('Design entfernt');
          break;
        }
        case 'theme-mode':
          reload({ ...t, ...(t.color_mode === 'light' ? dark : light) });
          break;
        case 'theme-reset':
          localStorage.removeItem(key);
          reload(dark);
          toast('Standard wiederhergestellt');
          break;
        case 'theme-export': {
          const a = document.createElement('a');
          a.download = 'nexus-theme.json';
          a.href = URL.createObjectURL(
            new Blob([JSON.stringify(clean, null, 2)], { type: 'application/json' })
          );
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 1000);
          break;
        }
        case 'theme-import':
          el.querySelector('#themeFile').click();
          break;
        case 'theme-save': {
          const name = el.querySelector('#themeName').value.trim() || 'Mein Design';
          const old = state.themes.find((x) => x.name === name);
          const saved = await post('theme', { id: old?.id, theme: clean, name });
          localStorage.setItem(key, JSON.stringify(clean));
          if (old) Object.assign(old, saved);
          else state.themes.push(saved);
          reload(clean);
          toast('Design gespeichert');
          break;
        }
      }
    } catch (e) {
      toast(e.message, true);
    }
  };
}
