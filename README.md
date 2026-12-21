<div align="center">

# ✦ VicharMint ✦

### **JSON-Driven Premium Digital Publishing Platform**
*Fresh Ideas, Minted Clearly — Zero Database · Zero CMS · Zero Framework Bloat*

[[https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white]](#)
[[https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white]](#)
[[https://img.shields.io/badge/Vanilla_JS-F7DF1E?style=for-the-badge&logo=javascript&logoColor=0B192C]](#)
[[https://img.shields.io/badge/JSON-Driven-2563EB?style=for-the-badge&logo=json&logoColor=white]](#)
[[https://img.shields.io/badge/Hosted_on-Vercel-0B192C?style=for-the-badge&logo=vercel&logoColor=white]](#)
[[https://img.shields.io/badge/PWA-Ready-10B981?style=for-the-badge&logo=pwa&logoColor=white]](#)

</div>

---

## ✨ About VicharMint

**VicharMint** is a modern, international-grade digital magazine and editorial publishing platform built strictly with **HTML5, CSS3, Vanilla JavaScript, and modular JSON**, automated via **GitHub Actions** and deployed globally on **Vercel**.

> **Zero-Code Routine Publishing:** No database, no backend server, no CMS, and no admin login. Add, edit, or delete numbered JSON files inside `data/posts/` and the entire platform updates automatically.

---

## 🚀 Core Highlights

- ⚡ **Auto-Discovery Publishing** — Drop `1.json`, `2.json`, `3.json` into `data/posts/`; GitHub Actions validates schemas, updates indexes + `sitemap.xml`, and triggers Vercel deployment.
- 🧱 **Fixed 10-File Core Engine** — Strictly **4 HTML**, **4 CSS**, and **2 JS** core files for instant load speed and clean maintenance.
- 🧩 **Universal Fault-Isolated Renderer** — Supports **18 content categories (A–R)** with per-block `try/catch` isolation so one broken block never crashes an article.
- 🛡️ **XSS-Safe Architecture** — Strict DOM API rendering (`textContent`), structured inline rich-text tokens, and allowlisted URLs & embed domains.
- 🎨 **Luxury Editorial Design** — **Deep Navy (`#0B192C`)**, **Warm Ivory (`#FAF9F6`)**, and **Electric Blue (`#2563EB`)** with Light & Dark themes and an app-like mobile experience.
- 📱 **PWA & Offline Ready** — Installable Web App Manifest, versioned Service Worker caching, optional offline article saving, and live update prompts.

---

## 🏗️ Fixed 10-File Core Architecture

| Layer | Core Files | Responsibility |
| :--- | :--- | :--- |
| **HTML (4)** | `index.html`, `article.html`, `category.html`, `search.html` | Semantic page shells hydrated dynamically from JSON |
| **CSS (4)** | `style.css`, `components.css`, `pages.css`, `responsive.css` | Design tokens, UI/block library, page layouts & responsive rules |
| **JavaScript (2)** | `data-loader.js`, `app.js` | Caching/validation/indexing engine & universal block renderer |
| **Static Support** | `404.html`, `manifest.webmanifest`, `sw.js`, `robots.txt`, `sitemap.xml`, `vercel.json` | Clean URL rewrites, security headers, PWA lifecycle & crawl config |

---

## 📂 Repository Structure

<pre>
vicharmint/
  index.html                  # Homepage shell
  article.html                # Universal article reader
  category.html               # Category, tag & author archive
  search.html                 # Instant client-side search
  404.html                    # Editorial 404 fallback
  manifest.webmanifest        # PWA manifest
  sw.js                       # Service Worker (offline & cache)
  robots.txt                  # Search crawler rules
  sitemap.xml                 # Auto-generated XML sitemap
  vercel.json                 # Rewrites, cache & security headers
  css/
    style.css                 # Design tokens & global styles
    components.css            # Reusable UI & content blocks
    pages.css                 # Page-level editorial layouts
    responsive.css            # Mobile, tablet, laptop & desktop rules
  js/
    data-loader.js            # JSON loader, cache, validator & search
    app.js                    # Universal block renderer & UI runtime
  assets/
    icons/                    # Favicon & PWA app icons
    images/                   # Brand, placeholders, authors & articles
  data/
    config/                   # core, settings, features, languages, localization
    index/                    # Auto-generated articles-index & search-index
    posts/                    # Independent articles: 1.json, 2.json, 3.json ...
    taxonomy/                 # categories, subcategories, tags, authors
    layout/                   # pages, homepage, navigation, footer, sidebar
    content/                  # schemas, defaults, validation, fallbacks, registry
    design/                   # tokens, colors, typography, spacing, themes, motion
    seo/                      # seo, metadata, structured-data, redirects, social
    assets/                   # media, galleries, embeds
    monetization/             # ads, banners
    engagement/               # testimonials, faqs, widgets
    system/                   # responsive-rules, accessibility-rules
    runtime/                  # errors, notifications, compatibility, diagnostics
  .github/
    workflows/
      build-manifest.yml      # Auto-index & validation workflow
  scripts/
    generate-index.mjs        # CI-only manifest & sitemap generator
</pre>

---

## 🔄 Automated Publishing Workflow

1. **Author** — Create or edit `data/posts/{id}.json` with `"status": "published"` on GitHub (mobile or desktop).
2. **Validate & Index** — GitHub Actions runs `scripts/generate-index.mjs`, validates schemas, skips `draft`, `archived`, or broken files safely, updates `articles-index.json`, `search-index.json`, and `sitemap.xml`, and bumps `buildVersion`.
3. **Deploy** — Vercel auto-deploys the updated static files to its global Edge CDN in seconds.
4. **Auto-Refresh** — Returning readers get a non-intrusive update toast to refresh cached content.

---

## 🧩 Content Block Catalogue (A–R)

| Code | Category | Supported Elements |
| :---: | :--- | :--- |
| **A** | **Text** | Paragraphs, H1–H6, lead, drop cap, footnotes, safe inline formatting tokens |
| **B** | **Lists** | Ordered, unordered, nested, checklists, tasks, definitions, steps, timelines, pros/cons, TOC |
| **C** | **Tables** | Basic, responsive, comparison, pricing, specs, timetables, multi-header, merged cells |
| **D** | **Images** | Captions, credits, galleries, masonry, grids, carousels, before/after, lightbox, annotated |
| **E** | **Video & Audio** | YouTube, Vimeo, HTML5 video, audio/podcast players, chapters, transcripts, subtitles |
| **F** | **Developer** | Code blocks, syntax highlighting, copy button, line numbers, terminal, JSON/diff/API, tabs |
| **G** | **Educational** | Math/LaTeX, chemistry/physics/electrical formulas, numericals, MCQs, flashcards, quizzes, diagrams |
| **H** | **Callouts** | Info, warning, danger, success, tip, pro tip, did you know, key takeaways, myth vs fact, fact check |
| **I** | **Quotes & Refs** | Blockquotes, pull quotes, expert quotes, citations, endnotes, bibliography, source attribution |
| **J** | **Interactive** | Accordions, FAQs, tabs, quizzes, polls, surveys, progress bars, calculators, converters, hotspots |
| **K** | **Charts & Data** | Bar, line, pie, doughnut, area, radar, scatter, KPI stat cards (with accessible table fallback) |
| **L** | **Layout** | 2/3-column, grid, flex, split sections, card grids, feature cards, full-width, side notes |
| **M** | **Product & Biz** | Reviews, comparisons, specs, pros/cons, price tables, affiliate cards, rating summaries |
| **N** | **News & Mag** | Breaking news, updates, live timelines, reporter profiles, interviews, events, photo stories |
| **O** | **Social** | Privacy-first social embeds, share bars, author social profiles, testimonials |
| **P** | **Embeds** | Allowlisted Google Maps, Google Forms, PDF/doc viewers, external cards, download buttons |
| **Q** | **Advanced** | Reading progress, reading time, author bio, related/prev-next, series, notices, transcripts |
| **R** | **SEO & JSON-LD** | `Article`, `BlogPosting`, `NewsArticle`, `FAQPage`, `HowTo`, `BreadcrumbList`, `VideoObject`, `Product`, `Review`, `Person`, `Organization`, `Event`, `Course` |

---

## 📦 Optional Lazy-Loaded Libraries

Core rendering uses **100% Vanilla JS**. Only four specialized block types lazy-load pinned, SRI-verified libraries on demand (never loaded unless used):

- **KaTeX** — Math, LaTeX & chemical formulas
- **Prism.js** — Developer syntax highlighting
- **Chart.js** — Multi-series interactive charts
- **Mermaid.js** — Flowcharts & mind maps

> Every library-backed block degrades gracefully offline into clean text, monospace code, or an accessible HTML table.

---

## 🌐 Quick Deployment Checklist

- [ ] Push repository to **GitHub**
- [ ] Enable **Settings → Actions → General → Workflow permissions → Read and write permissions**
- [ ] Import repository into **Vercel** (Framework Preset: `Other`, Output Directory: `.`)
- [ ] Connect custom domain (e.g., `vicharmint.com`) and update `siteUrl` in `data/config/core.json`
- [ ] Verify domain in **Google Search Console** and submit `/sitemap.xml`

---

<div align="center">

**Crafted with precision for VicharMint**
*Deep Navy · Warm Ivory · Electric Blue*

</div>
