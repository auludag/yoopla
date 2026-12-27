(function () {
  if (window.__ytmStudio) return;

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const rootEl = document.documentElement;

  // ---------- Güvenli DOM & SVG yardımcıları (Trusted Types %100 uyumlu) ----------
  const trText = (v) => (window.__yooplaI18n ? window.__yooplaI18n.t(v) : (v && typeof v === 'object' && v.__yooplaRaw ? v.text : v));
  const L = (tr, en) => (window.__yooplaI18n ? window.__yooplaI18n.L(tr, en) : tr);
  const raw = (v) => (window.__yooplaI18n ? window.__yooplaI18n.raw(v) : (v == null || v === false ? v : { __yooplaRaw: true, text: String(v) }));

  function h(tag, props, ...children) {
    const el = document.createElement(tag);
    if (props) {
      for (const [k, v] of Object.entries(props)) {
        if (v == null || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
        else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
        else if (k === 'dataset') Object.assign(el.dataset, v);
        else {
          let val = v;
          if (k === 'title' || k === 'placeholder' || k === 'aria-label') {
            if (val && typeof val === 'object' && val.__yooplaRaw) val = val.text;
            else if (typeof val === 'string') val = trText(val);
          } else if (val && typeof val === 'object' && val.__yooplaRaw) {
            val = val.text;
          }
          if (k in el && k !== 'list' && k !== 'type') el[k] = val;
          else el.setAttribute(k, String(val));
        }
      }
    }
    for (const c of children.flat(Infinity)) {
      if (c == null || c === false) continue;
      if (typeof c === 'object' && c.__yooplaRaw) {
        el.appendChild(document.createTextNode(c.text));
      } else if (typeof c === 'string') {
        el.appendChild(document.createTextNode(trText(c)));
      } else if (typeof c === 'number') {
        el.appendChild(document.createTextNode(String(c)));
      } else {
        el.appendChild(c);
      }
    }
    return el;
  }

  const ICONS = {
    home: { p: ['M3 11 12 4l9 7', 'M5 10v10h5v-6h4v6h5V10'] },
    compass: { c: [[12, 12, 9]], p: ['m15.5 8.5-2 5-5 2 2-5z'] },
    spark: { p: ['M12 3v4', 'M12 17v4', 'M3 12h4', 'M17 12h4', 'M6 6l2.5 2.5', 'M15.5 15.5 18 18', 'M6 18l2.5-2.5', 'M15.5 8.5 18 6'] },
    library: { p: ['M4 4v16', 'M9 4v16', 'm14 4.5 5 15'] },
    search: { c: [[11, 11, 7]], p: ['m20 20-3.5-3.5'] },
    plus: { p: ['M12 5v14', 'M5 12h14'] },
    chevL: { p: ['m15 18-6-6 6-6'] },
    chevR: { p: ['m9 18 6-6-6-6'] },
    pin: { p: ['M12 17v5', 'M9 3h6l-1 6 4 4H6l4-4z'] },
    thumbUp: { p: ['M7 10v11H4V10z', 'M7 10l4-7a2 2 0 0 1 3 2l-1 5h6a2 2 0 0 1 2 2.3l-1.4 7A2 2 0 0 1 17.6 21H7'] },
    thumbDown: { p: ['M17 14V3h3v11z', 'M17 14l-4 7a2 2 0 0 1-3-2l1-5H5a2 2 0 0 1-2-2.3l1.4-7A2 2 0 0 1 6.4 3H17'] },
    shuffle: { p: ['M16 3h5v5', 'M4 20 21 3', 'M21 16v5h-5', 'm15 15 6 6', 'M4 4l5 5'] },
    repeat: { p: ['m17 2 4 4-4 4', 'M3 11v-1a4 4 0 0 1 4-4h14', 'm7 22-4-4 4-4', 'M21 13v1a4 4 0 0 1-4 4H3'] },
    repeatOne: { p: ['m17 2 4 4-4 4', 'M3 11v-1a4 4 0 0 1 4-4h14', 'm7 22-4-4 4-4', 'M21 13v1a4 4 0 0 1-4 4H3', 'M11 9.5h1.5v5.5'] },
    mic: { r: [[9, 3, 6, 11, 3]], p: ['M5 11a7 7 0 0 0 14 0', 'M12 18v3'] },
    queue: { p: ['M3 6h13', 'M3 12h13', 'M3 18h9', 'm17 15 4 3-4 3z'] },
    volume: { p: ['M11 5 6 9H2v6h4l5 4z', 'M15.5 8.5a5 5 0 0 1 0 7', 'M19 5a10 10 0 0 1 0 14'] },
    volumeOff: { p: ['M11 5 6 9H2v6h4l5 4z', 'm22 9-6 6', 'm16 9 6 6'] },
    pip: { r: [[2, 4, 20, 16, 2], [12, 12, 7, 5, 1]] },
    expand: { p: ['M15 3h6v6', 'M9 21H3v-6', 'M21 3l-7 7', 'M3 21l7-7'] },
    x: { p: ['M18 6 6 18', 'M6 6l12 12'] },
    timer: { c: [[12, 13, 8]], p: ['M12 9v4l2.5 2.5', 'M9 2h6'] },
    history: { p: ['M3 12a9 9 0 1 0 3-6.7L3 8', 'M3 3v5h5', 'M12 7v5l3 2'] },
    moon: { p: ['M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z'] },
    chart: { p: ['M4 20V10', 'M10 20V4', 'M16 20v-7', 'M22 20v-4'] },
    more: { c: [[5, 12, 1.6], [12, 12, 1.6], [19, 12, 1.6]] },
    grip: { c: [[9, 6, 1.2], [15, 6, 1.2], [9, 12, 1.2], [15, 12, 1.2], [9, 18, 1.2], [15, 18, 1.2]] },
    radio: { c: [[12, 12, 2]], p: ['M16.2 7.8a6 6 0 0 1 0 8.5', 'M7.8 16.2a6 6 0 0 1 0-8.5', 'M19.1 4.9a10 10 0 0 1 0 14.2', 'M4.9 19.1a10 10 0 0 1 0-14.2'] },
    user: { c: [[12, 8, 4]], p: ['M4 20c1.5-4 14.5-4 16 0'] },
    disc: { c: [[12, 12, 9], [12, 12, 2.5]] },
    link: { p: ['M10 13a5 5 0 0 0 7.1 0l2.8-2.8a5 5 0 0 0-7.1-7.1L11 4.8', 'M14 11a5 5 0 0 0-7.1 0L4.1 13.8a5 5 0 0 0 7.1 7.1L13 19.2'] },
    trash: { p: ['M3 6h18', 'M8 6V4h8v2', 'M6 6l1 14h10l1-14'] },
    edit: { p: ['M12 20h9', 'M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z'] },
    info: { c: [[12, 12, 9]], p: ['M12 16v-4', 'M12 8h.01'] },
    palette: { c: [[8, 10, 1.2], [11.5, 7.5, 1.2], [15.5, 9.2, 1.2]], p: ['M12 3a9 9 0 1 0 0 18 2 2 0 0 0 2-2c0-.6-.2-1.1-.6-1.5-.4-.4-.6-.9-.6-1.5a2 2 0 0 1 2-2h2.2A4 4 0 0 0 21 10a8 8 0 0 0-9-7z'] },
    play: { fill: true, p: ['M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z'] },
    pause: { fill: true, r: [[6, 4, 4, 16, 1], [14, 4, 4, 16, 1]] },
    prev: { fill: true, p: ['M6 5h2v14H6z', 'M20 5.5v13a.8.8 0 0 1-1.2.7L9 12.7a.8.8 0 0 1 0-1.4l9.8-6.5a.8.8 0 0 1 1.2.7z'] },
    next: { fill: true, p: ['M16 5h2v14h-2z', 'M4 5.5v13a.8.8 0 0 0 1.2.7l9.8-6.5a.8.8 0 0 0 0-1.4L5.2 4.8A.8.8 0 0 0 4 5.5z'] }
  };

  function icon(name, size = 18) {
    const spec = ICONS[name] || ICONS.play;
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('width', String(size));
    svg.setAttribute('height', String(size));
    svg.setAttribute('viewBox', '0 0 24 24');
    if (spec.fill) {
      svg.setAttribute('fill', 'currentColor');
    } else {
      svg.setAttribute('fill', 'none');
      svg.setAttribute('stroke', 'currentColor');
      svg.setAttribute('stroke-width', '2');
      svg.setAttribute('stroke-linecap', 'round');
      svg.setAttribute('stroke-linejoin', 'round');
    }
    (spec.p || []).forEach((d) => {
      const p = document.createElementNS(SVG_NS, 'path');
      p.setAttribute('d', d);
      svg.appendChild(p);
    });
    (spec.c || []).forEach(([cx, cy, r]) => {
      const c = document.createElementNS(SVG_NS, 'circle');
      c.setAttribute('cx', String(cx));
      c.setAttribute('cy', String(cy));
      c.setAttribute('r', String(r));
      svg.appendChild(c);
    });
    (spec.r || []).forEach(([x, y, w, hh, rx]) => {
      const r = document.createElementNS(SVG_NS, 'rect');
      r.setAttribute('x', String(x));
      r.setAttribute('y', String(y));
      r.setAttribute('width', String(w));
      r.setAttribute('height', String(hh));
      r.setAttribute('rx', String(rx));
      svg.appendChild(r);
    });
    return svg;
  }

  function makeEq() {
    return h('span', { class: 's-eq' }, h('i'), h('i'), h('i'));
  }

  function fmtTime(sec) {
    if (!isFinite(sec) || sec < 0) return '0:00';
    const s = Math.floor(sec);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  function greeting() {
    const d = new Date();
    const hr = d.getHours();
    const days = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
    const day = days[d.getDay()];
    if (hr >= 5 && hr < 12) return { t: 'Günaydın', sub: `${day} sabahı • Dinleme alışkanlıklarına göre hazırlandı` };
    if (hr >= 12 && hr < 18) return { t: 'İyi günler', sub: `${day} öğleden sonrası • Dinleme alışkanlıklarına göre hazırlandı` };
    if (hr >= 18 && hr < 23) return { t: 'İyi akşamlar', sub: `${day} akşamı • Kaldığın yerden devam et` };
    return { t: 'İyi geceler', sub: `${day} gecesi • Sakin bir akış` };
  }

  // ---------- Uygulama durumu ----------
  const state = {
    enabled: true,
    npOpen: window.innerWidth >= 1180,
    npTab: 'queue', // queue | lyrics | artist
    libCategory: 'all', // all | playlists | albums | artists
    libQuery: '',
    library: [],
    homeData: null,
    exploreData: null,
    historyRemote: null,
    lastDetail: null,
    lastSearchRes: null,
    baseChips: [],
    moodCache: new Map(),
    newCache: new Map(),
    activeMood: '',
    workSubFilter: 'all',
    newTab: 'all',
    layoutStage: localStorage.getItem('ytm_layout_stage') || 'full',
    navStack: [{ view: 'home' }],
    navIndex: 0,
    detailCache: new Map(),
    nowPlaying: {
      videoId: '',
      playlistId: '',
      title: '',
      artist: '',
      artistBrowseId: '',
      albumBrowseId: '',
      artwork: '',
      duration: 0,
      position: 0,
      playing: false,
      liked: false,
      isVideo: false,
      hasVideoToggle: false,
      contextLabel: 'Yoopla'
    },
    queue: [],
    lyricsBrowseId: '',
    relatedBrowseId: '',
    lyricsData: null,
    relatedData: null,
    lastFetchedVideoId: ''
  };

  // DOM referansları
  let shell, topbarEl, mainScroll, libListEl, npEl, npArtEl, npTitleEl, npArtistEl, npCtxEl, npLikeBtn, npAvPill, npTabBody;
  let npHeadTitleEl, npCloseBtn, npTabsRow;
  let libTitleTextEl, libCreateBtn, libFilterInput, aboutBtn, aboutBtnLblEl;
  const libChipBtns = [];
  let pArtEl, pTitleEl, pArtistEl, pLikeBtn, pDislikeBtn, pPlayBtn, pPauseBtn, pPrevBtn, pNextBtn, pMiniBtn, pFullBtn, pCurEl, pDurEl, pBarFill, pBarKnob, pVolBtn, pVolInput, pLyrBtn, pQueueBtn, pShufBtn, pRepBtn;
  let backBtn, fwdBtn, searchPillBtn, searchPillTextEl, palBg, palInput, palResults, palEscBtn;
  let avatarEl, signInTopBtn;
  let langListenerBound = false;
  let palSelIndex = -1;
  let searchFilterCat = 'all';
  let historyFilterQuery = '';
  let preMuteVol = 75;
  let lastMutedUi = false;
  let lastRenderedRepIcon = 'repeat';
  let lastRenderedPlayIcon = '';
  let didAutoPlayOnLaunch = false;
  let lastSavedSessionVid = '';
  let auditInProgress = false;
  let homeFetchSeq = 0;
  let routeFetchSeq = 0;
  let searchCatSeq = 0;
  let npTabSeq = 0;
  let palSearchSeq = 0;
  let palSearchTimer = null;
  let pendingScrollRestore = null;
  const artistIdCache = new Map();
  let sidebarEarEl, deckEarEl;
  let prevNonDeckStage = 'full';
  const navBtns = {};
  const NAV_LABELS = {
    home: 'Ana Sayfa',
    explore: 'Keşfet',
    new: 'Yeni & Popüler',
    history: 'Geçmiş',
    stats: 'İstatistikler'
  };
  const NON_ARTIST = /^(album|albüm|single|ep|song|şarkı|parça|video|müzik videosu|music video|playlist|çalma listesi|oynatma listesi|liste|artist|sanatçı|profil|profile|podcast|bölüm|episode|auto playlist|otomatik liste|youtube music|bilinmeyen sanatçı|unknown artist|hazır|ready|bir şarkı seç|choose a song|çalmaya hazır|ready to play|\d{4})$/i;

  function smallThumb(u) {
    return u ? String(u).replace(/=w\d+-h\d+([^&]*)/, '=w120-h120$1') : '';
  }
  const LAYOUT_STAGES = ['full', 'rail', 'nosidebar', 'deck'];
  const LAYOUT_LABELS = {
    full: 'Tam Görünüm (3 Sütun)',
    rail: 'Dar İkon Çubuğu',
    nosidebar: 'Sol Sütun Gizli',
    deck: 'Saf Deck / Walkman Modu'
  };

  function isMusicHost() {
    return location.hostname === 'music.youtube.com';
  }

  function isSignedIn() {
    return !!(window.__ytmAPI && window.__ytmAPI.isLoggedIn && window.__ytmAPI.isLoggedIn());
  }

  function openSignIn() {
    const link = document.querySelector('a.sign-in-link, ytmusic-nav-bar a[href*="ServiceLogin"], a[href*="accounts.google.com/ServiceLogin"]');
    if (link && link.href) {
      location.href = link.href;
      return;
    }
    const target = encodeURIComponent(location.href || 'https://music.youtube.com/');
    location.href = `https://accounts.google.com/ServiceLogin?service=youtube&uilel=3&passive=true&continue=${target}`;
  }

  function syncAuthUI() {
    const signed = isSignedIn();
    if (signInTopBtn) signInTopBtn.classList.toggle('hidden', signed);
    if (avatarEl) avatarEl.classList.toggle('hidden', !signed);
    if (libCreateBtn) libCreateBtn.classList.toggle('hidden', !signed);
  }

  function shouldShowStudio() {
    if (!state.enabled || !isMusicHost()) return false;
    // Oturum açma, onay veya kanal seçici sayfasında özel arayüzü gizle
    if (/signin|account|channel_switcher|consent/i.test(location.pathname)) return false;
    if (!window.__ytmAPI) return false;
    return true;
  }

  // ---------- Kabuğu oluştur ----------
  function buildShell() {
    if (document.getElementById('ytm-studio')) return;

    // 1) Sol kenar çubuğu
    const trafficGutter = h('div', {
      class: 's-traffic-gutter',
      onMousedown: (e) => { if (e.button === 0) window.__ytm?.postAction('startWindowDrag'); }
    });

    const mkNav = (id, icName, label) => {
      const b = h('button', {
        class: 's-nav-btn' + (id === 'home' ? ' on' : ''),
        title: label,
        onClick: () => navigate({ view: id })
      }, icon(icName, 19), h('span', { class: 's-nav-lbl' }, label));
      navBtns[id] = b;
      return b;
    };

    libChipBtns.length = 0;
    const libChips = h('div', { class: 's-lib-chips' },
      ...[
        ['playlists', 'Listeler'],
        ['albums', 'Albümler'],
        ['artists', 'Sanatçılar']
      ].map(([cat, lbl]) => {
        const chip = h('button', {
          class: 's-chip sm',
          onClick: () => {
            state.libCategory = state.libCategory === cat ? 'all' : cat;
            libChips.querySelectorAll('.s-chip').forEach((x) => x.classList.remove('on'));
            if (state.libCategory === cat) chip.classList.add('on');
            renderLibrary();
          }
        }, lbl);
        libChipBtns.push([lbl, chip]);
        return chip;
      })
    );

    libFilterInput = h('input', {
      type: 'text',
      placeholder: 'Kitaplıkta ara…',
      onInput: (e) => { state.libQuery = e.target.value; renderLibrary(); }
    });

    libListEl = h('div', { class: 's-lib-list' });
    libTitleTextEl = h('span', null, 'Kitaplığın');
    libCreateBtn = h('button', {
      class: 's-ibtn',
      title: 'Yeni çalma listesi oluştur (⌘N)',
      onClick: () => window.__ytmExtras ? window.__ytmExtras.openCreatePlaylistModal() : loadLibrary(true)
    }, icon('plus', 16));
    aboutBtnLblEl = h('span', { class: 's-nav-lbl' }, 'Hakkında & Yasal');
    aboutBtn = h('button', {
      class: 's-about-btn',
      title: 'Hakkında, Yasal Uyarılar & Teşekkürler',
      onClick: () => window.__ytmExtras?.openAboutModal?.()
    }, icon('info', 14), aboutBtnLblEl);

    const sidebar = h('aside', { class: 's-sidebar' },
      trafficGutter,
      h('nav', { class: 's-nav' },
        mkNav('home', 'home', 'Ana Sayfa'),
        mkNav('explore', 'compass', 'Keşfet'),
        mkNav('new', 'spark', 'Yeni & Popüler'),
        mkNav('history', 'history', 'Geçmiş'),
        mkNav('stats', 'chart', 'İstatistikler')
      ),
      h('div', { class: 's-lib-card' },
        h('div', { class: 's-lib-head' },
          h('div', { class: 's-lib-title' }, icon('library', 18), libTitleTextEl),
          libCreateBtn
        ),
        libChips,
        h('div', { class: 's-lib-filter' }, icon('search', 14), libFilterInput),
        libListEl
      ),
      h('div', { class: 's-sidebar-foot' }, aboutBtn)
    );

    // 2) Orta alan
    backBtn = h('button', { class: 's-circle-btn', title: 'Geri (⌘[)', onClick: goBack }, icon('chevL', 18));
    fwdBtn = h('button', { class: 's-circle-btn', title: 'İleri (⌘])', onClick: goForward }, icon('chevR', 18));

    searchPillTextEl = h('span', { class: 's-trunc' }, 'Şarkı, sanatçı, albüm veya podcast ara');
    searchPillBtn = h('button', {
      class: 's-search-pill',
      onClick: openPalette
    }, icon('search', 16), searchPillTextEl, h('span', { class: 's-kbd' }, '⌘K'));

    let topTools = null;
    try { topTools = window.__ytmExtras?.buildTopTools?.() || null; } catch (e) {}
    signInTopBtn = h('button', {
      class: 's-signin-btn s-primary-btn sm',
      title: L('YouTube Music hesabınla giriş yap', 'Sign in with your YouTube Music account'),
      onClick: openSignIn
    }, L('Giriş Yap', 'Sign in'));
    avatarEl = h('div', { class: 's-avatar', id: 's-avatar' }, 'M');

    topbarEl = h('header', {
      class: 's-topbar',
      onMousedown: (e) => {
        if (e.button !== 0) return;
        if (e.target.closest('button, input, .s-popover')) return;
        window.__ytm?.postAction('startWindowDrag');
      },
      onDblclick: (e) => {
        if (e.target.closest('button, input, .s-popover')) return;
        window.__ytm?.postAction('toggleZoom');
      }
    }, backBtn, fwdBtn, searchPillBtn, topTools, signInTopBtn, avatarEl);
    syncAuthUI();

    mainScroll = h('div', {
      class: 's-scroll',
      onScroll: () => {
        topbarEl.classList.toggle('scrolled', mainScroll.scrollTop > 6);
      }
    });

    const main = h('main', { class: 's-main' },
      h('div', { class: 's-glow' }),
      topbarEl,
      mainScroll
    );

    // 3) Sağ "Şu an çalıyor" paneli
    npCtxEl = h('div', { class: 's-muted s-trunc', style: { fontSize: '12px' } }, 'Yoopla');
    npAvPill = h('div', { class: 's-av-pill hidden', title: 'Şarkı / Video Geçişi (⇧⌘S)' },
      h('button', { class: 'on', dataset: { av: 'song' }, onClick: () => switchAV(false) }, 'Şarkı'),
      h('button', { dataset: { av: 'video' }, onClick: () => switchAV(true) }, 'Video')
    );

    npArtEl = h('img', { class: 's-np-art', alt: '' });
    npTitleEl = h('div', {
      class: 's-np-title s-trunc',
      style: { cursor: 'default' },
      onClick: () => {
        if (state.nowPlaying.albumBrowseId) {
          if (state.layoutStage === 'deck') setLayoutStage(prevNonDeckStage || 'full', true);
          navigate({ view: 'detail', browseId: state.nowPlaying.albumBrowseId });
        }
      }
    }, 'Çalmaya hazır');
    npArtistEl = h('div', {
      class: 's-np-artist s-trunc',
      style: { cursor: 'default' },
      onClick: (e) => {
        e.stopPropagation();
        const a = String(state.nowPlaying.artist || '').trim();
        if ((state.nowPlaying.title && a && !NON_ARTIST.test(a)) || state.nowPlaying.artistBrowseId) {
          openArtist(a, state.nowPlaying.artistBrowseId);
        }
      }
    }, 'Bir şarkı seç');
    npLikeBtn = h('button', { class: 's-ibtn', title: 'Beğen (⌘L)', onClick: () => window.__ytm?.toggleLike() }, icon('thumbUp', 20));

    npTabsRow = h('div', { class: 's-tabs' },
      ...[
        ['queue', 'Sıradaki'],
        ['lyrics', 'Sözler'],
        ['artist', 'Sanatçı']
      ].map(([id, lbl]) => h('button', {
        class: 's-tab' + (id === state.npTab ? ' on' : ''),
        dataset: { tab: id },
        onClick: () => {
          state.npTab = id;
          npTabsRow.querySelectorAll('.s-tab').forEach((b) => b.classList.toggle('on', b.dataset.tab === id));
          renderNpTab();
          updatePlayerBarButtons();
        }
      }, lbl))
    );
    npTabBody = h('div', { class: 's-tab-body' });
    npHeadTitleEl = h('div', { style: { fontSize: '14px', fontWeight: 700 } }, 'Şu an çalıyor');
    npCloseBtn = h('button', {
      class: 's-ibtn',
      title: 'Paneli gizle / Kataloğa dön',
      onClick: () => {
        if (state.layoutStage === 'deck') setLayoutStage('nosidebar');
        else setNpOpen(false);
      }
    }, icon('x', 17));

    npEl = h('aside', { class: 's-np' + (state.npOpen ? '' : ' closed') },
      h('div', {
        class: 's-np-head',
        onMousedown: (e) => {
          if (e.button === 0 && !e.target.closest('button')) {
            window.__ytm?.postAction('startWindowDrag');
          }
        }
      },
        h('div', { style: { minWidth: 0, flex: 1 } },
          npHeadTitleEl,
          npCtxEl
        ),
        npAvPill,
        npCloseBtn
      ),
      h('div', { class: 's-np-art-section' },
        npArtEl,
        h('div', {
          class: 's-np-track',
          onContextmenu: (e) => {
            if (state.nowPlaying.videoId) {
              window.__ytmExtras?.openContextMenu(e, {
                videoId: state.nowPlaying.videoId,
                playlistId: state.nowPlaying.playlistId,
                title: state.nowPlaying.title,
                artist: state.nowPlaying.artist,
                thumb: state.nowPlaying.artwork,
                play: { type: 'watch', videoId: state.nowPlaying.videoId, playlistId: state.nowPlaying.playlistId }
              });
            }
          }
        },
          h('div', { style: { minWidth: 0, flex: 1 } }, npTitleEl, npArtistEl),
          npLikeBtn
        )
      ),
      npTabsRow,
      npTabBody
    );

    // 4) Alt oynatıcı çubuğu
    pArtEl = h('img', {
      class: 's-p-art',
      alt: '',
      title: 'Şu an çalıyor panelini aç/kapat',
      onClick: () => setNpOpen(!state.npOpen)
    });
    pTitleEl = h('div', {
      class: 's-p-title s-trunc',
      style: { cursor: 'default' },
      onClick: () => {
        if (state.nowPlaying.albumBrowseId) {
          if (state.layoutStage === 'deck') setLayoutStage(prevNonDeckStage || 'full', true);
          navigate({ view: 'detail', browseId: state.nowPlaying.albumBrowseId });
        }
      }
    }, 'Yoopla');
    pArtistEl = h('div', {
      class: 's-p-artist s-trunc',
      style: { cursor: 'default' },
      onClick: (e) => {
        e.stopPropagation();
        const a = String(state.nowPlaying.artist || '').trim();
        if ((state.nowPlaying.title && a && !NON_ARTIST.test(a)) || state.nowPlaying.artistBrowseId) {
          openArtist(a, state.nowPlaying.artistBrowseId);
        }
      }
    }, 'Hazır');
    pLikeBtn = h('button', {
      class: 's-ibtn',
      title: 'Beğen (⌘L)',
      onClick: () => {
        pLikeBtn.classList.toggle('on');
        npLikeBtn.classList.toggle('on');
        window.__ytm?.toggleLike();
      }
    }, icon('thumbUp', 18));
    pDislikeBtn = h('button', {
      class: 's-ibtn dim',
      title: 'Beğenme',
      onClick: () => document.querySelector('ytmusic-player-bar .dislike button')?.click()
    }, icon('thumbDown', 16));

    pShufBtn = h('button', {
      class: 's-ibtn',
      title: 'Karıştır: Kapalı',
      onClick: () => {
        const s = !!window.__ytmAPI?.toggleShuffle?.();
        syncRepeatShuffleUI(window.__ytmAPI?.getPlaybackControls?.()?.repeatMode, s);
        window.__ytmExtras?.showToast?.(s ? 'Karışık Çalma: Açık' : 'Karışık Çalma: Kapalı');
      }
    }, icon('shuffle', 17));
    pPrevBtn = h('button', {
      class: 's-ibtn',
      title: 'Önceki (⌥⌘←)',
      onClick: () => window.__ytmExtras ? window.__ytmExtras.playPreviousSmart() : window.__ytm?.previous()
    }, icon('prev', 20));
    pPlayBtn = h('button', {
      class: 's-play-main',
      title: 'Oynat (⌘P)',
      onClick: () => {
        const curVid = state.nowPlaying.videoId || window.__ytmAPI?.getCurrentIds?.()?.videoId || '';
        if (!curVid) {
          startSmartPlayback(false);
          return;
        }
        if (isHardwareTransportSkin()) {
          if (!state.nowPlaying.playing) {
            state.nowPlaying.playing = true;
            shell?.classList.remove('paused');
            syncTransportButtonsUI(true);
            window.__ytm?.play();
          }
        } else {
          const nextPlaying = !state.nowPlaying.playing;
          state.nowPlaying.playing = nextPlaying;
          shell?.classList.toggle('paused', !nextPlaying);
          syncTransportButtonsUI(nextPlaying);
          window.__ytm?.playPause();
        }
      }
    }, icon('play', 18));
    pPauseBtn = h('button', {
      class: 's-ibtn s-pause-hw',
      title: 'Duraklat / Devam Et (⌘P)',
      onClick: () => {
        const nextPlaying = !state.nowPlaying.playing;
        state.nowPlaying.playing = nextPlaying;
        shell?.classList.toggle('paused', !nextPlaying);
        syncTransportButtonsUI(nextPlaying);
        window.__ytm?.playPause();
      }
    }, icon('pause', 16));
    pNextBtn = h('button', {
      class: 's-ibtn',
      title: 'Sonraki (⌥⌘→)',
      onClick: () => window.__ytmExtras ? window.__ytmExtras.playNextSmart() : window.__ytm?.next()
    }, icon('next', 20));
    pRepBtn = h('button', {
      class: 's-ibtn',
      title: 'Tekrarla: Kapalı',
      onClick: () => {
        const m = window.__ytmAPI?.toggleRepeat?.() || 'NONE';
        syncRepeatShuffleUI(m, window.__ytmAPI?.getPlaybackControls?.()?.shuffleActive);
        window.__ytmExtras?.showToast?.(
          m === 'ALL' ? 'Tekrarla: Tüm Liste' : (m === 'ONE' ? 'Tekrarla: Tek Şarkı (1)' : 'Tekrarlama Kapalı')
        );
      }
    }, icon('repeat', 17));

    pCurEl = h('span', { class: 's-time r' }, '0:00');
    pDurEl = h('span', { class: 's-time' }, '0:00');
    pBarFill = h('div', { class: 's-bar-fill', style: { width: '0%' } });
    pBarKnob = h('div', { class: 's-bar-knob', style: { left: '0%' } });
    const barWrap = h('div', {
      class: 's-bar',
      onClick: (e) => {
        const rect = barWrap.getBoundingClientRect();
        const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
        if (state.nowPlaying.duration > 0) {
          window.__ytm?.seek(frac * state.nowPlaying.duration);
        }
      }
    }, h('div', { class: 's-bar-track' }, pBarFill, pBarKnob));

    pLyrBtn = h('button', {
      class: 's-ibtn',
      title: 'Şarkı Sözleri (⇧⌘L)',
      onClick: () => {
        if (state.npOpen && state.npTab === 'lyrics') setNpOpen(false);
        else { setNpOpen(true); selectNpTab('lyrics'); }
      }
    }, icon('mic', 17));

    pQueueBtn = h('button', {
      class: 's-ibtn' + (state.npOpen ? ' on' : ''),
      title: 'Şu an çalıyor paneli (⇧⌘Q)',
      onClick: () => {
        if (state.npOpen && state.npTab !== 'lyrics') setNpOpen(false);
        else { setNpOpen(true); selectNpTab('queue'); }
      }
    }, icon('queue', 17));

    pVolBtn = h('button', {
      class: 's-ibtn s-vol-ic',
      title: 'Sesi Kapat / Aç',
      onClick: () => {
        const v = document.querySelector('video');
        const mp = document.getElementById('movie_player');
        const curVol = window.__ytmAPI?.getPlaybackControls()?.volume ?? Number(pVolInput?.value || 75);
        const isMuted = Boolean((v && v.muted) || mp?.isMuted?.() || curVol === 0);
        if (!isMuted) {
          if (curVol > 0) preMuteVol = curVol;
          if (v) v.muted = true;
          try { mp?.mute?.(); } catch (e) {}
          window.__ytmAPI?.setVolume(0);
          if (pVolInput) pVolInput.value = '0';
          lastMutedUi = true;
          pVolBtn.classList.add('on');
          pVolBtn.replaceChildren(icon('volumeOff', 17));
        } else {
          const restore = preMuteVol > 0 ? preMuteVol : 75;
          if (v) v.muted = false;
          try { mp?.unMute?.(); } catch (e) {}
          window.__ytmAPI?.setVolume(restore);
          if (pVolInput) pVolInput.value = String(restore);
          lastMutedUi = false;
          pVolBtn.classList.remove('on');
          pVolBtn.replaceChildren(icon('volume', 17));
        }
      }
    }, icon('volume', 17));

    pVolInput = h('input', {
      class: 's-vol',
      type: 'range',
      min: 0,
      max: 100,
      value: 75,
      onInput: (e) => {
        const nextVal = Number(e.target.value);
        const v = document.querySelector('video');
        const mp = document.getElementById('movie_player');
        if (nextVal > 0) {
          preMuteVol = nextVal;
          if (v && v.muted) v.muted = false;
          try { if (mp?.isMuted?.()) mp.unMute?.(); } catch (err) {}
        }
        window.__ytmAPI?.setVolume(nextVal);
      }
    });

    pMiniBtn = h('button', {
      class: 's-ibtn',
      title: 'Mini Oynatıcı (⇧⌘M)',
      onClick: () => window.__ytm?.postAction('toggleMiniPlayer')
    }, icon('pip', 17));

    pFullBtn = h('button', {
      class: 's-ibtn',
      title: 'Tam Ekran Şu An Çalıyor / Karaoke (⇧⌘F)',
      onClick: () => window.__ytmExtras ? window.__ytmExtras.toggleImmersive() : window.__ytm?.postAction('toggleThemeTemporary')
    }, icon('expand', 16));

    const playerBar = h('footer', { class: 's-player' },
      h('div', {
        class: 's-p-left',
        onContextmenu: (e) => {
          if (state.nowPlaying.videoId) {
            window.__ytmExtras?.openContextMenu(e, {
              videoId: state.nowPlaying.videoId,
              playlistId: state.nowPlaying.playlistId,
              title: state.nowPlaying.title,
              artist: state.nowPlaying.artist,
              thumb: state.nowPlaying.artwork,
              play: { type: 'watch', videoId: state.nowPlaying.videoId, playlistId: state.nowPlaying.playlistId }
            });
          }
        }
      },
        pArtEl,
        h('div', { class: 's-p-info' }, pTitleEl, pArtistEl),
        pLikeBtn,
        pDislikeBtn
      ),
      h('div', { class: 's-p-center' },
        h('div', { class: 's-p-controls' }, pShufBtn, pPrevBtn, pPlayBtn, pPauseBtn, pNextBtn, pRepBtn),
        h('div', { class: 's-p-bar-row' }, pCurEl, barWrap, pDurEl)
      ),
      h('div', { class: 's-p-right' },
        pLyrBtn,
        pQueueBtn,
        pVolBtn,
        pVolInput,
        pMiniBtn,
        pFullBtn
      )
    );

    // 5) ⌘K Arama paleti (Ok tuşları + Enter tam sayfa / seçili öğe desteğiyle)
    palInput = h('input', {
      type: 'text',
      placeholder: 'Ne dinlemek istersin? (Enter ile tam sonuçlar)',
      onInput: (e) => {
        clearTimeout(palSearchTimer);
        palSelIndex = -1;
        const q = e.target.value.trim();
        if (!q) { palSearchSeq++; renderPaletteDefault(); return; }
        palSearchTimer = setTimeout(() => runPaletteSearch(q), 240);
      },
      onKeydown: (e) => {
        const rows = Array.from(palResults.querySelectorAll('.s-track-row, .s-pal-all-btn'));
        if (e.key === 'ArrowDown' && rows.length) {
          e.preventDefault();
          palSelIndex = (palSelIndex + 1) % rows.length;
          rows.forEach((r, idx) => r.classList.toggle('pal-sel', idx === palSelIndex));
          rows[palSelIndex]?.scrollIntoView({ block: 'nearest' });
        } else if (e.key === 'ArrowUp' && rows.length) {
          e.preventDefault();
          palSelIndex = palSelIndex <= 0 ? rows.length - 1 : palSelIndex - 1;
          rows.forEach((r, idx) => r.classList.toggle('pal-sel', idx === palSelIndex));
          rows[palSelIndex]?.scrollIntoView({ block: 'nearest' });
        } else if (e.key === 'Enter') {
          e.preventDefault();
          if (palSelIndex >= 0 && rows[palSelIndex]) {
            rows[palSelIndex].click();
            return;
          }
          const q = palInput.value.trim();
          if (q) {
            closePalette();
            searchFilterCat = 'all';
            navigate({ view: 'search', query: q });
          }
        } else if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          closePalette();
        }
      }
    });
    palResults = h('div', { class: 's-pal-results' });
    palEscBtn = h('button', {
      class: 's-kbd s-pal-esc',
      title: 'Kapat (Esc)',
      onClick: closePalette
    }, 'ESC');
    palBg = h('div', {
      class: 's-pal-bg',
      onClick: (e) => { if (e.target === palBg) closePalette(); }
    },
      h('div', { class: 's-pal' },
        h('div', { class: 's-pal-in-row' },
          icon('search', 19),
          palInput,
          palEscBtn
        ),
        palResults
      )
    );

    // Sütun birleşim çizgilerinde duran 2 fiziksel kulakçık (Sol Kenar Çubuğu + Sağ Deck)
    sidebarEarEl = h('div', { class: 's-ear ear-right', id: 's-ear-sidebar' });
    deckEarEl = h('div', { class: 's-ear ear-left', id: 's-ear-deck' });

    shell = h('div', { id: 'ytm-studio' },
      sidebarEarEl,
      deckEarEl,
      h('div', { class: 's-body' }, sidebar, main, npEl),
      playerBar,
      palBg
    );
    document.body.appendChild(shell);
    setLayoutStage(state.layoutStage, true);

    // MacBook Tap-to-Click (1-3ms tıklama) dahil her tıklamada net fiziksel basılma hissi + Trackpad Haptic
    shell.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const target = e.target.closest('button, .s-tile, .s-lib-row, .s-track-row, .s-card, .s-search-top-card');
      if (!target) return;
      target.classList.remove('s-pressed');
      void target.offsetWidth;
      target.classList.add('s-pressed');
      clearTimeout(target.__ytmPressTimer);
      target.__ytmPressTimer = setTimeout(() => {
        target.classList.remove('s-pressed');
      }, 165);

      if (target.matches('.s-play-main, .s-p-controls .s-ibtn, .s-ear-btn, .sk-cw-btn, .sk-cw-center, .sk-hotline-btn, .s-tool-pill')) {
        window.__ytm?.postAction('hapticTap');
      }
    }, true);

    // Klavye kısayolları (Boşluk + Esc)
    document.addEventListener('keydown', (e) => {
      if (!rootEl.classList.contains('ytm-studio-active')) return;
      if (e.key === 'Escape' && palBg.classList.contains('open')) {
        e.stopImmediatePropagation();
        e.preventDefault();
        closePalette();
        return;
      }
      if (e.code === 'Space' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const tag = (document.activeElement?.tagName || '').toUpperCase();
        if (tag !== 'INPUT' && tag !== 'TEXTAREA') {
          e.preventDefault();
          window.__ytm?.playPause();
        }
      }
    });
  }

  // ---------- Navigasyon ----------
  function currentRoute() {
    return state.navStack[state.navIndex] || { view: 'home' };
  }

  function saveCurrentScroll() {
    const cur = state.navStack[state.navIndex];
    if (cur && mainScroll) {
      cur._scrollTop = mainScroll.scrollTop || 0;
    }
  }

  function applyPendingScrollRestore() {
    if (pendingScrollRestore === null || !mainScroll) return;
    const target = pendingScrollRestore;
    pendingScrollRestore = null;
    mainScroll.scrollTop = target;
    topbarEl?.classList.toggle('scrolled', target > 20);
  }

  function invalidateDetailCache(browseId) {
    if (!browseId) return;
    const rawId = String(browseId);
    const cleanId = window.__ytmAPI?.cleanPlaylistId?.(rawId) || rawId.replace(/^VL/, '');
    const candidates = new Set([rawId, cleanId, 'VL' + cleanId]);
    for (const k of Array.from(state.detailCache.keys())) {
      const base = k.split('|')[0];
      if (candidates.has(base)) state.detailCache.delete(k);
    }
    if (state.lastDetail) {
      const ldId = String(state.lastDetail.browseId || '');
      const ldPid = String(state.lastDetail.playlistId || '');
      if (candidates.has(ldId) || candidates.has(ldPid)) {
        state.lastDetail = null;
      }
    }
  }

  function navigate(route) {
    const cur = currentRoute();
    if (
      cur &&
      cur.view === route.view &&
      (cur.browseId || '') === (route.browseId || '') &&
      (cur.params || '') === (route.params || '') &&
      (cur.query || '') === (route.query || '')
    ) {
      const keepScroll = cur._scrollTop || 0;
      state.navStack[state.navIndex] = Object.assign({}, route, { _scrollTop: keepScroll });
      pendingScrollRestore = null;
      renderRoute();
      return;
    }
    saveCurrentScroll();
    const nextEntry = Object.assign({}, route, { _scrollTop: 0 });
    state.navStack = state.navStack.slice(0, state.navIndex + 1);
    state.navStack.push(nextEntry);
    state.navIndex = state.navStack.length - 1;
    pendingScrollRestore = 0;
    renderRoute();
  }

  function goBack() {
    if (state.navIndex <= 0) return;
    saveCurrentScroll();
    state.navIndex--;
    pendingScrollRestore = state.navStack[state.navIndex]?._scrollTop || 0;
    renderRoute();
  }

  function goForward() {
    if (state.navIndex >= state.navStack.length - 1) return;
    saveCurrentScroll();
    state.navIndex++;
    pendingScrollRestore = state.navStack[state.navIndex]?._scrollTop || 0;
    renderRoute();
  }

  function updateNavChrome() {
    const r = currentRoute();
    Object.entries(navBtns).forEach(([k, b]) => b.classList.toggle('on', r.view === k));
    backBtn.disabled = state.navIndex <= 0;
    fwdBtn.disabled = state.navIndex >= state.navStack.length - 1;
    if (searchPillTextEl && searchPillBtn) {
      if (r.view === 'search' && r.query) {
        searchPillTextEl.textContent = r.query;
        searchPillBtn.classList.add('has-query');
      } else {
        searchPillTextEl.textContent = trText('Şarkı, sanatçı, albüm veya podcast ara');
        searchPillBtn.classList.remove('has-query');
      }
    }
  }

  function renderLoading() {
    mainScroll.replaceChildren(
      h('div', { style: { paddingTop: '14px' } },
        h('div', { class: 's-skel', style: { width: '210px', height: '34px', marginBottom: '20px' } }),
        h('div', { class: 's-quick-grid' },
          ...Array.from({ length: 8 }, () => h('div', { class: 's-skel', style: { height: '64px' } }))
        ),
        h('div', { class: 's-skel', style: { width: '180px', height: '24px', marginTop: '34px', marginBottom: '14px' } }),
        h('div', { class: 's-card-grid' },
          ...Array.from({ length: 4 }, () => h('div', { class: 's-skel', style: { aspectRatio: '1/1' } }))
        )
      )
    );
  }

  async function renderRoute() {
    const routeReqId = ++routeFetchSeq;
    updateNavChrome();
    const r = currentRoute();
    if (pendingScrollRestore !== null) {
      mainScroll.scrollTop = pendingScrollRestore;
      topbarEl?.classList.toggle('scrolled', pendingScrollRestore > 20);
    }

    if (r.view === 'home') {
      const moodKey = state.activeMood === '__work__'
        ? `__work__:${state.workSubFilter}`
        : (state.activeMood || '__all__');
      if (r.force) state.moodCache.delete(moodKey);
      if (!state.homeData || r.force) {
        if (state.moodCache.has(moodKey)) {
          state.homeData = state.moodCache.get(moodKey);
        } else {
          const reqId = ++homeFetchSeq;
          const existingHome = mainScroll.querySelector('.s-home-root');
          if (existingHome && !r.force) {
            // Başlık ve tür çubuğunu yerinde tut — yalnızca alt içerik alanını yumuşakça güncelle
            updateHomeHeaderAndDockInPlace();
            const bodyEl = existingHome.querySelector('.s-home-body');
            if (bodyEl) bodyEl.classList.add('loading');
          } else {
            renderLoading();
          }
          try {
            if (!state.baseChips.length && state.activeMood) {
              const baseHome = await window.__ytmAPI.fetchHome().catch(() => null);
              if (reqId !== homeFetchSeq || routeReqId !== routeFetchSeq) return;
              if (baseHome?.chips?.length) state.baseChips = baseHome.chips;
              if (baseHome) state.moodCache.set('__all__', baseHome);
            }
            let fetchedHome;
            if (state.activeMood === '__work__') {
              const focusChip = state.baseChips.find((c) => /^(focus|odak)$/i.test(c.title.trim()));
              fetchedHome = await window.__ytmAPI.fetchWorkInstrumental(
                state.baseChips,
                focusChip?.params || '',
                state.workSubFilter
              );
            } else if (moodKey === '__sleep__') {
              const sleepChip = state.baseChips.find((c) => /^(sleep|uyku)$/i.test(c.title.trim()));
              fetchedHome = sleepChip?.params
                ? await window.__ytmAPI.fetchHome(sleepChip.params)
                : await window.__ytmAPI.fetchSleepFallback(state.baseChips);
            } else {
              fetchedHome = await window.__ytmAPI.fetchHome(state.activeMood || undefined);
              if (!state.activeMood && fetchedHome.chips?.length) {
                state.baseChips = fetchedHome.chips;
              }
            }
            if (reqId !== homeFetchSeq || routeReqId !== routeFetchSeq) return; // Daha yeni bir tür/rota seçildiyse eski yanıtı yoksay
            state.homeData = fetchedHome;
            state.moodCache.set(moodKey, state.homeData);

            // Ana sayfadaki "From your library / Kitaplığından" rafındaki listeleri sol Kitaplık'ta da göster
            const libShelf = state.homeData.shelves.find((s) => /library|kitapl/i.test(s.title));
            if (libShelf?.items?.length) {
              const existing = new Set(state.library.map((x) => (x.nav?.browseId || x.title).toLowerCase()));
              let added = false;
              for (const it of libShelf.items) {
                const key = (it.nav?.browseId || it.title).toLowerCase();
                if (!existing.has(key)) {
                  existing.add(key);
                  state.library.push(Object.assign({}, it, { category: it.isRound ? 'artists' : 'playlists' }));
                  added = true;
                }
              }
              if (added) renderLibrary();
            }
          } catch (e) {
            if (reqId !== homeFetchSeq || routeReqId !== routeFetchSeq) return;
            const bodyEl = mainScroll.querySelector('.s-home-body');
            if (bodyEl) {
              bodyEl.classList.remove('loading');
              bodyEl.replaceChildren(h('div', { class: 's-muted', style: { padding: '40px 0' } }, trText('Ana sayfa yüklenemedi. Yenilemeyi dene (⌘R).')));
            } else {
              mainScroll.replaceChildren(h('div', { class: 's-muted', style: { padding: '40px 0' } }, trText('Ana sayfa yüklenemedi. Yenilemeyi dene (⌘R).')));
            }
            return;
          }
        }
      }
      renderHomeView();
      applyPendingScrollRestore();
      maybeAutoPlayOnLaunch();
    } else if (r.view === 'explore') {
      if (!r.force && state.exploreData) {
        renderExplorePage(state.exploreData);
        applyPendingScrollRestore();
        return;
      }
      renderLoading();
      try {
        const data = await window.__ytmAPI.fetchExplore();
        if (routeReqId !== routeFetchSeq) return;
        state.exploreData = data;
        renderExplorePage(data);
        applyPendingScrollRestore();
      } catch (e) {
        if (routeReqId !== routeFetchSeq) return;
        mainScroll.replaceChildren(h('div', { class: 's-muted', style: { padding: '40px 0' } }, trText('Keşfet yüklenemedi.')));
      }
    } else if (r.view === 'new') {
      const tabKey = state.newTab || 'all';
      if (r.force) state.newCache.delete(tabKey);
      if (state.newCache.has(tabKey)) {
        renderNewReleasesPage(state.newCache.get(tabKey));
        applyPendingScrollRestore();
      } else {
        const existingNew = mainScroll.querySelector('.s-new-root');
        if (existingNew && !r.force) {
          existingNew.querySelectorAll('.s-moods .s-chip').forEach((btn) => {
            btn.classList.toggle('on', btn.dataset.newTab === tabKey);
          });
          const bodyEl = existingNew.querySelector('.s-new-body');
          if (bodyEl) bodyEl.classList.add('loading');
        } else {
          renderLoading();
        }
        try {
          const data = await window.__ytmAPI.fetchNewReleases(tabKey);
          if (routeReqId !== routeFetchSeq) return;
          state.newCache.set(tabKey, data);
          renderNewReleasesPage(data);
          applyPendingScrollRestore();
        } catch (e) {
          if (routeReqId !== routeFetchSeq) return;
          const bodyEl = mainScroll.querySelector('.s-new-body');
          if (bodyEl) {
            bodyEl.classList.remove('loading');
            bodyEl.replaceChildren(h('div', { class: 's-muted', style: { padding: '40px 0' } }, trText('Yeni çıkanlar yüklenemedi.')));
          } else {
            mainScroll.replaceChildren(h('div', { class: 's-muted', style: { padding: '40px 0' } }, trText('Yeni çıkanlar yüklenemedi.')));
          }
        }
      }
    } else if (r.view === 'history') {
      if (!r.force && state.historyRemote) {
        renderHistoryPage(state.historyRemote);
        applyPendingScrollRestore();
        return;
      }
      const existingHistBody = mainScroll.querySelector('.s-history-root .s-history-body');
      if (existingHistBody) {
        existingHistBody.classList.add('loading');
      } else {
        renderLoading();
      }
      try {
        const remote = await window.__ytmAPI.fetchHistory();
        if (routeReqId !== routeFetchSeq) return;
        state.historyRemote = remote;
        renderHistoryPage(remote);
        applyPendingScrollRestore();
      } catch (e) {
        if (routeReqId !== routeFetchSeq) return;
        if (!state.historyRemote) state.historyRemote = { shelves: [] };
        renderHistoryPage(state.historyRemote);
        applyPendingScrollRestore();
      }
    } else if (r.view === 'stats') {
      window.__ytmExtras?.renderStatsPage(mainScroll);
      applyPendingScrollRestore();
    } else if (r.view === 'detail') {
      const cacheKey = `${r.browseId || ''}|${r.params || ''}`;
      if (!r.force && state.detailCache.has(cacheKey)) {
        const cached = state.detailCache.get(cacheKey);
        state.lastDetail = cached;
        if (cached.isArtist && window.__ytmExtras) {
          window.__ytmExtras.renderArtistPage(cached, mainScroll);
        } else {
          renderDetailView(cached);
        }
        applyPendingScrollRestore();
        return;
      }
      renderLoading();
      try {
        const detail = await window.__ytmAPI.fetchBrowseDetail(r.browseId, r.params);
        if (routeReqId !== routeFetchSeq) return;
        state.detailCache.set(cacheKey, detail);
        state.lastDetail = detail;
        if (detail.isArtist && window.__ytmExtras) {
          window.__ytmExtras.renderArtistPage(detail, mainScroll);
        } else {
          renderDetailView(detail);
        }
        applyPendingScrollRestore();
      } catch (e) {
        if (routeReqId !== routeFetchSeq) return;
        mainScroll.replaceChildren(h('div', { class: 's-muted', style: { padding: '40px 0' } }, trText('İçerik yüklenemedi.')));
      }
    } else if (r.view === 'search') {
      if (!r.force && state.lastSearchRes && state.lastSearchRes.query === r.query) {
        renderSearchView(state.lastSearchRes);
        applyPendingScrollRestore();
        return;
      }
      renderLoading();
      try {
        const res = await window.__ytmAPI.fetchSearch(r.query);
        if (routeReqId !== routeFetchSeq) return;
        state.lastSearchRes = res;
        renderSearchView(res);
        applyPendingScrollRestore();
      } catch (e) {
        if (routeReqId !== routeFetchSeq) return;
        mainScroll.replaceChildren(h('div', { class: 's-muted', style: { padding: '40px 0' } }, trText('Arama sonucu alınamadı.')));
      }
    }
  }

  // ---------- Sanatçı açma & mekanik oynatıcı yardımcıları ----------
  function isHardwareTransportSkin() {
    const sk = shell?.getAttribute('data-skin') || '';
    return sk === 'sony-walkman' || sk === 'analog-deck' || sk === 'retro-winamp';
  }

  function syncTransportButtonsUI(playing) {
    if (!pPlayBtn || !pPauseBtn) return;
    const hw = isHardwareTransportSkin();
    if (hw) {
      // Mekanik cihazlarda ▶ (Play) ve II (Pause) iki ayrı fiziksel tuştur:
      // Çalarken ▶ basılı/ışıklı durur; duraklatılınca II basılı kalır.
      const iconKey = 'hw:play';
      if (lastRenderedPlayIcon !== iconKey) {
        lastRenderedPlayIcon = iconKey;
        pPlayBtn.replaceChildren(icon('play', 17));
      }
      pPlayBtn.classList.toggle('latched', !!playing);
      pPlayBtn.title = trText('Oynat (⌘P)');
      const hasTrack = !!(state.nowPlaying.title || state.nowPlaying.videoId);
      pPauseBtn.classList.toggle('latched', !playing && hasTrack);
    } else {
      pPlayBtn.classList.remove('latched');
      pPauseBtn.classList.remove('latched');
      const iconName = playing ? 'pause' : 'play';
      const iconKey = `std:${iconName}`;
      if (lastRenderedPlayIcon !== iconKey) {
        lastRenderedPlayIcon = iconKey;
        pPlayBtn.replaceChildren(icon(iconName, 18));
      }
      pPlayBtn.title = trText('Oynat / Duraklat (⌘P)');
    }
  }

  function extractCleanArtistName(rawText) {
    if (!rawText) return '';
    const METRIC = /(\d+\s*(m|k|b|mn|bin)?\s*(views|plays|görüntüleme|dinlenme|monthly|aylık|subscribers|abone))|(^\d+:\d+$)/i;
    const parts = String(rawText).split('•').map((p) => p.trim()).filter(Boolean);
    for (const part of parts) {
      if (NON_ARTIST.test(part) || METRIC.test(part)) continue;
      // Birden fazla sanatçı varsa ("Derya Uluğ & Asil Gök") ana sanatçıyı veya tam ismi temiz al
      const primary = part.split(/\s*(?:,|&|\bfeat\.?\b|\bft\.?\b)\s*/i)[0]?.trim() || part;
      if (primary && !NON_ARTIST.test(primary)) {
        return primary;
      }
    }
    return '';
  }

  async function openArtist(artistName, artistBrowseId) {
    const validBrowseId = (artistBrowseId && (artistBrowseId.startsWith('UC') || artistBrowseId.startsWith('MPLA')))
      ? artistBrowseId
      : '';
    let clean = '';
    if (!validBrowseId) {
      const rawTrim = String(artistName || '').trim();
      if (NON_ARTIST.test(rawTrim)) return;
      clean = extractCleanArtistName(artistName);
      if (!clean) return;
    }
    window.__ytmExtras?.toggleImmersive?.(false);
    if (state.layoutStage === 'deck') {
      setLayoutStage(prevNonDeckStage || 'full', true);
    }
    if (validBrowseId) {
      navigate({ view: 'detail', browseId: validBrowseId });
      return;
    }
    const cacheKey = clean.toLocaleLowerCase('tr');
    if (artistIdCache.has(cacheKey)) {
      navigate({ view: 'detail', browseId: artistIdCache.get(cacheKey) });
      return;
    }
    window.__ytmExtras?.showToast?.(`${clean} sayfası açılıyor…`);
    try {
      const res = await window.__ytmAPI.fetchSearch(clean);
      const top = res.topResult;
      const topId = top?.nav?.browseId || top?.artistBrowseId || '';
      if (topId.startsWith('UC')) {
        artistIdCache.set(cacheKey, topId);
        navigate({ view: 'detail', browseId: topId });
        return;
      }
      for (const s of res.shelves || []) {
        for (const it of s.items || []) {
          const bid = (it.isRound && it.nav?.browseId) ? it.nav.browseId : (it.artistBrowseId || '');
          if (bid && bid.startsWith('UC')) {
            artistIdCache.set(cacheKey, bid);
            navigate({ view: 'detail', browseId: bid });
            return;
          }
        }
      }
      navigate({ view: 'search', query: clean });
    } catch (e) {
      navigate({ view: 'search', query: clean });
    }
  }

  function renderSubtitleWithArtist(subtitleText, item) {
    if (!subtitleText) return null;
    if (item?.isRound) return raw(subtitleText);
    const rawExplicit = String(item?.artistName || item?.artist || '').trim();
    const explicitName = (rawExplicit && !NON_ARTIST.test(rawExplicit))
      ? (extractCleanArtistName(rawExplicit) || rawExplicit)
      : '';
    const candidate = explicitName || extractCleanArtistName(subtitleText);
    if (!candidate || NON_ARTIST.test(candidate.trim())) return raw(subtitleText);

    const idx = subtitleText.indexOf(candidate);
    const linkEl = h('span', {
      class: 's-artist-link',
      title: `${candidate} sanatçı sayfasına git`,
      onClick: (e) => {
        e.stopPropagation();
        openArtist(candidate, item?.artistBrowseId || '');
      }
    }, raw(candidate));

    if (idx < 0) return raw(subtitleText);
    const before = subtitleText.slice(0, idx);
    const after = subtitleText.slice(idx + candidate.length);
    return [before ? raw(before) : null, linkEl, after ? raw(after) : null];
  }

  // ---------- Öğe eylemleri ----------
  function openOrPlay(item, preferPlay) {
    if (!item) return;
    if (preferPlay && item.play) {
      state.nowPlaying.contextLabel = item.title || 'Yoopla';
      window.__ytmAPI.playEndpoint(item.play);
      return;
    }
    if (item.nav?.type === 'browse' && item.nav.browseId) {
      navigate({ view: 'detail', browseId: item.nav.browseId, params: item.nav.params || '' });
      return;
    }
    if (item.play) {
      state.nowPlaying.contextLabel = item.title || 'Yoopla';
      window.__ytmAPI.playEndpoint(item.play);
    }
  }

  // ---------- Görünüm renderlayıcıları ----------
  function isItemActiveNow(item) {
    if (!item) return false;
    const np = state.nowPlaying;
    const itemVid = item.videoId || item.play?.videoId || '';
    const itemPid = item.playlistId || item.play?.playlistId || (item.nav?.browseId?.startsWith('VL') ? item.nav.browseId.slice(2) : '');
    if (itemVid && np.videoId && itemVid === np.videoId) return true;
    if (itemPid && np.playlistId && itemPid === np.playlistId) return true;
    if (!itemVid && !itemPid && item.title && np.contextLabel && np.contextLabel !== 'Yoopla' && item.title === np.contextLabel) return true;
    return false;
  }

  function syncActiveLibraryRows() {
    if (!libListEl) return;
    const rows = libListEl.querySelectorAll('.s-lib-row');
    if (!rows.length) return;
    const np = state.nowPlaying;
    rows.forEach((row) => {
      const rVid = row.dataset.videoId || '';
      const rPid = row.dataset.playlistId || '';
      const rTitle = row.dataset.ctxTitle || '';
      const matchVid = !!(rVid && np.videoId && rVid === np.videoId);
      const matchPid = !!(rPid && np.playlistId && rPid === np.playlistId);
      const matchCtx = !!(!rVid && !rPid && rTitle && np.contextLabel && np.contextLabel !== 'Yoopla' && rTitle === np.contextLabel);
      const shouldBeActive = matchVid || matchPid || matchCtx;
      const wasActive = row.classList.contains('active');
      if (wasActive === shouldBeActive) return;
      row.classList.toggle('active', shouldBeActive);
      const existingEq = row.querySelector('.s-eq');
      if (shouldBeActive && !existingEq) {
        row.appendChild(makeEq());
      } else if (!shouldBeActive && existingEq) {
        existingEq.remove();
      }
    });
  }

  function makeCard(item) {
    const fab = h('button', {
      class: 's-play-fab',
      title: 'Oynat',
      onClick: (e) => { e.stopPropagation(); openOrPlay(item, true); }
    }, icon('play', 18));

    const isAct = isItemActiveNow(item);
    return h('div', {
      class: 's-card' + (item.isRound ? ' round-text' : '') + (isAct ? ' active' : ''),
      dataset: {
        ctxTitle: item.title || '',
        playlistId: item.playlistId || '',
        videoId: item.videoId || ''
      },
      onContextmenu: (e) => window.__ytmExtras?.openContextMenu(e, item),
      onClick: () => item.onClickCustom ? item.onClickCustom() : openOrPlay(item, false)
    },
      h('div', { class: 's-card-art-wrap' + (item.isRound ? ' round' : '') },
        item.thumb ? h('img', { src: item.thumb, alt: '', loading: 'lazy' }) : null,
        !item.isRound
          ? h('div', { class: 's-media-fx', 'aria-hidden': 'true' },
              h('i', { class: 's-fx-a' }),
              h('i', { class: 's-fx-b' }),
              h('span', { class: 's-fx-tag' }, raw(item.title || 'C-60'))
            )
          : null,
        item.play ? fab : null
      ),
      h('div', { class: 's-card-title s-trunc' }, raw(item.title)),
      item.subtitle ? h('div', { class: 's-card-sub s-clamp2' }, renderSubtitleWithArtist(item.subtitle, item)) : null
    );
  }

  function syncActiveTrackRows(vid, title) {
    if (!mainScroll) return;
    const rows = [...mainScroll.querySelectorAll('.s-track-row[data-video-id], .s-track-row[data-track-title]')];
    if (!rows.length) return;
    const normTitle = String(title || '').trim().toLocaleLowerCase('tr');
    const hasExactVid = !!(vid && rows.some((el) => el.dataset.videoId === vid));
    for (const el of rows) {
      const shouldBeActive = hasExactVid
        ? (el.dataset.videoId === vid)
        : !!(normTitle && el.dataset.trackTitle === normTitle);
      const wasActive = el.classList.contains('active');
      if (wasActive === shouldBeActive) continue;
      el.classList.toggle('active', shouldBeActive);
      const idxEl = el.querySelector('.s-tr-idx');
      if (idxEl) {
        if (shouldBeActive) {
          idxEl.replaceChildren(makeEq());
        } else {
          idxEl.textContent = el.dataset.rowIdx || '';
        }
      }
    }
  }

  function makeTrackRow(item, idx, opts = {}) {
    const rowVid = item.videoId || item.play?.videoId || '';
    const normTitle = String(item.title || '').trim().toLocaleLowerCase('tr');
    const curTitle = String(state.nowPlaying.title || '').trim().toLocaleLowerCase('tr');
    const isActive = Boolean(
      (rowVid && rowVid === state.nowPlaying.videoId) ||
      (!rowVid && normTitle && normTitle === curTitle)
    );
    return h('div', {
      class: 's-track-row' + (isActive ? ' active' : ''),
      dataset: {
        videoId: rowVid,
        trackTitle: normTitle,
        rowIdx: idx != null ? String(idx + 1) : ''
      },
      onContextmenu: (e) => window.__ytmExtras?.openContextMenu(e, item, opts),
      onClick: () => {
        syncActiveTrackRows(rowVid, item.title);
        openOrPlay(item, true);
      }
    },
      idx != null ? h('span', { class: 's-tr-idx' }, isActive ? makeEq() : String(idx + 1)) : null,
      item.thumb ? h('img', {
        class: 's-tr-art',
        src: smallThumb(item.thumb),
        alt: '',
        loading: 'lazy',
        decoding: 'async',
        style: { objectFit: 'cover' }
      }) : null,
      h('div', { class: 's-tr-meta' },
        h('div', { class: 's-tr-title s-trunc' }, raw(item.title)),
        item.subtitle ? h('div', { class: 's-tr-sub s-trunc' }, renderSubtitleWithArtist(item.subtitle, item)) : null
      ),
      item.duration ? h('span', { class: 's-tr-dur' }, raw(item.duration)) : null,
      h('button', {
        class: 's-row-more',
        title: 'Seçenekler',
        onClick: (e) => window.__ytmExtras?.openContextMenu(e, item, opts)
      }, icon('more', 15))
    );
  }

  function makeShelfSection(shelf, maxCards = 8) {
    const isTracks = shelf.layout === 'tracks';
    const initialLimit = isTracks ? Math.max(8, maxCards) : maxCards;
    let expanded = false;
    const totalCount = (shelf.items || []).length;
    const canExpandInline = !shelf.moreNav?.browseId && totalCount > initialLimit;

    const bodyHost = h('div');
    let toggleBtn = null;

    const renderItems = () => {
      const visible = expanded ? shelf.items : shelf.items.slice(0, initialLimit);
      const grid = isTracks
        ? h('div', { class: 's-track-grid' }, ...visible.map((it) => makeTrackRow(it, null)))
        : h('div', { class: 's-card-grid' }, ...visible.map(makeCard));
      bodyHost.replaceChildren(grid);
      if (toggleBtn) {
        toggleBtn.textContent = trText(expanded ? 'Daha az göster' : `Tümünü göster (${totalCount})`);
      }
    };

    if (canExpandInline) {
      toggleBtn = h('button', {
        class: 's-sec-more',
        onClick: () => {
          expanded = !expanded;
          renderItems();
        }
      }, `Tümünü göster (${totalCount})`);
    } else if (shelf.moreNav?.browseId) {
      toggleBtn = h('button', {
        class: 's-sec-more',
        onClick: () => navigate({ view: 'detail', browseId: shelf.moreNav.browseId, params: shelf.moreNav.params || '' })
      }, 'Tümünü gör');
    }

    renderItems();

    return h('section', { class: 's-section' },
      h('div', { class: 's-sec-head' },
        h('div', null,
          shelf.strapline ? h('div', { class: 's-sec-kicker' }, raw(shelf.strapline)) : null,
          h('h2', { class: 's-sec-title' }, raw(shelf.title))
        ),
        toggleBtn
      ),
      bodyHost
    );
  }

  function makeScrollStrip(className, children) {
    const scroller = h('div', { class: className }, ...children);
    const prevBtn = h('button', {
      class: 's-strip-arrow prev',
      type: 'button',
      title: 'Sola kaydır',
      'aria-label': 'Sola kaydır',
      onClick: () => scroller.scrollBy({ left: -240, behavior: 'smooth' })
    }, '‹');
    const nextBtn = h('button', {
      class: 's-strip-arrow next',
      type: 'button',
      title: 'Sağa kaydır',
      'aria-label': 'Sağa kaydır',
      onClick: () => scroller.scrollBy({ left: 240, behavior: 'smooth' })
    }, '›');
    const shell = h('div', { class: 's-strip-shell' }, prevBtn, scroller, nextBtn);

    const sync = () => {
      const max = scroller.scrollWidth - scroller.clientWidth;
      const hasL = scroller.scrollLeft > 4;
      const hasR = max - scroller.scrollLeft > 4;
      shell.classList.toggle('has-left', hasL);
      shell.classList.toggle('has-right', hasR);
    };
    scroller.addEventListener('scroll', sync, { passive: true });
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(sync);
      ro.observe(scroller);
    }
    requestAnimationFrame(() => {
      const activeEl = scroller.querySelector('.on');
      if (activeEl && activeEl.offsetLeft + activeEl.offsetWidth > scroller.clientWidth - 24) {
        activeEl.scrollIntoView({ inline: 'nearest', block: 'nearest' });
      }
      sync();
    });
    return shell;
  }

  function getHomeHeading() {
    const g = greeting();
    if (state.activeMood === '__work__') {
      return {
        title: 'Work',
        sub: 'Sözsüz enstrümantal • Chill Lounge, Jazz, Lo-Fi, Piyano ve Focus'
      };
    }
    if (state.activeMood === '__sleep__') {
      return {
        title: 'Sleep',
        sub: 'Uyku ve dinlenme için sakin, sözsüz akışlar'
      };
    }
    const matchedChip = (state.baseChips || []).find((c) => c.params && c.params === state.activeMood);
    if (matchedChip && matchedChip.title) {
      return {
        title: raw(matchedChip.title),
        sub: g.sub
      };
    }
    return { title: g.t, sub: g.sub };
  }

  function buildWorkSubRow() {
    if (state.activeMood !== '__work__') return null;
    const strictOn = !!window.__ytmExtras?.ext?.strictInstrumental;
    return h('div', { class: 's-work-bar' },
      makeScrollStrip('s-submoods', [
        ['all', 'Hepsi'],
        ['chill', 'Chill Lounge'],
        ['jazz', 'Jazz'],
        ['lofi', 'Lo-Fi'],
        ['piano', 'Piyano & Klasik'],
        ['ambient', 'Ambient'],
        ['focus', 'Focus']
      ].map(([id, lbl]) => h('button', {
        class: 's-subchip' + (state.workSubFilter === id ? ' on' : ''),
        dataset: { workSub: id },
        onClick: () => selectWorkSub(id)
      }, lbl))),
      h('span', { class: 's-work-div', 'aria-hidden': 'true' }),
      h('button', {
        class: 's-strict-toggle' + (strictOn ? ' on' : ''),
        type: 'button',
        role: 'switch',
        'aria-checked': strictOn ? 'true' : 'false',
        title: 'Sözlü şarkıları gizler ve çalarsa otomatik atlar',
        onClick: () => window.__ytmExtras?.toggleStrictInstrumental()
      },
        h('span', { class: 's-strict-lbl' }, 'Sözsüz'),
        h('span', { class: 's-sw-track' }, h('span', { class: 's-sw-knob' }))
      )
    );
  }

  function updateHomeHeaderAndDockInPlace() {
    const root = mainScroll.querySelector('.s-home-root');
    if (!root) return false;
    const hd = getHomeHeading();
    const h1 = root.querySelector('.s-greet h1');
    const p = root.querySelector('.s-greet p');
    if (h1) h1.textContent = (hd.title && hd.title.__raw) ? hd.title.value : trText(hd.title);
    if (p) p.textContent = trText(hd.sub);

    const dock = root.querySelector('.s-filter-dock');
    if (dock) {
      dock.querySelectorAll('.s-moods .s-chip').forEach((btn) => {
        const key = btn.dataset.moodKey || '';
        btn.classList.toggle('on', key === (state.activeMood || ''));
      });
      const existingSub = dock.querySelector('.s-work-bar');
      if (state.activeMood === '__work__') {
        if (existingSub) {
          existingSub.querySelectorAll('.s-subchip').forEach((b) => {
            b.classList.toggle('on', b.dataset.workSub === state.workSubFilter);
          });
          const strictOn = !!window.__ytmExtras?.ext?.strictInstrumental;
          const sw = existingSub.querySelector('.s-strict-toggle');
          if (sw) {
            sw.classList.toggle('on', strictOn);
            sw.setAttribute('aria-checked', strictOn ? 'true' : 'false');
          }
        } else {
          const nextSub = buildWorkSubRow();
          if (nextSub) dock.appendChild(nextSub);
        }
        dock.classList.add('has-sub');
      } else {
        if (existingSub) existingSub.remove();
        dock.classList.remove('has-sub');
      }
    }
    return true;
  }

  function renderHomeView() {
    const d = state.homeData;
    if (!d) return;
    const hd = getHomeHeading();

    const isWork = state.activeMood === '__work__';
    const filterFn = (arr) => (isWork && window.__ytmExtras) ? window.__ytmExtras.filterInstrumentalItems(arr) : arr;
    const quickItems = filterFn(d.quick || []);

    const quickGrid = quickItems.length
      ? h('section', { class: 's-quick-grid' },
          ...quickItems.map((it) => {
            const isAct = isItemActiveNow(it);
            return h('div', {
              class: 's-tile' + (isAct ? ' active' : ''),
              dataset: {
                ctxTitle: it.title || '',
                playlistId: it.playlistId || '',
                videoId: it.videoId || ''
              },
              onContextmenu: (e) => window.__ytmExtras?.openContextMenu(e, it),
              onClick: () => openOrPlay(it, true)
            },
              h('div', { class: 's-tile-media' },
                h('img', { src: it.thumb, alt: '', loading: 'lazy' }),
                h('i', { class: 's-tile-fx', 'aria-hidden': 'true' })
              ),
              h('div', { class: 's-tile-title s-clamp2' }, raw(it.title)),
              isAct && state.nowPlaying.playing
                ? h('span', { style: { position: 'absolute', right: '14px', zIndex: 4 } }, makeEq())
                : h('button', {
                    class: 's-play-fab',
                    title: 'Oynat',
                    onClick: (e) => { e.stopPropagation(); openOrPlay(it, true); }
                  }, icon('play', 16))
            );
          })
        )
      : null;

    const filteredShelves = d.shelves
      .map((s) => Object.assign({}, s, { items: filterFn(s.items || []) }))
      .filter((s) => s.items.length > 0);
    const cardShelves = filteredShelves.filter((s) => s.layout === 'cards');
    const trackShelves = filteredShelves.filter((s) => s.layout === 'tracks');
    const ordered = [...cardShelves.slice(0, 2), ...trackShelves.slice(0, 1), ...cardShelves.slice(2), ...trackShelves.slice(1)];
    const shelfMax = (state.activeMood === '__work__' || state.activeMood === '__sleep__') ? 8 : 4;
    const bodyChildren = [quickGrid, ...ordered.map((s) => makeShelfSection(s, shelfMax))].filter(Boolean);
    if (!bodyChildren.length) {
      const strictEmpty = isWork && !!window.__ytmExtras?.ext?.strictInstrumental;
      bodyChildren.push(
        h('div', { class: 's-muted', style: { padding: '40px 0', fontSize: '13.5px' } },
          strictEmpty
            ? L(
                'Sadece Sözsüz filtresi bu bölümdeki tüm içerikleri gizledi. Filtreyi kapatabilir veya başka bir alt kategori seçebilirsin.',
                'The Instrumental-Only filter hid all items in this section. Try turning it off or selecting another subcategory.'
              )
            : L('Bu bölümde gösterilecek içerik bulunamadı.', 'No items to show in this section.')
        )
      );
    }

    // Eğer Ana Sayfa kabuğu zaten ekrandaysa başlık + tür çubuğunu bozmadan SADECE alt gövdeyi güncelle
    const existingRoot = mainScroll.querySelector('.s-home-root');
    const existingBody = existingRoot?.querySelector('.s-home-body');
    const allChips = state.baseChips.length ? state.baseChips : (d.chips || []);
    const otherChips = allChips.filter((c) => !/^(sleep|uyku|work|focus|odak)$/i.test(c.title.trim()));
    const chipSig = otherChips.map((c) => c.params || c.title).join('|');
    const curLang = window.__yooplaI18n?.getLang?.() || 'tr';

    if (
      existingRoot &&
      existingBody &&
      existingRoot.dataset.chipSig === chipSig &&
      existingRoot.dataset.lang === curLang
    ) {
      updateHomeHeaderAndDockInPlace();
      existingBody.classList.remove('loading');
      existingBody.replaceChildren(...bodyChildren);
      return;
    }

    const moodsRow = makeScrollStrip('s-moods', [
      h('button', {
        class: 's-chip' + (!state.activeMood ? ' on' : ''),
        dataset: { moodKey: '' },
        onClick: () => selectMood('')
      }, 'Tümü'),
      h('button', {
        class: 's-chip' + (state.activeMood === '__work__' ? ' on' : ''),
        dataset: { moodKey: '__work__' },
        title: 'Sözsüz çalışma müzikleri (enstrümantal)',
        onClick: () => selectMood(state.activeMood === '__work__' ? '' : '__work__')
      }, 'Work'),
      h('button', {
        class: 's-chip' + (state.activeMood === '__sleep__' ? ' on' : ''),
        dataset: { moodKey: '__sleep__' },
        title: 'Uyku ve dinlenme müzikleri',
        onClick: () => selectMood(state.activeMood === '__sleep__' ? '' : '__sleep__')
      }, 'Sleep'),
      ...otherChips.map((c) => h('button', {
        class: 's-chip' + (state.activeMood === c.params ? ' on' : ''),
        dataset: { moodKey: c.params || '' },
        onClick: () => selectMood(state.activeMood === c.params ? '' : c.params)
      }, raw(c.title)))
    ]);

    const workSubRow = buildWorkSubRow();
    const filterDock = h('div', { class: 's-filter-dock' + (workSubRow ? ' has-sub' : '') },
      moodsRow,
      workSubRow
    );

    const homeRoot = h('div', {
      class: 's-home-root',
      dataset: { chipSig, lang: curLang }
    },
      h('section', { class: 's-greet' }, h('h1', null, hd.title), h('p', null, hd.sub)),
      filterDock,
      h('div', { class: 's-home-body' }, ...bodyChildren)
    );

    mainScroll.replaceChildren(homeRoot);
  }

  async function selectWorkSub(id) {
    if (state.workSubFilter === id) return;
    state.workSubFilter = id;
    state.homeData = null;
    renderRoute();
  }

  async function selectMood(params) {
    state.activeMood = params;
    state.homeData = null;
    renderRoute();
  }

  function renderExplorePage(data) {
    const genreSections = (data.genreGroups || []).map((grp) =>
      h('section', { class: 's-section' },
        h('div', { class: 's-sec-head' }, h('h2', { class: 's-sec-title' }, raw(grp.title))),
        h('div', { class: 's-genre-grid' },
          ...grp.items.map((it) => h('button', {
            class: 's-genre-pill s-trunc',
            style: { borderLeftColor: it.color },
            onClick: () => navigate({ view: 'detail', browseId: it.nav.browseId, params: it.nav.params || '' })
          }, raw(it.title)))
        )
      )
    );
    const shelfSections = (data.shelves || []).map((s) => makeShelfSection(s, 8));
    const emptyNode = (!genreSections.length && !shelfSections.length)
      ? h('div', { class: 's-muted', style: { padding: '40px 0', fontSize: '13.5px' } },
          L('Keşfet sayfasında şu an gösterilecek içerik yok.', 'No content available in Explore right now.'))
      : null;
    mainScroll.replaceChildren(
      ...[
        h('section', { class: 's-greet' }, h('h1', null, 'Keşfet'), h('p', null, 'Türler, ruh halleri (Chill, Jazz, Klasik…) ve yeni listeler')),
        ...genreSections,
        ...shelfSections,
        emptyNode
      ].filter(Boolean)
    );
  }

  function renderNewReleasesPage(data) {
    const tabKey = state.newTab || 'all';
    const curLang = window.__yooplaI18n?.getLang?.() || 'tr';
    const maxCards = data.maxCards || 8;
    const shelfSections = (data.shelves || []).map((s) => makeShelfSection(s, maxCards));
    const bodyNodes = shelfSections.length
      ? shelfSections
      : [h('div', { class: 's-muted', style: { padding: '40px 0', fontSize: '13.5px' } },
          L('Bu sekmede şu an gösterilecek yeni içerik yok.', 'No releases to show in this tab right now.'))];

    const existingRoot = mainScroll.querySelector('.s-new-root');
    const existingBody = existingRoot?.querySelector('.s-new-body');
    if (existingRoot && existingBody && existingRoot.dataset.lang === curLang) {
      existingRoot.querySelectorAll('.s-moods .s-chip').forEach((btn) => {
        btn.classList.toggle('on', btn.dataset.newTab === tabKey);
      });
      existingBody.classList.remove('loading');
      existingBody.replaceChildren(...bodyNodes);
      return;
    }

    const tabsRow = h('div', { class: 's-moods' },
      ...[
        ['all', 'Tümü'],
        ['albums', 'Son Çıkan Albümler'],
        ['popular', 'Popüler Albümler'],
        ['charts', 'Listeler (Charts)']
      ].map(([id, lbl]) => h('button', {
        class: 's-chip' + (tabKey === id ? ' on' : ''),
        dataset: { newTab: id },
        onClick: () => {
          if (state.newTab === id) return;
          state.newTab = id;
          renderRoute();
        }
      }, lbl))
    );

    mainScroll.replaceChildren(
      h('div', { class: 's-new-root', dataset: { lang: curLang } },
        h('section', { class: 's-greet' },
          h('h1', null, 'Yeni & Popüler'),
          h('p', null, 'Son çıkan albümler, çok dinlenen popüler albümler ve listeler')
        ),
        tabsRow,
        h('div', { class: 's-new-body' }, ...bodyNodes)
      )
    );
  }

  function renderShelvesPage(title, sub, shelves) {
    mainScroll.replaceChildren(
      h('section', { class: 's-greet' }, h('h1', null, title), h('p', null, sub)),
      ...shelves.map((s) => makeShelfSection(s, 8))
    );
  }

  function renderDetailView(detail) {
    const canEdit = !!(detail.isEditable && detail.playlistId && !detail.playlistId.startsWith('RD') && detail.playlistId !== 'LM');
    const rowOpts = canEdit ? { editablePlaylistId: detail.playlistId } : {};

    const hero = h('div', { class: 's-hero' },
      detail.thumb
        ? h('div', { class: 's-hero-media' },
            h('img', { class: 's-hero-art', src: detail.thumb, alt: '' }),
            h('div', { class: 's-hero-fx', 'aria-hidden': 'true' },
              h('i', { class: 's-fx-a' }),
              h('i', { class: 's-fx-b' }),
              h('span', { class: 's-fx-tag' }, raw(detail.title || 'STEREO'))
            )
          )
        : null,
      h('div', { class: 's-hero-meta' },
        h('h1', { class: 's-hero-title' }, raw(detail.title)),
        detail.subtitle
          ? h('div', { class: 's-hero-sub' },
              renderSubtitleWithArtist([detail.subtitle, detail.secondSubtitle].filter(Boolean).join(' • '), detail)
            )
          : null,
        detail.description ? h('div', { class: 's-hero-desc s-clamp2' }, raw(detail.description)) : null,
        h('div', { class: 's-hero-actions' },
          detail.playEndpoint
            ? h('button', {
                class: 's-primary-btn',
                onClick: () => {
                  state.nowPlaying.contextLabel = detail.title;
                  window.__ytmAPI.playEndpoint(detail.playEndpoint);
                }
              }, icon('play', 17), 'Oynat')
            : null,
          detail.tracks.length > 1
            ? h('button', {
                class: 's-ghost-btn',
                onClick: () => {
                  const rnd = detail.tracks[Math.floor(Math.random() * detail.tracks.length)];
                  state.nowPlaying.contextLabel = detail.title;
                  openOrPlay(rnd, true);
                }
              }, icon('shuffle', 16), 'Karışık çal')
            : null,
          canEdit
            ? h('button', {
                class: 's-ghost-btn',
                onClick: () => window.__ytmExtras?.openEditPlaylistModal(detail)
              }, icon('edit', 15), 'Düzenle')
            : null
        )
      )
    );

    const trackList = detail.tracks.length
      ? h('section', { class: 's-section', style: { marginTop: '12px' } },
          ...detail.tracks.map((t, i) => makeTrackRow(t, i, rowOpts))
        )
      : null;

    mainScroll.replaceChildren(
      ...[
        hero,
        trackList,
        ...detail.shelves.map((s) => makeShelfSection(s, 8))
      ].filter(Boolean)
    );
  }

  function buildSearchBodyNodes(res) {
    const catDefsMap = {
      songs: L('Şarkılar', 'Songs'),
      albums: L('Albümler', 'Albums'),
      artists: L('Sanatçılar', 'Artists'),
      playlists: L('Listeler', 'Playlists')
    };
    const matchesCat = (shelfTitle) => {
      if (searchFilterCat === 'all') return true;
      const t = (shelfTitle || '').toLocaleLowerCase('tr');
      if (searchFilterCat === 'songs') return /song|şarkı|parça|video|top/i.test(t);
      if (searchFilterCat === 'albums') return /album|albüm|single|ep/i.test(t);
      if (searchFilterCat === 'artists') return /artist|sanatçı|profile/i.test(t);
      if (searchFilterCat === 'playlists') return /playlist|liste|mix|community/i.test(t);
      return true;
    };

    const bodyNodes = [];
    if (res.topResult && (searchFilterCat === 'all')) {
      const tr = res.topResult;
      bodyNodes.push(
        h('section', { class: 's-section' },
          h('div', { class: 's-sec-head' }, h('h2', { class: 's-sec-title' }, 'En iyi sonuç')),
          h('div', {
            class: 's-search-top-card',
            onContextmenu: (e) => window.__ytmExtras?.openContextMenu(e, tr),
            onClick: () => openOrPlay(tr, false)
          },
            tr.thumb ? h('img', {
              class: 's-search-top-art' + (tr.isRound ? ' round' : ''),
              src: tr.thumb,
              alt: ''
            }) : null,
            h('div', { class: 's-search-top-meta' },
              h('div', { class: 's-sec-kicker' }, tr.isRound ? 'SANATÇI' : (tr.kind === 'track' ? 'ŞARKI' : 'ÖNE ÇIKAN')),
              h('div', { class: 's-search-top-title s-trunc' }, raw(tr.title)),
              tr.subtitle ? h('div', { class: 's-muted s-trunc', style: { fontSize: '13px', marginTop: '4px' } }, renderSubtitleWithArtist(tr.subtitle, tr)) : null,
              h('div', { class: 's-search-top-actions' },
                tr.play ? h('button', {
                  class: 's-primary-btn sm',
                  onClick: (e) => { e.stopPropagation(); openOrPlay(tr, true); }
                }, icon('play', 15), 'Oynat') : null,
                tr.nav?.browseId ? h('button', {
                  class: 's-ghost-btn sm',
                  onClick: (e) => { e.stopPropagation(); openOrPlay(tr, false); }
                }, 'Sayfayı Aç') : null
              )
            )
          )
        )
      );
    }

    const hasCatCache = searchFilterCat !== 'all' && Array.isArray(res._catCache?.[searchFilterCat]);
    const dedicatedCatShelves = hasCatCache ? res._catCache[searchFilterCat] : null;
    const visibleShelves = hasCatCache
      ? dedicatedCatShelves
      : res.shelves.filter((s) => matchesCat(s.title));
    const maxSearchCards = searchFilterCat === 'all' ? 8 : 16;

    if (visibleShelves && visibleShelves.length) {
      visibleShelves.forEach((s) => bodyNodes.push(makeShelfSection(s, maxSearchCards)));
    } else if (!bodyNodes.length) {
      const catLbl = catDefsMap[searchFilterCat];
      bodyNodes.push(
        h('div', { class: 's-muted', style: { padding: '40px 0', fontSize: '13.5px' } },
          catLbl
            ? L(`“${res.query}” için ${catLbl} kategorisinde sonuç bulunamadı.`, `No ${catLbl} results found for “${res.query}”.`)
            : L(`“${res.query}” için sonuç bulunamadı.`, `No results found for “${res.query}”.`)
        )
      );
    }
    return bodyNodes;
  }

  function renderSearchView(res) {
    const curLang = window.__yooplaI18n?.getLang?.() || 'tr';
    const querySig = String(res.query || '');
    const existingRoot = mainScroll.querySelector('.s-search-root');
    const existingBody = existingRoot?.querySelector('.s-search-body');

    if (existingRoot && existingBody && existingRoot.dataset.query === querySig && existingRoot.dataset.lang === curLang) {
      existingRoot.querySelectorAll('.s-search-cats .s-chip').forEach((btn) => {
        btn.classList.toggle('on', btn.dataset.catId === searchFilterCat);
      });
      existingBody.classList.remove('loading');
      existingBody.replaceChildren(...buildSearchBodyNodes(res));
      return;
    }

    const inlineInput = h('input', {
      type: 'text',
      value: res.query || '',
      placeholder: 'Şarkı, albüm, sanatçı veya liste ara…',
      onKeydown: (e) => {
        if (e.key === 'Enter') {
          const nextQ = inlineInput.value.trim();
          if (nextQ && nextQ !== res.query) {
            searchFilterCat = 'all';
            navigate({ view: 'search', query: nextQ });
          }
        }
      }
    });

    const catDefs = [
      ['all', 'Tümü'],
      ['songs', 'Şarkılar'],
      ['albums', 'Albümler'],
      ['artists', 'Sanatçılar'],
      ['playlists', 'Listeler']
    ];

    const bodyHost = h('div', { class: 's-search-body' }, ...buildSearchBodyNodes(res));

    const filterRow = h('div', { class: 's-moods s-search-cats' },
      ...catDefs.map(([cid, lbl]) => h('button', {
        class: 's-chip' + (searchFilterCat === cid ? ' on' : ''),
        dataset: { catId: cid },
        onClick: async () => {
          if (searchFilterCat === cid) return;
          searchFilterCat = cid;
          const catReqId = ++searchCatSeq;
          filterRow.querySelectorAll('.s-chip').forEach((b) => {
            b.classList.toggle('on', b.dataset.catId === cid);
          });
          if (cid !== 'all' && res.query) {
            res._catCache = res._catCache || {};
            if (!Array.isArray(res._catCache[cid])) {
              bodyHost.classList.add('loading');
              try {
                const subRes = await window.__ytmAPI.fetchSearch(res.query, cid);
                if (catReqId !== searchCatSeq) return;
                res._catCache[cid] = subRes?.shelves || [];
              } catch (e) {
                if (catReqId !== searchCatSeq) return;
                res._catCache[cid] = [];
              }
            }
          }
          if (catReqId !== searchCatSeq) return;
          bodyHost.classList.remove('loading');
          bodyHost.replaceChildren(...buildSearchBodyNodes(res));
        }
      }, lbl))
    );

    const root = h('div', { class: 's-search-root', dataset: { query: querySig, lang: curLang } },
      h('section', { class: 's-search-header' },
        h('div', { class: 's-greet' },
          h('h1', null, raw(`“${res.query}”`)),
          h('p', null, 'Arama sonuçları')
        ),
        h('div', { class: 's-search-inline-box' },
          icon('search', 17),
          inlineInput,
          h('button', {
            class: 's-search-go-btn',
            onClick: () => {
              const nextQ = inlineInput.value.trim();
              if (nextQ) {
                searchFilterCat = 'all';
                navigate({ view: 'search', query: nextQ });
              }
            }
          }, 'Ara')
        )
      ),
      filterRow,
      bodyHost
    );

    mainScroll.replaceChildren(root);
  }

  // ---------- Dinleme Geçmişi (YouTube Music Hesap Geçmişi + Bu Mac'te Son Dinlenenler) ----------
  function buildHistoryBodyNodes(remote) {
    const localHistory = window.__ytmExtras?.ext?.stats?.history || [];
    const fmtAgo = (ts) => {
      if (!ts) return '';
      const diff = Math.max(0, Math.floor((Date.now() - ts) / 1000));
      if (diff < 60) return trText('Az önce');
      if (diff < 3600) return trText(`${Math.floor(diff / 60)} dk önce`);
      if (diff < 86400) return trText(`${Math.floor(diff / 3600)} sa önce`);
      return trText(`${Math.floor(diff / 86400)} gün önce`);
    };

    const q = historyFilterQuery.trim().toLocaleLowerCase('tr');
    const matchesFilter = (title, sub) => {
      if (!q) return true;
      return `${title || ''} ${sub || ''}`.toLocaleLowerCase('tr').includes(q);
    };
    const sections = [];

    const filteredLocal = localHistory.filter((it) => matchesFilter(it.title, it.artist));
    if (filteredLocal.length) {
      sections.push(
        h('section', { class: 's-section' },
          h('div', { class: 's-sec-head' },
            h('div', null,
              h('div', { class: 's-sec-kicker' }, 'BU MAC UYGULAMASINDA'),
              h('h2', { class: 's-sec-title' }, 'Son Dinlediklerin')
            )
          ),
          ...filteredLocal.slice(0, 40).map((hItem, idx) => makeTrackRow({
            kind: 'track',
            videoId: hItem.videoId,
            title: hItem.title,
            artist: hItem.artist,
            artistBrowseId: hItem.artistBrowseId || '',
            subtitle: hItem.artist,
            duration: fmtAgo(hItem.ts),
            thumb: hItem.thumb,
            play: { type: 'watch', videoId: hItem.videoId }
          }, idx))
        )
      );
    }

    for (const s of (remote?.shelves || [])) {
      const items = (s.items || []).filter((it) => matchesFilter(it.title, it.subtitle));
      if (!items.length) continue;
      sections.push(
        h('section', { class: 's-section' },
          h('div', { class: 's-sec-head' },
            h('div', null,
              h('div', { class: 's-sec-kicker' }, 'YOUTUBE MUSIC HESAP GEÇMİŞİ'),
              h('h2', { class: 's-sec-title' }, s.title ? raw(s.title) : 'Daha Önce')
            )
          ),
          s.layout === 'cards'
            ? h('div', { class: 's-card-grid' }, ...items.slice(0, 16).map(makeCard))
            : h('div', null, ...items.slice(0, 50).map((it, idx) => makeTrackRow(it, idx)))
        )
      );
    }

    if (!sections.length) {
      sections.push(
        h('div', { class: 's-muted', style: { padding: '36px 0', fontSize: '13.5px' } },
          q
            ? L(`“${historyFilterQuery}” ile eşleşen geçmiş kaydı bulunamadı.`, `No history matches “${historyFilterQuery}”.`)
            : L(
                'Henüz dinleme geçmişi kaydı bulunmuyor. Bir şarkı çaldığında anında buraya eklenir.',
                'No listening history yet. Songs you play will appear here right away.'
              )
        )
      );
    }
    return sections;
  }

  function renderHistoryPage(remote) {
    const curLang = window.__yooplaI18n?.getLang?.() || 'tr';
    const existingRoot = mainScroll.querySelector('.s-history-root');
    const existingBody = existingRoot?.querySelector('.s-history-body');
    if (existingRoot && existingBody && existingRoot.dataset.lang === curLang) {
      existingBody.classList.remove('loading');
      existingBody.replaceChildren(...buildHistoryBodyNodes(remote));
      return;
    }

    const bodyHost = h('div', { class: 's-history-body' }, ...buildHistoryBodyNodes(remote));

    const filterIn = h('input', {
      type: 'text',
      value: historyFilterQuery,
      placeholder: 'Dinlediğin şarkı veya sanatçıyı geçmişte ara…',
      onInput: (e) => {
        historyFilterQuery = e.target.value;
        bodyHost.replaceChildren(...buildHistoryBodyNodes(state.historyRemote || remote));
      }
    });

    const header = h('section', { class: 's-search-header' },
      h('div', { class: 's-greet' },
        h('h1', null, L('Dinleme Geçmişi', 'Listening History')),
        h('p', null, L(
          'Bu Mac\'te ve YouTube Music hesabında daha önce dinlediğin tüm parçalar',
          'All tracks you’ve listened to on this Mac and in your YouTube Music account'
        ))
      ),
      h('div', { class: 's-search-inline-box' },
        icon('search', 17),
        filterIn,
        h('button', {
          class: 's-ibtn',
          title: 'Yenile',
          onClick: () => navigate({ view: 'history', force: true })
        }, icon('repeat', 15))
      )
    );

    mainScroll.replaceChildren(
      h('div', { class: 's-history-root', dataset: { lang: curLang } }, header, bodyHost)
    );
  }

  // ---------- Sol Kitaplık ----------
  function renderGuestLibrary() {
    libListEl.replaceChildren(
      h('div', { class: 's-lib-guest' },
        h('div', { class: 's-lib-guest-title' }, L('Kitaplığına Eriş', 'Your Library')),
        h('p', { class: 's-lib-guest-desc' },
          L(
            'Çalma listelerini, beğendiklerini ve sana özel mix\'leri görmek için oturum aç.',
            'Sign in to view your playlists, liked songs, and personal mixes.'
          )
        ),
        h('button', {
          class: 's-primary-btn sm',
          onClick: openSignIn
        }, L('Giriş Yap', 'Sign in'))
      )
    );
  }

  async function loadLibrary(force) {
    if (!isSignedIn()) {
      state.library = [];
      renderGuestLibrary();
      return;
    }
    if (state.library.length && !force) return;
    libListEl.replaceChildren(
      ...Array.from({ length: 6 }, () => h('div', { class: 's-skel', style: { height: '54px', margin: '6px 4px' } }))
    );
    try {
      const fetched = await window.__ytmAPI.fetchLibrary();
      const seen = new Set(fetched.map((x) => (x.nav?.browseId || x.title).toLowerCase()));
      const libShelf = state.homeData?.shelves?.find((s) => /library|kitapl/i.test(s.title));
      if (libShelf?.items?.length) {
        for (const it of libShelf.items) {
          const key = (it.nav?.browseId || it.title).toLowerCase();
          if (!seen.has(key)) {
            seen.add(key);
            fetched.push(Object.assign({}, it, { category: it.isRound ? 'artists' : 'playlists' }));
          }
        }
      }
      state.library = fetched;
      renderLibrary();
    } catch (e) {
      libListEl.replaceChildren(h('div', { class: 's-muted', style: { padding: '14px', fontSize: '12px' } }, 'Kitaplık yüklenemedi'));
    }
  }

  function renderLibrary() {
    if (!isSignedIn() && !state.library.length) {
      renderGuestLibrary();
      return;
    }
    const q = state.libQuery.trim().toLocaleLowerCase('tr');
    const filtered = state.library.filter((it) => {
      if (state.libCategory !== 'all' && it.category !== state.libCategory) return false;
      if (q && !(it.title + ' ' + (it.subtitle || '')).toLocaleLowerCase('tr').includes(q)) return false;
      return true;
    });

    if (!filtered.length) {
      libListEl.replaceChildren(h('div', { class: 's-muted', style: { padding: '16px 10px', fontSize: '12.5px' } }, 'Eşleşen öğe yok'));
      return;
    }

    libListEl.replaceChildren(
      ...filtered.map((it) => {
        const pid = it.playlistId || it.play?.playlistId || (it.nav?.browseId?.startsWith('VL') ? it.nav.browseId.slice(2) : '');
        const vid = it.videoId || it.play?.videoId || '';
        const isAct = isItemActiveNow(it);
        const thumbNode = it.isLikedAuto && !it.thumb
          ? h('div', { class: 's-liked-thumb' }, icon('thumbUp', 20))
          : h('img', { class: 's-thumb' + (it.isRound ? ' round' : ''), src: it.thumb || '', alt: '', loading: 'lazy' });

        return h('div', {
          class: 's-lib-row' + (isAct ? ' active' : ''),
          dataset: {
            ctxTitle: it.title || '',
            playlistId: pid,
            videoId: vid
          },
          title: raw(it.title),
          onContextmenu: (e) => window.__ytmExtras?.openContextMenu(e, it),
          onClick: () => openOrPlay(it, false)
        },
          thumbNode,
          h('div', { class: 's-lib-meta', style: { flex: 1, minWidth: 0 } },
            h('div', { class: 's-lib-name s-trunc' }, raw(it.title)),
            h('div', { class: 's-lib-sub s-trunc' },
              it.pinned ? h('span', { style: { color: 'var(--acc)', display: 'inline-flex' } }, icon('pin', 11)) : null,
              it.subtitle ? raw(it.subtitle) : (it.category === 'artists' ? 'Sanatçı' : it.category === 'albums' ? 'Albüm' : 'Liste')
            )
          ),
          isAct ? makeEq() : null
        );
      })
    );
  }

  // ---------- Kademeli Sol Sütun Gizleme (Kenar Kulakçıkları — Boş Kenar Oluklarında, Albümlere Çarpmaz) ----------
  function renderColumnEars() {
    if (!sidebarEarEl || !deckEarEl) return;
    const st = state.layoutStage;

    // 1) Sol Kenar Çubuğu Kulakçığı (30px boş iç kenar oluğunda durur, hiçbir karta binmez)
    sidebarEarEl.classList.remove('ear-split');
    if (st === 'full') {
      sidebarEarEl.replaceChildren(
        h('button', {
          class: 's-ear-btn',
          title: 'Sol sütunu ikon çubuğuna daralt (⌘B)',
          onClick: () => setLayoutStage('rail')
        }, icon('chevL', 14))
      );
    } else if (st === 'rail') {
      // Üst (›): Sağa tam aç | Alt (‹): Sola tamamen gizle (yalnızca sağdaki boş oluğa uzanır, sol ikonları kapatmaz)
      sidebarEarEl.replaceChildren(
        h('button', {
          class: 's-ear-btn',
          title: 'Sol sütunu sağa doğru tam aç (⇧⌘B)',
          onClick: () => setLayoutStage('full')
        }, icon('chevR', 13)),
        h('div', { class: 's-ear-sep' }),
        h('button', {
          class: 's-ear-btn',
          title: 'Sol sütunu tamamen sola gizle (⌘B)',
          onClick: () => setLayoutStage('nosidebar')
        }, icon('chevL', 13))
      );
    } else if (st === 'nosidebar') {
      sidebarEarEl.replaceChildren(
        h('button', {
          class: 's-ear-btn',
          title: 'Sol kenar çubuğunu sağa çekerek aç (⇧⌘B)',
          onClick: () => setLayoutStage('rail')
        }, icon('chevR', 14))
      );
    }

    // 2) Katalog / Saf Deck Kulakçığı
    deckEarEl.classList.toggle('np-closed', !state.npOpen && st !== 'deck');
    if (st === 'deck') {
      deckEarEl.className = 's-ear ear-right';
      deckEarEl.replaceChildren(
        h('button', {
          class: 's-ear-btn',
          title: 'Kataloğu sola doğru geri aç (⇧⌘B)',
          onClick: () => setLayoutStage(prevNonDeckStage || 'full')
        }, icon('chevL', 14))
      );
    } else if (!state.npOpen) {
      deckEarEl.className = 's-ear ear-left np-closed';
      deckEarEl.replaceChildren(
        h('button', {
          class: 's-ear-btn',
          title: 'Şu an çalıyor / Deck panelini aç (⇧⌘Q)',
          onClick: () => setNpOpen(true)
        }, icon('chevL', 14))
      );
    } else {
      deckEarEl.className = 's-ear ear-left';
      deckEarEl.replaceChildren(
        h('button', {
          class: 's-ear-btn',
          title: 'Kataloğu sağdaki Deck içine katla • Saf Deck / Walkman modu (⌃⌘4)',
          onClick: () => setLayoutStage('deck')
        }, icon('chevR', 14))
      );
    }
  }

  function setLayoutStage(stage, silent = false) {
    const valid = LAYOUT_STAGES.includes(stage) ? stage : 'full';
    if (valid !== 'deck') prevNonDeckStage = valid;
    state.layoutStage = valid;
    localStorage.setItem('ytm_layout_stage', valid);
    if (!shell) return;

    shell.setAttribute('data-layout', valid);

    if (valid === 'deck') {
      if (!state.npOpen) setNpOpen(true);
      window.__ytm?.postAction('setDeckWindowMode', { enabled: true });
    } else {
      window.__ytm?.postAction('setDeckWindowMode', { enabled: false });
    }

    renderColumnEars();

    if (!silent) {
      window.__ytmExtras?.showToast?.(LAYOUT_LABELS[valid]);
    }
  }

  function stepLayout(delta) {
    const curIdx = LAYOUT_STAGES.indexOf(state.layoutStage);
    const nextIdx = Math.max(0, Math.min(LAYOUT_STAGES.length - 1, curIdx + delta));
    if (nextIdx !== curIdx) {
      setLayoutStage(LAYOUT_STAGES[nextIdx], false);
    }
  }

  // ---------- Sağ "Şu an çalıyor" paneli ----------
  function setNpOpen(open) {
    state.npOpen = !!open;
    npEl.classList.toggle('closed', !state.npOpen);
    updatePlayerBarButtons();
    renderColumnEars();
    if (state.npOpen) renderNpTab();
  }

  function selectNpTab(tab) {
    state.npTab = tab;
    npEl.querySelectorAll('.s-tab').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
    renderNpTab();
    updatePlayerBarButtons();
  }

  function switchAV(wantVideo) {
    const av = document.querySelector('ytmusic-av-toggle');
    if (!av) return;
    const target = av.querySelector(wantVideo ? '.video-button' : '.song-button');
    if (target) target.click();
    if (wantVideo) {
      // Video modu seçildiğinde kullanıcı klibi büyük görmek isteyebilir; ufak bilgi
    }
  }

  async function refreshNowPlayingExtras(videoId, playlistId) {
    if (!videoId || videoId === state.lastFetchedVideoId) return;
    state.lastFetchedVideoId = videoId;
    state.lyricsData = null;
    state.relatedData = null;

    try {
      const next = await window.__ytmAPI.fetchNext(videoId, playlistId);
      if (state.lastFetchedVideoId !== videoId && state.nowPlaying.videoId !== videoId) return;
      state.queue = next.queue || [];
      state.lyricsBrowseId = next.lyricsBrowseId || '';
      state.relatedBrowseId = next.relatedBrowseId || '';
      window.__ytmExtras?.onTrackChangedResetCustomIfContextChanged?.();
      window.__ytmExtras?.checkAndSkipIfVocal?.(videoId, state.lyricsBrowseId);
      if (state.npOpen) renderNpTab();
      if (window.__ytmMiniVisible) window.__ytmStudio?.pushIPodSnapshot?.();
    } catch (e) {
      if (state.lastFetchedVideoId === videoId) {
        state.lastFetchedVideoId = '';
      }
    }
  }

  async function renderNpTab() {
    if (!state.npOpen) return;
    const reqTab = state.npTab;
    const reqVid = state.nowPlaying.videoId;
    const tabReqId = ++npTabSeq;

    if (reqTab === 'queue') {
      if (window.__ytmExtras) {
        window.__ytmExtras.renderDraggableQueue(npTabBody);
        return;
      }
      if (!state.queue.length) {
        npTabBody.replaceChildren(h('div', { class: 's-muted', style: { padding: '20px 10px', fontSize: '13px' } }, 'Bir şarkı çaldığında sıradakiler burada görünür.'));
        return;
      }
      const selIdx = state.queue.findIndex((q) => q.selected || q.videoId === state.nowPlaying.videoId);
      const upcoming = selIdx >= 0 ? state.queue.slice(selIdx + 1) : state.queue;
      const list = upcoming.length ? upcoming : state.queue;

      npTabBody.replaceChildren(
        h('div', { class: 's-sec-kicker', style: { padding: '4px 8px 8px' } }, `Sıradaki • ${state.nowPlaying.contextLabel}`),
        ...list.slice(0, 25).map((q) => h('div', {
          class: 's-track-row' + (q.videoId === state.nowPlaying.videoId ? ' active' : ''),
          style: { padding: '6px 8px' },
          onClick: () => window.__ytmAPI.playEndpoint(q.play || { type: 'watch', videoId: q.videoId, playlistId: q.playlistId })
        },
          q.thumb ? h('img', {
            class: 's-tr-art',
            src: smallThumb(q.thumb),
            alt: '',
            loading: 'lazy',
            decoding: 'async',
            style: { width: '40px', height: '40px', objectFit: 'cover' }
          }) : null,
          h('div', { class: 's-tr-meta' },
            h('div', { class: 's-tr-title s-trunc', style: { fontSize: '13px' } }, raw(q.title)),
            h('div', { class: 's-tr-sub s-trunc', style: { fontSize: '11.5px' } }, renderSubtitleWithArtist(q.artist, q))
          ),
          q.duration ? h('span', { class: 's-tr-dur' }, raw(q.duration)) : null
        ))
      );
      return;
    }

    if (reqTab === 'lyrics') {
      const reqLyrId = state.lyricsBrowseId;
      if (!reqLyrId) {
        npTabBody.replaceChildren(h('div', { class: 's-muted', style: { padding: '20px 10px', fontSize: '13px' } }, 'Bu şarkı için söz bulunamadı.'));
        return;
      }
      if (!state.lyricsData) {
        npTabBody.replaceChildren(h('div', { class: 's-muted', style: { padding: '20px 10px', fontSize: '13px' } }, 'Şarkı sözleri yükleniyor…'));
        try {
          const fetched = await window.__ytmAPI.fetchLyrics(reqLyrId);
          if (tabReqId !== npTabSeq || state.npTab !== 'lyrics' || state.nowPlaying.videoId !== reqVid) return;
          state.lyricsData = fetched;
        } catch (e) {
          if (tabReqId !== npTabSeq || state.npTab !== 'lyrics' || state.nowPlaying.videoId !== reqVid) return;
          state.lyricsData = { lines: [], source: '' };
        }
      }
      if (!state.lyricsData.lines.length) {
        npTabBody.replaceChildren(h('div', { class: 's-muted', style: { padding: '20px 10px', fontSize: '13px' } }, 'Bu şarkı için söz bulunamadı.'));
        return;
      }
      const card = h('div', { class: 's-lyrics-card' },
        ...state.lyricsData.lines.map((l, i) => h('div', {
          class: 's-lyr-line' + (state.lyricsData.timed ? ' clickable' : ''),
          dataset: { idx: String(i), startMs: String(l.startMs) },
          onClick: state.lyricsData.timed ? () => window.__ytm?.seek(l.startMs / 1000) : null
        }, raw(l.text || '♪'))),
        state.lyricsData.source ? h('div', { class: 's-lyr-src' }, raw(state.lyricsData.source)) : null
      );
      npTabBody.replaceChildren(card);
      updateTimedLyricsHighlight();
      return;
    }

    if (reqTab === 'artist') {
      const reqRelId = state.relatedBrowseId;
      if (!reqRelId) {
        npTabBody.replaceChildren(h('div', { class: 's-muted', style: { padding: '20px 10px', fontSize: '13px' } }, 'Sanatçı ve benzer içerik bilgisi yok.'));
        return;
      }
      if (!state.relatedData) {
        npTabBody.replaceChildren(h('div', { class: 's-muted', style: { padding: '20px 10px', fontSize: '13px' } }, 'Sanatçı bilgisi yükleniyor…'));
        try {
          const fetched = await window.__ytmAPI.fetchRelated(reqRelId);
          if (tabReqId !== npTabSeq || state.npTab !== 'artist' || state.nowPlaying.videoId !== reqVid) return;
          state.relatedData = fetched;
        } catch (e) {
          if (tabReqId !== npTabSeq || state.npTab !== 'artist' || state.nowPlaying.videoId !== reqVid) return;
          state.relatedData = { description: '', shelves: [] };
        }
      }
      const nodes = [];
      if (state.relatedData.description) {
        nodes.push(h('div', { class: 's-artist-bio-card' }, raw(state.relatedData.description)));
      }
      for (const s of (state.relatedData.shelves || []).slice(0, 3)) {
        nodes.push(h('div', { class: 's-sec-kicker', style: { padding: '8px 6px 6px' } }, raw(s.title)));
        for (const it of s.items.slice(0, 5)) {
          nodes.push(makeTrackRow(it, null));
        }
      }
      if (!nodes.length) {
        nodes.push(h('div', { class: 's-muted', style: { padding: '20px 10px', fontSize: '13px' } }, 'Benzer içerik bulunamadı.'));
      }
      npTabBody.replaceChildren(...nodes);
    }
  }

  function updateTimedLyricsHighlight() {
    if (!state.lyricsData?.timed || state.npTab !== 'lyrics') return;
    const ms = state.nowPlaying.position * 1000;
    const lines = npTabBody.querySelectorAll('.s-lyr-line');
    lines.forEach((el, idx) => {
      const start = Number(el.dataset.startMs || 0);
      const nextStart = idx + 1 < lines.length ? Number(lines[idx + 1].dataset.startMs || 1e12) : 1e12;
      el.classList.remove('past', 'now', 'future');
      if (ms >= start && ms < nextStart) el.classList.add('now');
      else if (ms >= nextStart) el.classList.add('past');
      else el.classList.add('future');
    });
  }

  // ---------- ⌘K Arama Paleti ----------
  function openPalette(overrideQ) {
    clearTimeout(palSearchTimer);
    palBg.classList.add('open');
    palSelIndex = -1;
    const r = currentRoute();
    const initialQ = typeof overrideQ === 'string'
      ? overrideQ.trim()
      : ((r.view === 'search' && r.query) ? r.query : '');
    palInput.value = initialQ;
    if (initialQ) {
      runPaletteSearch(initialQ);
    } else {
      palSearchSeq++;
      renderPaletteDefault();
    }
    setTimeout(() => {
      palInput.focus();
      if (initialQ) palInput.select();
    }, 20);
  }

  function closePalette() {
    clearTimeout(palSearchTimer);
    palSearchSeq++;
    palBg.classList.remove('open');
  }

  function renderPaletteDefault() {
    const items = [];
    items.push(h('div', { class: 's-sec-kicker', style: { padding: '8px 12px 4px' } }, 'Hızlı eylemler'));
    items.push(h('div', {
      class: 's-track-row',
      onClick: () => {
        closePalette();
        state.nowPlaying.contextLabel = 'Beğenilen Müzikler';
        window.__ytmAPI.playEndpoint({ type: 'watchPlaylist', playlistId: 'LM' });
      }
    },
      h('div', { class: 's-liked-thumb', style: { width: '40px', height: '40px' } }, icon('shuffle', 17)),
      h('div', { class: 's-tr-meta' },
        h('div', { class: 's-tr-title' }, 'Beğenilen Müzikleri çal'),
        h('div', { class: 's-tr-sub' }, 'Kişisel listen')
      )
    ));
    items.push(h('div', {
      class: 's-track-row',
      onClick: () => {
        closePalette();
        navigate({ view: 'history' });
      }
    },
      h('div', { class: 's-liked-thumb', style: { width: '40px', height: '40px', background: 'linear-gradient(135deg, var(--acc), #2b2d42)' } }, icon('history', 17)),
      h('div', { class: 's-tr-meta' },
        h('div', { class: 's-tr-title' }, 'Dinleme Geçmişini Aç'),
        h('div', { class: 's-tr-sub' }, 'Daha önce dinlediğin tüm şarkılar')
      )
    ));

    const recentHistory = window.__ytmExtras?.ext?.stats?.history || [];
    if (recentHistory.length) {
      items.push(h('div', { class: 's-sec-kicker', style: { padding: '12px 12px 4px' } }, 'Son dinlediklerin'));
      recentHistory.slice(0, 4).forEach((hIt) => {
        items.push(h('div', {
          class: 's-track-row',
          onClick: () => {
            closePalette();
            window.__ytmAPI.playEndpoint({ type: 'watch', videoId: hIt.videoId });
          }
        },
          hIt.thumb ? h('img', { class: 's-tr-art', src: hIt.thumb, alt: '', style: { width: '40px', height: '40px' } }) : null,
          h('div', { class: 's-tr-meta' },
            h('div', { class: 's-tr-title s-trunc' }, raw(hIt.title)),
            h('div', { class: 's-tr-sub s-trunc' }, renderSubtitleWithArtist(hIt.artist, hIt))
          )
        ));
      });
    }

    if (state.library.length) {
      items.push(h('div', { class: 's-sec-kicker', style: { padding: '12px 12px 4px' } }, 'Kitaplığından'));
      state.library.slice(0, 6).forEach((it) => {
        items.push(h('div', {
          class: 's-track-row',
          onClick: () => { closePalette(); openOrPlay(it, false); }
        },
          it.thumb
            ? h('img', { class: 's-tr-art', src: it.thumb, alt: '', style: { width: '40px', height: '40px', borderRadius: it.isRound ? '999px' : '6px' } })
            : h('div', { class: 's-liked-thumb', style: { width: '40px', height: '40px' } }, icon('thumbUp', 16)),
          h('div', { class: 's-tr-meta' },
            h('div', { class: 's-tr-title s-trunc' }, raw(it.title)),
            h('div', { class: 's-tr-sub s-trunc' }, it.subtitle ? raw(it.subtitle) : 'Liste')
          )
        ));
      });
    }
    palResults.replaceChildren(...items);
  }

  async function runPaletteSearch(q) {
    const reqId = ++palSearchSeq;
    palResults.replaceChildren(h('div', { class: 's-muted', style: { padding: '16px 12px', fontSize: '13px' } }, 'Aranıyor…'));
    try {
      const res = await window.__ytmAPI.fetchSearch(q);
      if (reqId !== palSearchSeq || !palBg.classList.contains('open')) return;
      const nodes = [];
      if (res.topResult) {
        nodes.push(h('div', { class: 's-sec-kicker', style: { padding: '6px 12px 4px' } }, 'En iyi sonuç'));
        nodes.push(h('div', {
          class: 's-track-row',
          onClick: () => { closePalette(); openOrPlay(res.topResult, true); }
        },
          res.topResult.thumb ? h('img', { class: 's-tr-art', src: res.topResult.thumb, alt: '' }) : null,
          h('div', { class: 's-tr-meta' },
            h('div', { class: 's-tr-title s-trunc' }, raw(res.topResult.title)),
            h('div', { class: 's-tr-sub s-trunc' }, raw(res.topResult.subtitle))
          )
        ));
      }
      for (const s of res.shelves.slice(0, 2)) {
        nodes.push(h('div', { class: 's-sec-kicker', style: { padding: '10px 12px 4px' } }, raw(s.title)));
        for (const it of s.items.slice(0, 4)) {
          nodes.push(h('div', {
            class: 's-track-row',
            onClick: () => { closePalette(); openOrPlay(it, it.kind === 'track'); }
          },
            it.thumb ? h('img', { class: 's-tr-art', src: it.thumb, alt: '', style: { width: '40px', height: '40px', borderRadius: it.isRound ? '999px' : '6px' } }) : null,
            h('div', { class: 's-tr-meta' },
              h('div', { class: 's-tr-title s-trunc' }, raw(it.title)),
              h('div', { class: 's-tr-sub s-trunc' }, raw(it.subtitle))
            )
          ));
        }
      }
      if (!nodes.length) {
        nodes.push(h('div', { class: 's-muted', style: { padding: '16px 12px', fontSize: '13px' } }, `“${q}” için sonuç bulunamadı`));
      } else {
        nodes.push(h('button', {
          class: 's-pal-all-btn',
          onClick: () => {
            closePalette();
            searchFilterCat = 'all';
            navigate({ view: 'search', query: q });
          }
        },
          icon('search', 15),
          h('span', null, `“${q}” için tüm sonuçları görüntüle`),
          h('span', { class: 's-kbd' }, '↵')
        ));
      }
      palResults.replaceChildren(...nodes);
    } catch (e) {
      if (reqId !== palSearchSeq || !palBg.classList.contains('open')) return;
      palResults.replaceChildren(h('div', { class: 's-muted', style: { padding: '16px 12px', fontSize: '13px' } }, 'Arama başarısız'));
    }
  }

  // ---------- Oynatıcı durumunu canlı senkronize et ----------
  function updatePlayerBarButtons() {
    pQueueBtn.classList.toggle('on', state.npOpen && state.npTab !== 'lyrics');
    pLyrBtn.classList.toggle('on', state.npOpen && state.npTab === 'lyrics');
  }

  function syncRepeatShuffleUI(repeatMode, shuffleActive) {
    if (!pRepBtn || !pShufBtn) return;
    const mode = String(repeatMode || 'NONE').toUpperCase();
    const isRepOn = mode === 'ALL' || mode === 'ONE';
    const wantIcon = mode === 'ONE' ? 'repeatOne' : 'repeat';
    pRepBtn.classList.toggle('on', isRepOn);
    pRepBtn.classList.toggle('latched', isRepOn);
    pRepBtn.dataset.repeatMode = mode;
    if (lastRenderedRepIcon !== wantIcon) {
      lastRenderedRepIcon = wantIcon;
      pRepBtn.replaceChildren(icon(wantIcon, 17));
    }
    pRepBtn.title = trText(mode === 'ONE'
      ? 'Tekrarla: Tek Şarkı (1)'
      : (mode === 'ALL' ? 'Tekrarla: Tüm Liste' : 'Tekrarla: Kapalı'));

    const shufOn = !!shuffleActive;
    pShufBtn.classList.toggle('on', shufOn);
    pShufBtn.classList.toggle('latched', shufOn);
    pShufBtn.title = trText(shufOn ? 'Karıştır: Açık' : 'Karıştır: Kapalı');
  }

  function syncPlayerUI() {
    if (!shell) return;
    const v = document.querySelector('video');
    const md = navigator.mediaSession?.metadata;
    const bar = document.querySelector('ytmusic-player-bar');

    let art = '';
    if (md?.artwork?.length) art = md.artwork[md.artwork.length - 1].src || '';
    if (!art) art = bar?.querySelector('img.image')?.src || '';
    if (art) art = art.replace(/w\d+-h\d+/, 'w544-h544');

    const title = md?.title || bar?.querySelector('.title.ytmusic-player-bar')?.textContent?.trim() || '';
    const artist = md?.artist || bar?.querySelector('.byline.ytmusic-player-bar')?.textContent?.trim() || '';
    const duration = v && isFinite(v.duration) ? v.duration : 0;
    const position = v ? v.currentTime : 0;
    const playing = !!(v && !v.paused && !v.ended);

    const likeRenderer = bar?.querySelector('ytmusic-like-button-renderer, #like-button-renderer');
    const liked = likeRenderer?.getAttribute('like-status') === 'LIKE' ||
      likeRenderer?.querySelector('.like button')?.getAttribute('aria-pressed') === 'true';

    const av = document.querySelector('ytmusic-av-toggle');
    const hasAv = !!(av && !av.hasAttribute('hidden') && getComputedStyle(av).display !== 'none');
    const isVideo = hasAv && av.getAttribute('playback-mode') === 'OMV_PREFERRED';

    const ids = window.__ytmAPI?.getCurrentIds() || { videoId: '', playlistId: '' };
    const ctrls = window.__ytmAPI?.getPlaybackControls() || { volume: 75, repeatMode: '', shuffleActive: false };

    const np = state.nowPlaying;
    const trackChanged = title !== np.title || ids.videoId !== np.videoId;
    np.videoId = ids.videoId;
    np.playlistId = ids.playlistId;
    np.title = title;
    np.artist = artist;
    np.artwork = art;
    np.duration = duration;
    np.position = position;
    np.playing = playing;
    np.liked = liked;
    np.isVideo = isVideo;
    np.hasVideoToggle = hasAv;

    if (trackChanged) {
      np.artistBrowseId = '';
      np.albumBrowseId = '';
    }
    const curQ = state.queue.find((q) => (ids.videoId && q.videoId === ids.videoId) || q.selected);
    if (curQ) {
      if (curQ.artistBrowseId) np.artistBrowseId = curQ.artistBrowseId;
      if (curQ.albumBrowseId) np.albumBrowseId = curQ.albumBrowseId;
    }

    shell.classList.toggle('paused', !playing);

    if (title) {
      pTitleEl.textContent = title;
      pArtistEl.textContent = artist || 'Yoopla';
      npTitleEl.textContent = title;
      npArtistEl.textContent = artist || 'Yoopla';
    }
    const validArtistLink = Boolean(title && artist && !NON_ARTIST.test(String(artist).trim()));
    pArtistEl.classList.toggle('s-artist-link', validArtistLink);
    npArtistEl.classList.toggle('s-artist-link', validArtistLink);
    pArtistEl.style.cursor = validArtistLink ? 'pointer' : 'default';
    npArtistEl.style.cursor = validArtistLink ? 'pointer' : 'default';
    if (validArtistLink) {
      pArtistEl.title = trText('Sanatçı sayfasına git');
      npArtistEl.title = trText('Sanatçı sayfasına git');
    } else {
      pArtistEl.removeAttribute('title');
      npArtistEl.removeAttribute('title');
    }

    const hasAlbumLink = Boolean(np.albumBrowseId);
    pTitleEl.style.cursor = hasAlbumLink ? 'pointer' : 'default';
    npTitleEl.style.cursor = hasAlbumLink ? 'pointer' : 'default';
    if (hasAlbumLink) {
      pTitleEl.title = trText('Albüme git');
      npTitleEl.title = trText('Albüme git');
    } else {
      pTitleEl.removeAttribute('title');
      npTitleEl.removeAttribute('title');
    }

    npCtxEl.textContent = trText(`“${np.contextLabel}” içinden çalıyor`);
    if (art && pArtEl.src !== art) {
      pArtEl.src = art;
      npArtEl.src = art;
    }

    // Aktif çalan kaset / plak / kartuş kartlarının, şarkı satırlarının, kitaplık ve sıra satırlarının canlı durumunu senkronla
    if (mainScroll) {
      mainScroll.querySelectorAll('.s-card[data-ctx-title], .s-tile[data-ctx-title]').forEach((el) => {
        const elVid = el.dataset.videoId || '';
        const elPid = el.dataset.playlistId || '';
        const matchVid = !!(elVid && np.videoId && elVid === np.videoId);
        const matchPid = !!(elPid && np.playlistId && elPid === np.playlistId);
        const matchCtx = !!(!elVid && !elPid && el.dataset.ctxTitle && np.contextLabel && np.contextLabel !== 'Yoopla' && el.dataset.ctxTitle === np.contextLabel);
        el.classList.toggle('active', matchVid || matchPid || matchCtx);
      });
      syncActiveTrackRows(np.videoId, np.title);
    }
    syncActiveLibraryRows();
    if (npTabBody && state.npOpen && state.npTab === 'queue') {
      npTabBody.querySelectorAll('.s-q-row[data-video-id]').forEach((row) => {
        row.classList.toggle('active', !!(np.videoId && row.dataset.videoId === np.videoId));
      });
    }

    syncTransportButtonsUI(playing);
    pLikeBtn.classList.toggle('on', liked);
    npLikeBtn.classList.toggle('on', liked);
    syncRepeatShuffleUI(ctrls.repeatMode, ctrls.shuffleActive);

    const mp = document.getElementById('movie_player');
    const isMutedNow = Boolean((v && v.muted) || mp?.isMuted?.() || ctrls.volume === 0);
    if (!isMutedNow && ctrls.volume > 0) {
      preMuteVol = ctrls.volume;
    }
    if (pVolBtn) {
      pVolBtn.classList.toggle('on', isMutedNow);
      if (isMutedNow !== lastMutedUi) {
        lastMutedUi = isMutedNow;
        pVolBtn.replaceChildren(icon(isMutedNow ? 'volumeOff' : 'volume', 17));
      }
    }

    npAvPill.classList.toggle('hidden', !hasAv);
    npAvPill.querySelector('[data-av="song"]')?.classList.toggle('on', !isVideo);
    npAvPill.querySelector('[data-av="video"]')?.classList.toggle('on', isVideo);

    const frac = duration > 0 ? Math.min(1, position / duration) : 0;
    pBarFill.style.width = `${frac * 100}%`;
    pBarKnob.style.left = `${frac * 100}%`;
    pCurEl.textContent = fmtTime(position);
    pDurEl.textContent = fmtTime(duration);
    if (document.activeElement !== pVolInput) {
      pVolInput.value = String(isMutedNow ? 0 : ctrls.volume);
    }

    // Kullanıcı profil fotoğrafını YT Music'ten al / giriş düğmesini eşitle
    syncAuthUI();
    const ytAvatar = document.querySelector('ytmusic-nav-bar img#img, ytmusic-settings-button img');
    const avHost = document.getElementById('s-avatar');
    if (ytAvatar?.src && avHost && !avHost.querySelector('img')) {
      avHost.replaceChildren(h('img', { src: ytAvatar.src, alt: '' }));
    }

    if (trackChanged && ids.videoId) {
      refreshNowPlayingExtras(ids.videoId, ids.playlistId);
    }
    if (ids.videoId && title && ids.videoId !== lastSavedSessionVid) {
      lastSavedSessionVid = ids.videoId;
      try {
        localStorage.setItem('yoopla_last_session', JSON.stringify({
          videoId: ids.videoId,
          playlistId: ids.playlistId || '',
          title,
          artist: artist || '',
          contextLabel: state.nowPlaying.contextLabel || 'Yoopla',
          ts: Date.now()
        }));
      } catch (e) {}
    }
    updateTimedLyricsHighlight();
  }

  // ---------- Açılışta Akıllı Otomatik Çalma & Boşta Play Desteği ----------
  function loadLastSession() {
    try {
      const raw = localStorage.getItem('yoopla_last_session');
      if (raw) {
        const obj = JSON.parse(raw);
        if (obj && obj.videoId) return obj;
      }
    } catch (e) {}
    const h0 = window.__ytmExtras?.ext?.stats?.history?.[0];
    if (h0 && h0.videoId) {
      return {
        videoId: h0.videoId,
        playlistId: '',
        title: h0.title || '',
        artist: h0.artist || '',
        contextLabel: h0.title || 'Yoopla',
        ts: h0.ts || 0
      };
    }
    return null;
  }

  function pickFirstPlayableHomeItem() {
    const hd = state.homeData;
    if (!hd) return null;
    const candidates = [
      ...(hd.quick || []),
      ...((hd.shelves || []).flatMap((s) => s.items || []))
    ];
    return candidates.find((x) => x && x.play) || null;
  }

  function nudgePlayAfterStart() {
    [900, 2100].forEach((delay) => {
      setTimeout(() => {
        const v = document.querySelector('video');
        if (v && v.paused && v.readyState >= 2 && !state.nowPlaying.playing) {
          v.play().catch(() => { window.__ytm?.play?.(); });
        }
      }, delay);
    });
  }

  function startSmartPlayback(isAutoLaunch) {
    const v = document.querySelector('video');
    if (state.nowPlaying.playing || (v && !v.paused && v.currentTime > 0)) return true;

    const last = loadLastSession();
    const isFreshSession = last && last.ts && (Date.now() - last.ts) < 6 * 3600 * 1000;
    const inAutoMood = state.activeMood === '__work__' || state.activeMood === '__sleep__';
    const homePick = pickFirstPlayableHomeItem();

    // 1) Taze son oturum varsa (veya normal ana sayfadaysak) kaldığın yerden devam et
    if (last && last.videoId && (!isAutoLaunch || !inAutoMood || isFreshSession || !homePick)) {
      state.nowPlaying.contextLabel = last.contextLabel || last.title || 'Yoopla';
      const pl = last.playlistId || `RDAMVM${last.videoId}`;
      window.__ytmAPI?.playEndpoint?.({
        type: 'watch',
        videoId: last.videoId,
        playlistId: pl
      });
      nudgePlayAfterStart();
      return true;
    }

    // 2) Saatlik Work/Sleep modundaysak veya ilk açılışsa ana sayfanın ilk uygun listesini başlat
    if (homePick) {
      openOrPlay(homePick, true);
      nudgePlayAfterStart();
      return true;
    }

    // 3) Yedek: herhangi bir geçmiş kaydı varsa onu çal
    if (last && last.videoId) {
      state.nowPlaying.contextLabel = last.contextLabel || last.title || 'Yoopla';
      window.__ytmAPI?.playEndpoint?.({
        type: 'watch',
        videoId: last.videoId,
        playlistId: last.playlistId || `RDAMVM${last.videoId}`
      });
      nudgePlayAfterStart();
      return true;
    }
    return false;
  }

  function maybeAutoPlayOnLaunch() {
    if (didAutoPlayOnLaunch || auditInProgress) return;
    if (window.__yooplaAutoPlayOnLaunch === false) return;
    didAutoPlayOnLaunch = true;
    setTimeout(() => {
      if (auditInProgress || window.__yooplaAutoPlayOnLaunch === false) return;
      startSmartPlayback(true);
    }, 350);
  }

  function playOrResumeSmart(forcePlayOnly) {
    const curVid = state.nowPlaying.videoId || window.__ytmAPI?.getCurrentIds?.()?.videoId || '';
    if (!curVid) {
      if (startSmartPlayback(false)) return;
    }
    if (forcePlayOnly) {
      window.__ytm?.play?.();
    } else {
      window.__ytm?.playPause?.();
    }
  }

  // ---------- Canlı Dil Yenileme (Oynatmayı Kesmeden) ----------
  function refreshLanguage() {
    if (!shell) return;

    // 1) Sol kenar çubuğu
    Object.entries(NAV_LABELS).forEach(([id, trLbl]) => {
      const btn = navBtns[id];
      if (!btn) return;
      const lbl = trText(trLbl);
      btn.title = lbl;
      const span = btn.querySelector('.s-nav-lbl');
      if (span) span.textContent = lbl;
    });

    if (libTitleTextEl) libTitleTextEl.textContent = trText('Kitaplığın');
    if (libCreateBtn) libCreateBtn.title = trText('Yeni çalma listesi oluştur (⌘N)');
    for (const [trLbl, chip] of libChipBtns) {
      chip.textContent = trText(trLbl);
    }
    if (libFilterInput) libFilterInput.placeholder = trText('Kitaplıkta ara…');
    if (aboutBtn) aboutBtn.title = trText('Hakkında, Yasal Uyarılar & Teşekkürler');
    if (aboutBtnLblEl) aboutBtnLblEl.textContent = trText('Hakkında & Yasal');
    if (signInTopBtn) {
      signInTopBtn.textContent = L('Giriş Yap', 'Sign in');
      signInTopBtn.title = L('YouTube Music hesabınla giriş yap', 'Sign in with your YouTube Music account');
    }
    syncAuthUI();
    renderLibrary();

    // 2) Üst çubuk & Arama paleti
    if (backBtn) backBtn.title = trText('Geri (⌘[)');
    if (fwdBtn) fwdBtn.title = trText('İleri (⌘])');
    updateNavChrome();
    if (palInput) palInput.placeholder = trText('Ne dinlemek istersin? (Enter ile tam sonuçlar)');
    if (palEscBtn) palEscBtn.title = trText('Kapat (Esc)');
    closePalette();

    // 3) Sağ "Şu an çalıyor" paneli
    if (npHeadTitleEl) npHeadTitleEl.textContent = trText('Şu an çalıyor');
    if (npCloseBtn) npCloseBtn.title = trText('Paneli gizle / Kataloğa dön');
    if (npAvPill) {
      npAvPill.title = trText('Şarkı / Video Geçişi (⇧⌘S)');
      const songBtn = npAvPill.querySelector('[data-av="song"]');
      const vidBtn = npAvPill.querySelector('[data-av="video"]');
      if (songBtn) songBtn.textContent = trText('Şarkı');
      if (vidBtn) vidBtn.textContent = trText('Video');
    }
    if (npLikeBtn) npLikeBtn.title = trText('Beğen (⌘L)');
    if (!state.nowPlaying.title) {
      if (npTitleEl) npTitleEl.textContent = trText('Çalmaya hazır');
      if (npArtistEl) npArtistEl.textContent = trText('Bir şarkı seç');
      if (pArtistEl) pArtistEl.textContent = trText('Hazır');
    }
    if (npTabsRow) {
      const tabMap = { queue: 'Sıradaki', lyrics: 'Sözler', artist: 'Sanatçı' };
      npTabsRow.querySelectorAll('.s-tab').forEach((b) => {
        const key = tabMap[b.dataset.tab];
        if (key) b.textContent = trText(key);
      });
    }

    // 4) Alt oynatıcı çubuğu
    if (pArtEl) pArtEl.title = trText('Şu an çalıyor panelini aç/kapat');
    if (pLikeBtn) pLikeBtn.title = trText('Beğen (⌘L)');
    if (pDislikeBtn) pDislikeBtn.title = trText('Beğenme');
    if (pPrevBtn) pPrevBtn.title = trText('Önceki (⌥⌘←)');
    if (pPauseBtn) pPauseBtn.title = trText('Duraklat / Devam Et (⌘P)');
    if (pNextBtn) pNextBtn.title = trText('Sonraki (⌥⌘→)');
    if (pLyrBtn) pLyrBtn.title = trText('Şarkı Sözleri (⇧⌘L)');
    if (pQueueBtn) pQueueBtn.title = trText('Şu an çalıyor paneli (⇧⌘Q)');
    if (pVolBtn) pVolBtn.title = trText('Sesi Kapat / Aç');
    if (pMiniBtn) pMiniBtn.title = trText('Mini Oynatıcı (⇧⌘M)');
    if (pFullBtn) pFullBtn.title = trText('Tam Ekran Şu An Çalıyor / Karaoke (⇧⌘F)');

    // 5) Kenar kulakçıkları & Oynatıcı durumu (videoya dokunmadan)
    renderColumnEars();
    syncPlayerUI();
    if (state.npOpen) renderNpTab();

    // 6) Aktif ana görünümü yeniden çiz (öncelikle önbellekten, ağ isteği olmadan)
    const r = currentRoute();
    if (r.view === 'home' && state.homeData) {
      renderHomeView();
    } else if (r.view === 'explore' && state.exploreData) {
      renderExplorePage(state.exploreData);
    } else if (r.view === 'new' && state.newCache.has(state.newTab || 'all')) {
      renderNewReleasesPage(state.newCache.get(state.newTab || 'all'));
    } else if (r.view === 'history') {
      renderHistoryPage(state.historyRemote || { shelves: [] });
    } else if (r.view === 'stats') {
      window.__ytmExtras?.renderStatsPage?.(mainScroll);
    } else if (r.view === 'detail') {
      const cacheKey = `${r.browseId || ''}|${r.params || ''}`;
      const cachedDetail = state.detailCache.get(cacheKey);
      if (cachedDetail) {
        if (cachedDetail.isArtist && window.__ytmExtras) {
          window.__ytmExtras.renderArtistPage(cachedDetail, mainScroll);
        } else {
          renderDetailView(cachedDetail);
        }
      } else {
        renderRoute();
      }
    } else if (r.view === 'search' && state.lastSearchRes && state.lastSearchRes.query === r.query) {
      renderSearchView(state.lastSearchRes);
    } else {
      renderRoute();
    }

    if (window.__ytmMiniVisible) {
      window.__ytmStudio?.pushIPodSnapshot?.();
    }
  }

  // ---------- Başlatma ----------
  let booted = false;

  function bootIfReady() {
    const active = shouldShowStudio();
    rootEl.classList.toggle('ytm-studio-active', active);
    if (!active) return;

    if (!shell) {
      window.__ytmExtras?.preInit?.({ h, icon, fmtTime, state });
      window.__ytmSkins?.preInit?.({ h, icon, fmtTime, state });
      buildShell();
      const sharedCtx = {
        h,
        icon,
        fmtTime,
        state,
        shell,
        navigate,
        openOrPlay,
        openArtist,
        renderSubtitleWithArtist,
        syncTransportSkin() {
          syncTransportButtonsUI(state.nowPlaying.playing);
        },
        loadLibrary,
        renderHomeView,
        renderNpTab,
        setNpOpen,
        makeTrackRow,
        makeCard,
        makeShelfSection,
        currentRoute,
        invalidateDetailCache
      };
      window.__ytmExtras?.attach?.(sharedCtx);
      window.__ytmSkins?.attach?.(sharedCtx);
      if (!langListenerBound) {
        langListenerBound = true;
        window.__yooplaI18n?.onChange?.(refreshLanguage);
      }
    }
    if (!booted) {
      const cfg = window.__ytmAPI?.getYtCfg?.() || {};
      if (!cfg.apiKey) return; // ytcfg gelmesini bekle
      booted = true;
      const autoMood = window.__ytmExtras?.maybeApplyInitialAutoMood?.();
      if (autoMood && !state.activeMood) {
        state.activeMood = autoMood;
      }
      loadLibrary(false);
      renderRoute();
    }
    syncPlayerUI();
  }

  // Swift köprüsü API'si
  window.__ytmStudio = {
    refreshLanguage,
    playOrResumeSmart,
    startSmartPlayback,
    setEnabled(val) {
      state.enabled = !!val;
      bootIfReady();
    },
    setAccent(r, g, b) {
      if (window.__ytmSkins) {
        window.__ytmSkins.onAlbumAccent(r, g, b);
      } else {
        rootEl.style.setProperty('--acc', `rgb(${r}, ${g}, ${b})`);
        rootEl.style.setProperty('--acc-rgb', `${r}, ${g}, ${b}`);
      }
    },
    openSearch() {
      if (rootEl.classList.contains('ytm-studio-active')) openPalette();
    },
    openSearchWithQuery(q, fullPage = false) {
      if (!rootEl.classList.contains('ytm-studio-active')) return;
      if (fullPage) {
        closePalette();
        searchFilterCat = 'all';
        navigate({ view: 'search', query: q });
      } else {
        openPalette(q || '');
      }
    },
    closeSearch() {
      closePalette();
    },
    openArtist(name, browseId) {
      if (rootEl.classList.contains('ytm-studio-active')) openArtist(name, browseId);
    },
    openHistory() {
      if (rootEl.classList.contains('ytm-studio-active')) {
        if (state.layoutStage === 'deck') setLayoutStage('full', true);
        navigate({ view: 'history' });
      }
    },
    toggleDrawer() {
      if (rootEl.classList.contains('ytm-studio-active')) setNpOpen(!state.npOpen);
    },
    openLyrics() {
      if (rootEl.classList.contains('ytm-studio-active')) {
        setNpOpen(true);
        selectNpTab('lyrics');
      }
    },
    goBack() {
      if (rootEl.classList.contains('ytm-studio-active')) goBack();
    },
    goForward() {
      if (rootEl.classList.contains('ytm-studio-active')) goForward();
    },
    goHome() {
      if (rootEl.classList.contains('ytm-studio-active')) {
        if (state.layoutStage === 'deck') setLayoutStage('full', true);
        state.activeMood = '';
        navigate({ view: 'home', force: true });
      }
    },
    setLayoutStage(stage) {
      if (rootEl.classList.contains('ytm-studio-active')) setLayoutStage(stage, false);
    },
    stepLayout(delta) {
      if (rootEl.classList.contains('ytm-studio-active')) stepLayout(Number(delta) || 1);
    },
    getState() {
      return {
        route: currentRoute(),
        layoutStage: state.layoutStage,
        npOpen: state.npOpen,
        queueCount: state.queue.length,
        nowPlaying: state.nowPlaying
      };
    },
    pushIPodSnapshot() {
      try {
        const ctrls = window.__ytmAPI?.getPlaybackControls?.() || { volume: 75, repeatMode: 'NONE', shuffleActive: false };
        const q = Array.isArray(state.queue) ? state.queue : [];
        const curVid = state.nowPlaying?.videoId || '';
        let qIdx = q.findIndex((t) => t.selected || (curVid && t.videoId === curVid));
        if (qIdx < 0 && q.length) qIdx = 0;

        const playlists = [];
        const seenPl = new Set();
        const addPl = (title, sub, browseId, playlistId, videoId) => {
          const key = (browseId || playlistId || title || '').toLowerCase();
          if (!key || seenPl.has(key)) return;
          seenPl.add(key);
          playlists.push({
            title: String(title || '').slice(0, 60),
            sub: String(sub || '').slice(0, 48),
            browseId: browseId || '',
            playlistId: playlistId || '',
            videoId: videoId || ''
          });
        };
        addPl(trText('Beğenilen Müzikler'), trText('Otomatik liste'), 'VLLM', 'LM', '');
        for (const it of (state.library || [])) {
          if (it.category === 'artists') continue;
          addPl(
            it.title,
            it.subtitle || trText('Çalma listesi'),
            it.nav?.browseId || '',
            it.play?.playlistId || '',
            it.play?.videoId || ''
          );
          if (playlists.length >= 30) break;
        }

        const histRaw = window.__ytmExtras?.ext?.stats?.history || [];
        const history = histRaw.slice(0, 30).map((hItem) => ({
          title: String(hItem.title || '').slice(0, 60),
          artist: String(hItem.artist || '').slice(0, 48),
          duration: '',
          videoId: hItem.videoId || '',
          playlistId: '',
          active: !!(curVid && hItem.videoId === curVid)
        }));

        const payload = {
          volume: Math.round(Number(ctrls.volume ?? 75)),
          repeatMode: String(ctrls.repeatMode || 'NONE').toUpperCase(),
          shuffleActive: !!ctrls.shuffleActive,
          strictInstrumental: !!window.__ytmExtras?.ext?.strictInstrumental,
          queueIndex: q.length ? qIdx + 1 : 0,
          queueTotal: q.length,
          hasLyrics: !!state.lyricsBrowseId,
          queue: q.slice(0, 40).map((t, i) => ({
            title: String(t.title || '').slice(0, 60),
            artist: String(t.artist || t.subtitle || '').slice(0, 48),
            duration: String(t.duration || ''),
            videoId: t.videoId || t.play?.videoId || '',
            playlistId: t.playlistId || t.play?.playlistId || state.nowPlaying?.playlistId || '',
            active: i === qIdx
          })),
          playlists,
          history
        };
        window.__ytm?.postAction('ipodSnapshot', { payload: JSON.stringify(payload) });
      } catch (e) {}
    },
    async ipodFetchPlaylist(browseId) {
      if (!browseId || !window.__ytmAPI?.fetchBrowseDetail) return;
      try {
        const det = await window.__ytmAPI.fetchBrowseDetail(browseId);
        const tracks = (det?.tracks || []).slice(0, 50).map((tr) => ({
          title: String(tr.title || '').slice(0, 60),
          artist: String(tr.artist || tr.subtitle || '').slice(0, 48),
          duration: String(tr.duration || ''),
          videoId: tr.videoId || tr.play?.videoId || '',
          playlistId: tr.playlistId || tr.play?.playlistId || det.playlistId || '',
          active: !!(state.nowPlaying?.videoId && (tr.videoId || tr.play?.videoId) === state.nowPlaying.videoId)
        }));
        window.__ytm?.postAction('ipodPlaylistTracks', {
          payload: JSON.stringify({
            browseId,
            title: String(det?.title || trText('Çalma Listesi')).slice(0, 48),
            playlistId: det?.playlistId || '',
            tracks
          })
        });
      } catch (e) {
        window.__ytm?.postAction('ipodPlaylistTracks', {
          payload: JSON.stringify({ browseId, title: trText('Çalma Listesi'), playlistId: '', tracks: [] })
        });
      }
    },
    async ipodFetchLyrics() {
      try {
        const title = state.nowPlaying?.title || trText('Şarkı Sözleri');
        if (!state.lyricsBrowseId || !window.__ytmAPI?.fetchLyrics) {
          window.__ytm?.postAction('ipodLyrics', {
            payload: JSON.stringify({ title, lines: [trText('Bu parça için şarkı sözü bulunamadı.')] })
          });
          return;
        }
        const lyr = state.lyricsData?.lines?.length
          ? state.lyricsData
          : await window.__ytmAPI.fetchLyrics(state.lyricsBrowseId);
        let lines = [];
        if (lyr && Array.isArray(lyr.lines) && lyr.lines.length) {
          lines = lyr.lines
            .map((l) => String(typeof l === 'string' ? l : (l?.text || '')).trim())
            .filter((l, idx, arr) => l.length > 0 || (idx > 0 && arr[idx - 1].length > 0));
          if (lyr.source) lines.push('', String(lyr.source));
        } else if (lyr && typeof lyr.text === 'string' && lyr.text.trim()) {
          lines = lyr.text.split(/\r?\n/).map((l) => l.trim());
        }
        if (!lines.length) lines = [trText('Bu parça için şarkı sözü bulunamadı.')];
        window.__ytm?.postAction('ipodLyrics', {
          payload: JSON.stringify({ title, lines: lines.slice(0, 180) })
        });
      } catch (e) {
        window.__ytm?.postAction('ipodLyrics', {
          payload: JSON.stringify({ title: trText('Şarkı Sözleri'), lines: [trText('Şarkı sözleri yüklenemedi.')] })
        });
      }
    },
    ipodPlayTrack(videoId, playlistId) {
      if (!videoId || !window.__ytmAPI?.playEndpoint) return;
      const ep = playlistId ? { videoId, playlistId } : { videoId };
      window.__ytmAPI.playEndpoint(ep);
      setTimeout(() => window.__ytmStudio?.pushIPodSnapshot?.(), 700);
    },
    async ipodPlayPlaylist(browseId, shuffle) {
      if (!browseId || !window.__ytmAPI?.fetchBrowseDetail) return;
      try {
        const det = await window.__ytmAPI.fetchBrowseDetail(browseId);
        if (shuffle && det?.shufflePlay) {
          window.__ytmAPI.playEndpoint(det.shufflePlay);
        } else if (det?.playAll) {
          window.__ytmAPI.playEndpoint(det.playAll);
        } else if (det?.tracks?.length) {
          const list = det.tracks;
          const pick = shuffle ? list[Math.floor(Math.random() * list.length)] : list[0];
          const ep = pick.play || { videoId: pick.videoId, playlistId: det.playlistId || '' };
          window.__ytmAPI.playEndpoint(ep);
        }
        setTimeout(() => window.__ytmStudio?.pushIPodSnapshot?.(), 900);
      } catch (e) {}
    },
    ipodPlayMood(mood, sub) {
      if (window.__ytmExtras?.activateMoodAndPlay) {
        window.__ytmExtras.activateMoodAndPlay(mood, sub || 'all', true);
      }
      setTimeout(() => window.__ytmStudio?.pushIPodSnapshot?.(), 1400);
    },
    ipodToggleShuffle() {
      const s = !!window.__ytmAPI?.toggleShuffle?.();
      syncRepeatShuffleUI(window.__ytmAPI?.getPlaybackControls?.()?.repeatMode, s);
      window.__ytmStudio?.pushIPodSnapshot?.();
    },
    ipodCycleRepeat() {
      const mode = window.__ytmAPI?.toggleRepeat?.() || 'NONE';
      syncRepeatShuffleUI(mode, window.__ytmAPI?.getPlaybackControls?.()?.shuffleActive);
      window.__ytmStudio?.pushIPodSnapshot?.();
    },
    ipodToggleStrict() {
      window.__ytmExtras?.toggleStrictInstrumental?.();
      setTimeout(() => window.__ytmStudio?.pushIPodSnapshot?.(), 150);
    },
    ipodStartRadio() {
      const vid = state.nowPlaying?.videoId;
      if (vid && window.__ytmAPI?.startRadio) {
        window.__ytmAPI.startRadio(vid);
        setTimeout(() => window.__ytmStudio?.pushIPodSnapshot?.(), 900);
      }
    },
    async runSubpageAudit(targetSkin) {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const parseRGB = (str) => {
        if (!str) return null;
        const m = String(str).match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i);
        if (!m) return null;
        return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), a: m[4] == null ? 1 : Number(m[4]) };
      };
      const firstGradientColor = (bgImg) => {
        if (!bgImg || bgImg === 'none') return null;
        const matches = [...String(bgImg).matchAll(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/gi)];
        const opaque = matches.map((m) => ({ r: +m[1], g: +m[2], b: +m[3], a: m[4] == null ? 1 : +m[4] })).filter((c) => c.a >= 0.45);
        if (!opaque.length) return null;
        return opaque[Math.floor(opaque.length / 2)];
      };
      const effBg = (el) => {
        let cur = el;
        while (cur && cur !== document.documentElement) {
          const cs = getComputedStyle(cur);
          const gc = firstGradientColor(cs.backgroundImage);
          if (gc) return gc;
          const bg = parseRGB(cs.backgroundColor);
          if (bg && bg.a >= 0.45) return bg;
          cur = cur.parentElement;
        }
        return { r: 20, g: 20, b: 20, a: 1 };
      };
      const relLum = ({ r, g, b }) => {
        const ch = (v) => {
          const s = v / 255;
          return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
        };
        return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
      };
      const contrast = (c1, c2) => {
        const l1 = relLum(c1), l2 = relLum(c2);
        return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      };
      const isVis = (el) => {
        if (!el) return false;
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.1) return false;
        const r = el.getBoundingClientRect();
        return r.width > 1 && r.height > 1 && r.bottom > 0 && r.top < window.innerHeight;
      };

      const inspectNow = (label) => {
        const skin = shell?.getAttribute('data-skin') || 'studio-dark';
        const contrastIssues = [];
        const aspectIssues = [];
        const sel = [
          '.s-greet h1', '.s-greet p', '.s-sec-title', '.s-sec-kicker', '.s-sec-more',
          '.s-hero-title', '.s-hero-sub', '.s-primary-btn', '.s-ghost-btn', '.s-search-go-btn',
          '.s-chip', '.s-subchip', '.s-strict-toggle', '.s-nav-btn', '.s-tab',
          '.s-tile-title', '.s-card-title', '.s-tr-title', '.s-muted',
          '.s-kpi-val', '.s-pop-title', '.s-pop-btn', '.s-pop-check',
          '.s-modal h3', '.s-field label', '.s-field input', '.s-field select',
          '.s-about-sec-title', '.s-about-p', '.s-about-li', '.s-about-sub', '.s-about-badge', '.s-about-btn',
          '.sk-card-name', '.s-pal-all-btn', '.s-ctx-item'
        ].join(', ');

        const nodes = shell ? [...shell.querySelectorAll(sel)] : [];
        for (const el of nodes) {
          if (!isVis(el)) continue;
          const txt = (el.value || el.textContent || '').trim();
          if (!txt) continue;
          if (el.closest('.s-artist-hero') && !el.matches('.s-hero-title, .s-hero-sub, .s-primary-btn, .s-ghost-btn')) continue;
          const cs = getComputedStyle(el);
          const fg = parseRGB(cs.color);
          let bg = effBg(el);
          if (el.closest('.s-artist-hero') && (el.matches('.s-hero-title, .s-hero-sub, .s-sec-kicker'))) {
            bg = { r: 22, g: 22, b: 22, a: 1 };
          }
          if (!fg || !bg) continue;
          const cr = contrast(fg, bg);
          const minCr = el.matches('.s-muted, .s-sec-kicker, .s-hero-sub') ? 2.6 : 3.2;
          if (cr < minCr) {
            contrastIssues.push({
              cls: (el.className || el.tagName).toString().slice(0, 48),
              text: txt.slice(0, 32),
              cr: Number(cr.toFixed(2)),
              fg: cs.color,
              bg: `rgb(${bg.r},${bg.g},${bg.b})`
            });
          }
        }

        const imgs = shell ? [...shell.querySelectorAll('img, .sk-tt-platter, .sk-tt-label-img, .s-fx-a, .s-tile-fx')] : [];
        for (const el of imgs) {
          if (!isVis(el)) continue;
          if (el.classList.contains('s-artist-bg')) continue;
          const r = el.getBoundingClientRect();
          if (r.width < 18 || r.height < 18) continue;
          const ratio = r.width / r.height;
          if (Math.abs(ratio - 1) > 0.06) {
            aspectIssues.push({ cls: (el.className || el.tagName).toString().slice(0, 40), w: Math.round(r.width), h: Math.round(r.height), ratio: Number(ratio.toFixed(2)) });
          }
        }

        const hwDeck = shell?.querySelector('#sk-hardware-deck');
        const hwMounted = ['analog-deck', 'sony-walkman', 'ipod-classic', 'retro-winamp', 'vinyl-lounge'].includes(skin)
          ? !!(hwDeck && isVis(hwDeck))
          : true;

        return {
          screen: label,
          skin,
          hwMounted,
          contrastIssueCount: contrastIssues.length,
          contrastIssues: contrastIssues.slice(0, 8),
          aspectIssueCount: aspectIssues.length,
          aspectIssues: aspectIssues.slice(0, 5)
        };
      };

      const closeOverlays = () => {
        document.querySelectorAll('.s-modal-bg, .s-popover, .s-ctx-menu').forEach((el) => el.remove());
        closePalette();
      };

      const auditNoTrans = document.createElement('style');
      auditNoTrans.id = 'ytm-audit-notrans';
      auditNoTrans.textContent = '#ytm-studio, #ytm-studio * { transition: none !important; }';
      document.head.appendChild(auditNoTrans);

      if (targetSkin && window.__ytmSkins?.applySkin) {
        window.__ytmSkins.applySkin(targetSkin, false);
        await wait(260);
      }
      if (state.layoutStage !== 'full') {
        setLayoutStage('full', true);
        await wait(200);
      }
      setNpOpen(true);

      const results = [];
      try {
        // 1. Ana Sayfa (Work -> Jazz)
        closeOverlays();
        state.activeMood = '__work__';
        state.workSubFilter = 'jazz';
        navigate({ view: 'home', force: true });
        await wait(700);
        results.push(inspectNow('home_work_jazz'));

        // 2. Keşfet
        navigate({ view: 'explore', force: false });
        await wait(900);
        results.push(inspectNow('explore'));

        // 3. Yeni & Popüler
        navigate({ view: 'new', force: false });
        await wait(900);
        results.push(inspectNow('new_releases'));

        // 4. Geçmiş
        navigate({ view: 'history', force: false });
        await wait(500);
        results.push(inspectNow('history'));

        // 5. İstatistikler
        navigate({ view: 'stats', force: false });
        await wait(500);
        results.push(inspectNow('stats'));

        // 6. Playlist Detail (Beğenilen Müzikler / VLLM)
        navigate({ view: 'detail', browseId: 'VLLM', params: '' });
        await wait(900);
        results.push(inspectNow('playlist_detail'));

        // 7. Full Search Page
        navigate({ view: 'search', query: 'john coltrane' });
        await wait(1100);
        results.push(inspectNow('search_page'));

        // 8. Right Panel: Sözler & Sanatçı sekmeleri
        selectNpTab('lyrics');
        await wait(600);
        results.push(inspectNow('np_lyrics_tab'));

        selectNpTab('artist');
        await wait(700);
        results.push(inspectNow('np_artist_tab'));
        selectNpTab('queue');

        // 9. Odak (Pomodoro) popover
        const pomoBtn = shell.querySelector('#s-pomo-lbl')?.closest('button');
        if (pomoBtn) {
          pomoBtn.click();
          await wait(250);
          results.push(inspectNow('popover_pomodoro'));
          closeOverlays();
        }

        // 10. Uyku (Sleep Timer) popover
        const sleepBtn = shell.querySelector('#s-sleep-lbl')?.closest('button');
        if (sleepBtn) {
          sleepBtn.click();
          await wait(250);
          results.push(inspectNow('popover_sleep'));
          closeOverlays();
        }

        // 11. Skin Galerisi modal
        window.__ytmSkins?.openSkinModal?.();
        await wait(250);
        results.push(inspectNow('modal_skins'));
        closeOverlays();

        // 12. Yeni Çalma Listesi modal
        window.__ytmExtras?.openCreatePlaylistModal?.();
        await wait(250);
        results.push(inspectNow('modal_create_playlist'));
        closeOverlays();

        // 13. ⌘K Arama Paleti
        openPalette();
        await wait(250);
        results.push(inspectNow('palette_search'));
        closeOverlays();

        // 14. Hakkında & Yasal Modalı
        window.__ytmExtras?.openAboutModal?.();
        await wait(250);
        results.push(inspectNow('modal_about'));
        closeOverlays();
      } catch (e) {
        results.push({ screen: 'error', error: String(e) });
      } finally {
        auditNoTrans.remove();
        closeOverlays();
        state.activeMood = '__work__';
        navigate({ view: 'home', force: false });
      }

      const summary = {
        skin: shell?.getAttribute('data-skin') || 'studio-dark',
        screensChecked: results.length,
        totalContrastIssues: results.reduce((acc, r) => acc + (r.contrastIssueCount || 0), 0),
        totalAspectIssues: results.reduce((acc, r) => acc + (r.aspectIssueCount || 0), 0),
        allHwMounted: results.every((r) => r.hwMounted !== false),
        results
      };
      window.__ytm?.postAction('writeSubpageAudit', { payload: JSON.stringify(summary, null, 2) });
      return summary;
    }
  };

  setInterval(bootIfReady, 600);
  bootIfReady();
})();
