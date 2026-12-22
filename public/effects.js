/* ============================================================================
   SysCore Dynamic Theme & Effects Runtime Controller
   - NEXUS · lokale Schriften, ohne SysCore-Dienste
   - Live-Anwendung im Design-Editor ohne Seiten-Reload
   - GPU-freundlicher Maus-Spotlight & 60fps Glitzer-/Partikel-Canvas
   ============================================================================ */
(function () {
  function hexToRgb(hex) {
    const clean = String(hex || '')
      .replace('#', '')
      .trim();
    if (clean.length !== 6) return '16, 185, 129';
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return '16, 185, 129';
    return `${r}, ${g}, ${b}`;
  }

  function ensureOverlayNodes() {
    if (!document.getElementById('sc-ambient-aurora')) {
      const aur = document.createElement('div');
      aur.id = 'sc-ambient-aurora';
      aur.innerHTML = '<div class="sc-orb-a"></div><div class="sc-orb-b"></div>';
      document.body.prepend(aur);
    }
    if (!document.getElementById('sc-cyber-grid')) {
      const gr = document.createElement('div');
      gr.id = 'sc-cyber-grid';
      document.body.prepend(gr);
    }
    if (!document.getElementById('sc-sparkle-canvas')) {
      const cv = document.createElement('canvas');
      cv.id = 'sc-sparkle-canvas';
      document.body.prepend(cv);
    }
    if (!document.getElementById('sc-scanlines')) {
      const sl = document.createElement('div');
      sl.id = 'sc-scanlines';
      document.body.prepend(sl);
    }
  }

  let _tiltBound = false;
  let _tiltDeg = 6;
  function bindCardTilt() {
    if (_tiltBound) return;
    _tiltBound = true;
    let lastCard = null;
    document.addEventListener(
      'pointermove',
      (e) => {
        if (document.documentElement.getAttribute('data-fx-card-tilt') !== '1') return;
        const card = e.target && e.target.closest ? e.target.closest('.sys-card') : null;
        if (lastCard && lastCard !== card) {
          lastCard.style.transform = '';
          lastCard = null;
        }
        if (!card) return;
        lastCard = card;
        const rect = card.getBoundingClientRect();
        const px = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
        const py = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
        card.style.transform = `perspective(900px) rotateX(${(-py * _tiltDeg).toFixed(2)}deg) rotateY(${(px * _tiltDeg).toFixed(2)}deg)`;
      },
      { passive: true }
    );
  }

  let _clickFxBound = false;
  function bindClickEffects() {
    if (_clickFxBound) return;
    _clickFxBound = true;
    document.addEventListener(
      'click',
      (e) => {
        if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const root = document.documentElement;
        if (
          root.getAttribute('data-fx-button-ripple') === '1' &&
          e.target &&
          e.target.closest &&
          e.target.closest('button, a')
        ) {
          const dot = document.createElement('span');
          dot.className = 'sc-ripple-dot';
          dot.style.left = `${e.clientX}px`;
          dot.style.top = `${e.clientY}px`;
          document.body.appendChild(dot);
          setTimeout(() => dot.remove(), 580);
        }
        if (root.getAttribute('data-fx-click-sparks') === '1') {
          for (let i = 0; i < 7; i++) {
            const sp = document.createElement('span');
            sp.className = 'sc-click-spark';
            sp.style.left = `${e.clientX}px`;
            sp.style.top = `${e.clientY}px`;
            const ang = (Math.PI * 2 * i) / 7 + Math.random() * 0.4;
            const dist = 16 + Math.random() * 24;
            sp.style.setProperty('--sx', `${(Math.cos(ang) * dist).toFixed(1)}px`);
            sp.style.setProperty('--sy', `${(Math.sin(ang) * dist).toFixed(1)}px`);
            document.body.appendChild(sp);
            setTimeout(() => sp.remove(), 500);
          }
        }
      },
      { passive: true }
    );
  }

  let _spotlightBound = false;
  function bindCursorSpotlight() {
    if (_spotlightBound) return;
    _spotlightBound = true;
    document.addEventListener(
      'pointermove',
      (e) => {
        if (document.documentElement.getAttribute('data-fx-cursor-spotlight') !== '1') return;
        const card = e.target && e.target.closest ? e.target.closest('.sys-card') : null;
        if (!card) return;
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--sc-mx', `${e.clientX - rect.left}px`);
        card.style.setProperty('--sc-my', `${e.clientY - rect.top}px`);
      },
      { passive: true }
    );
  }

  let _sparkleRaf = null;
  let _sparkleState = null;

  function stopSparkles() {
    if (_sparkleRaf) {
      cancelAnimationFrame(_sparkleRaf);
      _sparkleRaf = null;
    }
    const cv = document.getElementById('sc-sparkle-canvas');
    if (cv) {
      const ctx = cv.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, cv.width, cv.height);
    }
  }

  function startSparkles(theme) {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      stopSparkles();
      return;
    }
    ensureOverlayNodes();
    const cv = document.getElementById('sc-sparkle-canvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      cv.width = window.innerWidth;
      cv.height = window.innerHeight;
    };
    resize();

    const fxP = theme.fx_params || {};
    const pSpark = fxP.fx_sparkle_particles || {};
    const strength = Math.max(0.2, Math.min(1, Number(pSpark.intensity ?? theme.fx_intensity ?? 75) / 100));
    const densMul = Math.max(
      0.25,
      Math.min(1.6, Number(pSpark.density ?? theme.fx_particle_density ?? 100) / 100)
    );
    const speedMul = Math.max(0.25, Math.min(2.0, Number(pSpark.speed ?? theme.fx_speed ?? 100) / 100));
    const count = Math.round((24 + strength * 34) * densMul);
    const rgb1 = hexToRgb(theme.color_accent || '#10b981');
    const rgb2 = hexToRgb(theme.color_accent_2 || '#06b6d4');

    const isLightMode = (theme.color_mode || 'dark') === 'light';
    const particles = Array.from({ length: count }, (_, i) => ({
      x: Math.random() * cv.width,
      y: Math.random() * cv.height,
      r: 0.9 + Math.random() * 1.9,
      vx: (Math.random() - 0.5) * 0.28 * speedMul,
      vy: (-0.12 - Math.random() * 0.34) * speedMul,
      phase: Math.random() * Math.PI * 2,
      speed: (0.018 + Math.random() * 0.03) * speedMul,
      color: i % 3 === 0 ? (isLightMode ? '15, 23, 42' : '255, 255, 255') : i % 2 === 0 ? rgb1 : rgb2,
      star: i % 5 === 0,
    }));

    _sparkleState = { particles, strength };
    if (_sparkleRaf) cancelAnimationFrame(_sparkleRaf);

    const tick = () => {
      if (document.documentElement.getAttribute('data-fx-sparkle-particles') !== '1') {
        stopSparkles();
        return;
      }
      if (!document.hidden) {
        if (cv.width !== window.innerWidth || cv.height !== window.innerHeight) resize();
        ctx.clearRect(0, 0, cv.width, cv.height);
        for (const p of _sparkleState.particles) {
          p.x += p.vx;
          p.y += p.vy;
          p.phase += p.speed;
          if (p.y < -10) {
            p.y = cv.height + 10;
            p.x = Math.random() * cv.width;
          }
          if (p.x < -10) p.x = cv.width + 10;
          if (p.x > cv.width + 10) p.x = -10;

          const twinkle = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(p.phase));
          const alpha = twinkle * 0.55 * _sparkleState.strength;
          ctx.fillStyle = `rgba(${p.color}, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();

          if (p.star && twinkle > 0.72) {
            const arm = p.r * 3.2;
            ctx.strokeStyle = `rgba(${p.color}, ${(alpha * 0.75).toFixed(3)})`;
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(p.x - arm, p.y);
            ctx.lineTo(p.x + arm, p.y);
            ctx.moveTo(p.x, p.y - arm);
            ctx.lineTo(p.x, p.y + arm);
            ctx.stroke();
          }
        }
      }
      _sparkleRaf = requestAnimationFrame(tick);
    };
    _sparkleRaf = requestAnimationFrame(tick);
  }

  const FX_ATTR_MAP = {
    fx_logo_glow: 'data-fx-logo-glow',
    fx_animated_borders: 'data-fx-animated-borders',
    fx_card_sheen: 'data-fx-card-sheen',
    fx_cursor_spotlight: 'data-fx-cursor-spotlight',
    fx_ambient_aurora: 'data-fx-ambient-aurora',
    fx_sparkle_particles: 'data-fx-sparkle-particles',
    fx_neon_glow: 'data-fx-neon-glow',
    fx_card_lift: 'data-fx-card-lift',
    fx_glassmorphism: 'data-fx-glassmorphism',
    fx_input_aura: 'data-fx-input-aura',
    fx_cyber_grid: 'data-fx-cyber-grid',
    fx_smooth_motion: 'data-fx-smooth-motion',
    fx_card_tilt: 'data-fx-card-tilt',
    fx_button_ripple: 'data-fx-button-ripple',
    fx_text_shimmer: 'data-fx-text-shimmer',
    fx_edge_pulse: 'data-fx-edge-pulse',
    fx_magnetic_nav: 'data-fx-magnetic-nav',
    fx_scanlines: 'data-fx-scanlines',
    fx_floating_badges: 'data-fx-floating-badges',
    fx_click_sparks: 'data-fx-click-sparks',
  };

  const FONT_APPLY_ATTRS = {
    font_apply_body: 'data-font-apply-body',
    font_apply_headings: 'data-font-apply-headings',
    font_apply_mono: 'data-font-apply-mono',
    font_apply_nav: 'data-font-apply-nav',
    font_apply_controls: 'data-font-apply-controls',
    font_apply_tables: 'data-font-apply-tables',
  };

  function applyTheme(theme) {
    const root = document.documentElement;
    if (!theme || !theme.is_custom) {
      root.removeAttribute('data-sc-theme-custom');
      root.removeAttribute('data-sc-density');
      root.removeAttribute('data-logo-mode');
      root.removeAttribute('data-theme-mode');
      Object.values(FX_ATTR_MAP).forEach((attr) => root.removeAttribute(attr));
      Object.values(FONT_APPLY_ATTRS).forEach((attr) => root.removeAttribute(attr));
      stopSparkles();

      return;
    }

    ensureOverlayNodes();
    root.setAttribute('data-sc-theme-custom', '1');
    root.setAttribute('data-sc-density', theme.spacing_density || 'normal');
    root.setAttribute('data-logo-mode', theme.logo_mode || 'split');
    root.setAttribute('data-theme-mode', theme.color_mode === 'light' ? 'light' : 'dark');

    // A mode-only edit can retain every colour from the dark preset.
    // Preserve readable custom light colours, including both built-in light palettes.
    if (theme.color_mode === 'light') {
      theme = { ...theme };
      const luminance = (hex) =>
        hexToRgb(hex)
          .split(',')
          .map(Number)
          .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
      for (const [field, fallback] of Object.entries({
        color_bg_canvas: '#f1f5f9',
        color_bg_surface: '#ffffff',
        color_border: '#cbd5e1',
        color_text_primary: '#0f172a',
        color_text_muted: '#475569',
      })) {
        const value = theme[field];
        if (!value || (field.startsWith('color_text') ? luminance(value) > 102 : luminance(value) < 180)) {
          theme[field] = fallback;
        }
      }
    }
    const s = root.style;
    s.setProperty('--sc-logo-single-h', `${theme.logo_single_height ?? 42}px`);
    s.setProperty('--sc-logo-symbol-h', `${theme.logo_symbol_height ?? 38}px`);
    s.setProperty('--sc-logo-text-h', `${theme.logo_text_height ?? 26}px`);
    s.setProperty('--sc-logo-gap', `${theme.logo_gap ?? 10}px`);
    s.setProperty('--sc-logo-opacity', String(Math.max(0.3, Math.min(1, (theme.logo_opacity ?? 100) / 100))));
    s.setProperty(
      '--sc-logo-hover-scale',
      String(Math.max(1, Math.min(1.25, (theme.logo_hover_scale ?? 105) / 100)))
    );
    s.setProperty(
      '--sc-logo-glow-str',
      String(Math.max(0.25, Math.min(1.8, (theme.logo_glow_strength ?? 100) / 100)))
    );
    s.setProperty('--sc-logo-glow-x', `${theme.logo_glow_offset_x ?? 0}px`);
    s.setProperty('--sc-logo-glow-y', `${theme.logo_glow_offset_y ?? 0}px`);
    s.setProperty(
      '--sc-logo-glow-spread',
      String(Math.max(0.5, Math.min(2.0, (theme.logo_glow_spread ?? 100) / 100)))
    );

    const fxP = theme.fx_params || {};
    const pBord = fxP.fx_animated_borders || {};
    const pSpot = fxP.fx_cursor_spotlight || {};
    const pTilt = fxP.fx_card_tilt || {};
    const pGrid = fxP.fx_cyber_grid || {};
    s.setProperty('--sc-grid-size', `${pGrid.grid_size ?? 38}px`);
    s.setProperty('--sc-grid-opacity', String(Math.max(0.2, Math.min(2, (pGrid.opacity ?? 100) / 100))));
    s.setProperty('--sc-accent', theme.color_accent || '#10b981');
    s.setProperty('--sc-accent-rgb', hexToRgb(theme.color_accent || '#10b981'));
    s.setProperty('--sc-accent2', theme.color_accent_2 || '#06b6d4');
    s.setProperty('--sc-accent2-rgb', hexToRgb(theme.color_accent_2 || '#06b6d4'));
    s.setProperty('--sc-bg-canvas', theme.color_bg_canvas || '#090d16');
    s.setProperty('--sc-bg-surface', theme.color_bg_surface || '#0e1524');
    s.setProperty('--sc-surface-rgb', hexToRgb(theme.color_bg_surface || '#0e1524'));
    s.setProperty('--sc-border', theme.color_border || '#1f2937');
    s.setProperty('--sc-text-primary', theme.color_text_primary || '#e5e7eb');
    s.setProperty('--sc-text-muted', theme.color_text_muted || '#9ca3af');
    s.setProperty('--sc-font-size', `${theme.font_size_base || 14}px`);
    s.setProperty('--sc-font-size-mono', `${theme.font_size_mono || 13}px`);
    s.setProperty('--sc-heading-scale', String(Number(theme.heading_scale || 100) / 100));
    s.setProperty('--sc-heading-weight', String(theme.heading_weight || 700));
    s.setProperty('--sc-letter-spacing', `${theme.letter_spacing || 0}em`);
    s.setProperty('--sc-line-height', String(theme.line_height || 1.5));
    s.setProperty('--sc-radius-card', `${theme.radius_card ?? 16}px`);
    s.setProperty('--sc-radius-control', `${theme.radius_control ?? 12}px`);
    s.setProperty(
      '--sc-surface-alpha',
      String(Math.max(0.45, Math.min(1, (theme.surface_opacity ?? 92) / 100)))
    );
    s.setProperty(
      '--sc-sidebar-alpha',
      String(Math.max(0.45, Math.min(1, (theme.sidebar_opacity ?? 85) / 100)))
    );
    s.setProperty('--sc-glass-blur', `${theme.glass_blur ?? 12}px`);
    s.setProperty('--sc-fx-str', String(Math.max(0.2, Math.min(1, (theme.fx_intensity ?? 75) / 100))));
    s.setProperty(
      '--sc-fx-speed',
      String(Math.max(0.25, Math.min(2, (pBord.speed ?? theme.fx_speed ?? 100) / 100)))
    );
    s.setProperty('--sc-border-width', `${pBord.border_width ?? theme.fx_border_width ?? 1.5}px`);
    s.setProperty('--sc-spotlight-size', `${pSpot.size ?? theme.fx_spotlight_size ?? 420}px`);
    s.setProperty(
      '--sc-glow-spread',
      String(Math.max(0.5, Math.min(1.8, (theme.fx_glow_spread ?? 100) / 100)))
    );
    _tiltDeg = Number(pTilt.tilt_deg ?? theme.fx_tilt_strength ?? 6);

    const uiFont =
      theme.font_ui && theme.font_ui !== 'System Standard'
        ? `"${theme.font_ui}", ui-sans-serif, system-ui, sans-serif`
        : 'ui-sans-serif, system-ui, -apple-system, sans-serif';
    const headFont =
      theme.font_heading && theme.font_heading !== 'Wie UI-Schrift'
        ? `"${theme.font_heading}", ${uiFont}`
        : uiFont;
    const monoFont =
      theme.font_mono && theme.font_mono !== 'System Mono'
        ? `"${theme.font_mono}", ui-monospace, SFMono-Regular, monospace`
        : 'ui-monospace, SFMono-Regular, Menlo, monospace';
    const navFont =
      theme.font_nav && theme.font_nav !== 'Wie UI-Schrift' ? `"${theme.font_nav}", ${uiFont}` : uiFont;
    const ctrlFont =
      theme.font_controls && theme.font_controls !== 'Wie UI-Schrift'
        ? `"${theme.font_controls}", ${uiFont}`
        : uiFont;

    s.setProperty('--sc-font-ui', uiFont);
    s.setProperty('--sc-font-heading', headFont);
    s.setProperty('--sc-font-mono', monoFont);
    s.setProperty('--sc-font-nav', navFont);
    s.setProperty('--sc-font-controls', ctrlFont);

    Object.entries(FONT_APPLY_ATTRS).forEach(([k, attr]) => {
      if (theme[k] !== false) root.setAttribute(attr, '1');
      else root.removeAttribute(attr);
    });

    Object.entries(FX_ATTR_MAP).forEach(([k, attr]) => {
      if (theme[k]) root.setAttribute(attr, '1');
      else root.removeAttribute(attr);
    });

    if (theme.fx_cursor_spotlight) bindCursorSpotlight();
    if (theme.fx_card_tilt) bindCardTilt();
    if (theme.fx_button_ripple || theme.fx_click_sparks) bindClickEffects();
    if (theme.fx_sparkle_particles) startSparkles(theme);
    else stopSparkles();
  }

  window.NexusTheme = { apply: applyTheme };
})();
