import AppKit
import QuartzCore

extension Notification.Name {
    static let yooplaAppIconChanged = Notification.Name("YooplaAppIconChanged")
}

struct AppIconOption {
    let id: String
    let nameTR: String
    let nameEN: String
    let subtitleTR: String
    let subtitleEN: String

    var name: String { L10n.t(nameTR, nameEN) }
    var subtitle: String { L10n.t(subtitleTR, subtitleEN) }
}

enum AppIconStore {
    static let defaultId = "braun-dial"
    static let customId = "custom-file"
    static let prefKey = "yooplaAppIcon"

    private static var customIconURL: URL {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
            ?? FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent("Library/Application Support", isDirectory: true)
        let dir = base.appendingPathComponent("Yoopla", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir.appendingPathComponent("custom_app_icon.png")
    }

    static let options: [AppIconOption] = [
        AppIconOption(
            id: "braun-dial",
            nameTR: "Braun Click-Wheel",
            nameEN: "Braun Click-Wheel",
            subtitleTR: "Minimalist kadran (Varsayılan)",
            subtitleEN: "Minimalist dial (Default)"
        ),
        AppIconOption(
            id: "vinyl-play",
            nameTR: "Vinyl + Play",
            nameEN: "Vinyl + Play",
            subtitleTR: "Siyah plak ve pikap kolu",
            subtitleEN: "Black vinyl & tonearm"
        ),
        AppIconOption(
            id: "silver-vu",
            nameTR: "Silver VU Deck",
            nameEN: "Silver VU Deck",
            subtitleTR: "1970'ler gümüş VU metre",
            subtitleEN: "1970s silver VU meter"
        ),
        AppIconOption(
            id: "coral-eq",
            nameTR: "Coral EQ + Play",
            nameEN: "Coral EQ + Play",
            subtitleTR: "Canlı mercan ekolayzer",
            subtitleEN: "Vibrant coral equalizer"
        ),
        AppIconOption(
            id: "wave-m",
            nameTR: "Wave M + Play",
            nameEN: "Wave M + Play",
            subtitleTR: "M formlu ses dalgası",
            subtitleEN: "M-shaped soundwave"
        ),
        AppIconOption(
            id: "retro-cassette",
            nameTR: "Retro Cassette",
            nameEN: "Retro Cassette",
            subtitleTR: "Koyu metal kaset çalar",
            subtitleEN: "Dark metal cassette"
        ),
        AppIconOption(
            id: "liquid-glass",
            nameTR: "Liquid Glass Note",
            nameEN: "Liquid Glass Note",
            subtitleTR: "Safir cam prizma ve nota",
            subtitleEN: "Sapphire glass prism"
        ),
        AppIconOption(
            id: "hifi-woofer",
            nameTR: "Hi-Fi Woofer",
            nameEN: "Hi-Fi Woofer",
            subtitleTR: "Kevlar hoparlör ve bakır",
            subtitleEN: "Kevlar speaker & copper"
        ),
        AppIconOption(
            id: "oled-spectrum",
            nameTR: "OLED Spectrum",
            nameEN: "OLED Spectrum",
            subtitleTR: "Dairesel zümrüt spektrum",
            subtitleEN: "Circular emerald spectrum"
        ),
        AppIconOption(
            id: "studio-headphones",
            nameTR: "Studio Headphones",
            nameEN: "Studio Headphones",
            subtitleTR: "Gümüş-altın kulaklık",
            subtitleEN: "Silver-gold headphones"
        ),
    ]

    private static var imageCache: [String: NSImage] = [:]
    private static let iconPersistQueue = DispatchQueue(label: "com.yoopla.appicon.persist", qos: .utility)

    static var selectedId: String {
        get {
            let stored = UserDefaults.standard.string(forKey: prefKey) ?? defaultId
            if stored == customId && FileManager.default.fileExists(atPath: customIconURL.path) {
                return customId
            }
            return options.contains(where: { $0.id == stored }) ? stored : defaultId
        }
        set {
            let valid = (newValue == customId) || options.contains(where: { $0.id == newValue })
            UserDefaults.standard.set(valid ? newValue : defaultId, forKey: prefKey)
        }
    }

    static func image(for id: String) -> NSImage? {
        if id == customId {
            if let cached = imageCache[customId] { return cached }
            guard let img = NSImage(contentsOf: customIconURL) else { return nil }
            imageCache[customId] = img
            return img
        }
        if let cached = imageCache[id] { return cached }
        guard let url = Bundle.main.url(forResource: id, withExtension: "png", subdirectory: "AppIcons"),
              let img = NSImage(contentsOf: url) else {
            return nil
        }
        imageCache[id] = img
        return img
    }

    static func renderSquircleIcon(from source: NSImage, size: Int = 512) -> NSImage? {
        guard let rep = NSBitmapImageRep(
            bitmapDataPlanes: nil,
            pixelsWide: size,
            pixelsHigh: size,
            bitsPerSample: 8,
            samplesPerPixel: 4,
            hasAlpha: true,
            isPlanar: false,
            colorSpaceName: .deviceRGB,
            bytesPerRow: 0,
            bitsPerPixel: 0
        ) else { return nil }

        let s = CGFloat(size)
        let pad = s * (50.0 / 512.0)
        let tile = CGRect(x: pad, y: pad, width: s - pad * 2, height: s - pad * 2)
        let r = tile.width * 0.2237
        let k: CGFloat = 1.28
        let squircle = CGMutablePath()
        squircle.move(to: CGPoint(x: tile.minX + r * k, y: tile.maxY))
        squircle.addLine(to: CGPoint(x: tile.maxX - r * k, y: tile.maxY))
        squircle.addCurve(to: CGPoint(x: tile.maxX, y: tile.maxY - r * k),
                          control1: CGPoint(x: tile.maxX - r * 0.28, y: tile.maxY),
                          control2: CGPoint(x: tile.maxX, y: tile.maxY - r * 0.28))
        squircle.addLine(to: CGPoint(x: tile.maxX, y: tile.minY + r * k))
        squircle.addCurve(to: CGPoint(x: tile.maxX - r * k, y: tile.minY),
                          control1: CGPoint(x: tile.maxX, y: tile.minY + r * 0.28),
                          control2: CGPoint(x: tile.maxX - r * 0.28, y: tile.minY))
        squircle.addLine(to: CGPoint(x: tile.minX + r * k, y: tile.minY))
        squircle.addCurve(to: CGPoint(x: tile.minX, y: tile.minY + r * k),
                          control1: CGPoint(x: tile.minX + r * 0.28, y: tile.minY),
                          control2: CGPoint(x: tile.minX, y: tile.minY + r * 0.28))
        squircle.addLine(to: CGPoint(x: tile.minX, y: tile.maxY - r * k))
        squircle.addCurve(to: CGPoint(x: tile.minX + r * k, y: tile.maxY),
                          control1: CGPoint(x: tile.minX, y: tile.maxY - r * 0.28),
                          control2: CGPoint(x: tile.minX + r * 0.28, y: tile.maxY))
        squircle.closeSubpath()

        NSGraphicsContext.saveGraphicsState()
        guard let gfx = NSGraphicsContext(bitmapImageRep: rep) else { return nil }
        NSGraphicsContext.current = gfx
        let ctx = gfx.cgContext
        ctx.interpolationQuality = .high
        ctx.setAllowsAntialiasing(true)
        ctx.setShouldAntialias(true)

        ctx.saveGState()
        ctx.setShadow(offset: CGSize(width: 0, height: -s * 0.013), blur: s * 0.03,
                      color: NSColor.black.withAlphaComponent(0.32).cgColor)
        ctx.setFillColor(NSColor.black.withAlphaComponent(0.01).cgColor)
        ctx.addPath(squircle)
        ctx.fillPath()
        ctx.restoreGState()

        ctx.saveGState()
        ctx.addPath(squircle)
        ctx.clip()
        // Aspect-fill crop so non-square images never stretch
        let srcSize = source.size
        let aspect = (srcSize.width > 0 && srcSize.height > 0) ? (srcSize.width / srcSize.height) : 1
        var drawRect = tile
        if aspect > 1 {
            let w = tile.height * aspect
            drawRect = CGRect(x: tile.midX - w / 2, y: tile.minY, width: w, height: tile.height)
        } else if aspect < 1 {
            let h = tile.width / aspect
            drawRect = CGRect(x: tile.minX, y: tile.midY - h / 2, width: tile.width, height: h)
        }
        source.draw(in: drawRect, from: .zero, operation: .sourceOver, fraction: 1.0)
        ctx.restoreGState()

        ctx.saveGState()
        ctx.setLineWidth(max(1.0, s * 0.0024))
        ctx.setStrokeColor(NSColor.black.withAlphaComponent(0.18).cgColor)
        ctx.addPath(squircle)
        ctx.strokePath()
        ctx.restoreGState()

        NSGraphicsContext.restoreGraphicsState()

        guard let png = rep.representation(using: .png, properties: [:]) else { return nil }
        return NSImage(data: png)
    }

    static func importCustomImageFromPanel(parent: NSWindow? = nil) {
        let panel = NSOpenPanel()
        panel.canChooseFiles = true
        panel.canChooseDirectories = false
        panel.allowsMultipleSelection = false
        panel.allowedContentTypes = [.png, .jpeg, .icns, .tiff, .heic, .webP]
        panel.title = L10n.t("Özel Uygulama İkonu Seç", "Choose Custom App Icon")
        panel.prompt = L10n.t("Uygula", "Apply")

        let handler: (NSApplication.ModalResponse) -> Void = { resp in
            guard resp == .OK, let url = panel.url, let src = NSImage(contentsOf: url) else { return }
            let finalImg = (url.pathExtension.lowercased() == "icns") ? src : (renderSquircleIcon(from: src) ?? src)
            guard let tiff = finalImg.tiffRepresentation,
                  let bmp = NSBitmapImageRep(data: tiff),
                  let png = bmp.representation(using: .png, properties: [:]) else { return }
            try? png.write(to: customIconURL, options: .atomic)
            imageCache[customId] = finalImg
            apply(id: customId, persistToBundle: true, force: true)
        }

        if let parent {
            panel.beginSheetModal(for: parent, completionHandler: handler)
        } else {
            handler(panel.runModal())
        }
    }

    static func menuThumbnail(for id: String) -> NSImage? {
        guard let src = image(for: id)?.copy() as? NSImage else { return nil }
        src.size = NSSize(width: 18, height: 18)
        return src
    }

    static func restoreOnLaunch() {
        let id = selectedId
        if let img = image(for: id) {
            NSApp.applicationIconImage = img
        }
    }

    static func apply(id: String, persistToBundle: Bool = true, force: Bool = false) {
        let validId = (id == customId || options.contains(where: { $0.id == id })) ? id : defaultId
        guard force || validId != selectedId else { return }
        selectedId = validId
        let img = image(for: validId)
        if let img {
            NSApp.applicationIconImage = img
            NSApp.dockTile.display()
        }

        if persistToBundle {
            let bundlePath = Bundle.main.bundlePath
            let bundleIcon: NSImage? = (validId == defaultId) ? nil : img
            iconPersistQueue.async {
                guard AppIconStore.selectedId == validId else { return }
                NSWorkspace.shared.setIcon(bundleIcon, forFile: bundlePath, options: [])
            }
        }

        if Thread.isMainThread {
            NotificationCenter.default.post(name: .yooplaAppIconChanged, object: validId)
        } else {
            DispatchQueue.main.async {
                NotificationCenter.default.post(name: .yooplaAppIconChanged, object: validId)
            }
        }
    }
}

// MARK: - Görsel Uygulama İkonu Seçici Penceresi

private final class IconTileButton: NSView {
    let option: AppIconOption
    private let onSelect: (String) -> Void
    private let imgView = NSImageView()
    private let titleLabel = NSTextField(labelWithString: "")
    private let subLabel = NSTextField(labelWithString: "")
    private let activeBadge = NSTextField(labelWithString: "")
    private var isHovered = false
    private var isSelected = false
    private var tracking: NSTrackingArea?

    init(option: AppIconOption, onSelect: @escaping (String) -> Void) {
        self.option = option
        self.onSelect = onSelect
        super.init(frame: .zero)
        wantsLayer = true
        layer?.cornerRadius = 14
        layer?.borderWidth = 1.5
        setupUI()
        refreshLocalization()
    }

    required init?(coder: NSCoder) { fatalError() }

    private func setupUI() {
        imgView.translatesAutoresizingMaskIntoConstraints = false
        imgView.imageScaling = .scaleProportionallyUpOrDown
        imgView.image = AppIconStore.image(for: option.id)

        titleLabel.translatesAutoresizingMaskIntoConstraints = false
        titleLabel.font = .systemFont(ofSize: 12, weight: .semibold)
        titleLabel.alignment = .center
        titleLabel.lineBreakMode = .byTruncatingTail
        titleLabel.textColor = .labelColor
        titleLabel.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)

        subLabel.translatesAutoresizingMaskIntoConstraints = false
        subLabel.font = .systemFont(ofSize: 10.5, weight: .regular)
        subLabel.alignment = .center
        subLabel.lineBreakMode = .byTruncatingTail
        subLabel.textColor = .secondaryLabelColor
        subLabel.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)

        activeBadge.translatesAutoresizingMaskIntoConstraints = false
        activeBadge.font = .systemFont(ofSize: 9.5, weight: .bold)
        activeBadge.textColor = .white
        activeBadge.alignment = .center
        activeBadge.wantsLayer = true
        activeBadge.layer?.cornerRadius = 8
        activeBadge.layer?.masksToBounds = true
        activeBadge.layer?.backgroundColor = NSColor.controlAccentColor.cgColor
        activeBadge.isHidden = true

        addSubview(imgView)
        addSubview(titleLabel)
        addSubview(subLabel)
        addSubview(activeBadge)

        NSLayoutConstraint.activate([
            imgView.topAnchor.constraint(equalTo: topAnchor, constant: 18),
            imgView.centerXAnchor.constraint(equalTo: centerXAnchor),
            imgView.widthAnchor.constraint(equalToConstant: 82),
            imgView.heightAnchor.constraint(equalToConstant: 82),

            activeBadge.topAnchor.constraint(equalTo: topAnchor, constant: 6),
            activeBadge.trailingAnchor.constraint(equalTo: trailingAnchor, constant: -6),
            activeBadge.widthAnchor.constraint(greaterThanOrEqualToConstant: 44),
            activeBadge.heightAnchor.constraint(equalToConstant: 16),

            titleLabel.topAnchor.constraint(equalTo: imgView.bottomAnchor, constant: 5),
            titleLabel.leadingAnchor.constraint(equalTo: leadingAnchor, constant: 6),
            titleLabel.trailingAnchor.constraint(equalTo: trailingAnchor, constant: -6),

            subLabel.topAnchor.constraint(equalTo: titleLabel.bottomAnchor, constant: 2),
            subLabel.leadingAnchor.constraint(equalTo: leadingAnchor, constant: 6),
            subLabel.trailingAnchor.constraint(equalTo: trailingAnchor, constant: -6),
        ])
    }

    func setSelected(_ selected: Bool) {
        isSelected = selected
        activeBadge.isHidden = !selected
        updateStyle()
    }

    func refreshLocalization() {
        titleLabel.stringValue = option.name
        subLabel.stringValue = option.subtitle
        activeBadge.stringValue = L10n.t(" ✓ Aktif ", " ✓ Active ")
    }

    private func updateStyle() {
        if isSelected {
            layer?.backgroundColor = NSColor.controlAccentColor.withAlphaComponent(0.14).cgColor
            layer?.borderColor = NSColor.controlAccentColor.withAlphaComponent(0.85).cgColor
        } else if isHovered {
            layer?.backgroundColor = NSColor.labelColor.withAlphaComponent(0.07).cgColor
            layer?.borderColor = NSColor.labelColor.withAlphaComponent(0.22).cgColor
        } else {
            layer?.backgroundColor = NSColor.labelColor.withAlphaComponent(0.035).cgColor
            layer?.borderColor = NSColor.separatorColor.withAlphaComponent(0.35).cgColor
        }
    }

    override func updateTrackingAreas() {
        super.updateTrackingAreas()
        if let tracking { removeTrackingArea(tracking) }
        let area = NSTrackingArea(
            rect: bounds,
            options: [.mouseEnteredAndExited, .activeAlways, .inVisibleRect],
            owner: self,
            userInfo: nil
        )
        addTrackingArea(area)
        tracking = area
    }

    override func resetCursorRects() {
        addCursorRect(bounds, cursor: .pointingHand)
    }

    override func mouseEntered(with event: NSEvent) {
        isHovered = true
        updateStyle()
    }

    override func mouseExited(with event: NSEvent) {
        isHovered = false
        updateStyle()
    }

    override func mouseUp(with event: NSEvent) {
        let loc = convert(event.locationInWindow, from: nil)
        if bounds.contains(loc) {
            onSelect(option.id)
        }
    }

    override func viewDidChangeEffectiveAppearance() {
        super.viewDidChangeEffectiveAppearance()
        updateStyle()
    }
}

final class AppIconPickerPanel: NSPanel {
    private let titleLabel = NSTextField(labelWithString: "")
    private let subtitleLabel = NSTextField(labelWithString: "")
    private let footerHint = NSTextField(labelWithString: "")
    private let customBtn = NSButton(title: "", target: nil, action: nil)
    private let resetBtn = NSButton(title: "", target: nil, action: nil)
    private let doneBtn = NSButton(title: "", target: nil, action: nil)
    private var tiles: [IconTileButton] = []
    private var observer: Any?

    init() {
        super.init(
            contentRect: NSRect(x: 0, y: 0, width: 780, height: 472),
            styleMask: [.titled, .closable, .fullSizeContentView],
            backing: .buffered,
            defer: false
        )
        isFloatingPanel = false
        hidesOnDeactivate = false
        level = .normal
        titleVisibility = .hidden
        titlebarAppearsTransparent = true
        isMovableByWindowBackground = true
        isReleasedWhenClosed = false
        center()

        buildContent()
        refreshLocalization()
        syncSelection()

        observer = NotificationCenter.default.addObserver(
            forName: .yooplaAppIconChanged,
            object: nil,
            queue: .main
        ) { [weak self] _ in
            self?.syncSelection()
        }
    }

    deinit {
        if let observer { NotificationCenter.default.removeObserver(observer) }
    }

    private func buildContent() {
        let bg = NSVisualEffectView(frame: NSRect(x: 0, y: 0, width: 780, height: 472))
        bg.material = .hudWindow
        bg.blendingMode = .behindWindow
        bg.state = .active
        bg.autoresizingMask = [.width, .height]
        contentView = bg

        titleLabel.translatesAutoresizingMaskIntoConstraints = false
        titleLabel.font = .systemFont(ofSize: 20, weight: .bold)
        titleLabel.textColor = .labelColor

        subtitleLabel.translatesAutoresizingMaskIntoConstraints = false
        subtitleLabel.font = .systemFont(ofSize: 12.5, weight: .regular)
        subtitleLabel.textColor = .secondaryLabelColor

        let grid = NSStackView()
        grid.translatesAutoresizingMaskIntoConstraints = false
        grid.orientation = .vertical
        grid.spacing = 12
        grid.distribution = .fillEqually

        let all = AppIconStore.options
        for rowIdx in 0..<2 {
            let row = NSStackView()
            row.translatesAutoresizingMaskIntoConstraints = false
            row.orientation = .horizontal
            row.spacing = 12
            row.distribution = .fillEqually
            let start = rowIdx * 5
            let end = min(start + 5, all.count)
            for idx in start..<end {
                let tile = IconTileButton(option: all[idx]) { id in
                    AppIconStore.apply(id: id, persistToBundle: true)
                }
                tiles.append(tile)
                row.addArrangedSubview(tile)
            }
            grid.addArrangedSubview(row)
            row.widthAnchor.constraint(equalTo: grid.widthAnchor).isActive = true
        }
        if let firstTile = tiles.first {
            for tile in tiles.dropFirst() {
                tile.widthAnchor.constraint(equalTo: firstTile.widthAnchor).isActive = true
            }
        }

        footerHint.translatesAutoresizingMaskIntoConstraints = false
        footerHint.font = .systemFont(ofSize: 11.5, weight: .regular)
        footerHint.textColor = .secondaryLabelColor

        customBtn.translatesAutoresizingMaskIntoConstraints = false
        customBtn.bezelStyle = .rounded
        customBtn.target = self
        customBtn.action = #selector(chooseCustomImage)

        resetBtn.translatesAutoresizingMaskIntoConstraints = false
        resetBtn.bezelStyle = .rounded
        resetBtn.target = self
        resetBtn.action = #selector(resetToDefault)

        doneBtn.translatesAutoresizingMaskIntoConstraints = false
        doneBtn.bezelStyle = .rounded
        doneBtn.keyEquivalent = "\r"
        doneBtn.target = self
        doneBtn.action = #selector(closePanel)

        bg.addSubview(titleLabel)
        bg.addSubview(subtitleLabel)
        bg.addSubview(grid)
        bg.addSubview(footerHint)
        bg.addSubview(customBtn)
        bg.addSubview(resetBtn)
        bg.addSubview(doneBtn)

        NSLayoutConstraint.activate([
            titleLabel.topAnchor.constraint(equalTo: bg.topAnchor, constant: 32),
            titleLabel.leadingAnchor.constraint(equalTo: bg.leadingAnchor, constant: 24),

            subtitleLabel.topAnchor.constraint(equalTo: titleLabel.bottomAnchor, constant: 4),
            subtitleLabel.leadingAnchor.constraint(equalTo: bg.leadingAnchor, constant: 24),
            subtitleLabel.trailingAnchor.constraint(equalTo: bg.trailingAnchor, constant: -24),

            grid.topAnchor.constraint(equalTo: subtitleLabel.bottomAnchor, constant: 18),
            grid.leadingAnchor.constraint(equalTo: bg.leadingAnchor, constant: 24),
            grid.trailingAnchor.constraint(equalTo: bg.trailingAnchor, constant: -24),
            grid.heightAnchor.constraint(equalToConstant: 316),

            footerHint.bottomAnchor.constraint(equalTo: bg.bottomAnchor, constant: -18),
            footerHint.leadingAnchor.constraint(equalTo: bg.leadingAnchor, constant: 24),

            doneBtn.centerYAnchor.constraint(equalTo: footerHint.centerYAnchor),
            doneBtn.trailingAnchor.constraint(equalTo: bg.trailingAnchor, constant: -24),
            doneBtn.widthAnchor.constraint(greaterThanOrEqualToConstant: 82),

            resetBtn.centerYAnchor.constraint(equalTo: footerHint.centerYAnchor),
            resetBtn.trailingAnchor.constraint(equalTo: doneBtn.leadingAnchor, constant: -10),

            customBtn.centerYAnchor.constraint(equalTo: footerHint.centerYAnchor),
            customBtn.trailingAnchor.constraint(equalTo: resetBtn.leadingAnchor, constant: -10),
        ])
    }

    func refreshLocalization() {
        title = L10n.t("Uygulama İkonu", "App Icon")
        titleLabel.stringValue = L10n.t("Yoopla Uygulama İkonu", "Yoopla App Icon")
        subtitleLabel.stringValue = L10n.t(
            "Dock ve Uygulamalar klasöründe kullanmak istediğin ikonu seç.",
            "Choose the icon displayed in your Dock and Applications folder."
        )
        footerHint.stringValue = L10n.t(
            "Seçimin anında Dock ikonuna uygulanır ve kaydedilir.",
            "Changes apply immediately to your Dock and are saved automatically."
        )
        customBtn.title = L10n.t("Özel Görsel…", "Custom Image…")
        resetBtn.title = L10n.t("Varsayılana Dön", "Reset to Default")
        doneBtn.title = L10n.t("Tamam", "Done")
        tiles.forEach { $0.refreshLocalization() }
    }

    func syncSelection() {
        let current = AppIconStore.selectedId
        for tile in tiles {
            tile.setSelected(tile.option.id == current)
        }
        resetBtn.isEnabled = (current != AppIconStore.defaultId)
    }

    @objc private func chooseCustomImage() {
        AppIconStore.importCustomImageFromPanel(parent: self)
    }

    @objc private func resetToDefault() {
        AppIconStore.apply(id: AppIconStore.defaultId, persistToBundle: true)
    }

    @objc private func closePanel() {
        orderOut(nil)
    }
}
