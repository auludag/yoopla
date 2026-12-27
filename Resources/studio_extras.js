(function () {
  if (window.__ytmExtras) return;

  // studio_ui.js bağlandığında doldurulan ortak bağlam
  let ctx = null;

  // ---------- Durum ----------
  const ext = {
    autoModeEnabled: true,
    didApplyAutoMode: false,
    strictInstrumental: localStorage.getItem('ytm_strict_inst') === '1',
    consecutiveVocalSkips: 0,
    lastCheckedVocalVid: '',

    // Uyku Zamanlayıcısı
    sleep: {
      mode: 'off', // 'off' | 'timer' | 'track'
      endsAt: 0,
      remainingSec: 0,
      fading: false,
      preFadeVol: null,
      watchVideoId: ''
    },

    // Pomodoro
    pomo: {
      active: false,
      paused: false,
      phase: 'work', // 'work' | 'break'
      workMin: 25,
      breakMin: 5,
      remainingSec: 25 * 60,
      autoStartWorkMusic: true,
      dimOnBreak: true,
      savedVol: null
    },

    // Özel Sıra (Sıradaki Olarak Çal / Sürükle-Bırak) & Geri Dönüş Yığını
    customQueue: null, // null = YT varsayılanı, dizi = kullanıcının düzenlediği sıra
    priorityQueue: [], // "Sıradaki Olarak Çal / Sıraya Ekle" ile eklenenler
    playedBackStack: [], // Önceki (⏮) tuşuyla kesin geri dönüş yığını
    lastObservedTrack: null,
    activeTargetTrack: null,
    navigatingBackToVid: '',
    navigatingBackUntil: 0,

    // Tam ekran Karaoke
    immersiveOpen: false,

    // Kişisel Dinleme İstatistikleri
    stats: {
      days: {},       // 'YYYY-MM-DD': { seconds: 0, pomodoros: 0 }
      tracks: {},     // videoId: { videoId, title, artist, thumb, seconds, plays, lastPlayed }
      artists: {},    // artistName: { name, thumb, seconds, plays, browseId }
      history: []     // [{ videoId, title, artist, thumb, ts }]
    },
    currentListen: {
      videoId: '',
      accSeconds: 0,
      loggedHistory: false,
      countedPlay: false
    },
    lastStatsSaveAt: 0
  };

  // Yerel önbellekten ilk okuma (Swift StatsStore gelene kadar yedek)
  try {
    const cached = localStorage.getItem('ytm_listening_stats_v1');
    if (cached) {
      const parsed = JSON.parse(cached);
      if (parsed && typeof parsed === 'object') {
        Object.assign(ext.stats, parsed);
      }
    }
  } catch (e) {}

  // DOM referansları
  let toastEl = null;
  let toastTimer = null;
  let ctxMenuEl = null;
  let modalBgEl = null;
  let pomoBtnEl = null;
  let sleepBtnEl = null;
  let activePopEl = null;
  let immEl = null;
  let immArtEl, immTitleEl, immArtistEl, immCurEl, immDurEl, immFillEl, immPlayBtn, immLikeBtn, immLyricsBox, immBodyEl;
  let immTopTitleEl = null;
  let immVideoBtnEl = null;
  let immCloseLblEl = null;
  let lastAutoScrolledLine = -1;
  let lastImmPlayIcon = '';
  let immLyricsSeq = 0;
  let langListenerBound = false;

  // ---------- Yardımcılar ----------
  const h = (...args) => ctx.h(...args);
  const icon = (n, s) => ctx.icon(n, s);
  const trText = (s) => (window.__yooplaI18n ? window.__yooplaI18n.t(s) : (s && s.__yooplaRaw ? s.text : s));
  const L = (tr, en) => (window.__yooplaI18n ? window.__yooplaI18n.L(tr, en) : tr);
  const raw = (s) => (window.__yooplaI18n ? window.__yooplaI18n.raw(s) : s);

  function todayKey(offsetDays = 0) {
    const d = new Date();
    if (offsetDays) d.setDate(d.getDate() + offsetDays);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function fmtMMSS(sec) {
    const s = Math.max(0, Math.ceil(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function fmtDurationHuman(totalSec) {
    const mins = Math.round((totalSec || 0) / 60);
    if (mins < 60) return trText(`${mins} dk`);
    const hrs = Math.floor(mins / 60);
    const rem = mins % 60;
    return trText(rem > 0 ? `${hrs} sa ${rem} dk` : `${hrs} sa`);
  }

  function relTime(ts) {
    const diff = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (diff < 60) return trText('Az önce');
    if (diff < 3600) return trText(`${Math.floor(diff / 60)} dk önce`);
    if (diff < 86400) return trText(`${Math.floor(diff / 3600)} sa önce`);
    return trText(`${Math.floor(diff / 86400)} gün önce`);
  }

  function showToast(msg) {
    if (!ctx?.shell) return;
    if (!toastEl) {
      toastEl = h('div', { class: 's-toast' });
      ctx.shell.appendChild(toastEl);
    }
    toastEl.textContent = trText(msg);
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
  }

  function notifyMacBanner(kicker, title, subtitle) {
    window.__ytm?.postAction('notifyBanner', { kicker, title, subtitle });
  }

  // Yumuşak 2 notalı odak zili (WebAudio)
  function playChime(up = true) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ac = new AC();
      const notes = up ? [523.25, 659.25] : [659.25, 523.25];
      notes.forEach((freq, idx) => {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const t0 = ac.currentTime + idx * 0.16;
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.exponentialRampToValueAtTime(0.11, t0 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.42);
        osc.connect(gain).connect(ac.destination);
        osc.start(t0);
        osc.stop(t0 + 0.45);
      });
      setTimeout(() => ac.close().catch(() => {}), 1200);
    } catch (e) {}
  }

  // ---------- Üst Çubuk: Pomodoro & Uyku Zamanlayıcısı ----------
  function closePopovers() {
    if (activePopEl) {
      activePopEl.remove();
      activePopEl = null;
    }
  }

  function buildTopTools() {
    pomoBtnEl = h('button', {
      class: 's-tool-pill',
      title: 'Pomodoro Odak Sayacı (⇧⌘P)',
      onClick: (e) => { e.stopPropagation(); togglePomoPopover(); }
    }, icon('timer', 14), h('span', { id: 's-pomo-lbl' }, 'Odak'));

    sleepBtnEl = h('button', {
      class: 's-tool-pill',
      title: 'Uyku Zamanlayıcısı',
      onClick: (e) => { e.stopPropagation(); toggleSleepPopover(); }
    }, icon('moon', 14), h('span', { id: 's-sleep-lbl' }, ''));

    updateTimerPills();

    document.addEventListener('click', (e) => {
      if (activePopEl && !activePopEl.contains(e.target)) closePopovers();
      if (ctxMenuEl && !ctxMenuEl.contains(e.target)) closeContextMenu();
    });

    let skinBtnEl = null;
    try { skinBtnEl = window.__ytmSkins?.buildSkinButton?.() || null; } catch (e) {}

    return h('div', { class: 's-top-tools', id: 's-top-tools' }, skinBtnEl, pomoBtnEl, sleepBtnEl);
  }

  function updateTimerPills() {
    if (pomoBtnEl) {
      const p = ext.pomo;
      const lbl = pomoBtnEl.querySelector('#s-pomo-lbl');
      pomoBtnEl.classList.toggle('active', p.active && p.phase === 'work');
      pomoBtnEl.classList.toggle('break-mode', p.active && p.phase === 'break');
      if (lbl) {
        if (!p.active) lbl.textContent = trText('Odak');
        else lbl.textContent = trText(`${fmtMMSS(p.remainingSec)} • ${p.phase === 'work' ? (p.paused ? 'Duraklatıldı' : 'Odak') : 'Mola'}`);
      }
    }
    if (sleepBtnEl) {
      const s = ext.sleep;
      const lbl = sleepBtnEl.querySelector('#s-sleep-lbl');
      sleepBtnEl.classList.toggle('active', s.mode !== 'off');
      if (lbl) {
        if (s.mode === 'off') lbl.textContent = '';
        else if (s.mode === 'track') lbl.textContent = trText('Şarkı sonu');
        else lbl.textContent = fmtMMSS(s.remainingSec);
      }
    }
  }

  function mountFixedPopover(pop, anchorEl) {
    if (!ctx?.shell || !anchorEl) return;
    ctx.shell.appendChild(pop);
    activePopEl = pop;
    const r = anchorEl.getBoundingClientRect();
    const pw = pop.offsetWidth || 288;
    const ph = pop.offsetHeight || 240;
    const left = Math.max(10, Math.min(window.innerWidth - pw - 12, r.right - pw));
    const top = Math.max(10, Math.min(window.innerHeight - ph - 12, r.bottom + 8));
    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(top)}px`;
    pop.style.right = 'auto';
  }

  function togglePomoPopover() {
    if (!ctx?.shell || !pomoBtnEl) return;
    if (activePopEl && activePopEl.dataset.kind === 'pomo') {
      closePopovers();
      return;
    }
    closePopovers();
    const p = ext.pomo;
    const todayPomos = ext.stats.days[todayKey()]?.pomodoros || 0;

    const pop = h('div', { class: 's-popover', dataset: { kind: 'pomo' }, onClick: (e) => e.stopPropagation() },
      h('div', { class: 's-pop-title' },
        h('span', null, 'Pomodoro Odak Sayacı'),
        h('span', { class: 's-muted', style: { fontSize: '11.5px', fontWeight: 500 } }, `Bugün: ${todayPomos} seans`)
      ),
      p.active
        ? h('div', { style: { textAlign: 'center', padding: '8px 0 12px' } },
            h('div', { style: { fontSize: '28px', fontWeight: 800, fontVariantNumeric: 'tabular-nums' } }, fmtMMSS(p.remainingSec)),
            h('div', { class: 's-muted', style: { fontSize: '12px', marginTop: '2px' } },
              p.phase === 'work' ? `${p.workMin} dk Odak Seansı` : `${p.breakMin} dk Dinlenme Molası`
            )
          )
        : null,
      h('div', { class: 's-pop-grid' },
        !p.active
          ? h('button', { class: 's-pop-btn primary', onClick: () => { startPomodoro(25, 5, true); closePopovers(); } }, '25 / 5 Başlat')
          : h('button', { class: 's-pop-btn primary', onClick: () => { p.paused = !p.paused; updateTimerPills(); closePopovers(); } }, p.paused ? 'Devam Et' : 'Duraklat'),
        !p.active
          ? h('button', { class: 's-pop-btn', onClick: () => { startPomodoro(50, 10, true); closePopovers(); } }, '50 / 10 Derin')
          : h('button', { class: 's-pop-btn danger', onClick: () => { stopPomodoro(); closePopovers(); } }, 'Bitir')
      ),
      h('label', { class: 's-pop-check' },
        h('input', {
          type: 'checkbox',
          checked: p.autoStartWorkMusic,
          onChange: (e) => { p.autoStartWorkMusic = e.target.checked; }
        }),
        'Başlayınca sözsüz Work müziği aç'
      ),
      h('label', { class: 's-pop-check' },
        h('input', {
          type: 'checkbox',
          checked: p.dimOnBreak,
          onChange: (e) => { p.dimOnBreak = e.target.checked; }
        }),
        'Molada sesi otomatik kıs (%20)'
      )
    );
    mountFixedPopover(pop, pomoBtnEl);
  }

  function toggleSleepPopover() {
    if (!ctx?.shell || !sleepBtnEl) return;
    if (activePopEl && activePopEl.dataset.kind === 'sleep') {
      closePopovers();
      return;
    }
    closePopovers();
    const s = ext.sleep;
    const mkBtn = (label, val) => h('button', {
      class: 's-pop-btn',
      onClick: () => { setSleepTimer(val); closePopovers(); }
    }, label);

    const pop = h('div', { class: 's-popover', dataset: { kind: 'sleep' }, onClick: (e) => e.stopPropagation() },
      h('div', { class: 's-pop-title' },
        h('span', null, 'Uyku Zamanlayıcısı'),
        s.mode !== 'off'
          ? h('span', { style: { color: 'var(--acc)', fontSize: '11.5px' } }, s.mode === 'track' ? 'Şarkı sonu' : fmtMMSS(s.remainingSec))
          : null
      ),
      h('div', { class: 's-pop-grid' },
        mkBtn('15 Dakika', 15),
        mkBtn('30 Dakika', 30),
        mkBtn('45 Dakika', 45),
        mkBtn('60 Dakika', 60),
        mkBtn('90 Dakika', 90),
        mkBtn('Şarkı Sonu', 'track')
      ),
      s.mode !== 'off'
        ? h('button', {
            class: 's-pop-btn danger',
            style: { width: '100%', marginTop: '8px' },
            onClick: () => { setSleepTimer(0); closePopovers(); }
          }, 'Zamanlayıcıyı İptal Et')
        : h('div', { class: 's-muted', style: { fontSize: '11.5px', marginTop: '9px', lineHeight: '1.4' } },
            'Süre biterken ses son 15 saniyede yumuşakça kısılır ve müzik durur.'
          )
    );
    mountFixedPopover(pop, sleepBtnEl);
  }

  function startPomodoro(workMin = 25, breakMin = 5, triggerMusic = true) {
    const p = ext.pomo;
    p.active = true;
    p.paused = false;
    p.phase = 'work';
    p.workMin = workMin;
    p.breakMin = breakMin;
    p.remainingSec = workMin * 60;
    if (p.savedVol != null) {
      window.__ytmAPI?.setVolume(p.savedVol);
      p.savedVol = null;
    }
    updateTimerPills();
    playChime(true);
    showToast(`Pomodoro başladı (${workMin} dk odak)`);
    if (triggerMusic && p.autoStartWorkMusic) {
      activateMoodAndPlay('__work__', 'all', !ctx?.state?.nowPlaying?.playing);
    }
  }

  function stopPomodoro() {
    const p = ext.pomo;
    p.active = false;
    p.paused = false;
    if (p.savedVol != null) {
      window.__ytmAPI?.setVolume(p.savedVol);
      p.savedVol = null;
    }
    updateTimerPills();
    showToast('Pomodoro durduruldu');
  }

  function togglePomodoro(w = 25, b = 5) {
    if (ext.pomo.active) stopPomodoro();
    else startPomodoro(w, b, true);
  }

  function setSleepTimer(val) {
    const s = ext.sleep;
    // Önceki kısma varsa sesi geri yükle
    if (s.fading && s.preFadeVol != null) {
      window.__ytmAPI?.setVolume(s.preFadeVol);
    }
    s.fading = false;
    s.preFadeVol = null;

    if (!val || val === 0) {
      s.mode = 'off';
      s.remainingSec = 0;
      updateTimerPills();
      showToast('Uyku zamanlayıcısı kapatıldı');
      return;
    }
    if (val === 'track') {
      s.mode = 'track';
      s.watchVideoId = ctx?.state?.nowPlaying?.videoId || '';
      updateTimerPills();
      showToast('Bu şarkı bitince müzik duracak');
      return;
    }
    const mins = Number(val) || 30;
    s.mode = 'timer';
    s.remainingSec = mins * 60;
    s.endsAt = Date.now() + mins * 60 * 1000;
    updateTimerPills();
    showToast(`Uyku zamanlayıcısı: ${mins} dakika`);
  }

  function tickTimers() {
    // 1) Pomodoro
    const p = ext.pomo;
    if (p.active && !p.paused) {
      p.remainingSec--;
      if (p.remainingSec <= 0) {
        if (p.phase === 'work') {
          // Odak tamamlandı -> istatistiğe kaydet + mola başlat
          const tk = todayKey();
          if (!ext.stats.days[tk]) ext.stats.days[tk] = { seconds: 0, pomodoros: 0 };
          ext.stats.days[tk].pomodoros = (ext.stats.days[tk].pomodoros || 0) + 1;
          persistStats(true);

          p.phase = 'break';
          p.remainingSec = p.breakMin * 60;
          playChime(false);
          if (p.dimOnBreak) {
            const curVol = window.__ytmAPI?.getPlaybackControls()?.volume ?? 70;
            p.savedVol = curVol;
            window.__ytmAPI?.setVolume(Math.min(curVol, 20));
          }
          notifyMacBanner(trText('POMODORO TAMAMLANDI'), trText(`${p.workMin} dk odak bitti!`), trText(`${p.breakMin} dakika dinlenme molası başladı`));
          showToast(`Odak tamamlandı! ${p.breakMin} dk mola`);
        } else {
          // Mola tamamlandı -> yeni odak
          p.phase = 'work';
          p.remainingSec = p.workMin * 60;
          playChime(true);
          if (p.savedVol != null) {
            window.__ytmAPI?.setVolume(p.savedVol);
            p.savedVol = null;
          }
          notifyMacBanner(trText('MOLA BİTTİ'), trText('Yeni odak seansı başladı'), trText(`${p.workMin} dakika derin çalışma`));
          showToast('Mola bitti • Yeni odak seansı başladı');
        }
      }
    }

    // 2) Uyku Zamanlayıcısı
    const s = ext.sleep;
    if (s.mode === 'timer') {
      s.remainingSec = Math.max(0, Math.round((s.endsAt - Date.now()) / 1000));
      if (s.remainingSec <= 15 && s.remainingSec > 0) {
        if (!s.fading) {
          s.fading = true;
          s.preFadeVol = window.__ytmAPI?.getPlaybackControls()?.volume ?? 70;
        }
        const scaled = Math.max(2, Math.round((s.preFadeVol || 70) * (s.remainingSec / 15)));
        window.__ytmAPI?.setVolume(scaled);
      }
      if (s.remainingSec <= 0) {
        window.__ytm?.pause();
        const restore = s.preFadeVol;
        s.mode = 'off';
        s.fading = false;
        s.preFadeVol = null;
        if (restore != null) {
          setTimeout(() => window.__ytmAPI?.setVolume(restore), 400);
        }
        notifyMacBanner(trText('UYKU ZAMANLAYICISI'), trText('Müzik durduruldu'), trText('İyi geceler'));
        showToast('Uyku zamanlayıcısı müziği durdurdu');
      }
    } else if (s.mode === 'track') {
      const np = ctx?.state?.nowPlaying;
      if (np && np.duration > 5 && np.playing) {
        if ((s.watchVideoId && np.videoId && np.videoId !== s.watchVideoId) || (np.duration - np.position <= 1.2)) {
          window.__ytm?.pause();
          s.mode = 'off';
          notifyMacBanner(trText('UYKU ZAMANLAYICISI'), trText('Şarkı tamamlandı ve durduruldu'), np.title);
          showToast('Şarkı bitti • Müzik durduruldu');
        }
      }
    }

    updateTimerPills();
  }

  // ---------- Saate Göre Otomatik Mod ----------
  function computeAutoMoodForCurrentTime() {
    if (!ext.autoModeEnabled) return '';
    const now = new Date();
    const day = now.getDay(); // 0 Pazar .. 6 Cumartesi
    const hr = now.getHours();
    if (hr >= 23 || hr < 5) return '__sleep__';
    if (day >= 1 && day <= 5 && hr >= 9 && hr < 18) return '__work__';
    return '';
  }

  function maybeApplyInitialAutoMood() {
    if (ext.didApplyAutoMode) return '';
    ext.didApplyAutoMode = true;
    const mood = computeAutoMoodForCurrentTime();
    if (mood === '__work__') {
      setTimeout(() => showToast('Saate göre otomatik Work modu açıldı'), 900);
    } else if (mood === '__sleep__') {
      setTimeout(() => showToast('Saate göre otomatik Sleep modu açıldı'), 900);
    }
    return mood;
  }

  async function activateMoodAndPlay(mood, subFilter = 'all', autoPlayFirst = true) {
    if (!ctx) return;
    ctx.state.activeMood = mood;
    if (mood === '__work__' && subFilter) {
      ctx.state.workSubFilter = subFilter;
    }
    ctx.state.homeData = null;
    ctx.navigate({ view: 'home', force: false });
    if (autoPlayFirst) {
      const targetMood = mood;
      const targetSub = ctx.state.workSubFilter;
      let attempts = 0;
      const tryPlay = () => {
        if (ctx.currentRoute()?.view !== 'home') return;
        if (ctx.state.activeMood !== targetMood) return;
        if (targetMood === '__work__' && ctx.state.workSubFilter !== targetSub) return;
        const d = ctx.state.homeData;
        if (d) {
          const rawList = d.quick || d.shelves?.[0]?.items || [];
          const list = (targetMood === '__work__' && ext.strictInstrumental) ? filterInstrumentalItems(rawList) : rawList;
          const first = list.find((x) => x?.play);
          if (first) ctx.openOrPlay(first, true);
          return;
        }
        if (++attempts < 25) {
          setTimeout(tryPlay, 200);
        }
      };
      setTimeout(tryPlay, 150);
    }
  }

  // ---------- "Sadece Sözsüz" (Strict Instrumental) Filtresi ----------
  function toggleStrictInstrumental() {
    ext.strictInstrumental = !ext.strictInstrumental;
    localStorage.setItem('ytm_strict_inst', ext.strictInstrumental ? '1' : '0');
    showToast(ext.strictInstrumental ? 'Sadece Sözsüz filtresi aktif' : 'Sadece Sözsüz filtresi kapatıldı');
    if (ctx?.currentRoute()?.view === 'home') {
      ctx.renderHomeView();
    }
  }

  function filterInstrumentalItems(items) {
    if (!ext.strictInstrumental) return items;
    return (items || []).filter((it) => !window.__ytmAPI?.isLikelyVocalTitle(it.title, it.subtitle));
  }

  async function checkAndSkipIfVocal(videoId, lyricsBrowseId) {
    if (!ext.strictInstrumental || !videoId || ctx?.state?.activeMood !== '__work__') return;
    if (videoId === ext.lastCheckedVocalVid) return;
    ext.lastCheckedVocalVid = videoId;
    if (!lyricsBrowseId) {
      ext.consecutiveVocalSkips = 0;
      return;
    }
    try {
      const lyr = await window.__ytmAPI.fetchLyrics(lyricsBrowseId);
      if (!ext.strictInstrumental || ctx?.state?.activeMood !== '__work__' || ctx?.state?.nowPlaying?.videoId !== videoId) {
        return;
      }
      const realLines = (lyr?.lines || []).filter((l) => (l.text || '').trim().length > 2);
      if (realLines.length >= 4) {
        if (ext.consecutiveVocalSkips < 4) {
          ext.consecutiveVocalSkips++;
          showToast('Sözlü parça otomatik atlandı (Sadece Sözsüz)');
          playNextSmart();
        }
      } else {
        ext.consecutiveVocalSkips = 0;
      }
    } catch (e) {}
  }

  // ---------- Özel Sıra & Sürükle-Bırak (Drag & Drop Queue) ----------
  function getEffectiveUpcomingQueue() {
    const npVid = ctx?.state?.nowPlaying?.videoId || '';
    let base = [];
    if (ext.customQueue) {
      base = ext.customQueue;
    } else {
      const q = ctx?.state?.queue || [];
      const selIdx = q.findIndex((x) => x.selected || x.videoId === npVid);
      base = selIdx >= 0 ? q.slice(selIdx + 1) : q.slice();
    }
    return [...ext.priorityQueue, ...base];
  }

  function normalizeQueueEntry(item) {
    const vid = item.videoId || item.play?.videoId || '';
    const pid = item.playlistId || item.play?.playlistId || '';
    return {
      videoId: vid,
      playlistId: pid,
      title: item.title || 'Parça',
      artist: item.artist || item.subtitle || '',
      artistBrowseId: item.artistBrowseId || '',
      artistName: item.artistName || '',
      albumBrowseId: item.albumBrowseId || '',
      albumName: item.albumName || '',
      duration: item.duration || '',
      thumb: item.thumb || '',
      play: item.play || (vid ? { type: 'watch', videoId: vid, playlistId: pid } : null)
    };
  }

  function playNextInQueue(item, atFront = true) {
    const entry = normalizeQueueEntry(item);
    if (!entry.play) {
      showToast('Bu öğe doğrudan sıraya eklenemiyor');
      return;
    }
    if (atFront) {
      ext.priorityQueue.unshift(entry);
      showToast(`Sıradaki olarak eklendi: ${entry.title}`);
    } else {
      ext.priorityQueue.push(entry);
      showToast(`Sıraya eklendi: ${entry.title}`);
    }
    if (ctx?.state?.npOpen && ctx.state.npTab === 'queue') ctx.renderNpTab();
  }

  function reorderUpcomingQueue(fromIdx, toIdx) {
    const full = getEffectiveUpcomingQueue();
    if (fromIdx < 0 || toIdx < 0 || fromIdx >= full.length || toIdx >= full.length || fromIdx === toIdx) return;
    const [moved] = full.splice(fromIdx, 1);
    full.splice(toIdx, 0, moved);
    ext.priorityQueue = [];
    ext.customQueue = full;
    ctx?.renderNpTab();
  }

  function removeUpcomingQueueAt(idx) {
    const full = getEffectiveUpcomingQueue();
    if (idx < 0 || idx >= full.length) return;
    full.splice(idx, 1);
    ext.priorityQueue = [];
    ext.customQueue = full;
    ctx?.renderNpTab();
  }

  function clearCustomQueue() {
    ext.priorityQueue = [];
    ext.customQueue = null;
    ctx?.renderNpTab();
    showToast('Özel sıra sıfırlandı');
  }

  function recordCurrentTrackBeforeLeaving() {
    const np = ctx?.state?.nowPlaying;
    const src = (ext.activeTargetTrack && ext.activeTargetTrack.videoId)
      ? ext.activeTargetTrack
      : (np?.videoId ? {
          videoId: np.videoId,
          playlistId: np.playlistId || '',
          title: np.title || '',
          artist: np.artist || '',
          thumb: np.artwork || '',
          play: { type: 'watch', videoId: np.videoId, playlistId: np.playlistId || '' }
        } : null);
    if (!src?.videoId) return;
    const top = ext.playedBackStack[ext.playedBackStack.length - 1];
    if (!top || top.videoId !== src.videoId) {
      ext.playedBackStack.push(src);
      if (ext.playedBackStack.length > 60) ext.playedBackStack.shift();
    }
    ext.lastObservedTrack = src;
  }

  function observeTrackTransition() {
    const np = ctx?.state?.nowPlaying;
    if (!np?.videoId) return;
    if (ext.activeTargetTrack && ext.activeTargetTrack.videoId === np.videoId) {
      ext.activeTargetTrack = null;
    }
    const now = Date.now();
    if (ext.lastObservedTrack && ext.lastObservedTrack.videoId && ext.lastObservedTrack.videoId !== np.videoId) {
      if ((ext.navigatingBackToVid && ext.navigatingBackToVid === np.videoId) || now < ext.navigatingBackUntil) {
        if (ext.navigatingBackToVid === np.videoId) ext.navigatingBackToVid = '';
      } else if (!ext.activeTargetTrack) {
        const prev = ext.lastObservedTrack;
        const top = ext.playedBackStack[ext.playedBackStack.length - 1];
        if (!top || top.videoId !== prev.videoId) {
          ext.playedBackStack.push(prev);
          if (ext.playedBackStack.length > 60) ext.playedBackStack.shift();
        }
      }
    }
    if (!ext.activeTargetTrack) {
      ext.lastObservedTrack = {
        videoId: np.videoId,
        playlistId: np.playlistId || '',
        title: np.title || '',
        artist: np.artist || '',
        thumb: np.artwork || '',
        play: { type: 'watch', videoId: np.videoId, playlistId: np.playlistId || '' }
      };
    }
  }

  function playNextSmart() {
    recordCurrentTrackBeforeLeaving();
    ext.navigatingBackToVid = '';
    ext.navigatingBackUntil = 0;
    if (ext.priorityQueue.length > 0) {
      const nextItem = ext.priorityQueue.shift();
      ext.activeTargetTrack = nextItem;
      window.__ytmAPI?.playEndpoint(nextItem.play);
      if (ctx?.state?.npOpen && ctx.state.npTab === 'queue') ctx.renderNpTab();
      return true;
    }
    if (ext.customQueue && ext.customQueue.length > 0) {
      const nextItem = ext.customQueue.shift();
      ext.activeTargetTrack = nextItem;
      window.__ytmAPI?.playEndpoint(nextItem.play);
      if (ctx?.state?.npOpen && ctx.state.npTab === 'queue') ctx.renderNpTab();
      return true;
    }
    const np = ctx?.state?.nowPlaying;
    const queue = ctx?.state?.queue || [];
    const ctrls = window.__ytmAPI?.getPlaybackControls?.() || {};
    const repMode = String(ctrls.repeatMode || 'NONE').toUpperCase();
    const curVid = ext.activeTargetTrack?.videoId || np?.videoId || '';
    const curIdx = queue.findIndex((q) => (curVid && q.videoId === curVid) || (!curVid && q.selected));

    if (ctrls.shuffleActive && queue.length > 1) {
      let randIdx = Math.floor(Math.random() * queue.length);
      if (randIdx === curIdx) randIdx = (curIdx + 1) % queue.length;
      const shufQ = queue[randIdx];
      if (shufQ?.videoId) {
        const ep = shufQ.play || { type: 'watch', videoId: shufQ.videoId, playlistId: shufQ.playlistId || np?.playlistId || '' };
        ext.activeTargetTrack = { videoId: shufQ.videoId, playlistId: shufQ.playlistId || np?.playlistId || '', title: shufQ.title || '', artist: shufQ.artist || '', thumb: shufQ.thumb || '', play: ep };
        window.__ytmAPI?.playEndpoint(ep);
        return true;
      }
    }

    if (curIdx >= 0 && curIdx + 1 < queue.length) {
      const nextQ = queue[curIdx + 1];
      const ep = nextQ.play || {
        type: 'watch',
        videoId: nextQ.videoId,
        playlistId: nextQ.playlistId || np?.playlistId || ''
      };
      ext.activeTargetTrack = { videoId: nextQ.videoId, playlistId: nextQ.playlistId || np?.playlistId || '', title: nextQ.title || '', artist: nextQ.artist || '', thumb: nextQ.thumb || '', play: ep };
      window.__ytmAPI?.playEndpoint(ep);
      return true;
    }

    if (repMode === 'ALL' && queue.length > 0) {
      const firstQ = queue[0];
      if (firstQ?.videoId) {
        const ep = firstQ.play || {
          type: 'watch',
          videoId: firstQ.videoId,
          playlistId: firstQ.playlistId || np?.playlistId || ''
        };
        ext.activeTargetTrack = { videoId: firstQ.videoId, playlistId: firstQ.playlistId || np?.playlistId || '', title: firstQ.title || '', artist: firstQ.artist || '', thumb: firstQ.thumb || '', play: ep };
        window.__ytmAPI?.playEndpoint(ep);
        return true;
      }
    }

    window.__ytm?.next();
    return true;
  }

  function playPreviousSmart() {
    const np = ctx?.state?.nowPlaying;
    const queue = ctx?.state?.queue || [];
    const curVid = ext.activeTargetTrack?.videoId || np?.videoId || '';

    // 1) Bu oturumda çalınmış önceki şarkı yığınında kayıt varsa doğrudan ona dön
    while (ext.playedBackStack.length > 0) {
      const prevTrack = ext.playedBackStack.pop();
      if (!prevTrack?.videoId || prevTrack.videoId === curVid) continue;

      if ((ext.priorityQueue.length > 0 || ext.customQueue != null) && np?.videoId) {
        ext.priorityQueue.unshift({
          videoId: np.videoId,
          playlistId: np.playlistId || '',
          title: np.title || '',
          artist: np.artist || '',
          thumb: np.artwork || '',
          play: { type: 'watch', videoId: np.videoId, playlistId: np.playlistId || '' }
        });
      }

      ext.navigatingBackToVid = prevTrack.videoId;
      ext.navigatingBackUntil = Date.now() + 2600;
      ext.activeTargetTrack = prevTrack;
      ext.lastObservedTrack = prevTrack;

      const qMatch = queue.find((q) => q.videoId === prevTrack.videoId);
      const ep = qMatch?.play || prevTrack.play || {
        type: 'watch',
        videoId: prevTrack.videoId,
        playlistId: prevTrack.playlistId || np?.playlistId || ''
      };
      window.__ytmAPI?.playEndpoint(ep);
      if (ctx?.state?.npOpen && ctx.state.npTab === 'queue') ctx.renderNpTab();
      return true;
    }

    // 2) Liste ortasından başlandıysa aktif sıra (queue) içindeki bir önceki parçaya dön
    const curIdx = queue.findIndex((q) => (curVid && q.videoId === curVid) || (!curVid && q.selected));
    if (curIdx > 0) {
      const prevQ = queue[curIdx - 1];
      if (prevQ?.videoId) {
        const ep = prevQ.play || {
          type: 'watch',
          videoId: prevQ.videoId,
          playlistId: prevQ.playlistId || np?.playlistId || ''
        };
        const target = {
          videoId: prevQ.videoId,
          playlistId: prevQ.playlistId || np?.playlistId || '',
          title: prevQ.title || '',
          artist: prevQ.artist || '',
          thumb: prevQ.thumb || '',
          play: ep
        };
        ext.navigatingBackToVid = prevQ.videoId;
        ext.navigatingBackUntil = Date.now() + 2600;
        ext.activeTargetTrack = target;
        ext.lastObservedTrack = target;
        window.__ytmAPI?.playEndpoint(ep);
        return true;
      }
    }

    // 3) Listenin ilk şarkısındaysa başa sar
    window.__ytm?.seek(0);
    return true;
  }

  function renderDraggableQueue(npTabBody) {
    const prevScroll = npTabBody.scrollTop || 0;
    const upcoming = getEffectiveUpcomingQueue();
    if (!upcoming.length) {
      npTabBody.replaceChildren(h('div', { class: 's-muted', style: { padding: '20px 10px', fontSize: '13px' } }, 'Bir şarkı çaldığında sıradakiler burada görünür.'));
      return;
    }

    let dragFrom = -1;
    const hasCustom = ext.priorityQueue.length > 0 || ext.customQueue != null;
    const curVid = ctx?.state?.nowPlaying?.videoId || '';

    const headRow = h('div', { class: 's-q-head' },
      h('div', { class: 's-q-head-title s-trunc' }, `Sıradaki • ${ctx.state.nowPlaying.contextLabel}`),
      hasCustom
        ? h('button', {
            class: 's-sec-more',
            style: { fontSize: '11.5px', flexShrink: 0 },
            onClick: clearCustomQueue
          }, 'Sıfırla')
        : h('span', { class: 's-q-hint', style: { flexShrink: 0 } }, 'Sürükle sırala')
    );

    const rows = upcoming.slice(0, 35).map((q, idx) => {
      const thumbUrl = q.thumb ? String(q.thumb).replace(/=w\d+-h\d+([^&]*)/, '=w120-h120$1') : '';
      const qVid = q.videoId || q.play?.videoId || '';
      const isAct = !!(curVid && qVid && qVid === curVid);
      const row = h('div', {
        class: 's-track-row s-q-row' + (isAct ? ' active' : ''),
        dataset: { videoId: qVid },
        draggable: 'true',
        onDragstart: (e) => {
          dragFrom = idx;
          e.dataTransfer.effectAllowed = 'move';
        },
        onDragover: (e) => {
          e.preventDefault();
          row.classList.add('drag-over');
        },
        onDragleave: () => row.classList.remove('drag-over'),
        onDrop: (e) => {
          e.preventDefault();
          row.classList.remove('drag-over');
          if (dragFrom >= 0 && dragFrom !== idx) reorderUpcomingQueue(dragFrom, idx);
          dragFrom = -1;
        },
        onContextmenu: (e) => openContextMenu(e, q),
        onClick: () => {
          if (ext.priorityQueue.length || ext.customQueue) {
            removeUpcomingQueueAt(idx);
          }
          window.__ytmAPI.playEndpoint(q.play || { type: 'watch', videoId: q.videoId, playlistId: q.playlistId });
        }
      },
        h('span', { class: 's-q-handle', title: 'Sürükleyerek sırala' }, icon('grip', 14)),
        thumbUrl ? h('img', { class: 's-tr-art', src: thumbUrl, alt: '', loading: 'lazy', decoding: 'async' }) : null,
        h('div', { class: 's-tr-meta' },
          h('div', { class: 's-tr-title s-trunc' }, raw(q.title)),
          h('div', { class: 's-tr-sub s-trunc' },
            ctx.renderSubtitleWithArtist ? ctx.renderSubtitleWithArtist(q.artist, q) : raw(q.artist)
          )
        ),
        q.duration ? h('span', { class: 's-tr-dur' }, raw(q.duration)) : null,
        h('button', {
          class: 's-row-more',
          title: 'Sıradan kaldır',
          onClick: (e) => { e.stopPropagation(); removeUpcomingQueueAt(idx); }
        }, icon('x', 13))
      );
      return row;
    });

    npTabBody.replaceChildren(headRow, ...rows);
    npTabBody.scrollTop = prevScroll;
  }

  // ---------- Evrensel Sağ Tık Menüsü (Context Menu) ----------
  function closeContextMenu() {
    if (ctxMenuEl) {
      ctxMenuEl.remove();
      ctxMenuEl = null;
    }
  }

  function getEditableUserPlaylists() {
    return (ctx?.state?.library || []).filter((it) => {
      if (it.category !== 'playlists' || it.isLikedAuto) return false;
      const bid = it.nav?.browseId || '';
      const pid = window.__ytmAPI?.cleanPlaylistId(bid || it.playlistId || '');
      // Kullanıcının oluşturduğu/düzenleyebildiği PL... listeleri (RD mixleri hariç)
      return pid && !pid.startsWith('RD') && pid !== 'LM';
    });
  }

  function openContextMenu(e, item, opts = {}) {
    if (!item || !ctx?.shell) return;
    e.preventDefault();
    e.stopPropagation();
    closeContextMenu();

    const vid = item.videoId || item.play?.videoId || '';
    const pid = item.playlistId || item.play?.playlistId || (item.nav?.browseId?.startsWith('VL') ? item.nav.browseId.slice(2) : '');
    const playlistPickerHost = h('div', { class: 's-ctx-sublist', style: { display: 'none' } });

    const addItem = (ic, label, fn) => h('button', {
      class: 's-ctx-item',
      onClick: (ev) => { ev.stopPropagation(); closeContextMenu(); fn(); }
    }, icon(ic, 15), h('span', { class: 's-trunc' }, label));

    const menuNodes = [
      h('div', { class: 's-ctx-head' },
        h('div', { style: { fontSize: '12.5px', fontWeight: 700 }, class: 's-trunc' }, item.title ? raw(item.title) : 'Seçenekler'),
        (item.artist || item.subtitle)
          ? h('div', { class: 's-muted s-trunc', style: { fontSize: '11px', marginTop: '1px' } }, raw(item.artist || item.subtitle))
          : null
      ),
      addItem('play', 'Şimdi Çal', () => ctx.openOrPlay(item, true))
    ];

    if (vid || item.play?.type === 'watch') {
      menuNodes.push(
        addItem('next', 'Sıradaki Olarak Çal', () => playNextInQueue(item, true)),
        addItem('queue', 'Sıraya Ekle', () => playNextInQueue(item, false)),
        addItem('radio', 'Bu Şarkıdan Radyo Başlat', () => {
          ctx.state.nowPlaying.contextLabel = `${item.title} Radyosu`;
          window.__ytmAPI.startRadio(vid, item.radioEndpoint);
          showToast('Radyo başlatılıyor…');
        })
      );
    }

    if (vid) {
      menuNodes.push(h('div', { class: 's-ctx-sep' }));
      const togglePlBtn = h('button', {
        class: 's-ctx-item',
        onClick: (ev) => {
          ev.stopPropagation();
          const open = playlistPickerHost.style.display === 'none';
          playlistPickerHost.style.display = open ? 'block' : 'none';
          if (open) {
            const pls = getEditableUserPlaylists();
            playlistPickerHost.replaceChildren(
              h('button', {
                class: 's-ctx-item',
                style: { color: 'var(--acc)', fontWeight: 600 },
                onClick: () => { closeContextMenu(); openCreatePlaylistModal(item); }
              }, icon('plus', 14), 'Yeni Liste Oluştur…'),
              ...pls.map((pl) => h('button', {
                class: 's-ctx-item',
                onClick: async () => {
                  closeContextMenu();
                  try {
                    const targetPid = pl.nav?.browseId || pl.playlistId;
                    await window.__ytmAPI.addTrackToPlaylist(targetPid, vid);
                    ctx.invalidateDetailCache?.(targetPid);
                    showToast(`“${pl.title}” listesine eklendi`);
                  } catch (err) {
                    showToast('Listeye eklenemedi (yetki kontrolü)');
                  }
                }
              }, h('span', { class: 's-trunc' }, raw(pl.title))))
            );
          }
        }
      }, icon('plus', 15), h('span', { style: { flex: 1 } }, 'Çalma Listesine Ekle ▸'));
      menuNodes.push(togglePlBtn, playlistPickerHost);
    }

    if (opts.editablePlaylistId && vid) {
      menuNodes.push(
        addItem('trash', 'Bu Listeden Çıkar', async () => {
          try {
            await window.__ytmAPI.removeTrackFromPlaylist(opts.editablePlaylistId, vid, item.setVideoId);
            const cleanPid = window.__ytmAPI.cleanPlaylistId(opts.editablePlaylistId);
            const browseId = 'VL' + cleanPid;
            ctx.invalidateDetailCache?.(browseId);
            showToast('Parça listeden çıkarıldı');
            // Görünürde aynı liste açıksa satırı anında kaldır
            const cur = ctx.currentRoute?.();
            if (cur?.view === 'detail' && (cur.browseId === browseId || cur.browseId === cleanPid)) {
              const rowEl = ctx.shell?.querySelector(`.s-track-row[data-video-id="${vid}"]`);
              if (rowEl) {
                const parent = rowEl.parentElement;
                rowEl.remove();
                parent?.querySelectorAll('.s-track-row .s-tr-idx').forEach((idxEl, i) => {
                  if (!idxEl.querySelector('.s-eq')) idxEl.textContent = String(i + 1);
                });
              } else {
                ctx.navigate({ view: 'detail', browseId, force: true });
              }
            }
          } catch (err) {
            showToast('Parça çıkarılamadı');
          }
        })
      );
    }

    menuNodes.push(h('div', { class: 's-ctx-sep' }));

    // Sanatçıya Git
    const artistNameGuess = item.artistName || item.artist || (item.subtitle || '').split('•')[0]?.trim();
    if (item.artistBrowseId) {
      menuNodes.push(addItem('user', 'Sanatçıya Git', () => ctx.navigate({ view: 'detail', browseId: item.artistBrowseId })));
    } else if (artistNameGuess && !item.isRound) {
      menuNodes.push(addItem('user', `Sanatçı: ${artistNameGuess}`, async () => {
        try {
          const res = await window.__ytmAPI.fetchSearch(artistNameGuess);
          const artistHit =
            (res.topResult?.nav?.browseId?.startsWith('UC') && res.topResult) ||
            res.shelves.flatMap((s) => s.items).find((x) => x.nav?.browseId?.startsWith('UC'));
          if (artistHit?.nav?.browseId) ctx.navigate({ view: 'detail', browseId: artistHit.nav.browseId });
          else ctx.navigate({ view: 'search', query: artistNameGuess });
        } catch (err) {
          ctx.navigate({ view: 'search', query: artistNameGuess });
        }
      }));
    }

    // Albüme Git
    if (item.albumBrowseId) {
      menuNodes.push(addItem('disc', 'Albüme Git', () => ctx.navigate({ view: 'detail', browseId: item.albumBrowseId })));
    }

    // Bağlantıyı Kopyala
    const shareUrl = vid
      ? `https://music.youtube.com/watch?v=${vid}`
      : pid
        ? `https://music.youtube.com/playlist?list=${window.__ytmAPI.cleanPlaylistId(pid)}`
        : item.nav?.browseId
          ? `https://music.youtube.com/browse/${item.nav.browseId}`
          : 'https://music.youtube.com';
    menuNodes.push(addItem('link', 'Bağlantıyı Kopyala', () => {
      navigator.clipboard?.writeText(shareUrl).catch(() => {});
      showToast('Bağlantı panoya kopyalandı');
    }));

    ctxMenuEl = h('div', { class: 's-ctx-menu', onClick: (ev) => ev.stopPropagation() }, ...menuNodes);
    ctx.shell.appendChild(ctxMenuEl);

    // Ekran dışına taşmayı önle
    const rect = ctxMenuEl.getBoundingClientRect();
    const x = Math.min(e.clientX, window.innerWidth - rect.width - 12);
    const y = Math.min(e.clientY, window.innerHeight - rect.height - 12);
    ctxMenuEl.style.left = `${Math.max(8, x)}px`;
    ctxMenuEl.style.top = `${Math.max(8, y)}px`;
  }

  // ---------- Modallar: Liste Oluştur / Düzenle & macOS Odak Rehberi ----------
  function closeModal() {
    if (modalBgEl) {
      modalBgEl.remove();
      modalBgEl = null;
    }
  }

  function showModal(contentNode) {
    closeModal();
    modalBgEl = h('div', {
      class: 's-modal-bg',
      onClick: (e) => { if (e.target === modalBgEl) closeModal(); }
    }, contentNode);
    ctx.shell.appendChild(modalBgEl);
  }

  function openCreatePlaylistModal(pendingTrack = null) {
    if (!ctx) return;
    const titleIn = h('input', { type: 'text', placeholder: 'Örn: Gece Kodlama, Sabah Jazz…' });
    const descIn = h('textarea', { rows: 2, placeholder: 'İsteğe bağlı açıklama' });
    const privSel = h('select', null,
      h('option', { value: 'PRIVATE' }, 'Gizli (Sadece ben)'),
      h('option', { value: 'UNLISTED' }, 'Liste Dışı (Bağlantıya sahip olanlar)'),
      h('option', { value: 'PUBLIC' }, 'Herkese Açık')
    );

    const submit = async () => {
      const name = titleIn.value.trim();
      if (!name) { titleIn.focus(); return; }
      closeModal();
      showToast('Çalma listesi oluşturuluyor…');
      try {
        const { playlistId } = await window.__ytmAPI.createPlaylist(name, descIn.value, privSel.value);
        if (playlistId && pendingTrack) {
          const vid = pendingTrack.videoId || pendingTrack.play?.videoId;
          if (vid) await window.__ytmAPI.addTrackToPlaylist(playlistId, vid).catch(() => {});
        }
        await ctx.loadLibrary(true);
        showToast(`“${name}” oluşturuldu`);
        if (playlistId) {
          ctx.navigate({ view: 'detail', browseId: 'VL' + playlistId });
        }
      } catch (err) {
        showToast('Liste oluşturulamadı');
      }
    };

    showModal(h('div', { class: 's-modal' },
      h('h3', null, pendingTrack ? 'Yeni Liste Oluştur ve Şarkıyı Ekle' : 'Yeni Çalma Listesi'),
      h('div', { class: 's-field' }, h('label', null, 'Liste Adı'), titleIn),
      h('div', { class: 's-field' }, h('label', null, 'Açıklama'), descIn),
      h('div', { class: 's-field' }, h('label', null, 'Gizlilik'), privSel),
      h('div', { style: { display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '16px' } },
        h('button', { class: 's-ghost-btn', onClick: closeModal }, 'Vazgeç'),
        h('button', { class: 's-primary-btn', onClick: submit }, 'Oluştur')
      )
    ));
    setTimeout(() => titleIn.focus(), 30);
  }

  function openEditPlaylistModal(detail) {
    if (!ctx || !detail?.playlistId) return;
    const titleIn = h('input', { type: 'text', value: detail.title || '' });
    const descIn = h('textarea', { rows: 2, value: detail.description || '' });

    const save = async () => {
      const name = titleIn.value.trim();
      if (!name) return;
      closeModal();
      try {
        await window.__ytmAPI.editPlaylistMeta(detail.playlistId, name, descIn.value);
        ctx.invalidateDetailCache?.(detail.browseId || detail.playlistId);
        detail.title = name;
        detail.description = descIn.value;
        const heroTitleEl = ctx.shell?.querySelector('.s-hero-title');
        if (heroTitleEl) heroTitleEl.textContent = name;
        showToast('Liste güncellendi');
        await ctx.loadLibrary(true);
        ctx.navigate({ view: 'detail', browseId: detail.browseId, force: true });
      } catch (err) {
        showToast('Liste güncellenemedi');
      }
    };

    showModal(h('div', { class: 's-modal' },
      h('h3', null, 'Çalma Listesini Düzenle'),
      h('div', { class: 's-field' }, h('label', null, 'Liste Adı'), titleIn),
      h('div', { class: 's-field' }, h('label', null, 'Açıklama'), descIn),
      h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '18px' } },
        h('button', {
          class: 's-pop-btn danger',
          style: { padding: '0 14px', height: '38px' },
          onClick: async () => {
            closeModal();
            try {
              await window.__ytmAPI.deletePlaylist(detail.playlistId);
              ctx.invalidateDetailCache?.(detail.browseId || detail.playlistId);
              showToast(`“${detail.title}” silindi`);
              await ctx.loadLibrary(true);
              ctx.navigate({ view: 'home', force: false });
            } catch (e) {
              showToast('Liste silinemedi');
            }
          }
        }, 'Listeyi Sil'),
        h('div', { style: { display: 'flex', gap: '10px' } },
          h('button', { class: 's-ghost-btn', onClick: closeModal }, 'Vazgeç'),
          h('button', { class: 's-primary-btn', onClick: save }, 'Kaydet')
        )
      )
    ));
    setTimeout(() => titleIn.focus(), 30);
  }

  function openAutomationGuide() {
    if (!ctx) return;
    const links = [
      [L('Work (Sözsüz) Başlat', 'Start Work (Instrumental)'), 'yoopla://work'],
      [L('Work • Jazz Başlat', 'Start Work • Jazz'), 'yoopla://work?sub=jazz'],
      [L('Sleep (Uyku) Başlat', 'Start Sleep'), 'yoopla://sleep'],
      [L('Pomodoro 25/5 Başlat', 'Start Pomodoro 25/5'), 'yoopla://pomodoro'],
      [L('30 dk Uyku Zamanlayıcısı', '30-min Sleep Timer'), 'yoopla://sleeptimer?minutes=30'],
      [L('Oynat / Duraklat', 'Play / Pause'), 'yoopla://toggle']
    ];

    showModal(h('div', { class: 's-modal', style: { width: 'min(520px, 94vw)' } },
      h('h3', null, L('macOS Odak & Kısayollar Entegrasyonu', 'macOS Focus & Shortcuts Integration')),
      h('p', { class: 's-muted', style: { fontSize: '12.5px', lineHeight: '1.5', margin: '0 0 14px' } },
        L(
          'Uygulama hem yerel macOS Kısayollar (AppIntents) eylemlerini hem de özel URL komutlarını destekler. macOS Kısayollar uygulamasında "URL\'leri Aç" eylemine aşağıdaki adresleri vererek Çalışma veya Uyku Odak moduna bağlayabilirsin:',
          'Yoopla supports both native macOS Shortcuts (AppIntents) actions and custom URL commands. Pass any of the URLs below to the "Open URLs" action in Apple Shortcuts to trigger Work or Sleep Focus modes automatically:'
        )
      ),
      h('div', { style: { display: 'flex', flexDirection: 'column', gap: '7px', marginBottom: '16px' } },
        ...links.map(([lbl, url]) => h('div', {
          class: 's-auto-link-row'
        },
          h('div', { style: { minWidth: 0 } },
            h('div', { style: { fontSize: '12.5px', fontWeight: 600 } }, lbl),
            h('div', { class: 's-muted s-trunc', style: { fontSize: '11px', fontFamily: 'ui-monospace, monospace' } }, url)
          ),
          h('button', {
            class: 's-pop-btn',
            style: { flexShrink: 0 },
            onClick: () => {
              navigator.clipboard?.writeText(url).catch(() => {});
              showToast(`Kopyalandı: ${url}`);
            }
          }, L('Kopyala', 'Copy'))
        ))
      ),
      h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } },
        h('button', {
          class: 's-ghost-btn',
          onClick: () => { closeModal(); window.__ytm?.postAction('openShortcutsApp'); }
        }, L('Kısayollar Uygulamasını Aç', 'Open Shortcuts App')),
        h('button', { class: 's-primary-btn', onClick: closeModal }, L('Tamam', 'Done'))
      )
    ));
  }

  // ---------- Hakkında, Yasal Uyarı & Teşekkürler (About & Acknowledgements) ----------
  function openAboutModal() {
    const mkSection = (title, children) => h('section', { class: 's-about-sec' },
      h('h4', { class: 's-about-sec-title' }, title),
      ...children
    );

    const mkBullet = (lead, body) => h('li', { class: 's-about-li' },
      h('strong', { class: 's-about-lead' }, lead),
      ' — ',
      body
    );

    const isEN = !!window.__yooplaI18n?.isEN?.();

    showModal(h('div', { class: 's-modal s-about-modal' },
      h('div', { class: 's-about-head' },
        h('div', { class: 's-about-brand' },
          h('div', { class: 's-about-logo', 'aria-hidden': 'true' }, icon('disc', 22)),
          h('div', { style: { minWidth: 0 } },
            h('div', { class: 's-about-title-row' },
              h('h3', { style: { margin: 0 } }, 'Yoopla'),
              h('span', { class: 's-about-badge' }, 'v3.0 • macOS')
            ),
            h('div', { class: 's-about-sub' }, L('Bağımsız, resmi olmayan kişisel macOS müzik oynatıcısı', 'Independent, unofficial personal macOS music player'))
          )
        ),
        h('button', {
          class: 's-ibtn',
          title: L('Kapat', 'Close'),
          onClick: closeModal
        }, icon('x', 16))
      ),
      h('div', { class: 's-about-scroll' },
        mkSection(L('Bağımsızlık Bildirimi (Disclaimer)', 'Independence Notice (Disclaimer)'), isEN
          ? [
              h('p', { class: 's-about-p' },
                'Yoopla is an independent macOS desktop music client built for personal use. It has no official affiliation, partnership, sponsorship, or endorsement from ',
                h('strong', { class: 's-about-lead' }, 'Google LLC'),
                ' or ',
                h('strong', { class: 's-about-lead' }, 'YouTube'),
                '.'
              ),
              h('p', { class: 's-about-p' },
                'This app does not host, copy, or redistribute any music, audio, or video content; it simply provides a native macOS interface over your own signed-in session on ',
                h('code', { class: 's-about-code' }, 'music.youtube.com'),
                '.'
              )
            ]
          : [
              h('p', { class: 's-about-p' },
                'Yoopla, tamamen bağımsız ve kişisel kullanım amaçlı geliştirilmiş bir macOS masaüstü müzik istemcisidir. ',
                h('strong', { class: 's-about-lead' }, 'Google LLC'),
                ' veya ',
                h('strong', { class: 's-about-lead' }, 'YouTube'),
                ' ile herhangi bir resmi bağı, ortaklığı, sponsorluğu veya onayı bulunmamaktadır.'
              ),
              h('p', { class: 's-about-p' },
                'Uygulama herhangi bir müzik, ses veya video içeriği barındırmaz, kopyalamaz ya da yeniden dağıtmaz; yalnızca kullanıcının kendi aktif oturumu üzerinden resmi ',
                h('code', { class: 's-about-code' }, 'music.youtube.com'),
                ' web hizmetine yerel bir macOS arayüzü sağlar.'
              )
            ]
        ),
        mkSection(L('Ticari Markalar & Fikri Mülkiyet', 'Trademarks & Intellectual Property'), [
          h('ul', { class: 's-about-list' },
            mkBullet(
              L('YouTube™ ve YouTube Music™', 'YouTube™ and YouTube Music™'),
              L('Google LLC\'nin tescilli ticari markalarıdır.', 'Registered trademarks of Google LLC.')
            ),
            mkBullet(
              L('macOS®, AppKit, WebKit, iPod® ve Click Wheel', 'macOS®, AppKit, WebKit, iPod® and Click Wheel'),
              L('Apple Inc.\'in ticari markalarıdır.', 'Trademarks of Apple Inc.')
            ),
            mkBullet(
              L('Walkman® ve TPS-L2', 'Walkman® and TPS-L2'),
              L('Sony Group Corporation\'a ait ticari markalar ve endüstriyel tasarım mirasıdır.', 'Trademarks and industrial design heritage of Sony Group Corporation.')
            ),
            mkBullet(
              'Winamp®',
              L('Llama Group SA / Nullsoft\'un ticari markasıdır.', 'Trademark of Llama Group SA / Nullsoft.')
            ),
            mkBullet(
              'Spotify®',
              L('Spotify AB\'nin tescilli ticari markasıdır.', 'Registered trademark of Spotify AB.')
            ),
            mkBullet(
              L('İçerik & Şarkı Sözleri', 'Content & Lyrics'),
              L(
                'Tüm albüm kapakları, parça/sanatçı meta verileri ve şarkı sözleri (Musixmatch, LyricFind vb.) ilgili sanatçıların, plak şirketlerinin ve hak sahiplerinin mülkiyetindedir.',
                'All album artwork, track/artist metadata, and lyrics (Musixmatch, LyricFind, etc.) belong to their respective artists, labels, and rights holders.'
              )
            )
          ),
          h('p', { class: 's-about-p s-about-note' },
            L(
              'Uygulamada yer alan retro donanım temaları (iPod Classic, Sony Walkman TPS-L2, Winamp 2.91, Silver Hi-Fi VU Deck ve Vinyl Lounge) yalnızca nostaljik tasarım saygı duruşu (tribute) niteliğindedir ve adı geçen markalarla ticari bir ilişki ima etmez.',
              'The retro hardware skins included in the app (iPod Classic, Sony Walkman TPS-L2, Winamp 2.91, Silver Hi-Fi VU Deck, and Vinyl Lounge) are purely nostalgic design tributes and imply no commercial affiliation with the respective brands.'
            )
          )
        ]),
        mkSection(L('Teşekkürler, Teknolojiler & Gizlilik (Acknowledgements)', 'Acknowledgements, Technologies & Privacy'), [
          h('ul', { class: 's-about-list' },
            mkBullet(
              'Apple macOS SDK',
              L(
                'AppKit, WebKit (WKWebView), MediaPlayer (Now Playing), CoreGraphics, QuartzCore, AppIntents ve SF Symbols.',
                'AppKit, WebKit (WKWebView), MediaPlayer (Now Playing), CoreGraphics, QuartzCore, AppIntents, and SF Symbols.'
              )
            ),
            mkBullet(
              L('Web & Canlı Ses Standartları', 'Web & Live Audio Standards'),
              L(
                'MediaSource (MSE) pasif canlı PCM ses analizi, HTML5 Canvas/SVG ve CSS Container Queries.',
                'Passive live PCM audio analysis via MediaSource (MSE), HTML5 Canvas/SVG, and CSS Container Queries.'
              )
            ),
            mkBullet(
              L('Endüstriyel Tasarım İlhamları', 'Industrial Design Inspirations'),
              L(
                '1970\'ler Japon Hi-Fi fırçalanmış alüminyum deck kültürü (Sony TC-K15/STR, Pioneer, Marantz, MCS), 1979 Walkman, 1999 Winamp ve 2007 iPod Classic arayüz mirası.',
                '1970s Japanese Hi-Fi brushed-aluminum deck design (Sony TC-K15/STR, Pioneer, Marantz, MCS), 1979 Walkman, 1999 Winamp, and 2007 iPod Classic interface heritage.'
              )
            ),
            mkBullet(
              L('Yerel Gizlilik', 'Local Privacy'),
              L(
                'Dinleme geçmişi, istatistikler, odak/uyku sayaçları ve tema tercihleri yalnızca bu Mac\'te yerel olarak saklanır; üçüncü taraf sunuculara aktarılmaz.',
                'Listening history, stats, focus/sleep timers, and theme preferences are stored locally on this Mac only and are never sent to third-party servers.'
              )
            )
          )
        ])
      ),
      h('div', { class: 's-about-foot' },
        h('button', {
          class: 's-ghost-btn sm',
          onClick: () => { closeModal(); openAutomationGuide(); }
        }, L('Odak & Kısayollar…', 'Focus & Shortcuts…')),
        h('button', { class: 's-primary-btn sm', onClick: closeModal }, L('Tamam', 'Done'))
      )
    ));
  }

  // ---------- Gerçek Sanatçı Sayfası ----------
  function renderArtistPage(detail, mainScroll) {
    let subscribed = !!detail.isSubscribed;
    let expandTopSongs = false;

    const subBtn = detail.channelId
      ? h('button', {
          class: 's-ghost-btn',
          onClick: async () => {
            subscribed = !subscribed;
            subBtn.textContent = trText(subscribed ? '✓ Abone Olundu' : 'Abone Ol');
            try {
              await window.__ytmAPI.toggleSubscribe(detail.channelId, subscribed);
              showToast(subscribed ? `${detail.title} takip ediliyor` : 'Abonelikten çıkıldı');
            } catch (e) {}
          }
        }, subscribed ? '✓ Abone Olundu' : 'Abone Ol')
      : null;

    const hero = h('div', { class: 's-artist-hero' },
      (detail.bannerThumb || detail.thumb) ? h('img', { class: 's-artist-bg', src: detail.bannerThumb || detail.thumb, alt: '' }) : null,
      h('div', { class: 's-artist-shade' }),
      h('div', { class: 's-artist-content' },
        detail.thumb ? h('img', { class: 's-artist-avatar', src: detail.thumb, alt: '' }) : null,
        h('div', { style: { flex: 1, minWidth: 0 } },
          h('div', { class: 's-sec-kicker', style: { color: '#ddd' } }, 'Sanatçı'),
          h('h1', { class: 's-hero-title', style: { fontSize: '42px' } }, raw(detail.title)),
          detail.subscriberCount ? h('div', { class: 's-hero-sub' }, `${detail.subscriberCount} dinleyici / abone`) : null,
          h('div', { class: 's-hero-actions' },
            detail.playEndpoint
              ? h('button', {
                  class: 's-primary-btn',
                  onClick: () => {
                    ctx.state.nowPlaying.contextLabel = detail.title;
                    window.__ytmAPI.playEndpoint(detail.playEndpoint);
                  }
                }, icon('play', 17), 'Oynat')
              : null,
            (detail.radioEndpoint || detail.playEndpoint?.videoId)
              ? h('button', {
                  class: 's-ghost-btn',
                  onClick: () => {
                    ctx.state.nowPlaying.contextLabel = `${detail.title} Radyosu`;
                    window.__ytmAPI.startRadio(detail.playEndpoint?.videoId || '', detail.radioEndpoint);
                  }
                }, icon('radio', 16), 'Radyo')
              : null,
            subBtn
          )
        )
      )
    );

    const sections = [];
    const topSongsContainer = h('div');

    for (const s of detail.shelves || []) {
      if (s.layout === 'tracks' && !sections.length) {
        // Popüler Şarkılar: ilk 5 görünür, tek tıkla tamamı açılır
        const renderSongs = () => {
          const list = expandTopSongs ? s.items : s.items.slice(0, 5);
          topSongsContainer.replaceChildren(
            h('section', { class: 's-section' },
              h('div', { class: 's-sec-head' },
                h('h2', { class: 's-sec-title' }, s.title ? raw(s.title) : 'Popüler Şarkılar'),
                s.items.length > 5
                  ? h('button', {
                      class: 's-sec-more',
                      onClick: () => { expandTopSongs = !expandTopSongs; renderSongs(); }
                    }, expandTopSongs ? 'Daha az göster' : `Tümünü göster (${s.items.length})`)
                  : (s.moreNav?.browseId
                      ? h('button', {
                          class: 's-sec-more',
                          onClick: () => ctx.navigate({ view: 'detail', browseId: s.moreNav.browseId, params: s.moreNav.params || '' })
                        }, 'Tümünü gör')
                      : null)
              ),
              ...list.map((t, idx) => ctx.makeTrackRow(t, idx))
            )
          );
        };
        renderSongs();
        sections.push(topSongsContainer);
      } else {
        sections.push(ctx.makeShelfSection(s, 8));
      }
    }

    if (detail.description) {
      sections.push(
        h('section', { class: 's-section' },
          h('div', { class: 's-sec-head' }, h('h2', { class: 's-sec-title' }, 'Hakkında')),
          h('div', { class: 's-artist-bio-card' }, raw(detail.description))
        )
      );
    }

    mainScroll.replaceChildren(hero, ...sections);
  }

  // ---------- Tam Ekran Şu An Çalıyor (Karaoke / Sinematik Mod) ----------
  function ensureImmersiveDOM() {
    if (immEl || !ctx?.shell) return;

    immArtEl = h('img', { class: 's-imm-art', alt: '' });
    immTitleEl = h('div', { style: { fontSize: '26px', fontWeight: 800, marginTop: '20px', letterSpacing: '-0.02em' }, class: 's-trunc' }, 'Yoopla');
    immArtistEl = h('div', {
      class: 's-muted s-artist-link s-trunc',
      style: { fontSize: '16px', marginTop: '4px' },
      title: 'Sanatçı sayfasına git',
      onClick: () => {
        const np = ctx?.state?.nowPlaying;
        if (np?.artist) ctx.openArtist?.(np.artist, np.artistBrowseId);
      }
    }, '');

    immCurEl = h('span', { class: 's-time r' }, '0:00');
    immDurEl = h('span', { class: 's-time' }, '0:00');
    immFillEl = h('div', { class: 's-bar-fill', style: { width: '0%' } });
    const immBar = h('div', {
      class: 's-bar',
      onClick: (e) => {
        const r = immBar.getBoundingClientRect();
        const f = Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(1, r.width)));
        if (ctx.state.nowPlaying.duration > 0) window.__ytm?.seek(f * ctx.state.nowPlaying.duration);
      }
    }, h('div', { class: 's-bar-track' }, immFillEl));

    immPlayBtn = h('button', {
      class: 's-play-main',
      style: { width: '52px', height: '52px' },
      onClick: () => window.__ytm?.playPause()
    }, icon('play', 22));

    immLikeBtn = h('button', {
      class: 's-ibtn',
      title: 'Beğen',
      onClick: () => window.__ytm?.toggleLike()
    }, icon('thumbUp', 20));

    immLyricsBox = h('div', { class: 's-imm-lyrics' });

    immBodyEl = h('div', { class: 's-imm-body' },
      h('div', { class: 's-imm-left' },
        immArtEl,
        immTitleEl,
        immArtistEl,
        h('div', { class: 's-p-bar-row', style: { marginTop: '20px', maxWidth: '380px' } }, immCurEl, immBar, immDurEl),
        h('div', { class: 's-p-controls', style: { marginTop: '16px', gap: '22px' } },
          h('button', { class: 's-ibtn', onClick: () => playPreviousSmart() }, icon('prev', 24)),
          immPlayBtn,
          h('button', { class: 's-ibtn', onClick: () => playNextSmart() }, icon('next', 24)),
          immLikeBtn
        )
      ),
      immLyricsBox
    );

    immTopTitleEl = h('div', { class: 's-muted', style: { fontSize: '13px', fontWeight: 600 } }, 'Tam Ekran Şu An Çalıyor');
    immVideoBtnEl = h('button', {
      class: 's-tool-pill',
      title: 'Orijinal Video / YouTube Görünümü',
      onClick: () => { toggleImmersive(false); window.__ytm?.postAction('toggleThemeTemporary'); }
    }, 'Video Modu');
    immCloseLblEl = h('span', null, 'Kapat (Esc)');

    immEl = h('div', { class: 's-immersive' },
      h('div', { class: 's-imm-backdrop' }),
      h('div', {
        class: 's-imm-top',
        onMousedown: (e) => {
          if (e.button === 0 && !e.target.closest('button')) window.__ytm?.postAction('startWindowDrag');
        }
      },
        immTopTitleEl,
        h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } },
          immVideoBtnEl,
          h('button', {
            class: 's-tool-pill',
            onClick: () => toggleImmersive(false)
          }, icon('x', 15), immCloseLblEl)
        )
      ),
      immBodyEl
    );

    ctx.shell.appendChild(immEl);
  }

  async function renderImmersiveLyrics() {
    if (!ext.immersiveOpen || !immLyricsBox) return;
    const reqSeq = ++immLyricsSeq;
    const reqLyrId = ctx.state.lyricsBrowseId;
    lastAutoScrolledLine = -1;

    if (!reqLyrId) {
      immBodyEl.classList.add('no-lyrics');
      immLyricsBox.style.display = 'none';
      return;
    }

    if (!ctx.state.lyricsData) {
      immBodyEl.classList.remove('no-lyrics');
      immLyricsBox.style.display = 'block';
      immLyricsBox.replaceChildren(h('div', { class: 's-muted', style: { fontSize: '18px' } }, 'Şarkı sözleri yükleniyor…'));
      try {
        const fetched = await window.__ytmAPI.fetchLyrics(reqLyrId);
        if (reqSeq !== immLyricsSeq || !ext.immersiveOpen || ctx.state.lyricsBrowseId !== reqLyrId) return;
        ctx.state.lyricsData = fetched;
      } catch (e) {
        if (reqSeq !== immLyricsSeq || !ext.immersiveOpen || ctx.state.lyricsBrowseId !== reqLyrId) return;
        ctx.state.lyricsData = { lines: [], source: '' };
      }
    }
    if (reqSeq !== immLyricsSeq || !ext.immersiveOpen || ctx.state.lyricsBrowseId !== reqLyrId) return;

    const lines = ctx.state.lyricsData?.lines || [];
    if (!lines.length) {
      immBodyEl.classList.add('no-lyrics');
      immLyricsBox.style.display = 'none';
      return;
    }

    immBodyEl.classList.remove('no-lyrics');
    immLyricsBox.style.display = 'block';
    const timed = !!ctx.state.lyricsData.timed;

    immLyricsBox.replaceChildren(
      ...lines.map((l, idx) => h('div', {
        class: 's-imm-line' + (timed ? ' clickable' : ' plain'),
        dataset: { idx: String(idx), startMs: String(l.startMs || 0) },
        onClick: timed ? () => window.__ytm?.seek((l.startMs || 0) / 1000) : null
      }, raw(l.text || '♪')))
    );
    syncImmersiveProgress();
  }

  function syncImmersiveProgress() {
    if (!ext.immersiveOpen || !immEl) return;
    const np = ctx.state.nowPlaying;
    if (np.artwork && immArtEl.src !== np.artwork) immArtEl.src = np.artwork;
    immTitleEl.textContent = np.title || 'Yoopla';
    immArtistEl.textContent = np.artist || '';
    immCurEl.textContent = ctx.fmtTime(np.position);
    immDurEl.textContent = ctx.fmtTime(np.duration);
    const frac = np.duration > 0 ? Math.min(1, np.position / np.duration) : 0;
    immFillEl.style.width = `${frac * 100}%`;
    const immIconName = np.playing ? 'pause' : 'play';
    if (lastImmPlayIcon !== immIconName) {
      lastImmPlayIcon = immIconName;
      immPlayBtn.replaceChildren(icon(immIconName, 22));
    }
    immLikeBtn.classList.toggle('on', np.liked);

    if (ctx.state.lyricsData?.timed && immLyricsBox.style.display !== 'none') {
      const ms = np.position * 1000;
      const els = immLyricsBox.querySelectorAll('.s-imm-line');
      let activeIdx = -1;
      els.forEach((el, idx) => {
        const start = Number(el.dataset.startMs || 0);
        const nextStart = idx + 1 < els.length ? Number(els[idx + 1].dataset.startMs || 1e12) : 1e12;
        const isNow = ms >= start && ms < nextStart;
        el.classList.toggle('now', isNow);
        if (isNow) activeIdx = idx;
      });
      if (activeIdx >= 0 && activeIdx !== lastAutoScrolledLine) {
        lastAutoScrolledLine = activeIdx;
        els[activeIdx]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }

  function toggleImmersive(force) {
    ensureImmersiveDOM();
    ext.immersiveOpen = typeof force === 'boolean' ? force : !ext.immersiveOpen;
    immEl.classList.toggle('open', ext.immersiveOpen);
    if (ext.immersiveOpen) {
      syncImmersiveProgress();
      renderImmersiveLyrics();
    }
  }

  // ---------- Dinleme İstatistikleri & Haftalık Özet ----------
  function persistStats(forceDisk = false) {
    try {
      const json = JSON.stringify(ext.stats);
      localStorage.setItem('ytm_listening_stats_v1', json);
      const now = Date.now();
      if (forceDisk || now - ext.lastStatsSaveAt > 15000) {
        ext.lastStatsSaveAt = now;
        window.__ytm?.postAction('saveStats', { payload: json });
      }
    } catch (e) {}
  }

  function hydrateStats(rawJson) {
    try {
      const parsed = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
      if (!parsed || typeof parsed !== 'object') return;
      if (parsed.days && Object.keys(parsed.days).length >= Object.keys(ext.stats.days || {}).length) {
        ext.stats.days = Object.assign({}, ext.stats.days, parsed.days);
        ext.stats.tracks = Object.assign({}, ext.stats.tracks, parsed.tracks);
        ext.stats.artists = Object.assign({}, ext.stats.artists, parsed.artists);
        if (Array.isArray(parsed.history) && parsed.history.length > (ext.stats.history?.length || 0)) {
          ext.stats.history = parsed.history;
        }
      }
    } catch (e) {}
  }

  function tickListeningStats() {
    observeTrackTransition();
    const np = ctx?.state?.nowPlaying;
    if (!np || !np.playing || !np.videoId || !np.title) return;

    if (ext.currentListen.videoId !== np.videoId) {
      ext.currentListen = { videoId: np.videoId, accSeconds: 0, loggedHistory: false, countedPlay: false };
    }
    ext.currentListen.accSeconds++;

    const dk = todayKey();
    if (!ext.stats.days[dk]) ext.stats.days[dk] = { seconds: 0, pomodoros: 0 };
    ext.stats.days[dk].seconds = (ext.stats.days[dk].seconds || 0) + 1;

    if (!ext.stats.tracks[np.videoId]) {
      ext.stats.tracks[np.videoId] = {
        videoId: np.videoId,
        title: np.title,
        artist: np.artist || 'Yoopla',
        artistBrowseId: np.artistBrowseId || '',
        thumb: np.artwork || '',
        seconds: 0,
        plays: 0,
        lastPlayed: Date.now()
      };
    }
    const tr = ext.stats.tracks[np.videoId];
    tr.seconds++;
    tr.lastPlayed = Date.now();
    if (ext.currentListen.accSeconds >= 3) {
      if (np.title) tr.title = np.title;
      if (np.artist) tr.artist = np.artist;
    }
    if (np.artwork) tr.thumb = np.artwork;
    if (np.artistBrowseId) tr.artistBrowseId = np.artistBrowseId;

    const artistKey = (np.artist || '').split(/[•,&]/)[0].trim() || 'Bilinmeyen Sanatçı';
    if (!ext.stats.artists[artistKey]) {
      ext.stats.artists[artistKey] = { name: artistKey, thumb: np.artwork || '', seconds: 0, plays: 0, browseId: np.artistBrowseId || '' };
    }
    const ar = ext.stats.artists[artistKey];
    ar.seconds++;
    if (np.artwork && !ar.thumb) ar.thumb = np.artwork;
    if (np.artistBrowseId) ar.browseId = np.artistBrowseId;

    // 3 saniye dinlendiği anda Geçmiş'e kaydet (kısa dinleyip geçilen parçalar da kaybolmasın)
    if (!ext.currentListen.loggedHistory && ext.currentListen.accSeconds >= 3) {
      ext.currentListen.loggedHistory = true;
      if (ext.stats.history[0]?.videoId === np.videoId) {
        ext.stats.history[0].ts = Date.now();
      } else {
        ext.stats.history.unshift({
          videoId: np.videoId,
          title: np.title,
          artist: np.artist || '',
          artistBrowseId: np.artistBrowseId || '',
          thumb: np.artwork || '',
          ts: Date.now()
        });
        if (ext.stats.history.length > 500) ext.stats.history.length = 500;
      }
      persistStats(true);
    }

    // En az 15 saniye dinlenince istatistiklerde "1 tam dinlenme" say
    if (!ext.currentListen.countedPlay && ext.currentListen.accSeconds >= 15) {
      ext.currentListen.countedPlay = true;
      tr.plays = (tr.plays || 0) + 1;
      ar.plays = (ar.plays || 0) + 1;
      persistStats(true);
    } else {
      persistStats(false);
    }
  }

  function renderStatsPage(mainScroll) {
    const last7 = [];
    let weekSec = 0;
    let weekPomos = 0;
    const dayLabels = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];

    for (let i = -6; i <= 0; i++) {
      const k = todayKey(i);
      const d = new Date();
      d.setDate(d.getDate() + i);
      const entry = ext.stats.days[k] || { seconds: 0, pomodoros: 0 };
      weekSec += entry.seconds || 0;
      weekPomos += entry.pomodoros || 0;
      last7.push({
        key: k,
        isToday: i === 0,
        label: i === 0 ? 'Bugün' : dayLabels[d.getDay()],
        minutes: Math.round((entry.seconds || 0) / 60)
      });
    }

    const maxMin = Math.max(10, ...last7.map((x) => x.minutes));
    const topTracks = Object.values(ext.stats.tracks || {})
      .sort((a, b) => (b.seconds || 0) - (a.seconds || 0))
      .slice(0, 8);
    const topArtists = Object.values(ext.stats.artists || {})
      .sort((a, b) => (b.seconds || 0) - (a.seconds || 0))
      .slice(0, 6);
    const totalTracksCount = Object.values(ext.stats.tracks || {}).filter((x) => (x.plays || 0) > 0).length;
    const totalArtistsCount = Object.values(ext.stats.artists || {}).filter((x) => (x.plays || 0) > 0).length;

    const kpis = h('div', { class: 's-kpi-grid' },
      h('div', { class: 's-kpi-card' },
        h('div', { class: 's-muted', style: { fontSize: '12px', fontWeight: 600 } }, 'Son 7 Gün Dinleme'),
        h('div', { class: 's-kpi-val', style: { color: 'var(--acc)' } }, fmtDurationHuman(weekSec))
      ),
      h('div', { class: 's-kpi-card' },
        h('div', { class: 's-muted', style: { fontSize: '12px', fontWeight: 600 } }, 'Dinlenen Parça'),
        h('div', { class: 's-kpi-val' }, String(totalTracksCount))
      ),
      h('div', { class: 's-kpi-card' },
        h('div', { class: 's-muted', style: { fontSize: '12px', fontWeight: 600 } }, 'Farklı Sanatçı'),
        h('div', { class: 's-kpi-val' }, String(totalArtistsCount))
      ),
      h('div', { class: 's-kpi-card' },
        h('div', { class: 's-muted', style: { fontSize: '12px', fontWeight: 600 } }, 'Odak (Pomodoro)'),
        h('div', { class: 's-kpi-val' }, `${weekPomos} seans`)
      )
    );

    const chart = h('div', { class: 's-chart-box' },
      h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } },
        h('div', { style: { fontSize: '15px', fontWeight: 700 } }, 'Haftalık Dinleme Dağılımı'),
        h('div', { class: 's-muted', style: { fontSize: '12px' } }, 'Dakika / Gün')
      ),
      h('div', { class: 's-bars' },
        ...last7.map((d) => h('div', { class: 's-bar-col', title: `${d.label}: ${d.minutes} dk` },
          h('div', { class: 's-muted', style: { fontSize: '11px', fontVariantNumeric: 'tabular-nums' } }, d.minutes > 0 ? `${d.minutes}dk` : ''),
          h('div', { class: 's-bar-pillar', style: { height: `${Math.max(4, Math.round((d.minutes / maxMin) * 86))}px` } }),
          h('div', { style: { fontSize: '11.5px', fontWeight: d.isToday ? 700 : 500, color: d.isToday ? 'var(--acc)' : 'var(--sk-muted, #9a9a9a)' } }, d.label)
        ))
      )
    );

    const topTracksSec = h('section', { class: 's-section' },
      h('div', { class: 's-sec-head' }, h('h2', { class: 's-sec-title' }, 'En Çok Dinlenen Şarkılar')),
      topTracks.length
        ? h('div', { class: 's-track-grid' },
            ...topTracks.map((t, idx) => {
              const playsCnt = t.plays || 1;
              const playsLbl = L(`${playsCnt} kez`, playsCnt === 1 ? '1 play' : `${playsCnt} plays`);
              return ctx.makeTrackRow({
                kind: 'track',
                videoId: t.videoId,
                title: t.title,
                subtitle: `${t.artist} • ${playsLbl} (${fmtDurationHuman(t.seconds)})`,
                thumb: t.thumb,
                play: { type: 'watch', videoId: t.videoId }
              }, idx);
            })
          )
        : h('div', { class: 's-muted', style: { fontSize: '13px' } }, 'Şarkı dinledikçe özetin burada oluşacak (yalnızca bu Mac\'te saklanır).')
    );

    const topArtistsSec = topArtists.length
      ? h('section', { class: 's-section' },
          h('div', { class: 's-sec-head' }, h('h2', { class: 's-sec-title' }, 'En Çok Dinlenen Sanatçılar')),
          h('div', { class: 's-card-grid' },
            ...topArtists.slice(0, 4).map((a) => ctx.makeCard({
              kind: 'card',
              isRound: true,
              title: a.name === 'Bilinmeyen Sanatçı' ? trText('Bilinmeyen Sanatçı') : a.name,
              subtitle: L(`${fmtDurationHuman(a.seconds)} dinlendi`, `${fmtDurationHuman(a.seconds)} listened`),
              thumb: a.thumb,
              onClickCustom: () => ctx.openArtist ? ctx.openArtist(a.name, a.browseId) : ctx.navigate({ view: 'search', query: a.name })
            }))
          )
        )
      : null;

    const historySec = (ext.stats.history || []).length
      ? h('section', { class: 's-section' },
          h('div', { class: 's-sec-head' },
            h('h2', { class: 's-sec-title' }, 'Son Dinlenenler Geçmişi'),
            h('button', {
              class: 's-sec-more',
              onClick: () => {
                ext.stats = { days: {}, tracks: {}, artists: {}, history: [] };
                persistStats(true);
                renderStatsPage(mainScroll);
                showToast('Dinleme geçmişi sıfırlandı');
              }
            }, 'Geçmişi Sıfırla')
          ),
          ...ext.stats.history.slice(0, 30).map((hItem) => ctx.makeTrackRow({
            kind: 'track',
            videoId: hItem.videoId,
            title: hItem.title,
            subtitle: hItem.artist,
            duration: relTime(hItem.ts),
            thumb: hItem.thumb,
            play: { type: 'watch', videoId: hItem.videoId }
          }, null))
        )
      : null;

    mainScroll.replaceChildren(
      ...[
        h('section', { class: 's-greet' },
          h('h1', null, 'İstatistikler & Geçmiş'),
          h('p', null, 'Kişisel haftalık dinleme özetin • Tüm veriler yalnızca bu Mac üzerinde saklanır')
        ),
        kpis,
        chart,
        topTracksSec,
        topArtistsSec,
        historySec
      ].filter(Boolean)
    );
  }

  function refreshLanguage() {
    closePopovers();
    closeContextMenu();
    closeModal();
    if (pomoBtnEl) pomoBtnEl.title = trText('Pomodoro Odak Sayacı (⇧⌘P)');
    if (sleepBtnEl) sleepBtnEl.title = trText('Uyku Zamanlayıcısı');
    updateTimerPills();
    if (immEl) {
      if (immArtistEl) immArtistEl.title = trText('Sanatçı sayfasına git');
      if (immLikeBtn) immLikeBtn.title = trText('Beğen');
      if (immTopTitleEl) immTopTitleEl.textContent = trText('Tam Ekran Şu An Çalıyor');
      if (immVideoBtnEl) {
        immVideoBtnEl.title = trText('Orijinal Video / YouTube Görünümü');
        immVideoBtnEl.textContent = trText('Video Modu');
      }
      if (immCloseLblEl) immCloseLblEl.textContent = trText('Kapat (Esc)');
      if (ext.immersiveOpen) syncImmersiveProgress();
    }
  }

  function preInit(helpers) {
    ctx = Object.assign(ctx || {}, helpers);
  }

  // ---------- Bağlama ve 1 saniyelik döngü ----------
  function attach(studioContext) {
    ctx = Object.assign(ctx || {}, studioContext);

    // Şarkı bittiğinde Tekrarla (ONE / ALL), Karışık Çalma ve Özel Sıra kurallarını uygula
    document.addEventListener('ended', (e) => {
      if (e.target?.tagName !== 'VIDEO') return;
      const ctrls = window.__ytmAPI?.getPlaybackControls?.() || {};
      const rep = String(ctrls.repeatMode || 'NONE').toUpperCase();
      if (rep === 'ONE') {
        e.stopImmediatePropagation();
        e.target.currentTime = 0;
        e.target.play?.().catch(() => {});
        return;
      }
      if (ext.priorityQueue.length > 0 || (ext.customQueue && ext.customQueue.length > 0) || ctrls.shuffleActive) {
        e.stopImmediatePropagation();
        playNextSmart();
        return;
      }
      if (rep === 'ALL') {
        const q = ctx?.state?.queue || [];
        const npVid = ctx?.state?.nowPlaying?.videoId || '';
        const idx = q.findIndex((x) => (npVid && x.videoId === npVid) || x.selected);
        if (q.length === 1) {
          e.stopImmediatePropagation();
          e.target.currentTime = 0;
          e.target.play?.().catch(() => {});
          return;
        }
        if (q.length > 1 && idx >= q.length - 1) {
          e.stopImmediatePropagation();
          playNextSmart();
          return;
        }
      }
    }, true);

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (activePopEl) { e.stopImmediatePropagation(); closePopovers(); return; }
        if (ctxMenuEl) { e.stopImmediatePropagation(); closeContextMenu(); return; }
        if (modalBgEl) { e.stopImmediatePropagation(); closeModal(); return; }
        if (ext.immersiveOpen) { e.stopImmediatePropagation(); toggleImmersive(false); return; }
      }
    });

    setInterval(() => {
      if (!ctx) return;
      tickTimers();
      tickListeningStats();
      if (ext.immersiveOpen) syncImmersiveProgress();
    }, 1000);

    if (!langListenerBound) {
      langListenerBound = true;
      window.__yooplaI18n?.onChange?.(refreshLanguage);
    }
  }

  window.__ytmExtras = {
    preInit,
    attach,
    refreshLanguage,
    ext,
    buildTopTools,
    showToast,
    setAutoModeEnabled(val) { ext.autoModeEnabled = !!val; },
    maybeApplyInitialAutoMood,
    activateMoodAndPlay,
    toggleStrictInstrumental,
    filterInstrumentalItems,
    checkAndSkipIfVocal,
    setSleepTimer,
    startPomodoro,
    stopPomodoro,
    togglePomodoro,
    openContextMenu,
    openCreatePlaylistModal,
    openEditPlaylistModal,
    openAutomationGuide,
    openAboutModal,
    renderDraggableQueue,
    playNextSmart,
    playPreviousSmart,
    onTrackChangedResetCustomIfContextChanged() {
      observeTrackTransition();
      // Kullanıcı manuel başka liste başlattığında özel sıra korunur; sadece çalan şarkıyı önden temizle
      const curVid = ctx?.state?.nowPlaying?.videoId;
      if (curVid && ext.customQueue?.length && ext.customQueue[0]?.videoId === curVid) {
        ext.customQueue.shift();
      }
      if (ext.immersiveOpen) renderImmersiveLyrics();
    },
    renderArtistPage,
    toggleImmersive,
    hydrateStats,
    renderStatsPage,
    openStats() {
      ctx?.navigate({ view: 'stats' });
    }
  };
})();
