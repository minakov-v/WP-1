// Nav on scroll — transparent at the very top, solid bg once scrolled,
// hides on scroll-down and reappears on scroll-up (same logic as the
// GSAP version, just driven by a CSS transition instead of a tween).
const siteNav = document.querySelector('.site-nav');
let showNav = () => {};

if (siteNav) {
  let lastY = window.scrollY;
  let hidden = false;

  showNav = () => {
    if (hidden) {
      siteNav.classList.remove('is-hidden');
      hidden = false;
    }
  };

  const hide = () => {
    if (!hidden) {
      siteNav.classList.add('is-hidden');
      hidden = true;
    }
  };

  window.addEventListener(
    'scroll',
    () => {
      // menu is open (scroll is locked, body.nav-open) — leave the nav alone
      if (document.body.classList.contains('nav-open')) return;

      const curY = Math.max(0, window.scrollY);
      siteNav.classList.toggle('is-scrolled', curY > 10);

      if (curY <= 2) {
        showNav();
      } else if (curY > lastY && !hidden) {
        hide();
      } else if (curY < lastY && hidden) {
        showNav();
      }
      lastY = curY;
    },
    { passive: true }
  );
}

// Nav menu — burger toggles a full-screen menu on any screen size
const navBurger = document.getElementById('nav-burger');
const navMenu = document.getElementById('nav-menu');

function setNavOpen(open) {
  navMenu.classList.toggle('is-open', open);
  navBurger.classList.toggle('is-active', open);
  navBurger.setAttribute('aria-expanded', String(open));
  navBurger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  document.body.classList.toggle('nav-open', open);

  // always keep the burger/close button reachable while the menu is open
  if (open) showNav();
}

if (navBurger && navMenu) {
  navBurger.addEventListener('click', () => {
    setNavOpen(!navMenu.classList.contains('is-open'));
  });

  navMenu.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => setNavOpen(false));
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') setNavOpen(false);
  });
}

// Reviews slider. The rating cell next to it is static markup, so the swiper
// only owns the review cells — 3 across on desktop, like the Figma layout.
new Swiper('#review-swiper', {
  slidesPerView: 1,
  loop: true,
  loopAddBlankSlides: false,
  watchOverflow: true,
  pagination: {
    el: '.reviews-pagination',
    clickable: true,
  },
  breakpoints: {
    768: { slidesPerView: 2 },
    1280: { slidesPerView: 3 },
  },
});

// FAQ tabs
const faqTabs = document.querySelectorAll('.faq-tab');
const faqPanels = document.querySelectorAll('.faq-panel');

faqTabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    faqTabs.forEach((t) => t.classList.remove('is-active'));
    faqPanels.forEach((p) => p.classList.remove('is-active'));

    tab.classList.add('is-active');
    document
      .querySelector(`.faq-panel[data-panel="${tab.dataset.tab}"]`)
      .classList.add('is-active');
  });
});

// FAQ accordion
document.querySelectorAll('.faq-question').forEach((question) => {
  question.addEventListener('click', () => {
    question.closest('.faq-item').classList.toggle('is-open');
  });
});

// Footer copyright year — always current, no manual updates needed
const footerYear = document.getElementById('footer-year');
if (footerYear) {
  footerYear.textContent = new Date().getFullYear();
}

// Projects stack — position/overlap is pure CSS (sticky + per-card top).
// This only shrinks and dims a card once the next one has covered it.
const projectCards = document.querySelectorAll('.project-card');

function updateProjectsStack() {
  const vh = window.innerHeight;
  const n = projectCards.length;
  if (!n) return;

  const stickyTops = Array.from(projectCards, (c) => parseFloat(getComputedStyle(c).top) || 0);

  // progress[k]: how far card k+1 has advanced toward covering card k (0–1)
  const progress = [];
  for (let k = 0; k < n - 1; k++) {
    const nextTop = projectCards[k + 1].getBoundingClientRect().top;
    const raw = 1 - (nextTop - stickyTops[k + 1]) / vh;
    progress[k] = Math.min(1, Math.max(0, raw));
  }

  projectCards.forEach((card, i) => {
    // depth accumulates every "arrival" of a card ahead of it —
    // the more cards have taken over in front, the smaller/dimmer it gets
    let depth = 0;
    for (let k = i; k < n - 1; k++) depth += progress[k];

    // No opacity on the card itself — that fades its own opaque background
    // too, letting the card behind bleed through the text. Darkening only
    // happens on the image scrim (--dim); text just gets a touch of scale.
    card.style.transform = `scale(${1 - depth * 0.06})`;
    card.style.setProperty('--dim', String(Math.min(0.6, depth * 0.35)));
  });
}

// Hero cards (mobile) — the stacking itself is pure CSS sticky. This only
// publishes the scene's progress as --p on the stage, which the cards turn
// into their fan angle. Progress is read off the STAGE, never off the cards:
// the stage is neither sticky nor rotated, so nothing here can feed back into
// the transform it drives.
const heroStage = document.querySelector('.hero-cards');
const heroCards = document.querySelectorAll('.hero-card');

// Distance the last card travels to land on the pile. offsetTop on a stuck
// element already includes the sticky shift, so measure it out of sticky.
let heroSpan = 0;

function measureHeroSpan() {
  if (!heroStage || heroCards.length < 2) return;
  const saved = Array.from(heroCards, (c) => c.style.position);
  heroCards.forEach((c) => (c.style.position = 'static'));
  heroSpan = heroCards[heroCards.length - 1].offsetTop;
  heroCards.forEach((c, i) => (c.style.position = saved[i]));
}

function updateHeroFan() {
  if (!heroStage || !heroCards.length) return;

  // desktop keeps the fixed fanned layout
  if (getComputedStyle(heroCards[0]).position !== 'sticky') {
    heroStage.style.removeProperty('--p');
    return;
  }

  if (!heroSpan) measureHeroSpan();
  if (!heroSpan) return;

  const stickyTop = parseFloat(getComputedStyle(heroCards[0]).top) || 0;
  const p = (stickyTop - heroStage.getBoundingClientRect().top) / heroSpan;
  heroStage.style.setProperty('--p', String(Math.min(1, Math.max(0, p))));
}

if (projectCards.length || heroCards.length) {
  const update = () => {
    updateProjectsStack();
    updateHeroFan();
  };

  let ticking = false;
  window.addEventListener(
    'scroll',
    () => {
      if (!ticking) {
        requestAnimationFrame(() => {
          update();
          ticking = false;
        });
        ticking = true;
      }
    },
    { passive: true }
  );
  window.addEventListener('resize', () => {
    measureHeroSpan();
    update();
  });
  measureHeroSpan();
  update();
}

// =============================================
// SCROLL ANIMATION — GSAP + ScrollTrigger
// =============================================
// All of it hangs off .has-anim, which the head script withholds on reduced
// motion. Without the class the CSS never hides anything, so that reader just
// gets a static page rather than one stuck mid-reveal.
const animOn =
  document.documentElement.classList.contains('has-anim') && window.gsap && window.ScrollTrigger;

if (animOn) {
  gsap.registerPlugin(ScrollTrigger);

  const markIn = (el) => el && el.classList.add('is-in');

  // --- split a heading into per-line masks --------------------------------
  // Each line gets an overflow box with the text inside it, so the line can
  // ride up from under its own edge. Words keep any non-breaking space they
  // came with: we split on the plain space only, never on s, which would
  // also match   and let "doesn't look" wrap after all.
  function splitLines(el) {
    const source = el.dataset.text || el.textContent;
    el.dataset.text = source;

    el.innerHTML = source
      .split(' ')
      .map((w) => '<span class="aw">' + w + '</span>')
      .join(' ');

    const lines = [];
    let top = null;
    el.querySelectorAll('.aw').forEach((w) => {
      const t = Math.round(w.offsetTop);
      if (t !== top) { lines.push([]); top = t; }
      lines[lines.length - 1].push(w.textContent);
    });

    // [data-muted] names a word to keep greyed out — rebuilding from plain
    // text would otherwise drop the span around it
    const muted = el.dataset.muted;
    const mute = (t) => (muted ? t.replace(muted, '<span class="is-muted">' + muted + '</span>') : t);

    el.innerHTML = lines
      .map((words) => '<span class="anim-line"><span>' + mute(words.join(' ')) + '</span></span>')
      // joined with a space so textContent still reads as a sentence —
      // the line boxes are blocks, so it renders nothing
      .join(' ');

    // The resting offset is set here rather than in the stylesheet. A CSS
    // rule keyed off a class would be switched off the moment that class
    // lands, leaving gsap to read transform:none and tween 0 -> 0.
    const inner = el.querySelectorAll('.anim-line > span');
    gsap.set(inner, { yPercent: 110 });
    return inner;
  }

  // Build every heading up front, then reveal it when it arrives. The element
  // is only un-hidden after splitting, so the un-split text never flashes.
  const headings = [];
  document.querySelectorAll('[data-anim="lines"]').forEach((el) => {
    headings.push({ el, inner: splitLines(el) });
    gsap.set(el, { opacity: 1 });
  });

  // Re-split on width changes: the line breaks move, and stale line boxes
  // would cut the text in the wrong places.
  let lastW = window.innerWidth;
  window.addEventListener('resize', () => {
    if (window.innerWidth === lastW) return;
    lastW = window.innerWidth;
    headings.forEach((h) => {
      const wasIn = h.el.classList.contains('is-in');
      h.inner = splitLines(h.el);
      if (wasIn) gsap.set(h.inner, { yPercent: 0 });
    });
    ScrollTrigger.refresh();
  });

  const riseLines = (h, delay = 0) =>
    gsap.to(h.inner, {
      yPercent: 0,
      duration: 1,
      ease: 'power3.out',
      stagger: 0.09,
      delay,
      // after, never onStart: .is-in only drops the will-change hint now,
      // but anything that touches transform mid-tween poisons the start value
      onComplete: () => markIn(h.el),
    });

  // Hero intro, on load rather than on scroll — it is already in view.
  const hero = headings.find((h) => h.el.classList.contains('hero-title'));
  const intro = gsap.timeline({ defaults: { duration: 0.9, ease: 'power3.out' } });
  if (hero) intro.add(riseLines(hero), 0);
  intro
    .to('.hero-subtitle', { opacity: 1, y: 0, onComplete() { markIn(this.targets()[0]); } }, 0.35)
    // opacity only: see the note in the stylesheet about transforms and sticky
    .to('.hero-cards, .audit-hero-form', { opacity: 1, duration: 1.1, onComplete() { markIn(this.targets()[0]); } }, 0.55);

  // --- generic scroll reveals -------------------------------------------
  // Each entry is [container, item selector]. A null item selector reveals
  // the container itself; otherwise its matching descendants cascade. The
  // selector is explicit so sibling decorations are never swept in.
  const reveal = (targets, stagger) =>
    gsap.to(targets, {
      opacity: 1,
      y: 0,
      duration: 0.9,
      ease: 'power3.out',
      stagger,
      onComplete() { this.targets().forEach(markIn); },
    });

  [
    ['.pain-subtitle', null],
    ['.pain-grid', '.pain-card'],
    ['.team-card', null],
    ['.team-caption', null],
    ['.team-grid', '.team-feature'],
    ['.phases-checks', '.phases-check'],
    ['.phases-grid', '.phases-card'],
    ['.reviews-row', null],
    ['.faq-tabs', null],
    ['.contact-form', '.cf-row'],
    ['.cf-socials', '.cf-social-card'],
  ].forEach(([sel, itemSel]) => {
    const el = document.querySelector(sel);
    if (!el) return;
    const targets = itemSel ? el.querySelectorAll(itemSel) : el;
    if (itemSel && !targets.length) return;
    ScrollTrigger.create({
      trigger: el,
      start: 'top 88%',
      once: true,
      onEnter: () => reveal(targets, itemSel ? 0.1 : 0),
    });
  });

  // Markup-driven reveals: [data-reveal] brings itself in,
  // [data-reveal="group"] cascades its [data-reveal-item] children.
  document.querySelectorAll('[data-reveal]').forEach((el) => {
    const items = el.querySelectorAll('[data-reveal-item]');
    ScrollTrigger.create({
      trigger: el,
      start: 'top 88%',
      once: true,
      onEnter: () => reveal(items.length ? items : el, items.length ? 0.1 : 0),
    });
  });

  // Every other heading rides up as it scrolls into view.
  headings
    .filter((h) => h !== hero)
    .forEach((h) => {
      ScrollTrigger.create({
        trigger: h.el,
        start: 'top 85%',
        once: true,
        onEnter: () => riseLines(h),
      });
    });

  // The giant footer mark rides up into place, landing on the 20% the
  // stylesheet gives it exactly when the page bottom reaches the viewport
  // bottom — so where it ends up is where it has always sat.
  const giant = document.querySelector('.footer-giant');
  if (giant) {
    // Sits lower than it belongs and rises into place, landing on the
    // translateY(20%) the stylesheet gives it exactly as the page bottom
    // meets the viewport bottom. scrub ties it to the scrollbar, so going
    // back up pushes it down again.
    //
    // The range is the last 300px of the page rather than the footer's whole
    // pass. Spread over the footer (569px) the same travel worked out to
    // about 18% of the scroll — the mark drifted along with everything else
    // and read as standing still. Over 300px it covers nearly half, which is
    // what makes the movement its own rather than just the page scrolling.
    //
    // Travel is capped so the mark never starts below the viewport: measured
    // in px from a function, since this is an inline SVG sized by its viewBox
    // and at init gsap read a height twice the real one.
    // Starts below its place and rises into it, so it climbs faster than the
    // page rather than lagging behind it. The range is short on purpose: a
    // downward offset pushes the mark past the bottom edge, and it already
    // sits at the very end of the page, so a long range would spend most of
    // itself out of sight. 110/0.5 keeps the whole climb inside the window
    // where the mark is actually on screen.
    const RANGE = 110;
    const travel = () => RANGE * 0.5;

    gsap.fromTo(
      giant,
      { y: () => giant.offsetHeight * 0.2 + travel() },
      {
        y: () => giant.offsetHeight * 0.2,
        ease: 'none',
        scrollTrigger: {
          trigger: '.site-footer',
          start: () => ScrollTrigger.maxScroll(window) - RANGE,
          end: () => ScrollTrigger.maxScroll(window),
          scrub: true,
          invalidateOnRefresh: true,
        },
      }
    );
  }

  // Backdrop drifts closer as the hero scrolls past. Desktop only — on mobile
  // that image is sticky for the card scene and must not be scaled.
  gsap.matchMedia().add('(min-width: 768px)', () => {
    gsap.to('.hero-bg-img', {
      scale: 1.12,
      ease: 'none',
      scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true },
    });
  });
}
