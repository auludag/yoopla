import AppKit

/// Şarkı değişiminde ve Pomodoro / Uyku Zamanlayıcısı geçişlerinde ekranın sağ üstünde
/// kapak resmiyle kayarak beliren yerel macOS buzlu cam bildirim başlığı.
final class TrackNotificationBanner: NSPanel {
    private let onClickBanner: () -> Void

    private let tintView = NSView()
    private let artView = NSImageView()
    private let kickerLabel = NSTextField(labelWithString: L10n.t("ŞU AN ÇALIYOR", "NOW PLAYING"))
    private let titleLabel = NSTextField(labelWithString: "")
    private let subtitleLabel = NSTextField(labelWithString: "")
    private var dismissWorkItem: DispatchWorkItem?
    private var presentationToken: Int = 0

    init(onClickBanner: @escaping () -> Void) {
        self.onClickBanner = onClickBanner

        super.init(
            contentRect: NSRect(x: 0, y: 0, width: 336, height: 76),
            styleMask: [.borderless, .nonactivatingPanel],
            backing: .buffered,
            defer: false
        )

        isFloatingPanel = true
        level = .statusBar
        collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .transient]
        isOpaque = false
        backgroundColor = .clear
        hasShadow = true
        ignoresMouseEvents = false
        appearance = NSAppearance(named: .darkAqua)

        setupUI()
    }

    override var canBecomeKey: Bool { false }

    private func setupUI() {
        let glass = NSVisualEffectView(frame: NSRect(x: 0, y: 0, width: 336, height: 76))
        glass.material = .hudWindow
        glass.blendingMode = .behindWindow
        glass.state = .active
        glass.wantsLayer = true
        glass.layer?.cornerRadius = 14
        glass.layer?.masksToBounds = true
        glass.layer?.borderWidth = 1
        glass.layer?.borderColor = NSColor.white.withAlphaComponent(0.14).cgColor
        contentView = glass

        tintView.frame = glass.bounds
        tintView.autoresizingMask = [.width, .height]
        tintView.wantsLayer = true
        glass.addSubview(tintView)

        artView.frame = NSRect(x: 12, y: 12, width: 52, height: 52)
        artView.imageScaling = .scaleProportionallyUpOrDown
        artView.wantsLayer = true
        artView.layer?.cornerRadius = 8
        artView.layer?.masksToBounds = true
        artView.layer?.backgroundColor = NSColor.white.withAlphaComponent(0.08).cgColor
        glass.addSubview(artView)

        kickerLabel.frame = NSRect(x: 76, y: 50, width: 246, height: 13)
        kickerLabel.font = .systemFont(ofSize: 10, weight: .bold)
        kickerLabel.textColor = AccentPalette.fallback.color
        glass.addSubview(kickerLabel)

        titleLabel.frame = NSRect(x: 76, y: 30, width: 246, height: 19)
        titleLabel.font = .systemFont(ofSize: 13.5, weight: .semibold)
        titleLabel.textColor = .white
        titleLabel.lineBreakMode = .byTruncatingTail
        glass.addSubview(titleLabel)

        subtitleLabel.frame = NSRect(x: 76, y: 13, width: 246, height: 16)
        subtitleLabel.font = .systemFont(ofSize: 12, weight: .regular)
        subtitleLabel.textColor = NSColor.white.withAlphaComponent(0.68)
        subtitleLabel.lineBreakMode = .byTruncatingTail
        glass.addSubview(subtitleLabel)

        let click = NSClickGestureRecognizer(target: self, action: #selector(handleTap))
        glass.addGestureRecognizer(click)
    }

    func show(kicker: String? = nil, title: String, subtitle: String, artwork: NSImage?, accent: AccentPalette) {
        guard !title.isEmpty else { return }
        dismissWorkItem?.cancel()
        presentationToken &+= 1

        let resolvedKicker = kicker ?? L10n.t("ŞU AN ÇALIYOR", "NOW PLAYING")
        let locale = Locale(identifier: L10n.isTurkish ? "tr_TR" : "en_US")
        kickerLabel.stringValue = resolvedKicker.uppercased(with: locale)
        kickerLabel.textColor = accent.color
        titleLabel.stringValue = title
        subtitleLabel.stringValue = subtitle
        tintView.layer?.backgroundColor = accent.color.withAlphaComponent(0.14).cgColor

        if let artwork {
            artView.image = artwork
            artView.contentTintColor = nil
        } else {
            let cfg = NSImage.SymbolConfiguration(pointSize: 20, weight: .semibold)
            artView.image = NSImage(systemSymbolName: "music.note", accessibilityDescription: nil)?.withSymbolConfiguration(cfg)
            artView.contentTintColor = accent.color
        }

        guard let screen = (NSApp.keyWindow?.screen ?? NSScreen.main ?? NSScreen.screens.first)?.visibleFrame else { return }
        let targetX = screen.maxX - frame.width - 18
        let targetY = screen.maxY - frame.height - 14
        let startX = screen.maxX + 20

        if !isVisible {
            alphaValue = 0
            setFrameOrigin(NSPoint(x: startX, y: targetY))
            orderFrontRegardless()
        }

        NSAnimationContext.runAnimationGroup { ctx in
            ctx.duration = 0.26
            ctx.timingFunction = CAMediaTimingFunction(name: .easeOut)
            self.animator().alphaValue = 1
            self.animator().setFrameOrigin(NSPoint(x: targetX, y: targetY))
        }

        let work = DispatchWorkItem { [weak self] in
            self?.dismiss()
        }
        dismissWorkItem = work
        DispatchQueue.main.asyncAfter(deadline: .now() + 3.6, execute: work)
    }

    func dismiss() {
        dismissWorkItem?.cancel()
        guard isVisible else { return }
        let token = presentationToken
        NSAnimationContext.runAnimationGroup({ ctx in
            ctx.duration = 0.22
            self.animator().alphaValue = 0
        }, completionHandler: { [weak self] in
            guard let self, self.presentationToken == token else { return }
            self.orderOut(nil)
        })
    }

    @objc private func handleTap() {
        dismiss()
        onClickBanner()
    }
}
