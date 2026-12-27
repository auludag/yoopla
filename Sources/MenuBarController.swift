import AppKit

/// macOS üst menü çubuğunda çalan şarkıyı ve tıklanınca açılan hızlı kontrol panelini yönetir.
final class MenuBarController: NSObject {
    private let bridge: PlayerBridge
    private let onShowMain: () -> Void
    private let onToggleMini: () -> Void

    private var statusItem: NSStatusItem?
    private let popover = NSPopover()
    private let popoverVC: MenuBarPopoverViewController
    private var lastStatusPlaying: Bool?
    private var lastStatusTitle: String?

    var isEnabled: Bool = true {
        didSet { updateVisibility() }
    }

    init(bridge: PlayerBridge, onShowMain: @escaping () -> Void, onToggleMini: @escaping () -> Void) {
        self.bridge = bridge
        self.onShowMain = onShowMain
        self.onToggleMini = onToggleMini
        self.popoverVC = MenuBarPopoverViewController(
            bridge: bridge,
            onShowMain: onShowMain,
            onToggleMini: onToggleMini
        )
        super.init()

        popover.contentViewController = popoverVC
        popover.contentSize = NSSize(width: 304, height: 186)
        popover.behavior = .transient
        popover.appearance = NSAppearance(named: .darkAqua)

        updateVisibility()
    }

    private func updateVisibility() {
        if isEnabled {
            if statusItem == nil {
                let item = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
                if let button = item.button {
                    button.imagePosition = .imageLeading
                    button.target = self
                    button.action = #selector(togglePopover(_:))
                    let cfg = NSImage.SymbolConfiguration(pointSize: 13, weight: .semibold)
                    button.image = NSImage(systemSymbolName: "music.note", accessibilityDescription: "Yoopla")?
                        .withSymbolConfiguration(cfg)
                }
                statusItem = item
            }
        } else {
            popover.performClose(nil)
            if let item = statusItem {
                NSStatusBar.system.removeStatusItem(item)
                statusItem = nil
                lastStatusPlaying = nil
                lastStatusTitle = nil
            }
        }
    }

    func update(state: TrackState, artwork: NSImage?, accent: AccentPalette) {
        if let button = statusItem?.button {
            if lastStatusPlaying != state.playing {
                lastStatusPlaying = state.playing
                let symbol = state.playing ? "waveform" : "music.note"
                let cfg = NSImage.SymbolConfiguration(pointSize: 13, weight: .semibold)
                button.image = NSImage(systemSymbolName: symbol, accessibilityDescription: "Yoopla")?
                    .withSymbolConfiguration(cfg)
            }

            if lastStatusTitle != state.title {
                lastStatusTitle = state.title
                if state.title.isEmpty {
                    button.title = ""
                } else {
                    let maxLen = 24
                    let clipped = state.title.count > maxLen
                        ? String(state.title.prefix(maxLen - 1)) + "…"
                        : state.title
                    button.title = " " + clipped
                }
            }
        }
        popoverVC.cacheUpdate(state: state, artwork: artwork, accent: accent, applyIfVisible: popover.isShown)
    }

    func refreshLocalization() {
        popoverVC.refreshLocalization()
    }

    @objc private func togglePopover(_ sender: Any?) {
        guard let button = statusItem?.button else { return }
        if popover.isShown {
            popover.performClose(sender)
        } else {
            popoverVC.flushCachedUpdate()
            popover.show(relativeTo: button.bounds, of: button, preferredEdge: .minY)
            popover.contentViewController?.view.window?.makeKey()
        }
    }
}

private final class MenuBarPopoverViewController: NSViewController {
    private let bridge: PlayerBridge
    private let onShowMain: () -> Void
    private let onToggleMini: () -> Void

    private let artView = NSImageView()
    private let titleLabel = NSTextField(labelWithString: "Yoopla")
    private let artistLabel = NSTextField(labelWithString: L10n.t("Henüz bir şarkı çalmıyor", "Not playing"))
    private let elapsedLabel = NSTextField(labelWithString: "0:00")
    private let durationLabel = NSTextField(labelWithString: "0:00")
    private let progressBar = InteractiveProgressBar()
    private let prevBtn = NSButton()
    private let playBtn = NSButton()
    private let nextBtn = NSButton()
    private let likeBtn = NSButton()
    private let avBtn = NSButton()
    private var miniBtn: NSButton?
    private var showBtn: NSButton?

    private var currentDuration: Double = 0
    private var cachedUpdate: (TrackState, NSImage?, AccentPalette)?

    init(bridge: PlayerBridge, onShowMain: @escaping () -> Void, onToggleMini: @escaping () -> Void) {
        self.bridge = bridge
        self.onShowMain = onShowMain
        self.onToggleMini = onToggleMini
        super.init(nibName: nil, bundle: nil)
    }

    required init?(coder: NSCoder) { fatalError() }

    override func loadView() {
        let root = NSView(frame: NSRect(x: 0, y: 0, width: 304, height: 186))
        root.wantsLayer = true
        self.view = root

        artView.frame = NSRect(x: 16, y: 114, width: 56, height: 56)
        artView.imageScaling = .scaleProportionallyUpOrDown
        artView.wantsLayer = true
        artView.layer?.cornerRadius = 8
        artView.layer?.masksToBounds = true
        artView.layer?.backgroundColor = NSColor.white.withAlphaComponent(0.08).cgColor
        artView.image = NSImage(systemSymbolName: "music.note", accessibilityDescription: nil)
        artView.contentTintColor = .secondaryLabelColor
        root.addSubview(artView)

        titleLabel.frame = NSRect(x: 84, y: 142, width: 204, height: 20)
        titleLabel.font = .systemFont(ofSize: 14, weight: .semibold)
        titleLabel.textColor = .white
        titleLabel.lineBreakMode = .byTruncatingTail
        root.addSubview(titleLabel)

        artistLabel.frame = NSRect(x: 84, y: 122, width: 204, height: 17)
        artistLabel.font = .systemFont(ofSize: 12, weight: .regular)
        artistLabel.textColor = NSColor.white.withAlphaComponent(0.65)
        artistLabel.lineBreakMode = .byTruncatingTail
        root.addSubview(artistLabel)

        progressBar.frame = NSRect(x: 16, y: 92, width: 272, height: 12)
        progressBar.onSeek = { [weak self] frac in
            guard let self, self.currentDuration > 0 else { return }
            self.bridge.seek(to: frac * self.currentDuration)
        }
        root.addSubview(progressBar)

        elapsedLabel.frame = NSRect(x: 16, y: 78, width: 60, height: 14)
        elapsedLabel.font = .monospacedDigitSystemFont(ofSize: 10.5, weight: .regular)
        elapsedLabel.textColor = NSColor.white.withAlphaComponent(0.5)
        root.addSubview(elapsedLabel)

        durationLabel.frame = NSRect(x: 228, y: 78, width: 60, height: 14)
        durationLabel.alignment = .right
        durationLabel.font = .monospacedDigitSystemFont(ofSize: 10.5, weight: .regular)
        durationLabel.textColor = NSColor.white.withAlphaComponent(0.5)
        root.addSubview(durationLabel)

        configureBtn(likeBtn, symbol: "hand.thumbsup", size: 14, frame: NSRect(x: 24, y: 44, width: 32, height: 32), action: #selector(didLike))
        configureBtn(prevBtn, symbol: "backward.fill", size: 16, frame: NSRect(x: 92, y: 44, width: 32, height: 32), action: #selector(didPrev))
        configureBtn(playBtn, symbol: "play.fill", size: 18, frame: NSRect(x: 134, y: 42, width: 36, height: 36), action: #selector(didPlayPause))
        configureBtn(nextBtn, symbol: "forward.fill", size: 16, frame: NSRect(x: 180, y: 44, width: 32, height: 32), action: #selector(didNext))
        configureBtn(avBtn, symbol: "tv", size: 14, frame: NSRect(x: 248, y: 44, width: 32, height: 32), action: #selector(didToggleAV))

        playBtn.wantsLayer = true
        playBtn.layer?.cornerRadius = 18
        playBtn.layer?.backgroundColor = NSColor.white.cgColor
        playBtn.contentTintColor = .black

        [likeBtn, prevBtn, playBtn, nextBtn, avBtn].forEach { root.addSubview($0) }

        let sep = NSBox(frame: NSRect(x: 16, y: 36, width: 272, height: 1))
        sep.boxType = .separator
        root.addSubview(sep)

        let mini = makeFooterBtn(L10n.t("Mini Oynatıcı", "Mini Player"), frame: NSRect(x: 16, y: 8, width: 124, height: 22), action: #selector(didToggleMini))
        let show = makeFooterBtn(L10n.t("Pencereyi Aç", "Show Window"), frame: NSRect(x: 164, y: 8, width: 124, height: 22), action: #selector(didShowMain))
        miniBtn = mini
        showBtn = show
        root.addSubview(mini)
        root.addSubview(show)
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        flushCachedUpdate()
    }

    override func viewWillAppear() {
        super.viewWillAppear()
        flushCachedUpdate()
    }

    private func configureBtn(_ b: NSButton, symbol: String, size: CGFloat, frame: NSRect, action: Selector) {
        b.frame = frame
        b.isBordered = false
        b.imagePosition = .imageOnly
        b.target = self
        b.action = action
        let cfg = NSImage.SymbolConfiguration(pointSize: size, weight: .semibold)
        b.image = NSImage(systemSymbolName: symbol, accessibilityDescription: nil)?.withSymbolConfiguration(cfg)
        b.contentTintColor = NSColor.white.withAlphaComponent(0.88)
    }

    private func makeFooterBtn(_ title: String, frame: NSRect, action: Selector) -> NSButton {
        let b = NSButton(title: title, target: self, action: action)
        b.frame = frame
        b.bezelStyle = .rounded
        b.controlSize = .small
        b.font = .systemFont(ofSize: 11.5, weight: .medium)
        return b
    }

    func refreshLocalization() {
        miniBtn?.title = L10n.t("Mini Oynatıcı", "Mini Player")
        showBtn?.title = L10n.t("Pencereyi Aç", "Show Window")
        if isViewLoaded {
            if let (state, artwork, accent) = cachedUpdate {
                applyUpdate(state: state, artwork: artwork, accent: accent)
            } else {
                artistLabel.stringValue = L10n.t("Henüz bir şarkı çalmıyor", "Not playing")
            }
        }
    }

    func cacheUpdate(state: TrackState, artwork: NSImage?, accent: AccentPalette, applyIfVisible: Bool) {
        cachedUpdate = (state, artwork, accent)
        guard applyIfVisible, isViewLoaded else { return }
        applyUpdate(state: state, artwork: artwork, accent: accent)
    }

    func flushCachedUpdate() {
        guard isViewLoaded, let (state, artwork, accent) = cachedUpdate else { return }
        applyUpdate(state: state, artwork: artwork, accent: accent)
    }

    private func applyUpdate(state: TrackState, artwork: NSImage?, accent: AccentPalette) {
        titleLabel.stringValue = state.title.isEmpty ? "Yoopla" : state.title
        artistLabel.stringValue = state.artist.isEmpty ? L10n.t("Henüz bir şarkı çalmıyor", "Not playing") : state.artist
        currentDuration = state.duration
        progressBar.progress = state.duration > 0 ? state.position / state.duration : 0
        progressBar.accentColor = accent.color
        elapsedLabel.stringValue = Self.fmt(state.position)
        durationLabel.stringValue = Self.fmt(state.duration)

        if let artwork {
            artView.image = artwork
            artView.contentTintColor = nil
        } else {
            artView.image = NSImage(systemSymbolName: "music.note", accessibilityDescription: nil)
            artView.contentTintColor = .secondaryLabelColor
        }

        let pCfg = NSImage.SymbolConfiguration(pointSize: 16, weight: .bold)
        playBtn.image = NSImage(systemSymbolName: state.playing ? "pause.fill" : "play.fill", accessibilityDescription: nil)?
            .withSymbolConfiguration(pCfg)

        let lCfg = NSImage.SymbolConfiguration(pointSize: 14, weight: .semibold)
        likeBtn.image = NSImage(systemSymbolName: state.liked ? "hand.thumbsup.fill" : "hand.thumbsup", accessibilityDescription: nil)?
            .withSymbolConfiguration(lCfg)
        likeBtn.contentTintColor = state.liked ? accent.color : NSColor.white.withAlphaComponent(0.75)

        avBtn.isHidden = !state.hasVideoToggle
        let avCfg = NSImage.SymbolConfiguration(pointSize: 14, weight: .semibold)
        avBtn.image = NSImage(systemSymbolName: state.isVideo ? "tv.fill" : "music.note", accessibilityDescription: nil)?
            .withSymbolConfiguration(avCfg)
        avBtn.contentTintColor = state.isVideo ? accent.color : NSColor.white.withAlphaComponent(0.75)
    }

    private static func fmt(_ seconds: Double) -> String {
        guard seconds.isFinite && seconds > 0 else { return "0:00" }
        let s = Int(seconds)
        return String(format: "%d:%02d", s / 60, s % 60)
    }

    @objc private func didPlayPause() { bridge.playPause() }
    @objc private func didPrev() { bridge.previous() }
    @objc private func didNext() { bridge.next() }
    @objc private func didLike() { bridge.toggleLike() }
    @objc private func didToggleAV() { bridge.toggleSongVideo() }
    @objc private func didShowMain() { onShowMain() }
    @objc private func didToggleMini() { onToggleMini() }
}
