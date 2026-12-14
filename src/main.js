// Progressive enhancement only: every section, image and link works without this file.
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

// YouTube: a thumbnail link until clicked, then the real player (no YouTube code loads before that).
document.querySelectorAll('a.yt[data-yt]').forEach((link) => {
  link.addEventListener('click', (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    const iframe = document.createElement('iframe');
    iframe.src = `https://www.youtube-nocookie.com/embed/${link.dataset.yt}?autoplay=1&rel=0`;
    iframe.title = link.dataset.title || 'YouTube video';
    iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
    iframe.allowFullscreen = true;
    iframe.className = 'yt__player';
    link.replaceWith(iframe);
    iframe.focus();
  });
});

// Hero video: plays muted only when motion is welcome, with a visible pause control.
const hero = document.getElementById('hero-video');
const toggle = document.querySelector('[data-video-toggle]');
if (hero && toggle) {
  const sync = () => {
    const playing = !hero.paused;
    toggle.textContent = playing ? 'Pause' : 'Play';
    toggle.setAttribute('aria-pressed', String(!playing));
  };
  toggle.hidden = false;
  toggle.addEventListener('click', () => (hero.paused ? hero.play() : hero.pause()));
  hero.addEventListener('play', sync);
  hero.addEventListener('pause', sync);
  if (!reduceMotion.matches) hero.play().catch(sync);
  sync();
  // Stop the loop when it is off screen.
  new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting && !hero.paused) { hero.pause(); hero.dataset.autoPaused = '1'; }
    else if (entry.isIntersecting && hero.dataset.autoPaused) { delete hero.dataset.autoPaused; hero.play().catch(sync); }
  }).observe(hero);
}

// Only one clip plays at a time.
document.addEventListener('play', (event) => {
  document.querySelectorAll('video').forEach((v) => { if (v !== event.target && v !== hero) v.pause(); });
  if (event.target !== hero && hero && !hero.paused) hero.pause();
}, true);

// Close the phone menu after a jump.
const menu = document.querySelector('.nav__menu');
menu?.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => menu.removeAttribute('open')));
