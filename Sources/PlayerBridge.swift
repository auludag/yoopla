import AppKit
import WebKit
import MediaPlayer

struct TrackState: Equatable {
    var title = ""
    var artist = ""
    var album = ""
    var artwork = ""
    var duration = 0.0
    var position = 0.0
    var playing = false
    var liked = false
    var isVideo = false
    var hasVideoToggle = false
    var drawerOpen = false
}

struct IPodTrackItem: Codable, Equatable {
    let title: String
    let artist: String
    let duration: String
    let videoId: String
    let playlistId: String
    let active: Bool
}

struct IPodPlaylistItem: Codable, Equatable {
    let title: String
    let sub: String
    let browseId: String
    let playlistId: String
    let videoId: String
}

struct IPodSnapshotData: Codable, Equatable {
    var volume: Int = 75
    var repeatMode: String = "NONE"
    var shuffleActive: Bool = false
    var strictInstrumental: Bool = false
    var queueIndex: Int = 0
    var queueTotal: Int = 0
    var hasLyrics: Bool = false
    var queue: [IPodTrackItem] = []
    var playlists: [IPodPlaylistItem] = []
    var history: [IPodTrackItem] = []
}

struct IPodPlaylistDetailData: Codable, Equatable {
    let browseId: String
    let title: String
    let playlistId: String
    let tracks: [IPodTrackItem]
}

struct IPodLyricsData: Codable, Equatable {
    let title: String
    let lines: [String]
}

/// Web sayfası ile yerel macOS bileşenleri (Medya Tuşları, Şu An Çalıyor, Mini Oynatıcı, Menü Çubuğu) arasındaki köprü.
final class PlayerBridge: NSObject, WKScriptMessageHandler {
    weak var webView: WKWebView?

    var onStateChange: ((TrackState) -> Void)?
    var onArtworkChange: ((NSImage?, AccentPalette) -> Void)?
    var onWindowAction: ((String) -> Void)?
    var onCustomBanner: ((String, String, String) -> Void)?
    var onVibrancyChange: ((Bool) -> Void)?
    var onDeckWindowMode: ((Bool) -> Void)?
    var onSkinChange: ((String) -> Void)?
    var onHotlineStateChange: ((Bool) -> Void)?
    var onMiniAudioFrame: ((Double, Double, [Double]) -> Void)?
    var onIPodSnapshot: ((IPodSnapshotData) -> Void)?
    var onIPodPlaylistTracks: ((IPodPlaylistDetailData) -> Void)?
    var onIPodLyrics: ((IPodLyricsData) -> Void)?

    private(set) var state = TrackState()
    private(set) var artworkImage: NSImage?
    private(set) var accent: AccentPalette = .fallback

    var dynamicColorEnabled: Bool = true {
        didSet { pushAccentToWebView() }
    }
    var themeEnabled: Bool = true {
        didSet { applyThemeFlags() }
    }
    var drawerModeEnabled: Bool = true
    var autoTimeModeEnabled: Bool = true {
        didSet { pushAutoTimeMode() }
    }
    var autoPlayOnLaunchEnabled: Bool = true {
        didSet { pushAutoPlayOnLaunch() }
    }
    private var pendingJSQueue: [String] = []
    private var isPageReady = false

    private var lastMessageTime = Date()
    private var artworkURL = ""
    private var pendingArtworkURL = ""
    private var artworkTask: URLSessionDataTask?
    private var mpArtwork: MPMediaItemArtwork?

    func install(into controller: WKUserContentController) {
        controller.add(WeakScriptHandler(self), name: "ytm")

        // 0) Gerçek zamanlı pasif MSE ses analiz kancasını sayfa başlangıcında enjekte et (VU metre & Winamp FFT)
        if let audioTapJS = Self.loadBundleText(named: "audio_tap", ext: "js") {
            controller.addUserScript(WKUserScript(source: audioTapJS, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }

        // 0.5) Dil tercihi ve yerelleştirme motoru (studio_i18n.js)
        let autoPlayInit = autoPlayOnLaunchEnabled ? "true" : "false"
        let langInitJS = "window.__yooplaLang = '\(L10n.effectiveLang)'; window.__yooplaAutoPlayOnLaunch = \(autoPlayInit);"
        controller.addUserScript(WKUserScript(source: langInitJS, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        if let i18nJS = Self.loadBundleText(named: "studio_i18n", ext: "js") {
            controller.addUserScript(WKUserScript(source: i18nJS, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }

        // 1) Studio ve Skin CSS'lerini sayfa başlangıcında enjekte et
        if let studioCSS = Self.loadBundleText(named: "studio", ext: "css") {
            let skinsCSS = Self.loadBundleText(named: "skins", ext: "css") ?? ""
            let combined = studioCSS + "\n" + skinsCSS
            let escaped = Self.jsStringLiteral(combined)
            let cssInjector = """
            (function() {
              if (document.getElementById('ytm-mac-studio-style')) return;
              const style = document.createElement('style');
              style.id = 'ytm-mac-studio-style';
              style.textContent = \(escaped);
              (document.head || document.documentElement).appendChild(style);
            })();
            """
            controller.addUserScript(WKUserScript(source: cssInjector, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }

        // 2) Oynatıcı köprüsü, kimlik doğrulamalı YouTube Music API, Ekstralar, Skin Motoru ve Studio Arayüzü
        controller.addUserScript(WKUserScript(source: Self.bridgeScript, injectionTime: .atDocumentEnd, forMainFrameOnly: true))

        if let apiJS = Self.loadBundleText(named: "ytm_api", ext: "js") {
            controller.addUserScript(WKUserScript(source: apiJS, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        }
        if let extrasJS = Self.loadBundleText(named: "studio_extras", ext: "js") {
            controller.addUserScript(WKUserScript(source: extrasJS, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        }
        if let skinsJS = Self.loadBundleText(named: "studio_skins", ext: "js") {
            controller.addUserScript(WKUserScript(source: skinsJS, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        }
        if let studioJS = Self.loadBundleText(named: "studio_ui", ext: "js") {
            controller.addUserScript(WKUserScript(source: studioJS, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        }

        setupRemoteCommands()
    }

    func markNavigationStarted() {
        isPageReady = false
    }

    func applyInitialPreferences() {
        isPageReady = true
        applyThemeFlags()
        pushAccentToWebView()
        pushAutoTimeMode()
        pushAutoPlayOnLaunch()
        hydrateStats()
        hydrateCustomSkins()

        if !pendingJSQueue.isEmpty {
            let jobs = pendingJSQueue
            pendingJSQueue.removeAll()
            DispatchQueue.main.asyncAfter(deadline: .now() + 1.1) { [weak self] in
                for js in jobs {
                    self?.webView?.evaluateJavaScript(js, completionHandler: nil)
                }
            }
        }
    }

    func runStudioOrQueue(_ js: String) {
        if isPageReady {
            DispatchQueue.main.async { [weak self] in
                self?.webView?.evaluateJavaScript(js, completionHandler: nil)
            }
        } else {
            pendingJSQueue.append(js)
        }
    }

    func setLanguage(_ lang: String) {
        let safeLang = Self.jsStringLiteral(lang)
        runStudioOrQueue("window.__yooplaSetLang && window.__yooplaSetLang(\(safeLang));")
    }

    func pushAutoTimeMode() {
        let flag = autoTimeModeEnabled ? "true" : "false"
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(
                "window.__ytmExtras && window.__ytmExtras.setAutoModeEnabled(\(flag));",
                completionHandler: nil
            )
        }
    }

    func pushAutoPlayOnLaunch() {
        let flag = autoPlayOnLaunchEnabled ? "true" : "false"
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(
                "window.__yooplaAutoPlayOnLaunch = \(flag);",
                completionHandler: nil
            )
        }
    }

    func hydrateStats() {
        let raw = StatsStore.loadJSON()
        let escaped = Self.jsStringLiteral(raw)
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(
                "window.__ytmExtras && window.__ytmExtras.hydrateStats(\(escaped));",
                completionHandler: nil
            )
        }
    }

    func hydrateCustomSkins() {
        DispatchQueue.global(qos: .utility).async { [weak self] in
            let raw = SkinStore.loadCustomSkinsJSON()
            let escaped = Self.jsStringLiteral(raw)
            DispatchQueue.main.async {
                self?.webView?.evaluateJavaScript(
                    "window.__ytmSkins && window.__ytmSkins.setCustomSkins(\(escaped));",
                    completionHandler: nil
                )
            }
        }
    }

    // MARK: - Oynatma ve arayüz komutları

    func playPause() {
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(
                "if (window.__ytmStudio && window.__ytmStudio.playOrResumeSmart) { window.__ytmStudio.playOrResumeSmart(false); } else if (window.__ytm) { window.__ytm.playPause(); }",
                completionHandler: nil
            )
        }
    }
    func play() {
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(
                "if (window.__ytmStudio && window.__ytmStudio.playOrResumeSmart) { window.__ytmStudio.playOrResumeSmart(true); } else if (window.__ytm) { window.__ytm.play(); }",
                completionHandler: nil
            )
        }
    }
    func pause() { run("pause()") }
    func next() {
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(
                "if (document.documentElement.classList.contains('ytm-studio-active') && window.__ytmExtras && window.__ytmExtras.playNextSmart) { window.__ytmExtras.playNextSmart(); } else if (window.__ytm) { window.__ytm.next(); }",
                completionHandler: nil
            )
        }
    }
    func previous() {
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(
                "if (document.documentElement.classList.contains('ytm-studio-active') && window.__ytmExtras && window.__ytmExtras.playPreviousSmart) { window.__ytmExtras.playPreviousSmart(); } else if (window.__ytm) { window.__ytm.previous(); }",
                completionHandler: nil
            )
        }
    }
    func seek(to seconds: Double) { run("seek(\(seconds))") }
    func changeVolume(by delta: Int) { run("volume(\(delta))") }
    func setVolumePercent(_ pct: Int) {
        let clamped = max(0, min(100, pct))
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(
                "window.__ytmAPI && window.__ytmAPI.setVolume(\(clamped));",
                completionHandler: nil
            )
        }
    }
    func toggleHotline(forceOff: Bool = false) {
        let flag = forceOff ? "true" : "false"
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(
                "window.__ytmSkins && window.__ytmSkins.toggleHotline && window.__ytmSkins.toggleHotline(\(flag));",
                completionHandler: nil
            )
        }
    }
    func toggleLike() { run("toggleLike()") }
    func setLiked(_ wantLiked: Bool) {
        if state.liked != wantLiked {
            toggleLike()
        }
    }
    func previousSmart() {
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(
                "if (window.__ytmExtras && window.__ytmExtras.playPreviousSmart) { window.__ytmExtras.playPreviousSmart(); } else if (window.__ytm) { window.__ytm.previous(); }",
                completionHandler: nil
            )
        }
    }
    func nextSmart() {
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(
                "if (window.__ytmExtras && window.__ytmExtras.playNextSmart) { window.__ytmExtras.playNextSmart(); } else if (window.__ytm) { window.__ytm.next(); }",
                completionHandler: nil
            )
        }
    }
    func requestIPodSnapshot() {
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(
                "window.__ytmStudio && window.__ytmStudio.pushIPodSnapshot && window.__ytmStudio.pushIPodSnapshot();",
                completionHandler: nil
            )
        }
    }
    func ipodFetchPlaylist(browseId: String) {
        let safeId = Self.jsStringLiteral(browseId)
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(
                "window.__ytmStudio && window.__ytmStudio.ipodFetchPlaylist && window.__ytmStudio.ipodFetchPlaylist(\(safeId));",
                completionHandler: nil
            )
        }
    }
    func ipodFetchLyrics() {
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(
                "window.__ytmStudio && window.__ytmStudio.ipodFetchLyrics && window.__ytmStudio.ipodFetchLyrics();",
                completionHandler: nil
            )
        }
    }
    func ipodPlayTrack(videoId: String, playlistId: String = "") {
        let safeVid = Self.jsStringLiteral(videoId)
        let safePl = Self.jsStringLiteral(playlistId)
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(
                "window.__ytmStudio && window.__ytmStudio.ipodPlayTrack && window.__ytmStudio.ipodPlayTrack(\(safeVid), \(safePl));",
                completionHandler: nil
            )
        }
    }
    func ipodPlayPlaylist(browseId: String, shuffle: Bool = false) {
        let safeId = Self.jsStringLiteral(browseId)
        let shuf = shuffle ? "true" : "false"
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(
                "window.__ytmStudio && window.__ytmStudio.ipodPlayPlaylist && window.__ytmStudio.ipodPlayPlaylist(\(safeId), \(shuf));",
                completionHandler: nil
            )
        }
    }
    func ipodPlayMood(mood: String, sub: String = "all") {
        let safeM = Self.jsStringLiteral(mood)
        let safeS = Self.jsStringLiteral(sub)
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(
                "window.__ytmStudio && window.__ytmStudio.ipodPlayMood && window.__ytmStudio.ipodPlayMood(\(safeM), \(safeS));",
                completionHandler: nil
            )
        }
    }
    func ipodToggleShuffle() {
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(
                "window.__ytmStudio && window.__ytmStudio.ipodToggleShuffle && window.__ytmStudio.ipodToggleShuffle();",
                completionHandler: nil
            )
        }
    }
    func ipodCycleRepeat() {
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(
                "window.__ytmStudio && window.__ytmStudio.ipodCycleRepeat && window.__ytmStudio.ipodCycleRepeat();",
                completionHandler: nil
            )
        }
    }
    func ipodToggleStrict() {
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(
                "window.__ytmStudio && window.__ytmStudio.ipodToggleStrict && window.__ytmStudio.ipodToggleStrict();",
                completionHandler: nil
            )
        }
    }
    func ipodStartRadio() {
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(
                "window.__ytmStudio && window.__ytmStudio.ipodStartRadio && window.__ytmStudio.ipodStartRadio();",
                completionHandler: nil
            )
        }
    }
    func toggleSongVideo() { run("toggleSongVideo()") }
    func openCurrentArtist() {
        let escaped = Self.jsStringLiteral(state.artist)
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(
                "window.__ytmStudio && window.__ytmStudio.openArtist && window.__ytmStudio.openArtist(\(escaped), '');",
                completionHandler: nil
            )
        }
    }
    func studioOpenHistory() {
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(
                "window.__ytmStudio && window.__ytmStudio.openHistory && window.__ytmStudio.openHistory();",
                completionHandler: nil
            )
        }
    }
    func setMiniPlayerVisible(_ visible: Bool) {
        let flag = visible ? "true" : "false"
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(
                "window.__ytmMiniVisible = \(flag);",
                completionHandler: nil
            )
        }
    }
    func toggleDrawer() {
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(
                "if (document.documentElement.classList.contains('ytm-studio-active')) { window.__ytmStudio && window.__ytmStudio.toggleDrawer(); } else { window.__ytm && window.__ytm.toggleDrawer(); }",
                completionHandler: nil
            )
        }
    }
    func openLyrics() {
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(
                "if (document.documentElement.classList.contains('ytm-studio-active')) { window.__ytmStudio && window.__ytmStudio.openLyrics(); } else { window.__ytm && window.__ytm.openLyrics(); }",
                completionHandler: nil
            )
        }
    }
    func focusSearch() {
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(
                "if (document.documentElement.classList.contains('ytm-studio-active')) { window.__ytmStudio && window.__ytmStudio.openSearch(); } else { window.__ytm && window.__ytm.focusSearch(); }",
                completionHandler: nil
            )
        }
    }
    func studioGoBack() {
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript("window.__ytmStudio && window.__ytmStudio.goBack();", completionHandler: nil)
        }
    }
    func studioGoForward() {
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript("window.__ytmStudio && window.__ytmStudio.goForward();", completionHandler: nil)
        }
    }
    func studioGoHome() {
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript("window.__ytmStudio && window.__ytmStudio.goHome();", completionHandler: nil)
        }
    }

    func applyThemeFlags() {
        let t = themeEnabled ? "true" : "false"
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(
                "window.__ytmStudio && window.__ytmStudio.setEnabled(\(t));",
                completionHandler: nil
            )
        }
    }

    func pushAccentToWebView() {
        let active = dynamicColorEnabled ? accent : .fallback
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(
                "window.__ytmStudio && window.__ytmStudio.setAccent(\(active.r), \(active.g), \(active.b)); window.__ytmSkins && window.__ytmSkins.onAlbumAccent(\(active.r), \(active.g), \(active.b));",
                completionHandler: nil
            )
        }
    }

    private func run(_ call: String) {
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript("window.__ytm && window.__ytm.\(call);", completionHandler: nil)
        }
    }

    private func setupRemoteCommands() {
        let cc = MPRemoteCommandCenter.shared()
        cc.togglePlayPauseCommand.addTarget { [weak self] _ in self?.playPause(); return .success }
        cc.playCommand.addTarget { [weak self] _ in self?.play(); return .success }
        cc.pauseCommand.addTarget { [weak self] _ in self?.pause(); return .success }
        cc.nextTrackCommand.addTarget { [weak self] _ in self?.next(); return .success }
        cc.previousTrackCommand.addTarget { [weak self] _ in self?.previous(); return .success }
        cc.changePlaybackPositionCommand.addTarget { [weak self] event in
            guard let e = event as? MPChangePlaybackPositionCommandEvent else { return .commandFailed }
            self?.seek(to: e.positionTime)
            return .success
        }
    }

    // MARK: - Sayfadan gelen mesajlar

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let d = message.body as? [String: Any] else { return }

        // Pencere/aksiyon olayları (sürükleme, mini oynatıcı, istatistik kaydı, bildirim vb.)
        if let action = d["action"] as? String {
            if action == "saveStats", let payload = d["payload"] as? String {
                StatsStore.saveJSON(payload)
                return
            }
            if action == "notifyBanner" {
                let kicker = d["kicker"] as? String ?? L10n.t("BİLDİRİM", "NOTIFICATION")
                let title = d["title"] as? String ?? ""
                let sub = d["subtitle"] as? String ?? ""
                onCustomBanner?(kicker, title, sub)
                return
            }
            if action == "setWindowVibrancy" {
                let enabled = (d["enabled"] as? NSNumber)?.boolValue ?? false
                onVibrancyChange?(enabled)
                return
            }
            if action == "setDeckWindowMode" {
                let enabled = (d["enabled"] as? NSNumber)?.boolValue ?? false
                onDeckWindowMode?(enabled)
                return
            }
            if action == "openSkinsFolder" {
                SkinStore.openInFinder()
                return
            }
            if action == "rescanCustomSkins" {
                hydrateCustomSkins()
                return
            }
            if action == "hapticTap" {
                NSHapticFeedbackManager.defaultPerformer.perform(.alignment, performanceTime: .now)
                return
            }
            if action == "setSkin" {
                let skin = d["skin"] as? String ?? "studio-dark"
                onSkinChange?(skin)
                return
            }
            if action == "hotlineState" {
                let active = (d["active"] as? NSNumber)?.boolValue ?? false
                onHotlineStateChange?(active)
                return
            }
            if action == "miniAudioFrame" {
                let lDb = (d["lDb"] as? NSNumber)?.doubleValue ?? -48
                let rDb = (d["rDb"] as? NSNumber)?.doubleValue ?? -48
                let bands = (d["bands"] as? [NSNumber])?.map { $0.doubleValue } ?? []
                onMiniAudioFrame?(lDb, rDb, bands)
                return
            }
            if action == "ipodSnapshot", let payload = d["payload"] as? String,
               let data = payload.data(using: .utf8),
               let snap = try? JSONDecoder().decode(IPodSnapshotData.self, from: data) {
                onIPodSnapshot?(snap)
                return
            }
            if action == "ipodPlaylistTracks", let payload = d["payload"] as? String,
               let data = payload.data(using: .utf8),
               let det = try? JSONDecoder().decode(IPodPlaylistDetailData.self, from: data) {
                onIPodPlaylistTracks?(det)
                return
            }
            if action == "ipodLyrics", let payload = d["payload"] as? String,
               let data = payload.data(using: .utf8),
               let lyr = try? JSONDecoder().decode(IPodLyricsData.self, from: data) {
                onIPodLyrics?(lyr)
                return
            }
            if action == "writeAudioDiag", let payload = d["payload"] as? String {
                try? payload.write(toFile: "/tmp/ytm_audio_diag.json", atomically: true, encoding: .utf8)
                return
            }
            if action == "writeUiDiag", let payload = d["payload"] as? String {
                try? payload.write(toFile: "/tmp/ytm_ui_diag.json", atomically: true, encoding: .utf8)
                return
            }
            if action == "writeSubpageAudit", let payload = d["payload"] as? String {
                try? payload.write(toFile: "/tmp/ytm_subpage_audit.json", atomically: true, encoding: .utf8)
                return
            }
            onWindowAction?(action)
            return
        }

        var s = TrackState()
        s.title = d["title"] as? String ?? ""
        s.artist = d["artist"] as? String ?? ""
        s.album = d["album"] as? String ?? ""
        s.artwork = d["artwork"] as? String ?? ""
        s.duration = (d["duration"] as? NSNumber)?.doubleValue ?? 0
        s.position = (d["position"] as? NSNumber)?.doubleValue ?? 0
        s.playing = (d["playing"] as? NSNumber)?.boolValue ?? false
        s.liked = (d["liked"] as? NSNumber)?.boolValue ?? false
        s.isVideo = (d["isVideo"] as? NSNumber)?.boolValue ?? false
        s.hasVideoToggle = (d["hasVideoToggle"] as? NSNumber)?.boolValue ?? false
        s.drawerOpen = (d["drawerOpen"] as? NSNumber)?.boolValue ?? false

        let now = Date()
        let expected = state.position + (state.playing ? now.timeIntervalSince(lastMessageTime) : 0)
        let trackChanged = s.title != state.title || s.artist != state.artist
        let significantForNowPlaying = trackChanged
            || s.playing != state.playing
            || s.artwork != state.artwork
            || abs(s.duration - state.duration) > 0.5
            || abs(s.position - expected) > 1.5

        let changed = s != state
        state = s
        lastMessageTime = now

        if significantForNowPlaying { updateNowPlaying() }
        if changed { onStateChange?(s) }
    }

    private func updateNowPlaying() {
        let center = MPNowPlayingInfoCenter.default()
        guard !state.title.isEmpty else {
            center.nowPlayingInfo = nil
            center.playbackState = .stopped
            return
        }
        var info: [String: Any] = [
            MPMediaItemPropertyTitle: state.title,
            MPMediaItemPropertyArtist: state.artist,
            MPMediaItemPropertyAlbumTitle: state.album,
            MPMediaItemPropertyPlaybackDuration: state.duration,
            MPNowPlayingInfoPropertyElapsedPlaybackTime: state.position,
            MPNowPlayingInfoPropertyPlaybackRate: state.playing ? 1.0 : 0.0,
            MPNowPlayingInfoPropertyMediaType: MPNowPlayingInfoMediaType.audio.rawValue,
        ]
        if let mpArtwork, artworkURL == state.artwork {
            info[MPMediaItemPropertyArtwork] = mpArtwork
        }
        center.nowPlayingInfo = info
        center.playbackState = state.playing ? .playing : .paused

        if state.artwork != artworkURL && state.artwork != pendingArtworkURL {
            loadArtwork(state.artwork)
        }
    }

    private func loadArtwork(_ urlString: String) {
        artworkTask?.cancel()
        artworkTask = nil
        pendingArtworkURL = urlString
        artworkURL = ""
        mpArtwork = nil
        artworkImage = nil
        accent = .fallback
        pushAccentToWebView()
        onArtworkChange?(nil, .fallback)

        guard !urlString.isEmpty else {
            pendingArtworkURL = ""
            return
        }
        // Yüksek çözünürlüklü kapak iste (…=w120-h120 → w600-h600)
        let hiRes = urlString.replacingOccurrences(of: #"w\d+-h\d+"#, with: "w600-h600", options: .regularExpression)
        guard let url = URL(string: hiRes) else {
            pendingArtworkURL = ""
            return
        }

        let task = URLSession.shared.dataTask(with: url) { [weak self] data, _, error in
            guard let self else { return }
            if let error = error as NSError?, error.code == NSURLErrorCancelled {
                return
            }
            guard let data, let image = NSImage(data: data) else {
                DispatchQueue.main.async {
                    if self.pendingArtworkURL == urlString {
                        self.pendingArtworkURL = ""
                        self.artworkTask = nil
                    }
                }
                return
            }
            let palette = AccentExtractor.extract(from: image)
            DispatchQueue.main.async {
                guard self.pendingArtworkURL == urlString else { return }
                self.artworkURL = urlString
                self.pendingArtworkURL = ""
                self.artworkTask = nil
                self.artworkImage = image
                self.accent = palette
                self.mpArtwork = MPMediaItemArtwork(boundsSize: image.size) { _ in image }
                self.updateNowPlaying()
                self.pushAccentToWebView()
                self.onArtworkChange?(image, palette)
            }
        }
        artworkTask = task
        task.resume()
    }

    // MARK: - Yardımcılar

    private static func loadBundleText(named name: String, ext: String) -> String? {
        guard let url = Bundle.main.url(forResource: name, withExtension: ext) else { return nil }
        return try? String(contentsOf: url, encoding: .utf8)
    }

    static func jsStringLiteral(_ s: String) -> String {
        if let data = try? JSONSerialization.data(withJSONObject: [s]),
           let json = String(data: data, encoding: .utf8),
           json.count >= 2 {
            return String(json.dropFirst().dropLast())
        }
        return "\"\""
    }

    // MARK: - Oynatıcı durum & komut betiği

    private static let bridgeScript = #"""
    (function () {
      if (window.__ytm) return;
      const video = () => document.querySelector('video');
      const bar = () => document.querySelector('ytmusic-player-bar');
      const clickSel = (root, sel) => {
        const el = (root || document).querySelector(sel);
        if (el) { el.click(); return true; }
        return false;
      };

      function getLikeState() {
        const b = bar();
        if (!b) return false;
        const likeBtn = b.querySelector('#like-button-renderer .like button, #like-button-renderer yt-button-shape button[aria-pressed], ytmusic-like-button-renderer .like button');
        if (likeBtn) {
          const pressed = likeBtn.getAttribute('aria-pressed');
          if (pressed === 'true') return true;
        }
        const renderer = b.querySelector('ytmusic-like-button-renderer, #like-button-renderer');
        if (renderer && renderer.getAttribute('like-status') === 'LIKE') return true;
        return false;
      }

      function getAVState() {
        const av = document.querySelector('ytmusic-av-toggle');
        if (!av) return { hasToggle: false, isVideo: false };
        const hidden = av.hasAttribute('hidden') || getComputedStyle(av).display === 'none';
        if (hidden) return { hasToggle: false, isVideo: false };
        const videoBtn = av.querySelector('.video-button');
        const isVideo = !!(
          av.getAttribute('playback-mode') === 'OMV_PREFERRED' ||
          (videoBtn && (videoBtn.hasAttribute('aria-pressed') ? videoBtn.getAttribute('aria-pressed') === 'true' : videoBtn.classList.contains('active')))
        );
        return { hasToggle: true, isVideo };
      }

      function isDrawerOpen() {
        const app = document.querySelector('ytmusic-app');
        const layout = document.querySelector('ytmusic-app-layout');
        return !!(
          (app && app.hasAttribute('player-page-open')) ||
          (layout && layout.hasAttribute('player-page-open'))
        );
      }

      function snapshot() {
        const v = video();
        const md = navigator.mediaSession && navigator.mediaSession.metadata;
        let art = '';
        if (md && md.artwork && md.artwork.length) {
          art = md.artwork[md.artwork.length - 1].src || '';
        }
        if (!art) {
          const img = bar() && bar().querySelector('img.image');
          if (img && img.src) art = img.src;
        }
        const av = getAVState();
        return {
          title: md ? (md.title || '') : '',
          artist: md ? (md.artist || '') : '',
          album: md ? (md.album || '') : '',
          artwork: art,
          duration: v && isFinite(v.duration) ? v.duration : 0,
          position: v ? v.currentTime : 0,
          playing: !!(v && !v.paused && !v.ended),
          liked: getLikeState(),
          isVideo: av.isVideo,
          hasVideoToggle: av.hasToggle,
          drawerOpen: isDrawerOpen()
        };
      }

      function send() {
        try { window.webkit.messageHandlers.ytm.postMessage(snapshot()); } catch (e) {}
      }

      window.__ytm = {
        send,
        postAction(action, extra) {
          try {
            window.webkit.messageHandlers.ytm.postMessage(Object.assign({ action }, extra || {}));
          } catch (e) {}
        },
        playPause() {
          if (clickSel(bar(), '#play-pause-button')) return;
          const v = video(); if (v) { v.paused ? v.play() : v.pause(); }
        },
        play() { const v = video(); if (v && v.paused) this.playPause(); },
        pause() { const v = video(); if (v && !v.paused) this.playPause(); },
        next() { clickSel(bar(), '.next-button'); },
        previous() { clickSel(bar(), '.previous-button'); },
        seek(t) { const v = video(); if (v) { v.currentTime = t; setTimeout(send, 80); } },
        volume(d) {
          const p = document.getElementById('movie_player');
          if (p && p.getVolume && p.setVolume) {
            p.setVolume(Math.max(0, Math.min(100, p.getVolume() + d)));
            return;
          }
          const v = video(); if (v) v.volume = Math.max(0, Math.min(1, v.volume + d / 100));
        },
        toggleLike() {
          const b = bar();
          if (!b) return;
          const btn = b.querySelector('ytmusic-like-button-renderer .like button, #like-button-renderer .like button');
          if (btn) { btn.click(); setTimeout(send, 200); }
        },
        toggleSongVideo() {
          const av = document.querySelector('ytmusic-av-toggle');
          if (!av) return;
          const st = getAVState();
          const target = av.querySelector(st.isVideo ? '.song-button' : '.video-button');
          if (target) {
            target.click();
            setTimeout(send, 250);
          } else {
            const btn = av.querySelector('button');
            if (btn) { btn.click(); setTimeout(send, 250); }
          }
        },
        toggleDrawer() {
          clickSel(bar(), '.toggle-player-page-button');
          setTimeout(send, 250);
        },
        openLyrics() {
          if (!isDrawerOpen()) {
            clickSel(bar(), '.toggle-player-page-button');
          }
          setTimeout(() => {
            const tabs = Array.from(document.querySelectorAll('ytmusic-player-page tp-yt-paper-tab'));
            if (tabs.length >= 2 && !tabs[1].hasAttribute('disabled')) {
              tabs[1].click();
            }
            send();
          }, 260);
        },
        focusSearch() {
          const box = document.querySelector('ytmusic-search-box');
          if (!box) return;
          const input = box.querySelector('input');
          if (box.click) box.click();
          if (input) {
            input.focus();
            input.select();
          }
        }
      };

      ['play', 'pause', 'seeked', 'loadedmetadata', 'ended'].forEach(ev =>
        document.addEventListener(ev, () => setTimeout(send, 120), true));
      document.addEventListener('click', () => setTimeout(send, 180), true);
      setInterval(send, 900);
    })();
    """#
}

/// WKUserContentController betik işleyicisini güçlü tutar; döngüyü kırmak için zayıf sarmalayıcı.
private final class WeakScriptHandler: NSObject, WKScriptMessageHandler {
    weak var target: WKScriptMessageHandler?
    init(_ target: WKScriptMessageHandler) { self.target = target }
    func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage) {
        target?.userContentController(c, didReceive: message)
    }
}
