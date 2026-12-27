(function () {
  if (window.__ytmTheme) return;

  const root = document.documentElement;
  root.classList.add('ytm-mac-theme', 'ytm-drawer-mode');

  const SVG_NS = 'http://www.w3.org/2000/svg';

  // Trusted Types uyumlu SVG üretici (innerHTML kullanmaz)
  function makeSvg(size, paths, rects) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('width', String(size));
    svg.setAttribute('height', String(size));
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2.1');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    (paths || []).forEach((d) => {
      const p = document.createElementNS(SVG_NS, 'path');
      p.setAttribute('d', d);
      svg.appendChild(p);
    });
    (rects || []).forEach(([x, y, w, h, rx]) => {
      const r = document.createElementNS(SVG_NS, 'rect');
      r.setAttribute('x', String(x));
      r.setAttribute('y', String(y));
      r.setAttribute('width', String(w));
      r.setAttribute('height', String(h));
      r.setAttribute('rx', String(rx));
      svg.appendChild(r);
    });
    return svg;
  }

  // 1) Üst arka plan dinamik renk ışıltısı
  function ensureGlow() {
    if (document.getElementById('ytm-ambient-glow') || !document.body) return;
    const glow = document.createElement('div');
    glow.id = 'ytm-ambient-glow';
    document.body.prepend(glow);
  }

  // 2) Üst gezinme çubuğu: Geri / İleri + ⌘K ipucu + boş alandan pencere sürükleme
  function ensureNavControls() {
    const navBar = document.querySelector('ytmusic-nav-bar');
    if (!navBar) return;

    const left = navBar.querySelector('.left-content.ytmusic-nav-bar') || navBar.querySelector('.left-content');
    if (left && !document.getElementById('ytm-mac-nav-arrows')) {
      const wrap = document.createElement('div');
      wrap.id = 'ytm-mac-nav-arrows';

      const backBtn = document.createElement('button');
      backBtn.type = 'button';
      backBtn.className = 'ytm-nav-arrow';
      backBtn.title = 'Geri (⌘[)';
      backBtn.setAttribute('aria-label', 'Geri');
      backBtn.appendChild(makeSvg(15, ['m15 18-6-6 6-6']));
      backBtn.addEventListener('click', () => window.__ytm && window.__ytm.postAction('goBack'));

      const fwdBtn = document.createElement('button');
      fwdBtn.type = 'button';
      fwdBtn.className = 'ytm-nav-arrow';
      fwdBtn.title = 'İleri (⌘])';
      fwdBtn.setAttribute('aria-label', 'İleri');
      fwdBtn.appendChild(makeSvg(15, ['m9 18 6-6-6-6']));
      fwdBtn.addEventListener('click', () => window.__ytm && window.__ytm.postAction('goForward'));

      wrap.appendChild(backBtn);
      wrap.appendChild(fwdBtn);
      left.appendChild(wrap);
    }

    const searchBox = navBar.querySelector('ytmusic-search-box .search-box');
    if (searchBox && !document.getElementById('ytm-cmdk-badge')) {
      const kbd = document.createElement('span');
      kbd.id = 'ytm-cmdk-badge';
      kbd.textContent = '⌘K';
      searchBox.appendChild(kbd);
    }

    if (!navBar.dataset.ytmDragBound) {
      navBar.dataset.ytmDragBound = '1';
      navBar.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        const interactive = e.target.closest('button, a, input, ytmusic-search-box, tp-yt-paper-icon-button, yt-icon-button, ytmusic-settings-button, #right-content');
        if (interactive) return;
        window.__ytm && window.__ytm.postAction('startWindowDrag');
      });
      navBar.addEventListener('dblclick', (e) => {
        const interactive = e.target.closest('button, a, input, ytmusic-search-box, tp-yt-paper-icon-button, yt-icon-button');
        if (interactive) return;
        window.__ytm && window.__ytm.postAction('toggleZoom');
      });
    }
  }

  // 3) Geniş pencerede sol kenar çubuğu daraltılmışsa ilk açılışta bir kez aç
  let didAutoOpenSidebar = false;
  function autoOpenSidebarOnce() {
    if (didAutoOpenSidebar || window.innerWidth < 1100) return;
    const guide = document.querySelector('#guide-wrapper, ytmusic-guide-renderer');
    const guideBtn = document.querySelector('ytmusic-nav-bar #guide-button, ytmusic-nav-bar yt-icon-button.guide-icon');
    if (!guide || !guideBtn) return;
    didAutoOpenSidebar = true;
    const rect = guide.getBoundingClientRect();
    const visible = rect.width > 140 && getComputedStyle(guide).visibility !== 'hidden';
    if (!visible) {
      guideBtn.click();
    }
  }

  // 4) Alt oynatıcıya Şarkı | Video hızlı geçişi + Mini Oynatıcı düğmesi
  function ensurePlayerExtras() {
    const rightBtns = document.querySelector('ytmusic-player-bar .right-controls-buttons');
    if (!rightBtns || document.getElementById('ytm-mac-player-extras')) return;

    const wrap = document.createElement('div');
    wrap.id = 'ytm-mac-player-extras';

    const pill = document.createElement('div');
    pill.className = 'ytm-av-pill hidden';
    pill.id = 'ytm-av-pill';
    pill.title = 'Şarkı / Video Geçişi (⇧⌘S)';

    const songBtn = document.createElement('button');
    songBtn.type = 'button';
    songBtn.dataset.av = 'song';
    songBtn.className = 'active';
    songBtn.textContent = 'Şarkı';

    const videoBtn = document.createElement('button');
    videoBtn.type = 'button';
    videoBtn.dataset.av = 'video';
    videoBtn.textContent = 'Video';

    pill.appendChild(songBtn);
    pill.appendChild(videoBtn);
    pill.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-av]');
      if (!btn) return;
      const wantVideo = btn.dataset.av === 'video';
      const av = document.querySelector('ytmusic-av-toggle');
      if (!av) return;
      const target = av.querySelector(wantVideo ? '.video-button' : '.song-button');
      if (target) target.click();
      setTimeout(syncAVPill, 200);
    });

    const miniBtn = document.createElement('button');
    miniBtn.type = 'button';
    miniBtn.className = 'ytm-mini-btn';
    miniBtn.id = 'ytm-mini-toggle-btn';
    miniBtn.title = 'Mini Oynatıcı (⇧⌘M)';
    miniBtn.setAttribute('aria-label', 'Mini Oynatıcı');
    miniBtn.appendChild(makeSvg(17, [], [[2, 4, 20, 16, 2.5], [12, 12, 7, 5, 1]]));
    miniBtn.addEventListener('click', () => {
      window.__ytm && window.__ytm.postAction('toggleMiniPlayer');
    });

    wrap.appendChild(pill);
    wrap.appendChild(miniBtn);
    rightBtns.prepend(wrap);
  }

  function syncAVPill() {
    const pill = document.getElementById('ytm-av-pill');
    if (!pill) return;
    const av = document.querySelector('ytmusic-av-toggle');
    if (!av || av.hasAttribute('hidden') || getComputedStyle(av).display === 'none') {
      pill.classList.add('hidden');
      return;
    }
    pill.classList.remove('hidden');
    const videoBtn = av.querySelector('.video-button');
    const isVideo = !!(
      av.getAttribute('playback-mode') === 'OMV_PREFERRED' ||
      (videoBtn && (videoBtn.hasAttribute('aria-pressed') ? videoBtn.getAttribute('aria-pressed') === 'true' : videoBtn.classList.contains('active')))
    );
    const sBtn = pill.querySelector('[data-av="song"]');
    const vBtn = pill.querySelector('[data-av="video"]');
    if (sBtn) sBtn.classList.toggle('active', !isVideo);
    if (vBtn) vBtn.classList.toggle('active', isVideo);
  }

  // 5) Yan panel genişlet / daralt düğmesi
  function ensureDrawerExpandButton() {
    const page = document.querySelector('ytmusic-player-page');
    if (!page || document.getElementById('ytm-drawer-expand-btn')) return;

    const btn = document.createElement('button');
    btn.id = 'ytm-drawer-expand-btn';
    btn.type = 'button';
    btn.title = 'Yan Panel / Tam Ekran Oynatıcı';
    btn.appendChild(makeSvg(14, ['M15 3h6v6', 'M9 21H3v-6', 'M21 3l-7 7', 'M3 21l7-7']));
    btn.addEventListener('click', () => {
      root.classList.toggle('ytm-player-expanded');
    });
    page.appendChild(btn);
  }

  // 6) Ana sayfada bağlamsal selamlama ("Günaydın", "İyi akşamlar"...)
  function greetingText() {
    const now = new Date();
    const h = now.getHours();
    const days = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
    const day = days[now.getDay()];
    if (h >= 5 && h < 12) return { title: 'Günaydın', sub: `${day} sabahı • Dinleme alışkanlıklarına göre` };
    if (h >= 12 && h < 18) return { title: 'İyi günler', sub: `${day} öğleden sonrası • Odak ve keşif` };
    if (h >= 18 && h < 23) return { title: 'İyi akşamlar', sub: `${day} akşamı • Kaldığın yerden devam et` };
    return { title: 'İyi geceler', sub: `${day} gecesi • Sakin bir akış` };
  }

  function ensureHomeGreeting() {
    const isHome = location.pathname === '/' || location.pathname === '';
    root.classList.toggle('ytm-on-home', isHome);
    if (!isHome) return;

    const chipHost =
      document.querySelector('ytmusic-browse-response #header ytmusic-chip-cloud-renderer') ||
      document.querySelector('ytmusic-section-list-renderer #header ytmusic-chip-cloud-renderer');
    const container =
      (chipHost && chipHost.parentElement) ||
      document.querySelector('ytmusic-browse-response ytmusic-section-list-renderer #contents') ||
      document.querySelector('#browse-page ytmusic-section-list-renderer #contents');
    if (!container) return;

    let el = document.getElementById('ytm-home-greeting');
    const g = greetingText();
    if (!el) {
      el = document.createElement('div');
      el.id = 'ytm-home-greeting';
      const h1 = document.createElement('h1');
      const p = document.createElement('p');
      el.appendChild(h1);
      el.appendChild(p);
      container.prepend(el);
    } else if (el.parentElement !== container) {
      container.prepend(el);
    }
    // Çiplerle birebir aynı yatay hizaya oturt
    if (chipHost) {
      const chipRect = chipHost.getBoundingClientRect();
      const parentRect = container.getBoundingClientRect();
      const offset = Math.max(0, Math.round(chipRect.left - parentRect.left));
      if (offset > 0 && offset < 400) {
        el.style.paddingLeft = offset + 'px';
        el.style.paddingRight = offset + 'px';
        el.style.width = '100%';
      }
    }
    const h1 = el.querySelector('h1');
    const p = el.querySelector('p');
    if (h1 && h1.textContent !== g.title) h1.textContent = g.title;
    if (p && p.textContent !== g.sub) p.textContent = g.sub;
  }

  function safe(fn) {
    try { fn(); } catch (e) {}
  }

  function tick() {
    safe(ensureGlow);
    safe(ensureNavControls);
    safe(autoOpenSidebarOnce);
    safe(ensurePlayerExtras);
    safe(ensureDrawerExpandButton);
    safe(ensureHomeGreeting);
    safe(syncAVPill);
  }

  window.__ytmTheme = {
    setFlags({ theme, drawer }) {
      root.classList.toggle('ytm-mac-theme', !!theme);
      root.classList.toggle('ytm-drawer-mode', !!drawer);
      if (!drawer) root.classList.remove('ytm-player-expanded');
    },
    setAccent(r, g, b) {
      root.style.setProperty('--ytm-accent', `rgb(${r}, ${g}, ${b})`);
      root.style.setProperty('--ytm-accent-rgb', `${r}, ${g}, ${b}`);
    }
  };

  tick();
  setInterval(tick, 1100);
})();
