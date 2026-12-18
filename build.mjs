import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { marked } from 'marked';
import sanitizeHtml from 'sanitize-html';

const dist = 'dist';
const read = async (path) => JSON.parse(await readFile(`content/${path}.json`, 'utf8'));
const cfg = await read('site');

async function collection(folder) {
  const entries = (await readdir(`content/${folder}`)).filter((file) => file.endsWith('.json')).sort();
  return Promise.all(entries.map(async (file) => {
    const slug = file.slice(0, -5);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new Error(`Invalid filename: ${file}`);
    return { ...await read(`${folder}/${slug}`), slug };
  }));
}

function escape(value = '') {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[char]));
}

function linkUrl(value) {
  if (/^\/(?![\/\\])/.test(value ?? '')) return escape(value);
  try {
    const url = new URL(value);
    if (['http:', 'https:'].includes(url.protocol)) return escape(url.href);
  } catch {
    // A missing or malformed URL falls back to the homepage.
  }
  return '/';
}

function markdown(text = '') {
  const clean = sanitizeHtml(marked.parse(text), {
    allowedTags: [...sanitizeHtml.defaults.allowedTags, 'img', 'del', 's'],
    allowedAttributes: {
      a: ['href', 'title'],
      img: ['src', 'alt', 'title'],
      th: ['scope'],
    },
    allowProtocolRelative: false,
  });
  return clean.replaceAll('<table>', '<div class="table-scroll" tabindex="0" role="region" aria-label="Table"><table>')
    .replaceAll('</table>', '</table></div>');
}

const nav = [
  ['/#schedule', 'Schedule'], ['/rp-cup/', 'RP Cup'], ['/the-link/', 'The LINK'],
];
const editor = 'https://app.pagescms.org/';

function layout(title, path, main) {
  const navLinks = nav.map(([href, label]) => {
    const active = href === '/#schedule' ? path === '/tournaments/' : path.startsWith(href);
    return `<a href="${href}" ${active ? 'aria-current="page"' : ''}>${label}</a>`;
  }).join('');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
${path.startsWith('/archive/') ? '<meta name="robots" content="noindex, nofollow">' : ''}
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)} · ${escape(cfg.title)}</title>
<link rel="stylesheet" href="/styles.css">
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="mast"><div class="wrap mast-inner">
<a class="brand" href="/"${path === '/' ? ' aria-current="page"' : ''}>${escape(cfg.title)}</a>
<nav aria-label="Main navigation">${navLinks}</nav>
</div></header>
<main id="main">${main}</main>
<footer class="foot"><div class="wrap foot-inner"><span>${escape(cfg.title)}</span>
<a href="${editor}">Board editor</a></div></footer>
</body></html>`;
}

async function render(path, title, html) {
  const output = `${dist}${path}`;
  await mkdir(output, { recursive: true });
  await writeFile(`${output}index.html`, layout(title, path, html));
}

const pageHeader = (heading, intro = '') => `<header class="page-head"><div class="wrap">
<h1>${escape(heading)}</h1>${intro ? `<p>${escape(intro)}</p>` : ''}</div></header>`;

const hero = `<section class="hero">
${cfg.cover ? `<img class="hero-photo" src="${linkUrl(cfg.cover)}" alt="" fetchpriority="high">` : ''}
<div class="wrap hero-inner"><div class="hero-copy">
<h1>${escape(cfg.heading)}</h1>
<div class="hero-actions"><a class="button" href="/#schedule">View schedule</a>
<a class="hero-link" href="${linkUrl(cfg.golfGenius)}">Golf Genius</a></div>
</div></div></section>`;

await rm(dist, { recursive: true, force: true });
await mkdir(dist);
await cp('site', dist, { recursive: true });

const schedule = await read('schedule');
const events = await collection('tournaments');
const history = (await collection('history')).sort((a, b) => b.year.localeCompare(a.year));
const issues = (await collection('newsletter')).sort((a, b) => b.date.localeCompare(a.date));
if (!events.some((event) => event.season === schedule.season)) {
  throw new Error(`No tournaments match the featured season ${schedule.season}.`);
}
function seasonTable(settings, archived = false) {
  const { season } = settings;
  return `<section class="season"><h3>${escape(season)} season</h3>
${settings.dateNotice ? `<p class="notice">${escape(settings.dateNotice)}</p>` : ''}
<div class="table-scroll schedule-scroll" tabindex="0" role="region" aria-label="${escape(season)} tournament schedule"><table class="schedule-table" role="table">
<thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">Event</th><th role="columnheader" scope="col">Date</th><th role="columnheader" scope="col">Start</th><th role="columnheader" scope="col">Sign-up opens</th></tr></thead><tbody role="rowgroup">
${events.filter((event) => event.season === season).sort((a, b) => a.order - b.order || a.slug.localeCompare(b.slug)).map((event) =>
`<tr role="row"><th class="event-name" role="rowheader" scope="row">${escape(event.title)}${event.details ? `<small>${escape(event.details)}</small>` : ''}</th>
<td class="event-date" role="cell"><small>${escape(event.month)}</small><span class="multiline">${escape(event.dates)}</span></td>
<td role="cell"><span class="event-label" aria-hidden="true">Start</span>${escape(event.start)}</td>
<td role="cell"><span class="event-label" aria-hidden="true">Sign-up opens</span>${escape(event.signup)}</td></tr>`).join('')}
</tbody></table></div>
${settings.matchPlay ? `<section class="prose"><h3>Match Play windows</h3>${markdown(settings.matchPlay)}</section>` : ''}
${settings.notes ? `<section class="prose"><h3>Season notes</h3>${archived ? '<p><strong>* Scores to be posted</strong></p>' : ''}${markdown(settings.notes)}</section>` : ''}
</section>`;
}

const archive2026 = await read('schedule-2026');
await render('/archive/2026/', '2026 tournament archive', `${pageHeader('Tournament archive')}
<div class="wrap section tournament-schedule">${seasonTable(archive2026, true)}</div>`);

const scheduleSection = `<section class="wrap section tournament-schedule" id="schedule" aria-labelledby="schedule-title">
<div class="schedule-header"><h2 id="schedule-title">Tournament schedule</h2>
<a class="button" href="${linkUrl(cfg.golfGenius)}">Registration and results</a></div>
${seasonTable(schedule)}
</section>`;

await render('/', 'Home', `${hero}
<nav class="member-links" aria-label="Member resources"><ul class="wrap">
<li><a href="/#schedule"><span class="link-label">Tournament schedule</span><span class="link-detail">${escape(schedule.season)} season</span></a></li>
<li><a href="/rp-cup/"><span class="link-label">RP Cup</span><span class="link-detail">2026 weekend menu and past results</span></a></li>
<li><a href="/the-link/"><span class="link-label">The LINK</span><span class="link-detail">MGA newsletter archive</span></a></li>
</ul></nav>
${scheduleSection}
<div class="wrap section home-details">
<section class="prose"><h2>About the MGA</h2>${markdown(cfg.intro)}</section>
<section class="prose"><h2>Website contact</h2>${markdown(cfg.contact)}</section>
</div>`);

await render('/tournaments/', 'Tournaments', `${pageHeader('Schedule')}
${scheduleSection}`);

const team = (name, captain, coCaptain) => `<strong>${escape(name)}</strong>
<small>Captain: ${escape(captain)}<br>Co-captain: ${escape(coCaptain || 'To confirm')}</small>`;
const cupMenu = await readFile('content/rp-cup-menu.html', 'utf8');
await render('/rp-cup/', 'RP Cup', `${pageHeader('RP Cup')}
<section class="wrap section cup-menu" aria-labelledby="cup-menu-title">
<h2 id="cup-menu-title">2026 Weekend Menu</h2>
${cupMenu}
</section>
<section class="wrap section" aria-labelledby="cup-history">
<h2 id="cup-history">RP Cup history</h2>
${cfg.cupIntro ? `<p>${escape(cfg.cupIntro)}</p>` : ''}
<div class="table-scroll" tabindex="0" role="region" aria-label="Past RP Cup results">
<table><thead><tr><th scope="col">Year</th><th scope="col">Winning team</th><th scope="col">Opposing team</th><th scope="col">Result</th></tr></thead>
<tbody>${history.map((row) => `<tr><th scope="row">${escape(row.year)}</th>
<td>${team(row.winner, row.captain, row.coCaptain)}</td>
<td>${team(row.opponent, row.opponentCaptain, row.opponentCoCaptain)}</td>
<td>${escape(row.result)}</td></tr>`).join('')}</tbody></table></div>
<p class="source">Compiled from MGA results newsletters, RP Cup invitations, and team announcements.</p>
</section>`);

await render('/the-link/', 'The LINK', `${pageHeader('The LINK', 'The River Place MGA newsletter')}
<section class="wrap section"><h2>Past issues</h2><ul class="issue-list">${issues.map((issue) =>
`<li><a href="/the-link/${issue.slug}/">${escape(issue.title)} <span aria-hidden="true">→</span></a></li>`).join('')}</ul></section>`);
for (const issue of issues) {
  const body = markdown(issue.body).replace(/<(\/?)h([1-5])>/g, (_, slash, depth) => `<${slash}h${Number(depth) + 1}>`);
  await render(`/the-link/${issue.slug}/`, issue.title, `${pageHeader(issue.title)}
<article class="wrap section prose"><p><a href="/the-link/">All issues</a></p>${body}</article>`);
}

console.log(`Built ${cfg.title} in ${dist}/`);
