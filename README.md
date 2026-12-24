<div align="center">

<img src="./assets/icons/apple-touch-icon.png" alt="VicharMint Logo" width="88" height="88" />

# ✦ VicharMint ✦

### **JSON-Driven Premium Digital Publishing Platform**
*Fresh Ideas, Minted Clearly — Zero Database · Zero CMS · Zero Framework Bloat*

<p align="center">
  <a href="https://vicharmint.vercel.app" target="_blank">
    <img src="https://img.shields.io/badge/Live_Website-vicharmint.vercel.app-2563EB?style=for-the-badge&logo=vercel&logoColor=white" alt="Live Website" />
  </a>
  <img src="https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white" alt="HTML5" />
  <img src="https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white" alt="CSS3" />
  <img src="https://img.shields.io/badge/Vanilla_JS-F7DF1E?style=for-the-badge&logo=javascript&logoColor=0B192C" alt="Vanilla JS" />
  <img src="https://img.shields.io/badge/JSON_Driven-0B192C?style=for-the-badge&logo=json&logoColor=white" alt="JSON Driven" />
  <img src="https://img.shields.io/badge/PWA-Ready-10B981?style=for-the-badge&logo=pwa&logoColor=white" alt="PWA Ready" />
  <img src="https://img.shields.io/badge/OneSignal-Push_Alerts-E54B4D?style=for-the-badge&logo=onesignal&logoColor=white" alt="OneSignal Push" />
</p>

<br />

<a href="https://vicharmint.vercel.app" target="_blank">
  <img src="./assets/images/brand/og-default.png" alt="VicharMint Digital Magazine Banner" width="85%" />
</a>

</div>

---

## ✨ About VicharMint

**VicharMint** is a modern, international-grade digital magazine and editorial publishing platform built strictly with **HTML5, CSS3, Vanilla JavaScript, and modular JSON**, automated via **GitHub Actions** and deployed globally on **Vercel**.

> **Zero-Code Routine Publishing:** No database, no backend server, no CMS, and no admin login. Drop numbered JSON files inside `data/posts/` and the entire platform — index, search, top `NEW` banner, static Google SEO pages, sitemap, and OneSignal push alerts — updates automatically.

---

## 🚀 Core Highlights

- ⚡ **Auto-Discovery Publishing** — Drop `1.json`, `2.json`, `26.json` into `data/posts/`; GitHub Actions updates `articles-index.json`, `search-index.json`, `banners.json`, `sitemap.xml`, and generates static SEO pages in `p/<slug>.html`.
- 🔍 **Static SEO Per Article** — Every JSON post automatically builds a crawlable `p/<slug>.html` page with `Article` & `FAQPage` JSON-LD, Open Graph meta tags, and canonical URLs for Google Search indexing.
- 🔔 **Automatic Web Push Notifications** — Publishing a new post triggers OneSignal push alerts automatically via `scripts/send-push.mjs`.
- 🧱 **Fixed 10-File Core Engine** — Strictly **4 HTML**, **4 CSS**, and **2 JS** core files for instant load speed and clean maintenance.
- 🧩 **Universal Fault-Isolated Renderer** — Supports **18 content categories (A–R)** with per-block `try/catch` isolation so one broken block never crashes an article.
- 🎨 **Luxury Editorial Design** — **Deep Navy (`#0B192C`)**, **Warm Ivory (`#FAF9F6`)**, and **Electric Blue (`#2563EB`)** with Light & Dark themes and an app-like mobile experience.
- 📱 **PWA & Offline Ready** — Installable Web App Manifest, versioned Service Worker caching, and live update prompts.

---

## 🏗️ Fixed 10-File Core Architecture

| Layer | Core Files | Responsibility |
| :--- | :--- | :--- |
| **HTML (4)** | `index.html`, `article.html`, `category.html`, `search.html` | Semantic page shells hydrated dynamically from JSON |
| **CSS (4)** | `style.css`, `components.css`, `pages.css`, `responsive.css` | Design tokens, UI/block library, page layouts & responsive rules |
| **JavaScript (2)** | `data-loader.js`, `app.js` | Caching/validation/indexing engine & universal block renderer |
| **Static & CI Support** | `404.html`, `manifest.webmanifest`, `sw.js`, `OneSignalSDKWorker.js`, `robots.txt`, `sitemap.xml`, `vercel.json`, `p/*.html` | Clean URL rewrites, PWA lifecycle, push worker & static SEO pages |

---

## 📂 Repository Structure

<pre>
vicharmint/
  index.html                     # Homepage shell
  article.html                   # Universal article reader
  category.html                  # Category, tag & author archive
  search.html                    # Instant client-side search
  404.html                       # Editorial 404 fallback
  manifest.webmanifest           # PWA manifest
  sw.js                          # Service Worker (offline & cache)
  OneSignalSDKWorker.js          # OneSignal web push worker
  robots.txt                     # Search crawler rules
  sitemap.xml                    # Auto-generated XML sitemap
  vercel.json                    # Rewrites & cache headers
  p/                             # Auto-generated static SEO pages (&lt;slug&gt;.html)
  css/
    style.css                    # Design tokens & global styles
    components.css               # Reusable UI & content blocks
    pages.css                    # Page-level editorial layouts
    responsive.css               # Mobile, tablet, laptop & desktop rules
  js/
    data-loader.js               # JSON loader, cache, validator & search
    app.js                       # Universal block renderer & UI runtime
  assets/
    icons/                       # Favicon & PWA app icons
    images/                      # Brand, placeholders, authors & articles
  data/
    config/                      # core, settings, features, notifications
    index/                       # Auto-generated articles-index & search-index
    posts/                       # Independent articles: 1.json, 2.json ... 26.json
    taxonomy/                    # categories, subcategories, tags, authors
    layout/                      # pages, homepage, navigation, footer, sidebar
    monetization/                # ads, auto-updated latest banners.json
    seo/                         # metadata, structured-data, redirects
  .github/
    workflows/
      build-manifest.yml         # Auto-index, SEO pages, banner & sitemap CI
      auto-push-notification.yml # Auto OneSignal push on new post
  scripts/
    generate-index.mjs           # Manifest, static SEO & banner generator
    send-push.mjs                # OneSignal push notification sender
</pre>

---

## 🔄 Automated Publishing Workflow

1. **Author** — Create or edit `data/posts/{id}.json` with `"status": "published"` directly on GitHub (mobile or desktop).
2. **Build & SEO Index** — GitHub Actions runs `scripts/generate-index.mjs` to update `articles-index.json`, `search-index.json`, `banners.json` (top `NEW` ribbon), `p/<slug>.html`, `sitemap.xml`, and `sw.js` cache version.
3. **Deploy** — Vercel auto-deploys the updated static files to its global Edge CDN in seconds.
4. **Auto Push Alert** — `auto-push-notification.yml` runs `scripts/send-push.mjs` and notifies subscribed readers about the new story.

---

## 🧩 Content Block Catalogue (A–R)

| Code | Category | Supported Elements |
| :---: | :--- | :--- |
| **A** | **Text** | Paragraphs, H1–H6, lead, drop cap, footnotes, safe inline formatting tokens |
| **B** | **Lists** | Ordered, unordered, nested, checklists, definitions, numbered steps, timelines, pros/cons, TOC |
| **C** | **Tables** | Basic, responsive, comparison, pricing, specs, timetables |
| **D** | **Images** | Captions, credits, galleries, grids, lightbox |
| **E** | **Video & Audio** | Privacy-enhanced YouTube (`youtube-nocookie.com`), HTML5 video, audio players |
| **F** | **Developer** | Code blocks, syntax highlighting, copy button, terminal, JSON/diff |
| **G** | **Educational** | Math/LaTeX, formulas, solved numericals, interactive MCQs, flashcards, quizzes |
| **H** | **Callouts** | Info, warning, danger, success, tip, key takeaways, myth vs fact |
| **I** | **Quotes & Refs** | Blockquotes, pull quotes, citations, source attribution |
| **J** | **Interactive** | FAQ accordions, tabs, quizzes, progress bars |
| **K** | **Charts & Data** | KPI statistics cards, bar/line/pie charts (with accessible table fallback) |
| **L** | **Layout** | Multi-column grids, feature cards, split sections |
| **M** | **Product & Biz** | Reviews, comparisons, specs, pros/cons, rating summaries |
| **N** | **News & Mag** | Breaking news, live timelines, explainers, photo stories |
| **O** | **Social** | Privacy-first share bars, author profiles |
| **P** | **Embeds** | Allowlisted external embeds & download cards |
| **Q** | **Advanced** | Reading progress bar, reading time, author bio, related stories |
| **R** | **SEO & JSON-LD** | `Article`, `FAQPage`, Open Graph, Twitter Cards, Canonical URLs |

---

## 🌐 Deployment Checklist

- [x] Push repository to **GitHub**
- [x] Enable **Settings → Actions → General → Workflow permissions → Read and write permissions**
- [x] Add `ONESIGNAL_APP_ID` and `ONESIGNAL_REST_API_KEY` in **GitHub Actions Secrets**
- [x] Deploy on **Vercel** (`https://vicharmint.vercel.app`)
- [x] Verify domain in **Google Search Console** and submit `/sitemap.xml`

---

<div align="center">

**Crafted with precision for [VicharMint](https://vicharmint.vercel.app)**  
*Deep Navy · Warm Ivory · Electric Blue*

</div>
