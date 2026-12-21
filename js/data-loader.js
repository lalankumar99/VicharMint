(function (global) {
  'use strict';

  const memoryCache = new Map();
  const inflight = new Map();
  const loadedLibraries = new Map();
  const diagnostics = [];

  const FALLBACKS = {
    core: {
      siteName: 'VicharMint',
      tagline: 'Fresh Ideas, Minted Clearly',
      siteUrl: 'https://vicharmint.com',
      buildVersion: '1.0.0',
      schemaVersion: '1.0.0'
    },
    settings: {
      postsPerPage: 8,
      readingSpeedWpm: 220,
      defaultTheme: 'light',
      dateLocale: 'en-IN'
    },
    features: {
      darkMode: true,
      pwa: true,
      readingProgress: true,
      bottomMobileNav: true,
      offlineSave: true
    },
    navigation: {
      primary: [
        { label: 'Home', href: '/index.html' },
        { label: 'Topics', href: '/category.html' },
        { label: 'Search', href: '/search.html' }
      ]
    },
    footer: {
      about: 'VicharMint is a modern JSON-driven digital magazine delivering sharp journalism, explainers, and interactive knowledge.',
      columns: [],
      copyright: 'VicharMint. Fresh Ideas, Minted Clearly.'
    },
    categories: { items: [] },
    subcategories: { items: [] },
    tags: { items: [] },
    authors: { items: [] },
    banners: { items: [] },
    embeds: {
      allowedHosts: [
        'www.youtube.com',
        'youtube.com',
        'www.youtube-nocookie.com',
        'player.vimeo.com',
        'www.google.com',
        'docs.google.com'
      ]
    },
    contentDefaults: { global: { enabled: true, version: '1.0' }, blocks: {} },
    blockPresets: { presets: {} },
    articlesIndex: { articles: [], total: 0, generatedAt: null },
    searchIndex: { items: [] }
  };

  const EXTERNAL_LIBRARIES = {
    katex: {
      css: 'https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css',
      js: 'https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js'
    },
    prism: {
      css: 'https://cdn.jsdelivr.net/npm/prismjs@1.29.0/themes/prism-tomorrow.min.css',
      js: 'https://cdn.jsdelivr.net/npm/prismjs@1.29.0/prism.min.js'
    },
    chartjs: {
      js: 'https://cdn.jsdelivr.net/npm/chart.js@4.4.4/dist/chart.umd.min.js'
    },
    mermaid: {
      js: 'https://cdn.jsdelivr.net/npm/mermaid@10.9.1/dist/mermaid.min.js'
    }
  };

  function logDiagnostic(level, message, meta) {
    diagnostics.push({
      time: new Date().toISOString(),
      level,
      message,
      meta: meta || null
    });
    if (diagnostics.length > 100) diagnostics.shift();
  }

  function deepMerge(base, override) {
    if (!base || typeof base !== 'object') return override;
    if (!override || typeof override !== 'object') return base;
    const out = Array.isArray(base) ? base.slice() : Object.assign({}, base);
    Object.keys(override).forEach((key) => {
      const val = override[key];
      if (val && typeof val === 'object' && !Array.isArray(val) && out[key] && typeof out[key] === 'object' && !Array.isArray(out[key])) {
        out[key] = deepMerge(out[key], val);
      } else if (val !== undefined) {
        out[key] = val;
      }
    });
    return out;
  }

  async function fetchJson(path, fallbackValue, timeoutMs) {
    if (memoryCache.has(path)) return memoryCache.get(path);
    if (inflight.has(path)) return inflight.get(path);

    const limit = typeof timeoutMs === 'number' ? timeoutMs : 9000;
    const promise = (async () => {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), limit) : null;
      try {
        const res = await fetch(path, {
          headers: { Accept: 'application/json' },
          signal: controller ? controller.signal : undefined
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} for ${path}`);
        }
        const data = await res.json();
        memoryCache.set(path, data);
        return data;
      } catch (err) {
        logDiagnostic('warn', `Failed to load ${path}`, { error: String(err) });
        return fallbackValue !== undefined ? fallbackValue : null;
      } finally {
        if (timer) clearTimeout(timer);
        inflight.delete(path);
      }
    })();

    inflight.set(path, promise);
    return promise;
  }

  async function boot() {
    const [
      core,
      settings,
      features,
      navigation,
      footer,
      categories,
      subcategories,
      authors,
      banners,
      articlesIndex
    ] = await Promise.all([
      fetchJson('/data/config/core.json', FALLBACKS.core),
      fetchJson('/data/config/settings.json', FALLBACKS.settings),
      fetchJson('/data/config/features.json', FALLBACKS.features),
      fetchJson('/data/layout/navigation.json', FALLBACKS.navigation),
      fetchJson('/data/layout/footer.json', FALLBACKS.footer),
      fetchJson('/data/taxonomy/categories.json', FALLBACKS.categories),
      fetchJson('/data/taxonomy/subcategories.json', FALLBACKS.subcategories),
      fetchJson('/data/taxonomy/authors.json', FALLBACKS.authors),
      fetchJson('/data/monetization/banners.json', FALLBACKS.banners),
      fetchJson('/data/index/articles-index.json', FALLBACKS.articlesIndex)
    ]);

    return {
      core: deepMerge(FALLBACKS.core, core || {}),
      settings: deepMerge(FALLBACKS.settings, settings || {}),
      features: deepMerge(FALLBACKS.features, features || {}),
      navigation: navigation || FALLBACKS.navigation,
      footer: footer || FALLBACKS.footer,
      categories: (categories && categories.items) || [],
      subcategories: (subcategories && subcategories.items) || [],
      authors: (authors && authors.items) || [],
      banners: (banners && banners.items) || [],
      articles: (articlesIndex && articlesIndex.articles) || []
    };
  }

  async function getContentConfig() {
    const [defaults, presets, embeds] = await Promise.all([
      fetchJson('/data/content/content-defaults.json', FALLBACKS.contentDefaults),
      fetchJson('/data/content/block-presets.json', FALLBACKS.blockPresets),
      fetchJson('/data/assets/embeds.json', FALLBACKS.embeds)
    ]);
    return {
      defaults: defaults || FALLBACKS.contentDefaults,
      presets: (presets && presets.presets) || {},
      allowedEmbedHosts: (embeds && embeds.allowedHosts) || FALLBACKS.embeds.allowedHosts
    };
  }

  function resolveArticleIdentifier(articles) {
    const params = new URLSearchParams(global.location.search);
    const idParam = params.get('id');
    if (idParam && /^\d+$/.test(idParam.trim())) {
      return Number(idParam.trim());
    }

    const slugParam = params.get('slug');
    const pathMatch = global.location.pathname.match(/^\/article\/([^/?#]+)/i);
    const rawSlug = slugParam || (pathMatch ? decodeURIComponent(pathMatch[1]) : '');

    if (rawSlug) {
      const leadingId = rawSlug.match(/^(\d+)(?:-|$)/);
      if (leadingId) return Number(leadingId[1]);
      if (Array.isArray(articles)) {
        const found = articles.find((a) => a.slug === rawSlug);
        if (found) return Number(found.id);
      }
    }

    return null;
  }

  async function getArticleById(id) {
    if (!id || !/^\d+$/.test(String(id))) return null;
    const article = await fetchJson(`/data/posts/${id}.json`, null);
    if (!article || typeof article !== 'object' || !article.title || !Array.isArray(article.blocks)) {
      logDiagnostic('error', `Invalid article structure for ID ${id}`);
      return null;
    }
    return article;
  }

  async function getSearchIndex(fallbackArticles) {
    const idx = await fetchJson('/data/index/search-index.json', null);
    if (idx && Array.isArray(idx.items) && idx.items.length > 0) {
      return idx.items;
    }
    return Array.isArray(fallbackArticles) ? fallbackArticles : [];
  }

  function sortArticles(list, sortBy) {
    const arr = list.slice();
    if (sortBy === 'oldest') {
      return arr.sort((a, b) => new Date(a.publishedAt || 0) - new Date(b.publishedAt || 0));
    }
    if (sortBy === 'shortest') {
      return arr.sort((a, b) => (a.readingTimeMinutes || 5) - (b.readingTimeMinutes || 5));
    }
    if (sortBy === 'longest') {
      return arr.sort((a, b) => (b.readingTimeMinutes || 5) - (a.readingTimeMinutes || 5));
    }
    return arr.sort((a, b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0));
  }

  function paginate(list, page, perPage) {
    const size = Math.max(1, Number(perPage) || 8);
    const totalItems = list.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / size));
    const currentPage = Math.min(Math.max(1, Number(page) || 1), totalPages);
    const start = (currentPage - 1) * size;
    return {
      items: list.slice(start, start + size),
      currentPage,
      totalPages,
      totalItems,
      perPage: size
    };
  }

  function filterArticles(articles, opts) {
    const options = opts || {};
    let result = (articles || []).filter((a) => !a.status || a.status === 'published');

    if (options.category) {
      const cat = options.category.toLowerCase();
      result = result.filter((a) => String(a.categoryId || '').toLowerCase() === cat);
    }
    if (options.subcategory) {
      const sub = options.subcategory.toLowerCase();
      result = result.filter((a) => String(a.subcategoryId || '').toLowerCase() === sub);
    }
    if (options.tag) {
      const tag = options.tag.toLowerCase();
      result = result.filter((a) => Array.isArray(a.tags) && a.tags.some((t) => String(t).toLowerCase() === tag));
    }
    if (options.author) {
      const author = options.author.toLowerCase();
      result = result.filter((a) => String(a.authorId || '').toLowerCase() === author);
    }

    result = sortArticles(result, options.sort || 'newest');
    return paginate(result, options.page || 1, options.perPage || 8);
  }

  function searchArticles(items, opts) {
    const options = opts || {};
    const query = String(options.query || '').trim().toLowerCase();
    const tokens = query ? query.split(/\s+/).filter(Boolean) : [];
    let pool = Array.isArray(items) ? items.slice() : [];

    if (options.category) {
      pool = pool.filter((i) => String(i.categoryId || '').toLowerCase() === options.category.toLowerCase());
    }
    if (options.contentType) {
      pool = pool.filter((i) => String(i.contentType || 'standard').toLowerCase() === options.contentType.toLowerCase());
    }

    if (tokens.length > 0) {
      const scored = [];
      pool.forEach((item) => {
        const title = String(item.title || '').toLowerCase();
        const excerpt = String(item.excerpt || '').toLowerCase();
        const tags = Array.isArray(item.tags) ? item.tags.join(' ').toLowerCase() : '';
        const cat = String(item.categoryName || item.categoryId || '').toLowerCase();
        const author = String(item.authorName || item.authorId || '').toLowerCase();
        let score = 0;

        tokens.forEach((tok) => {
          if (title.includes(tok)) score += 6;
          if (tags.includes(tok)) score += 4;
          if (cat.includes(tok)) score += 3;
          if (author.includes(tok)) score += 3;
          if (excerpt.includes(tok)) score += 2;
        });

        if (score > 0) scored.push({ item, score });
      });

      if ((options.sort || 'relevance') === 'relevance') {
        scored.sort((a, b) => b.score - a.score || new Date(b.item.publishedAt || 0) - new Date(a.item.publishedAt || 0));
        return scored.map((s) => s.item);
      }
      return sortArticles(scored.map((s) => s.item), options.sort);
    }

    return sortArticles(pool, options.sort === 'relevance' ? 'newest' : options.sort);
  }

  function getRelatedArticles(article, allArticles, limit) {
    const max = limit || 3;
    const pool = (allArticles || []).filter((a) => Number(a.id) !== Number(article.id));
    if (Array.isArray(article.relatedIds) && article.relatedIds.length > 0) {
      const manual = article.relatedIds
        .map((rid) => pool.find((a) => Number(a.id) === Number(rid)))
        .filter(Boolean);
      if (manual.length >= max) return manual.slice(0, max);
    }

    const articleTags = new Set((article.tags || []).map((t) => String(t).toLowerCase()));
    return pool
      .map((candidate) => {
        let score = 0;
        if (candidate.categoryId === article.categoryId) score += 4;
        (candidate.tags || []).forEach((t) => {
          if (articleTags.has(String(t).toLowerCase())) score += 2;
        });
        return { candidate, score };
      })
      .sort((a, b) => b.score - a.score || new Date(b.candidate.publishedAt || 0) - new Date(a.candidate.publishedAt || 0))
      .slice(0, max)
      .map((x) => x.candidate);
  }

  function getAdjacentArticles(articleId, allArticles) {
    const sorted = sortArticles(allArticles || [], 'newest');
    const idx = sorted.findIndex((a) => Number(a.id) === Number(articleId));
    if (idx === -1) return { prev: null, next: null };
    return {
      next: idx > 0 ? sorted[idx - 1] : null,
      prev: idx < sorted.length - 1 ? sorted[idx + 1] : null
    };
  }

  function sanitizeUrl(rawUrl, allowRelative) {
    if (!rawUrl || typeof rawUrl !== 'string') return null;
    const trimmed = rawUrl.trim();
    if (!trimmed) return null;
    if (allowRelative !== false && (trimmed.startsWith('/') || trimmed.startsWith('#') || trimmed.startsWith('./'))) {
      return trimmed;
    }
    try {
      const parsed = new URL(trimmed, global.location.origin);
      if (['https:', 'http:', 'mailto:', 'tel:'].includes(parsed.protocol)) {
        return parsed.href;
      }
      return null;
    } catch {
      return null;
    }
  }

  function isAllowedEmbedUrl(rawUrl, allowedHosts) {
    const safe = sanitizeUrl(rawUrl, false);
    if (!safe) return false;
    try {
      const host = new URL(safe).hostname.toLowerCase();
      return (allowedHosts || FALLBACKS.embeds.allowedHosts).some((allowed) => host === allowed || host.endsWith('.' + allowed));
    } catch {
      return false;
    }
  }

  function normalizeBlock(rawBlock, index, contentConfig) {
    if (!rawBlock || typeof rawBlock !== 'object' || typeof rawBlock.type !== 'string') {
      return { valid: false, reason: 'Missing block type', raw: rawBlock };
    }
    if (rawBlock.enabled === false) {
      return { valid: true, skipped: true, type: rawBlock.type };
    }
    const presets = (contentConfig && contentConfig.presets) || {};
    const defaults = (contentConfig && contentConfig.defaults && contentConfig.defaults.blocks) || {};
    const presetData = rawBlock.preset && presets[rawBlock.preset] ? presets[rawBlock.preset] : {};
    const typeDefaults = defaults[rawBlock.type] || {};
    const mergedData = deepMerge(deepMerge(typeDefaults, presetData), rawBlock.data || {});

    return {
      valid: true,
      skipped: false,
      id: rawBlock.id || `blk-${index + 1}`,
      type: rawBlock.type.trim().toLowerCase(),
      version: rawBlock.version || '1.0',
      data: mergedData,
      style: rawBlock.style || {},
      accessibility: rawBlock.accessibility || {},
      fallback: rawBlock.fallback || { mode: 'hide' }
    };
  }

  function loadExternalLibrary(key) {
    const spec = EXTERNAL_LIBRARIES[key];
    if (!spec) return Promise.resolve(false);
    if (loadedLibraries.has(key)) return loadedLibraries.get(key);

    const promise = new Promise((resolve) => {
      if (spec.css && !document.querySelector(`link[href="${spec.css}"]`)) {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = spec.css;
        document.head.appendChild(link);
      }
      if (!spec.js) {
        resolve(true);
        return;
      }
      const script = document.createElement('script');
      script.src = spec.js;
      script.async = true;
      script.onload = () => resolve(true);
      script.onerror = () => {
        logDiagnostic('warn', `Optional library failed to load: ${key}`);
        resolve(false);
      };
      document.head.appendChild(script);
    });

    loadedLibraries.set(key, promise);
    return promise;
  }

  function formatDate(isoString, locale) {
    if (!isoString) return '';
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return '';
    try {
      return new Intl.DateTimeFormat(locale || 'en-IN', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      }).format(date);
    } catch {
      return isoString.slice(0, 10);
    }
  }

  function getArticleUrl(article) {
    if (!article || !article.id) return '/index.html';
    return `/article.html?id=${encodeURIComponent(article.id)}`;
  }

  global.VicharMintData = {
    boot,
    fetchJson,
    getContentConfig,
    resolveArticleIdentifier,
    getArticleById,
    getSearchIndex,
    filterArticles,
    searchArticles,
    getRelatedArticles,
    getAdjacentArticles,
    paginate,
    sanitizeUrl,
    isAllowedEmbedUrl,
    normalizeBlock,
    loadExternalLibrary,
    formatDate,
    getArticleUrl,
    logDiagnostic,
    getDiagnostics: () => diagnostics.slice()
  };
})(window);
