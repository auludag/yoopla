import AppKit
import WebKit

/// Pencerenin üst kenarını sürüklemek için görünmez yardımcı alan (trafik ışıklarına dokunmaz).
private final class WindowDragView: NSView {
    override func mouseDown(with event: NSEvent) {
        if event.clickCount == 2 {
            window?.performZoom(nil)
        } else {
            window?.performDrag(with: event)
        }
    }
}

final class AppDelegate: NSObject, NSApplicationDelegate, NSWindowDelegate, WKNavigationDelegate, WKUIDelegate {
    private var window: NSWindow!
    private var webView: WKWebView!
    private var vibrancyView: NSVisualEffectView!
    private let bridge = PlayerBridge()
    private var miniPlayer: MiniPlayerPanel!
    private var menuBar: MenuBarController!
    private var banner: TrackNotificationBanner!
    private var iconPicker: AppIconPickerPanel?
    private let globalHotkeys = GlobalHotkeys()
    private var didFinishLaunching = false
    private var pendingURLs: [URL] = []
    private var pendingIntents: [(command: String, minutes: Int?)] = []

    override init() {
        super.init()
        NotificationCenter.default.addObserver(
            self,
            selector: #selector(handleAutomationNotification(_:)),
            name: .ytmAutomationCommand,
            object: nil
        )
    }

    private let homeURL = URL(string: "https://music.youtube.com/")!
    private let darkBackground = NSColor(srgbRed: 0.043, green: 0.043, blue: 0.043, alpha: 1)

    // Şarkı değişim bildirimi takibi
    private var lastNotifiedTrackKey = ""
    private var hasSeenInitialSnapshot = false
    private var pendingBannerWork: DispatchWorkItem?
    private var savedExpandedFrame: NSRect?

    // Menü işaretleri için referanslar
    private weak var themeMenuItem: NSMenuItem?
    private weak var dynamicColorMenuItem: NSMenuItem?
    private weak var drawerMenuItem: NSMenuItem?
    private weak var menuBarMenuItem: NSMenuItem?
    private weak var notificationsMenuItem: NSMenuItem?
    private weak var globalHotkeysMenuItem: NSMenuItem?
    private weak var autoTimeModeMenuItem: NSMenuItem?
    private weak var autoPlayOnLaunchMenuItem: NSMenuItem?
    private var iconMenuItems: [NSMenuItem] = []

    // Kullanıcı tercihleri
    private let defaults = UserDefaults.standard
    private var themeEnabled: Bool {
        get { defaults.object(forKey: "spotifyThemeEnabled") as? Bool ?? true }
        set { defaults.set(newValue, forKey: "spotifyThemeEnabled") }
    }
    private var dynamicColorEnabled: Bool {
        get { defaults.object(forKey: "dynamicColorEnabled") as? Bool ?? true }
        set { defaults.set(newValue, forKey: "dynamicColorEnabled") }
    }
    private var drawerModeEnabled: Bool {
        get { defaults.object(forKey: "drawerModeEnabled") as? Bool ?? true }
        set { defaults.set(newValue, forKey: "drawerModeEnabled") }
    }
    private var menuBarEnabled: Bool {
        get { defaults.object(forKey: "menuBarEnabled") as? Bool ?? true }
        set { defaults.set(newValue, forKey: "menuBarEnabled") }
    }
    private var notificationsEnabled: Bool {
        get { defaults.object(forKey: "notificationsEnabled") as? Bool ?? true }
        set { defaults.set(newValue, forKey: "notificationsEnabled") }
    }
    private var globalHotkeysEnabled: Bool {
        get { defaults.object(forKey: "globalHotkeysEnabled") as? Bool ?? true }
        set { defaults.set(newValue, forKey: "globalHotkeysEnabled") }
    }
    private var autoTimeModeEnabled: Bool {
        get { defaults.object(forKey: "autoTimeModeEnabled") as? Bool ?? true }
        set { defaults.set(newValue, forKey: "autoTimeModeEnabled") }
    }
    private var autoPlayOnLaunchEnabled: Bool {
        get { defaults.object(forKey: "autoPlayOnLaunchEnabled") as? Bool ?? true }
        set { defaults.set(newValue, forKey: "autoPlayOnLaunchEnabled") }
    }
    private var activeSkinId: String {
        get { defaults.string(forKey: "ytmActiveSkin") ?? "studio-dark" }
        set { defaults.set(newValue, forKey: "ytmActiveSkin") }
    }
    private var isDeckModeActive: Bool {
        get { defaults.bool(forKey: "YTMIsDeckModeActive") }
        set { defaults.set(newValue, forKey: "YTMIsDeckModeActive") }
    }

    // MARK: - Yaşam döngüsü

    private func migrateLegacyDefaultsIfNeeded() {
        guard !defaults.bool(forKey: "yooplaMigratedLegacyDefaults") else { return }
        defaults.set(true, forKey: "yooplaMigratedLegacyDefaults")
        for suite in ["com.adnn.youtubemusic"] {
            guard let legacy = UserDefaults(suiteName: suite) else { continue }
            let keys = [
                "spotifyThemeEnabled", "dynamicColorEnabled", "drawerModeEnabled",
                "menuBarEnabled", "notificationsEnabled", "globalHotkeysEnabled",
                "autoTimeModeEnabled", "autoPlayOnLaunchEnabled", "ytmActiveSkin",
                "YTMIsDeckModeActive", "ytmIPodClickSound", "NSWindow Frame MainWindow",
                "yooplaLanguage", "yooplaAppIcon", "yooplaUpdateSkippedVersion", "yooplaGitHubRepo"
            ]
            for k in keys where defaults.object(forKey: k) == nil {
                if let v = legacy.object(forKey: k) {
                    defaults.set(v, forKey: k)
                }
            }
        }
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        migrateLegacyDefaultsIfNeeded()
        AppIconStore.restoreOnLaunch()
        NotificationCenter.default.addObserver(
            self,
            selector: #selector(handleAppIconChanged),
            name: .yooplaAppIconChanged,
            object: nil
        )
        bridge.themeEnabled = themeEnabled
        bridge.dynamicColorEnabled = dynamicColorEnabled
        bridge.drawerModeEnabled = drawerModeEnabled
        bridge.autoTimeModeEnabled = autoTimeModeEnabled
        bridge.autoPlayOnLaunchEnabled = autoPlayOnLaunchEnabled

        buildMainMenu()

        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.mediaTypesRequiringUserActionForPlayback = []
        config.preferences.isElementFullscreenEnabled = true
        config.applicationNameForUserAgent = "Version/26.0 Safari/605.1.15"
        bridge.install(into: config.userContentController)

        webView = WKWebView(frame: .zero, configuration: config)
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.allowsBackForwardNavigationGestures = true
        webView.allowsMagnification = true
        webView.underPageBackgroundColor = darkBackground
        webView.autoresizingMask = [.width, .height]
        bridge.webView = webView

        window = NSWindow(
            contentRect: NSRect(x: 0, y: 0, width: 1340, height: 860),
            styleMask: [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView],
            backing: .buffered,
            defer: false
        )
        window.title = "Yoopla"
        window.titleVisibility = .hidden
        window.titlebarAppearsTransparent = true
        window.backgroundColor = darkBackground
        window.appearance = NSAppearance(named: .darkAqua)
        window.minSize = isDeckModeActive ? NSSize(width: 360, height: 560) : NSSize(width: 820, height: 560)
        window.isReleasedWhenClosed = false
        window.tabbingMode = .disallowed
        window.collectionBehavior.insert(.fullScreenPrimary)
        window.delegate = self

        let container = NSView(frame: NSRect(x: 0, y: 0, width: 1340, height: 860))
        container.autoresizingMask = [.width, .height]

        // Liquid Glass skin'i için gerçek macOS pencere arkası buzlu cam katmanı
        vibrancyView = NSVisualEffectView(frame: container.bounds)
        vibrancyView.autoresizingMask = [.width, .height]
        vibrancyView.material = .hudWindow
        vibrancyView.blendingMode = .behindWindow
        vibrancyView.state = .active
        vibrancyView.isHidden = true
        container.addSubview(vibrancyView)

        webView.frame = container.bounds
        container.addSubview(webView)

        let topStrip = WindowDragView(frame: NSRect(x: 78, y: container.bounds.height - 8, width: container.bounds.width - 78, height: 8))
        topStrip.autoresizingMask = [.width, .minYMargin]
        container.addSubview(topStrip)

        window.contentView = container
        window.center()
        if isDeckModeActive {
            window.minSize = NSSize(width: 360, height: 560)
        }
        window.setFrameAutosaveName("YTMMainWindow")
        window.makeKeyAndOrderFront(nil)

        miniPlayer = MiniPlayerPanel(
            bridge: bridge,
            onExpandMain: { [weak self] in
                self?.showMainWindow()
            },
            onOpenArtist: { [weak self] in
                self?.showMainWindow()
                self?.bridge.openCurrentArtist()
            }
        )
        miniPlayer.onVisibilityChanged = { [weak self] visible in
            self?.bridge.setMiniPlayerVisible(visible)
        }
        miniPlayer.isMainWindowInWalkman = { [weak self] in
            guard let self else { return false }
            return self.window.isVisible && self.bridge.themeEnabled && self.activeSkinId == "sony-walkman"
        }
        miniPlayer.applySkin(activeSkinId)
        menuBar = MenuBarController(
            bridge: bridge,
            onShowMain: { [weak self] in self?.showMainWindow() },
            onToggleMini: { [weak self] in self?.toggleMiniPlayer() }
        )
        menuBar.isEnabled = menuBarEnabled

        banner = TrackNotificationBanner { [weak self] in
            self?.showMainWindow()
        }

        // Genel arka plan kısayolları (⌃⌥⌘ + P / ← / → / L / M)
        globalHotkeys.onTrigger = { [weak self] action in
            guard let self else { return }
            switch action {
            case .playPause: self.playPause()
            case .next: self.nextTrack()
            case .previous: self.previousTrack()
            case .like: self.likeTrack()
            case .miniPlayer: self.toggleMiniPlayer()
            }
        }
        globalHotkeys.isEnabled = globalHotkeysEnabled
        if globalHotkeysEnabled { globalHotkeys.registerAll() }

        // Köprü geri bildirimleri
        bridge.onStateChange = { [weak self] state in
            guard let self else { return }
            self.updateWindowTitle(state)
            let activeAccent = self.dynamicColorEnabled ? self.bridge.accent : .fallback
            self.miniPlayer.update(state: state, artwork: self.bridge.artworkImage, accent: activeAccent)
            self.menuBar.update(state: state, artwork: self.bridge.artworkImage, accent: activeAccent)
            self.maybeShowTrackNotification(state)
        }
        bridge.onArtworkChange = { [weak self] image, palette in
            guard let self else { return }
            let activeAccent = self.dynamicColorEnabled ? palette : .fallback
            self.miniPlayer.update(state: self.bridge.state, artwork: image, accent: activeAccent)
            self.menuBar.update(state: self.bridge.state, artwork: image, accent: activeAccent)
        }
        bridge.onWindowAction = { [weak self] action in
            self?.handleWindowAction(action)
        }
        bridge.onCustomBanner = { [weak self] kicker, title, sub in
            guard let self else { return }
            let activeAccent = self.dynamicColorEnabled ? self.bridge.accent : .fallback
            self.banner.show(kicker: kicker, title: title, subtitle: sub, artwork: self.bridge.artworkImage, accent: activeAccent)
        }
        bridge.onVibrancyChange = { [weak self] enabled in
            self?.setWindowVibrancy(enabled)
        }
        bridge.onDeckWindowMode = { [weak self] compact in
            self?.setDeckWindowMode(compact)
        }
        bridge.onSkinChange = { [weak self] skinId in
            guard let self else { return }
            self.activeSkinId = skinId
            self.miniPlayer.applySkin(skinId)
        }
        bridge.onHotlineStateChange = { [weak self] active in
            self?.miniPlayer.setHotlineActive(active)
        }
        bridge.onMiniAudioFrame = { [weak self] lDb, rDb, bands in
            self?.miniPlayer.updateAudioLevels(lDb: lDb, rDb: rDb, bands: bands)
        }
        bridge.onIPodSnapshot = { [weak self] snap in
            self?.miniPlayer.updateIPodSnapshot(snap)
        }
        bridge.onIPodPlaylistTracks = { [weak self] det in
            self?.miniPlayer.updateIPodPlaylistTracks(det)
        }
        bridge.onIPodLyrics = { [weak self] lyr in
            self?.miniPlayer.updateIPodLyrics(lyr)
        }

        // Skin klasörünü ilk açılışta hazırla
        _ = SkinStore.skinsDirectory

        webView.load(URLRequest(url: homeURL))
        didFinishLaunching = true
        if !pendingURLs.isEmpty {
            let queued = pendingURLs
            pendingURLs.removeAll()
            handleIncomingURLs(queued)
        }
        if !pendingIntents.isEmpty {
            let queuedIntents = pendingIntents
            pendingIntents.removeAll()
            for item in queuedIntents {
                executeAutomation(command: item.command, minutes: item.minutes, subFilter: nil)
            }
        }
        NSApp.activate(ignoringOtherApps: true)
        UpdateChecker.shared.checkAutomaticallyIfDue()
    }

    // MARK: - URL Şeması & Kısayollar (Shortcuts / Odak Modu Otomasyonu)
    // Örnekler: yoopla://work, yoopla://sleep, yoopla://pomodoro, yoopla://sleeptimer?minutes=30

    func application(_ application: NSApplication, open urls: [URL]) {
        if !didFinishLaunching {
            pendingURLs.append(contentsOf: urls)
            return
        }
        handleIncomingURLs(urls)
    }

    private func handleIncomingURLs(_ urls: [URL]) {
        for url in urls {
            let scheme = url.scheme?.lowercased() ?? ""
            guard scheme == "yoopla" || scheme == "youtubemusic" else { continue }
            let cmd = (url.host ?? url.path.trimmingCharacters(in: CharacterSet(charactersIn: "/"))).lowercased()
            let comps = URLComponents(url: url, resolvingAgainstBaseURL: false)
            let mins = comps?.queryItems?.first(where: { $0.name == "minutes" })?.value.flatMap(Int.init)
            let sub = comps?.queryItems?.first(where: { $0.name == "sub" })?.value
                ?? comps?.queryItems?.first(where: { $0.name == "set" })?.value
            executeAutomation(command: cmd, minutes: mins, subFilter: sub)
        }
    }

    @objc private func handleAutomationNotification(_ note: Notification) {
        guard let cmd = note.userInfo?["command"] as? String else { return }
        let mins = note.userInfo?["minutes"] as? Int
        if !didFinishLaunching {
            pendingIntents.append((command: cmd, minutes: mins))
            return
        }
        executeAutomation(command: cmd, minutes: mins, subFilter: nil)
    }

    private func executeAutomation(command: String, minutes: Int?, subFilter: String?) {
        switch command {
        case "work":
            let subArg = PlayerBridge.jsStringLiteral(subFilter ?? "all")
            bridge.runStudioOrQueue("window.__ytmExtras && window.__ytmExtras.activateMoodAndPlay('__work__', \(subArg));")
        case "sleep":
            bridge.runStudioOrQueue("window.__ytmExtras && window.__ytmExtras.activateMoodAndPlay('__sleep__');")
        case "pomodoro":
            bridge.runStudioOrQueue("window.__ytmExtras && window.__ytmExtras.startPomodoro(25, 5, true);")
        case "sleeptimer":
            let m = minutes ?? 30
            bridge.runStudioOrQueue("window.__ytmExtras && window.__ytmExtras.setSleepTimer(\(m));")
        case "play":
            bridge.play()
        case "pause":
            bridge.pause()
        case "toggle", "playpause":
            bridge.playPause()
        case "next":
            bridge.next()
        case "prev", "previous":
            bridge.previous()
        case "repeat":
            if let mode = subFilter, !mode.isEmpty {
                let safeMode = PlayerBridge.jsStringLiteral(mode)
                bridge.runStudioOrQueue("""
                (function(){
                  if (window.__ytmAPI && window.__ytmAPI.setRepeatMode) window.__ytmAPI.setRepeatMode(\(safeMode));
                })();
                """)
            } else {
                bridge.runStudioOrQueue("""
                (function(){
                  const b = document.querySelector('#ytm-studio .s-p-controls button:last-child');
                  if (b) b.click(); else if (window.__ytmAPI) window.__ytmAPI.toggleRepeat();
                })();
                """)
            }
        case "shuffle":
            bridge.runStudioOrQueue("""
            (function(){
              const b = document.querySelector('#ytm-studio .s-p-controls button:first-child');
              if (b) b.click(); else if (window.__ytmAPI) window.__ytmAPI.toggleShuffle();
            })();
            """)
        case "karaoke", "fullscreen":
            showMainWindow()
            bridge.runStudioOrQueue("window.__ytmExtras && window.__ytmExtras.toggleImmersive();")
        case "skin":
            if let skinId = subFilter {
                let safeSkin = PlayerBridge.jsStringLiteral(skinId)
                activeSkinId = skinId
                miniPlayer.applySkin(skinId)
                bridge.runStudioOrQueue("window.__ytmSkins && window.__ytmSkins.applySkin(\(safeSkin));")
            }
        case "layout":
            if let stage = subFilter {
                let safeStage = PlayerBridge.jsStringLiteral(stage)
                bridge.runStudioOrQueue("window.__ytmStudio && window.__ytmStudio.setLayoutStage(\(safeStage));")
            }
        case "history":
            showMainWindow()
            bridge.studioOpenHistory()
        case "mini":
            if subFilter == "show" {
                if !miniPlayer.isVisible { toggleMiniPlayer() }
            } else if subFilter == "hide" {
                if miniPlayer.isVisible { toggleMiniPlayer() }
            } else {
                toggleMiniPlayer()
            }
        case "ipod":
            if let cmd = subFilter {
                miniPlayer.performIPodCommand(cmd)
            }
        case "audit":
            let skinArg = subFilter.map { PlayerBridge.jsStringLiteral($0) } ?? "null"
            bridge.runStudioOrQueue("window.__ytmStudio && window.__ytmStudio.runSubpageAudit && window.__ytmStudio.runSubpageAudit(\(skinArg));")
        case "about":
            openAboutModal()
        case "checkupdate", "update":
            checkForUpdates()
        case "customicon":
            chooseCustomAppIcon()
        case "lang":
            if let val = subFilter?.lowercased(), ["auto", "en", "tr"].contains(val) {
                applyLanguagePreference(val)
            }
        case "icon":
            if let iconId = subFilter?.lowercased(), !iconId.isEmpty {
                AppIconStore.apply(id: iconId, persistToBundle: true)
            } else {
                openAppIconPicker()
            }
        case "iconpicker":
            openAppIconPicker()
        case "resize":
            if let w = minutes, let hStr = subFilter, let h = Int(hStr), w >= 360, h >= 400 {
                window.setFrame(
                    NSRect(x: window.frame.origin.x, y: window.frame.origin.y, width: CGFloat(w), height: CGFloat(h)),
                    display: true,
                    animate: false
                )
            }
        case "uidiag":
            bridge.runStudioOrQueue("""
            (function(){
              const shell = document.getElementById('ytm-studio');
              const isVis = (el) => {
                if (!el) return false;
                const cs = getComputedStyle(el);
                if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return false;
                const r = el.getBoundingClientRect();
                return r.width > 0.5 && r.height > 0.5;
              };
              const st = (window.__ytmStudio && window.__ytmStudio.getState) ? window.__ytmStudio.getState() : null;
              const ext = (window.__ytmExtras && window.__ytmExtras.ext) || null;
              const skin = (shell && shell.getAttribute('data-skin'))
                || (window.__ytmSkins && window.__ytmSkins.getActiveSkin && window.__ytmSkins.getActiveSkin())
                || 'studio-dark';
              const layoutStage = (shell && shell.getAttribute('data-layout')) || (st && st.layoutStage) || 'full';
              const route = st ? st.route : {
                view: (document.querySelector('.s-nav-btn.on')?.textContent?.trim() || 'detail')
              };
              const v = document.querySelector('video');
              const nowPlaying = (st && st.nowPlaying) || {
                title: (document.querySelector('#ytm-studio .s-p-title') && document.querySelector('#ytm-studio .s-p-title').textContent) || '',
                artist: (document.querySelector('#ytm-studio .s-p-artist') && document.querySelector('#ytm-studio .s-p-artist').textContent) || '',
                playing: !!(v && !v.paused && !v.ended)
              };
              const queueCount = st
                ? st.queueCount
                : document.querySelectorAll('.s-tab-body .s-track-row').length;
              const playedBackStackCount = (ext && Array.isArray(ext.playedBackStack)) ? ext.playedBackStack.length : 0;

              const topbar = document.querySelector('#ytm-studio .s-topbar');
              const mainEl = document.querySelector('#ytm-studio .s-main');
              const topbarClips = [];
              if (isVis(topbar) && isVis(mainEl)) {
                const mainRect = mainEl.getBoundingClientRect();
                topbar.querySelectorAll('button, .s-avatar').forEach((el) => {
                  if (!isVis(el)) return;
                  const r = el.getBoundingClientRect();
                  if (r.right > mainRect.right + 1 || r.left < mainRect.left - 1) {
                    topbarClips.push({
                      cls: el.className || el.tagName,
                      title: (el.title || el.textContent || '').trim().slice(0, 32),
                      left: Math.round(r.left * 10) / 10,
                      right: Math.round(r.right * 10) / 10,
                      mainLeft: Math.round(mainRect.left * 10) / 10,
                      mainRight: Math.round(mainRect.right * 10) / 10
                    });
                  }
                });
              }

              const earOverlaps = [];
              const targets = Array.from(document.querySelectorAll('#ytm-studio :is(.s-card-art-wrap, .s-tile, .sk-walkman-door, .sk-deck-unit, .sk-winamp-box)')).filter(isVis);
              ['s-ear-sidebar', 's-ear-deck'].forEach((id) => {
                const ear = document.getElementById(id);
                if (!isVis(ear)) return;
                const er = ear.getBoundingClientRect();
                targets.forEach((t) => {
                  const tr = t.getBoundingClientRect();
                  let left = tr.left, right = tr.right, top = tr.top, bottom = tr.bottom;
                  const scroller = t.closest('.s-scroll, .s-tab-body');
                  if (scroller) {
                    const sr = scroller.getBoundingClientRect();
                    left = Math.max(left, sr.left);
                    right = Math.min(right, sr.right);
                    top = Math.max(top, sr.top);
                    bottom = Math.min(bottom, sr.bottom);
                    if (right <= left || bottom <= top) return;
                  }
                  const ix = Math.max(0, Math.min(er.right, right) - Math.max(er.left, left));
                  const iy = Math.max(0, Math.min(er.bottom, bottom) - Math.max(er.top, top));
                  const area = ix * iy;
                  if (area > 2) {
                    earOverlaps.push({
                      ear: id,
                      target: t.className,
                      overlapArea: Math.round(area * 10) / 10,
                      ix: Math.round(ix * 10) / 10,
                      iy: Math.round(iy * 10) / 10
                    });
                  }
                });
              });

              const playerClips = [];
              const player = document.querySelector('#ytm-studio .s-player');
              if (isVis(player)) {
                const pr = player.getBoundingClientRect();
                const pLeft = player.querySelector('.s-p-left');
                const pCtrl = player.querySelector('.s-p-controls');
                const pRight = player.querySelector('.s-p-right');
                const rectIntersects = (a, b) => {
                  const ix = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
                  const iy = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
                  return (ix * iy) > 2;
                };
                if (isVis(pCtrl)) {
                  const cr = pCtrl.getBoundingClientRect();
                  if (cr.right > pr.right + 1 || cr.left < pr.left - 1) {
                    playerClips.push({ type: 'controls_overflow_player', ctrlLeft: Math.round(cr.left), ctrlRight: Math.round(cr.right), playerRight: Math.round(pr.right) });
                  }
                  if (isVis(pLeft)) {
                    const lr = pLeft.getBoundingClientRect();
                    if (rectIntersects(cr, lr)) {
                      playerClips.push({ type: 'controls_overlap_left', ctrlLeft: Math.round(cr.left), leftRight: Math.round(lr.right) });
                    }
                  }
                  if (isVis(pRight)) {
                    const rr = pRight.getBoundingClientRect();
                    if (rectIntersects(cr, rr)) {
                      playerClips.push({ type: 'controls_overlap_right', ctrlRight: Math.round(cr.right), rightLeft: Math.round(rr.left) });
                    }
                    if (rr.right > pr.right + 1) {
                      playerClips.push({ type: 'right_overflow_player', rightRight: Math.round(rr.right), playerRight: Math.round(pr.right) });
                    }
                  }
                }
              }

              const playBtn = document.querySelector('#ytm-studio .s-p-controls .s-play-main');
              const pauseBtn = document.querySelector('#ytm-studio .s-p-controls .s-pause-hw');
              const shufBtn = document.querySelector('#ytm-studio .s-p-controls button:first-child');
              const repBtn = document.querySelector('#ytm-studio .s-p-controls button:last-child');
              const ctrls = (window.__ytmAPI && window.__ytmAPI.getPlaybackControls) ? window.__ytmAPI.getPlaybackControls() : {};
              const transportLatch = {
                playLatched: !!(playBtn && playBtn.classList.contains('latched')),
                pauseLatched: !!(pauseBtn && pauseBtn.classList.contains('latched')),
                pauseVisible: isVis(pauseBtn),
                repeatMode: ctrls.repeatMode || (repBtn && repBtn.dataset.repeatMode) || 'NONE',
                repeatOn: !!(repBtn && repBtn.classList.contains('on')),
                repeatColor: repBtn ? getComputedStyle(repBtn).color : '',
                repeatTitle: repBtn ? repBtn.title : '',
                videoLoop: !!(v && v.loop),
                shuffleActive: !!ctrls.shuffleActive,
                shuffleOn: !!(shufBtn && shufBtn.classList.contains('on')),
                shuffleColor: shufBtn ? getComputedStyle(shufBtn).color : ''
              };

              const domQuickCount = document.querySelectorAll('#ytm-studio .s-quick-grid .s-tile').length;
              const domShelves = Array.from(document.querySelectorAll('#ytm-studio .s-scroll .s-section')).map((sec) => ({
                title: (sec.querySelector('.s-sec-title')?.textContent || '').trim(),
                moreText: (sec.querySelector('.s-sec-more')?.textContent || '').trim(),
                cards: sec.querySelectorAll('.s-card').length,
                tracks: sec.querySelectorAll('.s-track-row').length
              }));

              const aspectDistortions = [];
              const checkDistortion = (el, kind) => {
                if (!isVis(el)) return;
                const r = el.getBoundingClientRect();
                if (r.width < 12 || r.height < 12) return;
                const ratio = r.width / r.height;
                if (Math.abs(ratio - 1.0) > 0.05) {
                  aspectDistortions.push({
                    kind,
                    cls: (el.className || el.tagName).toString().slice(0, 48),
                    w: Math.round(r.width * 10) / 10,
                    h: Math.round(r.height * 10) / 10,
                    ratio: Math.round(ratio * 1000) / 1000
                  });
                }
              };
              document.querySelectorAll('#ytm-studio .s-card-art-wrap img, #ytm-studio .s-tile-media img, #ytm-studio .s-tr-art, #ytm-studio .s-p-art, #ytm-studio .s-np-art, #ytm-studio .sk-tt-record, #ytm-studio .sk-tt-label-ring, #ytm-studio .sk-tt-label-img').forEach((el) => checkDistortion(el, 'img_or_platter'));
              document.querySelectorAll('#ytm-studio .s-fx-a, #ytm-studio .s-fx-b, #ytm-studio .s-tile-fx').forEach((el) => {
                if (!isVis(el)) return;
                const br = getComputedStyle(el).borderRadius || '';
                if (br.includes('50%') || br.includes('999')) checkDistortion(el, 'circle_fx');
              });

              window.__ytm && window.__ytm.postAction('writeUiDiag', {
                payload: JSON.stringify({
                  windowWidth: window.innerWidth,
                  windowHeight: window.innerHeight,
                  skin,
                  layoutStage,
                  route,
                  nowPlaying,
                  queueCount,
                  playedBackStackCount,
                  miniVisible: !!window.__ytmMiniVisible,
                  domQuickCount,
                  domShelves,
                  aspectDistortions,
                  topbarClips,
                  earOverlaps,
                  playerClips,
                  transportLatch
                }, null, 2)
              });
            })();
            """)
        case "palette":
            showMainWindow()
            bridge.focusSearch()
        case "search":
            showMainWindow()
            if let q = subFilter, !q.isEmpty {
                let safeQuery = PlayerBridge.jsStringLiteral(q)
                let full = (minutes ?? 0) == 1 ? "true" : "false"
                bridge.runStudioOrQueue("window.__ytmStudio && window.__ytmStudio.openSearchWithQuery && window.__ytmStudio.openSearchWithQuery(\(safeQuery), \(full));")
            } else {
                bridge.focusSearch()
            }
        case "audiodiag":
            bridge.runStudioOrQueue("""
            (function(){
              const v = document.querySelector('video');
              const vol = (window.__ytmAPI && window.__ytmAPI.getPlaybackControls && window.__ytmAPI.getPlaybackControls().volume) || 80;
              const f = window.__ytmAudioTap ? window.__ytmAudioTap.sampleNow(v, vol, true) : null;
              const st = window.__ytmAudioTap ? window.__ytmAudioTap.getStats() : null;
              window.__ytm && window.__ytm.postAction('writeAudioDiag', {
                payload: JSON.stringify({
                  playing: !!(v && !v.paused),
                  currentTime: v ? v.currentTime : 0,
                  src: v ? v.currentSrc : '',
                  stats: st,
                  hasSignal: f ? f.hasSignal : false,
                  lDb: f ? f.lDb : null,
                  rDb: f ? f.rDb : null,
                  bands: f ? Array.from(f.bands).map(x => Number(x.toFixed(3))) : []
                })
              });
            })();
            """)
        default:
            break
        }
    }

    // MARK: - Şarkı değişim bildirimi

    private func maybeShowTrackNotification(_ state: TrackState) {
        let key = "\(state.title)|\(state.artist)"
        guard !state.title.isEmpty else { return }
        if !hasSeenInitialSnapshot {
            hasSeenInitialSnapshot = true
            lastNotifiedTrackKey = key
            return
        }
        guard key != lastNotifiedTrackKey else { return }
        lastNotifiedTrackKey = key
        guard notificationsEnabled && state.playing else { return }

        // Yüksek çözünürlüklü kapak ve vurgu renginin yüklenmesi için kısa bekleme
        pendingBannerWork?.cancel()
        let work = DispatchWorkItem { [weak self] in
            guard let self, self.notificationsEnabled else { return }
            let s = self.bridge.state
            guard !s.title.isEmpty else { return }
            let activeAccent = self.dynamicColorEnabled ? self.bridge.accent : .fallback
            self.banner.show(
                kicker: L10n.t("ŞU AN ÇALIYOR", "NOW PLAYING"),
                title: s.title,
                subtitle: s.artist.isEmpty ? "Yoopla" : s.artist,
                artwork: self.bridge.artworkImage,
                accent: activeAccent
            )
        }
        pendingBannerWork = work
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.55, execute: work)
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { false }

    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        showMainWindow()
        return true
    }

    func windowShouldClose(_ sender: NSWindow) -> Bool {
        if sender.styleMask.contains(.fullScreen) {
            NSApp.hide(nil)
        } else {
            sender.orderOut(nil)
        }
        return false
    }

    private func handleWindowAction(_ action: String) {
        switch action {
        case "startWindowDrag":
            if let event = NSApp.currentEvent {
                window.performDrag(with: event)
            }
        case "toggleZoom":
            window.performZoom(nil)
        case "toggleMiniPlayer":
            toggleMiniPlayer()
        case "toggleThemeTemporary":
            toggleStudioThemeTemporary()
        case "openShortcutsApp":
            if let url = URL(string: "shortcuts://") {
                NSWorkspace.shared.open(url)
            }
        case "openIconPicker":
            openAppIconPicker()
        case "goBack":
            goBack()
        case "goForward":
            goForward()
        default:
            break
        }
    }

    @objc func showMainWindow() {
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
    }

    @objc func toggleMiniPlayer() {
        if miniPlayer.isVisible {
            miniPlayer.orderOut(nil)
        } else {
            let activeAccent = dynamicColorEnabled ? bridge.accent : .fallback
            miniPlayer.update(state: bridge.state, artwork: bridge.artworkImage, accent: activeAccent)
            miniPlayer.orderFrontRegardless()
        }
    }

    private func updateWindowTitle(_ state: TrackState) {
        if state.title.isEmpty {
            window.title = "Yoopla"
        } else if state.artist.isEmpty {
            window.title = state.title
        } else {
            window.title = "\(state.title) — \(state.artist)"
        }
    }

    // MARK: - Tercih geçişleri

    private func applyStudioThemeState(_ enabled: Bool) {
        bridge.themeEnabled = enabled
        themeMenuItem?.state = enabled ? .on : .off
        if !enabled {
            setDeckWindowMode(false)
            setWindowVibrancy(false)
            if miniPlayer.isHotlineActive && !(miniPlayer.isVisible && activeSkinId == "sony-walkman") {
                miniPlayer.setHotlineActive(false)
                bridge.toggleHotline(forceOff: true)
            }
        } else if activeSkinId == "liquid-glass" {
            setWindowVibrancy(true)
        }
    }

    private func toggleStudioThemeTemporary() {
        let next = !bridge.themeEnabled
        applyStudioThemeState(next)
        if !next {
            if bridge.state.hasVideoToggle && !bridge.state.isVideo {
                bridge.toggleSongVideo()
            }
            if !bridge.state.drawerOpen {
                bridge.toggleDrawer()
            }
        }
    }

    @objc func toggleSpotifyTheme() {
        let next = !bridge.themeEnabled
        themeEnabled = next
        applyStudioThemeState(next)
    }

    @objc func toggleDynamicColor() {
        dynamicColorEnabled.toggle()
        bridge.dynamicColorEnabled = dynamicColorEnabled
        dynamicColorMenuItem?.state = dynamicColorEnabled ? .on : .off
        let activeAccent = dynamicColorEnabled ? bridge.accent : .fallback
        miniPlayer.update(state: bridge.state, artwork: bridge.artworkImage, accent: activeAccent)
        menuBar.update(state: bridge.state, artwork: bridge.artworkImage, accent: activeAccent)
    }

    @objc func toggleDrawerMode() {
        drawerModeEnabled.toggle()
        bridge.drawerModeEnabled = drawerModeEnabled
        drawerMenuItem?.state = drawerModeEnabled ? .on : .off
    }

    @objc func toggleMenuBar() {
        menuBarEnabled.toggle()
        menuBar.isEnabled = menuBarEnabled
        menuBarMenuItem?.state = menuBarEnabled ? .on : .off
    }

    @objc func toggleNotifications() {
        notificationsEnabled.toggle()
        notificationsMenuItem?.state = notificationsEnabled ? .on : .off
    }

    @objc func toggleGlobalHotkeys() {
        globalHotkeysEnabled.toggle()
        globalHotkeys.isEnabled = globalHotkeysEnabled
        globalHotkeysMenuItem?.state = globalHotkeysEnabled ? .on : .off
    }

    @objc func toggleAutoTimeMode() {
        autoTimeModeEnabled.toggle()
        bridge.autoTimeModeEnabled = autoTimeModeEnabled
        autoTimeModeMenuItem?.state = autoTimeModeEnabled ? .on : .off
    }

    @objc func toggleAutoPlayOnLaunch() {
        autoPlayOnLaunchEnabled.toggle()
        bridge.autoPlayOnLaunchEnabled = autoPlayOnLaunchEnabled
        autoPlayOnLaunchMenuItem?.state = autoPlayOnLaunchEnabled ? .on : .off
    }

    // MARK: - Çalışma, Uyku, Karaoke ve İstatistik Eylemleri

    @objc func activateWorkMode() {
        showMainWindow()
        bridge.runStudioOrQueue("window.__ytmExtras && window.__ytmExtras.activateMoodAndPlay('__work__', 'all');")
    }

    @objc func activateSleepMode() {
        showMainWindow()
        bridge.runStudioOrQueue("window.__ytmExtras && window.__ytmExtras.activateMoodAndPlay('__sleep__');")
    }

    @objc func toggleStrictInstrumental() {
        bridge.runStudioOrQueue("window.__ytmExtras && window.__ytmExtras.toggleStrictInstrumental();")
    }

    @objc func togglePomodoro25() {
        bridge.runStudioOrQueue("window.__ytmExtras && window.__ytmExtras.togglePomodoro(25, 5);")
    }

    @objc func startPomodoro50() {
        bridge.runStudioOrQueue("window.__ytmExtras && window.__ytmExtras.startPomodoro(50, 10, true);")
    }

    @objc func sleepTimer15() { bridge.runStudioOrQueue("window.__ytmExtras && window.__ytmExtras.setSleepTimer(15);") }
    @objc func sleepTimer30() { bridge.runStudioOrQueue("window.__ytmExtras && window.__ytmExtras.setSleepTimer(30);") }
    @objc func sleepTimer45() { bridge.runStudioOrQueue("window.__ytmExtras && window.__ytmExtras.setSleepTimer(45);") }
    @objc func sleepTimer60() { bridge.runStudioOrQueue("window.__ytmExtras && window.__ytmExtras.setSleepTimer(60);") }
    @objc func sleepTimerEndOfTrack() { bridge.runStudioOrQueue("window.__ytmExtras && window.__ytmExtras.setSleepTimer('track');") }
    @objc func sleepTimerCancel() { bridge.runStudioOrQueue("window.__ytmExtras && window.__ytmExtras.setSleepTimer(0);") }

    @objc func toggleImmersiveKaraoke() {
        showMainWindow()
        bridge.runStudioOrQueue("window.__ytmExtras && window.__ytmExtras.toggleImmersive();")
    }

    @objc func openStatsPage() {
        showMainWindow()
        bridge.runStudioOrQueue("window.__ytmExtras && window.__ytmExtras.openStats();")
    }

    @objc func openHistoryPage() {
        showMainWindow()
        bridge.studioOpenHistory()
    }

    @objc func openCreatePlaylist() {
        showMainWindow()
        bridge.runStudioOrQueue("window.__ytmExtras && window.__ytmExtras.openCreatePlaylistModal();")
    }

    @objc func openAutomationGuide() {
        showMainWindow()
        bridge.runStudioOrQueue("window.__ytmExtras && window.__ytmExtras.openAutomationGuide();")
    }

    @objc func openAboutModal() {
        showMainWindow()
        bridge.runStudioOrQueue("window.__ytmExtras && window.__ytmExtras.openAboutModal();")
    }

    private func applyLanguagePreference(_ pref: String) {
        L10n.preference = pref
        buildMainMenu()
        menuBar.refreshLocalization()
        miniPlayer.refreshLocalization()
        iconPicker?.refreshLocalization()
        bridge.setLanguage(L10n.effectiveLang)
    }

    @objc func selectLanguageFromMenu(_ sender: NSMenuItem) {
        guard let pref = sender.representedObject as? String else { return }
        applyLanguagePreference(pref)
    }

    @objc func openAppIconPicker() {
        if iconPicker == nil {
            iconPicker = AppIconPickerPanel()
        }
        iconPicker?.refreshLocalization()
        iconPicker?.syncSelection()
        iconPicker?.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
    }

    @objc func chooseCustomAppIcon() {
        showMainWindow()
        AppIconStore.importCustomImageFromPanel(parent: window)
    }

    @objc func checkForUpdates() {
        UpdateChecker.shared.check(manual: true)
    }

    @objc func selectAppIconFromMenu(_ sender: NSMenuItem) {
        guard let id = sender.representedObject as? String else { return }
        AppIconStore.apply(id: id, persistToBundle: true)
    }

    @objc private func handleAppIconChanged() {
        let activeIconId = AppIconStore.selectedId
        for item in iconMenuItems {
            if let id = item.representedObject as? String {
                item.state = (id == activeIconId) ? .on : .off
            }
        }
    }

    private func setWindowVibrancy(_ enabled: Bool) {
        if enabled {
            window.isOpaque = false
            window.backgroundColor = .clear
            vibrancyView.isHidden = false
            webView.setValue(false, forKey: "drawsBackground")
        } else {
            window.isOpaque = true
            window.backgroundColor = darkBackground
            vibrancyView.isHidden = true
            webView.setValue(true, forKey: "drawsBackground")
        }
    }

    @objc func openSkinGallery() {
        showMainWindow()
        bridge.runStudioOrQueue("window.__ytmSkins && window.__ytmSkins.openGallery();")
    }

    @objc func selectSkinFromMenu(_ sender: NSMenuItem) {
        guard let skinId = sender.representedObject as? String else { return }
        let safeSkin = PlayerBridge.jsStringLiteral(skinId)
        activeSkinId = skinId
        miniPlayer.applySkin(skinId)
        showMainWindow()
        bridge.runStudioOrQueue("window.__ytmSkins && window.__ytmSkins.applySkin(\(safeSkin));")
    }

    @objc func openCustomSkinsFolder() {
        SkinStore.openInFinder()
    }

    private func setDeckWindowMode(_ compact: Bool) {
        guard !window.styleMask.contains(.fullScreen) else { return }
        let cur = window.frame
        if !compact {
            window.minSize = NSSize(width: 820, height: 560)
            isDeckModeActive = false
        }
        let screenFrame = (window.screen ?? NSScreen.main)?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1440, height: 900)

        if compact {
            if !isDeckModeActive && cur.width >= 820 {
                savedExpandedFrame = cur
                defaults.set(NSStringFromRect(cur), forKey: "YTMSavedExpandedFrame")
            }
            isDeckModeActive = true
            window.minSize = NSSize(width: 360, height: 560)
            if cur.width > 460 {
                let targetW: CGFloat = 412
                let targetH: CGFloat = min(max(cur.height, 700), min(840, screenFrame.height))
                // Sağ sütun ekranda yerinde sabit kalsın, soldaki 2 sütun onun içine katlansın
                var targetX = cur.maxX - targetW
                var targetY = cur.maxY - targetH
                targetX = max(screenFrame.minX + 8, min(targetX, screenFrame.maxX - targetW - 8))
                targetY = max(screenFrame.minY + 8, min(targetY, screenFrame.maxY - targetH - 8))
                window.setFrame(NSRect(x: targetX, y: targetY, width: targetW, height: targetH), display: true, animate: true)
            }
        } else {
            if cur.width <= 540 {
                var restored = savedExpandedFrame
                    ?? defaults.string(forKey: "YTMSavedExpandedFrame").map(NSRectFromString)
                    ?? NSRect(x: 0, y: 0, width: 1340, height: 860)
                if restored.width < 820 { restored.size.width = 1340 }
                if restored.height < 560 { restored.size.height = 860 }
                restored.size.width = min(restored.width, screenFrame.width)
                restored.size.height = min(restored.height, screenFrame.height)
                // Sağ üst köşeyi koruyarak sola doğru tekrar aç
                var rx = cur.maxX - restored.width
                var ry = cur.maxY - restored.height
                rx = max(screenFrame.minX, min(rx, screenFrame.maxX - restored.width))
                ry = max(screenFrame.minY, min(ry, screenFrame.maxY - restored.height))
                restored.origin = NSPoint(x: rx, y: ry)
                window.setFrame(restored, display: true, animate: true)
            }
        }
    }

    @objc func collapseColumnsStep() {
        showMainWindow()
        bridge.runStudioOrQueue("window.__ytmStudio && window.__ytmStudio.stepLayout(1);")
    }

    @objc func expandColumnsStep() {
        showMainWindow()
        bridge.runStudioOrQueue("window.__ytmStudio && window.__ytmStudio.stepLayout(-1);")
    }

    @objc func setLayoutFull() { bridge.runStudioOrQueue("window.__ytmStudio && window.__ytmStudio.setLayoutStage('full');") }
    @objc func setLayoutRail() { bridge.runStudioOrQueue("window.__ytmStudio && window.__ytmStudio.setLayoutStage('rail');") }
    @objc func setLayoutNoSidebar() { bridge.runStudioOrQueue("window.__ytmStudio && window.__ytmStudio.setLayoutStage('nosidebar');") }
    @objc func setLayoutDeck() { bridge.runStudioOrQueue("window.__ytmStudio && window.__ytmStudio.setLayoutStage('deck');") }

    // MARK: - Dock menüsü

    func applicationDockMenu(_ sender: NSApplication) -> NSMenu? {
        let menu = NSMenu()
        let s = bridge.state
        if !s.title.isEmpty {
            let item = NSMenuItem(title: s.artist.isEmpty ? s.title : "\(s.title) — \(s.artist)", action: nil, keyEquivalent: "")
            item.isEnabled = false
            menu.addItem(item)
            menu.addItem(.separator())
        }
        menu.addItem(withTitle: s.playing ? L10n.t("Duraklat", "Pause") : L10n.t("Oynat", "Play"), action: #selector(playPause), keyEquivalent: "")
        menu.addItem(withTitle: L10n.t("Sonraki", "Next"), action: #selector(nextTrack), keyEquivalent: "")
        menu.addItem(withTitle: L10n.t("Önceki", "Previous"), action: #selector(previousTrack), keyEquivalent: "")
        menu.addItem(.separator())
        menu.addItem(withTitle: L10n.t("Work (Sözsüz) Başlat", "Start Work (Instrumental)"), action: #selector(activateWorkMode), keyEquivalent: "")
        menu.addItem(withTitle: L10n.t("Pomodoro Başlat / Durdur", "Start / Stop Pomodoro"), action: #selector(togglePomodoro25), keyEquivalent: "")
        menu.addItem(withTitle: L10n.t("Uyku Zamanlayıcısı (30 dk)", "Sleep Timer (30 min)"), action: #selector(sleepTimer30), keyEquivalent: "")
        menu.addItem(.separator())
        menu.addItem(withTitle: miniPlayer.isVisible ? L10n.t("Mini Oynatıcıyı Gizle", "Hide Mini Player") : L10n.t("Mini Oynatıcıyı Göster", "Show Mini Player"), action: #selector(toggleMiniPlayer), keyEquivalent: "")
        return menu
    }

    // MARK: - Oynatma ve görünüm eylemleri

    @objc func playPause() { bridge.playPause() }
    @objc func nextTrack() { bridge.next() }
    @objc func previousTrack() { bridge.previous() }
    @objc func volumeUp() { bridge.changeVolume(by: 10) }
    @objc func volumeDown() { bridge.changeVolume(by: -10) }
    @objc func likeTrack() { bridge.toggleLike() }
    @objc func toggleSongVideo() { bridge.toggleSongVideo() }
    @objc func toggleNowPlayingPanel() { bridge.toggleDrawer() }
    @objc func openLyrics() { bridge.openLyrics() }
    @objc func focusSearch() {
        showMainWindow()
        bridge.focusSearch()
    }

    @objc func goHome() {
        if bridge.themeEnabled { bridge.studioGoHome() } else { webView.load(URLRequest(url: homeURL)) }
    }
    @objc func goBack() {
        if bridge.themeEnabled { bridge.studioGoBack() } else { webView.goBack() }
    }
    @objc func goForward() {
        if bridge.themeEnabled { bridge.studioGoForward() } else { webView.goForward() }
    }
    @objc func reload() { webView.reload() }
    @objc func zoomIn() { webView.pageZoom = min(webView.pageZoom + 0.1, 3) }
    @objc func zoomOut() { webView.pageZoom = max(webView.pageZoom - 0.1, 0.5) }
    @objc func actualSize() { webView.pageZoom = 1 }
    @objc func copyCurrentURL() {
        guard let url = webView.url?.absoluteString else { return }
        NSPasteboard.general.clearContents()
        NSPasteboard.general.setString(url, forType: .string)
    }

    // MARK: - Navigasyon

    func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
        bridge.markNavigationStarted()
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard webView.url?.host?.hasSuffix("music.youtube.com") == true else { return }
        bridge.applyInitialPreferences()
        bridge.setMiniPlayerVisible(miniPlayer.isVisible)
    }

    private func isInternal(_ url: URL) -> Bool {
        guard let scheme = url.scheme?.lowercased() else { return true }
        if scheme == "about" || scheme == "blob" || scheme == "data" { return true }
        guard scheme == "https" || scheme == "http", let host = url.host?.lowercased() else { return false }
        let suffixes = ["youtube.com", "youtu.be", "ytimg.com", "gstatic.com", "googleusercontent.com", "googleapis.com", "googlevideo.com"]
        if suffixes.contains(where: { host == $0 || host.hasSuffix("." + $0) }) { return true }
        if host.hasPrefix("google.") || host.contains(".google.") { return true }
        return false
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = navigationAction.request.url else { return decisionHandler(.allow) }
        let isMainFrame = navigationAction.targetFrame?.isMainFrame ?? true
        if isMainFrame && !isInternal(url) {
            NSWorkspace.shared.open(url)
            return decisionHandler(.cancel)
        }
        decisionHandler(.allow)
    }

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = navigationAction.request.url {
            if isInternal(url) { webView.load(navigationAction.request) } else { NSWorkspace.shared.open(url) }
        }
        return nil
    }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        let alert = NSAlert()
        alert.messageText = message
        alert.addButton(withTitle: L10n.t("Tamam", "OK"))
        alert.beginSheetModal(for: window) { _ in completionHandler() }
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        let alert = NSAlert()
        alert.messageText = message
        alert.addButton(withTitle: L10n.t("Tamam", "OK"))
        alert.addButton(withTitle: L10n.t("Vazgeç", "Cancel"))
        alert.beginSheetModal(for: window) { completionHandler($0 == .alertFirstButtonReturn) }
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        webView.reload()
    }

    // MARK: - Menü çubuğu

    private func buildMainMenu() {
        let main = NSMenu()

        // Uygulama / App
        let appMenu = NSMenu()
        appMenu.addItem(withTitle: L10n.t("Yoopla Hakkında", "About Yoopla"), action: #selector(openAboutModal), keyEquivalent: "")
        appMenu.addItem(withTitle: L10n.t("Güncellemeleri Kontrol Et…", "Check for Updates…"), action: #selector(checkForUpdates), keyEquivalent: "")

        let langSubTitle = L10n.t("Dil / Language", "Language / Dil")
        let langSub = NSMenu(title: langSubTitle)
        let langOptions: [(String, String)] = [
            ("auto", L10n.t("Otomatik (Sistem)", "Automatic (System)")),
            ("en", "English"),
            ("tr", "Türkçe"),
        ]
        let currentPref = L10n.preference
        for (code, label) in langOptions {
            let mi = langSub.addItem(withTitle: label, action: #selector(selectLanguageFromMenu(_:)), keyEquivalent: "")
            mi.representedObject = code
            mi.state = (currentPref == code) ? .on : .off
        }
        let langSubItem = NSMenuItem(title: langSubTitle, action: nil, keyEquivalent: "")
        langSubItem.submenu = langSub
        appMenu.addItem(langSubItem)

        let iconSubTitle = L10n.t("Uygulama İkonu", "App Icon")
        let iconSub = NSMenu(title: iconSubTitle)
        iconSub.addItem(withTitle: L10n.t("İkon Galerisini Aç…", "Choose App Icon…"), action: #selector(openAppIconPicker), keyEquivalent: "")
        iconSub.addItem(withTitle: L10n.t("Özel Görsel Seç…", "Custom Image…"), action: #selector(chooseCustomAppIcon), keyEquivalent: "")
        iconSub.addItem(.separator())
        let activeIconId = AppIconStore.selectedId
        iconMenuItems.removeAll()
        for opt in AppIconStore.options {
            let mi = iconSub.addItem(withTitle: opt.name, action: #selector(selectAppIconFromMenu(_:)), keyEquivalent: "")
            mi.representedObject = opt.id
            mi.image = AppIconStore.menuThumbnail(for: opt.id)
            mi.state = (opt.id == activeIconId) ? .on : .off
            iconMenuItems.append(mi)
        }
        let iconSubItem = NSMenuItem(title: iconSubTitle, action: nil, keyEquivalent: "")
        iconSubItem.submenu = iconSub
        appMenu.addItem(iconSubItem)

        appMenu.addItem(.separator())
        appMenu.addItem(withTitle: L10n.t("Yeni Çalma Listesi…", "New Playlist…"), action: #selector(openCreatePlaylist), keyEquivalent: "n")
        appMenu.addItem(withTitle: L10n.t("macOS Odak & Kısayollar Kurulumu…", "macOS Focus & Shortcuts Setup…"), action: #selector(openAutomationGuide), keyEquivalent: "")
        appMenu.addItem(.separator())
        appMenu.addItem(withTitle: L10n.t("Yoopla'yı Gizle", "Hide Yoopla"), action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        let hideOthers = appMenu.addItem(withTitle: L10n.t("Diğerlerini Gizle", "Hide Others"), action: #selector(NSApplication.hideOtherApplications(_:)), keyEquivalent: "h")
        hideOthers.keyEquivalentModifierMask = [.command, .option]
        appMenu.addItem(withTitle: L10n.t("Tümünü Göster", "Show All"), action: #selector(NSApplication.unhideAllApplications(_:)), keyEquivalent: "")
        appMenu.addItem(.separator())
        appMenu.addItem(withTitle: L10n.t("Yoopla'dan Çık", "Quit Yoopla"), action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        addSubmenu(appMenu, title: "Yoopla", to: main)

        // Düzen / Edit
        let editTitle = L10n.t("Düzen", "Edit")
        let edit = NSMenu(title: editTitle)
        edit.addItem(withTitle: L10n.t("Geri Al", "Undo"), action: Selector(("undo:")), keyEquivalent: "z")
        let redo = edit.addItem(withTitle: L10n.t("Yinele", "Redo"), action: Selector(("redo:")), keyEquivalent: "z")
        redo.keyEquivalentModifierMask = [.command, .shift]
        edit.addItem(.separator())
        edit.addItem(withTitle: L10n.t("Kes", "Cut"), action: #selector(NSText.cut(_:)), keyEquivalent: "x")
        edit.addItem(withTitle: L10n.t("Kopyala", "Copy"), action: #selector(NSText.copy(_:)), keyEquivalent: "c")
        edit.addItem(withTitle: L10n.t("Yapıştır", "Paste"), action: #selector(NSText.paste(_:)), keyEquivalent: "v")
        edit.addItem(withTitle: L10n.t("Tümünü Seç", "Select All"), action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
        edit.addItem(.separator())
        edit.addItem(withTitle: L10n.t("Ara…", "Search…"), action: #selector(focusSearch), keyEquivalent: "k")
        let copyLink = edit.addItem(withTitle: L10n.t("Sayfa Bağlantısını Kopyala", "Copy Page Link"), action: #selector(copyCurrentURL), keyEquivalent: "c")
        copyLink.keyEquivalentModifierMask = [.command, .shift]
        addSubmenu(edit, title: editTitle, to: main)

        // Görünüm / View
        let viewTitle = L10n.t("Görünüm", "View")
        let view = NSMenu(title: viewTitle)
        let home = view.addItem(withTitle: L10n.t("Ana Sayfa", "Home"), action: #selector(goHome), keyEquivalent: "h")
        home.keyEquivalentModifierMask = [.command, .shift]
        view.addItem(withTitle: L10n.t("İstatistikler & Haftalık Özet", "Stats & Weekly Summary"), action: #selector(openStatsPage), keyEquivalent: "i")
        view.addItem(withTitle: L10n.t("Dinleme Geçmişi", "Listening History"), action: #selector(openHistoryPage), keyEquivalent: "y")
        view.addItem(withTitle: L10n.t("Geri", "Back"), action: #selector(goBack), keyEquivalent: "[")
        view.addItem(withTitle: L10n.t("İleri", "Forward"), action: #selector(goForward), keyEquivalent: "]")
        view.addItem(withTitle: L10n.t("Yenile", "Reload"), action: #selector(reload), keyEquivalent: "r")
        view.addItem(.separator())

        let karaokeItem = view.addItem(withTitle: L10n.t("Tam Ekran Şu An Çalıyor (Karaoke)", "Full-Screen Now Playing (Karaoke)"), action: #selector(toggleImmersiveKaraoke), keyEquivalent: "f")
        karaokeItem.keyEquivalentModifierMask = [.command, .shift]
        let qItem = view.addItem(withTitle: L10n.t("Şu An Çalıyor Yan Paneli", "Now Playing Side Panel"), action: #selector(toggleNowPlayingPanel), keyEquivalent: "q")
        qItem.keyEquivalentModifierMask = [.command, .shift]
        let lyrItem = view.addItem(withTitle: L10n.t("Şarkı Sözleri", "Lyrics"), action: #selector(openLyrics), keyEquivalent: "l")
        lyrItem.keyEquivalentModifierMask = [.command, .shift]
        let miniItem = view.addItem(withTitle: L10n.t("Mini Oynatıcı", "Mini Player"), action: #selector(toggleMiniPlayer), keyEquivalent: "m")
        miniItem.keyEquivalentModifierMask = [.command, .shift]

        let layoutTitle = L10n.t("Sütun Düzeni (Kademeli)", "Column Layout (Stepped)")
        let layoutSub = NSMenu(title: layoutTitle)
        layoutSub.addItem(withTitle: L10n.t("Sol Sütunları Daralt (Bir Kademe)", "Collapse Left Columns (One Step)"), action: #selector(collapseColumnsStep), keyEquivalent: "b")
        let expStep = layoutSub.addItem(withTitle: L10n.t("Sol Sütunları Genişlet (Bir Kademe)", "Expand Left Columns (One Step)"), action: #selector(expandColumnsStep), keyEquivalent: "b")
        expStep.keyEquivalentModifierMask = [.command, .shift]
        layoutSub.addItem(.separator())
        let st1 = layoutSub.addItem(withTitle: L10n.t("1. Tam Görünüm (3 Sütun)", "1. Full View (3 Columns)"), action: #selector(setLayoutFull), keyEquivalent: "1")
        st1.keyEquivalentModifierMask = [.command, .control]
        let st2 = layoutSub.addItem(withTitle: L10n.t("2. Dar İkon Çubuğu", "2. Slim Icon Rail"), action: #selector(setLayoutRail), keyEquivalent: "2")
        st2.keyEquivalentModifierMask = [.command, .control]
        let st3 = layoutSub.addItem(withTitle: L10n.t("3. Sol Sütun Gizli (Katalog + Oynatıcı)", "3. Sidebar Hidden (Catalog + Player)"), action: #selector(setLayoutNoSidebar), keyEquivalent: "3")
        st3.keyEquivalentModifierMask = [.command, .control]
        let st4 = layoutSub.addItem(withTitle: L10n.t("4. Saf Deck / iPod Modu (Soldaki 2 Sütun Gizli)", "4. Pure Deck / iPod Mode (Left 2 Columns Hidden)"), action: #selector(setLayoutDeck), keyEquivalent: "4")
        st4.keyEquivalentModifierMask = [.command, .control]
        let layoutSubItem = NSMenuItem(title: layoutTitle, action: nil, keyEquivalent: "")
        layoutSubItem.submenu = layoutSub
        view.addItem(layoutSubItem)
        view.addItem(.separator())

        let skinGalleryItem = view.addItem(withTitle: L10n.t("Skin Galerisi…", "Skin Gallery…"), action: #selector(openSkinGallery), keyEquivalent: "k")
        skinGalleryItem.keyEquivalentModifierMask = [.command, .shift]

        let skinSub = NSMenu(title: L10n.t("Skin Seç", "Select Skin"))
        let presets: [(String, String)] = [
            ("studio-dark", L10n.t("Studio OLED (Varsayılan)", "Studio OLED (Default)")),
            ("liquid-glass", L10n.t("macOS Liquid Glass (Yarı Saydam Cam)", "macOS Liquid Glass (Translucent Glass)")),
            ("retro-winamp", "Retro Winamp 2.91 (1999 LED)"),
            ("ipod-classic", "iPod Classic (Click Wheel)"),
            ("sony-walkman", L10n.t("Sony Walkman TPS-L2 (1979 Kaset + HOTLINE)", "Sony Walkman TPS-L2 (1979 Cassette + HOTLINE)")),
            ("analog-deck", "Analog Tape & VU Hi-Fi Deck"),
            ("vinyl-lounge", L10n.t("Vinyl Lounge (33⅓ Dönen Plak)", "Vinyl Lounge (33⅓ Spinning Vinyl)")),
            ("spotify-classic", "Spotify Midnight Green"),
            ("cyber-neon", "Cyber Synthwave"),
            ("warm-daylight", L10n.t("Warm Daylight (Açık Kağıt)", "Warm Daylight (Light Paper)")),
        ]
        for (sid, label) in presets {
            let mi = skinSub.addItem(withTitle: label, action: #selector(selectSkinFromMenu(_:)), keyEquivalent: "")
            mi.representedObject = sid
        }
        skinSub.addItem(.separator())
        skinSub.addItem(withTitle: L10n.t("Özel Skin Klasörünü Aç…", "Open Custom Skins Folder…"), action: #selector(openCustomSkinsFolder), keyEquivalent: "")
        let skinSubItem = NSMenuItem(title: L10n.t("Hızlı Skin Seç", "Quick Skin Select"), action: nil, keyEquivalent: "")
        skinSubItem.submenu = skinSub
        view.addItem(skinSubItem)
        view.addItem(.separator())

        let themeItem = view.addItem(withTitle: L10n.t("Özel Arayüz", "Custom Interface"), action: #selector(toggleSpotifyTheme), keyEquivalent: "")
        themeItem.state = themeEnabled ? .on : .off
        themeMenuItem = themeItem

        let dynItem = view.addItem(withTitle: L10n.t("Kapaktan Dinamik Renk", "Dynamic Color from Artwork"), action: #selector(toggleDynamicColor), keyEquivalent: "")
        dynItem.state = dynamicColorEnabled ? .on : .off
        dynamicColorMenuItem = dynItem

        let notifItem = view.addItem(withTitle: L10n.t("Şarkı Değişince Bildirim Göster", "Show Track Change Notifications"), action: #selector(toggleNotifications), keyEquivalent: "")
        notifItem.state = notificationsEnabled ? .on : .off
        notificationsMenuItem = notifItem

        let mbItem = view.addItem(withTitle: L10n.t("Menü Çubuğunda Göster", "Show in Menu Bar"), action: #selector(toggleMenuBar), keyEquivalent: "")
        mbItem.state = menuBarEnabled ? .on : .off
        menuBarMenuItem = mbItem

        view.addItem(.separator())
        view.addItem(withTitle: L10n.t("Yakınlaştır", "Zoom In"), action: #selector(zoomIn), keyEquivalent: "+")
        view.addItem(withTitle: L10n.t("Uzaklaştır", "Zoom Out"), action: #selector(zoomOut), keyEquivalent: "-")
        view.addItem(withTitle: L10n.t("Gerçek Boyut", "Actual Size"), action: #selector(actualSize), keyEquivalent: "0")
        view.addItem(.separator())
        let fs = view.addItem(withTitle: L10n.t("Pencereyi Tam Ekran Yap", "Enter Full Screen"), action: #selector(NSWindow.toggleFullScreen(_:)), keyEquivalent: "f")
        fs.keyEquivalentModifierMask = [.command, .control]
        addSubmenu(view, title: viewTitle, to: main)

        // Çalışma & Uyku / Work & Sleep
        let focusTitle = L10n.t("Çalışma & Uyku", "Work & Sleep")
        let focusMenu = NSMenu(title: focusTitle)
        let workItem = focusMenu.addItem(withTitle: L10n.t("Work (Sözsüz) Modunu Başlat", "Start Work (Instrumental) Mode"), action: #selector(activateWorkMode), keyEquivalent: "1")
        workItem.keyEquivalentModifierMask = [.command, .option]
        let sleepItem = focusMenu.addItem(withTitle: L10n.t("Sleep (Uyku) Modunu Başlat", "Start Sleep Mode"), action: #selector(activateSleepMode), keyEquivalent: "2")
        sleepItem.keyEquivalentModifierMask = [.command, .option]
        focusMenu.addItem(withTitle: L10n.t("Sadece Sözsüz Filtresini Aç / Kapat", "Toggle Instrumental-Only Filter"), action: #selector(toggleStrictInstrumental), keyEquivalent: "")
        let autoItem = focusMenu.addItem(withTitle: L10n.t("Saate Göre Otomatik Mod (09–18 Work / 23+ Sleep)", "Auto Time Mode (09–18 Work / 23+ Sleep)"), action: #selector(toggleAutoTimeMode), keyEquivalent: "")
        autoItem.state = autoTimeModeEnabled ? .on : .off
        autoTimeModeMenuItem = autoItem
        focusMenu.addItem(.separator())

        let pomo25 = focusMenu.addItem(withTitle: L10n.t("Pomodoro Başlat / Durdur (25 dk Odak / 5 dk Mola)", "Start / Stop Pomodoro (25m Focus / 5m Break)"), action: #selector(togglePomodoro25), keyEquivalent: "p")
        pomo25.keyEquivalentModifierMask = [.command, .shift]
        focusMenu.addItem(withTitle: L10n.t("Derin Odak Pomodoro (50 dk Odak / 10 dk Mola)", "Deep Focus Pomodoro (50m Focus / 10m Break)"), action: #selector(startPomodoro50), keyEquivalent: "")
        focusMenu.addItem(.separator())

        let sleepTimerTitle = L10n.t("Uyku Zamanlayıcısı", "Sleep Timer")
        let sleepSub = NSMenu(title: sleepTimerTitle)
        sleepSub.addItem(withTitle: L10n.t("15 Dakika Sonra Durdur", "Stop After 15 Minutes"), action: #selector(sleepTimer15), keyEquivalent: "")
        sleepSub.addItem(withTitle: L10n.t("30 Dakika Sonra Durdur", "Stop After 30 Minutes"), action: #selector(sleepTimer30), keyEquivalent: "")
        sleepSub.addItem(withTitle: L10n.t("45 Dakika Sonra Durdur", "Stop After 45 Minutes"), action: #selector(sleepTimer45), keyEquivalent: "")
        sleepSub.addItem(withTitle: L10n.t("60 Dakika Sonra Durdur", "Stop After 60 Minutes"), action: #selector(sleepTimer60), keyEquivalent: "")
        sleepSub.addItem(withTitle: L10n.t("Şarkı Bitince Durdur", "Stop at End of Track"), action: #selector(sleepTimerEndOfTrack), keyEquivalent: "")
        sleepSub.addItem(.separator())
        sleepSub.addItem(withTitle: L10n.t("Zamanlayıcıyı İptal Et", "Cancel Sleep Timer"), action: #selector(sleepTimerCancel), keyEquivalent: "")
        let sleepSubItem = NSMenuItem(title: sleepTimerTitle, action: nil, keyEquivalent: "")
        sleepSubItem.submenu = sleepSub
        focusMenu.addItem(sleepSubItem)
        focusMenu.addItem(.separator())
        focusMenu.addItem(withTitle: L10n.t("macOS Odak & Kısayollar Kurulumu…", "macOS Focus & Shortcuts Setup…"), action: #selector(openAutomationGuide), keyEquivalent: "")
        addSubmenu(focusMenu, title: focusTitle, to: main)

        // Oynatma / Playback
        let controlsTitle = L10n.t("Oynatma", "Playback")
        let controls = NSMenu(title: controlsTitle)
        controls.addItem(withTitle: L10n.t("Oynat / Duraklat", "Play / Pause"), action: #selector(playPause), keyEquivalent: "p")
        let nextItem = controls.addItem(withTitle: L10n.t("Sonraki", "Next"), action: #selector(nextTrack), keyEquivalent: arrow(NSRightArrowFunctionKey))
        nextItem.keyEquivalentModifierMask = [.command, .option]
        let prevItem = controls.addItem(withTitle: L10n.t("Önceki", "Previous"), action: #selector(previousTrack), keyEquivalent: arrow(NSLeftArrowFunctionKey))
        prevItem.keyEquivalentModifierMask = [.command, .option]
        controls.addItem(.separator())
        controls.addItem(withTitle: L10n.t("Şarkıyı Beğen", "Like Track"), action: #selector(likeTrack), keyEquivalent: "l")
        let avItem = controls.addItem(withTitle: L10n.t("Şarkı / Video Geçişi", "Toggle Song / Video"), action: #selector(toggleSongVideo), keyEquivalent: "s")
        avItem.keyEquivalentModifierMask = [.command, .shift]
        controls.addItem(.separator())
        let volUp = controls.addItem(withTitle: L10n.t("Sesi Aç", "Volume Up"), action: #selector(volumeUp), keyEquivalent: arrow(NSUpArrowFunctionKey))
        volUp.keyEquivalentModifierMask = [.command, .option]
        let volDown = controls.addItem(withTitle: L10n.t("Sesi Kıs", "Volume Down"), action: #selector(volumeDown), keyEquivalent: arrow(NSDownArrowFunctionKey))
        volDown.keyEquivalentModifierMask = [.command, .option]
        controls.addItem(.separator())
        let hkItem = controls.addItem(withTitle: L10n.t("Arka Plan Genel Kısayolları (⌃⌥⌘ + P/←/→/L/M)", "Global Background Hotkeys (⌃⌥⌘ + P/←/→/L/M)"), action: #selector(toggleGlobalHotkeys), keyEquivalent: "")
        hkItem.state = globalHotkeysEnabled ? .on : .off
        globalHotkeysMenuItem = hkItem
        let autoPlayItem = controls.addItem(withTitle: L10n.t("Açılışta Otomatik Çal (Kaldığın Yerden Devam)", "Auto-Play on Launch (Resume Playback)"), action: #selector(toggleAutoPlayOnLaunch), keyEquivalent: "")
        autoPlayItem.state = autoPlayOnLaunchEnabled ? .on : .off
        autoPlayOnLaunchMenuItem = autoPlayItem
        addSubmenu(controls, title: controlsTitle, to: main)

        // Pencere / Window
        let windowTitle = L10n.t("Pencere", "Window")
        let windowMenu = NSMenu(title: windowTitle)
        windowMenu.addItem(withTitle: L10n.t("Küçült", "Minimize"), action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
        windowMenu.addItem(withTitle: L10n.t("Büyüt", "Zoom"), action: #selector(NSWindow.performZoom(_:)), keyEquivalent: "")
        windowMenu.addItem(withTitle: L10n.t("Kapat", "Close"), action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
        windowMenu.addItem(.separator())
        windowMenu.addItem(withTitle: "Yoopla", action: #selector(showMainWindow), keyEquivalent: "1")
        let miniWin = windowMenu.addItem(withTitle: L10n.t("Mini Oynatıcı", "Mini Player"), action: #selector(toggleMiniPlayer), keyEquivalent: "2")
        miniWin.keyEquivalentModifierMask = [.command]
        addSubmenu(windowMenu, title: windowTitle, to: main)
        NSApp.windowsMenu = windowMenu

        NSApp.mainMenu = main
    }

    private func addSubmenu(_ menu: NSMenu, title: String, to main: NSMenu) {
        let item = NSMenuItem(title: title, action: nil, keyEquivalent: "")
        item.submenu = menu
        main.addItem(item)
    }

    private func arrow(_ key: Int) -> String {
        String(Character(UnicodeScalar(UInt16(key))!))
    }
}
