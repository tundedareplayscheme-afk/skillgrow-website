/* GET /api/page?page=<slug> — serves index.html with that page's head.
 *
 * Why this exists: the site is one index.html rendered by a client-side
 * router, and Facebook, LinkedIn and WhatsApp do not run JavaScript. Without
 * this, every shared link would preview as the homepage, whichever page was
 * shared, and every page would carry the same meta description.
 *
 * vercel.json rewrites the twenty-three non-home routes here, plus every
 * /blog/<slug> article (a second pattern, since a :page segment cannot
 * contain a slash). '/' is NOT routed here:
 * static files win over rewrites on Vercel, so the root is served straight
 * from index.html, whose META block already holds the homepage's tags. Keep
 * the 'home' entry below in step with that block.
 *
 * index.html reaches the function through "includeFiles" in vercel.json —
 * fs reads are invisible to Vercel's dependency tracing, so removing that
 * line would make every route here fall back to the hash redirect.
 *
 * Re-rendering og-image.png after editing og-image.svg (no build step here,
 * so it is done by hand and committed):
 *   node -e "const{chromium}=require(process.env.HOME+'/projects/skillgrow-hq/node_modules/playwright');(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome'});const p=await b.newPage({viewport:{width:1200,height:630}});await p.goto('file://'+process.cwd()+'/og-image.svg');await p.screenshot({path:'og-image.png'});await b.close()})()"
 */

const fs = require('fs');
const path = require('path');
const { fetchPost, BLOG_CACHE_TAG, setTeamCacheHeaders, fetchPricing, setPricingCacheHeaders } = require('./_lib/hq');

const ORIGIN = 'https://www.skillgrow.co.uk';
const OG_IMAGE = `${ORIGIN}/og-image.png`;
const IMAGE_ALT = 'SkillGrow — the fully integrated 0–25 SEND platform';

/* title: the browser tab and the search result heading.
   description: 150–160 characters, the search snippet.
   ogTitle/ogDescription: written for a link preview card, which is read at a
   glance and truncates sooner than a search result. */
const META = {
  home: {
    path: '/',
    title: "SkillGrow — The world's first fully integrated 0–25 SEND platform",
    description: "SkillGrow builds the world's first fully integrated 0–25 SEND platform: EHCPs, safeguarding, therapy and provision mapping in one connected child record.",
    ogTitle: "SkillGrow — The world's first fully integrated 0–25 SEND platform",
    ogDescription: 'One connected platform for the whole 0–25 SEND journey. EHCPs, safeguarding, therapy, behaviour and outcomes, joined up around each child.',
  },
  sen: {
    path: '/sen',
    title: 'DARE SEN OS — SkillGrow',
    description: 'DARE SEN OS is SEN school management software: 29+ integrated apps covering EHCPs, safeguarding, therapy, medication, behaviour and outcomes in one record.',
    ogTitle: 'DARE SEN OS — every concern reaches the right adult',
    ogDescription: 'The safeguarding chain and the EHCP evidence trail in one system, built for special schools where the two are never separate. 29+ integrated apps.',
  },
  mainstream: {
    path: '/mainstream',
    title: 'DARE Mainstream — SkillGrow',
    description: 'SEND software for mainstream schools: SENCO provision mapping, EHCP review cycles, graduated-response evidence and Individual Support Plan readiness now.',
    ogTitle: 'DARE Mainstream — be ready for Individual Support Plans',
    ogDescription: 'Provision mapping, EHCP review cycles and graduated-response evidence captured in the flow of teaching — and ISP-ready before you have to be.',
  },
  'staff-pwa': {
    path: '/staff-pwa',
    title: 'Staff PWA — SkillGrow',
    description: 'A personal workspace for every member of staff — clock in and out, CPD log, personal notifications, on any device.',
    ogTitle: 'Staff PWA — any device, any staff member, in real time',
    ogDescription: 'No licences to count and no laptops to find. Every adult who works with a child can log what just happened, offline, in seconds.',
  },
  parent: {
    path: '/parent',
    title: 'Parent Portal — SkillGrow',
    description: "A SEND parent portal: your child's EHCP, attendance, letters, consent forms and two-way messages with the school. Free for every family, always.",
    ogTitle: 'Parent Portal — always free, for every family',
    ogDescription: "Your child's EHCP, attendance, letters, consent forms and messages with the school, on your phone. Free for every family, always.",
  },
  trust: {
    path: '/trust',
    title: 'Trust Portal — SkillGrow',
    description: 'SEND oversight for MATs and local authorities: cross-school analytics, EHCP and safeguarding visibility, and governance reporting in one live dashboard.',
    ogTitle: 'Trust Portal — one safeguarding picture, across every school',
    ogDescription: 'Live visibility of concerns, patterns and provision across the whole trust — without waiting for twelve DSLs to compile twelve returns.',
  },
  about: {
    path: '/about',
    title: 'About — SkillGrow',
    description: 'SkillGrow Technologies builds SEND software from twenty-one years of frontline SEN practice. Independent, UK-built, and designed for the whole 0–25 journey.',
    ogTitle: 'About SkillGrow — built by people who have done the job',
    ogDescription: 'Twenty-one years in SEND, twelve on the frontline. No venture capital, no private equity — built to last by the people who build it.',
  },
  team: {
    path: '/team',
    title: 'Our Team — SkillGrow',
    description: 'Meet the SkillGrow team: founder and CEO Tunde Alabi, with 21 years working directly with children with SEND, COO Hansa Tunde-Alabi, and our business development managers.',
    ogTitle: 'The people behind SkillGrow',
    ogDescription: 'A small team led by 21 years of frontline SEND experience, working directly with every school we support.',
  },
  contact: {
    path: '/contact',
    title: 'Contact — SkillGrow',
    description: 'Talk to the SkillGrow founding team about DARE SEN OS, EHCP management or SEND software for your school, trust or local authority — we reply within a day.',
    ogTitle: 'Contact SkillGrow — talk to the founding team',
    ogDescription: 'Every enquiry is read by a member of the founding team. No call centres, no auto-replies. We reply within one working day.',
  },
  privacy: {
    path: '/privacy',
    title: 'Privacy Policy — SkillGrow',
    description: 'How SkillGrow Technologies Ltd handles personal data: data controller details, ICO registration ZC142603, UK data residency and your rights under UK GDPR.',
    ogTitle: 'Privacy Policy — SkillGrow',
    ogDescription: 'What this site collects, our lawful basis, who processes it, how long we keep it, and your rights under UK GDPR. ICO registered: ZC142603.',
  },
  security: {
    path: '/security',
    title: 'Security — SkillGrow',
    description: 'How SkillGrow protects SEND data: UK data residency in AWS London, encryption at rest and in transit, role-based access, row-level security and daily backups.',
    ogTitle: 'Security at SkillGrow',
    ogDescription: 'UK data residency, encryption at rest and in transit, role-based access, row-level security, daily backups. ICO registered, built for KCSIE 2026.',
  },  pricing: {
    path: '/pricing',
    title: 'Pricing — SkillGrow',
    description: 'SkillGrow pricing: one annual licence per school, tiered by size. No setup fees and no per-user charges. Book a demo for a quote.',
    ogTitle: 'SkillGrow pricing — simple annual licences',
    ogDescription: 'One annual licence per school, tiered by size. Book a demo for a quote. The Parent Portal is always free.',
  },
  faq: {
    path: '/faq',
    title: 'FAQ — SkillGrow',
    description: 'Answers on SkillGrow pricing and contracts, UK data storage and security, getting started with DARE, and what each product in the DARE platform actually does.',
    ogTitle: 'SkillGrow FAQ — pricing, data, setup and the platform',
    ogDescription: 'Where your data lives, how pricing works, what setup involves, and what DARE SEN OS, DARE Mainstream and the portals do.',
  },
  terms: {
    path: '/terms',
    title: 'Terms of Service — SkillGrow',
    description: 'The terms on which SkillGrow Technologies Ltd provides its SEND platform: subscriptions, acceptable use, data ownership, liability and termination.',
    ogTitle: 'Terms of Service — SkillGrow',
    ogDescription: 'Subscription and payment, acceptable use, who owns what, liability and termination. Schools own their data; governed by the law of England and Wales.',
  },
  dpa: {
    path: '/dpa',
    title: 'Data Processing Agreement — SkillGrow',
    description: 'How SkillGrow processes school data as a data processor: sub-processors, data subject rights, breach notification and deletion within 30 days of contract end.',
    ogTitle: 'Data Processing Agreement — SkillGrow',
    ogDescription: 'The school is the controller, SkillGrow the processor. Sub-processors, data subject rights, breach notification and retention, in plain English.',
  },
  accessibility: {
    path: '/accessibility',
    title: 'Accessibility Statement — SkillGrow',
    description: 'Accessibility statement for www.skillgrow.co.uk: we aim to meet WCAG 2.2 Level AA. Known issues, and how to tell us about a problem with the site.',
    ogTitle: 'Accessibility Statement — SkillGrow',
    ogDescription: 'We aim to meet WCAG 2.2 Level AA. What we know is not yet right, and how to tell us if something on the site does not work for you.',
  },
  integrations: {
    path: '/integrations',
    title: 'Integrations — SkillGrow',
    description: 'How SkillGrow connects to your school: SIMS, Arbor, Bromcom and iSAMS via Wonde, Microsoft 365 sign-in, safeguarding data migration, and UK hosting on AWS.',
    ogTitle: 'SkillGrow integrations — works with what your school uses',
    ogDescription: 'MIS import via Wonde, Microsoft 365 sign-in, CPOMS and My Concern records migrated by our team, UK hosting. Don’t see yours? We build on request.',
  },
  safeguarding: {
    path: '/safeguarding',
    title: 'Safeguarding and KCSIE — SkillGrow',
    description: "How DARE keeps children safe: concerns routed by KCSIE role, nothing on a lock screen, escalation if nobody acts, need-to-know records, allegations handled correctly, safer recruitment and live evidence for inspection. Built for KCSIE 2026.",
    ogTitle: 'Keeping children safe, built for KCSIE 2026',
    ogDescription: 'Who is told, who is not, what happens if nobody responds, and a live view of KCSIE compliance. Real DARE screens, demonstration data.',
  },
  isp: {
    path: '/isp',
    title: 'Individual Support Plans — SkillGrow',
    description: "Individual Support Plans in DARE Mainstream: the SENCO builds each ISP, runs assess-plan-do-review, costs the provision and raises EHC needs assessment requests, with evidence from the staff who work with the child.",
    ogTitle: 'SEN Support, planned and evidenced',
    ogDescription: 'ISPs, the graduated approach and costed provision in DARE Mainstream — ready for the White Paper 2026 before it is statutory.',
  },
  book: {
    path: '/book',
    title: 'Book a Demo — SkillGrow',
    description: 'Book a 30-minute live demonstration of DARE, the integrated 0–25 SEND platform, at a time that suits you.',
    ogTitle: 'Book a demo of DARE',
    ogDescription: 'Thirty minutes on a video call — choose a time and we will send the meeting link.',
  },
  tes: {
    path: '/tes',
    title: 'Tes SEND Show 2026 — SkillGrow',
    description: 'Visited the SkillGrow stand at the Tes SEND Show? Leave your details and we will arrange a demo of DARE.',
    ogTitle: 'SkillGrow at the Tes SEND Show 2026',
    ogDescription: 'Leave your details and we will arrange a demo of DARE for your school or trust.',
  },
  'book/rubab': {
    path: '/book/rubab',
    title: 'Book a Demo with Rubab Sherali — SkillGrow',
    description: 'Book a 30-minute live demonstration of DARE with Rubab Sherali, Business Development Manager at SkillGrow.',
    ogTitle: 'Book a demo of DARE with Rubab Sherali',
    ogDescription: 'Thirty minutes on a video call — choose a time and we will send the meeting link.',
  },
  'book/kajal': {
    path: '/book/kajal',
    title: 'Book a Demo with Kajal Patel — SkillGrow',
    description: 'Book a 30-minute live demonstration of DARE with Kajal Patel, Business Development Manager at SkillGrow.',
    ogTitle: 'Book a demo of DARE with Kajal Patel',
    ogDescription: 'Thirty minutes on a video call — choose a time and we will send the meeting link.',
  },
  'who-we-work-with': {
    path: '/who-we-work-with',
    title: 'Who we work with — SkillGrow',
    description: 'DARE is built around the child, not the building. We configure it with you for special and mainstream schools, AP and PRUs, outreach, therapy services, holiday schemes and family charities.',
    ogTitle: 'Every child at the centre, whatever your setting looks like',
    ogDescription: 'DARE was built in special schools, but it is built around the child, not the building. We configure it with you.',
  },
  implementation: {
    path: '/implementation',
    title: 'Implementation — SkillGrow',
    description: 'Getting started with SkillGrow: live in two weeks, staff training and support, data migration from your MIS and safeguarding system, and our SLA targets.',
    ogTitle: 'Up and running in days, not months',
    ogDescription: 'Sign-up to live in two weeks. Live staff training, role-specific guides, data migration, a 99.9% uptime target and a 1-hour response to P1 issues.',
  },
  blog: {
    path: '/blog',
    title: 'SEND Insights — SkillGrow',
    description: 'Practical SEND guidance for school leaders, SENCOs and trust leads: SEND reform, Individual Support Plans, the graduated approach, EHCPs and SENCO workload.',
    ogTitle: 'SEND Insights from SkillGrow',
    ogDescription: 'Practical guidance for school leaders, SENCOs, and trust leads navigating the SEND landscape.',
  },
  'blog/isps-what-every-senco-needs-to-know': {
    path: '/blog/isps-what-every-senco-needs-to-know',
    title: 'ISPs are coming: what every SENCO needs to know — SkillGrow',
    description: 'Individual Support Plans are set to become a legal duty for every child on Targeted or Specialist support, with the new law expected from September 2029.',
    ogTitle: 'ISPs are coming: what every SENCO needs to know before September 2029',
    ogDescription: 'What the 2026 SEND reforms mean for Individual Support Plans, when the new duty is expected, and five things schools can do to prepare now.',
  },
  'blog/graduated-approach-practical-guide': {
    path: '/blog/graduated-approach-practical-guide',
    title: 'The graduated approach: a practical guide — SkillGrow',
    description: 'A practical guide to the graduated approach: assess, plan, do, review, the evidence an EHC needs assessment request needs, and where schools most often go wrong.',
    ogTitle: 'The graduated approach: from first concern to EHCP',
    ogDescription: 'Each stage of assess, plan, do, review, the evidence you need for an EHC needs assessment request, and the common mistakes to avoid.',
  },
  'blog/senco-admin-burden': {
    path: '/blog/senco-admin-burden',
    title: 'Why your SENCO is spending most of their time on admin — SkillGrow',
    description: 'Nearly three in four SENCOs say administration takes up most of their SENCO time. What the national surveys show, and practical ways to give that time back.',
    ogTitle: 'Why your SENCO is spending most of their time on admin',
    ogDescription: 'What the National SENCO Workload Survey found, where the admin comes from, and six practical ways school leaders can fix it.',
  },
};

/* The values land inside HTML attributes, so a stray quote would end the
   attribute early. The copy above is ours, but escaping it keeps that true
   of whatever anyone adds later. */
function attr(value) {
  return String(value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function headFor(meta) {
  const url = ORIGIN + meta.path;
  const image = meta.image || OG_IMAGE;
  const ownImage = image === OG_IMAGE;
  const tags = [
    `<title>${attr(meta.title)}</title>`,
    `<meta name="description" content="${attr(meta.description)}">`,
    `<link rel="canonical" href="${url}">`,
    `<meta property="og:type" content="${attr(meta.type || 'website')}">`,
    '<meta property="og:site_name" content="SkillGrow">',
    `<meta property="og:title" content="${attr(meta.ogTitle)}">`,
    `<meta property="og:description" content="${attr(meta.ogDescription)}">`,
    `<meta property="og:url" content="${url}">`,
    `<meta property="og:image" content="${attr(image)}">`,
  ];
  /* Declaring dimensions we have not measured would make every card with a
     Content Hub image render at the wrong aspect ratio, so they are omitted
     unless the image is the one we ship. */
  if (ownImage) {
    tags.push('<meta property="og:image:width" content="1200">');
    tags.push('<meta property="og:image:height" content="630">');
  }
  tags.push(`<meta property="og:image:alt" content="${attr(meta.imageAlt || IMAGE_ALT)}">`);
  tags.push('<meta name="twitter:card" content="summary_large_image">');
  tags.push(`<meta name="twitter:title" content="${attr(meta.ogTitle)}">`);
  tags.push(`<meta name="twitter:description" content="${attr(meta.ogDescription)}">`);
  tags.push(`<meta name="twitter:image" content="${attr(image)}">`);
  return tags.join('\n');
}

/* Search snippets truncate near 160 characters and link-preview cards sooner.
   The Content Hub's excerpt is plain text of no guaranteed length, so it is
   trimmed on a whole character rather than shipped at whatever length it is. */
function clamp(text, max) {
  const s = String(text || '').replace(/\s+/g, ' ').trim();
  return s.length > max ? `${s.slice(0, max - 1).trimEnd()}\u2026` : s;
}

/* Build the same shape as a META entry from a Content Hub post, so a post
   written in HQ this morning gets the tags a hand-written entry would. */
function metaForPost(post) {
  const title = String(post.title || '').trim();
  return {
    path: `/blog/${post.slug}`,
    title: `${title} \u2014 SkillGrow`,
    description: clamp(post.excerpt, 160),
    ogTitle: title,
    ogDescription: clamp(post.excerpt, 200),
    image: post.image_url || null,
    imageAlt: title,
    type: 'article',
  };
}

/* ── Prices (HQ's Settings → Pricing is the ONLY source; Tunde 20 Oct 2026) ──────
   These pages show prices. Each is served with HQ's rows in window.__SG_PRICING, so the
   first paint already has HQ's prices, and cached 5 minutes like /api/pricing. The /pricing
   search description quotes the lowest price per product from the same rows. When HQ cannot
   be reached fetchPricing() logs it, the page keeps its built-in prices and META's description,
   and the cache is short so the site recovers within a minute. */
/* 17 Dec 2026 (CEO): prices are no longer shown on the public site, so no page reads HQ prices. */
const PRICED_PAGES = new Set([]);
const DESCRIPTION_PRODUCTS = [['dare sen', 'DARE SEN OS'], ['dare mainstream', 'DARE Mainstream'], ['trust portal', 'Trust Portal']];

/* "from <price>/yr" per product (unused while PRICED_PAGES is empty): its first tier's price, else its range; the first £ amount in it. */
function pricingDescription(products) {
  const parts = [];
  for (const [key, label] of DESCRIPTION_PRODUCTS) {
    const row = products.find(r => r.product.trim().toLowerCase() === key);
    if (!row) continue;
    const m = String((row.tiers[0] && row.tiers[0].price) || row.price).match(/£\s?\d[\d,.]*k?/i);
    if (m) parts.push(`${label} from ${m[0].replace(/\s/g, '')}/yr`);
  }
  if (!parts.length) return null;
  return `SkillGrow pricing: ${parts.join(', ')}. No setup fees and no per-user charges, ever.`;
}

/* Inline JSON: '<' and the two JS line separators are escaped so HQ text can never end the script. */
const inlineJson = (v) => JSON.stringify(v).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

const BLOCK = /<!-- META:START[\s\S]*?META:END -->/;

let shell = null;
function readShell() {
  if (shell === null) {
    shell = fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf8');
  }
  return shell;
}

/* A slug that is neither in META nor known to HQ is a real 404, not a
   redirect to the homepage: sending a crawler to '/' for a post that does not
   exist teaches it that every bad blog URL is the homepage. The shell is still
   served so the visitor gets the site's own styled 404 page. */
function notFound(res) {
  let html;
  try {
    html = readShell();
  } catch (err) {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    return res.end('Not found');
  }
  const head = [
    '<title>Page not found \u2014 SkillGrow</title>',
    '<meta name="robots" content="noindex">',
  ].join('\n');
  res.statusCode = 404;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=60');
  return res.end(html.replace(BLOCK, head));
}

module.exports = async function handler(req, res) {
  const slug = String((req.query && req.query.page) || '').replace(/^\/+|\/+$/g, '');
  let meta = Object.hasOwn(META, slug) ? META[slug] : null;

  /* vercel.json now sends EVERY /blog/<slug> here, not just the three spelled
     out in META, so that a post published in HQ needs no code change. The
     three static entries stay: they are the site's own articles and must keep
     working when HQ is unreachable. */
  let fromHq = false;
  if (!meta && /^blog\/.+/.test(slug)) {
    const post = await fetchPost(slug.slice('blog/'.length));
    if (!post) { res.setHeader('Vercel-Cache-Tag', BLOG_CACHE_TAG); return notFound(res); }
    meta = metaForPost(post);
    fromHq = true;
  }

  if (!meta || slug === 'home') {
    /* Only reachable if vercel.json and META disagree. Send the crawler and
       the visitor to the canonical page rather than inventing tags. */
    res.statusCode = 302;
    res.setHeader('Location', ORIGIN + (meta ? meta.path : '/'));
    return res.end();
  }

  let html;
  try {
    html = readShell();
  } catch (err) {
    /* The shell was not bundled with the function. Degrade to the legacy hash
       route: the router still renders the right page, only the preview tags
       are the homepage's. Better than a 500 on every product page. */
    console.error('page: cannot read index.html —', err && err.message);
    res.statusCode = 302;
    res.setHeader('Location', `/#${meta.path}`);
    return res.end();
  }

  if (!BLOCK.test(html)) {
    /* Someone removed or renamed the marker comments in index.html. Serve the
       page unchanged rather than nothing, and make the cause findable. */
    console.error('page: META block not found in index.html — serving unmodified');
  }

  let head = headFor(meta);
  let priced = null;
  if (PRICED_PAGES.has(slug)) {
    priced = await fetchPricing();
    if (priced) {
      const description = slug === 'pricing' ? pricingDescription(priced) : null;
      if (description) head = headFor({ ...meta, description });
      head += `\n<script>window.__SG_PRICING=${inlineJson(priced)};</script>`;
    }
  }
  const body = html.replace(BLOCK, () => head);

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  if (PRICED_PAGES.has(slug)) {
    if (priced) setPricingCacheHeaders(res);
    else res.setHeader('Cache-Control', 'public, s-maxage=60');
    return res.end(body);
  }
  /* A Content Hub post page follows the blog rules (tagged, 60 s, never stale) so an unpublished or
     edited post leaves at once; the site's own pages keep the long cache. */
  if (fromHq) setTeamCacheHeaders(res, [BLOG_CACHE_TAG], 60);
  else res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  return res.end(body);
};
