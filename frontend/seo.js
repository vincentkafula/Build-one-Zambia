// What search engines and shared links show for each page.
// Used by server.js (first load) and by the app (when a visitor changes page).
// Titles: at most 65 characters. Descriptions: at most 160.
import { ARTICLES, photoPath } from './news-articles.js';
import { PERSON } from './person.js';

export const SITE = 'https://www.bozplans.org';
const P = 'Build One Zambia';

export const PAGES = {
  '/': ['Build One Zambia (BOZ) | Zambian Political Party', 'Build One Zambia (BOZ) is a registered Zambian political party. Read our plans for roads, homes, farming, power and jobs, and become a member.', 1.0],
  '/about': ['About Us | Build One Zambia, a Zambian Political Party', 'Who we are, what we believe and who leads us. Build One Zambia is a registered political party that wants Zambians to build their own country.', 0.9],
  [PERSON.path]: ['Vincent Kafula | Founder of Build One Zambia (BOZ)', 'Official page of Vincent Kafula, founder and presidential candidate of the Zambian political party Build One Zambia (BOZ). His story, his plans and how to reach him.', 0.95, PERSON.share, { width: 1200, height: 630, caption: 'Vincent Kafula, founder and presidential candidate of Build One Zambia' }],
  '/campaign': [`Our Plans for Zambia, 2031 Campaign | ${P}`, 'The campaign platform of the political party Build One Zambia: roads, rail, housing, farming, power, mining and jobs for Zambians.', 0.9],
  '/home/male': [`Male Candidates | ${P} Political Party`, 'The men who stand for Build One Zambia, a Zambian political party. The presidential candidate is Vincent Kafula. More candidates will follow.', 0.5],
  '/home/female': [`Female Candidates | ${P} Political Party`, 'Women who stand for Build One Zambia, a Zambian political party. Our female candidates will be announced on this page.', 0.5],
  '/home/opportunities': [`Join the Party: Membership and More | ${P}`, 'Become a member of the political party Build One Zambia, serve as a polling agent, register a cooperative or apply for an internship.', 0.8],
  '/join': [`Join on Your Phone in Two Minutes | ${P}`, 'Apply for membership of the Zambian political party Build One Zambia by answering a few short questions. Easy to share on WhatsApp.', 0.8],
  '/register/member': [`Become a Member | ${P} Political Party`, 'Join Build One Zambia, a Zambian political party. Any Zambian aged 18 or older can apply for membership online.', 0.8],
  '/register/cooperative': [`Register a Cooperative | ${P}`, 'Register your cooperative of 20 members with the Zambian political party Build One Zambia.', 0.5],
  '/register/chamber': [`Register a Chamber of Commerce | ${P}`, 'Register your ward or district chamber of commerce with the Zambian political party Build One Zambia.', 0.5],
  '/register/intl-party': [`International Party Partners | ${P}`, 'Political parties from other countries can apply here to work with Build One Zambia, a Zambian political party.', 0.4],
  '/register/internship': [`Student Internship Programme | ${P}`, 'Students can apply for a political internship with Build One Zambia, a Zambian political party.', 0.5],
  '/register/agent': [`Become a Polling Agent | ${P}`, 'Apply to serve as a polling agent for the Zambian political party Build One Zambia at the 2031 General Election.', 0.5],
  '/promises': [`Promise Tracker: What Was Promised to Zambians | ${P}`, 'What was promised to Zambians and what can be shown today, with sources and dates. Written by the political party Build One Zambia.', 0.8],
  '/about/events': [`Party Events and Rallies | ${P}`, 'Rallies, forums and meetings of Build One Zambia, a Zambian political party.', 0.6],
  '/news/latest': [`Party News | ${P}`, 'The latest news from Build One Zambia (BOZ), a Zambian political party.', 0.8],
  '/news/press-statements': [`Press Statements | ${P} Political Party`, 'Official press statements and letters from the Zambian political party Build One Zambia.', 0.7],
  '/news/videos': [`Videos: Our Plans for Zambia | ${P} (BOZ)`, 'Watch short videos about roads, homes, farming, schools, clinics, copper and jobs from Build One Zambia, a Zambian political party.', 0.8],
  '/news/documents': [`Party Documents and Policy Papers | ${P}`, 'Policy papers, the manifesto and other official documents of the Zambian political party Build One Zambia.', 0.7],
  '/news/live': [`Watch Live | ${P} Political Party`, 'Watch live events and past broadcasts of Build One Zambia, a Zambian political party.', 0.5],
  '/news/music': [`Party Music | ${P}`, 'Listen to the campaign songs of Build One Zambia, a Zambian political party.', 0.4],
  '/news/gallery': [`Photos and Videos | ${P} Political Party`, 'Photos and videos from the events of Build One Zambia, a Zambian political party.', 0.5],
  '/shop': [`BOZ Shop: Official Party Clothing and Gifts | ${P}`, 'Buy official T-shirts, caps, flags and more from the Zambian political party Build One Zambia.', 0.7],
  '/donate': [`Donate | ${P} Political Party`, 'Support Build One Zambia, a Zambian political party. Your donation helps to train and place our polling agents at polling stations.', 0.6],
  '/contact': [`Contact and Volunteer | ${P} Political Party`, 'Contact the Zambian political party Build One Zambia, send us a message or join as a volunteer.', 0.7],
  '/pages': [`All Pages | ${P} Political Party`, 'Find every page on the official website of Build One Zambia, a Zambian political party.', 0.3],
  '/results': [`Zambia Election Results and 2031 Election | ${P}`, 'Countdown to the 2031 General Election and results of earlier elections in Zambia, shown by the political party Build One Zambia.', 0.6],
  '/results/presidential': [`Presidential Election Results in Zambia | ${P}`, 'Presidential election results in Zambia by province and constituency, shown by the political party Build One Zambia.', 0.6],
  '/results/parliament': [`Parliamentary Election Results in Zambia | ${P}`, 'National Assembly election results in Zambia, shown by the political party Build One Zambia.', 0.5],
  '/results/mayoral': [`Mayoral Election Results in Zambia | ${P}`, 'Mayoral and council chairperson election results in Zambia, shown by the political party Build One Zambia.', 0.5],
  '/results/councillor': [`Ward Councillor Election Results in Zambia | ${P}`, 'Ward councillor election results in Zambia, shown by the political party Build One Zambia.', 0.5],
  '/privacy': [`Privacy Policy | ${P} Political Party`, 'How the Zambian political party Build One Zambia collects, uses and protects your personal information.', 0.3],
  '/terms': [`Terms of Use | ${P} Political Party`, 'The rules for using the official website of Build One Zambia, a Zambian political party.', 0.3],
  '/cookies': [`Cookie Policy | ${P} Political Party`, 'What the website of the Zambian political party Build One Zambia saves on your device, why, and how to delete it.', 0.3],
  '/returns': [`Return Policy | ${P} Shop`, 'How to return goods bought from the shop of the Zambian political party Build One Zambia.', 0.3],
};

// Pages that work but do not belong in a search engine: sign-in, personal and payment pages.
const PRIVATE = [
  [/^\/(login|dashboard-login)$/, 'Sign In'], [/^\/(dashboard|admin)(\/|$)/, 'Dashboard'], [/^\/shop\/account$/, 'My Orders'],
  [/^\/verify\/[^/]+$/, 'Check a Membership'], [/^\/payment\/complete$/, 'Payment'], [/^\/email$/, 'Email News'],
  [/^\/results\/(data-entry|ecz-entry)$/, 'Sign In'],
];
// The articles that come with the website have their own title, text and picture for search engines and for sharing.
for (const a of ARTICLES) PAGES[`/news/latest/${a.id}`] = [`${a.title} | BOZ`, a.summary, 0.7, a.photo ? photoPath(a.id) : `/images/news/${a.id}.jpg`, a.photo];
const OLD = { '/home': '/', '/presidential': '/results/presidential', '/parliament': '/results/parliament', '/mayoral': '/results/mayoral', '/councillor': '/results/councillor' };

/** The title, description, address and visibility of a page. */
export function seoFor(pathname) {
  const clean = pathname.replace(/\/+$/, '') || '/', path = OLD[clean] || clean;
  const page = Object.hasOwn(PAGES, path) ? PAGES[path] : null;
  if (page) return { found: true, index: true, title: page[0], description: page[1], url: SITE + path, image: page[3] && SITE + page[3], photo: page[4] };
  const about = PAGES['/'][1];
  if (/^\/results\/history\/[^/]+$/.test(path)) return { found: true, index: true, title: `Past Election Results in Zambia | ${P}`, description: 'Results of an earlier election in Zambia, shown by the political party Build One Zambia.', url: SITE + path };
  if (/^\/news\/latest\/post_[a-z0-9_-]+$/.test(path)) return { found: true, index: true, title: `Party News | ${P}`, description: PAGES['/news/latest'][1], url: SITE + path };
  const own = PRIVATE.find(([re]) => re.test(path));
  if (own) return { found: true, index: false, title: `${own[1]} | ${P}`, description: about, url: SITE + path };
  return { found: false, index: false, title: `Page Not Found | ${P} Political Party`, description: about, url: SITE + path };
}

/** The names people search for. Also shown in the footer. */
export const WHO = 'Build One Zambia, also called BOZ, is a registered Zambian political party. Its founder and presidential candidate is Vincent Kafula. Our official website is www.bozplans.org.';
/** Key for IndexNow (Bing and the search engines that share its list). It is public by design: the same text stands in /<key>.txt. */
export const INDEXNOW_KEY = '7c1f0e5b9a3d4e62b8d1c4f7a0e93b56';

const LINKS = [['/', 'Home'], ['/about', 'About Us'], ['/campaign', 'Our Plans'], [PERSON.path, 'Vincent Kafula'], ['/register/member', 'Become a Member'], ['/news/latest', 'Party News'], ['/promises', 'Promise Tracker'], ['/shop', 'Shop'], ['/donate', 'Donate'], ['/contact', 'Contact']];
/** Plain text and links that stand on the page until the app has loaded. Search engines that do not run the app read this. */
const firstView = s => `<div style="min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:24px;box-sizing:border-box;background:#007F3D;color:#fff;text-align:center;font-family:'Open Sans',Arial,sans-serif"><img src="/icons/icon-192.png" alt="Build One Zambia (BOZ) logo" width="96" height="96"><h1 style="margin:0;font-size:26px">${esc(s.title.split(' | ')[0])}</h1><p style="margin:0;max-width:560px;line-height:1.6">${esc(s.description)}</p><p style="margin:0;max-width:560px;line-height:1.6">${esc(WHO)}</p><nav style="display:flex;flex-wrap:wrap;justify-content:center;gap:8px 16px">${LINKS.map(([p, l]) => `<a href="${p}" style="color:#fff">${l}</a>`).join('')}</nav></div>`;

/** The first view of Vincent Kafula's page carries the whole text, for search engines that do not run the app. */
const personView = () => `<div style="background:#007F3D;color:#fff;padding:32px 24px;font-family:'Open Sans',Arial,sans-serif;line-height:1.6"><div style="max-width:760px;margin:0 auto"><img src="${PERSON.photo}" alt="${PERSON.name}, ${PERSON.role}" width="240" height="320"><h1>${PERSON.name}</h1><p>${esc(PERSON.role)}</p><p>${esc(PERSON.intro)}</p><dl>${PERSON.facts.map(([k, v]) => `<dt><strong>${esc(k)}</strong></dt><dd>${esc(v)}</dd>`).join('')}</dl>${[...PERSON.story, ...PERSON.plans, ...PERSON.faq].map(([h, t]) => `<h2>${esc(h)}</h2><p>${esc(t)}</p>`).join('')}<nav>${LINKS.map(([p, l]) => `<a href="${p}" style="color:#fff">${l}</a>`).join(' ')}</nav></div></div>`;
/** Tells search engines that the page is about one person, and which party he founded. */
const personData = () => JSON.stringify({
  '@context': 'https://schema.org', '@type': 'ProfilePage', '@id': `${SITE}${PERSON.path}#page`, url: SITE + PERSON.path, name: PAGES[PERSON.path][0], inLanguage: 'en-ZM', isPartOf: { '@id': `${SITE}/#website` },
  mainEntity: {
    '@type': 'Person', '@id': `${SITE}${PERSON.path}#person`, name: PERSON.name, givenName: 'Vincent', familyName: 'Kafula', url: SITE + PERSON.path, image: [SITE + PERSON.share, SITE + PERSON.photo], description: PERSON.intro, jobTitle: PERSON.role,
    birthDate: '1988', birthPlace: { '@type': 'Place', name: 'Ndola, Zambia' }, nationality: { '@type': 'Country', name: 'Zambia' }, alumniOf: { '@type': 'CollegeOrUniversity', name: 'University of South Africa (UNISA)' },
    affiliation: { '@id': `${SITE}/#party` }, memberOf: { '@id': `${SITE}/#party` }, worksFor: { '@type': 'Organization', name: 'Vink Group' },
  },
}).replace(/</g, '\\u003c');

const esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Puts the texts of one page into index.html. */
export function withSeo(html, pathname) {
  const s = seoFor(pathname), t = esc(s.title), d = esc(s.description), u = esc(s.url);
  const meta = (attr, name, value) => { html = html.replace(new RegExp(`(<meta ${attr}="${name}" content=")[^"]*`), (_, a) => a + value); };
  html = html.replace(/<title>[^<]*/, () => `<title>${t}`).replace(/(<link rel="canonical" href=")[^"]*/, (_, a) => a + u);
  meta('name', 'description', d); meta('name', 'robots', s.index ? 'index, follow' : 'noindex');
  meta('property', 'og:title', t); meta('property', 'og:description', d); meta('property', 'og:url', u);
  meta('name', 'twitter:title', t); meta('name', 'twitter:description', d);
  if (s.image) { meta('property', 'og:image', esc(s.image)); meta('property', 'og:image:width', s.photo?.width ?? 960); meta('property', 'og:image:height', s.photo?.height ?? 540); meta('property', 'og:image:alt', esc(s.photo?.caption ?? s.title)); meta('name', 'twitter:image', esc(s.image)); meta('property', 'og:type', 'article'); }
  if (s.index) html = html.replace('<div id="root"></div>', () => `<div id="root">${s.url === SITE + PERSON.path ? personView() : firstView(s)}</div>`);
  if (s.url === SITE + PERSON.path) { meta('property', 'og:type', 'profile'); html = html.replace('</head>', () => `<script type="application/ld+json">${personData()}</script>\n</head>`); }
  return html;
}

export const sitemap = () => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${Object.entries(PAGES).map(([p, x]) => `  <url><loc>${SITE}${p}</loc><priority>${x[2].toFixed(1)}</priority>${p === PERSON.path ? `<image:image><image:loc>${SITE}${PERSON.share}</image:loc></image:image><image:image><image:loc>${SITE}${PERSON.photo}</image:loc></image:image>` : ''}</url>`).join('\n')}\n</urlset>\n`;
