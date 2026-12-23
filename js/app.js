(function (global, doc) {
  'use strict';

  const Data = global.VicharMintData;
  const BLOCK_RENDERERS = new Map();
  let appState = null;

  function el(tag, attrs, children) {
    const node = doc.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach((k) => {
        const v = attrs[k];
        if (v === null || v === undefined || v === false) return;
        if (k === 'className') node.className = v;
        else if (k === 'text') node.textContent = String(v);
        else if (k === 'dataset' && typeof v === 'object') {
          Object.keys(v).forEach((dk) => { node.dataset[dk] = String(v[dk]); });
        } else if (k.startsWith('on') && typeof v === 'function') {
          node.addEventListener(k.slice(2).toLowerCase(), v);
        } else if (v === true) {
          node.setAttribute(k, '');
        } else {
          node.setAttribute(k, String(v));
        }
      });
    }
    if (children !== undefined && children !== null) {
      const list = Array.isArray(children) ? children : [children];
      list.forEach((child) => {
        if (child === null || child === undefined || child === false) return;
        if (typeof child === 'string' || typeof child === 'number') {
          node.appendChild(doc.createTextNode(String(child)));
        } else if (child instanceof Node) {
          node.appendChild(child);
        }
      });
    }
    return node;
  }

  function clear(node) {
    if (!node) return;
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function renderRichText(input) {
    const frag = doc.createDocumentFragment();
    if (input === null || input === undefined) return frag;
    if (typeof input === 'string' || typeof input === 'number') {
      frag.appendChild(doc.createTextNode(String(input)));
      return frag;
    }
    if (!Array.isArray(input)) {
      frag.appendChild(doc.createTextNode(String(input.text || '')));
      return frag;
    }
    input.forEach((seg) => {
      if (typeof seg === 'string') {
        frag.appendChild(doc.createTextNode(seg));
        return;
      }
      if (!seg || typeof seg !== 'object') return;
      if (seg.footnoteId) {
        const sup = el('sup', null, [
          el('a', { href: `#fn-${seg.footnoteId}`, className: 'vm-fn-ref', text: `[${seg.label || seg.footnoteId}]` })
        ]);
        frag.appendChild(sup);
        return;
      }
      let node = doc.createTextNode(String(seg.text || ''));
      const marks = Array.isArray(seg.marks) ? seg.marks : [];
      marks.forEach((m) => {
        const map = {
          bold: 'strong',
          italic: 'em',
          underline: 'u',
          strikethrough: 's',
          highlight: 'mark',
          inline_code: 'code',
          superscript: 'sup',
          subscript: 'sub'
        };
        if (map[m]) node = el(map[m], null, node);
      });
      if (seg.abbr) {
        node = el('abbr', { title: seg.abbr }, node);
      }
      if (seg.href) {
        const safeHref = Data.sanitizeUrl(seg.href);
        if (safeHref) {
          const isExt = seg.external || /^https?:\/\//i.test(safeHref);
          node = el('a', {
            href: safeHref,
            target: isExt ? '_blank' : null,
            rel: isExt ? 'noopener noreferrer' : null
          }, node);
        }
      }
      frag.appendChild(node);
    });
    return frag;
  }

  function showToast(message, actionLabel, onAction) {
    const region = doc.getElementById('toast-region');
    if (!region) return;
    const item = el('div', { className: 'toast-item' }, [el('span', { text: message })]);
    if (actionLabel && typeof onAction === 'function') {
      item.appendChild(el('button', {
        type: 'button',
        className: 'btn btn-primary btn-sm',
        text: actionLabel,
        onClick: () => { onAction(); item.remove(); }
      }));
    }
    region.appendChild(item);
    setTimeout(() => { if (item.parentNode) item.remove(); }, actionLabel ? 9000 : 3200);
  }

  function initTheme(defaultTheme) {
    const saved = localStorage.getItem('vm-theme');
    const prefersDark = global.matchMedia && global.matchMedia('(prefers-color-scheme: dark)').matches;
    const initial = saved || (prefersDark ? 'dark' : (defaultTheme || 'light'));
    doc.documentElement.setAttribute('data-theme', initial);

    function toggleTheme() {
      const current = doc.documentElement.getAttribute('data-theme') || 'light';
      const next = current === 'dark' ? 'light' : 'dark';
      doc.documentElement.setAttribute('data-theme', next);
      localStorage.setItem('vm-theme', next);
    }

    ['theme-toggle-btn', 'bottom-theme-btn'].forEach((id) => {
      const btn = doc.getElementById(id);
      if (btn) btn.addEventListener('click', toggleTheme);
    });
  }

  function initDrawer() {
    const toggle = doc.getElementById('menu-toggle-btn');
    const drawer = doc.getElementById('mobile-drawer');
    if (!toggle || !drawer) return;

    function setOpen(open) {
      drawer.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
      doc.body.style.overflow = open ? 'hidden' : '';
    }

    toggle.addEventListener('click', () => setOpen(drawer.hidden));
    drawer.querySelectorAll('[data-close-drawer]').forEach((n) => n.addEventListener('click', () => setOpen(false)));
    doc.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !drawer.hidden) setOpen(false);
    });
  }

  function initServiceWorker(enabled) {
    if (!enabled || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js').then((reg) => {
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        if (!nw) return;
        nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) {
            showToast('New VicharMint update ready', 'Refresh', () => {
              nw.postMessage({ type: 'SKIP_WAITING' });
              global.location.reload();
            });
          }
        });
      });
    }).catch(() => {});
  }

  async function initNotifications(state) {
    const SEEN_KEY = 'vm_notif_seen_at';
    const DISMISS_KEY = 'vm_push_prompt_dismissed';
    let oneSignalReady = false;

    let cfg = { enabled: true, oneSignalAppId: '', maxLatestPosts: 6, announcements: [] };
    try {
      const res = await fetch('/data/config/notifications.json', { cache: 'no-store' });
      if (res.ok) {
        const parsed = await res.json();
        if (parsed && typeof parsed === 'object') cfg = Object.assign(cfg, parsed);
      }
    } catch {}

    if (cfg.enabled === false) return;

    if (cfg.oneSignalAppId) {
      global.OneSignalDeferred = global.OneSignalDeferred || [];
      const sdk = doc.createElement('script');
      sdk.src = 'https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js';
      sdk.defer = true;
      doc.head.appendChild(sdk);
      global.OneSignalDeferred.push(async (OneSignal) => {
        try {
          await OneSignal.init({
            appId: cfg.oneSignalAppId,
            allowLocalhostAsSecureOrigin: true,
            notifyButton: { enable: false }
          });
          oneSignalReady = true;
        } catch {}
      });
    }

    async function showLocalAlert(title, body, url) {
      if (!('Notification' in global) || Notification.permission !== 'granted') return;
      try {
        if ('serviceWorker' in navigator) {
          const reg = await navigator.serviceWorker.ready;
          if (reg && typeof reg.showNotification === 'function') {
            await reg.showNotification(title, {
              body: body || '',
              icon: '/assets/images/brand/logo.png',
              data: { url: url || '/' }
            });
            return;
          }
        }
        new Notification(title, { body: body || '', icon: '/assets/images/brand/logo.png' });
      } catch {}
    }

    const badge = el('span', { className: 'vm-notif-badge', id: 'vmNotifBadge', hidden: true, text: '0' });
    const bellBtn = el('button', {
      type: 'button',
      className: 'vm-notif-btn',
      id: 'vmNotifBtn',
      'aria-label': 'Notifications'
    });
    bellBtn.innerHTML = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>';
    bellBtn.appendChild(badge);
    const bellWrap = el('div', { className: 'vm-notif-wrap' }, [bellBtn]);

    const themeBtn = doc.getElementById('theme-toggle-btn');
    if (themeBtn && themeBtn.parentNode) {
      themeBtn.parentNode.insertBefore(bellWrap, themeBtn);
    } else {
      const header = doc.querySelector('header');
      if (header) header.appendChild(bellWrap);
    }

    const readAllBtn = el('button', { type: 'button', className: 'vm-notif-readall', text: 'Mark all read' });
    const pushBtn = el('button', { type: 'button', className: 'vm-notif-pushbtn', text: 'Enable Push' });
    const listEl = el('div', { className: 'vm-notif-list' });
    const panel = el('div', { className: 'vm-notif-panel', id: 'vmNotifPanel', hidden: true }, [
      el('div', { className: 'vm-notif-head' }, [el('strong', { text: 'Notifications' }), readAllBtn]),
      el('div', { className: 'vm-notif-pushbar' }, [el('span', { text: 'नए पोस्ट का मोबाइल अलर्ट पाएं' }), pushBtn]),
      listEl
    ]);
    doc.body.appendChild(panel);

    const laterBtn = el('button', { type: 'button', className: 'vm-push-later', text: 'Later' });
    const allowBtn = el('button', { type: 'button', className: 'vm-push-allow', text: 'Allow' });
    const promptBar = el('div', { className: 'vm-push-prompt', id: 'vmPushPrompt', hidden: true }, [
      el('div', { className: 'vm-push-prompt-text' }, [
        el('strong', { text: 'VicharMint Alerts: ' }),
        'नए पोस्ट और बड़ी खबरें तुरंत फोन पर पाएं'
      ]),
      el('div', { className: 'vm-push-prompt-actions' }, [laterBtn, allowBtn])
    ]);
    doc.body.appendChild(promptBar);

    const postItems = (state.articles || [])
      .slice()
      .sort((a, b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0))
      .slice(0, cfg.maxLatestPosts || 6)
      .map((p) => ({
        id: `post-${p.id}`,
        badge: 'POST',
        title: p.title || 'New Story',
        body: p.subtitle || p.excerpt || '',
        url: Data.getArticleUrl(p),
        date: p.publishedAt || p.updatedAt || ''
      }));

    const items = (Array.isArray(cfg.announcements) ? cfg.announcements : []).concat(postItems);
    const seenAt = Number(localStorage.getItem(SEEN_KEY) || '0');

    function renderItems() {
      clear(listEl);
      let unread = 0;
      items.forEach((it) => {
        const ts = it.date ? new Date(it.date).getTime() : Date.now();
        const isUnread = ts > seenAt;
        if (isUnread) unread += 1;
        const dateStr = it.date ? Data.formatDate(it.date, state.settings.dateLocale) : '';
        const link = el('a', {
          href: Data.sanitizeUrl(it.url) || '/index.html',
          className: `vm-notif-item${isUnread ? ' is-unread' : ''}`
        }, [
          el('div', { className: 'vm-notif-meta' }, [
            el('span', { className: 'vm-notif-tag', text: it.badge || 'NEW' }),
            dateStr ? el('span', { text: dateStr }) : null
          ]),
          el('div', { className: 'vm-notif-title', text: it.title || '' }),
          it.body ? el('div', { className: 'vm-notif-body', text: it.body }) : null
        ]);
        listEl.appendChild(link);
      });
      if (unread > 0) {
        badge.textContent = unread > 9 ? '9+' : String(unread);
        badge.hidden = false;
      } else {
        badge.hidden = true;
      }
    }

    function updatePushState() {
      if (!('Notification' in global)) {
        pushBtn.textContent = 'Not Supported';
        pushBtn.disabled = true;
        promptBar.hidden = true;
        return;
      }
      if (Notification.permission === 'granted') {
        pushBtn.textContent = 'Alerts ON \u2713';
        pushBtn.disabled = true;
        promptBar.hidden = true;
      } else if (Notification.permission === 'denied') {
        pushBtn.textContent = 'Blocked';
        pushBtn.disabled = true;
        promptBar.hidden = true;
      }
    }

    async function requestPushPermission() {
      if (!('Notification' in global)) {
        showToast('Notifications are not supported in this browser.');
        return;
      }
      try {
        if (cfg.oneSignalAppId && oneSignalReady && global.OneSignalDeferred) {
          global.OneSignalDeferred.push(async (OneSignal) => {
            await OneSignal.Notifications.requestPermission();
            updatePushState();
            if (Notification.permission === 'granted') {
              showToast('VicharMint Push Alerts enabled!');
            }
          });
          promptBar.hidden = true;
          return;
        }
        const permission = await Notification.requestPermission();
        updatePushState();
        promptBar.hidden = true;
        if (permission === 'granted') {
          showToast('VicharMint Alerts enabled!');
          await showLocalAlert(
            'VicharMint Alerts चालू हो गए!',
            items[0] ? items[0].title : 'अब हर नया पोस्ट तुरंत मिलेगा।',
            items[0] ? items[0].url : '/index.html'
          );
        } else if (permission === 'denied') {
          showToast('Notifications blocked. Enable from browser Site Settings.');
        }
      } catch {
        showToast('Could not enable notifications on this device.');
      }
    }

    bellBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      panel.hidden = !panel.hidden;
    });

    readAllBtn.addEventListener('click', () => {
      localStorage.setItem(SEEN_KEY, String(Date.now()));
      badge.hidden = true;
      listEl.querySelectorAll('.vm-notif-item.is-unread').forEach((n) => n.classList.remove('is-unread'));
    });

    doc.addEventListener('click', (e) => {
      if (!panel.hidden && !panel.contains(e.target) && !bellBtn.contains(e.target)) {
        panel.hidden = true;
      }
    });

    pushBtn.addEventListener('click', requestPushPermission);
    allowBtn.addEventListener('click', requestPushPermission);
    laterBtn.addEventListener('click', () => {
      localStorage.setItem(DISMISS_KEY, '1');
      promptBar.hidden = true;
    });

    renderItems();
    updatePushState();

    if ('Notification' in global && Notification.permission === 'default' && !localStorage.getItem(DISMISS_KEY)) {
      setTimeout(() => {
        if (Notification.permission === 'default') promptBar.hidden = false;
      }, 2000);
    }
  }

  function openLightbox(src, caption) {
    const modal = doc.getElementById('media-lightbox');
    const img = doc.getElementById('lightbox-img');
    const cap = doc.getElementById('lightbox-caption');
    if (!modal || !img) return;
    const safeSrc = Data.sanitizeUrl(src);
    if (!safeSrc) return;
    img.src = safeSrc;
    img.alt = caption || '';
    if (cap) cap.textContent = caption || '';
    modal.hidden = false;
    doc.body.style.overflow = 'hidden';
  }

  function initLightbox() {
    const modal = doc.getElementById('media-lightbox');
    if (!modal) return;
    function close() {
      modal.hidden = true;
      doc.body.style.overflow = '';
    }
    modal.querySelectorAll('[data-close-lightbox]').forEach((n) => n.addEventListener('click', close));
    doc.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !modal.hidden) close(); });
  }

  function findCategory(state, categoryId) {
    return (state.categories || []).find((c) => c.id === categoryId || c.slug === categoryId) || null;
  }

  function findAuthor(state, authorId) {
    return (state.authors || []).find((a) => a.id === authorId) || null;
  }

  function renderGlobalChrome(state) {
    const navEl = doc.getElementById('primary-nav');
    const drawerBody = doc.getElementById('mobile-drawer-body');
    const strip = doc.getElementById('category-strip');
    const ribbon = doc.getElementById('breaking-ribbon');
    const footerGrid = doc.getElementById('footer-grid');
    const footerBottom = doc.getElementById('footer-bottom');

    const links = (state.navigation && state.navigation.primary) || [];
    if (navEl) {
      clear(navEl);
      links.forEach((item) => {
        const href = Data.sanitizeUrl(item.href) || '/index.html';
        const active = global.location.pathname === href || (href === '/index.html' && global.location.pathname === '/');
        navEl.appendChild(el('a', { href, className: `nav-link${active ? ' active' : ''}`, text: item.label }));
      });
    }

    if (drawerBody) {
      clear(drawerBody);
      links.forEach((item) => {
        drawerBody.appendChild(el('a', { href: Data.sanitizeUrl(item.href) || '/index.html', className: 'drawer-link', text: item.label }));
      });
      if (state.categories.length) {
        drawerBody.appendChild(el('hr'));
        state.categories.forEach((cat) => {
          drawerBody.appendChild(el('a', {
            href: `/category.html?cat=${encodeURIComponent(cat.slug || cat.id)}`,
            className: 'drawer-link',
            text: cat.name
          }));
        });
      }
    }

    if (strip) {
      clear(strip);
      strip.appendChild(el('a', { href: '/index.html', className: 'pill-link active', text: 'All Stories' }));
      state.categories.forEach((cat) => {
        strip.appendChild(el('a', {
          href: `/category.html?cat=${encodeURIComponent(cat.slug || cat.id)}`,
          className: 'pill-link',
          text: cat.name
        }));
      });
    }

    if (ribbon && Array.isArray(state.banners)) {
      const activeBanner = state.banners.find((b) => b.enabled !== false && (!b.expiresAt || new Date(b.expiresAt) > new Date()));
      if (activeBanner) {
        clear(ribbon);
        const inner = el('div', { className: 'container breaking-ribbon-inner' }, [
          el('span', { className: 'breaking-badge', text: activeBanner.badge || 'Update' }),
          el('span', { text: activeBanner.text || '' })
        ]);
        const safeUrl = Data.sanitizeUrl(activeBanner.href);
        if (safeUrl) {
          inner.appendChild(el('a', { href: safeUrl, text: activeBanner.linkLabel || 'Read more' }));
        }
        ribbon.appendChild(inner);
        ribbon.hidden = false;
      }
    }

    if (footerGrid && state.footer) {
      clear(footerGrid);
      footerGrid.appendChild(el('div', null, [
        el('div', { className: 'brand-wordmark', style: 'margin-bottom:0.75rem' }, [
          el('span', { style: 'color:#FFFFFF', text: 'Vichar' }),
          el('span', { style: 'color:#60A5FA', text: 'Mint' })
        ]),
        el('p', { style: 'font-size:0.875rem;color:#94A3B8;max-width:340px', text: state.footer.about || '' })
      ]));
      (state.footer.columns || []).forEach((col) => {
        const ul = el('ul', { className: 'footer-links-list' });
        (col.links || []).forEach((lnk) => {
          ul.appendChild(el('li', null, [
            el('a', { href: Data.sanitizeUrl(lnk.href) || '/index.html', text: lnk.label })
          ]));
        });
        footerGrid.appendChild(el('div', null, [
          el('h3', { className: 'footer-col-title', text: col.title }),
          ul
        ]));
      });
    }

    if (footerBottom && state.footer) {
      clear(footerBottom);
      footerBottom.appendChild(el('p', { text: `\u00A9 ${new Date().getFullYear()} ${state.footer.copyright || 'VicharMint'}` }));
      footerBottom.appendChild(el('p', { text: `Build v${state.core.buildVersion || '1.0.0'}` }));
    }
  }

  function createArticleCard(article, state) {
    const url = Data.getArticleUrl(article);
    const cat = findCategory(state, article.categoryId);
    const author = findAuthor(state, article.authorId);
    const coverSrc = Data.sanitizeUrl(article.featuredImage && article.featuredImage.src) || '/assets/images/placeholders/default-cover.svg';

    const media = el('a', { href: url, className: 'article-card-media' }, [
      el('img', {
        src: coverSrc,
        alt: (article.featuredImage && article.featuredImage.alt) || article.title,
        loading: 'lazy',
        decoding: 'async'
      }),
      cat ? el('span', { className: 'article-card-badge', text: cat.name }) : null
    ]);

    const body = el('div', { className: 'article-card-body' }, [
      el('h3', { className: 'article-card-title' }, [el('a', { href: url, text: article.title })]),
      el('p', { className: 'article-card-excerpt', text: article.excerpt || '' }),
      el('div', { className: 'article-card-meta' }, [
        el('span', { text: (author && author.name) || article.authorName || 'VicharMint Desk' }),
        el('span', { text: `${Data.formatDate(article.publishedAt, state.settings.dateLocale)} \u00B7 ${article.readingTimeMinutes || 4} min` })
      ])
    ]);

    return el('article', { className: 'article-card fade-in-up' }, [media, body]);
  }

  function renderPagination(container, pageInfo, onPage) {
    if (!container) return;
    clear(container);
    if (!pageInfo || pageInfo.totalPages <= 1) return;

    container.appendChild(el('button', {
      type: 'button',
      className: 'page-btn',
      text: 'Prev',
      disabled: pageInfo.currentPage <= 1,
      onClick: () => onPage(pageInfo.currentPage - 1)
    }));

    for (let p = 1; p <= pageInfo.totalPages; p += 1) {
      container.appendChild(el('button', {
        type: 'button',
        className: `page-btn${p === pageInfo.currentPage ? ' active' : ''}`,
        text: String(p),
        onClick: () => onPage(p)
      }));
    }

    container.appendChild(el('button', {
      type: 'button',
      className: 'page-btn',
      text: 'Next',
      disabled: pageInfo.currentPage >= pageInfo.totalPages,
      onClick: () => onPage(pageInfo.currentPage + 1)
    }));
  }

  function renderSidebar(container, state) {
    if (!container) return;
    clear(container);

    const trending = state.articles.slice(0, 5);
    if (trending.length) {
      const card = el('div', { className: 'sidebar-card' }, [
        el('h2', { className: 'sidebar-card-title', text: 'Trending on VicharMint' })
      ]);
      trending.forEach((post, i) => {
        card.appendChild(el('a', { href: Data.getArticleUrl(post), className: 'sidebar-post-item' }, [
          el('span', { className: 'sidebar-post-rank', text: String(i + 1).padStart(2, '0') }),
          el('span', { className: 'sidebar-post-title', text: post.title })
        ]));
      });
      container.appendChild(card);
    }

    if (state.categories.length) {
      const catCard = el('div', { className: 'sidebar-card' }, [
        el('h2', { className: 'sidebar-card-title', text: 'Explore Topics' }),
        el('div', { className: 'filter-pills-row', style: 'margin-top:0' }, state.categories.map((c) =>
          el('a', { href: `/category.html?cat=${encodeURIComponent(c.slug || c.id)}`, className: 'pill-link', text: c.name })
        ))
      ]);
      container.appendChild(catCard);
    }
  }

  function registerBlockType(types, rendererFn) {
    const list = Array.isArray(types) ? types : [types];
    list.forEach((t) => BLOCK_RENDERERS.set(String(t).toLowerCase(), rendererFn));
  }

  function renderBlockSafe(rawBlock, index, ctx, depth) {
    if (depth > 4) return null;
    const normalized = Data.normalizeBlock(rawBlock, index, ctx.contentConfig);
    if (!normalized.valid) {
      Data.logDiagnostic('warn', 'Invalid block skipped', { index, reason: normalized.reason });
      return null;
    }
    if (normalized.skipped) return null;

    const renderer = BLOCK_RENDERERS.get(normalized.type);
    if (!renderer) {
      Data.logDiagnostic('warn', `Unknown block type: ${normalized.type}`);
      if (normalized.fallback && normalized.fallback.mode === 'notice') {
        return el('div', { className: 'vm-block vm-callout callout-warning' }, [
          el('p', { text: normalized.fallback.message || `Unsupported content block (${normalized.type}).` })
        ]);
      }
      return null;
    }

    try {
      const rendered = renderer(normalized, ctx, depth);
      if (!rendered) return null;
      rendered.id = rendered.id || normalized.id;
      rendered.classList.add('vm-block');
      return rendered;
    } catch (err) {
      Data.logDiagnostic('error', `Block renderer crashed: ${normalized.type}`, { error: String(err) });
      return el('div', { className: 'vm-block vm-callout callout-warning' }, [
        el('p', { text: (normalized.fallback && normalized.fallback.message) || 'This content section could not be displayed.' })
      ]);
    }
  }

  function registerBuiltInBlocks() {
    registerBlockType(['paragraph', 'lead_paragraph', 'drop_cap_paragraph'], (blk) => {
      const cls = blk.type === 'lead_paragraph' ? 'vm-lead' : blk.type === 'drop_cap_paragraph' ? 'vm-dropcap' : '';
      return el('p', { className: cls }, renderRichText(blk.data.content || blk.data.text));
    });

    registerBlockType('heading', (blk, ctx) => {
      const level = Math.min(6, Math.max(1, Number(blk.data.level) || 2));
      const text = typeof blk.data.content === 'string' ? blk.data.content : (blk.data.text || '');
      const slugId = blk.data.anchorId || `sec-${blk.id}`;
      if (level === 2 || level === 3) {
        ctx.headings.push({ id: slugId, text, level });
      }
      return el(`h${level}`, { id: slugId }, renderRichText(blk.data.content || text));
    });

    registerBlockType(['unordered_list', 'ordered_list', 'nested_list', 'icon_list'], (blk) => {
      const tag = blk.type === 'ordered_list' ? 'ol' : 'ul';
      function buildItems(items) {
        return el(tag, { className: 'vm-list' }, (items || []).map((item) => {
          if (typeof item === 'string') return el('li', null, renderRichText(item));
          return el('li', null, [
            item.icon ? el('span', { text: `${item.icon} ` }) : null,
            renderRichText(item.text || item.content || ''),
            Array.isArray(item.children) && item.children.length ? buildItems(item.children) : null
          ]);
        }));
      }
      return buildItems(blk.data.items);
    });

    registerBlockType(['checklist', 'task_list'], (blk) => {
      return el('ul', { className: 'vm-list vm-checklist' }, (blk.data.items || []).map((item, idx) => {
        const checked = Boolean(item && item.checked);
        const label = typeof item === 'string' ? item : (item.text || '');
        const cb = el('input', { type: 'checkbox', checked, id: `${blk.id}-chk-${idx}` });
        return el('li', null, [cb, el('label', { for: `${blk.id}-chk-${idx}` }, renderRichText(label))]);
      }));
    });

    registerBlockType('definition_list', (blk) => {
      const dl = el('dl', { className: 'vm-callout' });
      (blk.data.items || []).forEach((item) => {
        dl.appendChild(el('dt', { style: 'font-weight:700;color:var(--vm-ink)' }, renderRichText(item.term)));
        dl.appendChild(el('dd', { style: 'margin:0 0 0.75rem 0;color:var(--vm-muted)' }, renderRichText(item.definition)));
      });
      return dl;
    });

    registerBlockType('numbered_steps', (blk) => {
      return el('ol', { className: 'vm-steps' }, (blk.data.items || blk.data.steps || []).map((step) =>
        el('li', null, [
          step.title ? el('strong', { style: 'display:block;margin-bottom:0.25rem', text: step.title }) : null,
          el('div', null, renderRichText(step.detail || step.description || step.text || step))
        ])
      ));
    });

    registerBlockType(['timeline_list', 'interactive_timeline', 'live_update_timeline'], (blk) => {
      const items = blk.data.items || blk.data.updates || [];
      return el('div', { className: 'vm-timeline' }, items.map((it) =>
        el('div', { className: 'vm-timeline-item' }, [
          it.date || it.timestamp ? el('div', { className: 'vm-timeline-date', text: it.date || it.timestamp }) : null,
          it.title ? el('h4', { text: it.title }) : null,
          el('p', { style: 'margin:0' }, renderRichText(it.text || it.description || it.body || ''))
        ])
      ));
    });

    registerBlockType(['pros_cons_list', 'product_pros_cons'], (blk) => {
      return el('div', { className: 'vm-pros-cons' }, [
        el('div', { className: 'vm-pros-box' }, [
          el('h4', { text: blk.data.prosTitle || 'Pros' }),
          el('ul', { className: 'vm-list', style: 'margin:0' }, (blk.data.pros || []).map((p) => el('li', null, renderRichText(p))))
        ]),
        el('div', { className: 'vm-cons-box' }, [
          el('h4', { text: blk.data.consTitle || 'Cons' }),
          el('ul', { className: 'vm-list', style: 'margin:0' }, (blk.data.cons || []).map((c) => el('li', null, renderRichText(c))))
        ])
      ]);
    });

    registerBlockType(['basic_table', 'responsive_table', 'comparison_table', 'pricing_table', 'specification_table', 'timetable', 'multi_header_table', 'merged_cell_table'], (blk) => {
      const table = el('table', { className: 'vm-table' });
      if (blk.data.caption) table.appendChild(el('caption', { text: blk.data.caption }));
      if (Array.isArray(blk.data.headers) && blk.data.headers.length) {
        const thead = el('thead');
        const headerRows = Array.isArray(blk.data.headers[0]) ? blk.data.headers : [blk.data.headers];
        headerRows.forEach((hRow) => {
          const tr = el('tr');
          hRow.forEach((cell) => {
            const c = typeof cell === 'object' && cell ? cell : { text: cell };
            tr.appendChild(el('th', { scope: 'col', colspan: c.colspan, rowspan: c.rowspan }, renderRichText(c.text)));
          });
          thead.appendChild(tr);
        });
        table.appendChild(thead);
      }
      const tbody = el('tbody');
      (blk.data.rows || []).forEach((row) => {
        const tr = el('tr');
        (row || []).forEach((cell) => {
          const c = typeof cell === 'object' && cell ? cell : { text: cell };
          tr.appendChild(el(c.isHeader ? 'th' : 'td', { scope: c.isHeader ? 'row' : null, colspan: c.colspan, rowspan: c.rowspan }, renderRichText(c.text)));
        });
        tbody.appendChild(tr);
      });
      table.appendChild(tbody);
      return el('div', { className: 'vm-table-wrap', tabindex: '0', 'aria-label': blk.data.caption || 'Data table' }, [table]);
    });

    registerBlockType(['single_image', 'infographic', 'svg_illustration', 'annotated_image', 'circuit_diagram'], (blk) => {
      const safeSrc = Data.sanitizeUrl(blk.data.src || blk.data.url);
      if (!safeSrc) return null;
      const img = el('img', {
        src: safeSrc,
        alt: blk.data.alt || '',
        loading: 'lazy',
        decoding: 'async',
        onClick: () => openLightbox(safeSrc, blk.data.caption || blk.data.alt || '')
      });
      return el('figure', { className: 'vm-figure' }, [
        img,
        blk.data.caption || blk.data.credit ? el('figcaption', { className: 'vm-figcaption' }, [
          el('span', { text: blk.data.caption || '' }),
          blk.data.credit ? el('span', { text: `Credit: ${blk.data.credit}` }) : null
        ]) : null
      ]);
    });

    registerBlockType(['image_gallery', 'masonry_gallery', 'image_grid', 'image_carousel', 'lightbox_gallery', 'photo_story'], (blk) => {
      const images = blk.data.images || blk.data.slides || [];
      return el('div', { className: 'vm-gallery-grid' }, images.map((im) => {
        const src = Data.sanitizeUrl(im.src || im.url);
        if (!src) return null;
        return el('figure', { className: 'vm-figure', style: 'margin:0' }, [
          el('img', { src, alt: im.alt || '', loading: 'lazy', onClick: () => openLightbox(src, im.caption || im.alt || '') }),
          im.caption ? el('figcaption', { className: 'vm-figcaption', text: im.caption }) : null
        ]);
      }));
    });

    registerBlockType(['before_after', 'image_comparison', 'comparison_slider'], (blk) => {
      const beforeSrc = Data.sanitizeUrl(blk.data.beforeSrc);
      const afterSrc = Data.sanitizeUrl(blk.data.afterSrc);
      if (!beforeSrc || !afterSrc) return null;
      const overlay = el('div', { className: 'vm-ba-after' }, [el('img', { src: afterSrc, alt: blk.data.afterAlt || 'After' })]);
      const slider = el('input', {
        type: 'range',
        min: '0',
        max: '100',
        value: '50',
        className: 'vm-ba-range',
        'aria-label': 'Comparison slider',
        onInput: (e) => { overlay.style.width = `${e.target.value}%`; }
      });
      return el('div', { className: 'vm-before-after' }, [
        el('img', { src: beforeSrc, alt: blk.data.beforeAlt || 'Before' }),
        overlay,
        slider
      ]);
    });

    registerBlockType(['youtube_embed', 'vimeo_embed', 'google_maps_embed', 'google_forms_embed', 'presentation_embed', 'social_embed'], (blk, ctx) => {
      const url = blk.data.embedUrl || blk.data.url || '';
      if (!Data.isAllowedEmbedUrl(url, ctx.contentConfig.allowedEmbedHosts)) {
        const safeFallback = Data.sanitizeUrl(url);
        return safeFallback ? el('div', { className: 'vm-callout' }, [
          el('a', { href: safeFallback, target: '_blank', rel: 'noopener noreferrer', text: blk.data.title || 'Open external resource' })
        ]) : null;
      }
      return el('div', { className: 'vm-embed-frame' }, [
        el('iframe', {
          src: url,
          title: blk.data.title || 'Embedded media',
          loading: 'lazy',
          referrerpolicy: 'strict-origin-when-cross-origin',
          sandbox: 'allow-scripts allow-same-origin allow-presentation allow-forms'
        })
      ]);
    });

    registerBlockType('html5_video', (blk) => {
      const src = Data.sanitizeUrl(blk.data.src);
      if (!src) return null;
      return el('div', { className: 'vm-embed-frame' }, [
        el('video', { src, controls: true, preload: 'metadata', poster: Data.sanitizeUrl(blk.data.poster) || null })
      ]);
    });

    registerBlockType(['audio_player', 'podcast_embed'], (blk) => {
      const src = Data.sanitizeUrl(blk.data.src);
      if (!src) return null;
      return el('div', { className: 'vm-callout' }, [
        blk.data.title ? el('div', { className: 'vm-callout-title', text: blk.data.title }) : null,
        el('audio', { src, controls: true, style: 'width:100%' })
      ]);
    });

    registerBlockType(['code_block', 'terminal_output', 'json_viewer', 'html_viewer', 'css_viewer', 'javascript_viewer', 'diff_viewer', 'api_example'], (blk) => {
      const codeStr = typeof blk.data.code === 'string' ? blk.data.code : JSON.stringify(blk.data.code || blk.data.payload || '', null, 2);
      const lang = blk.data.language || (blk.type === 'json_viewer' ? 'json' : 'text');
      const codeEl = el('code', { className: `language-${lang}`, text: codeStr });
      const copyBtn = el('button', {
        type: 'button',
        className: 'vm-code-copy',
        text: 'Copy',
        onClick: () => {
          if (navigator.clipboard) {
            navigator.clipboard.writeText(codeStr).then(() => {
              copyBtn.textContent = 'Copied!';
              setTimeout(() => { copyBtn.textContent = 'Copy'; }, 1800);
            }).catch(() => {});
          }
        }
      });
      const card = el('div', { className: 'vm-code-card' }, [
        el('div', { className: 'vm-code-header' }, [
          el('span', { text: blk.data.filename || lang.toUpperCase() }),
          copyBtn
        ]),
        el('pre', { className: 'vm-code-pre' }, [codeEl])
      ]);
      Data.loadExternalLibrary('prism').then((ok) => {
        if (ok && global.Prism && typeof global.Prism.highlightElement === 'function') {
          global.Prism.highlightElement(codeEl);
        }
      });
      return card;
    });

    registerBlockType(['math_formula', 'latex_block', 'chemical_formula', 'physics_formula', 'electrical_formula'], (blk) => {
      const expr = blk.data.expression || blk.data.latex || '';
      const formulaNode = el('div', { className: 'vm-formula-display', text: expr });
      const card = el('div', { className: 'vm-formula-card' }, [
        blk.data.title ? el('div', { className: 'vm-callout-title', text: blk.data.title }) : null,
        formulaNode,
        blk.data.description ? el('p', { style: 'margin:0;font-size:0.875rem;color:var(--vm-muted)' }, renderRichText(blk.data.description)) : null
      ]);
      Data.loadExternalLibrary('katex').then((ok) => {
        if (ok && global.katex && expr) {
          try {
            global.katex.render(expr, formulaNode, { displayMode: true, throwOnError: false });
          } catch {}
        }
      });
      return card;
    });

    registerBlockType(['mcq', 'true_false', 'quiz', 'interactive_quiz'], (blk) => {
      const options = blk.data.options || (blk.type === 'true_false' ? ['True', 'False'] : []);
      const answerIdx = Number(blk.data.answerIndex !== undefined ? blk.data.answerIndex : blk.data.correctIndex);
      const feedback = el('p', { style: 'margin:0.75rem 0 0;font-size:0.875rem;font-weight:600', hidden: true });
      const btnGroup = el('div', { className: 'vm-mcq-options' });
      options.forEach((opt, i) => {
        const btn = el('button', {
          type: 'button',
          className: 'vm-mcq-option',
          text: typeof opt === 'string' ? opt : opt.text,
          onClick: () => {
            btnGroup.querySelectorAll('button').forEach((b) => { b.disabled = true; });
            const isCorrect = i === answerIdx;
            btn.classList.add(isCorrect ? 'correct' : 'wrong');
            if (!isCorrect && btnGroup.children[answerIdx]) {
              btnGroup.children[answerIdx].classList.add('correct');
            }
            feedback.textContent = (isCorrect ? 'Correct! ' : 'Not quite. ') + (blk.data.explanation || '');
            feedback.hidden = false;
          }
        });
        btnGroup.appendChild(btn);
      });
      return el('div', { className: 'vm-quiz-card' }, [
        el('div', { className: 'vm-callout-title', text: blk.data.question || 'Quick Check' }),
        btnGroup,
        feedback
      ]);
    });

    registerBlockType(['solved_numerical', 'answer_reveal', 'learning_objectives', 'definition_box', 'exam_notes', 'video_transcript', 'accessibility_transcript'], (blk) => {
      if (blk.type === 'answer_reveal' || blk.type === 'video_transcript') {
        return el('details', { className: 'vm-accordion-item' }, [
          el('summary', { text: blk.data.title || (blk.type === 'answer_reveal' ? 'Reveal Answer' : 'View Transcript') }),
          el('div', { className: 'vm-accordion-body' }, renderRichText(blk.data.answer || blk.data.text || blk.data.body))
        ]);
      }
      return el('div', { className: 'vm-formula-card' }, [
        blk.data.title ? el('div', { className: 'vm-callout-title', text: blk.data.title }) : null,
        blk.data.given ? el('p', null, [el('strong', { text: 'Given: ' }), renderRichText(blk.data.given)]) : null,
        blk.data.formula ? el('p', null, [el('strong', { text: 'Formula: ' }), el('code', { text: blk.data.formula })]) : null,
        Array.isArray(blk.data.steps) ? el('ol', { className: 'vm-list' }, blk.data.steps.map((s) => el('li', null, renderRichText(s)))) : null,
        blk.data.body ? el('p', { style: 'margin:0' }, renderRichText(blk.data.body)) : null,
        blk.data.answer ? el('p', { style: 'margin:0.5rem 0 0;font-weight:700;color:var(--vm-accent)' }, [el('span', { text: 'Answer: ' }), renderRichText(blk.data.answer)]) : null
      ]);
    });

    registerBlockType(['callout_info', 'callout_warning', 'callout_danger', 'callout_success', 'callout_tip', 'callout_pro_tip', 'callout_did_you_know', 'key_takeaways', 'important_note', 'example_box', 'case_study', 'myth_vs_fact', 'fact_check', 'editorial_note', 'breaking_news_banner', 'news_update', 'side_note'], (blk) => {
      const variantMap = {
        callout_success: 'callout-success',
        callout_warning: 'callout-warning',
        important_note: 'callout-warning',
        callout_danger: 'callout-danger',
        breaking_news_banner: 'callout-danger',
        callout_tip: 'callout-tip',
        callout_pro_tip: 'callout-tip',
        callout_did_you_know: 'callout-tip'
      };
      const bodyText = blk.data.body || blk.data.text || '';
      const listPoints = blk.data.points || blk.data.items;
      return el('aside', { className: `vm-callout ${variantMap[blk.type] || ''}` }, [
        blk.data.title ? el('div', { className: 'vm-callout-title', text: blk.data.title }) : null,
        blk.data.verdict ? el('p', { style: 'font-weight:700;margin-bottom:0.4rem', text: `Verdict: ${blk.data.verdict}` }) : null,
        bodyText ? el('p', { style: 'margin:0' }, renderRichText(bodyText)) : null,
        Array.isArray(listPoints) ? el('ul', { className: 'vm-list', style: 'margin:0.5rem 0 0' }, listPoints.map((p) => el('li', null, renderRichText(p)))) : null
      ]);
    });

    registerBlockType(['blockquote', 'pull_quote', 'expert_quote', 'testimonial'], (blk) => {
      if (blk.type === 'pull_quote') {
        return el('blockquote', { className: 'vm-pullquote' }, [renderRichText(blk.data.quote || blk.data.text)]);
      }
      return el('blockquote', { className: 'vm-blockquote' }, [
        el('p', { style: 'margin:0' }, renderRichText(blk.data.quote || blk.data.text)),
        blk.data.author ? el('cite', { text: `\u2014 ${blk.data.author}${blk.data.role ? `, ${blk.data.role}` : ''}` }) : null
      ]);
    });

    registerBlockType(['accordion', 'faq_accordion', 'expandable_section'], (blk) => {
      const items = blk.data.items || [{ title: blk.data.title, content: blk.data.content }];
      return el('div', null, items.map((it) =>
        el('details', { className: 'vm-accordion-item', open: Boolean(it.open) }, [
          el('summary', { text: it.question || it.title || 'Details' }),
          el('div', { className: 'vm-accordion-body' }, renderRichText(it.answer || it.content || ''))
        ])
      ));
    });

    registerBlockType(['tabs', 'code_tabs'], (blk) => {
      const tabs = blk.data.tabs || [];
      if (!tabs.length) return null;
      const nav = el('div', { className: 'vm-tabs-nav', role: 'tablist' });
      const panel = el('div', { role: 'tabpanel' });

      function select(idx) {
        Array.from(nav.children).forEach((b, i) => b.classList.toggle('active', i === idx));
        clear(panel);
        const t = tabs[idx];
        if (blk.type === 'code_tabs' || t.code) {
          panel.appendChild(el('div', { className: 'vm-code-card' }, [
            el('pre', { className: 'vm-code-pre' }, [el('code', { text: t.code || t.content || '' })])
          ]));
        } else {
          panel.appendChild(el('p', null, renderRichText(t.content || '')));
        }
      }

      tabs.forEach((t, i) => {
        nav.appendChild(el('button', {
          type: 'button',
          className: 'vm-tab-btn',
          role: 'tab',
          text: t.label || `Tab ${i + 1}`,
          onClick: () => select(i)
        }));
      });
      select(0);
      return el('div', null, [nav, panel]);
    });

    registerBlockType('statistics_cards', (blk) => {
      return el('div', { className: 'vm-stats-grid' }, (blk.data.items || []).map((st) =>
        el('div', { className: 'vm-stat-tile' }, [
          el('div', { className: 'vm-stat-value', text: st.value }),
          el('div', { className: 'vm-stat-label', text: st.label })
        ])
      ));
    });

    registerBlockType(['bar_chart', 'line_chart', 'pie_chart', 'doughnut_chart', 'area_chart', 'radar_chart', 'scatter_plot', 'progress_chart', 'comparison_graph'], (blk) => {
      const canvas = el('canvas', { 'aria-label': blk.data.title || 'Data chart', role: 'img' });
      const wrap = el('div', { className: 'vm-formula-card' }, [
        blk.data.title ? el('div', { className: 'vm-callout-title', text: blk.data.title }) : null,
        canvas
      ]);
      const typeMap = {
        bar_chart: 'bar',
        line_chart: 'line',
        area_chart: 'line',
        pie_chart: 'pie',
        doughnut_chart: 'doughnut',
        radar_chart: 'radar',
        scatter_plot: 'scatter',
        comparison_graph: 'bar',
        progress_chart: 'bar'
      };
      Data.loadExternalLibrary('chartjs').then((ok) => {
        if (ok && global.Chart) {
          new global.Chart(canvas, {
            type: typeMap[blk.type] || 'bar',
            data: { labels: blk.data.labels || [], datasets: blk.data.datasets || [] },
            options: { responsive: true, maintainAspectRatio: true }
          });
        }
      });
      return wrap;
    });

    registerBlockType(['two_column_layout', 'three_column_layout', 'grid_layout', 'split_section', 'card_grid', 'feature_cards', 'nested_container'], (blk, ctx, depth) => {
      const cls = blk.type === 'three_column_layout' ? 'vm-columns-3' : 'vm-columns-2';
      const children = (blk.data.children || []).map((child, idx) => renderBlockSafe(child, idx, ctx, depth + 1));
      return el('div', { className: cls }, children);
    });

    registerBlockType(['product_review', 'affiliate_card', 'business_profile', 'event_details', 'external_article_card'], (blk) => {
      const cta = Data.sanitizeUrl(blk.data.url || blk.data.affiliateUrl);
      return el('div', { className: 'vm-product-card' }, [
        el('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:1rem;flex-wrap:wrap;margin-bottom:0.5rem' }, [
          el('h3', { style: 'margin:0', text: blk.data.name || blk.data.title || '' }),
          blk.data.rating ? el('span', { className: 'vm-rating-badge', text: `${blk.data.rating} / ${blk.data.maxRating || 5}` }) : null
        ]),
        blk.data.summary ? el('p', null, renderRichText(blk.data.summary)) : null,
        cta ? el('a', {
          href: cta,
          className: 'btn btn-primary btn-sm',
          target: '_blank',
          rel: blk.type === 'affiliate_card' ? 'sponsored noopener noreferrer' : 'noopener noreferrer',
          text: blk.data.ctaLabel || 'Learn More'
        }) : null
      ]);
    });

    registerBlockType(['download_button', 'file_attachment'], (blk) => {
      const safeUrl = Data.sanitizeUrl(blk.data.fileUrl || blk.data.url);
      if (!safeUrl) return null;
      return el('div', { className: 'vm-callout' }, [
        el('a', { href: safeUrl, className: 'btn btn-primary', download: '', text: blk.data.label || blk.data.title || 'Download Resource' })
      ]);
    });

    registerBlockType('interview_qa', (blk) => {
      return el('div', null, (blk.data.qaPairs || []).map((qa) =>
        el('div', { style: 'margin-bottom:1.25rem' }, [
          el('p', { style: 'font-weight:700;color:var(--vm-ink);margin-bottom:0.35rem', text: `Q: ${qa.question}` }),
          el('p', { style: 'margin:0' }, [el('strong', { text: 'A: ' }), renderRichText(qa.answer)])
        ])
      ));
    });

    registerBlockType(['flowchart', 'mind_map'], (blk) => {
      const code = blk.data.diagram || blk.data.code || '';
      const box = el('div', { className: 'vm-formula-card' }, [
        el('pre', { className: 'mermaid', text: code })
      ]);
      Data.loadExternalLibrary('mermaid').then((ok) => {
        if (ok && global.mermaid) {
          try {
            global.mermaid.initialize({ startOnLoad: false, theme: doc.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'default' });
            global.mermaid.run({ nodes: [box.querySelector('.mermaid')] });
          } catch {}
        }
      });
      return box;
    });
  }

  function injectJsonLd(graphs) {
    doc.querySelectorAll('script[data-vm-jsonld]').forEach((s) => s.remove());
    (graphs || []).forEach((obj) => {
      const script = doc.createElement('script');
      script.type = 'application/ld+json';
      script.dataset.vmJsonld = 'true';
      script.textContent = JSON.stringify(obj);
      doc.head.appendChild(script);
    });
  }

  function updateHeadMeta(title, description, canonicalPath, ogImage) {
    if (title) doc.title = title;
    const descEl = doc.querySelector('meta[name="description"]');
    if (descEl && description) descEl.setAttribute('content', description);
    const ogTitle = doc.querySelector('meta[property="og:title"]');
    if (ogTitle && title) ogTitle.setAttribute('content', title);
    const ogDesc = doc.querySelector('meta[property="og:description"]');
    if (ogDesc && description) ogDesc.setAttribute('content', description);
    const ogImg = doc.querySelector('meta[property="og:image"]');
    if (ogImg && ogImage) ogImg.setAttribute('content', ogImage);
    const canon = doc.querySelector('link[rel="canonical"]');
    if (canon && canonicalPath) canon.setAttribute('href', canonicalPath);
  }

  function initHomePage(state) {
    const heroEl = doc.getElementById('hero-section');
    const latestGrid = doc.getElementById('latest-articles-grid');
    const paginationEl = doc.getElementById('home-pagination');
    const sidebarEl = doc.getElementById('home-sidebar');

    const published = Data.filterArticles(state.articles, { page: 1, perPage: 999 }).items;

    if (heroEl) {
      clear(heroEl);
      if (!published.length) {
        heroEl.appendChild(el('div', { className: 'empty-state-card' }, [
          el('h1', { text: 'Welcome to VicharMint' }),
          el('p', { text: 'Add your first article JSON inside data/posts/1.json to launch the front page.' })
        ]));
      } else {
        const lead = published.find((a) => a.featured) || published[0];
        const sidePosts = published.filter((a) => a.id !== lead.id).slice(0, 3);
        const leadCat = findCategory(state, lead.categoryId);

        const leadCard = el('article', { className: 'hero-lead-card fade-in-up' }, [
          el('a', { href: Data.getArticleUrl(lead), className: 'hero-lead-media' }, [
            el('img', {
              src: Data.sanitizeUrl(lead.featuredImage && lead.featuredImage.src) || '/assets/images/placeholders/default-cover.svg',
              alt: (lead.featuredImage && lead.featuredImage.alt) || lead.title,
              fetchpriority: 'high'
            })
          ]),
          el('div', { className: 'hero-lead-body' }, [
            leadCat ? el('p', { className: 'eyebrow', text: leadCat.name }) : null,
            el('h1', { className: 'hero-lead-title' }, [el('a', { href: Data.getArticleUrl(lead), text: lead.title })]),
            el('p', { className: 'hero-lead-excerpt', text: lead.excerpt || '' }),
            el('div', { className: 'article-card-meta', style: 'border-top:0;padding-top:0' }, [
              el('span', { text: `${Data.formatDate(lead.publishedAt, state.settings.dateLocale)} \u00B7 ${lead.readingTimeMinutes || 5} min read` }),
              el('a', { href: Data.getArticleUrl(lead), className: 'btn btn-primary btn-sm', text: 'Read Story' })
            ])
          ])
        ]);

        const sideStack = el('div', { className: 'hero-side-stack' }, sidePosts.map((p) => {
          const c = findCategory(state, p.categoryId);
          return el('article', { className: 'hero-mini-card' }, [
            el('a', { href: Data.getArticleUrl(p) }, [
              el('img', {
                className: 'hero-mini-thumb',
                src: Data.sanitizeUrl(p.featuredImage && p.featuredImage.src) || '/assets/images/placeholders/default-cover.svg',
                alt: p.title,
                loading: 'lazy'
              })
            ]),
            el('div', null, [
              c ? el('span', { className: 'eyebrow', style: 'margin:0', text: c.name }) : null,
              el('h3', { className: 'hero-mini-title' }, [el('a', { href: Data.getArticleUrl(p), text: p.title })]),
              el('span', { style: 'font-size:0.75rem;color:var(--vm-subtle)', text: `${p.readingTimeMinutes || 4} min read` })
            ])
          ]);
        }));

        heroEl.appendChild(el('div', { className: 'hero-editorial-grid' }, [leadCard, sideStack]));
      }
    }

    function renderPage(pageNum) {
      const pageData = Data.paginate(published, pageNum, state.settings.postsPerPage || 6);
      if (latestGrid) {
        clear(latestGrid);
        pageData.items.forEach((post) => latestGrid.appendChild(createArticleCard(post, state)));
      }
      renderPagination(paginationEl, pageData, (nextP) => {
        renderPage(nextP);
        global.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }

    renderPage(1);
    renderSidebar(sidebarEl, state);

    injectJsonLd([{
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: state.core.siteName,
      url: state.core.siteUrl,
      logo: `${state.core.siteUrl}/assets/images/brand/logo.png`
    }]);
  }

  async function initArticlePage(state) {
    initLightbox();
    const headerEl = doc.getElementById('article-header');
    const blocksEl = doc.getElementById('article-blocks');
    const id = Data.resolveArticleIdentifier(state.articles);

    if (!id) {
      if (headerEl) {
        clear(headerEl);
        headerEl.appendChild(el('div', { className: 'empty-state-card' }, [
          el('h1', { text: 'Article Not Found' }),
          el('p', { text: 'Please select an article from the homepage or search archive.' }),
          el('a', { href: '/index.html', className: 'btn btn-primary', text: 'Go to Homepage' })
        ]));
      }
      return;
    }

    const [article, contentConfig] = await Promise.all([
      Data.getArticleById(id),
      Data.getContentConfig()
    ]);

    if (!article) {
      if (headerEl) {
        clear(headerEl);
        headerEl.appendChild(el('div', { className: 'empty-state-card' }, [
          el('h1', { text: 'This article is unavailable' }),
          el('p', { text: 'It may have been removed or is currently being updated.' }),
          el('a', { href: '/index.html', className: 'btn btn-primary', text: 'Back to Home' })
        ]));
      }
      return;
    }

    const cat = findCategory(state, article.categoryId);
    const author = article.authorOverride || findAuthor(state, article.authorId) || { name: 'VicharMint Editorial' };
    const canonical = `${state.core.siteUrl}/article.html?id=${article.id}`;
    updateHeadMeta(
      `${(article.seo && article.seo.metaTitle) || article.title} | ${state.core.siteName}`,
      (article.seo && article.seo.metaDescription) || article.excerpt || '',
      canonical,
      article.featuredImage && article.featuredImage.src
    );

    const bcEl = doc.getElementById('article-breadcrumbs');
    if (bcEl) {
      clear(bcEl);
      bcEl.appendChild(el('a', { href: '/index.html', text: 'Home' }));
      bcEl.appendChild(el('span', { text: '/' }));
      if (cat) {
        bcEl.appendChild(el('a', { href: `/category.html?cat=${encodeURIComponent(cat.slug || cat.id)}`, text: cat.name }));
        bcEl.appendChild(el('span', { text: '/' }));
      }
      bcEl.appendChild(el('span', { text: article.title }));
    }

    function saveOffline() {
      if (!navigator.serviceWorker || !navigator.serviceWorker.controller) {
        showToast('Offline save works after the page finishes installing.');
        return;
      }
      const urls = [`/data/posts/${article.id}.json`];
      if (article.featuredImage && article.featuredImage.src && article.featuredImage.src.startsWith('/')) {
        urls.push(article.featuredImage.src);
      }
      navigator.serviceWorker.controller.postMessage({ type: 'SAVE_ARTICLE', urls });
      showToast('Article saved for offline reading');
    }

    const bottomSave = doc.getElementById('bottom-save-btn');
    if (bottomSave) bottomSave.addEventListener('click', saveOffline);

    if (headerEl) {
      clear(headerEl);
      headerEl.appendChild(el('div', { className: 'fade-in-up' }, [
        cat ? el('a', { href: `/category.html?cat=${encodeURIComponent(cat.slug || cat.id)}`, className: 'eyebrow', text: cat.name }) : null,
        el('h1', { className: 'article-title', text: article.title }),
        article.subtitle ? el('p', { className: 'article-subtitle', text: article.subtitle }) : null,
        el('div', { className: 'article-meta-row' }, [
          el('div', { className: 'article-author-inline' }, [
            author.avatar ? el('img', { src: Data.sanitizeUrl(author.avatar), alt: author.name }) : null,
            el('div', null, [
              el('strong', { style: 'display:block;font-size:0.9rem', text: author.name }),
              el('span', {
                style: 'font-size:0.78rem;color:var(--vm-muted)',
                text: `${Data.formatDate(article.publishedAt, state.settings.dateLocale)} \u00B7 ${article.readingTimeMinutes || 5} min read`
              })
            ])
          ]),
          el('div', { className: 'article-meta-actions' }, [
            el('button', { type: 'button', className: 'btn btn-secondary btn-sm', text: 'Save Offline', onClick: saveOffline }),
            el('button', {
              type: 'button',
              className: 'btn btn-primary btn-sm',
              text: 'Share',
              onClick: () => {
                if (navigator.share) {
                  navigator.share({ title: article.title, url: global.location.href }).catch(() => {});
                } else if (navigator.clipboard) {
                  navigator.clipboard.writeText(global.location.href).then(() => showToast('Link copied to clipboard'));
                }
              }
            })
          ])
        ])
      ]));
    }

    const noticesEl = doc.getElementById('article-notices');
    if (noticesEl) {
      clear(noticesEl);
      if (article.updateNotice) {
        noticesEl.appendChild(el('div', { className: 'vm-callout' }, [
          el('strong', { text: 'Updated: ' }),
          el('span', { text: article.updateNotice })
        ]));
        noticesEl.hidden = false;
      }
      if (article.sponsored && article.sponsored.isSponsored) {
        noticesEl.appendChild(el('div', { className: 'vm-callout callout-warning' }, [
          el('strong', { text: 'Sponsored Disclosure: ' }),
          el('span', { text: article.sponsored.disclosureText || `Supported by ${article.sponsored.sponsorName}.` })
        ]));
        noticesEl.hidden = false;
      }
    }

    const mediaEl = doc.getElementById('article-featured-media');
    if (mediaEl && article.featuredImage && (article.featuredImage.src || article.featuredImage.url)) {
      const safeCover = Data.sanitizeUrl(article.featuredImage.src || article.featuredImage.url);
      if (safeCover) {
        clear(mediaEl);
        mediaEl.appendChild(el('img', {
          src: safeCover,
          alt: article.featuredImage.alt || article.title,
          fetchpriority: 'high',
          onClick: () => openLightbox(safeCover, article.featuredImage.caption || article.title)
        }));
        if (article.featuredImage.caption) {
          mediaEl.appendChild(el('figcaption', { className: 'vm-figcaption', text: article.featuredImage.caption }));
        }
        mediaEl.hidden = false;
      }
    }

    const ctx = { contentConfig, headings: [] };
    if (blocksEl) {
      clear(blocksEl);
      article.blocks.forEach((rawBlk, idx) => {
        const node = renderBlockSafe(rawBlk, idx, ctx, 0);
        if (node) blocksEl.appendChild(node);
      });
    }

    if (ctx.headings.length >= 2) {
      const tocCard = doc.getElementById('article-toc-card');
      const tocNav = doc.getElementById('article-toc');
      const mobTocWrap = doc.getElementById('mobile-toc-wrap');
      const mobTocNav = doc.getElementById('mobile-toc-nav');
      [tocNav, mobTocNav].forEach((target) => {
        if (!target) return;
        clear(target);
        ctx.headings.forEach((h) => {
          target.appendChild(el('a', {
            href: `#${h.id}`,
            className: `toc-link${h.level === 3 ? ' toc-h3' : ''}`,
            text: h.text
          }));
        });
      });
      if (tocCard) tocCard.hidden = false;
      if (mobTocWrap) mobTocWrap.hidden = false;
    }

    const tagsEl = doc.getElementById('article-tags');
    if (tagsEl && Array.isArray(article.tags) && article.tags.length) {
      clear(tagsEl);
      article.tags.forEach((tag) => {
        tagsEl.appendChild(el('a', { href: `/category.html?tag=${encodeURIComponent(tag)}`, className: 'pill-link', text: `#${tag}` }));
      });
      tagsEl.hidden = false;
    }

    const bioEl = doc.getElementById('article-author-bio');
    if (bioEl && author && author.bio) {
      clear(bioEl);
      if (author.avatar) bioEl.appendChild(el('img', { className: 'author-avatar', src: Data.sanitizeUrl(author.avatar), alt: author.name }));
      bioEl.appendChild(el('div', null, [
        el('p', { className: 'eyebrow', text: 'Written By' }),
        el('h3', { style: 'margin:0 0 0.35rem', text: author.name }),
        el('p', { style: 'margin:0;font-size:0.9rem;color:var(--vm-muted)', text: author.bio })
      ]));
      bioEl.hidden = false;
    }

    const adj = Data.getAdjacentArticles(article.id, state.articles);
    const prevNextEl = doc.getElementById('article-prev-next');
    if (prevNextEl && (adj.prev || adj.next)) {
      clear(prevNextEl);
      prevNextEl.appendChild(adj.prev ? el('a', { href: Data.getArticleUrl(adj.prev), className: 'prev-next-card' }, [
        el('span', { className: 'eyebrow', text: '\u2190 Previous' }),
        el('strong', { style: 'display:block;color:var(--vm-ink)', text: adj.prev.title })
      ]) : el('div'));
      prevNextEl.appendChild(adj.next ? el('a', { href: Data.getArticleUrl(adj.next), className: 'prev-next-card', style: 'text-align:right' }, [
        el('span', { className: 'eyebrow', text: 'Next \u2192' }),
        el('strong', { style: 'display:block;color:var(--vm-ink)', text: adj.next.title })
      ]) : el('div'));
      prevNextEl.hidden = false;
    }

    const related = Data.getRelatedArticles(article, state.articles, 3);
    const relEl = doc.getElementById('article-related');
    if (relEl && related.length) {
      clear(relEl);
      relEl.appendChild(el('h2', { text: 'Related Stories' }));
      relEl.appendChild(el('div', { className: 'related-grid' }, related.map((r) => createArticleCard(r, state))));
      relEl.hidden = false;
    }

    renderSidebar(doc.getElementById('article-sidebar-widgets'), state);

    const progressBar = doc.getElementById('reading-progress-bar');
    if (progressBar) {
      let ticking = false;
      global.addEventListener('scroll', () => {
        if (ticking) return;
        ticking = true;
        global.requestAnimationFrame(() => {
          const max = doc.documentElement.scrollHeight - global.innerHeight;
          const pct = max > 0 ? Math.min(100, Math.max(0, (global.scrollY / max) * 100)) : 0;
          progressBar.style.width = `${pct}%`;
          ticking = false;
        });
      }, { passive: true });
    }

    const schemas = [{
      '@context': 'https://schema.org',
      '@type': article.contentType === 'news' ? 'NewsArticle' : 'Article',
      headline: article.title,
      description: article.excerpt || '',
      datePublished: article.publishedAt,
      dateModified: article.updatedAt || article.publishedAt,
      author: { '@type': 'Person', name: author.name },
      publisher: { '@type': 'Organization', name: state.core.siteName }
    }];
    if (Array.isArray(article.structuredData)) {
      article.structuredData.forEach((s) => schemas.push(s));
    }
    injectJsonLd(schemas);
  }

  function initCategoryPage(state) {
    const params = new URLSearchParams(global.location.search);
    const catParam = params.get('cat') || '';
    const subParam = params.get('sub') || '';
    const tagParam = params.get('tag') || '';
    const authorParam = params.get('author') || '';

    const headerEl = doc.getElementById('archive-header');
    const dirGrid = doc.getElementById('all-categories-grid');
    const gridEl = doc.getElementById('category-articles-grid');
    const countEl = doc.getElementById('archive-count');
    const sortSelect = doc.getElementById('archive-sort-select');
    const paginationEl = doc.getElementById('category-pagination');

    const activeCat = catParam ? findCategory(state, catParam) : null;
    const activeAuthor = authorParam ? findAuthor(state, authorParam) : null;

    if (headerEl) {
      clear(headerEl);
      if (activeCat) {
        updateHeadMeta(`${activeCat.name} | ${state.core.siteName}`, activeCat.description || '');
        headerEl.appendChild(el('p', { className: 'eyebrow', text: 'Category' }));
        headerEl.appendChild(el('h1', { className: 'archive-title', text: activeCat.name }));
        headerEl.appendChild(el('p', { className: 'archive-description', text: activeCat.description || '' }));
      } else if (tagParam) {
        headerEl.appendChild(el('p', { className: 'eyebrow', text: 'Tag Archive' }));
        headerEl.appendChild(el('h1', { className: 'archive-title', text: `#${tagParam}` }));
      } else if (activeAuthor) {
        headerEl.appendChild(el('p', { className: 'eyebrow', text: 'Author' }));
        headerEl.appendChild(el('h1', { className: 'archive-title', text: activeAuthor.name }));
        headerEl.appendChild(el('p', { className: 'archive-description', text: activeAuthor.bio || '' }));
      } else {
        headerEl.appendChild(el('p', { className: 'eyebrow', text: 'Topics Directory' }));
        headerEl.appendChild(el('h1', { className: 'archive-title', text: 'Explore All Topics' }));
        headerEl.appendChild(el('p', { className: 'archive-description', text: 'Browse every section and curated collection published on VicharMint.' }));
      }
    }

    if (dirGrid && !catParam && !tagParam && !authorParam && state.categories.length) {
      clear(dirGrid);
      state.categories.forEach((c) => {
        dirGrid.appendChild(el('a', { href: `/category.html?cat=${encodeURIComponent(c.slug || c.id)}`, className: 'taxonomy-card' }, [
          el('h3', { style: 'margin-bottom:0.35rem', text: c.name }),
          el('p', { style: 'margin:0;font-size:0.875rem;color:var(--vm-muted)', text: c.description || '' })
        ]));
      });
      dirGrid.hidden = false;
    }

    let currentSort = 'newest';
    function render(pageNum) {
      const pageData = Data.filterArticles(state.articles, {
        category: activeCat ? activeCat.id : catParam,
        subcategory: subParam,
        tag: tagParam,
        author: authorParam,
        sort: currentSort,
        page: pageNum,
        perPage: state.settings.postsPerPage || 8
      });
      if (countEl) countEl.textContent = `Showing ${pageData.totalItems} ${pageData.totalItems === 1 ? 'story' : 'stories'}`;
      if (gridEl) {
        clear(gridEl);
        if (!pageData.items.length) {
          gridEl.appendChild(el('div', { className: 'empty-state-card' }, [
            el('h2', { text: 'No stories here yet' }),
            el('p', { text: 'Check back soon or explore another topic.' })
          ]));
        } else {
          pageData.items.forEach((post) => gridEl.appendChild(createArticleCard(post, state)));
        }
      }
      renderPagination(paginationEl, pageData, render);
    }

    if (sortSelect) {
      sortSelect.addEventListener('change', () => {
        currentSort = sortSelect.value;
        render(1);
      });
    }

    render(1);
    renderSidebar(doc.getElementById('category-sidebar'), state);
  }

  async function initSearchPage(state) {
    const form = doc.getElementById('search-form');
    const input = doc.getElementById('search-input');
    const clearBtn = doc.getElementById('search-clear-btn');
    const catSelect = doc.getElementById('search-category-filter');
    const typeSelect = doc.getElementById('search-type-filter');
    const sortSelect = doc.getElementById('search-sort-filter');
    const statusEl = doc.getElementById('search-status');
    const gridEl = doc.getElementById('search-results-grid');
    const emptyEl = doc.getElementById('search-empty');
    const paginationEl = doc.getElementById('search-pagination');

    if (catSelect) {
      state.categories.forEach((c) => {
        catSelect.appendChild(el('option', { value: c.id, text: c.name }));
      });
    }

    const searchPool = await Data.getSearchIndex(state.articles);
    const initialQ = new URLSearchParams(global.location.search).get('q') || '';
    if (input && initialQ) input.value = initialQ;

    function execute(pageNum) {
      const q = input ? input.value.trim() : '';
      if (clearBtn) clearBtn.hidden = !q;
      const matched = Data.searchArticles(searchPool, {
        query: q,
        category: catSelect ? catSelect.value : '',
        contentType: typeSelect ? typeSelect.value : '',
        sort: sortSelect ? sortSelect.value : 'relevance'
      });
      const pageData = Data.paginate(matched, pageNum || 1, state.settings.postsPerPage || 8);

      if (statusEl) {
        statusEl.textContent = q
          ? `Found ${pageData.totalItems} result${pageData.totalItems === 1 ? '' : 's'} for "${q}"`
          : `Showing ${pageData.totalItems} published ${pageData.totalItems === 1 ? 'story' : 'stories'}`;
      }
      if (gridEl) {
        clear(gridEl);
        pageData.items.forEach((item) => gridEl.appendChild(createArticleCard(item, state)));
      }
      if (emptyEl) emptyEl.hidden = pageData.totalItems > 0;
      renderPagination(paginationEl, pageData, execute);
    }

    if (form) form.addEventListener('submit', (e) => { e.preventDefault(); execute(1); });
    if (input) input.addEventListener('input', () => execute(1));
    if (clearBtn) clearBtn.addEventListener('click', () => { input.value = ''; input.focus(); execute(1); });
    [catSelect, typeSelect, sortSelect].forEach((s) => { if (s) s.addEventListener('change', () => execute(1)); });

    execute(1);
  }

  async function bootstrap() {
    registerBuiltInBlocks();
    initDrawer();
    appState = await Data.boot();
    initTheme(appState.settings.defaultTheme);
    renderGlobalChrome(appState);
    initServiceWorker(appState.features.pwa);
    initNotifications(appState);

    const page = doc.body.dataset.page;
    if (page === 'home') initHomePage(appState);
    else if (page === 'article') await initArticlePage(appState);
    else if (page === 'category') initCategoryPage(appState);
    else if (page === 'search') await initSearchPage(appState);
  }

  global.VicharMintApp = {
    registerBlockType,
    showToast
  };

  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
})(window, document);
