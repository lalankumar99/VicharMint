import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const POSTS_DIR = path.join(ROOT, 'data', 'posts');
const INDEX_DIR = path.join(ROOT, 'data', 'index');
const CORE_PATH = path.join(ROOT, 'data', 'config', 'core.json');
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

fs.mkdirSync(INDEX_DIR, { recursive: true });
fs.mkdirSync(POSTS_DIR, { recursive: true });

const core = readJsonSafe(CORE_PATH, { siteName: 'VicharMint', siteUrl: 'https://vicharmint.com', buildVersion: '1.0.0' });
const siteUrl = String(core.siteUrl || 'https://vicharmint.com').replace(/\/+$/, '');
const categoriesData = readJsonSafe(CATEGORIES_PATH, { items: [] });
const authorsData = readJsonSafe(AUTHORS_PATH, { items: [] });

const catMap = new Map((categoriesData.items || []).map((c) => [c.id, c.name]));
const authorMap = new Map((authorsData.items || []).map((a) => [a.id, a.name]));

const now = new Date();
const files = fs.readdirSync(POSTS_DIR).filter((f) => /^\d+\.json$/.test(f));
const articles = [];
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

  articles.push({
    id: Number(raw.id),
    slug: raw.slug || `article-${raw.id}`,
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
  });
}

articles.sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt));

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
    loc: `${siteUrl}/article.html?id=${a.id}`,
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

console.log(`Indexed ${articles.length} published article(s). Skipped: ${skipped.length}. Build: ${buildVersion}`);
if (skipped.length) console.warn('Skipped files:', skipped);
