(function () {
  if (window.__ytmAPI) return;
  const L = (tr, en) => (window.__yooplaI18n ? window.__yooplaI18n.L(tr, en) : tr);

  // ---------- Yardımcı ayrıştırıcılar ----------

  function runsText(obj) {
    if (!obj) return '';
    if (typeof obj === 'string') return obj;
    if (obj.simpleText) return obj.simpleText;
    if (Array.isArray(obj.runs)) return obj.runs.map((r) => r.text || '').join('');
    return '';
  }

  function bestThumb(obj) {
    const arr =
      obj?.musicThumbnailRenderer?.thumbnail?.thumbnails ||
      obj?.croppedSquareThumbnailRenderer?.thumbnail?.thumbnails ||
      obj?.thumbnail?.thumbnails ||
      obj?.thumbnails ||
      (Array.isArray(obj) ? obj : null);
    if (!arr || !arr.length) return '';
    // En yüksek çözünürlüklü ama aşırı dev olmayan görseli seç
    const sorted = arr.slice().sort((a, b) => (b.width || 0) - (a.width || 0));
    return sorted[0]?.url || '';
  }

  function thumbForList(t) {
    const u = bestThumb(t);
    return u ? u.replace(/=w\d+-h\d+([^&]*)/, '=w120-h120$1') : '';
  }

  function extractEndpoint(ep) {
    if (!ep) return null;
    if (ep.watchEndpoint) {
      return {
        type: 'watch',
        videoId: ep.watchEndpoint.videoId || '',
        playlistId: ep.watchEndpoint.playlistId || '',
        params: ep.watchEndpoint.params || '',
        raw: ep
      };
    }
    if (ep.watchPlaylistEndpoint) {
      return {
        type: 'watchPlaylist',
        playlistId: ep.watchPlaylistEndpoint.playlistId || '',
        params: ep.watchPlaylistEndpoint.params || '',
        raw: ep
      };
    }
    if (ep.browseEndpoint) {
      return {
        type: 'browse',
        browseId: ep.browseEndpoint.browseId || '',
        params: ep.browseEndpoint.params || '',
        pageType: ep.browseEndpoint.browseEndpointContextSupportedConfigs?.browseEndpointContextMusicConfig?.pageType || '',
        raw: ep
      };
    }
    return null;
  }

  function findPlayEndpoint(item) {
    const overlay = item?.thumbnailOverlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer?.playNavigationEndpoint;
    if (overlay) return extractEndpoint(overlay);
    if (item?.overlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer?.playNavigationEndpoint) {
      return extractEndpoint(item.overlay.musicItemThumbnailOverlayRenderer.content.musicPlayButtonRenderer.playNavigationEndpoint);
    }
    const nav = extractEndpoint(item?.navigationEndpoint);
    if (nav && (nav.type === 'watch' || nav.type === 'watchPlaylist')) return nav;
    const menuItems = item?.menu?.menuRenderer?.items || [];
    for (const mi of menuItems) {
      const mEp = mi?.menuNavigationItemRenderer?.navigationEndpoint;
      if (mEp?.watchEndpoint || mEp?.watchPlaylistEndpoint) return extractEndpoint(mEp);
    }
    if (nav?.type === 'browse' && nav.browseId?.startsWith('VL')) {
      const pid = nav.browseId.slice(2);
      return { type: 'watchPlaylist', playlistId: pid, params: '', raw: { watchPlaylistEndpoint: { playlistId: pid } } };
    }
    return null;
  }

  function extractLinkedMeta(runsArr, menuItems) {
    let artistBrowseId = '';
    let artistName = '';
    let albumBrowseId = '';
    let albumName = '';
    let radioEndpoint = null;
    let setVideoId = '';

    for (const run of runsArr || []) {
      const ep = extractEndpoint(run?.navigationEndpoint);
      if (!ep || ep.type !== 'browse') continue;
      if (!artistBrowseId && (ep.pageType === 'MUSIC_PAGE_TYPE_ARTIST' || ep.pageType === 'MUSIC_PAGE_TYPE_USER_CHANNEL' || ep.browseId.startsWith('UC'))) {
        artistBrowseId = ep.browseId;
        artistName = run.text || '';
      } else if (!albumBrowseId && (ep.pageType === 'MUSIC_PAGE_TYPE_ALBUM' || ep.browseId.startsWith('MPRE'))) {
        albumBrowseId = ep.browseId;
        albumName = run.text || '';
      }
    }

    for (const mi of menuItems || []) {
      const navEp = mi?.menuNavigationItemRenderer?.navigationEndpoint;
      const svcEp = mi?.menuServiceItemRenderer?.serviceEndpoint;
      if (navEp) {
        const ep = extractEndpoint(navEp);
        if (!radioEndpoint && (ep?.playlistId?.startsWith('RD') || /radio/i.test(mi?.menuNavigationItemRenderer?.icon?.iconType || ''))) {
          radioEndpoint = ep;
        }
        if (ep?.type === 'browse') {
          if (!artistBrowseId && (ep.pageType === 'MUSIC_PAGE_TYPE_ARTIST' || ep.browseId.startsWith('UC'))) {
            artistBrowseId = ep.browseId;
          } else if (!albumBrowseId && (ep.pageType === 'MUSIC_PAGE_TYPE_ALBUM' || ep.browseId.startsWith('MPRE'))) {
            albumBrowseId = ep.browseId;
          }
        }
      }
      if (svcEp?.playlistEditEndpoint?.actions?.length) {
        for (const act of svcEp.playlistEditEndpoint.actions) {
          if (act.setVideoId && !setVideoId) setVideoId = act.setVideoId;
        }
      }
    }
    return { artistBrowseId, artistName, albumBrowseId, albumName, radioEndpoint, setVideoId };
  }

  function parseTwoRowItem(r) {
    if (!r) return null;
    const title = runsText(r.title);
    if (!title) return null;
    const subtitle = runsText(r.subtitle);
    const thumb = bestThumb(r.thumbnailRenderer);
    const nav = extractEndpoint(r.navigationEndpoint);
    const play = findPlayEndpoint(r);
    const meta = extractLinkedMeta(r.subtitle?.runs, r.menu?.menuRenderer?.items);
    const isRound =
      r.aspectRatio === 'MUSIC_TWO_ROW_ITEM_THUMBNAIL_ASPECT_RATIO_CIRCLE' ||
      nav?.pageType === 'MUSIC_PAGE_TYPE_ARTIST' ||
      nav?.pageType === 'MUSIC_PAGE_TYPE_USER_CHANNEL';
    return {
      kind: 'card',
      title,
      subtitle,
      thumb,
      nav,
      play,
      videoId: play?.videoId || '',
      playlistId: play?.playlistId || (nav?.browseId?.startsWith('VL') ? nav.browseId.slice(2) : ''),
      artistBrowseId: isRound && nav?.browseId ? nav.browseId : meta.artistBrowseId,
      artistName: meta.artistName,
      albumBrowseId: nav?.pageType === 'MUSIC_PAGE_TYPE_ALBUM' ? nav.browseId : meta.albumBrowseId,
      albumName: meta.albumName,
      radioEndpoint: meta.radioEndpoint,
      isRound
    };
  }

  function parseListItem(r, fallbackPlaylistId) {
    if (!r) return null;
    const cols = r.flexColumns || [];
    const col0 = cols[0]?.musicResponsiveListItemFlexColumnRenderer?.text;
    const col1 = cols[1]?.musicResponsiveListItemFlexColumnRenderer?.text;
    const col2 = cols[2]?.musicResponsiveListItemFlexColumnRenderer?.text;
    const title = runsText(col0);
    if (!title) return null;
    const subtitle = runsText(col1) || runsText(col2);
    const fixedCols = r.fixedColumns || [];
    const duration = runsText(fixedCols[0]?.musicResponsiveListItemFixedColumnRenderer?.text);
    const thumb = bestThumb(r.thumbnail);

    let nav = extractEndpoint(r.navigationEndpoint);
    let play = findPlayEndpoint(r);
    const runs0 = col0?.runs || [];
    for (const run of runs0) {
      if (run.navigationEndpoint) {
        const ep = extractEndpoint(run.navigationEndpoint);
        if (ep?.type === 'watch' && !play) play = ep;
        if (!nav) nav = ep;
      }
    }
    if (!play && r.playlistItemData?.videoId) {
      play = {
        type: 'watch',
        videoId: r.playlistItemData.videoId,
        playlistId: fallbackPlaylistId || '',
        raw: { watchEndpoint: { videoId: r.playlistItemData.videoId, playlistId: fallbackPlaylistId || undefined } }
      };
    }

    const allMetaRuns = [...(col1?.runs || []), ...(col2?.runs || [])];
    const meta = extractLinkedMeta(allMetaRuns, r.menu?.menuRenderer?.items);
    const setVideoId = r.playlistItemData?.playlistSetVideoId || meta.setVideoId || '';

    const isRound =
      nav?.pageType === 'MUSIC_PAGE_TYPE_ARTIST' ||
      nav?.pageType === 'MUSIC_PAGE_TYPE_USER_CHANNEL' ||
      !!nav?.browseId?.startsWith('UC');
    const isBrowseCard =
      isRound ||
      nav?.type === 'browse' && (
        nav.pageType === 'MUSIC_PAGE_TYPE_PLAYLIST' ||
        nav.pageType === 'MUSIC_PAGE_TYPE_ALBUM' ||
        nav.browseId?.startsWith('VL') ||
        nav.browseId?.startsWith('MPRE') ||
        nav.browseId?.startsWith('RDCLAK')
      );
    const derivedPlId =
      play?.playlistId ||
      fallbackPlaylistId ||
      (nav?.browseId?.startsWith('VL') ? nav.browseId.slice(2) : '');
    return {
      kind: isBrowseCard ? 'card' : 'track',
      title,
      subtitle,
      duration,
      thumb,
      nav,
      play,
      videoId: play?.videoId || r.playlistItemData?.videoId || '',
      playlistId: derivedPlId,
      setVideoId,
      artistBrowseId: isRound && nav?.browseId ? nav.browseId : meta.artistBrowseId,
      artistName: meta.artistName,
      albumBrowseId: nav?.pageType === 'MUSIC_PAGE_TYPE_ALBUM' ? nav.browseId : meta.albumBrowseId,
      albumName: meta.albumName,
      radioEndpoint: meta.radioEndpoint,
      isRound
    };
  }

  // ---------- Kimlik doğrulamalı YouTube Music InnerTube istemcisi ----------

  function getCookie(name) {
    const m = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
    return m ? decodeURIComponent(m[1]) : '';
  }

  async function sha1Hex(str) {
    const buf = new TextEncoder().encode(str);
    const hash = await crypto.subtle.digest('SHA-1', buf);
    return Array.from(new Uint8Array(hash))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }

  function getYtCfg() {
    const cfg = window.ytcfg;
    if (!cfg) return {};
    if (typeof cfg.get === 'function') {
      return {
        apiKey: cfg.get('INNERTUBE_API_KEY'),
        context: cfg.get('INNERTUBE_CONTEXT'),
        clientVersion: cfg.get('INNERTUBE_CLIENT_VERSION'),
        sessionIndex: cfg.get('SESSION_INDEX'),
        delegatedSessionId: cfg.get('DELEGATED_SESSION_ID'),
        visitorData: cfg.get('VISITOR_DATA'),
        loggedIn: cfg.get('LOGGED_IN')
      };
    }
    const d = cfg.data_ || {};
    return {
      apiKey: d.INNERTUBE_API_KEY,
      context: d.INNERTUBE_CONTEXT,
      clientVersion: d.INNERTUBE_CLIENT_VERSION,
      sessionIndex: d.SESSION_INDEX,
      delegatedSessionId: d.DELEGATED_SESSION_ID,
      visitorData: d.VISITOR_DATA,
      loggedIn: d.LOGGED_IN
    };
  }

  async function apiPost(endpoint, body) {
    const cfg = getYtCfg();
    if (!cfg.apiKey || !cfg.context) {
      throw new Error('ytcfg henüz hazır değil');
    }

    const headers = {
      'Content-Type': 'application/json',
      'X-Origin': location.origin,
      'X-Youtube-Client-Name': '67',
      'X-Youtube-Client-Version': cfg.clientVersion || '1.20250101.01.00',
      'X-Goog-AuthUser': String(cfg.sessionIndex ?? '0')
    };
    if (cfg.delegatedSessionId) {
      headers['X-Goog-PageId'] = String(cfg.delegatedSessionId);
    }
    if (cfg.visitorData) {
      headers['X-Goog-Visitor-Id'] = String(cfg.visitorData);
    }

    const sapisid = getCookie('__Secure-3PAPISID') || getCookie('SAPISID');
    if (sapisid) {
      const ts = Math.floor(Date.now() / 1000);
      const digest = await sha1Hex(`${ts} ${sapisid} ${location.origin}`);
      headers['Authorization'] = `SAPISIDHASH ${ts}_${digest}`;
    }

    const payload = Object.assign({}, body, { context: cfg.context });
    const res = await fetch(`/youtubei/v1/${endpoint}?key=${encodeURIComponent(cfg.apiKey)}&prettyPrint=false`, {
      method: 'POST',
      credentials: 'include',
      headers,
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  function isLoggedIn() {
    const cfg = getYtCfg();
    if (cfg.loggedIn === false) return false;
    return !!(getCookie('__Secure-3PAPISID') || getCookie('SAPISID') || cfg.loggedIn);
  }

  // ---------- Veri çekiciler ----------

  const SEARCH_PARAMS = {
    songs: 'EgWKAQIIAWoOEAQQDhAKEAMQBRAVEAk%3D',
    videos: 'EgWKAQIQAWoOEAQQDhAKEAMQBRAVEAk%3D',
    albums: 'EgWKAQIYAWoOEAQQDhAKEAMQBRAVEAk%3D',
    artists: 'EgWKAQIgAWoOEAQQDhAKEAMQBRAVEAk%3D',
    featuredPlaylists: 'EgeKAQQoADgBag4QBBAOEAoQAxAFEBUQCQ%3D%3D',
    communityPlaylists: 'EgeKAQQoAEABag4QBBAOEAoQAxAFEBUQCQ%3D%3D'
  };

  function classifySearchItem(it) {
    if (!it) return 'tracks';
    const bid = it.nav?.browseId || '';
    const pt = it.nav?.pageType || '';
    const sub = it.subtitle || '';
    if (it.isRound || pt === 'MUSIC_PAGE_TYPE_ARTIST' || pt === 'MUSIC_PAGE_TYPE_USER_CHANNEL' || bid.startsWith('UC')) {
      return 'artists';
    }
    if (pt === 'MUSIC_PAGE_TYPE_ALBUM' || bid.startsWith('MPRE') || /^\s*(album|albüm|ep|single)\b/i.test(sub)) {
      return 'albums';
    }
    if (pt === 'MUSIC_PAGE_TYPE_PLAYLIST' || bid.startsWith('VL') || bid.startsWith('RDCLAK') || /^\s*(playlist|çalma listesi|oynatma listesi|liste|mix)\b/i.test(sub)) {
      return 'playlists';
    }
    return 'tracks';
  }

  function parseShelvesFromSectionList(sectionList) {
    const contents = sectionList?.contents || [];
    const shelves = [];
    const loose = { tracks: [], playlists: [], albums: [], artists: [] };

    const pushLooseItem = (parsed) => {
      if (!parsed) return;
      const bucket = classifySearchItem(parsed);
      if (bucket === 'tracks') {
        loose.tracks.push(Object.assign({}, parsed, { kind: 'track' }));
      } else if (bucket === 'artists') {
        loose.artists.push(Object.assign({}, parsed, { kind: 'card', isRound: true }));
      } else if (bucket === 'albums') {
        loose.albums.push(Object.assign({}, parsed, { kind: 'card', isRound: false }));
      } else {
        loose.playlists.push(Object.assign({}, parsed, { kind: 'card', isRound: false }));
      }
    };

    for (const block of contents) {
      if (block.musicResponsiveListItemRenderer) {
        pushLooseItem(parseListItem(block.musicResponsiveListItemRenderer));
        continue;
      }
      if (block.musicTwoRowItemRenderer) {
        pushLooseItem(parseTwoRowItem(block.musicTwoRowItemRenderer));
        continue;
      }

      const carousel = block.musicCarouselShelfRenderer;
      if (carousel) {
        const hdr = carousel.header?.musicCarouselShelfBasicHeaderRenderer;
        const title = runsText(hdr?.title);
        const strapline = runsText(hdr?.strapline);
        const moreNav = extractEndpoint(hdr?.moreContentButton?.buttonRenderer?.navigationEndpoint);
        const items = [];
        for (const it of carousel.contents || []) {
          const parsed = it.musicTwoRowItemRenderer
            ? parseTwoRowItem(it.musicTwoRowItemRenderer)
            : parseListItem(it.musicResponsiveListItemRenderer);
          if (parsed) items.push(parsed);
        }
        if (items.length) {
          shelves.push({
            title: title || 'Önerilenler',
            strapline,
            moreNav,
            layout: items[0].kind === 'track' ? 'tracks' : 'cards',
            items
          });
        }
        continue;
      }

      const shelf = block.musicShelfRenderer;
      if (shelf) {
        const title = runsText(shelf.title);
        const items = [];
        for (const it of shelf.contents || []) {
          const parsed = parseListItem(it.musicResponsiveListItemRenderer);
          if (parsed) items.push(parsed);
        }
        if (items.length) {
          const isCardShelf =
            /playlist|liste|album|albüm|artist|sanatçı|profile/i.test(title) ||
            items.every((x) => x.kind === 'card');
          shelves.push({
            title: title || '',
            strapline: '',
            layout: isCardShelf ? 'cards' : 'tracks',
            items: isCardShelf ? items.map((x) => Object.assign({}, x, { kind: 'card' })) : items
          });
        }
        continue;
      }

      const grid = block.gridRenderer;
      if (grid) {
        const title = runsText(grid.header?.gridHeaderRenderer?.title);
        const items = [];
        for (const it of grid.items || []) {
          const parsed = parseTwoRowItem(it.musicTwoRowItemRenderer);
          if (parsed) items.push(parsed);
        }
        if (items.length) {
          shelves.push({ title: title || '', strapline: '', layout: 'cards', items });
        }
        continue;
      }

      const itemSec = block.itemSectionRenderer;
      if (itemSec?.contents) {
        const directOnly = itemSec.contents.every(
          (c) => c.musicResponsiveListItemRenderer || c.musicTwoRowItemRenderer
        );
        if (directOnly) {
          for (const c of itemSec.contents) {
            if (c.musicResponsiveListItemRenderer) pushLooseItem(parseListItem(c.musicResponsiveListItemRenderer));
            else if (c.musicTwoRowItemRenderer) pushLooseItem(parseTwoRowItem(c.musicTwoRowItemRenderer));
          }
        } else {
          shelves.push(...parseShelvesFromSectionList({ contents: itemSec.contents }));
        }
      }
    }

    if (loose.tracks.length) {
      shelves.push({ title: 'Şarkılar', strapline: '', layout: 'tracks', items: loose.tracks });
    }
    if (loose.albums.length) {
      shelves.push({ title: 'Albümler', strapline: '', layout: 'cards', items: loose.albums });
    }
    if (loose.playlists.length) {
      shelves.push({ title: L('Çalma Listeleri', 'Playlists'), strapline: '', layout: 'cards', items: loose.playlists });
    }
    if (loose.artists.length) {
      shelves.push({ title: 'Sanatçılar', strapline: '', layout: 'cards', items: loose.artists });
    }

    return shelves;
  }

  async function fetchHome(params) {
    const body = { browseId: 'FEmusic_home' };
    if (params) body.params = params;
    const data = await apiPost('browse', body);

    const tab = data?.contents?.singleColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer;
    const sectionList = tab?.content?.sectionListRenderer;
    const chipCloud =
      sectionList?.header?.chipCloudRenderer ||
      data?.header?.musicHeaderRenderer?.header?.chipCloudRenderer;

    const chips = (chipCloud?.chips || [])
      .map((c) => {
        const r = c.chipCloudChipRenderer;
        if (!r) return null;
        return {
          title: runsText(r.text),
          selected: !!r.isSelected,
          params: r.navigationEndpoint?.browseEndpoint?.params || ''
        };
      })
      .filter((c) => c && c.title);

    const shelves = parseShelvesFromSectionList(sectionList);

    // 4x2 Hızlı Devam Izgarası: kart veya parça içeren ilk uygun öğelerden 8 tane oluştur
    const quick = [];
    const seen = new Set();
    const pickFrom = (list) => {
      for (const it of list) {
        if (quick.length >= 8) break;
        const key = (it.title + '|' + (it.thumb || '')).toLowerCase();
        if (seen.has(key) || !it.thumb) continue;
        seen.add(key);
        quick.push(it);
      }
    };

    // Önce "Listen again / Tekrar dinle / From your library / Kitaplığından / Mixed for you" raflarını tercih et
    const priorityIdx = shelves.findIndex((s) =>
      /again|tekrar|library|kitapl|mix|quick|hızlı/i.test(s.title)
    );
    if (priorityIdx >= 0) pickFrom(shelves[priorityIdx].items);
    for (const s of shelves) {
      if (quick.length >= 8) break;
      pickFrom(s.items);
    }

    return { chips, quick, shelves };
  }

  async function fetchCuratedMood(queries, shelfTitles, existingChips) {
    const qPrimary = queries[0];
    const qSecondary = queries[1] || queries[0];
    const qAlbum = queries[2] || qSecondary;

    const [featRes, commRes1, commRes2, albumRes, songRes] = await Promise.all([
      fetchSearch(qPrimary, SEARCH_PARAMS.featuredPlaylists).catch(() => ({ shelves: [] })),
      fetchSearch(qPrimary, SEARCH_PARAMS.communityPlaylists).catch(() => ({ shelves: [] })),
      qSecondary !== qPrimary
        ? fetchSearch(qSecondary, SEARCH_PARAMS.communityPlaylists).catch(() => ({ shelves: [] }))
        : Promise.resolve({ shelves: [] }),
      fetchSearch(qAlbum, SEARCH_PARAMS.albums).catch(() => ({ shelves: [] })),
      fetchSearch(qPrimary, SEARCH_PARAMS.songs).catch(() => ({ shelves: [] }))
    ]);

    const seen = new Set();
    const featuredPlaylists = [];
    const communityPlaylists = [];
    const albums = [];
    const tracks = [];

    const itemKey = (item) => (item?.nav?.browseId || item?.playlistId || item?.videoId || item?.title || '').toLowerCase();

    const addUnique = (arr, item, asKind = 'card') => {
      if (!item || !item.title || !item.thumb) return;
      if (asKind === 'card' && item.isRound) return;
      const key = itemKey(item);
      if (!key || seen.has(key)) return;
      seen.add(key);
      arr.push(Object.assign({}, item, { kind: asKind, isRound: false }));
    };

    const harvestCards = (res, targetArr) => {
      if (res?.topResult?.thumb && res.topResult.nav?.type === 'browse' && !res.topResult.isRound) {
        addUnique(targetArr, res.topResult, 'card');
      }
      for (const s of res?.shelves || []) {
        for (const it of s.items || []) {
          if (it.nav?.type === 'browse' || it.playlistId) {
            addUnique(targetArr, it, 'card');
          }
        }
      }
    };

    harvestCards(featRes, featuredPlaylists);
    harvestCards(commRes1, communityPlaylists);
    harvestCards(commRes2, communityPlaylists);
    harvestCards(albumRes, albums);

    for (const s of songRes?.shelves || []) {
      for (const it of s.items || []) {
        if (it.play || it.videoId) {
          addUnique(tracks, it, 'track');
        }
      }
    }

    // Üst 4x2 hızlı başlatma kutuları: 5 resmi editör listesi + 3 seçkin küratör listesi
    const quick = [];
    const quickKeys = new Set();
    const pushQuick = (it) => {
      if (!it || quick.length >= 8) return;
      const k = itemKey(it);
      if (quickKeys.has(k)) return;
      quickKeys.add(k);
      quick.push(it);
    };
    featuredPlaylists.slice(0, 5).forEach(pushQuick);
    communityPlaylists.slice(0, 3).forEach(pushQuick);
    for (const it of [...featuredPlaylists, ...communityPlaylists, ...albums, ...tracks]) {
      if (quick.length >= 8) break;
      pushQuick(it);
    }

    // Üstteki 8 hızlı kutuda gösterilen listelerin aynısını hemen alttaki rafta tekrarlama
    const allPlaylists = [...featuredPlaylists, ...communityPlaylists];
    const remainingPlaylists = allPlaylists.filter((it) => !quickKeys.has(itemKey(it)));
    const shelf1Items = remainingPlaylists.length >= 8
      ? remainingPlaylists.slice(0, 16)
      : [...remainingPlaylists, ...allPlaylists.filter((it) => !remainingPlaylists.includes(it))].slice(0, 16);
    const shelf1Set = new Set(shelf1Items.map(itemKey));
    const shelf2Items = allPlaylists.filter((it) => !quickKeys.has(itemKey(it)) && !shelf1Set.has(itemKey(it))).slice(0, 16);

    const shelves = [];
    if (shelf1Items.length) {
      shelves.push({
        title: shelfTitles[0],
        strapline: L('Resmi & Seçkin Listeler', 'Official & Curated Playlists'),
        layout: 'cards',
        items: shelf1Items
      });
    }
    if (shelf2Items.length >= 4) {
      shelves.push({
        title: shelfTitles[1],
        strapline: L('Küratörlü Koleksiyonlar', 'Curated Collections'),
        layout: 'cards',
        items: shelf2Items
      });
    }
    if (albums.length) {
      shelves.push({
        title: shelfTitles[3] || `${shelfTitles[1]} • ${L('Albümler', 'Albums')}`,
        strapline: L('Enstrümantal Albümler', 'Instrumental Albums'),
        layout: 'cards',
        items: albums.slice(0, 16)
      });
    }
    if (tracks.length) {
      shelves.push({
        title: shelfTitles[2],
        strapline: L('Hemen Çal', 'Quick Play'),
        layout: 'tracks',
        items: tracks.slice(0, 12)
      });
    }

    return { chips: existingChips || [], quick, shelves };
  }

  function workSubfilterConfig(key) {
    const map = {
      chill: {
        queries: ['chill lounge instrumental', 'downtempo chillout cafe lounge instrumental', 'chill lounge instrumental album'],
        titles: [
          L('Chill Lounge Listeleri', 'Chill Lounge Playlists'),
          L('Cafe & Downtempo Koleksiyonları', 'Cafe & Downtempo Collections'),
          L('Sözsüz Chill Parçaları', 'Instrumental Chill Tracks'),
          L('Chill & Lounge Albümleri', 'Chill & Lounge Albums')
        ]
      },
      jazz: {
        queries: ['smooth jazz instrumental', 'bossa nova cafe jazz piano instrumental', 'instrumental jazz cafe album'],
        titles: [
          L('Jazz & Bossa Nova Listeleri', 'Jazz & Bossa Nova Playlists'),
          L('Smooth & Cafe Jazz Seçkisi', 'Smooth & Cafe Jazz Picks'),
          L('Enstrümantal Jazz Parçaları', 'Instrumental Jazz Tracks'),
          L('Enstrümantal Jazz Albümleri', 'Instrumental Jazz Albums')
        ]
      },
      lofi: {
        queries: ['lofi hip hop beats study', 'chillhop instrumental study beats', 'lofi beats instrumental album'],
        titles: [
          L('Lo-Fi Çalışma Listeleri', 'Lo-Fi Study Playlists'),
          L('Chillhop & Study Beats', 'Chillhop & Study Beats'),
          L('Lo-Fi Parçaları', 'Lo-Fi Tracks'),
          L('Lo-Fi & Chillhop Albümleri', 'Lo-Fi & Chillhop Albums')
        ]
      },
      piano: {
        queries: ['classical piano focus instrumental', 'neoclassical solo piano instrumental', 'solo piano neoclassical instrumental'],
        titles: [
          L('Piyano & Neoklasik Listeler', 'Piano & Neoclassical Playlists'),
          L('Solo Piyano & Modern Klasik Koleksiyonlar', 'Solo Piano & Modern Classical'),
          L('Enstrümantal Piyano Parçaları', 'Instrumental Piano Tracks'),
          L('Sakin Piyano & Neoklasik Albümler', 'Calm Piano & Neoclassical Albums')
        ]
      },
      ambient: {
        queries: ['deep focus ambient electronic', 'ambient soundscape study instrumental', 'deep ambient focus album'],
        titles: [
          L('Derin Ambient Listeleri', 'Deep Ambient Playlists'),
          L('Odak Ses Alanları & Soundscape', 'Focus Soundscapes'),
          L('Sakin Ambient Akışı', 'Calm Ambient Flow'),
          L('Ambient & Atmosferik Albümler', 'Ambient & Atmospheric Albums')
        ]
      },
      focus: {
        queries: ['deep focus study instrumental', 'concentration work instrumental music', 'focus instrumental work album'],
        titles: [
          L('Derin Odak (Focus) Listeleri', 'Deep Focus Playlists'),
          L('Konsantrasyon & Çalışma Koleksiyonları', 'Concentration & Work Collections'),
          L('Sözsüz Odak Parçaları', 'Instrumental Focus Tracks'),
          L('Odak & Çalışma Albümleri', 'Focus & Work Albums')
        ]
      }
    };
    return map[key] || null;
  }

  async function fetchWorkInstrumental(existingChips, focusParams, subFilter = 'all') {
    if (subFilter === 'focus') {
      const fCfg = workSubfilterConfig('focus');
      const [f, curatedFocus] = await Promise.all([
        focusParams ? fetchHome(focusParams).catch(() => null) : Promise.resolve(null),
        fetchCuratedMood(fCfg.queries, fCfg.titles, existingChips)
      ]);
      if (f && (f.shelves?.length || 0) >= 2) {
        const mergedQuick = [...(f.quick || []), ...(curatedFocus.quick || [])].slice(0, 8);
        return {
          chips: existingChips || [],
          quick: mergedQuick,
          shelves: [...(f.shelves || []), ...(curatedFocus.shelves || [])]
        };
      }
      return curatedFocus;
    }
    const subCfg = subFilter && subFilter !== 'all' ? workSubfilterConfig(subFilter) : null;
    if (subCfg) {
      return fetchCuratedMood(subCfg.queries, subCfg.titles, existingChips);
    }

    const [chillJazz, lofiFocus, pianoFocus, focusFeed] = await Promise.all([
      fetchCuratedMood(
        ['chill lounge instrumental', 'bossa nova cafe jazz instrumental', 'chill jazz lounge album'],
        [
          L('Chill Lounge & Jazz', 'Chill Lounge & Jazz'),
          L('Cafe & Bossa Nova Listeleri', 'Cafe & Bossa Nova Playlists'),
          L('Sözsüz Lounge & Jazz Parçaları', 'Instrumental Lounge & Jazz Tracks'),
          L('Chill & Jazz Albümleri', 'Chill & Jazz Albums')
        ],
        existingChips
      ),
      fetchCuratedMood(
        ['lofi hip hop beats study', 'instrumental focus work music', 'lofi study beats album'],
        [
          L('Sözsüz Çalışma & Lo-Fi', 'Instrumental Work & Lo-Fi'),
          L('Derin Odak Koleksiyonları', 'Deep Focus Collections'),
          L('Sözsüz Odak Parçaları', 'Instrumental Focus Tracks'),
          L('Lo-Fi & Çalışma Albümleri', 'Lo-Fi & Work Albums')
        ],
        existingChips
      ),
      fetchCuratedMood(
        ['classical piano focus instrumental', 'neoclassical solo piano instrumental', 'solo piano neoclassical'],
        [
          L('Piyano & Neoklasik Odak', 'Piano & Neoclassical Focus'),
          L('Modern Klasik & Ambient', 'Modern Classical & Ambient'),
          L('Enstrümantal Piyano Parçaları', 'Instrumental Piano Tracks'),
          L('Piyano & Klasik Albümler', 'Piano & Classical Albums')
        ],
        existingChips
      ),
      focusParams ? fetchHome(focusParams).catch(() => null) : Promise.resolve(null)
    ]);

    const quick = [];
    const seenQ = new Set();
    const addQ = (it) => {
      if (!it || !it.thumb || quick.length >= 8) return;
      const k = (it.videoId || it.nav?.browseId || it.title).toLowerCase();
      if (seenQ.has(k)) return;
      seenQ.add(k);
      quick.push(it);
    };
    chillJazz.quick.slice(0, 3).forEach(addQ);
    lofiFocus.quick.slice(0, 2).forEach(addQ);
    pianoFocus.quick.slice(0, 2).forEach(addQ);
    (focusFeed?.quick || []).slice(0, 2).forEach(addQ);
    chillJazz.quick.forEach(addQ);
    lofiFocus.quick.forEach(addQ);

    const focusShelves = (focusFeed?.shelves || []).slice(0, 2).map((s) =>
      Object.assign({}, s, { strapline: s.strapline || L('Focus • Sana özel', 'Focus • For you') })
    );
    const shelves = [
      ...chillJazz.shelves.slice(0, 1),
      ...lofiFocus.shelves.slice(0, 1),
      ...pianoFocus.shelves.slice(0, 1),
      ...focusShelves,
      ...chillJazz.shelves.slice(1, 3),
      ...lofiFocus.shelves.slice(1, 3),
      ...pianoFocus.shelves.slice(1, 2)
    ];

    return { chips: existingChips || [], quick, shelves };
  }

  async function fetchSleepFallback(existingChips) {
    return fetchCuratedMood(
      [
        'deep sleep ambient music',
        'peaceful sleep piano rain instrumental',
        'deep sleep ambient album'
      ],
      [
        L('Uyku Listeleri', 'Sleep Playlists'),
        L('Gece, Yağmur & Piyano Seçkileri', 'Night, Rain & Piano Picks'),
        L('Rahatlatıcı Uyku Parçaları', 'Soothing Sleep Tracks'),
        L('Derin Uyku Albümleri', 'Deep Sleep Albums')
      ],
      existingChips
    );
  }

  function parseGenreSections(data) {
    const tab = data?.contents?.singleColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer;
    const contents = tab?.content?.sectionListRenderer?.contents || [];
    const groups = [];
    for (const block of contents) {
      const grid = block.gridRenderer;
      if (!grid) continue;
      const title = runsText(grid.header?.gridHeaderRenderer?.title);
      const items = [];
      for (const it of grid.items || []) {
        const btn = it.musicNavigationButtonRenderer;
        if (!btn) continue;
        const label = runsText(btn.buttonText);
        const ep = extractEndpoint(btn.clickCommand);
        const rawColor = btn.solid?.leftStripeColor;
        const color = typeof rawColor === 'number'
          ? '#' + (rawColor & 0xffffff).toString(16).padStart(6, '0')
          : '#6c5ce7';
        if (label && ep?.browseId) items.push({ title: label, color, nav: ep });
      }
      if (items.length) groups.push({ title: title || 'Türler ve Ruh Halleri', items });
    }
    return groups;
  }

  async function fetchExplore() {
    const [exploreData, genresData] = await Promise.all([
      apiPost('browse', { browseId: 'FEmusic_explore' }),
      apiPost('browse', { browseId: 'FEmusic_moods_and_genres' }).catch(() => null)
    ]);
    const tab = exploreData?.contents?.singleColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer;
    const shelves = parseShelvesFromSectionList(tab?.content?.sectionListRenderer);
    const genreGroups = genresData ? parseGenreSections(genresData) : [];
    return { shelves, genreGroups };
  }

  async function browseShelves(browseId) {
    try {
      const data = await apiPost('browse', { browseId });
      const tab = data?.contents?.singleColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer;
      return parseShelvesFromSectionList(tab?.content?.sectionListRenderer);
    } catch (e) {
      return [];
    }
  }

  async function fetchPopularAlbums() {
    const queries = ['popular new albums 2026', 'top albums', 'popüler yeni albümler'];
    const results = await Promise.all(
      queries.map((q) => fetchSearch(q, SEARCH_PARAMS.albums).catch(() => ({ shelves: [] })))
    );
    const albums = [];
    const seen = new Set();

    const addAlbum = (it) => {
      if (!it || !it.title || !it.thumb) return;
      const isAlbum =
        it.nav?.pageType === 'MUSIC_PAGE_TYPE_ALBUM' ||
        /album|albüm|ep\b/i.test(it.subtitle || '');
      if (!isAlbum) return;
      const key = (it.nav?.browseId || it.title).toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      albums.push(Object.assign({}, it, { kind: 'card', isRound: false }));
    };

    for (const res of results) {
      if (res.topResult) addAlbum(res.topResult);
      for (const s of res.shelves || []) {
        const albumShelf = /album|albüm/i.test(s.title || '');
        for (const it of s.items || []) {
          if (albumShelf || it.nav?.pageType === 'MUSIC_PAGE_TYPE_ALBUM') addAlbum(it);
        }
      }
    }
    return albums;
  }

  async function fetchNewReleases(subTab = 'all') {
    if (subTab === 'charts') {
      const charts = await browseShelves('FEmusic_charts');
      return { shelves: charts, maxCards: 12 };
    }

    if (subTab === 'albums') {
      const [albShelves, relShelves] = await Promise.all([
        browseShelves('FEmusic_new_releases_albums'),
        browseShelves('FEmusic_new_releases')
      ]);
      const shelves = [];
      if (albShelves.length) {
        shelves.push(...albShelves.map((s) => Object.assign({}, s, { title: s.title || 'Son Çıkan Albümler', strapline: 'Yeni çıkanlar' })));
      }
      for (const s of relShelves) {
        if (!shelves.some((x) => x.title && x.title === s.title)) shelves.push(s);
      }
      return { shelves, maxCards: 24 };
    }

    if (subTab === 'popular') {
      const [popular, explore] = await Promise.all([
        fetchPopularAlbums(),
        browseShelves('FEmusic_explore')
      ]);
      const shelves = [];
      if (popular.length) {
        shelves.push({ title: 'Popüler Albümler', strapline: 'Öne çıkanlar', layout: 'cards', items: popular });
      }
      for (const s of explore) {
        if (s.layout === 'cards' && /album|albüm|new|yeni|trend|pop/i.test(s.title)) {
          shelves.push(s);
        }
      }
      return { shelves, maxCards: 24 };
    }

    // Tümü: Son Çıkan Albümler + Popüler Albümler + Listeler (Charts)
    const [albShelves, relShelves, popular, charts] = await Promise.all([
      browseShelves('FEmusic_new_releases_albums'),
      browseShelves('FEmusic_new_releases'),
      fetchPopularAlbums(),
      browseShelves('FEmusic_charts')
    ]);

    const shelves = [];
    if (albShelves.length) {
      shelves.push(Object.assign({}, albShelves[0], {
        title: albShelves[0].title || 'Son Çıkan Albümler',
        strapline: 'Yeni çıkanlar'
      }));
    } else if (relShelves.length) {
      shelves.push(relShelves[0]);
    }

    if (popular.length) {
      shelves.push({
        title: 'Popüler Albümler',
        strapline: 'Çok dinlenenler',
        layout: 'cards',
        items: popular.slice(0, 12)
      });
    }

    for (const s of charts.slice(0, 3)) {
      shelves.push(Object.assign({}, s, { strapline: s.strapline || 'Listeler (Charts)' }));
    }

    for (const s of relShelves.slice(1, 3)) {
      if (!shelves.some((x) => x.title && x.title === s.title)) shelves.push(s);
    }

    return { shelves, maxCards: 8 };
  }

  async function fetchLibraryCategory(browseId, category) {
    try {
      const data = await apiPost('browse', { browseId });
      const tab = data?.contents?.singleColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer;
      const shelves = parseShelvesFromSectionList(tab?.content?.sectionListRenderer);
      const out = [];
      for (const s of shelves) {
        for (const it of s.items) {
          out.push(Object.assign({}, it, { category }));
        }
      }
      return out;
    } catch (e) {
      return [];
    }
  }

  async function fetchLibrary() {
    const [playlists, albums, artists] = await Promise.all([
      fetchLibraryCategory('FEmusic_liked_playlists', 'playlists'),
      fetchLibraryCategory('FEmusic_liked_albums', 'albums'),
      fetchLibraryCategory('FEmusic_library_corpus_track_artists', 'artists')
    ]);

    const items = [];
    const seen = new Set();

    // Sabitlenmiş Beğenilen Müzikler en üstte
    const hasLiked = playlists.some((p) => p.nav?.browseId === 'VLLM' || /beğenilen|liked music/i.test(p.title));
    if (!hasLiked) {
      items.push({
        kind: 'card',
        category: 'playlists',
        pinned: true,
        isLikedAuto: true,
        title: 'Beğenilen Müzikler',
        subtitle: 'Otomatik liste',
        thumb: '',
        nav: { type: 'browse', browseId: 'VLLM' },
        play: { type: 'watchPlaylist', playlistId: 'LM', raw: { watchPlaylistEndpoint: { playlistId: 'LM' } } }
      });
    }

    const addList = (arr) => {
      for (const it of arr) {
        if (/^(new playlist|yeni oynatma listesi|yeni liste)$/i.test(it.title.trim())) continue;
        const key = (it.nav?.browseId || it.title).toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        if (it.nav?.browseId === 'VLLM' || /beğenilen|liked music/i.test(it.title)) {
          it.pinned = true;
          it.isLikedAuto = true;
        }
        items.push(it);
      }
    };

    addList(playlists);
    addList(albums);
    addList(artists);
    return items;
  }

  async function fetchHistory() {
    try {
      const data = await apiPost('browse', { browseId: 'FEmusic_history' });
      const tab = data?.contents?.singleColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer;
      const shelves = parseShelvesFromSectionList(tab?.content?.sectionListRenderer);
      return { shelves };
    } catch (e) {
      return { shelves: [] };
    }
  }

  async function fetchBrowseDetail(browseId, params) {
    const body = { browseId };
    if (params) body.params = params;
    const data = await apiPost('browse', body);

    const twoCol = data?.contents?.twoColumnBrowseResultsRenderer;
    const primaryContents = twoCol?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents || [];
    const editableHeader = primaryContents[0]?.musicEditablePlaylistDetailHeaderRenderer;

    let headerObj =
      data?.header?.musicImmersiveHeaderRenderer ||
      data?.header?.musicVisualHeaderRenderer ||
      data?.header?.musicDetailHeaderRenderer ||
      data?.header?.musicHeaderRenderer ||
      editableHeader?.header?.musicResponsiveHeaderRenderer ||
      editableHeader?.header?.musicDetailHeaderRenderer ||
      primaryContents[0]?.musicResponsiveHeaderRenderer;

    const isArtist =
      browseId.startsWith('UC') ||
      browseId.startsWith('MPLAUC') ||
      !!data?.header?.musicImmersiveHeaderRenderer ||
      !!data?.header?.musicVisualHeaderRenderer;

    const isEditable =
      !!editableHeader ||
      !!(headerObj?.buttons || []).some((b) =>
        b?.menuRenderer?.items?.some((mi) =>
          mi?.menuNavigationItemRenderer?.navigationEndpoint?.confirmDialogEndpoint ||
          mi?.menuServiceItemRenderer?.serviceEndpoint?.playlistEditEndpoint
        )
      );

    const title = runsText(headerObj?.title) || 'Liste';
    const subtitle = runsText(headerObj?.subtitle) || runsText(headerObj?.straplineTextOne);
    const secondSubtitle = runsText(headerObj?.secondSubtitle);
    const description = runsText(headerObj?.description?.musicDescriptionShelfRenderer?.description || headerObj?.description);
    const thumb = bestThumb(headerObj?.foregroundThumbnail) || bestThumb(headerObj?.thumbnail);
    const bannerThumb = bestThumb(headerObj?.thumbnail);

    // Abonelik durumu (Sanatçı sayfası için)
    const subBtn = headerObj?.subscriptionButton?.subscribeButtonRenderer;
    const channelId = subBtn?.channelId || (browseId.startsWith('UC') ? browseId : '');
    const isSubscribed = !!subBtn?.subscribed;
    const subscriberCount = runsText(subBtn?.subscriberCountText) || runsText(subBtn?.shortSubscriberCountText);

    let playEndpoint = null;
    let radioEndpoint = null;
    const buttons = headerObj?.buttons || [];
    for (const b of buttons) {
      const ep =
        b?.musicPlayButtonRenderer?.playNavigationEndpoint ||
        b?.buttonRenderer?.navigationEndpoint;
      if (ep?.watchEndpoint || ep?.watchPlaylistEndpoint) {
        if (!playEndpoint) playEndpoint = extractEndpoint(ep);
      }
    }
    if (!playEndpoint && headerObj?.playButton?.buttonRenderer?.navigationEndpoint) {
      playEndpoint = extractEndpoint(headerObj.playButton.buttonRenderer.navigationEndpoint);
    }
    if (headerObj?.startRadioButton?.buttonRenderer?.navigationEndpoint) {
      radioEndpoint = extractEndpoint(headerObj.startRadioButton.buttonRenderer.navigationEndpoint);
    }

    const rawPlaylistId =
      editableHeader?.playlistId ||
      (browseId.startsWith('VL') ? browseId.slice(2) : '');
    const fallbackPlaylistId = rawPlaylistId;

    const sectionList =
      twoCol?.secondaryContents?.sectionListRenderer ||
      data?.contents?.singleColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer;

    const tracks = [];
    const shelves = [];
    let artistBio = description;

    for (const block of sectionList?.contents || []) {
      if (block.musicDescriptionShelfRenderer) {
        const bio = runsText(block.musicDescriptionShelfRenderer.description);
        if (bio) artistBio = bio;
        continue;
      }
      const playlistShelf = block.musicPlaylistShelfRenderer || block.musicShelfRenderer;
      if (playlistShelf) {
        const shelfTitle = runsText(playlistShelf.title);
        const moreNav = extractEndpoint(playlistShelf.bottomEndpoint);
        const list = [];
        for (const it of playlistShelf.contents || []) {
          const parsed = parseListItem(it.musicResponsiveListItemRenderer, fallbackPlaylistId || playlistShelf.playlistId);
          if (parsed) list.push(parsed);
        }
        if (!isArtist && !tracks.length && !shelfTitle) {
          tracks.push(...list);
        } else if (list.length) {
          shelves.push({ title: shelfTitle || 'Popüler Şarkılar', moreNav, layout: 'tracks', items: list });
        }
        continue;
      }

      const carousel = block.musicCarouselShelfRenderer;
      if (carousel) {
        const parsedShelves = parseShelvesFromSectionList({ contents: [block] });
        shelves.push(...parsedShelves);
      }
    }

    if (!playEndpoint && tracks.length && tracks[0].play) {
      playEndpoint = tracks[0].play;
    }
    if (!playEndpoint && shelves.length && shelves[0].items?.[0]?.play) {
      playEndpoint = shelves[0].items[0].play;
    }

    const hdrMeta = extractLinkedMeta(
      [...(headerObj?.straplineTextOne?.runs || []), ...(headerObj?.subtitle?.runs || [])],
      []
    );

    return {
      browseId,
      playlistId: rawPlaylistId,
      isArtist,
      isEditable,
      channelId,
      isSubscribed,
      subscriberCount,
      title,
      subtitle,
      secondSubtitle,
      artistBrowseId: hdrMeta.artistBrowseId,
      artistName: hdrMeta.artistName,
      description: artistBio,
      thumb,
      bannerThumb,
      playEndpoint,
      radioEndpoint,
      tracks,
      shelves
    };
  }

  async function fetchSearch(query, filterOrParams = '') {
    if (filterOrParams === 'playlists') {
      const [fp, cp] = await Promise.all([
        fetchSearch(query, SEARCH_PARAMS.featuredPlaylists).catch(() => ({ shelves: [] })),
        fetchSearch(query, SEARCH_PARAMS.communityPlaylists).catch(() => ({ shelves: [] }))
      ]);
      const shelves = [];
      for (const s of fp.shelves || []) {
        if (s.items?.length) shelves.push(Object.assign({}, s, { title: L('Öne Çıkan Çalma Listeleri', 'Featured Playlists'), layout: 'cards' }));
      }
      for (const s of cp.shelves || []) {
        if (s.items?.length) shelves.push(Object.assign({}, s, { title: L('Topluluk Çalma Listeleri', 'Community Playlists'), layout: 'cards' }));
      }
      return { query, topResult: null, shelves };
    }
    const resolvedParams = SEARCH_PARAMS[filterOrParams] || filterOrParams || '';
    const body = resolvedParams ? { query, params: resolvedParams } : { query };
    const data = await apiPost('search', body);
    const tabs = data?.contents?.tabbedSearchResultsRenderer?.tabs || [];
    const sectionList = tabs[0]?.tabRenderer?.content?.sectionListRenderer;
    const shelves = [];
    let topResult = null;

    const remainingBlocks = [];

    for (const block of sectionList?.contents || []) {
      const card = block.musicCardShelfRenderer;
      if (card) {
        const t = runsText(card.title);
        const s = runsText(card.subtitle);
        const thumb = bestThumb(card.thumbnail);
        const nav = extractEndpoint(card.title?.runs?.[0]?.navigationEndpoint);
        const play = findPlayEndpoint(card) || extractEndpoint(card.buttons?.[0]?.buttonRenderer?.navigationEndpoint);
        const meta = extractLinkedMeta(card.subtitle?.runs, card.menu?.menuRenderer?.items);
        const isRound = nav?.pageType === 'MUSIC_PAGE_TYPE_ARTIST' || nav?.pageType === 'MUSIC_PAGE_TYPE_USER_CHANNEL' || !!nav?.browseId?.startsWith('UC');
        if (t) {
          topResult = {
            title: t,
            subtitle: s,
            thumb,
            nav,
            play,
            isRound,
            artistBrowseId: isRound && nav?.browseId ? nav.browseId : meta.artistBrowseId,
            artistName: isRound ? t : meta.artistName
          };
        }
        if (Array.isArray(card.contents) && card.contents.length) {
          remainingBlocks.push(...card.contents);
        }
        continue;
      }
      remainingBlocks.push(block);
    }
    if (remainingBlocks.length) {
      shelves.push(...parseShelvesFromSectionList({ contents: remainingBlocks }));
    }
    return { query, topResult, shelves };
  }

  // ---------- Sıradaki (Queue), Sözler (Lyrics), Benzerler (Related) ----------

  async function fetchNext(videoId, playlistId) {
    if (!videoId) return { queue: [], lyricsBrowseId: '', relatedBrowseId: '' };
    const body = {
      videoId,
      isAudioOnly: true,
      enablePersistentPlaylistPanel: true,
      tunerSettingValue: 'AUTOMIX_SETTING_NORMAL'
    };
    if (playlistId) body.playlistId = playlistId;
    const data = await apiPost('next', body);

    const watchNext = data?.contents?.singleColumnMusicWatchNextResultsRenderer?.tabbedRenderer?.watchNextTabbedResultsRenderer;
    const tabs = watchNext?.tabs || [];

    const queue = [];
    const queueItems =
      tabs[0]?.tabRenderer?.content?.musicQueueRenderer?.content?.playlistPanelRenderer?.contents || [];
    for (const entry of queueItems) {
      const r = entry.playlistPanelVideoRenderer || entry.playlistPanelVideoWrapperRenderer?.primaryRenderer?.playlistPanelVideoRenderer;
      if (!r) continue;
      const bylineRuns = [...(r.shortBylineText?.runs || []), ...(r.longBylineText?.runs || [])];
      const meta = extractLinkedMeta(bylineRuns, r.menu?.menuRenderer?.items);
      queue.push({
        videoId: r.videoId || '',
        playlistId: r.navigationEndpoint?.watchEndpoint?.playlistId || playlistId || '',
        title: runsText(r.title),
        artist: runsText(r.shortBylineText) || runsText(r.longBylineText),
        artistBrowseId: meta.artistBrowseId,
        artistName: meta.artistName,
        albumBrowseId: meta.albumBrowseId,
        albumName: meta.albumName,
        duration: runsText(r.lengthText),
        thumb: thumbForList(r.thumbnail),
        selected: !!r.selected,
        play: extractEndpoint(r.navigationEndpoint)
      });
    }

    const lyricsBrowseId = tabs[1]?.tabRenderer?.endpoint?.browseEndpoint?.browseId || '';
    const relatedBrowseId = tabs[2]?.tabRenderer?.endpoint?.browseEndpoint?.browseId || '';

    return { queue, lyricsBrowseId, relatedBrowseId };
  }

  async function fetchLyrics(browseId) {
    if (!browseId) return { lines: [], source: '' };
    const data = await apiPost('browse', { browseId });
    const sectionList = data?.contents?.sectionListRenderer;
    for (const block of sectionList?.contents || []) {
      const timed = block.elementRenderer?.newElement?.type?.componentType?.model?.timedLyricsModel?.lyricsData;
      if (timed?.timedLyricsData?.length) {
        return {
          timed: true,
          lines: timed.timedLyricsData.map((l) => ({
            text: l.lyricLine || '',
            startMs: Number(l.cueRange?.startTimeMilliseconds || 0),
            endMs: Number(l.cueRange?.endTimeMilliseconds || 0)
          })),
          source: timed.sourceMessage || ''
        };
      }
      const desc = block.musicDescriptionShelfRenderer;
      if (desc) {
        const text = runsText(desc.description);
        return {
          timed: false,
          lines: text.split('\n').map((t) => ({ text: t, startMs: 0, endMs: 0 })),
          source: runsText(desc.footer)
        };
      }
    }
    return { lines: [], source: '' };
  }

  async function fetchRelated(browseId) {
    if (!browseId) return { description: '', shelves: [] };
    const data = await apiPost('browse', { browseId });
    const sectionList = data?.contents?.sectionListRenderer;
    let description = '';
    for (const block of sectionList?.contents || []) {
      if (block.musicDescriptionShelfRenderer) {
        description = runsText(block.musicDescriptionShelfRenderer.description);
      }
    }
    const shelves = parseShelvesFromSectionList(sectionList);
    return { description, shelves };
  }

  // ---------- Gerçek YouTube Music oynatma motoru köprüsü ----------

  function playEndpoint(ep) {
    if (!ep) return;
    const raw =
      ep.raw ||
      (ep.type === 'watchPlaylist'
        ? { watchPlaylistEndpoint: { playlistId: ep.playlistId, params: ep.params || undefined } }
        : { watchEndpoint: { videoId: ep.videoId, playlistId: ep.playlistId || undefined, params: ep.params || undefined } });

    const app = document.querySelector('ytmusic-app');
    if (app && typeof app.fire === 'function') {
      app.fire('yt-navigate', { endpoint: raw });
      return;
    }
    if (app) {
      app.dispatchEvent(new CustomEvent('yt-navigate', { bubbles: true, composed: true, detail: { endpoint: raw } }));
      return;
    }
    const mp = document.getElementById('movie_player');
    if (mp && ep.videoId && typeof mp.loadVideoById === 'function') {
      mp.loadVideoById(ep.videoId);
    }
  }

  function getCurrentIds() {
    const mp = document.getElementById('movie_player');
    let videoId = '';
    let playlistId = '';
    try {
      const vd = mp?.getVideoData?.();
      if (vd?.video_id) videoId = vd.video_id;
      if (mp?.getPlaylistId) playlistId = mp.getPlaylistId() || '';
    } catch (e) {}
    if (!videoId) {
      const url = new URL(location.href);
      videoId = url.searchParams.get('v') || '';
      playlistId = playlistId || url.searchParams.get('list') || '';
    }
    return { videoId, playlistId };
  }

  let studioRepeatMode = 'NONE';
  let studioShuffleActive = false;
  try {
    const savedRep = (localStorage.getItem('ytm_studio_repeat_mode') || '').toUpperCase();
    if (savedRep === 'NONE' || savedRep === 'ALL' || savedRep === 'ONE') {
      studioRepeatMode = savedRep;
    }
    studioShuffleActive = localStorage.getItem('ytm_studio_shuffle_active') === '1';
  } catch (e) {}

  function readNativeRepeatMode(bar, btn) {
    const prop = String(
      bar?.repeatMode ||
      bar?.__data?.repeatMode ||
      bar?.getAttribute?.('repeat-mode') ||
      ''
    ).toUpperCase();
    if (/\bONE\b/.test(prop)) return 'ONE';
    if (/\bALL\b/.test(prop)) return 'ALL';
    if (/\b(NONE|OFF)\b/.test(prop)) return 'NONE';
    const lbl = `${btn?.getAttribute?.('title') || ''} ${btn?.getAttribute?.('aria-label') || ''} ${bar?.querySelector?.('.repeat')?.getAttribute?.('title') || ''}`;
    if (/\bONE\b|bir kez/i.test(lbl)) return 'ONE';
    if (/\bALL\b|tümünü/i.test(lbl)) return 'ALL';
    if (/\bNONE\b|\bOFF\b|kapalı/i.test(lbl)) return 'NONE';
    return '';
  }

  function syncNativeRepeatTo(targetMode) {
    const mode = ['NONE', 'ALL', 'ONE'].includes(String(targetMode || '').toUpperCase())
      ? String(targetMode).toUpperCase()
      : 'NONE';
    const v = document.querySelector('video');
    if (v) v.loop = (mode === 'ONE');
    try {
      const bar = document.querySelector('ytmusic-player-bar');
      const btn = bar?.querySelector('.repeat button, tp-yt-paper-icon-button.repeat, .repeat');
      if (bar && btn) {
        for (let step = 0; step < 3; step++) {
          const curNative = readNativeRepeatMode(bar, btn);
          if (!curNative || curNative === mode) break;
          btn.click();
          const afterNative = readNativeRepeatMode(bar, btn);
          if (afterNative === curNative) break;
        }
      }
    } catch (e) {}
  }

  function setRepeatMode(mode) {
    const norm = ['NONE', 'ALL', 'ONE'].includes(String(mode || '').toUpperCase())
      ? String(mode).toUpperCase()
      : 'NONE';
    studioRepeatMode = norm;
    try { localStorage.setItem('ytm_studio_repeat_mode', studioRepeatMode); } catch (e) {}
    syncNativeRepeatTo(studioRepeatMode);
    return studioRepeatMode;
  }

  function getPlaybackControls() {
    const mp = document.getElementById('movie_player');
    const v = document.querySelector('video');
    let volume = 70;
    try {
      if (mp?.getVolume) volume = mp.getVolume();
      else if (v) volume = Math.round(v.volume * 100);
    } catch (e) {}

    if (v && v.loop !== (studioRepeatMode === 'ONE')) {
      v.loop = (studioRepeatMode === 'ONE');
    }
    return {
      volume,
      repeatMode: studioRepeatMode,
      shuffleActive: studioShuffleActive
    };
  }

  function setVolume(val) {
    const clamped = Math.max(0, Math.min(100, Math.round(val)));
    const mp = document.getElementById('movie_player');
    if (mp?.setVolume) mp.setVolume(clamped);
    const v = document.querySelector('video');
    if (v) v.volume = clamped / 100;
  }

  function toggleShuffle() {
    studioShuffleActive = !studioShuffleActive;
    try { localStorage.setItem('ytm_studio_shuffle_active', studioShuffleActive ? '1' : '0'); } catch (e) {}
    if (studioShuffleActive) {
      try {
        const bar = document.querySelector('ytmusic-player-bar');
        const btn = bar?.querySelector('.shuffle button, tp-yt-paper-icon-button.shuffle, .shuffle');
        btn?.click();
      } catch (e) {}
    }
    return studioShuffleActive;
  }

  function toggleRepeat() {
    const next = studioRepeatMode === 'NONE' ? 'ALL' : (studioRepeatMode === 'ALL' ? 'ONE' : 'NONE');
    return setRepeatMode(next);
  }

  // ---------- Liste Oluşturma / Düzenleme, Radyo, Abonelik & Sözsüz Filtre ----------

  function cleanPlaylistId(pid) {
    if (!pid) return '';
    return pid.startsWith('VL') ? pid.slice(2) : pid;
  }

  async function createPlaylist(title, description = '', privacyStatus = 'PRIVATE') {
    const res = await apiPost('playlist/create', {
      title: title.trim(),
      description: description.trim(),
      privacyStatus
    });
    return { playlistId: res?.playlistId || '' };
  }

  async function editPlaylistMeta(playlistId, title, description = '') {
    const pid = cleanPlaylistId(playlistId);
    if (!pid) throw new Error('Geçersiz liste kimliği');
    const actions = [
      { action: 'ACTION_SET_PLAYLIST_NAME', playlistName: title.trim() },
      { action: 'ACTION_SET_PLAYLIST_DESCRIPTION', playlistDescription: description.trim() }
    ];
    return apiPost('playlist/edit_playlist', { playlistId: pid, actions });
  }

  async function addTrackToPlaylist(playlistId, videoId) {
    const pid = cleanPlaylistId(playlistId);
    if (!pid || !videoId) throw new Error('Eksik liste veya şarkı kimliği');
    return apiPost('playlist/edit_playlist', {
      playlistId: pid,
      actions: [{ action: 'ACTION_ADD_VIDEO', addedVideoId: videoId, dedupeOption: 'DEDUPE_OPTION_SKIP' }]
    });
  }

  async function removeTrackFromPlaylist(playlistId, videoId, setVideoId) {
    const pid = cleanPlaylistId(playlistId);
    if (!pid || !videoId) throw new Error('Eksik liste veya şarkı kimliği');
    const act = setVideoId
      ? { action: 'ACTION_REMOVE_VIDEO', removedVideoId: videoId, setVideoId }
      : { action: 'ACTION_REMOVE_VIDEO_BY_VIDEO_ID', removedVideoId: videoId };
    return apiPost('playlist/edit_playlist', { playlistId: pid, actions: [act] });
  }

  async function deletePlaylist(playlistId) {
    const pid = cleanPlaylistId(playlistId);
    if (!pid) throw new Error('Geçersiz liste kimliği');
    return apiPost('playlist/delete', { playlistId: pid });
  }

  async function toggleSubscribe(channelId, subscribe) {
    if (!channelId) return;
    return apiPost(subscribe ? 'subscription/subscribe' : 'subscription/unsubscribe', {
      channelIds: [channelId]
    });
  }

  function startRadio(videoId, radioEp) {
    if (radioEp) {
      playEndpoint(radioEp);
      return;
    }
    if (!videoId) return;
    playEndpoint({
      type: 'watch',
      videoId,
      playlistId: 'RDAMVM' + videoId,
      raw: { watchEndpoint: { videoId, playlistId: 'RDAMVM' + videoId } }
    });
  }

  function isLikelyVocalTitle(title, subtitle) {
    const text = `${title || ''} ${subtitle || ''}`;
    if (/\b(no lyrics|instrumental|enstrümantal|sözsüz|without vocals|solo piano|binaural)\b/i.test(text)) {
      return false;
    }
    return /\b(feat\.?|ft\.?|lyrics|lyric video|with vocals|vocal version|sing[- ]along|acapella)\b/i.test(text);
  }

  window.__ytmAPI = {
    isLoggedIn,
    getYtCfg,
    fetchHome,
    fetchWorkInstrumental,
    fetchSleepFallback,
    fetchExplore,
    fetchNewReleases,
    fetchLibrary,
    fetchHistory,
    fetchBrowseDetail,
    fetchSearch,
    fetchNext,
    fetchLyrics,
    fetchRelated,
    playEndpoint,
    getCurrentIds,
    getPlaybackControls,
    setVolume,
    setRepeatMode,
    toggleShuffle,
    toggleRepeat,
    cleanPlaylistId,
    createPlaylist,
    editPlaylistMeta,
    addTrackToPlaylist,
    removeTrackFromPlaylist,
    deletePlaylist,
    toggleSubscribe,
    startRadio,
    isLikelyVocalTitle
  };
})();
