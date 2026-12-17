// ---- PageSpeed Insights ------------------------------------------------
// Google gives anonymous requests no quota, so a key is required. Create one
// in Google Cloud Console (enable "PageSpeed Insights API"), restrict it to
// this site's HTTP referrers and to that single API, then paste it here. The
// key is visible to every visitor — the restrictions are what protect it.
const PSI_KEY = '';

const PSI_URL = 'https://www.googleapis.com/pagespeedonline/v5/runPagespeed';
const CATEGORIES = [
  ['performance', 'Performance'],
  ['accessibility', 'Accessibility'],
  ['seo', 'SEO'],
  ['best-practices', 'Best Practices'],
];

const $ = (id) => document.getElementById(id);
const auditForm = $('audit-form');
const auditInput = $('audit-url');
const results = $('results');
let reports = {};
let strategy = 'mobile';
let running = false;

// "site.com" -> "https://site.com/"; null if it is not a public web address
function normaliseUrl(value) {
  const raw = value.trim();
  if (!raw || /\s/.test(raw)) return null;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : 'https://' + raw);
    return /^https?:$/.test(url.protocol) && url.hostname.includes('.') ? url.href : null;
  } catch {
    return null;
  }
}

async function fetchReport(url, device) {
  const params = new URLSearchParams({ url, strategy: device });
  CATEGORIES.forEach(([id]) => params.append('category', id));
  if (PSI_KEY) params.set('key', PSI_KEY);

  const res = await fetch(PSI_URL + '?' + params, { signal: AbortSignal.timeout(120000) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.lighthouseResult) {
    const error = new Error((data.error && data.error.message) || 'PageSpeed request failed');
    error.status = res.status;
    throw error;
  }
  return data.lighthouseResult;
}

function errorText(error) {
  if (error.status === 429) return 'The audit limit is reached for now. Please try again later.';
  if (error.name === 'TimeoutError') return 'The audit took too long. Please try again.';
  return 'We could not audit this address. Check that the site is public and try again.';
}

// failing audits across the four categories, heaviest first
function topIssues(report) {
  const found = new Map();
  CATEGORIES.forEach(([id, label]) => {
    const category = report.categories[id];
    if (!category) return;
    category.auditRefs.forEach((ref) => {
      const audit = report.audits[ref.id];
      if (!audit || audit.score === null || audit.score >= 0.9 || found.has(ref.id)) return;
      if (['informative', 'manual', 'notApplicable'].includes(audit.scoreDisplayMode)) return;
      found.set(ref.id, {
        label,
        title: audit.title,
        value: audit.displayValue || '',
        impact: (ref.weight || 0.1) * (1 - audit.score),
      });
    });
  });
  return [...found.values()].sort((a, b) => b.impact - a.impact).slice(0, 6);
}

// API strings only ever go in through textContent
function el(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function render() {
  const report = reports[strategy];

  $('results-scores').replaceChildren(
    ...CATEGORIES.map(([id, label]) => {
      const raw = report.categories[id] && report.categories[id].score;
      const score = typeof raw === 'number' ? Math.round(raw * 100) : null;
      const card = el('li', 'results-score');
      const ring = el('div', 'results-ring');
      ring.style.setProperty('--score', score || 0);
      ring.append(el('b', '', score === null ? '—' : score), el('span', '', '/ 100'));
      card.append(el('h3', 'results-label', label), ring);
      return card;
    })
  );

  const issues = topIssues(report);
  $('results-issues').replaceChildren(
    ...(issues.length ? issues : [{ title: 'No failing checks found.' }]).map((issue) => {
      const row = el('li', 'results-issue');
      if (issue.label) row.append(el('span', 'results-badge', issue.label));
      row.append(el('span', 'results-issue-title', issue.title));
      if (issue.value) row.append(el('span', 'results-issue-value', issue.value));
      return row;
    })
  );

  document.querySelectorAll('.results-tab').forEach((tab) => {
    tab.disabled = !reports[tab.dataset.strategy];
    tab.setAttribute('aria-pressed', String(tab.dataset.strategy === strategy));
  });
}

// the page grew or shrank: scroll-triggered reveals below need new positions
const relayout = () => window.ScrollTrigger && window.ScrollTrigger.refresh();

async function runAudit(url) {
  const button = auditForm.querySelector('button');
  const status = $('results-status');
  running = true;
  button.disabled = true;
  button.textContent = 'Running…';
  results.hidden = false;
  results.setAttribute('aria-busy', 'true');
  $('results-body').hidden = true;
  status.textContent = 'Auditing ' + url + ' — this takes about 60 seconds.';
  relayout();
  results.scrollIntoView({ behavior: 'smooth' });

  const devices = ['mobile', 'desktop'];
  const settled = await Promise.allSettled(devices.map((device) => fetchReport(url, device)));
  reports = {};
  settled.forEach((r, i) => r.status === 'fulfilled' && (reports[devices[i]] = r.value));

  const done = devices.filter((device) => reports[device]);
  if (done.length) {
    strategy = done[0];
    render();
    $('results-full').href = 'https://pagespeed.web.dev/analysis?url=' + encodeURIComponent(url);
    $('results-body').hidden = false;
    status.textContent = url;
  } else {
    console.warn('PageSpeed:', settled[0].reason.message);
    status.textContent = errorText(settled[0].reason);
  }

  running = false;
  button.disabled = false;
  button.textContent = 'Run audit';
  results.removeAttribute('aria-busy');
  relayout();
}

if (auditForm && results) {
  auditForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (running) return;
    const url = normaliseUrl(auditInput.value);
    auditInput.setCustomValidity(url ? '' : 'Enter a website address, for example yoursite.com');
    if (!url) return auditInput.reportValidity();
    runAudit(url);
  });
  auditInput.addEventListener('input', () => auditInput.setCustomValidity(''));

  document.querySelectorAll('.results-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      strategy = tab.dataset.strategy;
      render();
      relayout();
    });
  });
}

// The PDF form has no backend yet: validate the field, keep the reader here
// (a native submit would reload and drop what was typed).
const reportForm = $('report-form');
if (reportForm) reportForm.addEventListener('submit', (e) => e.preventDefault());

// Four checks slider — same Swiper as the home reviews
new Swiper('#checks-swiper', {
  slidesPerView: 'auto',
  spaceBetween: 12,
  watchOverflow: true,
  navigation: {
    prevEl: '.checks-arrow--prev',
    nextEl: '.checks-arrow--next',
  },
});
