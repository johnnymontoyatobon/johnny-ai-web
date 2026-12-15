// Hero: eighteen pieces that start scattered, close into a ring and open into an arc as the page scrolls.
// Written for this site, no libraries. Without this file (or with reduced motion) the CSS ring in site.css stays.
const TAU = Math.PI * 2;
const turnOf = ([x, y]) => (Math.atan2(x, y) + TAU + 0.12) % TAU;

// Scattered spots, as fractions of half the stage. The middle stays free for the name.
// Sorted by direction from the bottom, so each piece flies straight out to its place in the ring.
const SPOTS = [
  [-0.66, -0.3], [0.5, -0.86], [-0.2, -0.86], [0.93, 0.04], [-0.88, 0.52], [0.2, 0.84],
  [0.67, -0.36], [-0.56, -0.8], [0.88, 0.6], [-0.16, 0.88], [-0.94, -0.1], [0.16, -0.8],
  [-0.64, 0.24], [0.64, 0.22], [0.86, -0.7], [-0.52, 0.76], [-0.86, -0.74], [0.54, 0.74],
].sort((a, b) => turnOf(a) - turnOf(b));
// How near each scattered piece looks: 1 is the ring size.
const DEPTH = [1.5, 0.8, 1.1, 1.35, 1.15, 1.4, 1.2, 0.75, 1.45, 0.8, 0.85, 0.95, 0.8, 1.5, 1.1, 1.3, 1.25, 0.85];

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const easeOut = (t) => 1 - (1 - t) ** 4;
const span = (p, from, to) => clamp((p - from) / (to - from));

export function startHeroMorph(section, reduceMotion) {
  const stage = section.querySelector('.morph__stage');
  const text = section.querySelector('.morph__text');
  const toggle = section.querySelector('[data-motion-toggle]');
  const words = document.documentElement.lang === 'es' ? { play: 'Reanudar', pause: 'Pausar', motion: 'movimiento de fondo' } : { play: 'Play', pause: 'Pause', motion: 'background motion' };
  const pieces = [...section.querySelectorAll('.piece')];
  const count = pieces.length;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  let box = null;
  let live = false;
  let visible = true;
  let paused = false;
  let frame = 0;
  let last = 0;
  let clock = 0; // seconds of idle drift, stops with the pause button
  let drift = 0; // pieces the ring has turned on its own
  let opened = 0; // 0 to 1, the opening burst
  let shown = 0; // smoothed scroll progress
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

  const measure = () => {
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    const stacked = getComputedStyle(stage).getPropertyValue('--stacked').trim() === '1';
    const textH = text.offsetHeight;
    // On phones the pieces own the space above the text; on desktop the text sits inside the ring.
    const area = stacked ? h - textH - 24 : h;
    const cy = area / 2;
    const ringN = stacked ? count - 1 : count;
    const radius = stacked ? Math.min(w * 0.41, (area / 2 - 8) / 1.2) : Math.min(w * 0.36, (h / 2 - 12) / 1.17);
    const ringH = ((TAU * radius) / ringN) * (stacked ? 1.14 : 0.94);
    const pieceH = pieces[0].offsetHeight;
    const pieceW = pieces[0].offsetWidth;
    const arcScale = stacked ? Math.min(0.78, (area * 0.34) / pieceH) : 1;
    const nadir = stacked ? area - (pieceH * arcScale) / 2 - 6 : h - pieceH / 2 - 22;
    const cupTop = nadir - (pieceH * arcScale) / 2 - 20; // free space above the arc
    const textScale = stacked ? 1 : Math.min(1, (cupTop - 24) / textH);
    box = {
      w, h, stacked, cy, ringN, radius, nadir, arcScale, textScale,
      ringScale: ringH / pieceH,
      ringStep: (TAU * radius) / ringN,
      arcR: w * (stacked ? 1 : 0.78),
      arcStep: pieceW * arcScale * 1.14,
      spreadX: w / 2, spreadY: area / 2,
      textLift: stacked ? 0 : (cupTop + 8) / 2 - h / 2,
      centerScale: (radius * 0.98) / pieceH,
      centerArcY: cupTop / 2, centerArcScale: Math.min(1.3, (cupTop - 28) / pieceH),
      range: section.offsetHeight - h,
      stageTop: parseFloat(getComputedStyle(stage).top) || 0,
    };
  };

  const progress = () => clamp((box.stageTop - section.getBoundingClientRect().top) / Math.max(1, box.range));

  const draw = () => {
    const p = shown;
    const b = box;
    const burst = easeOut(opened);
    // Which piece sits at the bottom: turned by the scroll and by a slow idle drift.
    const focus = span(p, 0.3, 0.55) * 5 + ease(span(p, 0.74, 1)) * 6 + drift;
    // The ring opens at the top and unrolls into the arc: same curve, the radius and the spacing grow.
    const open = ease(span(p, 0.5, 0.76));
    const radius = b.radius * (b.arcR / b.radius) ** open;
    const step = mix(b.ringStep, b.arcStep, open) / radius;
    const bottom = mix(b.cy + b.radius, b.nadir, open);
    const half = b.ringN / 2;

    pieces.forEach((el, i) => {
      // A small stagger so the pieces travel as a flock instead of a block.
      const lag = ((i * 7) % count) / count;
      const toRing = ease(span(p, 0.04 + lag * 0.08, 0.22 + lag * 0.08));
      const isCenter = b.stacked && i === 0;
      const slot = b.stacked ? i - 1 : i;

      const depth = DEPTH[i];
      const [sx, sy] = SPOTS[Math.max(0, slot)];
      const bob = Math.sin(clock * 0.55 + i * 1.7);
      let x = isCenter ? 0 : sx * b.spreadX * (b.stacked ? 0.84 : 0.92) * burst;
      let y = b.cy + (isCenter ? 0 : sy * b.spreadY * (b.stacked ? 0.82 : 0.84) * burst) + bob * 9 * depth;
      let s = (isCenter ? b.centerScale * 0.94 : b.ringScale * depth) * mix(0.3, 1, burst);
      let r = isCenter ? 0 : (((i * 47) % 23) - 11) * burst + bob * 1.5;
      let fade = 1;
      let near = 0;

      if (isCenter) {
        y = mix(y, b.cy, toRing);
        s = mix(s, b.centerScale, toRing);
        y = mix(y, b.centerArcY, open);
        s = mix(s, b.centerArcScale, open);
      } else {
        const gap = ((((slot - focus + half) % b.ringN) + b.ringN) % b.ringN) - half;
        const a = gap * step;
        near = 1 - clamp(Math.abs(gap) / 1.4);
        x = mix(x, Math.sin(a) * radius, toRing);
        y = mix(y, bottom - (1 - Math.cos(a)) * radius, toRing);
        s = mix(s, mix(b.ringScale, b.arcScale * (0.94 + near * 0.08), open), toRing);
        r = mix(r, mix(Math.sin(a) * 5, (-a * 180) / Math.PI, open), toRing);
        fade = mix(1, clamp((half - Math.abs(gap)) / 0.7), clamp(open * 8)); // pieces change ends out of sight
      }

      const lift = mix(depth, 0.5, toRing);
      x += pointer.x * 24 * lift;
      y += pointer.y * 18 * lift;
      el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) translate(-50%, -50%) rotate(${r.toFixed(2)}deg) scale(${s.toFixed(4)})`;
      el.style.opacity = (clamp(burst * 2.2 - lag * 0.6) * fade).toFixed(3);
      el.style.zIndex = isCenter ? 30 : Math.round(mix(depth * 10, 10 + near * 10, toRing));
    });

    text.style.transform = b.stacked ? '' : `translate3d(0, ${(b.textLift * open).toFixed(2)}px, 0) scale(${mix(1, b.textScale, open).toFixed(4)})`;
    stage.style.setProperty('--glow', (0.6 + 0.4 * Math.sin(Math.PI * clamp(p * 1.4))).toFixed(3));
  };

  const tick = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    if (!paused) clock += dt;
    if (shown < 0.04) drift = 0;
    else if (!paused) drift += dt * 0.09;
    opened = clamp(opened + dt / 1.3);
    const target = progress();
    const k = 1 - Math.exp(-dt * 11);
    shown = Math.abs(target - shown) < 0.0002 ? target : mix(shown, target, k);
    pointer.x = mix(pointer.x, pointer.tx, 1 - Math.exp(-dt * 5));
    pointer.y = mix(pointer.y, pointer.ty, 1 - Math.exp(-dt * 5));
    draw();
    frame = visible && live ? requestAnimationFrame(tick) : 0;
  };

  const run = () => {
    if (frame || !visible || !live) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };

  const setLive = (on) => {
    live = on;
    section.classList.toggle('is-live', on);
    document.documentElement.classList.toggle('morph-ready', on);
    toggle.hidden = !on;
    if (on) {
      measure();
      shown = progress();
      if (shown > 0.02) opened = 1; // reloaded mid-page: no opening burst
      run();
    } else {
      cancelAnimationFrame(frame);
      frame = 0;
      text.style.transform = '';
      pieces.forEach((el) => ['transform', 'opacity', 'z-index'].forEach((name) => el.style.removeProperty(name)));
    }
  };

  // Landscape phones have no room for the ring: they keep the simple layout.
  const roomy = window.matchMedia('(min-height: 30rem)');
  const decide = () => setLive(!reduceMotion.matches && roomy.matches);
  reduceMotion.addEventListener('change', decide);
  roomy.addEventListener('change', decide);

  new ResizeObserver(() => { if (live) { measure(); draw(); } }).observe(stage);
  document.fonts?.ready.then(() => { if (live) measure(); });
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; run(); }).observe(section);

  if (finePointer) {
    stage.addEventListener('pointermove', (event) => {
      pointer.tx = -((event.clientX / window.innerWidth) * 2 - 1);
      pointer.ty = -((event.clientY / window.innerHeight) * 2 - 1);
    });
    stage.addEventListener('pointerleave', () => { pointer.tx = 0; pointer.ty = 0; });
  }

  toggle.addEventListener('click', () => {
    paused = !paused;
    toggle.textContent = paused ? words.play : words.pause;
    toggle.setAttribute('aria-label', `${toggle.textContent} ${words.motion}`);
  });

  decide();
}
