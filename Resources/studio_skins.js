(function () {
  if (window.__ytmSkins) return;

  const PRESET_SKINS = [
    {
      id: 'studio-dark',
      name: 'Studio OLED',
      sub: 'Saf siyah yüzeyler + kapaktan dinamik ışıltı',
      badge: 'VARSAYILAN',
      bg: 'linear-gradient(135deg, #0e0e0e 0%, #2b1408 100%)',
      dot: '#e8590c',
      dynamicDefault: true
    },
    {
      id: 'liquid-glass',
      name: 'macOS Liquid Glass',
      sub: 'Masaüstünü arkadan bulanık geçiren gerçek Mac camı',
      badge: 'GERÇEK CAM',
      bg: 'linear-gradient(135deg, rgba(80,120,200,0.45), rgba(180,90,210,0.35))',
      dot: '#74c0fc',
      vibrancy: true,
      dynamicDefault: true
    },
    {
      id: 'retro-winamp',
      name: 'Retro Winamp 2.91',
      sub: '1999 çelik çerçeve, fosfor LED ve canlı spektrum',
      badge: '1999 LED',
      bg: 'linear-gradient(135deg, #232536 0%, #091c0e 100%)',
      dot: '#00ff41',
      fixedAccent: [0, 255, 65]
    },
    {
      id: 'ipod-classic',
      name: 'iPod Classic',
      sub: 'Fırçalanmış gümüş kasa, mavi bar ve canlı Click Wheel',
      badge: 'CLICK WHEEL',
      bg: 'linear-gradient(135deg, #e7ebf0 0%, #9ab8e8 100%)',
      dot: '#186ce6',
      fixedAccent: [24, 108, 230]
    },
    {
      id: 'sony-walkman',
      name: 'Sony Walkman TPS-L2',
      sub: '1979 metalik kobalt mavi & gümüş kasa, C-60 kaset ve HOTLINE tuşu',
      badge: '1979 WALKMAN',
      bg: 'linear-gradient(135deg, #dce2eb 0%, #1b3869 52%, #ff5a1f 100%)',
      dot: '#ff5a1f',
      fixedAccent: [255, 90, 31]
    },
    {
      id: 'analog-deck',
      name: 'Silver Hi-Fi VU Deck',
      sub: 'Fırçalanmış gümüş alüminyum Pioneer/Marantz amfi paneli ve çift analog VU',
      badge: 'SILVER VU',
      bg: 'linear-gradient(135deg, #dfe4ec 0%, #aeb6c2 48%, #f5b041 100%)',
      dot: '#d97706',
      fixedAccent: [230, 126, 34]
    },
    {
      id: 'vinyl-lounge',
      name: 'Vinyl Hi-Fi Lounge',
      sub: 'Sıcak ceviz dokusu, 33⅓ RPM dönen plak ve serif başlık',
      badge: '33⅓ PLAK',
      bg: 'linear-gradient(135deg, #211711 0%, #6b4c2b 100%)',
      dot: '#e0a458',
      fixedAccent: [224, 164, 88]
    },
    {
      id: 'spotify-classic',
      name: 'Spotify Midnight',
      sub: 'Yüzen koyu ada panelleri ve ikonik #1ED760 yeşil',
      badge: 'ADA DÜZENİ',
      bg: 'linear-gradient(135deg, #121212 0%, #0d3d20 100%)',
      dot: '#1ed760',
      fixedAccent: [30, 215, 96]
    },
    {
      id: 'cyber-neon',
      name: 'Cyber Synthwave',
      sub: 'Derin gece moru, neon camgöbeği ve pembe lazer bar',
      badge: 'NEON',
      bg: 'linear-gradient(135deg, #0d0824 0%, #3a0b36 100%)',
      dot: '#00f0ff',
      fixedAccent: [0, 240, 255]
    },
    {
      id: 'warm-daylight',
      name: 'Warm Daylight',
      sub: 'Gündüz çalışırken göz yormayan sıcak kağıt görünümü',
      badge: 'AÇIK TEMA',
      bg: 'linear-gradient(135deg, #f5f2eb 0%, #dcd4c4 100%)',
      dot: '#d9480f',
      dynamicDefault: true
    }
  ];

  let ctx = null;
  let activeSkin = localStorage.getItem('ytm_active_skin') || 'studio-dark';
  let forceDynamicAccent = localStorage.getItem('ytm_skin_force_dyn') === '1';
  let lastAlbumRGB = [232, 89, 12];
  let customSkins = []; // [{ id, name, css }]
  let customStyleEl = null;

  // Donanım widget referansları ve animasyon durumu
  let deckHostEl = null;
  let rafId = 0;
  let deckSleepTimer = 0;
  let skSwitchingTimer = 0;
  let keydownBound = false;
  let lastWheelToastAt = 0;
  let winampMode = 'bars'; // 'bars' | 'wave'
  const waPeaks = new Array(18).fill(0);
  const waPeakHold = new Array(18).fill(0);
  const waPeakVel = new Array(18).fill(0);
  const waLevels = new Array(18).fill(0);
  let waCanvas = null;
  let waClockEl = null;
  let waTickerEl = null;
  let waKhzEl = null;
  let deckCasTitleEl = null;
  let deckCounterEl = null;
  let vuLeftNeedle = null;
  let vuRightNeedle = null;
  let vuLeftPeakEl = null;
  let vuRightPeakEl = null;
  let vuAngleL = -51;
  let vuAngleR = -51;
  let deckKnobDialEl = null;
  let deckKnobRingEl = null;
  let deckMuteBtnEl = null;
  let deckShufSwEl = null;
  let deckRepSwEl = null;
  let deckStrictSwEl = null;
  let deckStrictLblEl = null;
  let deckKnobDragging = false;
  let deckPreMuteVol = 75;
  let deckSyncTick = 0;
  let ipodIndexEl = null;
  let ipodWheelEl = null;
  let ipodBtnRefs = null;
  let wmTitleEl = null;
  let wmCounterEl = null;
  let wmStampImg = null;
  let hotlineSavedVol = null;
  let miniAudioTimer = 0;

  const h = (...args) => ctx.h(...args);
  const icon = (n, s) => ctx.icon(n, s);
  const trText = (s) => (window.__yooplaI18n ? window.__yooplaI18n.t(s) : (s && s.__yooplaRaw ? s.text : s));
  const L = (tr, en) => (window.__yooplaI18n ? window.__yooplaI18n.L(tr, en) : tr);
  const raw = (s) => (window.__yooplaI18n ? window.__yooplaI18n.raw(s) : s);
  let skinBtnEl = null;
  let skinBtnLblEl = null;
  let langListenerBound = false;

  function getPreset(id) {
    return PRESET_SKINS.find((s) => s.id === id) || null;
  }

  function applyEffectiveAccent() {
    const root = document.documentElement;
    const preset = getPreset(activeSkin);
    const rgb = (!forceDynamicAccent && preset?.fixedAccent) ? preset.fixedAccent : lastAlbumRGB;
    root.style.setProperty('--acc', `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`);
    root.style.setProperty('--acc-rgb', `${rgb[0]}, ${rgb[1]}, ${rgb[2]}`);
  }

  function ensureCustomStyleTag() {
    if (!customStyleEl) {
      customStyleEl = document.createElement('style');
      customStyleEl.id = 'ytm-custom-user-skin';
      (document.head || document.documentElement).appendChild(customStyleEl);
    }
    return customStyleEl;
  }

  function applySkin(skinId, silent = false) {
    activeSkin = skinId || 'studio-dark';
    localStorage.setItem('ytm_active_skin', activeSkin);

    const shell = document.getElementById('ytm-studio');
    if (shell) {
      shell.classList.add('sk-switching');
      shell.setAttribute('data-skin', activeSkin);
    }

    // Özel kullanıcı .css skin kontrolü
    const custom = customSkins.find((c) => c.id === activeSkin);
    const styleTag = ensureCustomStyleTag();
    styleTag.textContent = custom ? custom.css : '';

    // Liquid Glass gerçek macOS pencere arkası bulanıklığı
    const preset = getPreset(activeSkin);
    const wantVibrancy = !!(preset && preset.vibrancy);
    document.documentElement.classList.toggle('ytm-skin-glass', wantVibrancy);
    window.__ytm?.postAction('setWindowVibrancy', { enabled: wantVibrancy });

    // Donanım deck'i olan bir skin seçildiğinde sağ deck paneli kapalıysa otomatik aç
    if (!silent && ['retro-winamp', 'analog-deck', 'sony-walkman', 'ipod-classic'].includes(activeSkin)) {
      if (ctx && ctx.state && !ctx.state.npOpen && typeof ctx.setNpOpen === 'function') {
        ctx.setNpOpen(true);
      }
    }

    applyEffectiveAccent();
    mountHardwareDeckForSkin();
    ctx?.syncTransportSkin?.();
    window.__ytm?.postAction('setSkin', { skin: activeSkin });

    if (shell) {
      void shell.offsetHeight;
      if (skSwitchingTimer) clearTimeout(skSwitchingTimer);
      skSwitchingTimer = setTimeout(() => {
        skSwitchingTimer = 0;
        shell.classList.remove('sk-switching');
      }, 32);
    }

    if (!silent) {
      const title = preset?.name || custom?.name || activeSkin;
      window.__ytmExtras?.showToast?.(`Skin: ${title}`);
    }
  }

  // ---------- Canlı Donanım Deck Bileşenleri (Winamp / iPod / Tape Deck) ----------
  function stopDeckLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (deckSleepTimer) {
      clearTimeout(deckSleepTimer);
      deckSleepTimer = 0;
    }
  }

  function isDeckIdle() {
    if (document.hidden) return true;
    const np = document.querySelector('#ytm-studio .s-np');
    return !!(np && np.classList.contains('closed'));
  }

  function scheduleNextDeckFrame(fn) {
    if (isDeckIdle()) {
      deckSleepTimer = setTimeout(() => {
        deckSleepTimer = 0;
        rafId = requestAnimationFrame(fn);
      }, 250);
    } else {
      rafId = requestAnimationFrame(fn);
    }
  }

  function removeHardwareDeck(preserveHotline = false) {
    stopDeckLoop();
    if (deckHostEl) {
      deckHostEl.remove();
      deckHostEl = null;
    }
    waCanvas = null;
    waClockEl = null;
    waTickerEl = null;
    waKhzEl = null;
    waVolInputEl = null;
    deckCasTitleEl = null;
    deckCounterEl = null;
    vuLeftNeedle = null;
    vuRightNeedle = null;
    vuLeftPeakEl = null;
    vuRightPeakEl = null;
    deckKnobDialEl = null;
    deckKnobRingEl = null;
    deckMuteBtnEl = null;
    deckShufSwEl = null;
    deckRepSwEl = null;
    deckStrictSwEl = null;
    deckStrictLblEl = null;
    deckKnobDragging = false;
    ipodIndexEl = null;
    ipodWheelEl = null;
    ipodBtnRefs = null;
    wmTitleEl = null;
    wmCounterEl = null;
    wmStampImg = null;
    vinylLabelImg = null;
    hotlineBtnEl = null;
    if (wheelCleanupFn) {
      wheelCleanupFn();
      wheelCleanupFn = null;
    }
    if (!preserveHotline && hotlineSavedVol != null) {
      window.__ytmAPI?.setVolume(hotlineSavedVol);
      hotlineSavedVol = null;
      window.__ytm?.postAction('hotlineState', { active: false });
    }
  }

  let hotlineBtnEl = null;
  let wheelCleanupFn = null;
  let vinylLabelImg = null;
  let waVolInputEl = null;

  function toggleHotline(forceOff = false) {
    if (forceOff) {
      if (hotlineSavedVol != null) {
        window.__ytmAPI?.setVolume(hotlineSavedVol);
        hotlineSavedVol = null;
      }
      hotlineBtnEl?.classList.remove('active');
      window.__ytm?.postAction('hotlineState', { active: false });
      return false;
    }
    if (hotlineSavedVol == null) {
      hotlineSavedVol = window.__ytmAPI?.getPlaybackControls()?.volume ?? 75;
      window.__ytmAPI?.setVolume(Math.min(hotlineSavedVol, 15));
      hotlineBtnEl?.classList.add('active');
      window.__ytm?.postAction('hotlineState', { active: true });
      window.__ytmExtras?.showToast?.('HOTLINE aktif • Konuşma modu (%15 ses)');
      return true;
    } else {
      window.__ytmAPI?.setVolume(hotlineSavedVol);
      hotlineSavedVol = null;
      hotlineBtnEl?.classList.remove('active');
      window.__ytm?.postAction('hotlineState', { active: false });
      window.__ytmExtras?.showToast?.('HOTLINE kapatıldı • Önceki sese dönüldü');
      return false;
    }
  }

  function mountHardwareDeckForSkin(preserveHotline = false) {
    removeHardwareDeck(preserveHotline);
    const shell = document.getElementById('ytm-studio');
    if (!shell || !ctx) return;

    const artSection = shell.querySelector('.s-np-art-section');
    const npPanel = shell.querySelector('.s-np');
    if (!artSection || !npPanel) return;

    if (activeSkin === 'retro-winamp') {
      waClockEl = h('div', { class: 'sk-wa-clock' }, '00:00');
      waTickerEl = h('div', { class: 'sk-wa-ticker' }, '*** WINAMP 2.91 READY ***');
      waKhzEl = h('span', { class: 'sk-wa-badge' }, '48');
      waCanvas = h('canvas', {
        class: 'sk-wa-canvas',
        width: 152,
        height: 36,
        title: 'Görselleştiriciyi değiştirmek için tıkla (18-Bant Gerçek FFT Spektrum / Canlı Osiloskop)',
        onClick: () => {
          winampMode = winampMode === 'bars' ? 'wave' : 'bars';
        }
      });

      const curVolInit = window.__ytmAPI?.getPlaybackControls?.()?.volume ?? 70;
      waVolInputEl = h('input', {
        type: 'range',
        min: '0',
        max: '100',
        value: String(curVolInit),
        class: 'sk-wa-vol-range',
        title: L('Ses', 'Volume'),
        onInput: (e) => {
          const v = Number(e.target.value);
          window.__ytmAPI?.setVolume?.(v);
        }
      });

      const plMiniBtn = h('button', {
        type: 'button',
        class: 'sk-wa-mini-btn on',
        title: L('Sıradaki / Playlist sekmesi', 'Up Next / Playlist tab'),
        onClick: () => {
          shell.querySelector('.s-tab[data-tab="queue"]')?.click();
        }
      }, 'PL');

      deckHostEl = h('div', { class: 'sk-winamp-rack', id: 'sk-hardware-deck' },
        h('div', { class: 'sk-wa-win' },
          h('div', { class: 'sk-wa-titlebar' },
            h('span', { class: 'sk-wa-pinstripe' }),
            h('span', { class: 'sk-wa-title' }, 'WINAMP'),
            h('span', { class: 'sk-wa-pinstripe' })
          ),
          h('div', { class: 'sk-wa-main-body' },
            h('div', { class: 'sk-wa-left-lcd' },
              h('div', { class: 'sk-wa-clock-row' },
                h('span', { class: 'sk-wa-play-ind' }, '▶'),
                waClockEl
              ),
              waCanvas
            ),
            h('div', { class: 'sk-wa-right-lcd' },
              waTickerEl,
              h('div', { class: 'sk-wa-meta-row' },
                h('span', { class: 'sk-wa-kv' }, h('b', null, '128'), h('i', null, 'kbps')),
                h('span', { class: 'sk-wa-kv' }, h('b', null, waKhzEl), h('i', null, 'kHz')),
                h('span', { class: 'sk-wa-ms' },
                  h('span', { class: 'dim' }, 'MONO'),
                  h('span', { class: 'on' }, 'STEREO')
                )
              ),
              h('div', { class: 'sk-wa-sliders-row' },
                waVolInputEl,
                h('div', { class: 'sk-wa-eqpl' }, plMiniBtn)
              )
            )
          )
        )
      );
      artSection.parentElement.insertBefore(deckHostEl, artSection);
      startWinampLoop();
    } else if (activeSkin === 'analog-deck') {
      deckCasTitleEl = h('div', { class: 'sk-amp-trim s-trunc' }, 'SOURCE: DIRECT PCM • 48kHz STEREO');
      deckCounterEl = h('span', { class: 'sk-tape-counter' }, '00:00');
      vuLeftNeedle = h('div', { class: 'sk-vu-needle' });
      vuRightNeedle = h('div', { class: 'sk-vu-needle' });
      vuLeftPeakEl = h('span', { class: 'sk-vu-peak', title: 'Peak (+0 VU üzeri)' });
      vuRightPeakEl = h('span', { class: 'sk-vu-peak', title: 'Peak (+0 VU üzeri)' });
      vuAngleL = -51;
      vuAngleR = -51;

      const svgEl = (tag, attrs = {}, text = null) => {
        const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
        for (const [k, v] of Object.entries(attrs)) {
          if (v != null) el.setAttribute(k, String(v));
        }
        if (text != null) el.textContent = text;
        return el;
      };

      const mkCurvedVuSvg = () => {
        const svg = svgEl('svg', {
          viewBox: '0 0 140 82',
          class: 'sk-vu-svg',
          'aria-hidden': 'true'
        });
        const cx = 70;
        const cy = 93.2;
        const rArc = 65.6;
        const pt = (deg, r) => {
          const rad = (deg * Math.PI) / 180;
          return [
            (cx + r * Math.sin(rad)).toFixed(1),
            (cy - r * Math.cos(rad)).toFixed(1)
          ];
        };

        svg.appendChild(svgEl('path', {
          d: 'M 16 56 A 66 66 0 0 1 102 36',
          fill: 'none',
          stroke: '#261707',
          'stroke-width': '1.8'
        }));
        svg.appendChild(svgEl('path', {
          d: 'M 102 36 A 66 66 0 0 1 124 56',
          fill: 'none',
          stroke: '#c91818',
          'stroke-width': '3.2'
        }));

        const minorAngles = [-52, -42, -37, -31, -20, -13, 2, 16, 23, 36, 43, 54];
        for (const deg of minorAngles) {
          const [x1, y1] = pt(deg, rArc);
          const [x2, y2] = pt(deg, rArc + 3.6);
          svg.appendChild(svgEl('line', {
            x1, y1, x2, y2,
            stroke: deg > 29.2 ? '#c91818' : '#3a240c',
            'stroke-width': '1'
          }));
        }

        const majorMarks = [
          { deg: -48, lbl: '-20', red: false },
          { deg: -26, lbl: '-10', red: false },
          { deg: -6, lbl: '-5', red: false },
          { deg: 10, lbl: '-3', red: false },
          { deg: 29.2, lbl: '0', red: false },
          { deg: 49, lbl: '+3', red: true }
        ];
        for (const m of majorMarks) {
          const [x1, y1] = pt(m.deg, rArc - 0.8);
          const [x2, y2] = pt(m.deg, rArc + 6.2);
          svg.appendChild(svgEl('line', {
            x1, y1, x2, y2,
            stroke: m.red ? '#c91818' : '#231405',
            'stroke-width': '1.6'
          }));
          const [tx, ty] = pt(m.deg, rArc + 12.5);
          svg.appendChild(svgEl('text', {
            x: tx,
            y: ty,
            'text-anchor': 'middle',
            'dominant-baseline': 'middle',
            fill: m.red ? '#c91818' : '#241405',
            'font-size': '7.6',
            'font-weight': '800',
            'font-family': '"SF Mono", "Menlo", ui-monospace, monospace'
          }, m.lbl));
        }

        svg.appendChild(svgEl('text', {
          x: '70',
          y: '53',
          'text-anchor': 'middle',
          fill: 'rgba(38, 22, 6, 0.78)',
          'font-size': '10',
          'font-weight': '900',
          'letter-spacing': '1.6',
          'font-family': '"Helvetica Neue", -apple-system, sans-serif'
        }, 'VU'));

        return svg;
      };

      deckHostEl = h('div', { class: 'sk-deck-unit', id: 'sk-hardware-deck' },
        h('i', { class: 'sk-screw tl' }),
        h('i', { class: 'sk-screw tr' }),
        h('i', { class: 'sk-screw bl' }),
        h('i', { class: 'sk-screw br' }),
        h('div', { class: 'sk-amp-header' },
          h('div', { class: 'sk-amp-brand' },
            h('span', { class: 'sk-amp-maker' }, 'STEREO VU AMPLIFIER'),
            h('span', { class: 'sk-amp-sub' }, 'SOLID STATE • DIRECT COUPLED')
          ),
          h('div', { class: 'sk-amp-right' },
            deckCounterEl,
            h('span', { class: 'sk-amp-pwr' }, 'POWER', h('i', { class: 'sk-amp-led' }))
          )
        ),
        h('div', { class: 'sk-vu-row' },
          h('div', { class: 'sk-vu-meter' },
            mkCurvedVuSvg(),
            h('span', { class: 'sk-vu-peak-wrap' }, h('span', { class: 'sk-vu-peak-lbl' }, 'PEAK'), vuLeftPeakEl),
            vuLeftNeedle,
            h('div', { class: 'sk-vu-cap' }),
            h('div', { class: 'sk-vu-glass' }),
            h('div', { class: 'sk-vu-ch' }, 'LEFT CH')
          ),
          h('div', { class: 'sk-vu-meter' },
            mkCurvedVuSvg(),
            h('span', { class: 'sk-vu-peak-wrap' }, h('span', { class: 'sk-vu-peak-lbl' }, 'PEAK'), vuRightPeakEl),
            vuRightNeedle,
            h('div', { class: 'sk-vu-cap' }),
            h('div', { class: 'sk-vu-glass' }),
            h('div', { class: 'sk-vu-ch' }, 'RIGHT CH')
          )
        ),
        deckCasTitleEl,
        (() => {
          const mkScaleSvg = () => {
            const scaleSvgNS = 'http://www.w3.org/2000/svg';
            const svg = document.createElementNS(scaleSvgNS, 'svg');
            svg.setAttribute('viewBox', '0 0 64 64');
            svg.setAttribute('class', 'sk-knob-scale');
            svg.setAttribute('aria-hidden', 'true');
            const mk = (tag, attrs, txt) => {
              const el = document.createElementNS(scaleSvgNS, tag);
              for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
              if (txt != null) el.textContent = txt;
              return el;
            };
            const cx = 32, cy = 32, rIn = 23.5, rOut = 27.5;
            for (let i = 0; i <= 10; i++) {
              const deg = -135 + i * 27;
              const rad = ((deg - 90) * Math.PI) / 180;
              const major = (i % 2 === 0);
              const r2 = major ? rOut + 1.2 : rOut - 0.5;
              svg.appendChild(mk('line', {
                x1: (cx + Math.cos(rad) * rIn).toFixed(1),
                y1: (cy + Math.sin(rad) * rIn).toFixed(1),
                x2: (cx + Math.cos(rad) * r2).toFixed(1),
                y2: (cy + Math.sin(rad) * r2).toFixed(1),
                stroke: i >= 8 ? '#a8341c' : '#353128',
                'stroke-width': major ? '1.3' : '0.85',
                'stroke-linecap': 'round'
              }));
            }
            return svg;
          };

          const setDeckVol = (nextPct) => {
            const clamped = Math.max(0, Math.min(100, Math.round(nextPct)));
            const v = document.querySelector('video');
            const mp = document.getElementById('movie_player');
            if (clamped > 0) {
              if (v) v.muted = false;
              try { mp?.unMute?.(); } catch (e) {}
            }
            window.__ytmAPI?.setVolume?.(clamped);
            const slider = document.querySelector('#ytm-studio .s-vol');
            if (slider) slider.value = String(clamped);
            if (deckKnobDialEl) {
              const deg = -135 + (clamped / 100) * 270;
              deckKnobDialEl.style.transform = `rotate(${deg.toFixed(1)}deg)`;
              deckKnobDialEl.parentElement.title = trText(`OUTPUT LEVEL • %${clamped} (Sürükle veya kaydır)`);
            }
          };

          const knobDial = h('div', { class: 'sk-knob-dial' },
            h('span', { class: 'sk-knob-notch' })
          );
          deckKnobDialEl = knobDial;

          const knobRing = h('div', {
            class: 'sk-knob-ring',
            title: 'OUTPUT LEVEL (Yukarı/aşağı sürükle veya tekerlekle çevir)',
            onMousedown: (e) => {
              e.preventDefault();
              e.stopPropagation();
              deckKnobDragging = true;
              const startY = e.clientY;
              const startVol = window.__ytmAPI?.getPlaybackControls?.()?.volume ?? 75;
              const onMove = (ev) => {
                const dy = startY - ev.clientY;
                setDeckVol(startVol + dy * 0.85);
              };
              const onUp = () => {
                deckKnobDragging = false;
                window.removeEventListener('mousemove', onMove);
                window.removeEventListener('mouseup', onUp);
              };
              window.addEventListener('mousemove', onMove);
              window.addEventListener('mouseup', onUp);
            },
            onWheel: (e) => {
              e.preventDefault();
              e.stopPropagation();
              const cur = window.__ytmAPI?.getPlaybackControls?.()?.volume ?? 75;
              setDeckVol(cur + (e.deltaY < 0 ? 5 : -5));
              window.__ytm?.postAction('hapticTap');
            }
          }, mkScaleSvg(), knobDial);
          deckKnobRingEl = knobRing;

          const muteBtn = h('button', {
            class: 'sk-amp-round-btn',
            type: 'button',
            title: 'Sesi Kapat / Aç (MUTE)',
            onClick: (e) => {
              e.stopPropagation();
              window.__ytm?.postAction('hapticTap');
              const v = document.querySelector('video');
              const mp = document.getElementById('movie_player');
              const cur = window.__ytmAPI?.getPlaybackControls?.()?.volume ?? 75;
              const isMuted = Boolean((v && v.muted) || mp?.isMuted?.() || cur === 0);
              if (!isMuted) {
                if (cur > 0) deckPreMuteVol = cur;
                if (v) v.muted = true;
                try { mp?.mute?.(); } catch (err) {}
                setDeckVol(0);
              } else {
                setDeckVol(deckPreMuteVol > 0 ? deckPreMuteVol : 75);
              }
            }
          }, h('i', { class: 'sk-amp-round-cap' }));
          deckMuteBtnEl = muteBtn;

          const mkToggle = (label, marks, title, onTap) => {
            const btn = h('button', {
              class: 'sk-tog-btn',
              type: 'button',
              dataset: { pos: 'down' },
              title,
              onClick: (e) => {
                e.stopPropagation();
                window.__ytm?.postAction('hapticTap');
                onTap();
              }
            },
              h('span', { class: 'sk-tog-slot' },
                h('i', { class: 'sk-tog-bat' })
              )
            );
            const lblEl = h('span', { class: 'sk-tog-lbl' }, label);
            const wrap = h('div', { class: 'sk-tog-unit' },
              lblEl,
              h('div', { class: 'sk-tog-body' },
                h('div', { class: 'sk-tog-marks' }, ...marks.map((m) => h('span', null, m))),
                btn
              )
            );
            return { wrap, btn, lblEl };
          };

          const shufTog = mkToggle('SHUFFLE', ['ON', 'OFF'], 'Karışık Çalma (ON / OFF)', () => {
            const s = !!window.__ytmAPI?.toggleShuffle?.();
            window.__ytmExtras?.showToast?.(s ? 'Karışık Çalma: Açık' : 'Karışık Çalma: Kapalı');
            shufTog.btn.dataset.pos = s ? 'up' : 'down';
          });
          deckShufSwEl = shufTog.btn;

          const repTog = mkToggle('REPEAT', ['1', 'ALL', 'OFF'], 'Tekrarlama (OFF / ALL / 1)', () => {
            const mode = String(window.__ytmAPI?.toggleRepeat?.() || 'NONE').toUpperCase();
            window.__ytmExtras?.showToast?.(
              mode === 'ONE' ? 'Tekrarla: Tek Şarkı (1)' : (mode === 'ALL' ? 'Tekrarla: Tüm Liste' : 'Tekrarla: Kapalı')
            );
            repTog.btn.dataset.pos = mode === 'ONE' ? 'up' : (mode === 'ALL' ? 'mid' : 'down');
          });
          deckRepSwEl = repTog.btn;

          const strictTog = mkToggle(L('SÖZSÜZ', 'INSTR'), ['ON', 'OFF'], 'Sadece Sözsüz Filtresi (Dolby NR tarzı)', () => {
            window.__ytmExtras?.toggleStrictInstrumental?.();
            const on = !!window.__ytmExtras?.ext?.strictInstrumental;
            strictTog.btn.dataset.pos = on ? 'up' : 'down';
          });
          deckStrictSwEl = strictTog.btn;
          deckStrictLblEl = strictTog.lblEl;

          return h('div', { class: 'sk-amp-panel' },
            h('div', { class: 'sk-amp-pwr-col' },
              h('span', { class: 'sk-tog-lbl' }, 'MUTE'),
              muteBtn
            ),
            h('div', { class: 'sk-amp-toggles' },
              shufTog.wrap,
              repTog.wrap,
              strictTog.wrap
            ),
            h('div', { class: 'sk-amp-knob-col' },
              h('span', { class: 'sk-tog-lbl' }, 'OUTPUT'),
              knobRing
            )
          );
        })()
      );
      artSection.parentElement.insertBefore(deckHostEl, artSection);
      startAnalogVuLoop();
    } else if (activeSkin === 'sony-walkman') {
      wmTitleEl = h('span', { class: 's-trunc', style: { flex: 1 } }, 'SONY CHF C-60');
      wmCounterEl = h('span', { class: 'sk-wm-counter' }, '000');
      wmStampImg = h('img', {
        class: 'sk-wm-art-stamp',
        alt: '',
        style: { display: 'none' },
        onError: () => {
          if (wmStampImg) {
            wmStampImg.removeAttribute('src');
            wmStampImg.style.display = 'none';
          }
        }
      });

      const hotlineBtn = h('button', {
        class: 'sk-hotline-btn' + (hotlineSavedVol != null ? ' active' : ''),
        title: 'TPS-L2 HOTLINE: Basınca konuşmaları duymak için müziği %15\'e kısar, tekrar basınca eski sese döner',
        onClick: () => toggleHotline(false)
      }, '● HOTLINE');
      hotlineBtnEl = hotlineBtn;

      deckHostEl = h('div', { class: 'sk-walkman-door', id: 'sk-hardware-deck' },
        h('div', { class: 'sk-wm-plate' },
          h('span', { class: 'sk-wm-brand' }, 'WALKMAN • STEREO'),
          h('span', { class: 'sk-wm-batt' }, 'BATT', h('i', { class: 'sk-wm-led' }))
        ),
        h('div', { class: 'sk-wm-body' },
          h('div', { class: 'sk-wm-window' },
            h('div', { class: 'sk-wm-tape' },
              h('div', { class: 'sk-wm-stripe' },
                wmTitleEl,
                h('span', { style: { flexShrink: 0 } }, 'C-60')
              ),
              h('div', { class: 'sk-wm-spools' },
                h('div', { class: 'sk-wm-hub' }),
                wmStampImg,
                h('div', { class: 'sk-wm-hub' })
              )
            )
          ),
          h('div', { class: 'sk-wm-footer' },
            h('span', { class: 'sk-wm-model' }, 'TPS-L2 ◄◄'),
            wmCounterEl,
            hotlineBtn
          )
        )
      );
      artSection.parentElement.insertBefore(deckHostEl, artSection);
      startWalkmanLoop();
    } else if (activeSkin === 'ipod-classic') {
      ipodIndexEl = h('span', null, L('Şu An Çalıyor', 'Now Playing'));

      const menuBtn = h('button', {
        class: 'sk-cw-btn top',
        title: 'Geri / Menü',
        onClick: (e) => {
          e.stopPropagation();
          if (ctx.state.layoutStage === 'deck') {
            window.__ytmStudio?.setLayoutStage?.('full');
            return;
          }
          const cur = window.__ytmStudio?.getState?.()?.route;
          if (cur && cur.view !== 'home') {
            window.__ytmStudio?.goBack?.();
          } else if (ctx.state.activeMood) {
            window.__ytmStudio?.goHome?.();
          } else {
            const order = ['queue', 'lyrics', 'artist'];
            const prevTab = order[(order.indexOf(ctx.state.npTab) + order.length - 1) % order.length];
            shell.querySelector(`.s-tab[data-tab="${prevTab}"]`)?.click();
          }
        }
      }, 'MENU');
      const prevBtn = h('button', {
        class: 'sk-cw-btn left',
        title: 'Önceki Şarkı',
        onClick: (e) => {
          e.stopPropagation();
          window.__ytmExtras ? window.__ytmExtras.playPreviousSmart() : window.__ytm?.previous();
        }
      }, icon('prev', 15));
      const nextBtn = h('button', {
        class: 'sk-cw-btn right',
        title: 'Sonraki Şarkı',
        onClick: (e) => { e.stopPropagation(); window.__ytmExtras ? window.__ytmExtras.playNextSmart() : window.__ytm?.next(); }
      }, icon('next', 15));
      const ppBtn = h('button', {
        class: 'sk-cw-btn bottom',
        title: 'Oynat / Duraklat',
        onClick: (e) => { e.stopPropagation(); window.__ytm?.playPause(); }
      }, h('span', { class: 'sk-cw-playpause' }, icon('play', 11), icon('pause', 11)));
      const centerBtn = h('button', {
        class: 'sk-cw-center',
        title: 'Sekme Değiştir (Sıradaki / Sözler / Sanatçı)',
        onClick: (e) => {
          e.stopPropagation();
          const order = ['queue', 'lyrics', 'artist'];
          const nextTab = order[(order.indexOf(ctx.state.npTab) + 1) % order.length];
          const tabBtn = shell.querySelector(`.s-tab[data-tab="${nextTab}"]`);
          tabBtn?.click();
        }
      });

      const wheel = h('div', { class: 'sk-click-wheel', title: 'Halkada sürükleyerek sesi aç/kıs' },
        menuBtn,
        prevBtn,
        nextBtn,
        ppBtn,
        centerBtn
      );
      ipodWheelEl = wheel;
      ipodBtnRefs = { menuBtn, prevBtn, nextBtn, ppBtn, centerBtn };

      // Click Wheel dairesel kaydırma ile ses kontrolü!
      bindCircularWheelVolume(wheel);

      deckHostEl = h('div', { class: 'sk-ipod-wrap', id: 'sk-hardware-deck' },
        h('div', { class: 'sk-ipod-lcd-bar' },
          h('span', null, 'iPod'),
          ipodIndexEl,
          h('span', { class: 'sk-ipod-battery' })
        ),
        wheel
      );
      artSection.appendChild(deckHostEl);
    } else if (activeSkin === 'vinyl-lounge') {
      vinylLabelImg = h('img', {
        class: 'sk-tt-label-img',
        alt: '',
        style: { display: 'none' },
        onError: () => {
          if (vinylLabelImg) {
            vinylLabelImg.removeAttribute('src');
            vinylLabelImg.style.display = 'none';
          }
        }
      });
      const svgNS = 'http://www.w3.org/2000/svg';
      const armSvg = document.createElementNS(svgNS, 'svg');
      armSvg.setAttribute('viewBox', '0 0 84 196');
      armSvg.setAttribute('class', 'sk-tt-arm-svg');
      armSvg.setAttribute('aria-hidden', 'true');
      const addSvg = (tag, attrs) => {
        const el = document.createElementNS(svgNS, tag);
        for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
        armSvg.appendChild(el);
      };
      // Karşı ağırlık (Counterweight) + Pirinç Gimbal Pivot + Anti-Skate + S-tipi krom ton kolu + Headshell
      addSvg('rect', { x: '44', y: '6', width: '14', height: '16', rx: '2.5', fill: '#2c221a', stroke: '#c9a063', 'stroke-width': '1.3' });
      addSvg('line', { x1: '45', y1: '11', x2: '57', y2: '11', stroke: '#d8b475', 'stroke-width': '0.9' });
      addSvg('line', { x1: '45', y1: '16', x2: '57', y2: '16', stroke: '#8c6b3b', 'stroke-width': '0.8' });
      addSvg('circle', { cx: '51', cy: '38', r: '16', fill: '#1c140e', stroke: '#9e7539', 'stroke-width': '1.8' });
      addSvg('circle', { cx: '51', cy: '38', r: '12', fill: '#2b2017', stroke: '#dfba79', 'stroke-width': '1.6' });
      addSvg('circle', { cx: '51', cy: '38', r: '5.5', fill: '#e0b774', stroke: '#5c411c', 'stroke-width': '1' });
      addSvg('circle', { cx: '69', cy: '48', r: '4.5', fill: '#2b2017', stroke: '#c9a063', 'stroke-width': '1.1' });
      addSvg('path', {
        d: 'M 51 38 L 51 116 C 51 141 38 154 24 166',
        fill: 'none',
        stroke: '#ece4d7',
        'stroke-width': '4.0',
        'stroke-linecap': 'round'
      });
      addSvg('path', {
        d: 'M 51 38 L 51 116 C 51 141 38 154 24 166',
        fill: 'none',
        stroke: '#7e7365',
        'stroke-width': '1.2',
        'stroke-linecap': 'round'
      });
      // Headshell kartuş, vidalar & tutamak
      addSvg('rect', { x: '10', y: '159', width: '17', height: '25', rx: '2', transform: 'rotate(36 19 172)', fill: '#18120e', stroke: '#dfba79', 'stroke-width': '1.4' });
      addSvg('circle', { cx: '17', cy: '168', r: '1.3', fill: '#e5c284' });
      addSvg('circle', { cx: '21', cy: '172', r: '1.3', fill: '#e5c284' });
      addSvg('line', { x1: '26', y1: '166', x2: '35', y2: '159', stroke: '#dfba79', 'stroke-width': '1.7', 'stroke-linecap': 'round' });

      deckHostEl = h('div', { class: 'sk-turntable-unit', id: 'sk-hardware-deck' },
        h('div', { class: 'sk-tt-top' },
          h('span', { class: 'sk-tt-brand' }, 'DIRECT DRIVE • 33⅓ RPM'),
          h('span', { class: 'sk-tt-strobe' }, h('i', { class: 'sk-tt-led' }), 'QUARTZ')
        ),
        h('div', { class: 'sk-tt-stage' },
          h('div', { class: 'sk-tt-platter' },
            h('div', { class: 'sk-tt-record' },
              h('div', { class: 'sk-tt-label-ring' }, vinylLabelImg),
              h('i', { class: 'sk-tt-spindle' })
            )
          ),
          h('div', { class: 'sk-tt-arm-wrap' }, armSvg)
        )
      );
      artSection.parentElement.insertBefore(deckHostEl, artSection);
      startVinylLoop();
    }
  }

  function bindCircularWheelVolume(wheelEl) {
    let dragging = false;
    let lastAngle = 0;

    const angleForEvent = (e) => {
      const r = wheelEl.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      return Math.atan2(e.clientY - cy, e.clientX - cx);
    };

    wheelEl.addEventListener('mousedown', (e) => {
      if (e.target.closest('button')) return;
      dragging = true;
      lastAngle = angleForEvent(e);
      e.preventDefault();
    });
    const onMove = (e) => {
      if (!dragging) return;
      const ang = angleForEvent(e);
      let diff = ang - lastAngle;
      if (diff > Math.PI) diff -= Math.PI * 2;
      if (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) > 0.09) {
        lastAngle = ang;
        const curVol = window.__ytmAPI?.getPlaybackControls()?.volume ?? 70;
        const nextVol = Math.max(0, Math.min(100, Math.round(curVol + (diff > 0 ? 4 : -4))));
        window.__ytmAPI?.setVolume(nextVol);
        const now = performance.now();
        if (now - lastWheelToastAt >= 180) {
          lastWheelToastAt = now;
          window.__ytmExtras?.showToast?.(`Click Wheel Ses: %${nextVol}`);
        }
      }
    };
    const onUp = () => { dragging = false; };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    wheelCleanupFn = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }

  // Kadran üzerindeki -20, -10, -5, -3, 0, +3 kavisli baskı noktalarına birebir kalibreli açı dönüşümü
  function vuDbToAngle(db) {
    if (!isFinite(db) || db <= -24) return -51;
    if (db <= -20) return -51 + ((db + 24) / 4) * 3;          // -24..-20 -> -51°..-48°
    if (db <= -10) return -48 + ((db + 20) / 10) * 22;        // -20..-10 -> -48°..-26°
    if (db <= -5)  return -26 + ((db + 10) / 5) * 20;         // -10..-5  -> -26°..-6°
    if (db <= -3)  return -6 + ((db + 5) / 2) * 16;           // -5..-3   -> -6°..+10°
    if (db <= 0)   return 10 + ((db + 3) / 3) * 19.2;         // -3..0    -> +10°..+29.2°
    if (db <= 3)   return 29.2 + (db / 3) * 19.8;             // 0..+3    -> +29.2°..+49°
    return Math.min(52, 49 + (db - 3) * 1.4);                 // +3 üstü yumuşak mekanik tampon
  }

  const WA_SEG_COLORS = [
    '#00d832', '#00e838', '#18f232', '#38f828', '#62fc1e',
    '#8eff14', '#baff0c', '#e4f806', '#ffe000', '#ffbe00',
    '#ff9400', '#ff6400', '#ff3608', '#ff1818'
  ];

  function startWinampLoop() {
    const draw = () => {
      if (activeSkin !== 'retro-winamp' || !waCanvas) return;
      if (isDeckIdle()) {
        scheduleNextDeckFrame(draw);
        return;
      }
      const np = ctx?.state?.nowPlaying;
      const playing = !!np?.playing;

      if (waClockEl && np) {
        waClockEl.textContent = ctx.fmtTime(np.position || 0);
      }
      if (waTickerEl && np?.title) {
        const txt = `*** ${np.artist ? np.artist + ' - ' : ''}${np.title} (${ctx.fmtTime(np.duration || 0)}) ***`;
        if (waTickerEl.textContent !== txt) waTickerEl.textContent = txt;
      }

      const vol = window.__ytmAPI?.getPlaybackControls()?.volume ?? 80;
      if (waVolInputEl && document.activeElement !== waVolInputEl) {
        waVolInputEl.value = String(Math.round(vol));
      }
      const frame = playing ? window.__ytmAudioTap?.sampleNow(null, vol, true) : null;
      const hasSig = !!(frame && frame.hasSignal);

      if (waKhzEl && hasSig && frame.sampleRate) {
        const khzTxt = `${Math.round(frame.sampleRate / 1000)}`;
        if (waKhzEl.textContent !== khzTxt) waKhzEl.textContent = khzTxt;
      }

      const g = waCanvas.getContext('2d');
      const W = waCanvas.width;
      const H = waCanvas.height;
      g.fillStyle = '#030604';
      g.fillRect(0, 0, W, H);

      // Arka plan CRT piksel ızgarası
      g.fillStyle = 'rgba(0, 255, 65, 0.055)';
      for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1);

      if (winampMode === 'bars') {
        const bands = 18;
        const segs = 14;
        const bw = Math.floor((W - (bands - 1) * 3) / bands);

        for (let i = 0; i < bands; i++) {
          const target = hasSig ? frame.bands[i] : 0;

          // Winamp 2.91 spektrum fiziği: vuruşta anında sıçrama, yerçekimiyle sabit iniş
          if (target >= waLevels[i]) {
            waLevels[i] = waLevels[i] * 0.22 + target * 0.78;
          } else {
            waLevels[i] = Math.max(0, waLevels[i] - (playing ? 0.044 : 0.075));
          }

          if (waLevels[i] >= waPeaks[i]) {
            waPeaks[i] = waLevels[i];
            waPeakHold[i] = 9;
            waPeakVel[i] = 0.004;
          } else if (waPeakHold[i] > 0) {
            waPeakHold[i]--;
          } else {
            waPeakVel[i] = Math.min(0.05, waPeakVel[i] + 0.0032);
            waPeaks[i] = Math.max(0, waPeaks[i] - waPeakVel[i]);
          }

          const activeSegs = Math.min(segs, Math.round(waLevels[i] * segs));
          const x = i * (bw + 3) + 2;
          const stepH = Math.max(2, Math.floor(H / segs));
          for (let s = 0; s < activeSegs; s++) {
            const y = H - (s + 1) * stepH;
            g.fillStyle = WA_SEG_COLORS[s] || '#ff1818';
            g.fillRect(x, y, bw, Math.max(1, stepH - 1));
          }

          const peakSeg = Math.min(segs - 1, Math.round(waPeaks[i] * segs));
          if (waPeaks[i] > 0.03 && peakSeg >= 0) {
            g.fillStyle = '#dcffe4';
            g.fillRect(x, H - (peakSeg + 1) * stepH, bw, 1);
          }
        }
      } else {
        // Gerçek sıfır-geçiş kilitli PCM Osiloskop dalga formu
        g.fillStyle = 'rgba(0, 255, 65, 0.13)';
        g.fillRect(0, Math.floor(H / 2), W, 1);

        g.strokeStyle = '#00ff41';
        g.lineWidth = 1.7;
        g.beginPath();
        const wave = hasSig ? frame.wave : null;
        const n = wave ? wave.length : 128;
        for (let i = 0; i < n; i++) {
          const x = (i / (n - 1)) * W;
          const sample = wave ? wave[i] : 0;
          const y = H / 2 - sample * (H * 0.43);
          if (i === 0) g.moveTo(x, y);
          else g.lineTo(x, y);
        }
        g.stroke();
      }

      scheduleNextDeckFrame(draw);
    };
    draw();
  }

  function startAnalogVuLoop() {
    const step = () => {
      if (activeSkin !== 'analog-deck' || !vuLeftNeedle) return;
      if (isDeckIdle()) {
        scheduleNextDeckFrame(step);
        return;
      }
      const np = ctx?.state?.nowPlaying;
      const playing = !!np?.playing;

      const vol = window.__ytmAPI?.getPlaybackControls()?.volume ?? 80;
      const frame = playing ? window.__ytmAudioTap?.sampleNow(null, vol, false) : null;
      const hasSig = !!(frame && frame.hasSignal);

      if (deckCasTitleEl) {
        const khz = (hasSig && frame?.sampleRate) ? `${Math.round(frame.sampleRate / 1000)}kHz` : '48kHz';
        const lbl = np?.title
          ? `PCM ${khz} • ${np.title}${np.artist ? ' — ' + np.artist : ''}`
          : `SOURCE: DIRECT PCM • ${khz} STEREO`;
        if (deckCasTitleEl.textContent !== lbl) deckCasTitleEl.textContent = lbl;
      }
      if (deckCounterEl && np) {
        const sec = Math.max(0, Math.floor(np.position || 0));
        const vfd = `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
        if (deckCounterEl.textContent !== vfd) deckCounterEl.textContent = vfd;
      }

      // Deck üzerindeki mekanik toggle anahtarları, MUTE düğmesi ve döner LEVEL potansiyometresini canlı senkronize et
      if (++deckSyncTick % 12 === 1) {
        const ctrls = window.__ytmAPI?.getPlaybackControls?.() || {};
        const vEl = document.querySelector('video');
        const mpEl = document.getElementById('movie_player');
        const curVol = Math.max(0, Math.min(100, Number(ctrls.volume ?? vol ?? 75)));
        const muted = Boolean((vEl && vEl.muted) || mpEl?.isMuted?.() || curVol === 0);
        if (deckKnobDialEl && !deckKnobDragging) {
          const deg = -135 + ((muted ? 0 : curVol) / 100) * 270;
          deckKnobDialEl.style.transform = `rotate(${deg.toFixed(1)}deg)`;
        }
        if (deckMuteBtnEl) deckMuteBtnEl.classList.toggle('active', muted);
        if (deckShufSwEl) deckShufSwEl.dataset.pos = ctrls.shuffleActive ? 'up' : 'down';
        if (deckRepSwEl) {
          const rm = String(ctrls.repeatMode || 'NONE').toUpperCase();
          deckRepSwEl.dataset.pos = rm === 'ONE' ? 'up' : (rm === 'ALL' ? 'mid' : 'down');
        }
        if (deckStrictSwEl) {
          deckStrictSwEl.dataset.pos = window.__ytmExtras?.ext?.strictInstrumental ? 'up' : 'down';
        }
      }

      const targetL = hasSig ? vuDbToAngle(frame.lDb) : -51;
      const targetR = hasSig ? vuDbToAngle(frame.rDb) : -51;

      // Gerçek bobinli VU ibre balistiği: vuruşta hızlı atak (~25ms), dönüşte yaylı sönüm (~180ms)
      vuAngleL += (targetL - vuAngleL) * (targetL > vuAngleL ? 0.54 : 0.14);
      vuAngleR += (targetR - vuAngleR) * (targetR > vuAngleR ? 0.54 : 0.14);

      vuLeftNeedle.style.transform = `rotate(${vuAngleL.toFixed(2)}deg)`;
      vuRightNeedle.style.transform = `rotate(${vuAngleR.toFixed(2)}deg)`;

      if (vuLeftPeakEl) vuLeftPeakEl.classList.toggle('hot', hasSig && frame.lDb >= 0.3);
      if (vuRightPeakEl) vuRightPeakEl.classList.toggle('hot', hasSig && frame.rDb >= 0.3);

      scheduleNextDeckFrame(step);
    };
    step();
  }

  function startWalkmanLoop() {
    const step = () => {
      if (activeSkin !== 'sony-walkman' || !wmCounterEl) return;
      if (isDeckIdle()) {
        scheduleNextDeckFrame(step);
        return;
      }
      const np = ctx?.state?.nowPlaying;
      if (wmTitleEl && np?.title) {
        const txt = `${np.title}${np.artist ? ' • ' + np.artist : ''}`;
        if (wmTitleEl.textContent !== txt) wmTitleEl.textContent = txt;
      }
      if (wmStampImg) {
        if (np?.artwork) {
          if (wmStampImg.getAttribute('src') !== np.artwork) {
            wmStampImg.style.display = '';
            wmStampImg.src = np.artwork;
          }
        } else if (wmStampImg.hasAttribute('src')) {
          wmStampImg.removeAttribute('src');
          wmStampImg.style.display = 'none';
        }
      }
      if (wmCounterEl && np) {
        const cnt = String(Math.floor(np.position || 0) % 1000).padStart(3, '0');
        if (wmCounterEl.textContent !== cnt) wmCounterEl.textContent = cnt;
      }
      scheduleNextDeckFrame(step);
    };
    step();
  }

  function startVinylLoop() {
    const step = () => {
      if (activeSkin !== 'vinyl-lounge' || !vinylLabelImg) return;
      if (isDeckIdle()) {
        scheduleNextDeckFrame(step);
        return;
      }
      const np = ctx?.state?.nowPlaying;
      if (np?.artwork) {
        if (vinylLabelImg.getAttribute('src') !== np.artwork) {
          vinylLabelImg.style.display = '';
          vinylLabelImg.src = np.artwork;
        }
      } else if (vinylLabelImg.hasAttribute('src')) {
        vinylLabelImg.removeAttribute('src');
        vinylLabelImg.style.display = 'none';
      }
      scheduleNextDeckFrame(step);
    };
    step();
  }

  // ---------- Görsel Skin Galerisi Modalı ----------
  let galleryBgEl = null;
  let galleryRenderFn = null;

  function closeGallery() {
    galleryRenderFn = null;
    if (galleryBgEl) {
      galleryBgEl.remove();
      galleryBgEl = null;
    }
  }

  function openGallery() {
    if (!ctx?.shell) return;
    closeGallery();
    window.__ytm?.postAction('rescanCustomSkins');

    const renderContent = () => {
      const cardFor = (sk, isCustom = false) => {
        const isSel = activeSkin === sk.id;
        return h('button', {
          class: 'sk-card-pick' + (isSel ? ' selected' : ''),
          onClick: () => {
            applySkin(sk.id);
            renderContent();
          }
        },
          h('div', {
            class: 'sk-swatch',
            style: { background: sk.bg || 'linear-gradient(135deg, #252525, #121212)' }
          },
            h('span', {
              style: {
                width: '14px',
                height: '14px',
                borderRadius: '999px',
                background: sk.dot || 'var(--acc)',
                boxShadow: '0 0 0 2px rgba(0,0,0,0.45)'
              }
            }),
            h('span', { class: 'sk-badge' }, isSel ? '✓ AKTİF' : (sk.badge || (isCustom ? 'ÖZEL CSS' : 'SKİN')))
          ),
          h('div', { style: { fontSize: '13.5px', fontWeight: 700 } }, isCustom ? raw(sk.name) : sk.name),
          h('div', { class: 's-muted s-clamp2', style: { fontSize: '11.5px', lineHeight: '1.35' } },
            sk.sub ? (isCustom ? raw(sk.sub) : sk.sub) : 'Kullanıcı özel CSS görünümü'
          )
        );
      };

      const customSection = h('div', { style: { marginTop: '18px', paddingTop: '14px', borderTop: '1px solid rgba(255,255,255,0.09)' } },
        h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '10px' } },
          h('div', null,
            h('div', { style: { fontSize: '14px', fontWeight: 700 } }, 'Özel Kullanıcı Skin\'leri (.css)'),
            h('div', { class: 's-muted', style: { fontSize: '11.5px' } }, '~/Library/Application Support/Yoopla/Skins/')
          ),
          h('div', { style: { display: 'flex', gap: '8px' } },
            h('button', {
              class: 's-pop-btn',
              onClick: () => {
                window.__ytm?.postAction('rescanCustomSkins');
                setTimeout(renderContent, 250);
              }
            }, 'Yeniden Tara'),
            h('button', {
              class: 's-pop-btn',
              onClick: () => window.__ytm?.postAction('openSkinsFolder')
            }, 'Klasörü Aç')
          )
        ),
        customSkins.length
          ? h('div', { class: 'sk-grid' }, ...customSkins.map((c) => cardFor(c, true)))
          : h('div', { class: 's-muted', style: { fontSize: '12px', padding: '6px 0' } },
              L(
                'Henüz özel .css skin eklenmemiş. "Klasörü Aç" ile örnek şablonu kopyalayıp kendi skin\'ini oluşturabilirsin.',
                'No custom .css skins yet. Click "Open Folder" to duplicate the starter template and create your own.'
              )
            )
      );

      const modal = h('div', { class: 's-modal sk-gallery-modal' },
        h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' } },
          h('div', null,
            h('h3', { style: { margin: 0 } }, L('Skin & Deck Galerisi', 'Skin & Deck Gallery')),
            h('div', { class: 's-muted', style: { fontSize: '12.5px', marginTop: '2px' } },
              L(
                'Donanım deck\'leri, retro oynatıcılar ve macOS Liquid Glass arasında anında geçiş yap',
                'Switch instantly between hardware decks, retro players, and macOS Liquid Glass'
              )
            )
          ),
          h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } },
            h('button', {
              class: 's-pop-btn',
              onClick: () => window.__ytm?.postAction('openIconPicker')
            }, L('Uygulama İkonu…', 'App Icon…')),
            h('button', { class: 's-ibtn', onClick: closeGallery }, icon('x', 18))
          )
        ),
        h('div', { class: 'sk-grid' }, ...PRESET_SKINS.map((sk) => cardFor(sk, false))),
        h('label', { class: 's-pop-check', style: { marginTop: '14px' } },
          h('input', {
            type: 'checkbox',
            checked: forceDynamicAccent,
            onChange: (e) => {
              forceDynamicAccent = e.target.checked;
              localStorage.setItem('ytm_skin_force_dyn', forceDynamicAccent ? '1' : '0');
              applyEffectiveAccent();
            }
          }),
          L(
            'Sabit donanım renkleri yerine her skin\'de albüm kapağından dinamik renk kullan',
            'Use dynamic album-art accent colors in every skin instead of fixed hardware colors'
          )
        ),
        customSection
      );

      galleryBgEl.replaceChildren(modal);
    };

    galleryRenderFn = renderContent;
    galleryBgEl = h('div', {
      class: 's-modal-bg',
      onClick: (e) => { if (e.target === galleryBgEl) closeGallery(); }
    });
    renderContent();
    ctx.shell.appendChild(galleryBgEl);
  }

  function buildSkinButton() {
    skinBtnLblEl = h('span', null, 'Skin');
    skinBtnEl = h('button', {
      class: 's-tool-pill',
      title: 'Skin & Deck Galerisi (⇧⌘K)',
      onClick: (e) => { e.stopPropagation(); openGallery(); }
    }, icon('palette', 14), skinBtnLblEl);
    return skinBtnEl;
  }

  function refreshLanguage() {
    if (skinBtnEl) skinBtnEl.title = trText('Skin & Deck Galerisi (⇧⌘K)');
    if (skinBtnLblEl) skinBtnLblEl.textContent = trText('Skin');
    if (waCanvas) waCanvas.title = trText('Görselleştiriciyi değiştirmek için tıkla (18-Bant Gerçek FFT Spektrum / Canlı Osiloskop)');
    if (vuLeftPeakEl) vuLeftPeakEl.title = trText('Peak (+0 VU üzeri)');
    if (vuRightPeakEl) vuRightPeakEl.title = trText('Peak (+0 VU üzeri)');
    if (deckStrictLblEl) deckStrictLblEl.textContent = L('SÖZSÜZ', 'INSTR');
    if (deckMuteBtnEl) deckMuteBtnEl.title = trText('Sesi Kapat / Aç (MUTE)');
    if (deckShufSwEl) deckShufSwEl.title = trText('Karışık Çalma (ON / OFF)');
    if (deckRepSwEl) deckRepSwEl.title = trText('Tekrarlama (OFF / ALL / 1)');
    if (deckStrictSwEl) deckStrictSwEl.title = trText('Sadece Sözsüz Filtresi (Dolby NR tarzı)');
    if (deckKnobRingEl) {
      const vol = window.__ytmAPI?.getPlaybackControls?.()?.volume ?? 75;
      deckKnobRingEl.title = trText(`OUTPUT LEVEL • %${vol} (Sürükle veya kaydır)`);
    }
    if (hotlineBtnEl) hotlineBtnEl.title = trText("TPS-L2 HOTLINE: Basınca konuşmaları duymak için müziği %15'e kısar, tekrar basınca eski sese döner");
    if (ipodIndexEl) ipodIndexEl.textContent = L('Şu An Çalıyor', 'Now Playing');
    if (ipodWheelEl) ipodWheelEl.title = trText('Halkada sürükleyerek sesi aç/kıs');
    if (ipodBtnRefs) {
      ipodBtnRefs.menuBtn.title = trText('Geri / Menü');
      ipodBtnRefs.prevBtn.title = trText('Önceki Şarkı');
      ipodBtnRefs.nextBtn.title = trText('Sonraki Şarkı');
      ipodBtnRefs.ppBtn.title = trText('Oynat / Duraklat');
      ipodBtnRefs.centerBtn.title = trText('Sekme Değiştir (Sıradaki / Sözler / Sanatçı)');
    }
    if (galleryBgEl && galleryRenderFn) {
      galleryRenderFn();
    }
  }

  function preInit(helpers) {
    ctx = Object.assign(ctx || {}, helpers);
  }

  function attach(studioCtx) {
    ctx = Object.assign(ctx || {}, studioCtx);
    applySkin(activeSkin, true);
    window.__ytm?.postAction('setSkin', { skin: activeSkin });

    if (!miniAudioTimer) {
      miniAudioTimer = setInterval(() => {
        if (
          window.__ytmMiniVisible &&
          (activeSkin === 'analog-deck' || activeSkin === 'retro-winamp') &&
          ctx?.state?.nowPlaying?.playing &&
          window.__ytmAudioTap
        ) {
          const vol = window.__ytmAPI?.getPlaybackControls()?.volume ?? 80;
          const needFft = activeSkin === 'retro-winamp';
          const f = window.__ytmAudioTap.sampleNow(null, vol, needFft);
          if (f) {
            window.__ytm?.postAction('miniAudioFrame', {
              lDb: Number((f.lDb || -48).toFixed(2)),
              rDb: Number((f.rDb || -48).toFixed(2)),
              bands: needFft ? Array.from(f.bands || []).slice(0, 14).map((v) => Number(v.toFixed(3))) : []
            });
          }
        }
      }, 55);
    }

    if (!keydownBound) {
      keydownBound = true;
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && galleryBgEl) {
          closeGallery();
        }
      });
    }

    if (!langListenerBound) {
      langListenerBound = true;
      window.__yooplaI18n?.onChange?.(refreshLanguage);
    }
  }

  window.__ytmSkins = {
    preInit,
    attach,
    buildSkinButton,
    openGallery,
    applySkin,
    toggleHotline,
    refreshLanguage,
    onAlbumAccent(r, g, b) {
      lastAlbumRGB = [r, g, b];
      applyEffectiveAccent();
    },
    setCustomSkins(rawJson) {
      try {
        const arr = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
        if (Array.isArray(arr)) {
          customSkins = arr;
          if (activeSkin.startsWith('custom:')) {
            const custom = customSkins.find((c) => c.id === activeSkin);
            ensureCustomStyleTag().textContent = custom ? custom.css : '';
          }
        }
      } catch (e) {}
    }
  };
})();
