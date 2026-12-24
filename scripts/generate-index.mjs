import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const POSTS_DIR = path.join(ROOT, 'data', 'posts');
const INDEX_DIR = path.join(ROOT, 'data', 'index');
const PAGES_DIR = path.join(ROOT, 'p');
const CORE_PATH = path.join(ROOT, 'data', 'config', 'core.json');
const BANNERS_PATH = path.join(ROOT, 'data', 'monetization', 'banners.json');
const CATEGORIES_PATH = path.join(ROOT, 'data', 'taxonomy', 'categories.json');
const AUTHORS_PATH = path.join(ROOT, 'data', 'taxonomy', 'authors.json');
const SITEMAP_PATH = path.join(ROOT, 'sitemap.xml');
const SW_PATH = path.join(ROOT, 'sw.js');

function readJsonSafe(filePath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function estimateReadingTime(blocks) {
  if (!Array.isArray(blocks)) return 3;
  const text = JSON.stringify(blocks).replace(/[{}\[\]",:]/g, ' ');
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeSlug(rawSlug, id) {
  const cleaned = String(rawSlug || `article-${id}`)
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || `article-${id}`;
}

function richTextToHtml(input) {
  if (input === null || input === undefined) return '';
  if (typeof input === 'string' || typeof input === 'number') return escapeHtml(String(input));
  if (!Array.isArray(input)) return escapeHtml(String(input.text || ''));
  return input
    .map((seg) => {
      if (typeof seg === 'string') return escapeHtml(seg);
      if (!seg || typeof seg !== 'object') return '';
      let html = escapeHtml(String(seg.text || ''));
      const marks = Array.isArray(seg.marks) ? seg.marks : [];
      marks.forEach((m) => {
        if (m === 'bold') html = `<strong>${html}</strong>`;
        else if (m === 'italic') html = `<em>${html}</em>`;
        else if (m === 'underline') html = `<u>${html}</u>`;
        else if (m === 'highlight') html = `<mark>${html}</mark>`;
        else if (m === 'inline_code') html = `<code>${html}</code>`;
      });
      if (seg.href && /^https?:\/\//i.test(seg.href)) {
        html = `<a href="${escapeHtml(seg.href)}" target="_blank" rel="noopener noreferrer">${html}</a>`;
      }
      return html;
    })
    .join('');
}

function renderBlocksToHtml(blocks) {
  if (!Array.isArray(blocks)) return '';
  return blocks
    .map((block) => {
      if (!block || typeof block !== 'object') return '';
      const type = String(block.type || '');
      const d = block.data && typeof block.data === 'object' ? block.data : block;

      if (type === 'lead_paragraph' || type === 'paragraph' || type === 'drop_cap_paragraph') {
        const cls = type === 'lead_paragraph' ? ' class="lead-paragraph"' : '';
        return `<p${cls}>${richTextToHtml(d.content !== undefined ? d.content : d.text)}</p>`;
      }

      if (type === 'heading') {
        const lvl = Math.min(4, Math.max(2, Number(d.level) || 2));
        return `<h${lvl}>${richTextToHtml(d.content !== undefined ? d.content : d.text)}</h${lvl}>`;
      }

      if (type === 'statistics_cards' && Array.isArray(d.items)) {
        const cards = d.items
          .map((it) => `<div class="stat-card"><div class="stat-value">${escapeHtml(it.value)}</div><div class="stat-label">${escapeHtml(it.label)}</div></div>`)
          .join('');
        return `<div class="stats-grid">${cards}</div>`;
      }

      if (type === 'single_image') {
        const src = d.src || d.url || '';
        if (!src) return '';
        const cap = d.caption ? `<figcaption>${escapeHtml(d.caption)}</figcaption>` : '';
        return `<figure class="article-figure"><img src="${escapeHtml(src)}" alt="${escapeHtml(d.alt || '')}" loading="lazy">${cap}</figure>`;
      }

      if (type === 'image_gallery' && Array.isArray(d.images)) {
        const imgs = d.images
          .map((im) => `<figure><img src="${escapeHtml(im.src || im.url || '')}" alt="${escapeHtml(im.alt || '')}" loading="lazy">${im.caption ? `<figcaption>${escapeHtml(im.caption)}</figcaption>` : ''}</figure>`)
          .join('');
        return `<div class="image-gallery">${imgs}</div>`;
      }

      if ((type === 'comparison_table' || type === 'basic_table') && Array.isArray(d.rows)) {
        const headers = Array.isArray(d.headers)
          ? `<thead><tr>${d.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead>`
          : '';
        const rows = d.rows
          .map((r) => `<tr>${(Array.isArray(r) ? r : []).map((c) => `<td>${escapeHtml(c)}</td>`).join('')}</tr>`)
          .join('');
        const caption = d.caption ? `<caption>${escapeHtml(d.caption)}</caption>` : '';
        return `<div class="table-wrap"><table>${caption}${headers}<tbody>${rows}</tbody></table></div>`;
      }

      if (type === 'numbered_steps') {
        const list = Array.isArray(d.items) ? d.items : (Array.isArray(d.steps) ? d.steps : []);
        const items = list
          .map((it) => `<li><strong>${escapeHtml(it.title || '')}</strong>${it.detail ? `: ${escapeHtml(it.detail)}` : ''}</li>`)
          .join('');
        return `<ol class="numbered-steps">${items}</ol>`;
      }

      if (type === 'timeline_list' && Array.isArray(d.items)) {
        const items = d.items
          .map((it) => `<li><strong>${escapeHtml(it.date || '')} — ${escapeHtml(it.title || '')}</strong><p>${escapeHtml(it.text || '')}</p></li>`)
          .join('');
        return `<ul class="timeline-list">${items}</ul>`;
      }

      if (type === 'pros_cons_list') {
        const pros = (Array.isArray(d.pros) ? d.pros : []).map((p) => `<li>${escapeHtml(p)}</li>`).join('');
        const cons = (Array.isArray(d.cons) ? d.cons : []).map((c) => `<li>${escapeHtml(c)}</li>`).join('');
        return `<div class="pros-cons"><div><h3>${escapeHtml(d.prosTitle || 'फायदे')}</h3><ul>${pros}</ul></div><div><h3>${escapeHtml(d.consTitle || 'कमियां')}</h3><ul>${cons}</ul></div></div>`;
      }

      if (type === 'solved_numerical') {
        const steps = (Array.isArray(d.steps) ? d.steps : []).map((s) => `<li>${escapeHtml(s)}</li>`).join('');
        return `<div class="callout callout-info"><h3>${escapeHtml(d.title || 'उदाहरण')}</h3>${d.given ? `<p><strong>दिया गया:</strong> ${escapeHtml(d.given)}</p>` : ''}${d.formula ? `<p><strong>सूत्र:</strong> <code>${escapeHtml(d.formula)}</code></p>` : ''}<ol>${steps}</ol>${d.answer ? `<p><strong>उत्तर:</strong> ${escapeHtml(d.answer)}</p>` : ''}</div>`;
      }

      if (type === 'electrical_formula' || type === 'math_formula' || type === 'physics_formula') {
        return `<div class="callout callout-info"><h3>${escapeHtml(d.title || 'सूत्र')}</h3><p><code>${escapeHtml(d.expression || '')}</code></p>${d.description ? `<p>${escapeHtml(d.description)}</p>` : ''}</div>`;
      }

      if (type.startsWith('callout_') || type === 'breaking_news_banner' || type === 'key_takeaways') {
        const title = d.title ? `<h3>${escapeHtml(d.title)}</h3>` : '';
        const body = d.body || d.text ? `<p>${richTextToHtml(d.body || d.text)}</p>` : '';
        const pts = Array.isArray(d.points) ? d.points : (Array.isArray(d.items) ? d.items : []);
        const list = pts.length ? `<ul>${pts.map((p) => `<li>${escapeHtml(p)}</li>`).join('')}</ul>` : '';
        return `<div class="callout ${escapeHtml(type)}">${title}${body}${list}</div>`;
      }

      if (type === 'youtube_embed' && d.embedUrl) {
        return `<div class="video-wrap"><iframe src="${escapeHtml(d.embedUrl)}" title="${escapeHtml(d.title || 'Video')}" loading="lazy" allowfullscreen></iframe></div>`;
      }

      if (type === 'faq_accordion' && Array.isArray(d.items)) {
        const items = d.items
          .map((it) => `<details${it.open ? ' open' : ''}><summary>${escapeHtml(it.question || '')}</summary><p>${escapeHtml(it.answer || '')}</p></details>`)
          .join('');
        return `<div class="faq-list">${items}</div>`;
      }

      if (type === 'mcq' && Array.isArray(d.options)) {
        const ansIdx = Number.isInteger(d.answerIndex) ? d.answerIndex : Number(d.correctIndex || 0);
        const opts = d.options.map((o, i) => `<li>${String.fromCharCode(65 + i)}. ${escapeHtml(o)}</li>`).join('');
        const ansText = d.options[ansIdx] ? `${String.fromCharCode(65 + ansIdx)}. ${d.options[ansIdx]}` : '';
        return `<div class="callout mcq-static"><p><strong>प्रश्न:</strong> ${escapeHtml(d.question || '')}</p><ul>${opts}</ul><details><summary>सही उत्तर और व्याख्या देखें</summary><p><strong>उत्तर:</strong> ${escapeHtml(ansText)}</p>${d.explanation ? `<p>${escapeHtml(d.explanation)}</p>` : ''}</details></div>`;
      }

      return '';
    })
    .filter(Boolean)
    .join('\n');
}

function extractFaqSchema(blocks) {
  if (!Array.isArray(blocks)) return null;
  const qa = [];
  blocks.forEach((b) => {
    if (b && b.type === 'faq_accordion') {
      const d = b.data && typeof b.data === 'object' ? b.data : b;
      (Array.isArray(d.items) ? d.items : []).forEach((it) => {
        if (it.question && it.answer) {
          qa.push({
            '@type': 'Question',
            name: String(it.question),
            acceptedAnswer: { '@type': 'Answer', text: String(it.answer) }
          });
        }
      });
    }
  });
  if (!qa.length) return null;
  return { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: qa };
}

function buildStaticPostHtml(post, allArticles, siteUrl, siteName) {
  const slug = sanitizeSlug(post.slug, post.id);
  const canonicalUrl = `${siteUrl}/p/${slug}.html`;
  const metaTitle = (post.seo && post.seo.metaTitle) || `${post.title} | ${siteName}`;
  const metaDesc = (post.seo && post.seo.metaDescription) || post.excerpt || post.subtitle || post.title;
  const coverSrc = (post.featuredImage && post.featuredImage.src) || `${siteUrl}/assets/images/placeholders/default-cover.svg`;
  const coverAbs = /^https?:\/\//i.test(coverSrc) ? coverSrc : `${siteUrl}/${coverSrc.replace(/^\/+/, '')}`;
  const lang = post.language || 'hi';

  const articleSchema = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: post.title,
    description: metaDesc,
    image: [coverAbs],
    datePublished: post.publishedAt,
    dateModified: post.updatedAt || post.publishedAt,
    author: { '@type': 'Person', name: post.authorName },
    publisher: { '@type': 'Organization', name: siteName, url: siteUrl },
    mainEntityOfPage: { '@type': 'WebPage', '@id': canonicalUrl }
  };

  const faqSchema = extractFaqSchema(post.blocks);
  const related = allArticles
    .filter((a) => a.id !== post.id)
    .slice(0, 4)
    .map((r) => `<li><a href="/p/${sanitizeSlug(r.slug, r.id)}.html">${escapeHtml(r.title)}</a></li>`)
    .join('');

  const bodyHtml = renderBlocksToHtml(post.blocks);

  return `<!DOCTYPE html>
<html lang="${escapeHtml(lang)}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(metaTitle)}</title>
  <meta name="description" content="${escapeHtml(metaDesc)}">
  <meta name="keywords" content="${escapeHtml((post.tags || []).join(', '))}">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="${escapeHtml(siteName)}">
  <meta property="og:title" content="${escapeHtml(post.title)}">
  <meta property="og:description" content="${escapeHtml(metaDesc)}">
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}">
  <meta property="og:image" content="${escapeHtml(coverAbs)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(post.title)}">
  <meta name="twitter:description" content="${escapeHtml(metaDesc)}">
  <meta name="twitter:image" content="${escapeHtml(coverAbs)}">
  <link rel="manifest" href="/manifest.webmanifest">
  <link rel="stylesheet" href="/css/style.css">
  <link rel="stylesheet" href="/css/components.css">
  <link rel="stylesheet" href="/css/pages.css">
  <link rel="stylesheet" href="/css/responsive.css">
  <script type="application/ld+json">${JSON.stringify(articleSchema)}</script>
  ${faqSchema ? `<script type="application/ld+json">${JSON.stringify(faqSchema)}</script>` : ''}
  <style>
    .seo-wrap{max-width:820px;margin:0 auto;padding:1.25rem 1rem 3rem}
    .seo-topbar{display:flex;align-items:center;justify-content:space-between;gap:1rem;padding:.9rem 1rem;border-bottom:1px solid rgba(148,163,184,.25);max-width:1080px;margin:0 auto}
    .seo-brand{font-weight:800;font-size:1.2rem;text-decoration:none;color:inherit}
    .seo-nav{display:flex;gap:1rem;flex-wrap:wrap}
    .seo-nav a{text-decoration:none;font-weight:600;font-size:.92rem}
    .seo-meta{display:flex;flex-wrap:wrap;gap:.75rem;font-size:.88rem;opacity:.8;margin:.75rem 0 1.25rem}
    .seo-cover{width:100%;height:auto;border-radius:14px;margin:1rem 0 1.5rem}
    .seo-content h2{margin-top:1.75rem;margin-bottom:.75rem}
    .seo-content p{line-height:1.8;margin-bottom:1rem}
    .seo-content .stats-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:.75rem;margin:1.25rem 0}
    .seo-content .stat-card{padding:.9rem;border-radius:12px;border:1px solid rgba(148,163,184,.3)}
    .seo-content .stat-value{font-size:1.25rem;font-weight:800}
    .seo-content .table-wrap{overflow-x:auto;margin:1.25rem 0}
    .seo-content table{width:100%;border-collapse:collapse}
    .seo-content th,.seo-content td{padding:.65rem;border:1px solid rgba(148,163,184,.3);text-align:left}
    .seo-content .callout{padding:1rem 1.15rem;border-radius:12px;border-left:4px solid #2563EB;background:rgba(37,99,235,.06);margin:1.25rem 0}
    .seo-content .video-wrap{position:relative;padding-bottom:56.25%;height:0;overflow:hidden;border-radius:12px;margin:1.25rem 0}
    .seo-content .video-wrap iframe{position:absolute;top:0;left:0;width:100%;height:100%;border:0}
    .seo-content details{padding:.75rem 1rem;border:1px solid rgba(148,163,184,.3);border-radius:10px;margin:.6rem 0}
    .seo-content summary{cursor:pointer;font-weight:700}
    .seo-interactive-bar{display:flex;flex-wrap:wrap;gap:.75rem;margin:1.5rem 0;padding:1rem;border-radius:12px;border:1px solid rgba(37,99,235,.35);background:rgba(37,99,235,.07);align-items:center;justify-content:space-between}
    .seo-btn{display:inline-block;padding:.55rem 1rem;border-radius:8px;background:#2563EB;color:#fff;text-decoration:none;font-weight:600}
    .vm-ad-section{margin:1.75rem auto;padding:.75rem 1rem 1rem;border-radius:14px;border:1px solid rgba(148,163,184,.25);background:rgba(148,163,184,.06);text-align:center;overflow:hidden}
    .vm-ad-label{display:block;font-size:.72rem;letter-spacing:.08em;text-transform:uppercase;opacity:.6;margin-bottom:.5rem}
    .seo-related{margin-top:2.25rem;padding-top:1.25rem;border-top:1px solid rgba(148,163,184,.25)}
    .seo-related ul{padding-left:1.25rem;line-height:1.9}
  </style>
</head>
<body>
  <header class="seo-topbar">
    <a class="seo-brand" href="/index.html">${escapeHtml(siteName)}</a>
    <nav class="seo-nav">
      <a href="/index.html">Home</a>
      <a href="/category.html?cat=${encodeURIComponent(post.categoryId)}">${escapeHtml(post.categoryName)}</a>
      <a href="/search.html">Search</a>
    </nav>
  </header>
  <main class="seo-wrap">
    <article>
      <div class="seo-meta">
        <span>${escapeHtml(post.categoryName)}</span>
        <span>${escapeHtml(post.authorName)}</span>
        <span>${escapeHtml(String(post.publishedAt || '').slice(0, 10))}</span>
        <span>${escapeHtml(post.readingTimeMinutes)} min read</span>
      </div>
      <h1>${escapeHtml(post.title)}</h1>
      ${post.subtitle ? `<p class="lead-paragraph">${escapeHtml(post.subtitle)}</p>` : ''}
      <img class="seo-cover" src="${escapeHtml(coverAbs)}" alt="${escapeHtml((post.featuredImage && post.featuredImage.alt) || post.title)}">
      <div class="seo-interactive-bar">
        <span>इंटरैक्टिव क्विज़, डार्क मोड और ऑफलाइन सेव के लिए:</span>
        <a class="seo-btn" href="/article.html?id=${post.id}">Interactive View खोलें</a>
      </div>
      <div class="seo-content">
        ${bodyHtml}
      </div>
      <div class="vm-ad-section" aria-label="Sponsored">
        <span class="vm-ad-label">Sponsored</span>
        <div id="container-5ce9e033daa45448b756117a714b3062"></div>
      </div>
      ${related ? `<section class="seo-related"><h2>संबंधित लेख (Related Articles)</h2><ul>${related}</ul></section>` : ''}
    </article>
  </main>
  <script async fetchpriority="high" data-cfasync="false" src="https://bicea.org/21/5ce9e033daa45448b756117a714b3062"></script>
  <script data-cfasync="false" src="https://bicea.org/14/6bdad45f0bbf7b92f3ed7c5802becf34"></script>
</body>
</html>
`;
}

fs.mkdirSync(INDEX_DIR, { recursive: true });
fs.mkdirSync(POSTS_DIR, { recursive: true });
fs.mkdirSync(PAGES_DIR, { recursive: true });

const core = readJsonSafe(CORE_PATH, { siteName: 'VicharMint', siteUrl: 'https://vicharmint.vercel.app', buildVersion: '1.0.0' });
const siteName = String(core.siteName || 'VicharMint');
const siteUrl = String(core.siteUrl || 'https://vicharmint.vercel.app').replace(/\/+$/, '');
const categoriesData = readJsonSafe(CATEGORIES_PATH, { items: [] });
const authorsData = readJsonSafe(AUTHORS_PATH, { items: [] });

const catMap = new Map((categoriesData.items || []).map((c) => [c.id, c.name]));
const authorMap = new Map((authorsData.items || []).map((a) => [a.id, a.name]));

const now = new Date();
const files = fs.readdirSync(POSTS_DIR).filter((f) => /^\d+\.json$/.test(f));
const articles = [];
const fullPosts = [];
const skipped = [];

for (const file of files) {
  const filePath = path.join(POSTS_DIR, file);
  const raw = readJsonSafe(filePath, null);
  if (!raw || typeof raw !== 'object') {
    skipped.push({ file, reason: 'Invalid JSON syntax' });
    continue;
  }
  if (!raw.id || !raw.title || !Array.isArray(raw.blocks)) {
    skipped.push({ file, reason: 'Missing required fields (id, title, blocks)' });
    continue;
  }
  const status = String(raw.status || 'published').toLowerCase();
  if (status === 'draft' || status === 'archived' || status === 'unlisted') {
    continue;
  }
  if (status === 'scheduled' && raw.publishedAt && new Date(raw.publishedAt) > now) {
    continue;
  }

  const slug = sanitizeSlug(raw.slug, raw.id);
  const meta = {
    id: Number(raw.id),
    slug,
    status: 'published',
    contentType: raw.contentType || 'standard',
    title: raw.title,
    subtitle: raw.subtitle || '',
    excerpt: raw.excerpt || '',
    categoryId: raw.categoryId || 'general',
    categoryName: catMap.get(raw.categoryId) || raw.categoryId || 'General',
    subcategoryId: raw.subcategoryId || '',
    tags: Array.isArray(raw.tags) ? raw.tags : [],
    authorId: raw.authorId || 'editorial',
    authorName: (raw.authorOverride && raw.authorOverride.name) || authorMap.get(raw.authorId) || 'VicharMint Desk',
    featured: Boolean(raw.featured),
    pinned: Boolean(raw.pinned),
    publishedAt: raw.publishedAt || now.toISOString(),
    updatedAt: raw.updatedAt || raw.publishedAt || now.toISOString(),
    readingTimeMinutes: raw.readingTimeMinutes || estimateReadingTime(raw.blocks),
    featuredImage: raw.featuredImage || null
  };

  articles.push(meta);
  fullPosts.push({ ...meta, language: raw.language || 'hi', seo: raw.seo || {}, blocks: raw.blocks });
}

articles.sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt));
fullPosts.sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt));

if (articles.length > 0) {
  const latest = articles[0];
  fs.mkdirSync(path.dirname(BANNERS_PATH), { recursive: true });
  fs.writeFileSync(
    BANNERS_PATH,
    JSON.stringify(
      {
        items: [
          {
            id: `latest-post-${latest.id}`,
            enabled: true,
            badge: 'NEW',
            text: latest.title,
            href: `/article.html?id=${latest.id}`,
            linkLabel: 'पढ़ें →'
          }
        ]
      },
      null,
      2
    ) + '\n'
  );
}

const generatedAt = now.toISOString();
const buildVersion = `${now.getUTCFullYear()}.${String(now.getUTCMonth() + 1).padStart(2, '0')}.${String(now.getUTCDate()).padStart(2, '0')}.${String(now.getUTCHours()).padStart(2, '0')}${String(now.getUTCMinutes()).padStart(2, '0')}`;

fs.writeFileSync(
  path.join(INDEX_DIR, 'articles-index.json'),
  JSON.stringify({ generatedAt, total: articles.length, articles }, null, 2) + '\n'
);

const searchItems = articles.map((a) => ({
  id: a.id,
  slug: a.slug,
  title: a.title,
  excerpt: a.excerpt,
  contentType: a.contentType,
  categoryId: a.categoryId,
  categoryName: a.categoryName,
  tags: a.tags,
  authorId: a.authorId,
  authorName: a.authorName,
  publishedAt: a.publishedAt,
  readingTimeMinutes: a.readingTimeMinutes,
  featuredImage: a.featuredImage
}));

fs.writeFileSync(
  path.join(INDEX_DIR, 'search-index.json'),
  JSON.stringify({ generatedAt, total: searchItems.length, items: searchItems }, null, 2) + '\n'
);

const generatedPageFiles = new Set();
fullPosts.forEach((post) => {
  const filename = `${post.slug}.html`;
  generatedPageFiles.add(filename);
  const html = buildStaticPostHtml(post, articles, siteUrl, siteName);
  fs.writeFileSync(path.join(PAGES_DIR, filename), html);
});

fs.readdirSync(PAGES_DIR)
  .filter((f) => f.endsWith('.html') && !generatedPageFiles.has(f))
  .forEach((stale) => fs.unlinkSync(path.join(PAGES_DIR, stale)));

const urls = [
  { loc: `${siteUrl}/`, lastmod: generatedAt, priority: '1.0' },
  { loc: `${siteUrl}/category.html`, lastmod: generatedAt, priority: '0.8' }
];

(categoriesData.items || []).forEach((c) => {
  urls.push({
    loc: `${siteUrl}/category.html?cat=${encodeURIComponent(c.slug || c.id)}`,
    lastmod: generatedAt,
    priority: '0.7'
  });
});

articles.forEach((a) => {
  urls.push({
    loc: `${siteUrl}/p/${a.slug}.html`,
    lastmod: a.updatedAt || a.publishedAt,
    priority: a.featured ? '0.9' : '0.8'
  });
});

const sitemapXml = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...urls.map((u) => `  <url>\n    <loc>${escapeXml(u.loc)}</loc>\n    <lastmod>${escapeXml(u.lastmod)}</lastmod>\n    <priority>${u.priority}</priority>\n  </url>`),
  '</urlset>',
  ''
].join('\n');

fs.writeFileSync(SITEMAP_PATH, sitemapXml);

if (fs.existsSync(CORE_PATH)) {
  core.buildVersion = buildVersion;
  fs.writeFileSync(CORE_PATH, JSON.stringify(core, null, 2) + '\n');
}

if (fs.existsSync(SW_PATH)) {
  const swText = fs.readFileSync(SW_PATH, 'utf8');
  const updatedSw = swText.replace(/const CACHE_VERSION = '[^']+';/, `const CACHE_VERSION = 'v${buildVersion}';`);
  fs.writeFileSync(SW_PATH, updatedSw);
}

console.log(`Indexed ${articles.length} published article(s) and generated ${generatedPageFiles.size} static SEO page(s). Skipped: ${skipped.length}. Build: ${buildVersion}`);
if (skipped.length) console.warn('Skipped files:', skipped);
