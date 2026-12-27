import AppKit
import CoreGraphics
import QuartzCore

// MARK: - Yardımcı Renk & Zaman Biçimlendiricileri

private extension NSColor {
    static func hex(_ rgb: UInt32, alpha: CGFloat = 1.0) -> NSColor {
        let r = CGFloat((rgb >> 16) & 0xFF) / 255.0
        let g = CGFloat((rgb >> 8) & 0xFF) / 255.0
        let b = CGFloat(rgb & 0xFF) / 255.0
        return NSColor(srgbRed: r, green: g, blue: b, alpha: alpha)
    }
}

private enum MiniTimeFmt {
    static func mmss(_ seconds: Double, padMinutes: Bool = false) -> String {
        guard seconds.isFinite && seconds > 0 else { return padMinutes ? "00:00" : "0:00" }
        let s = Int(seconds)
        return padMinutes
            ? String(format: "%02d:%02d", s / 60, s % 60)
            : String(format: "%d:%02d", s / 60, s % 60)
    }

    static func remaining(_ position: Double, duration: Double) -> String {
        guard duration.isFinite && duration > 0 else { return "-0:00" }
        let rem = max(0, Int(round(duration - max(0, position))))
        return String(format: "-%d:%02d", rem / 60, rem % 60)
    }
}

// MARK: - Tıklanabilir / Sürüklenebilir İlerleme Çubuğu (Mini Oynatıcı & Menü Çubuğu Ortak)

final class InteractiveProgressBar: NSView {
    enum BarStyle {
        case standard
        case aquaGloss
        case winampTrench
        case metallicGroove
    }

    var progress: Double = 0 { didSet { needsDisplay = true } }
    var accentColor: NSColor = AccentPalette.fallback.color { didSet { needsDisplay = true } }
    var trackColor: NSColor = NSColor.white.withAlphaComponent(0.16) { didSet { needsDisplay = true } }
    var barThickness: CGFloat = 3.5 { didSet { needsDisplay = true } }
    var draggingThickness: CGFloat = 5.0 { didSet { needsDisplay = true } }
    var style: BarStyle = .standard { didSet { needsDisplay = true } }
    var onSeek: ((Double) -> Void)?

    private var isDragging = false

    override var isFlipped: Bool { true }
    override var mouseDownCanMoveWindow: Bool { false }

    override func resetCursorRects() {
        addCursorRect(bounds, cursor: .pointingHand)
    }

    override func draw(_ dirtyRect: NSRect) {
        let clamped = max(0, min(1, progress))

        switch style {
        case .standard:
            let trackHeight: CGFloat = isDragging ? draggingThickness : barThickness
            let y = (bounds.height - trackHeight) / 2
            let trackRect = NSRect(x: 0, y: y, width: bounds.width, height: trackHeight)
            let r = trackHeight / 2

            trackColor.setFill()
            NSBezierPath(roundedRect: trackRect, xRadius: r, yRadius: r).fill()

            let fillW = bounds.width * CGFloat(clamped)
            if fillW > 0 {
                let fillRect = NSRect(x: 0, y: y, width: fillW, height: trackHeight)
                accentColor.setFill()
                NSBezierPath(roundedRect: fillRect, xRadius: r, yRadius: r).fill()
            }

        case .aquaGloss:
            let h: CGFloat = 7
            let y = (bounds.height - h) / 2
            let trackRect = NSRect(x: 0, y: y, width: bounds.width, height: h)
            let trackPath = NSBezierPath(roundedRect: trackRect, xRadius: 3.5, yRadius: 3.5)
            NSGraphicsContext.saveGraphicsState()
            trackPath.addClip()
            let bgGrad = NSGradient(starting: .hex(0xBFC9D6), ending: .hex(0xE2E8F0))
            bgGrad?.draw(in: trackRect, angle: 90)
            NSGraphicsContext.restoreGraphicsState()
            NSColor.hex(0x9AA6B8).setStroke()
            trackPath.lineWidth = 0.8
            trackPath.stroke()

            let fillW = bounds.width * CGFloat(clamped)
            if fillW > 1 {
                let fillRect = NSRect(x: 0, y: y, width: fillW, height: h)
                let fillPath = NSBezierPath(roundedRect: fillRect, xRadius: 3.5, yRadius: 3.5)
                NSGraphicsContext.saveGraphicsState()
                fillPath.addClip()
                let aquaGrad = NSGradient(colors: [
                    .hex(0x1E6FD9),
                    .hex(0x47A3FF),
                    .hex(0x7CC4FF)
                ])
                aquaGrad?.draw(in: fillRect, angle: 90)
                // Üst parlak cam yansıması
                NSColor.white.withAlphaComponent(0.45).setFill()
                NSRect(x: 0, y: y, width: fillW, height: h * 0.45).fill()
                NSGraphicsContext.restoreGraphicsState()
            }

        case .winampTrench:
            let trenchH: CGFloat = 7
            let ty = (bounds.height - trenchH) / 2
            let trenchRect = NSRect(x: 0, y: ty, width: bounds.width, height: trenchH)
            NSColor.hex(0x090A10).setFill()
            trenchRect.fill()

            // İç 3B gömme çerçeve
            NSColor.hex(0x030407).setFill()
            NSRect(x: 0, y: ty, width: bounds.width, height: 1).fill()
            NSRect(x: 0, y: ty, width: 1, height: trenchH).fill()
            NSColor.hex(0x3B4058).setFill()
            NSRect(x: 0, y: ty + trenchH - 1, width: bounds.width, height: 1).fill()
            NSRect(x: bounds.width - 1, y: ty, width: 1, height: trenchH).fill()

            let fillW = max(0, (bounds.width - 2) * CGFloat(clamped))
            if fillW > 0 {
                NSColor.hex(0x00D838).withAlphaComponent(0.55).setFill()
                NSRect(x: 1, y: ty + 1, width: fillW, height: trenchH - 2).fill()
            }

            // Klasik Winamp 3B çelik sürgü düğmesi
            let knobW: CGFloat = 18
            let knobH: CGFloat = 11
            let kx = CGFloat(clamped) * max(0, bounds.width - knobW)
            let ky = (bounds.height - knobH) / 2
            let knobRect = NSRect(x: kx, y: ky, width: knobW, height: knobH)
            NSColor.hex(0x2F344A).setFill()
            knobRect.fill()
            NSColor.hex(0x6D7596).setFill()
            NSRect(x: kx, y: ky, width: knobW, height: 1).fill()
            NSRect(x: kx, y: ky, width: 1, height: knobH).fill()
            NSColor.hex(0x0D0F18).setFill()
            NSRect(x: kx, y: ky + knobH - 1, width: knobW, height: 1).fill()
            NSRect(x: kx + knobW - 1, y: ky, width: 1, height: knobH).fill()
            // Merkez kavrama çentikleri
            NSColor.hex(0x00FF41).setFill()
            NSRect(x: kx + knobW / 2 - 0.5, y: ky + 2, width: 1.2, height: knobH - 4).fill()

        case .metallicGroove:
            let h: CGFloat = isDragging ? 5.5 : 4.5
            let y = (bounds.height - h) / 2
            let trackRect = NSRect(x: 0, y: y, width: bounds.width, height: h)
            let path = NSBezierPath(roundedRect: trackRect, xRadius: h / 2, yRadius: h / 2)
            NSColor.hex(0x7B8594).setFill()
            path.fill()
            NSColor.white.withAlphaComponent(0.55).setStroke()
            path.lineWidth = 0.7
            path.stroke()

            let fillW = bounds.width * CGFloat(clamped)
            if fillW > 0 {
                let fillRect = NSRect(x: 0, y: y, width: fillW, height: h)
                accentColor.setFill()
                NSBezierPath(roundedRect: fillRect, xRadius: h / 2, yRadius: h / 2).fill()
            }
        }
    }

    override func mouseDown(with event: NSEvent) {
        isDragging = true
        updateFromEvent(event)
    }

    override func mouseDragged(with event: NSEvent) {
        updateFromEvent(event)
    }

    override func mouseUp(with event: NSEvent) {
        updateFromEvent(event)
        isDragging = false
        needsDisplay = true
    }

    private func updateFromEvent(_ event: NSEvent) {
        let pt = convert(event.locationInWindow, from: nil)
        let fraction = max(0, min(1, Double(pt.x / max(1, bounds.width))))
        progress = fraction
        onSeek?(fraction)
    }
}

// MARK: - Tıklanabilir Sanatçı Butonu (Tüm Mini Oynatıcı Modlarında Ortak)

private final class ClickableArtistButton: NSButton {
    var normalColor: NSColor = NSColor.white.withAlphaComponent(0.72) { didSet { refreshTitle() } }
    var hoverColor: NSColor = .white { didSet { refreshTitle() } }
    var textFont: NSFont = .systemFont(ofSize: 12, weight: .regular) {
        didSet {
            refreshGeometryAndTracking()
            refreshTitle()
        }
    }
    var textAlignment: NSTextAlignment = .left {
        didSet {
            self.alignment = textAlignment
            refreshGeometryAndTracking()
            refreshTitle()
        }
    }
    var isArtistInteractive: Bool = false {
        didSet {
            refreshGeometryAndTracking()
            refreshTitle()
        }
    }
    var artistText: String = L10n.t("Çalmaya hazır", "Ready to play") {
        didSet {
            refreshGeometryAndTracking()
            refreshTitle()
        }
    }
    var onArtistClick: (() -> Void)?

    private var isHovered = false
    private var trackingAreaRef: NSTrackingArea?

    override var mouseDownCanMoveWindow: Bool { !isArtistInteractive }

    private var interactiveBounds: NSRect {
        guard isArtistInteractive, !artistText.isEmpty, bounds.width > 0, bounds.height > 0 else {
            return .zero
        }
        let measured = ceil((artistText as NSString).size(withAttributes: [.font: textFont]).width)
        let hitW = min(bounds.width, max(12, measured + 6))
        switch textAlignment {
        case .right:
            return NSRect(x: bounds.maxX - hitW, y: 0, width: hitW, height: bounds.height)
        case .center:
            return NSRect(x: (bounds.width - hitW) / 2, y: 0, width: hitW, height: bounds.height)
        default:
            return NSRect(x: 0, y: 0, width: hitW, height: bounds.height)
        }
    }

    override init(frame: NSRect = .zero) {
        super.init(frame: frame)
        isBordered = false
        bezelStyle = .inline
        setButtonType(.momentaryChange)
        imagePosition = .noImage
        lineBreakMode = .byTruncatingTail
        alignment = textAlignment
        target = self
        action = #selector(handleTap)
        toolTip = L10n.t("Sanatçı sayfasına git", "Go to artist page")
        refreshTitle()
    }

    func refreshLocalization() {
        toolTip = L10n.t("Sanatçı sayfasına git", "Go to artist page")
    }

    required init?(coder: NSCoder) { fatalError() }

    override func hitTest(_ point: NSPoint) -> NSView? {
        guard isArtistInteractive else { return nil }
        let local = convert(point, from: superview)
        guard interactiveBounds.contains(local) else { return nil }
        return super.hitTest(point)
    }

    override func setFrameSize(_ newSize: NSSize) {
        super.setFrameSize(newSize)
        refreshGeometryAndTracking()
    }

    override func updateTrackingAreas() {
        super.updateTrackingAreas()
        refreshGeometryAndTracking()
    }

    private func refreshGeometryAndTracking() {
        if let ta = trackingAreaRef {
            removeTrackingArea(ta)
            trackingAreaRef = nil
        }
        let rect = interactiveBounds
        if isArtistInteractive && rect.width > 0 {
            let ta = NSTrackingArea(
                rect: rect,
                options: [.mouseEnteredAndExited, .activeAlways],
                owner: self,
                userInfo: nil
            )
            addTrackingArea(ta)
            trackingAreaRef = ta
        } else if isHovered {
            isHovered = false
        }
        window?.invalidateCursorRects(for: self)
    }

    override func resetCursorRects() {
        let rect = interactiveBounds
        if isArtistInteractive && rect.width > 0 {
            addCursorRect(rect, cursor: .pointingHand)
        }
    }

    override func mouseEntered(with event: NSEvent) {
        guard isArtistInteractive else { return }
        isHovered = true
        refreshTitle()
    }

    override func mouseExited(with event: NSEvent) {
        if isHovered {
            isHovered = false
            refreshTitle()
        }
    }

    private func refreshTitle() {
        self.alignment = textAlignment
        let pStyle = NSMutableParagraphStyle()
        pStyle.lineBreakMode = .byTruncatingTail
        pStyle.alignment = textAlignment

        let activeHover = isHovered && isArtistInteractive
        let color = activeHover ? hoverColor : normalColor
        var attrs: [NSAttributedString.Key: Any] = [
            .font: textFont,
            .foregroundColor: color,
            .paragraphStyle: pStyle
        ]
        if activeHover {
            attrs[.underlineStyle] = NSUnderlineStyle.single.rawValue
        }
        attributedTitle = NSAttributedString(string: artistText, attributes: attrs)
    }

    @objc private func handleTap() {
        guard isArtistInteractive else { return }
        NSHapticFeedbackManager.defaultPerformer.perform(.alignment, performanceTime: .now)
        onArtistClick?()
    }
}

// MARK: - Fiziksel Mekanik Kilitli (Latched) Tuş (Walkman / Analog Deck / Winamp)

private final class MechanicalKeyButton: NSControl {
    enum Glyph {
        case prev
        case play
        case pause
        case next
        case hotline
        case like
    }

    enum KeyTheme {
        case walkmanSilver
        case walkmanOrangePlay
        case walkmanHotlinePill
        case walkmanCobaltAux
        case deckSilver
        case deckPlayAmber
        case winampSteel
    }

    var glyph: Glyph
    var theme: KeyTheme { didSet { needsDisplay = true } }
    var labelText: String = "" { didSet { needsDisplay = true } }
    var isLatched: Bool = false { didSet { if oldValue != isLatched { needsDisplay = true } } }
    var isActiveState: Bool = false { didSet { if oldValue != isActiveState { needsDisplay = true } } }

    private var isPressed = false

    override var isFlipped: Bool { true }
    override var mouseDownCanMoveWindow: Bool { false }

    init(frame: NSRect, glyph: Glyph, theme: KeyTheme, label: String = "", tooltip: String = "") {
        self.glyph = glyph
        self.theme = theme
        self.labelText = label
        super.init(frame: frame)
        self.toolTip = tooltip
    }

    required init?(coder: NSCoder) { fatalError() }

    override func resetCursorRects() {
        addCursorRect(bounds, cursor: .pointingHand)
    }

    override func mouseDown(with event: NSEvent) {
        isPressed = true
        needsDisplay = true
        NSHapticFeedbackManager.defaultPerformer.perform(.alignment, performanceTime: .now)
    }

    override func mouseDragged(with event: NSEvent) {
        let pt = convert(event.locationInWindow, from: nil)
        let inside = bounds.insetBy(dx: -6, dy: -6).contains(pt)
        if inside != isPressed {
            isPressed = inside
            needsDisplay = true
        }
    }

    override func mouseUp(with event: NSEvent) {
        let wasPressed = isPressed
        isPressed = false
        needsDisplay = true
        if wasPressed, let action = self.action {
            NSApp.sendAction(action, to: self.target, from: self)
        }
    }

    override func draw(_ dirtyRect: NSRect) {
        let down = isLatched || isPressed
        let shiftY: CGFloat = down ? 1.8 : 0.0

        switch theme {
        case .walkmanHotlinePill:
            drawHotlinePill(down: down || isActiveState, shiftY: shiftY)
        case .walkmanCobaltAux:
            drawCobaltAux(down: down, shiftY: shiftY)
        case .winampSteel:
            drawWinampKey(down: down, shiftY: shiftY)
        case .walkmanSilver, .walkmanOrangePlay, .deckSilver, .deckPlayAmber:
            drawPianoKey(down: down, shiftY: shiftY)
        }
    }

    private func drawHotlinePill(down: Bool, shiftY: CGFloat) {
        let slot = bounds.insetBy(dx: 0.5, dy: 0.5)
        NSColor.hex(0x0A152B).setFill()
        NSBezierPath(roundedRect: slot, xRadius: slot.height / 2, yRadius: slot.height / 2).fill()

        var face = bounds.insetBy(dx: 1.5, dy: 2.0)
        face.origin.y += shiftY * 0.7
        let path = NSBezierPath(roundedRect: face, xRadius: face.height / 2, yRadius: face.height / 2)

        NSGraphicsContext.saveGraphicsState()
        path.addClip()
        let grad = down
            ? NSGradient(starting: .hex(0xCC3B0A), ending: .hex(0xFF6B2B))
            : NSGradient(starting: .hex(0xFF7538), ending: .hex(0xD9410D))
        grad?.draw(in: face, angle: 90)
        NSGraphicsContext.restoreGraphicsState()

        (down ? NSColor.hex(0xFFB38A) : NSColor.white.withAlphaComponent(0.45)).setStroke()
        path.lineWidth = 0.9
        path.stroke()

        // Sol küçük LED nokta + HOTLINE yazısı
        let dotRect = NSRect(x: face.minX + 7, y: face.midY - 2.5, width: 5, height: 5)
        (isActiveState ? NSColor.hex(0xFFF3B0) : NSColor.hex(0x5E1904)).setFill()
        NSBezierPath(ovalIn: dotRect).fill()

        let pStyle = NSMutableParagraphStyle()
        pStyle.alignment = .center
        let attrs: [NSAttributedString.Key: Any] = [
            .font: NSFont.systemFont(ofSize: 8.5, weight: .heavy),
            .foregroundColor: NSColor.white,
            .paragraphStyle: pStyle
        ]
        let txtRect = NSRect(x: face.minX + 12, y: face.midY - 5.5, width: face.width - 15, height: 11)
        NSString(string: "HOTLINE").draw(in: txtRect, withAttributes: attrs)
    }

    private func drawCobaltAux(down: Bool, shiftY: CGFloat) {
        var face = bounds.insetBy(dx: 1, dy: 1.5)
        face.origin.y += shiftY * 0.6
        let path = NSBezierPath(roundedRect: face, xRadius: 6, yRadius: 6)
        let bg = isActiveState ? NSColor.hex(0x274B87) : NSColor.hex(0x13284C)
        bg.setFill()
        path.fill()
        (isActiveState ? NSColor.hex(0xFF7B3A) : NSColor.white.withAlphaComponent(0.24)).setStroke()
        path.lineWidth = 1
        path.stroke()

        let fg = isActiveState ? NSColor.hex(0xFF7B3A) : NSColor.hex(0xCBD5E1)
        let pStyle = NSMutableParagraphStyle()
        pStyle.alignment = .center
        let attrs: [NSAttributedString.Key: Any] = [
            .font: NSFont.systemFont(ofSize: 9.5, weight: .bold),
            .foregroundColor: fg,
            .paragraphStyle: pStyle
        ]
        let label = isActiveState ? "♥ LIKED" : "♡ LIKE"
        NSString(string: label).draw(
            in: NSRect(x: face.minX, y: face.midY - 6, width: face.width, height: 12),
            withAttributes: attrs
        )
    }

    private func drawWinampKey(down: Bool, shiftY: CGFloat) {
        let r = bounds.insetBy(dx: 0.5, dy: 0.5)
        let base = down ? NSColor.hex(0x171A26) : NSColor.hex(0x2B3044)
        base.setFill()
        r.fill()

        let topLeft = down ? NSColor.hex(0x090A10) : NSColor.hex(0x5E6687)
        let botRight = down ? NSColor.hex(0x464D68) : NSColor.hex(0x0B0D14)

        topLeft.setFill()
        NSRect(x: r.minX, y: r.minY, width: r.width, height: 1.2).fill()
        NSRect(x: r.minX, y: r.minY, width: 1.2, height: r.height).fill()

        botRight.setFill()
        NSRect(x: r.minX, y: r.maxY - 1.2, width: r.width, height: 1.2).fill()
        NSRect(x: r.maxX - 1.2, y: r.minY, width: 1.2, height: r.height).fill()

        let fgColor: NSColor
        if glyph == .play && isLatched {
            fgColor = .hex(0x00FF41)
        } else if glyph == .pause && isLatched {
            fgColor = .hex(0xFFB800)
        } else if glyph == .like && isActiveState {
            fgColor = .hex(0x00FF41)
        } else {
            fgColor = .hex(0xCBD2EC)
        }

        if glyph == .like {
            let pStyle = NSMutableParagraphStyle()
            pStyle.alignment = .center
            let attrs: [NSAttributedString.Key: Any] = [
                .font: NSFont.monospacedSystemFont(ofSize: 9.5, weight: .bold),
                .foregroundColor: fgColor,
                .paragraphStyle: pStyle
            ]
            let txt = isActiveState ? "♥ LIKED" : "♡ LIKE"
            NSString(string: txt).draw(
                in: NSRect(x: r.minX, y: r.midY - 6 + shiftY * 0.5, width: r.width, height: 12),
                withAttributes: attrs
            )
            return
        }

        // Üst sol minik LED gösterge (latched olduğunda yanar)
        if glyph == .play || glyph == .pause {
            let ledRect = NSRect(x: r.minX + 5, y: r.minY + 5 + shiftY * 0.4, width: 5, height: 3)
            if isLatched {
                fgColor.setFill()
            } else {
                NSColor.hex(0x111520).setFill()
            }
            ledRect.fill()
        }

        drawTransportGlyph(
            in: NSRect(x: r.midX - 7, y: r.midY - 5.5 + shiftY * 0.5, width: 14, height: 11),
            color: fgColor
        )
    }

    private func drawPianoKey(down: Bool, shiftY: CGFloat) {
        // Arka koyu mekanik yuva
        let well = bounds.insetBy(dx: 0.5, dy: 0.5)
        NSColor.hex(0x181D26).setFill()
        NSBezierPath(roundedRect: well, xRadius: 4.5, yRadius: 4.5).fill()

        var face = NSRect(
            x: bounds.minX + 1.5,
            y: bounds.minY + 1.5 + shiftY,
            width: bounds.width - 3.0,
            height: bounds.height - 4.0
        )
        if down {
            face.size.height = bounds.height - 3.2
        }
        let facePath = NSBezierPath(roundedRect: face, xRadius: 3.5, yRadius: 3.5)

        NSGraphicsContext.saveGraphicsState()
        facePath.addClip()
        let grad: NSGradient?
        switch theme {
        case .walkmanOrangePlay:
            if isLatched {
                grad = NSGradient(colors: [.hex(0xD84310), .hex(0xFF6B2E), .hex(0xE85118)])
            } else if down {
                grad = NSGradient(colors: [.hex(0xC93E0E), .hex(0xE85A24)])
            } else {
                grad = NSGradient(colors: [.hex(0xFF834D), .hex(0xF2591D), .hex(0xC93F0B)])
            }
        case .walkmanSilver, .deckSilver, .deckPlayAmber:
            if down {
                grad = NSGradient(colors: [.hex(0x9DA6B4), .hex(0xBEC6D2), .hex(0xAEB7C4)])
            } else {
                grad = NSGradient(colors: [.hex(0xF3F6FA), .hex(0xD4DCE7), .hex(0xAAB3C2)])
            }
        default:
            grad = NSGradient(starting: .white, ending: .lightGray)
        }
        grad?.draw(in: face, angle: 90)

        // Mekanik tuş üst/alt pah çizgileri
        if down {
            NSColor.black.withAlphaComponent(0.26).setFill()
            NSRect(x: face.minX, y: face.minY, width: face.width, height: 2.2).fill()
        } else {
            NSColor.white.withAlphaComponent(0.75).setFill()
            NSRect(x: face.minX, y: face.minY, width: face.width, height: 1.4).fill()
            NSColor.black.withAlphaComponent(0.22).setFill()
            NSRect(x: face.minX, y: face.maxY - 1.6, width: face.width, height: 1.6).fill()
        }
        NSGraphicsContext.restoreGraphicsState()

        // Analog Deck ve Walkman kilit LED göstergesi
        if theme == .deckPlayAmber || (theme == .deckSilver && glyph == .pause) {
            let ledW: CGFloat = 12
            let ledH: CGFloat = 3
            let ledRect = NSRect(x: face.midX - ledW / 2, y: face.minY + 4, width: ledW, height: ledH)
            let ledPath = NSBezierPath(roundedRect: ledRect, xRadius: 1.5, yRadius: 1.5)
            if isLatched {
                let ledCol = (glyph == .play) ? NSColor.hex(0xFF981A) : NSColor.hex(0xE07A16)
                ledCol.setFill()
                ledPath.fill()
            } else {
                NSColor.hex(0x6D7582).setFill()
                ledPath.fill()
            }
        } else if theme == .walkmanOrangePlay {
            let ledRect = NSRect(x: face.minX + 6, y: face.midY - 2.5, width: 5, height: 5)
            (isLatched ? NSColor.hex(0xFFF3B8) : NSColor.hex(0x7A2105)).setFill()
            NSBezierPath(ovalIn: ledRect).fill()
        }

        let glyphColor: NSColor
        if theme == .walkmanOrangePlay {
            glyphColor = .white
        } else if isLatched {
            glyphColor = .hex(0x111827)
        } else {
            glyphColor = .hex(0x232D3F)
        }

        let glyphYOffset: CGFloat = (theme == .deckPlayAmber || (theme == .deckSilver && glyph == .pause)) ? 2.0 : 0.0
        drawTransportGlyph(
            in: NSRect(x: face.midX - 7, y: face.midY - 5.5 + glyphYOffset, width: 14, height: 11),
            color: glyphColor
        )
    }

    private func drawTransportGlyph(in r: NSRect, color: NSColor) {
        color.setFill()
        switch glyph {
        case .play:
            let p = NSBezierPath()
            p.move(to: NSPoint(x: r.minX + 2, y: r.minY + 0.5))
            p.line(to: NSPoint(x: r.maxX - 1, y: r.midY))
            p.line(to: NSPoint(x: r.minX + 2, y: r.maxY - 0.5))
            p.close()
            p.fill()

        case .pause:
            let barW: CGFloat = 3.4
            NSBezierPath(roundedRect: NSRect(x: r.midX - 4.8, y: r.minY + 0.8, width: barW, height: r.height - 1.6), xRadius: 0.7, yRadius: 0.7).fill()
            NSBezierPath(roundedRect: NSRect(x: r.midX + 1.4, y: r.minY + 0.8, width: barW, height: r.height - 1.6), xRadius: 0.7, yRadius: 0.7).fill()

        case .prev:
            NSRect(x: r.minX + 0.5, y: r.minY + 1, width: 2.0, height: r.height - 2).fill()
            let t1 = NSBezierPath()
            t1.move(to: NSPoint(x: r.minX + 2.5, y: r.midY))
            t1.line(to: NSPoint(x: r.midX + 1.2, y: r.minY + 1))
            t1.line(to: NSPoint(x: r.midX + 1.2, y: r.maxY - 1))
            t1.close()
            t1.fill()
            let t2 = NSBezierPath()
            t2.move(to: NSPoint(x: r.midX + 0.5, y: r.midY))
            t2.line(to: NSPoint(x: r.maxX - 0.5, y: r.minY + 1))
            t2.line(to: NSPoint(x: r.maxX - 0.5, y: r.maxY - 1))
            t2.close()
            t2.fill()

        case .next:
            let t1 = NSBezierPath()
            t1.move(to: NSPoint(x: r.minX + 0.5, y: r.minY + 1))
            t1.line(to: NSPoint(x: r.midX - 0.5, y: r.midY))
            t1.line(to: NSPoint(x: r.minX + 0.5, y: r.maxY - 1))
            t1.close()
            t1.fill()
            let t2 = NSBezierPath()
            t2.move(to: NSPoint(x: r.midX - 1.2, y: r.minY + 1))
            t2.line(to: NSPoint(x: r.maxX - 2.5, y: r.midY))
            t2.line(to: NSPoint(x: r.midX - 1.2, y: r.maxY - 1))
            t2.close()
            t2.fill()
            NSRect(x: r.maxX - 2.5, y: r.minY + 1, width: 2.0, height: r.height - 2).fill()

        case .hotline, .like:
            break
        }
    }
}

// MARK: - Küçük Pencere Kontrol İkonu (Büyüt / Kapat)

private func makeWindowIconButton(
    symbol: String,
    size: CGFloat = 10.5,
    frame: NSRect,
    tint: NSColor,
    target: AnyObject,
    action: Selector,
    tooltip: String
) -> NSButton {
    let btn = NSButton(frame: frame)
    btn.isBordered = false
    btn.bezelStyle = .inline
    btn.imagePosition = .imageOnly
    btn.target = target
    btn.action = action
    btn.toolTip = tooltip
    let cfg = NSImage.SymbolConfiguration(pointSize: size, weight: .bold)
    btn.image = NSImage(systemSymbolName: symbol, accessibilityDescription: tooltip)?.withSymbolConfiguration(cfg)
    btn.contentTintColor = tint
    return btn
}

// ============================================================================
// MARK: - PERSONA 1: 1979 SONY WALKMAN TPS-L2 (344 × 224)
// ============================================================================

private final class WalkmanReelsView: NSView {
    var reelAngle: CGFloat = 0 { didSet { needsDisplay = true } }
    var progress: Double = 0 { didSet { needsDisplay = true } }

    override var isFlipped: Bool { true }

    override func draw(_ dirtyRect: NSRect) {
        // Koyu manyetik bant penceresi
        let path = NSBezierPath(roundedRect: bounds, xRadius: 5, yRadius: 5)
        NSColor.hex(0x06090F).setFill()
        path.fill()

        let cy = bounds.midY
        let leftCenter = NSPoint(x: 44, y: cy)
        let rightCenter = NSPoint(x: bounds.width - 44, y: cy)

        // Manyetik bant bobin kalınlıkları (sol azalır, sağ artar)
        let p = CGFloat(max(0, min(1, progress)))
        let leftPackR: CGFloat = 23 - 6 * p
        let rightPackR: CGFloat = 17 + 6 * p

        drawTapeReel(center: leftCenter, tapeRadius: leftPackR, angle: reelAngle)
        drawTapeReel(center: rightCenter, tapeRadius: rightPackR, angle: reelAngle)

        // Alt ince manyetik şerit hattı
        NSColor.hex(0x3D291A).setStroke()
        let tapeLine = NSBezierPath()
        tapeLine.move(to: NSPoint(x: leftCenter.x, y: bounds.maxY - 3))
        tapeLine.line(to: NSPoint(x: rightCenter.x, y: bounds.maxY - 3))
        tapeLine.lineWidth = 1.2
        tapeLine.stroke()
    }

    private func drawTapeReel(center: NSPoint, tapeRadius: CGFloat, angle: CGFloat) {
        // Koyu kahverengi manyetik bant sarımı
        let packRect = NSRect(x: center.x - tapeRadius, y: center.y - tapeRadius, width: tapeRadius * 2, height: tapeRadius * 2)
        NSColor.hex(0x2B1D16).setFill()
        NSBezierPath(ovalIn: packRect).fill()
        NSColor.hex(0x452F23).setStroke()
        let packRing = NSBezierPath(ovalIn: packRect.insetBy(dx: 2, dy: 2))
        packRing.lineWidth = 0.8
        packRing.stroke()

        // Beyaz/gümüş dişli makara göbeği
        let hubR: CGFloat = 13.5
        let hubRect = NSRect(x: center.x - hubR, y: center.y - hubR, width: hubR * 2, height: hubR * 2)
        NSColor.hex(0xDCE2EC).setFill()
        NSBezierPath(ovalIn: hubRect).fill()

        // İç koyu boşluk + 6 dönen makara dişi
        let coreR: CGFloat = 9.5
        NSColor.hex(0x10151F).setFill()
        NSBezierPath(ovalIn: NSRect(x: center.x - coreR, y: center.y - coreR, width: coreR * 2, height: coreR * 2)).fill()

        NSColor.hex(0xE2E8F0).setStroke()
        for i in 0..<6 {
            let a = angle + CGFloat(i) * (.pi / 3.0)
            let p1 = NSPoint(x: center.x + 3.2 * cos(a), y: center.y + 3.2 * sin(a))
            let p2 = NSPoint(x: center.x + 10.2 * cos(a), y: center.y + 10.2 * sin(a))
            let spoke = NSBezierPath()
            spoke.move(to: p1)
            spoke.line(to: p2)
            spoke.lineWidth = 2.1
            spoke.stroke()
        }

        // Merkez mil halkası
        NSColor.hex(0x94A3B8).setFill()
        NSBezierPath(ovalIn: NSRect(x: center.x - 3, y: center.y - 3, width: 6, height: 6)).fill()
    }
}

private final class WalkmanPersonaView: NSView {
    private let bridge: PlayerBridge
    private let onExpandMain: () -> Void
    private let onOpenArtist: () -> Void

    private let titleLabel = NSTextField(labelWithString: "Yoopla")
    private let artistButton = ClickableArtistButton()
    private let reelsView = WalkmanReelsView()
    private let artStamp = NSImageView()
    private let counterLabel = NSTextField(labelWithString: "000")
    private let hotlineBtn: MechanicalKeyButton
    private let likeBtn: MechanicalKeyButton
    private let progressBar = InteractiveProgressBar()

    private let prevKey: MechanicalKeyButton
    private let playKey: MechanicalKeyButton
    private let pauseKey: MechanicalKeyButton
    private let nextKey: MechanicalKeyButton
    private var expandBtn: NSButton?
    private var closeBtn: NSButton?

    private var isPlaying = false
    private var currentDuration: Double = 0
    private var isHotlineActive = false

    override var isFlipped: Bool { true }

    init(bridge: PlayerBridge, onExpandMain: @escaping () -> Void, onOpenArtist: @escaping () -> Void) {
        self.bridge = bridge
        self.onExpandMain = onExpandMain
        self.onOpenArtist = onOpenArtist

        self.hotlineBtn = MechanicalKeyButton(
            frame: NSRect(x: 266, y: 82, width: 64, height: 26),
            glyph: .hotline,
            theme: .walkmanHotlinePill,
            tooltip: L10n.t("HOTLINE • Sesi %15'e kısar / geri açar", "HOTLINE • Ducks volume to 15% / restores")
        )
        self.likeBtn = MechanicalKeyButton(
            frame: NSRect(x: 266, y: 118, width: 64, height: 24),
            glyph: .like,
            theme: .walkmanCobaltAux,
            tooltip: L10n.t("Şarkıyı Beğen", "Like Track")
        )
        self.prevKey = MechanicalKeyButton(
            frame: NSRect(x: 18, y: 184, width: 72, height: 31),
            glyph: .prev,
            theme: .walkmanSilver,
            tooltip: L10n.t("Önceki Şarkı", "Previous Track")
        )
        self.playKey = MechanicalKeyButton(
            frame: NSRect(x: 96, y: 184, width: 82, height: 31),
            glyph: .play,
            theme: .walkmanOrangePlay,
            tooltip: L10n.t("Oynat (Çalarken basılı kilitlenir)", "Play (Latches down while playing)")
        )
        self.pauseKey = MechanicalKeyButton(
            frame: NSRect(x: 184, y: 184, width: 70, height: 31),
            glyph: .pause,
            theme: .walkmanSilver,
            tooltip: L10n.t("Duraklat / Devam Et", "Pause / Resume")
        )
        self.nextKey = MechanicalKeyButton(
            frame: NSRect(x: 260, y: 184, width: 70, height: 31),
            glyph: .next,
            theme: .walkmanSilver,
            tooltip: L10n.t("Sonraki Şarkı", "Next Track")
        )

        super.init(frame: NSRect(x: 0, y: 0, width: 344, height: 224))
        wantsLayer = true
        setupSubviews()
    }

    required init?(coder: NSCoder) { fatalError() }

    private func setupSubviews() {
        // Üst gümüş plaka büyüt / kapat butonları
        let exp = makeWindowIconButton(
            symbol: "arrow.up.left.and.arrow.down.right",
            size: 10.5,
            frame: NSRect(x: 292, y: 6, width: 20, height: 20),
            tint: .hex(0x1E293B),
            target: self,
            action: #selector(didExpand),
            tooltip: L10n.t("Ana pencereyi göster", "Show main window")
        )
        let cls = makeWindowIconButton(
            symbol: "xmark",
            size: 11,
            frame: NSRect(x: 314, y: 6, width: 20, height: 20),
            tint: .hex(0x1E293B),
            target: self,
            action: #selector(didClose),
            tooltip: L10n.t("Mini oynatıcıyı kapat", "Close mini player")
        )
        expandBtn = exp
        closeBtn = cls
        addSubview(exp)
        addSubview(cls)

        // Kaset etiketi üzeri başlık (krem zemin) ve tıklanabilir sanatçı (turuncu SONY C-60 şeridi)
        titleLabel.frame = NSRect(x: 42, y: 50, width: 170, height: 16)
        titleLabel.font = .systemFont(ofSize: 11.5, weight: .bold)
        titleLabel.textColor = .hex(0x141B26)
        titleLabel.lineBreakMode = .byTruncatingTail
        addSubview(titleLabel)

        artistButton.frame = NSRect(x: 28, y: 72, width: 196, height: 16)
        artistButton.textFont = .systemFont(ofSize: 10.5, weight: .bold)
        artistButton.normalColor = .white
        artistButton.hoverColor = .hex(0xFFF3B0)
        artistButton.onArtistClick = { [weak self] in self?.onOpenArtist() }
        addSubview(artistButton)

        // Dönen kaset makaraları + merkezde 36×36 albüm kapağı pulu
        reelsView.frame = NSRect(x: 22, y: 94, width: 226, height: 50)
        addSubview(reelsView)

        artStamp.frame = NSRect(x: 117, y: 101, width: 36, height: 36)
        artStamp.imageScaling = .scaleProportionallyUpOrDown
        artStamp.wantsLayer = true
        artStamp.layer?.cornerRadius = 4
        artStamp.layer?.masksToBounds = true
        artStamp.layer?.borderWidth = 1
        artStamp.layer?.borderColor = NSColor.white.withAlphaComponent(0.35).cgColor
        artStamp.layer?.backgroundColor = NSColor.hex(0x182234).cgColor
        let artClick = NSClickGestureRecognizer(target: self, action: #selector(didExpand))
        artStamp.addGestureRecognizer(artClick)
        addSubview(artStamp)

        // 3 haneli mekanik bant sayacı
        counterLabel.frame = NSRect(x: 268, y: 51, width: 60, height: 18)
        counterLabel.alignment = .center
        counterLabel.font = .monospacedSystemFont(ofSize: 12.5, weight: .bold)
        counterLabel.textColor = .hex(0xF1F5F9)
        addSubview(counterLabel)

        // HOTLINE & Beğen
        hotlineBtn.target = self
        hotlineBtn.action = #selector(didToggleHotline)
        addSubview(hotlineBtn)

        likeBtn.target = self
        likeBtn.action = #selector(didLike)
        addSubview(likeBtn)

        // İnce turuncu ilerleme çubuğu
        progressBar.frame = NSRect(x: 14, y: 158, width: 316, height: 12)
        progressBar.accentColor = .hex(0xFF6424)
        progressBar.trackColor = NSColor.white.withAlphaComponent(0.18)
        progressBar.barThickness = 3.5
        progressBar.draggingThickness = 5.0
        progressBar.onSeek = { [weak self] frac in
            guard let self, self.currentDuration > 0 else { return }
            self.bridge.seek(to: frac * self.currentDuration)
        }
        addSubview(progressBar)

        // Alt fırçalanmış gümüş mekanik tuş takımı
        prevKey.target = self; prevKey.action = #selector(didPrev)
        playKey.target = self; playKey.action = #selector(didPlay)
        pauseKey.target = self; pauseKey.action = #selector(didPause)
        nextKey.target = self; nextKey.action = #selector(didNext)
        [prevKey, playKey, pauseKey, nextKey].forEach { addSubview($0) }
    }

    func refreshLocalization() {
        hotlineBtn.toolTip = L10n.t("HOTLINE • Sesi %15'e kısar / geri açar", "HOTLINE • Ducks volume to 15% / restores")
        likeBtn.toolTip = L10n.t("Şarkıyı Beğen", "Like Track")
        prevKey.toolTip = L10n.t("Önceki Şarkı", "Previous Track")
        playKey.toolTip = L10n.t("Oynat (Çalarken basılı kilitlenir)", "Play (Latches down while playing)")
        pauseKey.toolTip = L10n.t("Duraklat / Devam Et", "Pause / Resume")
        nextKey.toolTip = L10n.t("Sonraki Şarkı", "Next Track")
        expandBtn?.toolTip = L10n.t("Ana pencereyi göster", "Show main window")
        closeBtn?.toolTip = L10n.t("Mini oynatıcıyı kapat", "Close mini player")
        artistButton.refreshLocalization()
        if !artistButton.isArtistInteractive {
            artistButton.artistText = L10n.t("Kaset hazır • C-60", "Cassette ready • C-60")
        }
    }

    func update(state: TrackState, artwork: NSImage?) {
        let hasTrack = !state.title.isEmpty
        isPlaying = state.playing
        currentDuration = state.duration

        titleLabel.stringValue = hasTrack ? state.title : "SONY WALKMAN TPS-L2"
        artistButton.artistText = state.artist.isEmpty ? L10n.t("Kaset hazır • C-60", "Cassette ready • C-60") : state.artist
        artistButton.isArtistInteractive = !state.artist.isEmpty

        let pct = state.duration > 0 ? state.position / state.duration : 0
        progressBar.progress = pct
        reelsView.progress = pct

        let tapeCount = max(0, Int(state.position)) % 1000
        counterLabel.stringValue = String(format: "%03d", tapeCount)

        if let artwork {
            artStamp.image = artwork
            artStamp.contentTintColor = nil
        } else {
            artStamp.image = NSImage(systemSymbolName: "music.note", accessibilityDescription: nil)
            artStamp.contentTintColor = .hex(0x94A3B8)
        }

        likeBtn.isActiveState = state.liked
        playKey.isLatched = state.playing
        pauseKey.isLatched = (!state.playing && hasTrack)
        needsDisplay = true
    }

    func stepAnimation() {
        if isPlaying {
            reelsView.reelAngle += 0.085
        }
    }

    override func draw(_ dirtyRect: NSRect) {
        let outer = NSBezierPath(roundedRect: bounds.insetBy(dx: 0.5, dy: 0.5), xRadius: 14, yRadius: 14)
        NSGraphicsContext.saveGraphicsState()
        outer.addClip()

        // 1) TPS-L2 Metalik Kobalt Mavi Gövde (#183360 -> #0F2242)
        let bodyGrad = NSGradient(colors: [.hex(0x1E3D73), .hex(0x183360), .hex(0x0E203F)])
        bodyGrad?.draw(in: bounds, angle: 90)

        // 2) Üst Fırçalanmış Gümüş Plaka (0..32)
        let topPlate = NSRect(x: 0, y: 0, width: bounds.width, height: 32)
        let silverGrad = NSGradient(colors: [.hex(0xEEF2F7), .hex(0xCFD7E3), .hex(0xB6C0CE)])
        silverGrad?.draw(in: topPlate, angle: 90)
        NSColor.hex(0x0B1528).setFill()
        NSRect(x: 0, y: 32, width: bounds.width, height: 1.2).fill()

        // Üst plaka yatay fırça izleri
        NSColor.white.withAlphaComponent(0.22).setFill()
        for y in stride(from: CGFloat(4), to: 30, by: 3) {
            NSRect(x: 0, y: y, width: bounds.width, height: 0.5).fill()
        }

        // Kırmızı BATT LED + WALKMAN • STEREO gravürü
        let battRect = NSRect(x: 14, y: 12, width: 8, height: 8)
        if isPlaying {
            NSColor.hex(0xFF2E1F, alpha: 0.35).setFill()
            NSBezierPath(ovalIn: battRect.insetBy(dx: -2.5, dy: -2.5)).fill()
            NSColor.hex(0xFF2414).setFill()
        } else {
            NSColor.hex(0x521B1B).setFill()
        }
        NSBezierPath(ovalIn: battRect).fill()

        NSString(string: "BATT").draw(
            at: NSPoint(x: 25, y: 11),
            withAttributes: [
                .font: NSFont.monospacedSystemFont(ofSize: 7.5, weight: .bold),
                .foregroundColor: NSColor.hex(0x475569)
            ]
        )
        NSString(string: "WALKMAN • STEREO").draw(
            at: NSPoint(x: 56, y: 9),
            withAttributes: [
                .font: NSFont.systemFont(ofSize: 11, weight: .black),
                .foregroundColor: NSColor.hex(0x172133),
                .kern: 1.1
            ]
        )
        NSString(string: "TPS-L2").draw(
            at: NSPoint(x: 196, y: 11),
            withAttributes: [
                .font: NSFont.monospacedSystemFont(ofSize: 8.5, weight: .bold),
                .foregroundColor: NSColor.hex(0x475569)
            ]
        )

        // 3) Koyu Akrilik Kaset Penceresi (x: 14, y: 40, w: 242, h: 112)
        let winRect = NSRect(x: 14, y: 40, width: 242, height: 112)
        let winPath = NSBezierPath(roundedRect: winRect, xRadius: 8, yRadius: 8)
        NSColor.hex(0x0A0E17).setFill()
        winPath.fill()
        NSColor.hex(0x94A3B8).withAlphaComponent(0.55).setStroke()
        winPath.lineWidth = 1.2
        winPath.stroke()

        // SONY C-60 Krem & Turuncu Kaset Etiketi (x: 22, y: 46, w: 226, h: 43)
        let labelRect = NSRect(x: 22, y: 46, width: 226, height: 43)
        let labelPath = NSBezierPath(roundedRect: labelRect, xRadius: 4.5, yRadius: 4.5)
        NSGraphicsContext.saveGraphicsState()
        labelPath.addClip()
        NSColor.hex(0xF5F1E6).setFill()
        NSRect(x: 22, y: 46, width: 226, height: 25).fill()
        NSColor.hex(0xE8561A).setFill()
        NSRect(x: 22, y: 71, width: 226, height: 18).fill()
        NSGraphicsContext.restoreGraphicsState()

        // "A" yüzü kutucuğu ve "C-60" baskısı
        let sideBox = NSRect(x: 26, y: 50, width: 12, height: 13)
        NSColor.hex(0x1E293B).setFill()
        sideBox.fill()
        NSString(string: "A").draw(
            at: NSPoint(x: 29, y: 50.5),
            withAttributes: [
                .font: NSFont.systemFont(ofSize: 9, weight: .black),
                .foregroundColor: NSColor.hex(0xF5F1E6)
            ]
        )
        NSString(string: "C-60").draw(
            at: NSPoint(x: 217, y: 51),
            withAttributes: [
                .font: NSFont.monospacedSystemFont(ofSize: 8.5, weight: .black),
                .foregroundColor: NSColor.hex(0xB45309)
            ]
        )

        // Kaset camı diyagonal parlama çizgisi
        let glare = NSBezierPath()
        glare.move(to: NSPoint(x: winRect.minX + 18, y: winRect.maxY))
        glare.line(to: NSPoint(x: winRect.minX + 54, y: winRect.minY))
        glare.line(to: NSPoint(x: winRect.minX + 68, y: winRect.minY))
        glare.line(to: NSPoint(x: winRect.minX + 32, y: winRect.maxY))
        glare.close()
        NSColor.white.withAlphaComponent(0.045).setFill()
        glare.fill()

        // 4) Sağ Sütun 3 Haneli Bant Sayacı Yuvası
        NSString(string: "COUNTER").draw(
            at: NSPoint(x: 277, y: 39),
            withAttributes: [
                .font: NSFont.monospacedSystemFont(ofSize: 7.5, weight: .bold),
                .foregroundColor: NSColor.hex(0x93C5FD)
            ]
        )
        let cntBox = NSRect(x: 268, y: 49, width: 60, height: 22)
        let cntPath = NSBezierPath(roundedRect: cntBox, xRadius: 4, yRadius: 4)
        NSColor.hex(0x070A10).setFill()
        cntPath.fill()
        NSColor.hex(0x94A3B8).withAlphaComponent(0.6).setStroke()
        cntPath.lineWidth = 1
        cntPath.stroke()

        // 5) Alt Fırçalanmış Gümüş Mekanik Tuş Şeridi (y: 175..224)
        let botStrip = NSRect(x: 0, y: 175, width: bounds.width, height: 49)
        silverGrad?.draw(in: botStrip, angle: 90)
        NSColor.hex(0x0A1426).setFill()
        NSRect(x: 0, y: 175, width: bounds.width, height: 1.2).fill()

        let slotWell = NSRect(x: 14, y: 181, width: 316, height: 36)
        NSColor.hex(0x1B2230).setFill()
        NSBezierPath(roundedRect: slotWell, xRadius: 5, yRadius: 5).fill()

        NSGraphicsContext.restoreGraphicsState()

        // Dış metalik gümüş çerçeve
        NSColor.hex(0xD5DCE6).withAlphaComponent(0.78).setStroke()
        outer.lineWidth = 1.4
        outer.stroke()
    }

    func setHotlineActive(_ active: Bool) {
        isHotlineActive = active
        hotlineBtn.isActiveState = active
        needsDisplay = true
    }

    @objc private func didToggleHotline() {
        bridge.toggleHotline(forceOff: false)
    }

    @objc private func didPrev() { bridge.previousSmart() }
    @objc private func didPlay() { bridge.play() }
    @objc private func didPause() { bridge.playPause() }
    @objc private func didNext() { bridge.nextSmart() }
    @objc private func didLike() { bridge.toggleLike() }
    @objc private func didExpand() { onExpandMain() }
    @objc private func didClose() { window?.orderOut(nil) }
}

// ============================================================================
// MARK: - PERSONA 2: AUTHENTIC 2007 IPOD CLASSIC OS MINI PLAYER (264 × 404)
// ============================================================================

/// Gerçek iPod Classic piezo Click Wheel tık sesi üreticisi (bellekte 2.8 ms PCM WAV)
private final class IPodClickAudio {
    static let shared = IPodClickAudio()
    private let clickData: Data
    private var lastTick: CFTimeInterval = 0

    var enabled: Bool {
        get {
            if UserDefaults.standard.object(forKey: "ytmIPodClickSound") == nil { return true }
            return UserDefaults.standard.bool(forKey: "ytmIPodClickSound")
        }
        set {
            UserDefaults.standard.set(newValue, forKey: "ytmIPodClickSound")
        }
    }

    private init() {
        let sampleRate = 44100
        let numSamples = 124 // ~2.8 ms
        var pcm = Data(capacity: numSamples * 2)
        for i in 0..<numSamples {
            let t = Double(i) / Double(sampleRate)
            let env = exp(-t * 1450.0)
            let wave = sin(2.0 * .pi * 2450.0 * t) * 0.65 + sin(2.0 * .pi * 4300.0 * t) * 0.35
            let val = Int16(max(-32767, min(32767, Int(wave * env * 22000.0))))
            var le = val.littleEndian
            withUnsafeBytes(of: &le) { pcm.append(contentsOf: $0) }
        }
        var wav = Data()
        func appendU32(_ v: UInt32) {
            var le = v.littleEndian
            withUnsafeBytes(of: &le) { wav.append(contentsOf: $0) }
        }
        func appendU16(_ v: UInt16) {
            var le = v.littleEndian
            withUnsafeBytes(of: &le) { wav.append(contentsOf: $0) }
        }
        wav.append("RIFF".data(using: .ascii)!)
        appendU32(UInt32(36 + pcm.count))
        wav.append("WAVE".data(using: .ascii)!)
        wav.append("fmt ".data(using: .ascii)!)
        appendU32(16)
        appendU16(1) // PCM
        appendU16(1) // Mono
        appendU32(UInt32(sampleRate))
        appendU32(UInt32(sampleRate * 2))
        appendU16(2)
        appendU16(16)
        wav.append("data".data(using: .ascii)!)
        appendU32(UInt32(pcm.count))
        wav.append(pcm)
        self.clickData = wav
    }

    func playTick() {
        guard enabled else { return }
        let now = CACurrentMediaTime()
        guard now - lastTick > 0.022 else { return }
        lastTick = now
        if let snd = NSSound(data: clickData) {
            snd.volume = 0.24
            snd.play()
        }
    }
}

private final class IPodClickWheelView: NSView {
    var onMenu: (() -> Void)?
    var onMenuLongPress: (() -> Void)?
    var onPrev: (() -> Void)?
    var onNext: (() -> Void)?
    var onPlayPause: (() -> Void)?
    var onCenterSelect: (() -> Void)?
    var onWheelStep: ((Int) -> Void)?

    private enum Zone {
        case none, center, menu, prev, next, playPause
    }

    private var pressedZone: Zone = .none
    private var isTrackingRing = false
    private var downPoint: NSPoint = .zero
    private var lastAngle: CGFloat = 0
    private var accumAngle: CGFloat = 0
    private var didScrubWheel = false
    private var didLongPressMenu = false
    private var menuHoldTimer: Timer?

    override var isFlipped: Bool { true }
    override var mouseDownCanMoveWindow: Bool { false }

    override func resetCursorRects() {
        addCursorRect(bounds, cursor: .pointingHand)
    }

    private func classify(_ pt: NSPoint) -> Zone {
        let c = NSPoint(x: bounds.midX, y: bounds.midY)
        let dx = pt.x - c.x
        let dy = pt.y - c.y
        let dist = hypot(dx, dy)
        let centerR = bounds.width * 0.178
        let outerR = bounds.width * 0.5
        if dist <= centerR { return .center }
        if dist > outerR { return .none }
        if abs(dy) >= abs(dx) {
            return dy < 0 ? .menu : .playPause
        } else {
            return dx < 0 ? .prev : .next
        }
    }

    override func mouseDown(with event: NSEvent) {
        let pt = convert(event.locationInWindow, from: nil)
        pressedZone = classify(pt)
        isTrackingRing = (pressedZone != .none && pressedZone != .center)
        downPoint = pt
        didScrubWheel = false
        didLongPressMenu = false
        accumAngle = 0
        lastAngle = atan2(pt.y - bounds.midY, pt.x - bounds.midX)
        menuHoldTimer?.invalidate()
        menuHoldTimer = nil

        if pressedZone != .none {
            NSHapticFeedbackManager.defaultPerformer.perform(.alignment, performanceTime: .now)
            IPodClickAudio.shared.playTick()
        }
        if pressedZone == .menu {
            menuHoldTimer = Timer.scheduledTimer(withTimeInterval: 0.55, repeats: false) { [weak self] _ in
                guard let self, self.window?.isVisible == true, self.pressedZone == .menu, !self.didScrubWheel else { return }
                self.didLongPressMenu = true
                NSHapticFeedbackManager.defaultPerformer.perform(.generic, performanceTime: .now)
                self.onMenuLongPress?()
            }
        }
        needsDisplay = true
    }

    override func mouseDragged(with event: NSEvent) {
        guard isTrackingRing else { return }
        let pt = convert(event.locationInWindow, from: nil)
        let c = NSPoint(x: bounds.midX, y: bounds.midY)
        let dist = hypot(pt.x - c.x, pt.y - c.y)
        guard dist > 22 else { return }

        let angle = atan2(pt.y - c.y, pt.x - c.x)
        var delta = angle - lastAngle
        if delta > .pi { delta -= 2 * .pi }
        if delta < -.pi { delta += 2 * .pi }
        lastAngle = angle
        accumAngle += delta

        let stepRad: CGFloat = 0.26
        while accumAngle >= stepRad {
            accumAngle -= stepRad
            if !didScrubWheel {
                didScrubWheel = true
                menuHoldTimer?.invalidate()
                menuHoldTimer = nil
                pressedZone = .none
                needsDisplay = true
            }
            onWheelStep?(1)
            NSHapticFeedbackManager.defaultPerformer.perform(.alignment, performanceTime: .now)
            IPodClickAudio.shared.playTick()
        }
        while accumAngle <= -stepRad {
            accumAngle += stepRad
            if !didScrubWheel {
                didScrubWheel = true
                menuHoldTimer?.invalidate()
                menuHoldTimer = nil
                pressedZone = .none
                needsDisplay = true
            }
            onWheelStep?(-1)
            NSHapticFeedbackManager.defaultPerformer.perform(.alignment, performanceTime: .now)
            IPodClickAudio.shared.playTick()
        }
    }

    override func viewDidHide() {
        super.viewDidHide()
        menuHoldTimer?.invalidate()
        menuHoldTimer = nil
    }

    override func mouseUp(with event: NSEvent) {
        menuHoldTimer?.invalidate()
        menuHoldTimer = nil
        let zone = pressedZone
        pressedZone = .none
        isTrackingRing = false
        needsDisplay = true

        guard !didScrubWheel, !didLongPressMenu else { return }
        let pt = convert(event.locationInWindow, from: nil)
        guard hypot(pt.x - downPoint.x, pt.y - downPoint.y) < 12 else { return }

        switch zone {
        case .menu: onMenu?()
        case .prev: onPrev?()
        case .next: onNext?()
        case .playPause: onPlayPause?()
        case .center: onCenterSelect?()
        case .none: break
        }
    }

    override func draw(_ dirtyRect: NSRect) {
        let wheelRect = bounds.insetBy(dx: 1, dy: 1)
        let wheelPath = NSBezierPath(ovalIn: wheelRect)

        // Polikarbonat beyaz/açık gri Click Wheel halkası
        NSGraphicsContext.saveGraphicsState()
        wheelPath.addClip()
        let ringGrad = NSGradient(starting: .hex(0xFDFDFE), ending: .hex(0xE9EDF4))
        ringGrad?.draw(in: wheelRect, angle: 90)
        NSGraphicsContext.restoreGraphicsState()

        NSColor.hex(0xABB3C2).setStroke()
        wheelPath.lineWidth = 1.2
        wheelPath.stroke()

        // MENU (üst)
        let pStyle = NSMutableParagraphStyle()
        pStyle.alignment = .center
        let menuColor = (pressedZone == .menu && !didScrubWheel) ? NSColor.hex(0x1D4ED8) : NSColor.hex(0x747E8F)
        NSString(string: "MENU").draw(
            in: NSRect(x: bounds.midX - 30, y: 15, width: 60, height: 14),
            withAttributes: [
                .font: NSFont.systemFont(ofSize: 9.8, weight: .bold),
                .foregroundColor: menuColor,
                .paragraphStyle: pStyle,
                .kern: 1.0
            ]
        )

        // Sol ⏮, Sağ ⏭, Alt ▶❚❚ ikonları
        let leftCol = (pressedZone == .prev && !didScrubWheel) ? NSColor.hex(0x1D4ED8) : NSColor.hex(0x747E8F)
        let rightCol = (pressedZone == .next && !didScrubWheel) ? NSColor.hex(0x1D4ED8) : NSColor.hex(0x747E8F)
        let botCol = (pressedZone == .playPause && !didScrubWheel) ? NSColor.hex(0x1D4ED8) : NSColor.hex(0x747E8F)

        drawSkipGlyph(center: NSPoint(x: 24, y: bounds.midY), forward: false, color: leftCol)
        drawSkipGlyph(center: NSPoint(x: bounds.maxX - 24, y: bounds.midY), forward: true, color: rightCol)
        drawPlayPauseGlyph(center: NSPoint(x: bounds.midX, y: bounds.maxY - 21), color: botCol)

        // Merkez 60×60 saf fırçalanmış alüminyum SELECT düğmesi (gerçek 2007 iPod Classic)
        let cDia: CGFloat = 60
        let centerRect = NSRect(x: bounds.midX - cDia / 2, y: bounds.midY - cDia / 2, width: cDia, height: cDia)
        let centerPath = NSBezierPath(ovalIn: centerRect)
        NSGraphicsContext.saveGraphicsState()
        centerPath.addClip()
        let cGrad = (pressedZone == .center)
            ? NSGradient(colors: [.hex(0xB4BECC), .hex(0xD3DAE4)])
            : NSGradient(colors: [.hex(0xEDF1F7), .hex(0xCFD7E2), .hex(0xB8C1CE)])
        cGrad?.draw(in: centerRect, angle: 90)
        // İnce içbükey parlama halkası
        let innerRing = NSBezierPath(ovalIn: centerRect.insetBy(dx: 1.2, dy: 1.2))
        NSColor.white.withAlphaComponent(pressedZone == .center ? 0.25 : 0.65).setStroke()
        innerRing.lineWidth = 1.0
        innerRing.stroke()
        NSGraphicsContext.restoreGraphicsState()

        NSColor.hex(0x96A0B2).setStroke()
        centerPath.lineWidth = 1.1
        centerPath.stroke()
    }

    private func drawSkipGlyph(center: NSPoint, forward: Bool, color: NSColor) {
        color.setFill()
        let dir: CGFloat = forward ? 1 : -1
        let t1 = NSBezierPath()
        t1.move(to: NSPoint(x: center.x - 5.5 * dir, y: center.y - 4))
        t1.line(to: NSPoint(x: center.x - 0.2 * dir, y: center.y))
        t1.line(to: NSPoint(x: center.x - 5.5 * dir, y: center.y + 4))
        t1.close()
        t1.fill()

        let t2 = NSBezierPath()
        t2.move(to: NSPoint(x: center.x - 0.5 * dir, y: center.y - 4))
        t2.line(to: NSPoint(x: center.x + 4.8 * dir, y: center.y))
        t2.line(to: NSPoint(x: center.x - 0.5 * dir, y: center.y + 4))
        t2.close()
        t2.fill()

        let barX = forward ? (center.x + 5.0) : (center.x - 6.5)
        NSRect(x: barX, y: center.y - 4, width: 1.5, height: 8).fill()
    }

    private func drawPlayPauseGlyph(center: NSPoint, color: NSColor) {
        color.setFill()
        let tri = NSBezierPath()
        tri.move(to: NSPoint(x: center.x - 6.5, y: center.y - 4))
        tri.line(to: NSPoint(x: center.x - 0.5, y: center.y))
        tri.line(to: NSPoint(x: center.x - 6.5, y: center.y + 4))
        tri.close()
        tri.fill()

        NSRect(x: center.x + 1.8, y: center.y - 4, width: 1.7, height: 8).fill()
        NSRect(x: center.x + 4.8, y: center.y - 4, width: 1.7, height: 8).fill()
    }
}

private struct IPodMenuRowModel {
    let title: String
    var detail: String = ""
    var hasChevron: Bool = true
    var isPlayingMarker: Bool = false
    var action: (() -> Void)?
}

/// Gerçek 2007 iPod Classic beyaz zebra-çizgili + parlak Apple Aqua mavi seçimli LCD menü listesi
private final class IPodLCDMenuView: NSView {
    var rows: [IPodMenuRowModel] = [] {
        didSet {
            if rows.isEmpty {
                selectedIndex = 0
                scrollOffset = 0
            } else {
                selectedIndex = max(0, min(selectedIndex, rows.count - 1))
                ensureSelectionVisible()
            }
            needsDisplay = true
        }
    }
    var selectedIndex: Int = 0 {
        didSet {
            ensureSelectionVisible()
            needsDisplay = true
        }
    }
    var emptyMessage: String = L10n.t("Yükleniyor…", "Loading…") { didSet { needsDisplay = true } }
    var onRowActivate: ((Int) -> Void)?

    private var scrollOffset: Int = 0
    private let visibleCount = 6
    private let rowHeight: CGFloat = 24
    private let topPad: CGFloat = 3

    override var isFlipped: Bool { true }
    override var mouseDownCanMoveWindow: Bool { false }

    override func resetCursorRects() {
        addCursorRect(bounds, cursor: .pointingHand)
    }

    func moveSelection(by delta: Int) {
        guard !rows.isEmpty else { return }
        let next = max(0, min(rows.count - 1, selectedIndex + delta))
        if next != selectedIndex {
            selectedIndex = next
        }
    }

    private func ensureSelectionVisible() {
        if selectedIndex < scrollOffset {
            scrollOffset = selectedIndex
        } else if selectedIndex >= scrollOffset + visibleCount {
            scrollOffset = selectedIndex - visibleCount + 1
        }
        let maxOff = max(0, rows.count - visibleCount)
        scrollOffset = max(0, min(scrollOffset, maxOff))
    }

    override func mouseDown(with event: NSEvent) {
        guard !rows.isEmpty else { return }
        let pt = convert(event.locationInWindow, from: nil)
        let localIdx = Int(floor((pt.y - topPad) / rowHeight))
        guard localIdx >= 0 && localIdx < visibleCount else { return }
        let idx = scrollOffset + localIdx
        guard idx >= 0 && idx < rows.count else { return }
        selectedIndex = idx
        NSHapticFeedbackManager.defaultPerformer.perform(.alignment, performanceTime: .now)
        IPodClickAudio.shared.playTick()
        onRowActivate?(idx)
    }

    override func draw(_ dirtyRect: NSRect) {
        NSColor.hex(0xFFFFFF).setFill()
        bounds.fill()

        if rows.isEmpty {
            let ps = NSMutableParagraphStyle()
            ps.alignment = .center
            NSString(string: emptyMessage).draw(
                in: NSRect(x: 12, y: bounds.midY - 10, width: bounds.width - 24, height: 20),
                withAttributes: [
                    .font: NSFont.systemFont(ofSize: 11, weight: .medium),
                    .foregroundColor: NSColor.hex(0x64748B),
                    .paragraphStyle: ps
                ]
            )
            return
        }

        let hasScroll = rows.count > visibleCount
        let contentW = hasScroll ? (bounds.width - 9) : bounds.width
        let truncLeft = NSMutableParagraphStyle()
        truncLeft.lineBreakMode = .byTruncatingTail
        let truncRight = NSMutableParagraphStyle()
        truncRight.alignment = .right
        truncRight.lineBreakMode = .byTruncatingTail

        for slot in 0..<visibleCount {
            let idx = scrollOffset + slot
            let rowRect = NSRect(x: 0, y: topPad + CGFloat(slot) * rowHeight, width: contentW, height: rowHeight)
            guard idx < rows.count else { continue }
            let item = rows[idx]
            let isSel = (idx == selectedIndex)

            if isSel {
                let hiGrad = NSGradient(starting: .hex(0x5BB0FF), ending: .hex(0x1668E3))
                hiGrad?.draw(in: rowRect, angle: 90)
                NSColor.hex(0x0E4FB5).setFill()
                NSRect(x: rowRect.minX, y: rowRect.maxY - 0.8, width: rowRect.width, height: 0.8).fill()
            } else {
                if slot % 2 == 1 {
                    NSColor.hex(0xF5F8FC).setFill()
                    rowRect.fill()
                }
                NSColor.hex(0xE6ECF5).setFill()
                NSRect(x: rowRect.minX, y: rowRect.maxY - 0.6, width: rowRect.width, height: 0.6).fill()
            }

            var leftX: CGFloat = 9
            if item.isPlayingMarker {
                NSString(string: "▶").draw(
                    at: NSPoint(x: 7, y: rowRect.minY + 6.5),
                    withAttributes: [
                        .font: NSFont.systemFont(ofSize: 8.5, weight: .bold),
                        .foregroundColor: isSel ? NSColor.white : NSColor.hex(0x176BE6)
                    ]
                )
                leftX = 19
            }

            var rightEdge = contentW - 8
            if item.hasChevron {
                let chev = "›"
                NSString(string: chev).draw(
                    in: NSRect(x: contentW - 16, y: rowRect.minY + 2.5, width: 10, height: 18),
                    withAttributes: [
                        .font: NSFont.systemFont(ofSize: 14, weight: .semibold),
                        .foregroundColor: isSel ? NSColor.white : NSColor.hex(0x94A3B8),
                        .paragraphStyle: truncRight
                    ]
                )
                rightEdge = contentW - 19
            }

            if !item.detail.isEmpty {
                let detW: CGFloat = min(78, contentW * 0.38)
                NSString(string: item.detail).draw(
                    in: NSRect(x: rightEdge - detW, y: rowRect.minY + 5.5, width: detW, height: 14),
                    withAttributes: [
                        .font: NSFont.systemFont(ofSize: 10, weight: isSel ? .semibold : .medium),
                        .foregroundColor: isSel ? NSColor.white.withAlphaComponent(0.92) : NSColor.hex(0x64748B),
                        .paragraphStyle: truncRight
                    ]
                )
                rightEdge -= (detW + 5)
            }

            NSString(string: item.title).draw(
                in: NSRect(x: leftX, y: rowRect.minY + 5, width: max(20, rightEdge - leftX), height: 15),
                withAttributes: [
                    .font: NSFont.systemFont(ofSize: 11.2, weight: isSel ? .bold : .semibold),
                    .foregroundColor: isSel ? NSColor.white : NSColor.hex(0x111827),
                    .paragraphStyle: truncLeft
                ]
            )
        }

        // Sağ kenar klasik iPod LCD kaydırma çubuğu
        if hasScroll {
            let trackRect = NSRect(x: bounds.width - 7, y: topPad + 2, width: 4.5, height: bounds.height - topPad * 2 - 4)
            NSColor.hex(0xE2E8F0).setFill()
            NSBezierPath(roundedRect: trackRect, xRadius: 2.2, yRadius: 2.2).fill()

            let frac = CGFloat(visibleCount) / CGFloat(rows.count)
            let thumbH = max(18, trackRect.height * frac)
            let maxOff = max(1, rows.count - visibleCount)
            let thumbY = trackRect.minY + (trackRect.height - thumbH) * (CGFloat(scrollOffset) / CGFloat(maxOff))
            let thumbRect = NSRect(x: trackRect.minX, y: thumbY, width: trackRect.width, height: thumbH)
            NSColor.hex(0x7D97BC).setFill()
            NSBezierPath(roundedRect: thumbRect, xRadius: 2.2, yRadius: 2.2).fill()
        }
    }
}

/// iPod Classic LCD Şarkı Sözleri Ekranı (Click Wheel ile pürüzsüz kaydırma)
private final class IPodLCDLyricsView: NSView {
    var lines: [String] = [L10n.t("Şarkı sözleri yükleniyor…", "Loading lyrics…")] {
        didSet {
            lineOffset = 0
            needsDisplay = true
        }
    }
    private var lineOffset: Int = 0
    private let visibleLines = 8

    override var isFlipped: Bool { true }
    override var mouseDownCanMoveWindow: Bool { false }

    func scroll(by delta: Int) {
        let maxOff = max(0, lines.count - visibleLines)
        lineOffset = max(0, min(maxOff, lineOffset + delta))
        needsDisplay = true
    }

    override func draw(_ dirtyRect: NSRect) {
        NSColor.hex(0xFAFBFD).setFill()
        bounds.fill()

        let hasScroll = lines.count > visibleLines
        let contentW = hasScroll ? (bounds.width - 20) : (bounds.width - 14)
        let ps = NSMutableParagraphStyle()
        ps.lineBreakMode = .byTruncatingTail

        for slot in 0..<visibleLines {
            let idx = lineOffset + slot
            guard idx < lines.count else { break }
            let y = 7 + CGFloat(slot) * 17.2
            NSString(string: lines[idx]).draw(
                in: NSRect(x: 9, y: y, width: contentW, height: 16),
                withAttributes: [
                    .font: NSFont.systemFont(ofSize: 10.5, weight: .medium),
                    .foregroundColor: NSColor.hex(0x1E293B),
                    .paragraphStyle: ps
                ]
            )
        }

        if hasScroll {
            let trackRect = NSRect(x: bounds.width - 7, y: 5, width: 4.5, height: bounds.height - 10)
            NSColor.hex(0xE2E8F0).setFill()
            NSBezierPath(roundedRect: trackRect, xRadius: 2.2, yRadius: 2.2).fill()
            let frac = CGFloat(visibleLines) / CGFloat(lines.count)
            let thumbH = max(16, trackRect.height * frac)
            let maxOff = max(1, lines.count - visibleLines)
            let thumbY = trackRect.minY + (trackRect.height - thumbH) * (CGFloat(lineOffset) / CGFloat(maxOff))
            NSColor.hex(0x7D97BC).setFill()
            NSBezierPath(roundedRect: NSRect(x: trackRect.minX, y: thumbY, width: trackRect.width, height: thumbH), xRadius: 2.2, yRadius: 2.2).fill()
        }
    }
}

/// iPod Now Playing alt bölge OSD'si (Ses çubuğu / Sarma ◇ modu / Beğeni modu)
private final class IPodNowPlayingOverlayBar: NSView {
    enum Mode: Equatable {
        case hidden
        case volume(Int)
        case scrub(progress: Double, pos: Double, dur: Double)
        case rating(liked: Bool)
    }

    var mode: Mode = .hidden {
        didSet {
            isHidden = (mode == .hidden)
            needsDisplay = true
        }
    }

    override var isFlipped: Bool { true }
    override var mouseDownCanMoveWindow: Bool { false }

    override func draw(_ dirtyRect: NSRect) {
        // Temiz LCD zeminle alt progress alanını kapla
        let bg = NSGradient(starting: .hex(0xF3F7FD), ending: .hex(0xECF2FA))
        bg?.draw(in: bounds, angle: 90)

        switch mode {
        case .hidden:
            return
        case .volume(let vol):
            let frac = CGFloat(max(0, min(100, vol))) / 100.0
            let barRect = NSRect(x: 20, y: 6, width: bounds.width - 40, height: 10)
            drawAquaTrack(in: barRect, frac: frac, diamond: false)

            NSString(string: "🔈").draw(at: NSPoint(x: 4, y: 3), withAttributes: [.font: NSFont.systemFont(ofSize: 10)])
            NSString(string: "🔊").draw(at: NSPoint(x: bounds.width - 17, y: 3), withAttributes: [.font: NSFont.systemFont(ofSize: 10)])

            let ps = NSMutableParagraphStyle()
            ps.alignment = .center
            NSString(string: L10n.t("Ses • %\(vol)", "Volume • \(vol)%")).draw(
                in: NSRect(x: 0, y: 20, width: bounds.width, height: 14),
                withAttributes: [
                    .font: NSFont.monospacedDigitSystemFont(ofSize: 9.5, weight: .bold),
                    .foregroundColor: NSColor.hex(0x1E3A8A),
                    .paragraphStyle: ps
                ]
            )
        case .scrub(let prog, let pos, let dur):
            let barRect = NSRect(x: 10, y: 6, width: bounds.width - 20, height: 10)
            drawAquaTrack(in: barRect, frac: CGFloat(max(0, min(1, prog))), diamond: true)

            NSString(string: MiniTimeFmt.mmss(pos)).draw(
                in: NSRect(x: 10, y: 20, width: 48, height: 14),
                withAttributes: [
                    .font: NSFont.monospacedDigitSystemFont(ofSize: 9.5, weight: .bold),
                    .foregroundColor: NSColor.hex(0x1D4ED8)
                ]
            )
            let psC = NSMutableParagraphStyle()
            psC.alignment = .center
            NSString(string: L10n.t("◆ SARMA", "◆ SCRUB")).draw(
                in: NSRect(x: 58, y: 20, width: bounds.width - 116, height: 14),
                withAttributes: [
                    .font: NSFont.systemFont(ofSize: 8.8, weight: .heavy),
                    .foregroundColor: NSColor.hex(0x176BE6),
                    .paragraphStyle: psC
                ]
            )
            let psR = NSMutableParagraphStyle()
            psR.alignment = .right
            NSString(string: MiniTimeFmt.remaining(pos, duration: dur)).draw(
                in: NSRect(x: bounds.width - 58, y: 20, width: 48, height: 14),
                withAttributes: [
                    .font: NSFont.monospacedDigitSystemFont(ofSize: 9.5, weight: .bold),
                    .foregroundColor: NSColor.hex(0x1D4ED8),
                    .paragraphStyle: psR
                ]
            )
        case .rating(let liked):
            let ps = NSMutableParagraphStyle()
            ps.alignment = .center
            let heart = liked ? L10n.t("♥  BEĞENİLDİ", "♥  LIKED") : L10n.t("♡  BEĞEN", "♡  LIKE")
            NSString(string: heart).draw(
                in: NSRect(x: 6, y: 3, width: bounds.width - 12, height: 16),
                withAttributes: [
                    .font: NSFont.systemFont(ofSize: 12, weight: .bold),
                    .foregroundColor: liked ? NSColor.hex(0xE11D48) : NSColor.hex(0x475569),
                    .paragraphStyle: ps
                ]
            )
            NSString(string: L10n.t("Çarkı çevir: ♥ Beğen / ♡ Geri Al", "Scroll wheel: ♥ Like / ♡ Undo")).draw(
                in: NSRect(x: 6, y: 20, width: bounds.width - 12, height: 13),
                withAttributes: [
                    .font: NSFont.systemFont(ofSize: 9, weight: .medium),
                    .foregroundColor: NSColor.hex(0x64748B),
                    .paragraphStyle: ps
                ]
            )
        }
    }

    private func drawAquaTrack(in rect: NSRect, frac: CGFloat, diamond: Bool) {
        let trackPath = NSBezierPath(roundedRect: rect, xRadius: 5, yRadius: 5)
        NSColor.hex(0xD8E1EE).setFill()
        trackPath.fill()
        NSColor.hex(0xA6B4C8).setStroke()
        trackPath.lineWidth = 0.8
        trackPath.stroke()

        let fillW = max(0, rect.width * frac)
        if fillW > 1 {
            NSGraphicsContext.saveGraphicsState()
            trackPath.addClip()
            let fillRect = NSRect(x: rect.minX, y: rect.minY, width: fillW, height: rect.height)
            let g = NSGradient(colors: [.hex(0x7CC3FF), .hex(0x1F7BFF), .hex(0x1258C9)])
            g?.draw(in: fillRect, angle: 90)
            NSGraphicsContext.restoreGraphicsState()
        }

        if diamond {
            let cx = rect.minX + max(5, min(rect.width - 5, fillW))
            let cy = rect.midY
            let dPath = NSBezierPath()
            dPath.move(to: NSPoint(x: cx, y: cy - 6))
            dPath.line(to: NSPoint(x: cx + 6, y: cy))
            dPath.line(to: NSPoint(x: cx, y: cy + 6))
            dPath.line(to: NSPoint(x: cx - 6, y: cy))
            dPath.close()
            NSColor.white.setFill()
            dPath.fill()
            NSColor.hex(0x1358BE).setStroke()
            dPath.lineWidth = 1.2
            dPath.stroke()
        }
    }
}

private final class IPodFlippedView: NSView {
    override var isFlipped: Bool { true }
}

private final class IPodPersonaView: NSView {
    private enum Screen: Equatable {
        case nowPlaying
        case rootMenu
        case queue
        case playlists
        case playlistDetail(browseId: String, title: String)
        case history
        case workSleep
        case lyrics
        case settings
    }

    private enum NPSubMode: Equatable {
        case normal
        case scrub
        case rating
    }

    private let bridge: PlayerBridge
    private let onExpandMain: () -> Void
    private let onOpenArtist: () -> Void

    // LCD Viewport kabuğu (y: 26..196, x: 18..246 -> 228×170; üst 20px status bar, alt 150px viewport)
    private let lcdViewport = IPodFlippedView()
    private let nowPlayingContainer = IPodFlippedView()
    private let menuView = IPodLCDMenuView()
    private let lyricsView = IPodLCDLyricsView()

    // Now Playing alt bileşenleri (lcdViewport içindeki 228×150 koordinatlarında)
    private let trackIndexLabel = NSTextField(labelWithString: "")
    private let lcdLikeButton = NSButton()
    private let artView = NSImageView()
    private let titleLabel = NSTextField(labelWithString: "Yoopla")
    private let artistButton = ClickableArtistButton()
    private let albumLabel = NSTextField(labelWithString: "iPod Classic")
    private let progressBar = InteractiveProgressBar()
    private let elapsedLabel = NSTextField(labelWithString: "0:00")
    private let remainingLabel = NSTextField(labelWithString: "-0:00")
    private let npOverlayBar = IPodNowPlayingOverlayBar()

    // LCD içi anlık durum bildirimi (HUD)
    private let hudPill = NSTextField(labelWithString: "")
    private var hudTimer: Timer?
    private var expandBtn: NSButton?
    private var closeBtn: NSButton?

    private let clickWheel = IPodClickWheelView()

    private var navStack: [Screen] = [.nowPlaying]
    private var selectionMemory: [String: Int] = [:]
    private var npSubMode: NPSubMode = .normal
    private var npModeRevertTimer: Timer?
    private var volumeOsdTimer: Timer?
    private var isShowingVolumeOsd = false

    private var trackState = TrackState()
    private var snapshot = IPodSnapshotData()
    private var playlistCache: [String: IPodPlaylistDetailData] = [:]
    private var lastLyrics: IPodLyricsData?
    private var scrollWheelAccum: CGFloat = 0

    override var isFlipped: Bool { true }

    private var currentScreen: Screen { navStack.last ?? .nowPlaying }

    init(bridge: PlayerBridge, onExpandMain: @escaping () -> Void, onOpenArtist: @escaping () -> Void) {
        self.bridge = bridge
        self.onExpandMain = onExpandMain
        self.onOpenArtist = onOpenArtist
        super.init(frame: NSRect(x: 0, y: 0, width: 264, height: 404))
        wantsLayer = true
        setupSubviews()
        applyCurrentScreen(transition: nil)
    }

    required init?(coder: NSCoder) { fatalError() }

    deinit {
        hudTimer?.invalidate()
        npModeRevertTimer?.invalidate()
        volumeOsdTimer?.invalidate()
    }

    private func setupSubviews() {
        // Üst çerçevede büyüt & kapat ikonları
        let exp = makeWindowIconButton(
            symbol: "arrow.up.left.and.arrow.down.right",
            size: 9.5,
            frame: NSRect(x: 210, y: 5, width: 17, height: 17),
            tint: .hex(0x475569),
            target: self,
            action: #selector(didExpand),
            tooltip: L10n.t("Ana pencereyi göster", "Show main window")
        )
        let cls = makeWindowIconButton(
            symbol: "xmark",
            size: 10,
            frame: NSRect(x: 230, y: 5, width: 17, height: 17),
            tint: .hex(0x475569),
            target: self,
            action: #selector(didClose),
            tooltip: L10n.t("Mini oynatıcıyı kapat", "Close mini player")
        )
        expandBtn = exp
        closeBtn = cls
        addSubview(exp)
        addSubview(cls)

        // LCD Viewport (status bar altı: x: 18, y: 46, w: 228, h: 150)
        lcdViewport.frame = NSRect(x: 18, y: 46, width: 228, height: 150)
        lcdViewport.wantsLayer = true
        lcdViewport.layer?.masksToBounds = true
        lcdViewport.layer?.cornerRadius = 5
        lcdViewport.layer?.maskedCorners = [.layerMinXMaxYCorner, .layerMaxXMaxYCorner]
        addSubview(lcdViewport)

        // 1) Now Playing Konteyneri
        nowPlayingContainer.frame = lcdViewport.bounds
        nowPlayingContainer.wantsLayer = true
        lcdViewport.addSubview(nowPlayingContainer)

        trackIndexLabel.frame = NSRect(x: 10, y: 4, width: 110, height: 13)
        trackIndexLabel.font = .monospacedDigitSystemFont(ofSize: 9.5, weight: .bold)
        trackIndexLabel.textColor = .hex(0x64748B)
        nowPlayingContainer.addSubview(trackIndexLabel)

        lcdLikeButton.frame = NSRect(x: 196, y: 1, width: 24, height: 18)
        lcdLikeButton.isBordered = false
        lcdLikeButton.title = "♡"
        lcdLikeButton.font = .systemFont(ofSize: 12, weight: .bold)
        lcdLikeButton.contentTintColor = .hex(0x64748B)
        lcdLikeButton.target = self
        lcdLikeButton.action = #selector(didTapLike)
        lcdLikeButton.toolTip = L10n.t("Beğen", "Like")
        nowPlayingContainer.addSubview(lcdLikeButton)

        artView.frame = NSRect(x: 10, y: 20, width: 70, height: 70)
        artView.imageScaling = .scaleProportionallyUpOrDown
        artView.wantsLayer = true
        artView.layer?.cornerRadius = 5
        artView.layer?.masksToBounds = true
        artView.layer?.borderWidth = 0.8
        artView.layer?.borderColor = NSColor.hex(0xCBD5E1).cgColor
        artView.layer?.backgroundColor = NSColor.hex(0xE2E8F0).cgColor
        let artClick = NSClickGestureRecognizer(target: self, action: #selector(didExpand))
        artView.addGestureRecognizer(artClick)
        nowPlayingContainer.addSubview(artView)

        titleLabel.frame = NSRect(x: 88, y: 21, width: 130, height: 32)
        titleLabel.font = .systemFont(ofSize: 11.5, weight: .bold)
        titleLabel.textColor = .hex(0x0F172A)
        titleLabel.maximumNumberOfLines = 2
        titleLabel.cell?.wraps = true
        titleLabel.cell?.truncatesLastVisibleLine = true
        nowPlayingContainer.addSubview(titleLabel)

        artistButton.frame = NSRect(x: 88, y: 55, width: 130, height: 16)
        artistButton.textFont = .systemFont(ofSize: 10.5, weight: .semibold)
        artistButton.normalColor = .hex(0x2563EB)
        artistButton.hoverColor = .hex(0x1E3A8A)
        artistButton.onArtistClick = { [weak self] in self?.onOpenArtist() }
        nowPlayingContainer.addSubview(artistButton)

        albumLabel.frame = NSRect(x: 88, y: 72, width: 130, height: 14)
        albumLabel.font = .systemFont(ofSize: 9.5, weight: .medium)
        albumLabel.textColor = .hex(0x64748B)
        albumLabel.lineBreakMode = .byTruncatingTail
        nowPlayingContainer.addSubview(albumLabel)

        progressBar.frame = NSRect(x: 10, y: 104, width: 208, height: 12)
        progressBar.style = .aquaGloss
        progressBar.onSeek = { [weak self] frac in
            guard let self, self.trackState.duration > 0 else { return }
            self.bridge.seek(to: frac * self.trackState.duration)
        }
        nowPlayingContainer.addSubview(progressBar)

        elapsedLabel.frame = NSRect(x: 10, y: 120, width: 70, height: 14)
        elapsedLabel.font = .monospacedDigitSystemFont(ofSize: 9.5, weight: .bold)
        elapsedLabel.textColor = .hex(0x334155)
        nowPlayingContainer.addSubview(elapsedLabel)

        remainingLabel.frame = NSRect(x: 148, y: 120, width: 70, height: 14)
        remainingLabel.alignment = .right
        remainingLabel.font = .monospacedDigitSystemFont(ofSize: 9.5, weight: .bold)
        remainingLabel.textColor = .hex(0x334155)
        nowPlayingContainer.addSubview(remainingLabel)

        npOverlayBar.frame = NSRect(x: 0, y: 98, width: 228, height: 40)
        npOverlayBar.isHidden = true
        nowPlayingContainer.addSubview(npOverlayBar)

        // 2) Hiyerarşik iPod Menü Listesi
        menuView.frame = lcdViewport.bounds
        menuView.onRowActivate = { [weak self] idx in
            self?.activateMenuRow(at: idx)
        }
        menuView.isHidden = true
        lcdViewport.addSubview(menuView)

        // 3) Kaydırılabilir Şarkı Sözleri Ekranı
        lyricsView.frame = lcdViewport.bounds
        lyricsView.isHidden = true
        lcdViewport.addSubview(lyricsView)

        // LCD içi kısa bildirim kapsülü
        hudPill.frame = NSRect(x: 24, y: 124, width: 180, height: 20)
        hudPill.alignment = .center
        hudPill.font = .systemFont(ofSize: 10, weight: .bold)
        hudPill.textColor = .white
        hudPill.wantsLayer = true
        hudPill.layer?.backgroundColor = NSColor.hex(0x0F172A, alpha: 0.86).cgColor
        hudPill.layer?.cornerRadius = 10
        hudPill.isHidden = true
        lcdViewport.addSubview(hudPill)

        // 170×170 Gerçek iPod Classic Click Wheel
        clickWheel.frame = NSRect(x: 47, y: 214, width: 170, height: 170)
        clickWheel.onMenu = { [weak self] in self?.handleMenuPress() }
        clickWheel.onMenuLongPress = { [weak self] in self?.jumpToRootMenu() }
        clickWheel.onPrev = { [weak self] in self?.bridge.previousSmart() }
        clickWheel.onNext = { [weak self] in self?.bridge.nextSmart() }
        clickWheel.onPlayPause = { [weak self] in self?.bridge.playPause() }
        clickWheel.onCenterSelect = { [weak self] in self?.handleCenterSelect() }
        clickWheel.onWheelStep = { [weak self] step in self?.handleWheelStep(step) }
        addSubview(clickWheel)
    }

    // MARK: - Canlı Veri Güncellemeleri

    func onBecomeVisible() {
        bridge.requestIPodSnapshot()
    }

    func refreshLocalization() {
        expandBtn?.toolTip = L10n.t("Ana pencereyi göster", "Show main window")
        closeBtn?.toolTip = L10n.t("Mini oynatıcıyı kapat", "Close mini player")
        lcdLikeButton.toolTip = L10n.t("Beğen", "Like")
        artistButton.refreshLocalization()

        artistButton.artistText = trackState.artist.isEmpty ? L10n.t("Şarkı seçin", "Select a track") : trackState.artist
        if trackState.album.isEmpty {
            albumLabel.stringValue = trackState.liked ? L10n.t("♥ Beğenilen Parça", "♥ Liked Track") : L10n.t("Şu An Çalıyor", "Now Playing")
        }
        if currentScreen == .lyrics {
            if let lyr = lastLyrics, lyr.lines.isEmpty {
                lyricsView.lines = [L10n.t("Şarkı sözü bulunamadı.", "No lyrics found.")]
            } else if lastLyrics == nil {
                lyricsView.lines = [L10n.t("Şarkı sözleri yükleniyor…", "Loading lyrics…")]
            }
        } else if currentScreen != .nowPlaying {
            rebuildMenuRows(preserveSelection: true)
        }
        npOverlayBar.needsDisplay = true
        needsDisplay = true
    }

    func update(state: TrackState, artwork: NSImage?) {
        let trackChanged = state.title != trackState.title || state.artist != trackState.artist
        trackState = state

        titleLabel.stringValue = state.title.isEmpty ? "Yoopla" : state.title
        artistButton.artistText = state.artist.isEmpty ? L10n.t("Şarkı seçin", "Select a track") : state.artist
        artistButton.isArtistInteractive = !state.artist.isEmpty

        if !state.album.isEmpty {
            albumLabel.stringValue = state.album
        } else {
            albumLabel.stringValue = state.liked ? L10n.t("♥ Beğenilen Parça", "♥ Liked Track") : L10n.t("Şu An Çalıyor", "Now Playing")
        }

        lcdLikeButton.title = state.liked ? "♥" : "♡"
        lcdLikeButton.contentTintColor = state.liked ? .hex(0xE11D48) : .hex(0x94A3B8)

        progressBar.progress = state.duration > 0 ? state.position / state.duration : 0
        elapsedLabel.stringValue = MiniTimeFmt.mmss(state.position)
        remainingLabel.stringValue = MiniTimeFmt.remaining(state.position, duration: state.duration)

        if let artwork {
            artView.image = artwork
            artView.contentTintColor = nil
        } else {
            artView.image = NSImage(systemSymbolName: "music.note", accessibilityDescription: nil)
            artView.contentTintColor = .hex(0x94A3B8)
        }

        if npSubMode == .scrub {
            let prog = state.duration > 0 ? state.position / state.duration : 0
            npOverlayBar.mode = .scrub(progress: prog, pos: state.position, dur: state.duration)
        } else if npSubMode == .rating {
            npOverlayBar.mode = .rating(liked: state.liked)
        }

        if trackChanged {
            bridge.requestIPodSnapshot()
            if case .lyrics = currentScreen {
                lastLyrics = nil
                lyricsView.lines = [L10n.t("Şarkı sözleri yükleniyor…", "Loading lyrics…")]
                bridge.ipodFetchLyrics()
            }
        }
        needsDisplay = true
    }

    func updateSnapshot(_ snap: IPodSnapshotData) {
        guard snap != snapshot else { return }
        snapshot = snap
        if snap.queueTotal > 0 {
            trackIndexLabel.stringValue = "\(snap.queueIndex) / \(snap.queueTotal)"
        } else {
            trackIndexLabel.stringValue = ""
        }
        if currentScreen != .nowPlaying && currentScreen != .lyrics {
            rebuildMenuRows(preserveSelection: true)
        }
        needsDisplay = true
    }

    func updatePlaylistDetail(_ det: IPodPlaylistDetailData) {
        playlistCache[det.browseId] = det
        if case .playlistDetail(let bid, _) = currentScreen, bid == det.browseId {
            rebuildMenuRows(preserveSelection: true)
        }
    }

    func updateLyrics(_ lyr: IPodLyricsData) {
        if !lyr.title.isEmpty && !trackState.title.isEmpty {
            let incoming = lyr.title.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
            let current = trackState.title.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
            if incoming != current && !current.contains(incoming) && !incoming.contains(current) {
                return
            }
        }
        lastLyrics = lyr
        lyricsView.lines = lyr.lines.isEmpty ? [L10n.t("Şarkı sözü bulunamadı.", "No lyrics found.")] : lyr.lines
    }

    // MARK: - Gerçek iPod Classic Navigasyon ve Click Wheel Mantığı

    func performCommand(_ cmd: String) {
        switch cmd.lowercased() {
        case "menu": handleMenuPress()
        case "root": jumpToRootMenu()
        case "nowplaying": navigateToNowPlaying()
        case "select", "enter": handleCenterSelect()
        case "down": handleWheelStep(1)
        case "up": handleWheelStep(-1)
        case "playpause": bridge.playPause()
        default: break
        }
    }

    func handleKeyEvent(_ event: NSEvent) -> Bool {
        switch event.keyCode {
        case 126: // Up arrow
            handleWheelStep(-1)
            IPodClickAudio.shared.playTick()
            return true
        case 125: // Down arrow
            handleWheelStep(1)
            IPodClickAudio.shared.playTick()
            return true
        case 36, 76, 124: // Return / Enter / Right arrow
            handleCenterSelect()
            IPodClickAudio.shared.playTick()
            return true
        case 53, 123, 51: // Esc / Left arrow / Delete
            handleMenuPress()
            IPodClickAudio.shared.playTick()
            return true
        case 49: // Space
            bridge.playPause()
            return true
        default:
            return false
        }
    }

    override func scrollWheel(with event: NSEvent) {
        let dy = event.scrollingDeltaY
        guard abs(dy) > 0.1 else { return }
        let mult: CGFloat = event.hasPreciseScrollingDeltas ? 0.08 : 0.8
        scrollWheelAccum += (event.isDirectionInvertedFromDevice ? dy : -dy) * mult
        while scrollWheelAccum >= 1.0 {
            scrollWheelAccum -= 1.0
            handleWheelStep(1)
        }
        while scrollWheelAccum <= -1.0 {
            scrollWheelAccum += 1.0
            handleWheelStep(-1)
        }
    }

    private func screenKey(_ s: Screen) -> String {
        switch s {
        case .nowPlaying: return "np"
        case .rootMenu: return "root"
        case .queue: return "queue"
        case .playlists: return "playlists"
        case .playlistDetail(let bid, _): return "pl:\(bid)"
        case .history: return "history"
        case .workSleep: return "work"
        case .lyrics: return "lyrics"
        case .settings: return "settings"
        }
    }

    private func screenTitle(_ s: Screen) -> String {
        switch s {
        case .nowPlaying: return L10n.t("Şu An Çalıyor", "Now Playing")
        case .rootMenu: return "iPod"
        case .queue: return L10n.t("Sıradaki", "Up Next")
        case .playlists: return L10n.t("Çalma Listeleri", "Playlists")
        case .playlistDetail(_, let title): return title
        case .history: return L10n.t("Son Dinlenenler", "Recently Played")
        case .workSleep: return L10n.t("Work & Uyku", "Work & Sleep")
        case .lyrics: return L10n.t("Şarkı Sözleri", "Lyrics")
        case .settings: return L10n.t("Ayarlar", "Settings")
        }
    }

    private func pushScreen(_ next: Screen) {
        selectionMemory[screenKey(currentScreen)] = menuView.selectedIndex
        navStack.append(next)
        applyCurrentScreen(transition: .fromRight)
    }

    private func handleMenuPress() {
        resetNPSubMode()
        if navStack.count > 1 {
            selectionMemory[screenKey(currentScreen)] = menuView.selectedIndex
            navStack.removeLast()
            applyCurrentScreen(transition: .fromLeft)
            return
        }
        // Kök ekrandaysak Now Playing <-> iPod Ana Menü arasında anında geçiş yap!
        if currentScreen == .nowPlaying {
            navStack = [.rootMenu]
            bridge.requestIPodSnapshot()
            applyCurrentScreen(transition: .fromLeft)
        } else {
            navStack = [.nowPlaying]
            applyCurrentScreen(transition: .fromRight)
        }
    }

    private func jumpToRootMenu() {
        resetNPSubMode()
        navStack = [.rootMenu]
        bridge.requestIPodSnapshot()
        applyCurrentScreen(transition: .fromLeft)
    }

    private func navigateToNowPlaying() {
        resetNPSubMode()
        navStack = [.rootMenu, .nowPlaying]
        applyCurrentScreen(transition: .fromRight)
    }

    private func handleCenterSelect() {
        switch currentScreen {
        case .nowPlaying:
            // Gerçek 2007 iPod Classic gibi: Normal -> Sarma (Scrub ◆) -> Beğeni (♥) -> Normal
            hideVolumeOsd()
            switch npSubMode {
            case .normal:
                npSubMode = .scrub
                let prog = trackState.duration > 0 ? trackState.position / trackState.duration : 0
                npOverlayBar.mode = .scrub(progress: prog, pos: trackState.position, dur: trackState.duration)
                scheduleNPModeRevert()
            case .scrub:
                npSubMode = .rating
                npOverlayBar.mode = .rating(liked: trackState.liked)
                scheduleNPModeRevert()
            case .rating:
                resetNPSubMode()
            }
        case .lyrics:
            handleMenuPress()
        default:
            activateMenuRow(at: menuView.selectedIndex)
        }
    }

    private func handleWheelStep(_ step: Int) {
        switch currentScreen {
        case .nowPlaying:
            switch npSubMode {
            case .normal:
                let delta = step * 4
                snapshot.volume = max(0, min(100, snapshot.volume + delta))
                bridge.setVolumePercent(snapshot.volume)
                showVolumeOsd(snapshot.volume)
            case .scrub:
                guard trackState.duration > 0 else { return }
                let nextPos = max(0, min(trackState.duration, trackState.position + Double(step * 5)))
                trackState.position = nextPos
                bridge.seek(to: nextPos)
                npOverlayBar.mode = .scrub(progress: nextPos / trackState.duration, pos: nextPos, dur: trackState.duration)
                scheduleNPModeRevert()
            case .rating:
                let wantLike = step > 0
                if trackState.liked != wantLike {
                    trackState.liked = wantLike
                    bridge.setLiked(wantLike)
                    lcdLikeButton.title = wantLike ? "♥" : "♡"
                    lcdLikeButton.contentTintColor = wantLike ? .hex(0xE11D48) : .hex(0x94A3B8)
                }
                npOverlayBar.mode = .rating(liked: wantLike)
                scheduleNPModeRevert()
            }
        case .lyrics:
            lyricsView.scroll(by: step)
        default:
            menuView.moveSelection(by: step)
        }
    }

    private func activateMenuRow(at index: Int) {
        guard index >= 0 && index < menuView.rows.count else { return }
        menuView.rows[index].action?()
    }

    private func applyCurrentScreen(transition: CATransitionSubtype?) {
        if let subtype = transition {
            let tr = CATransition()
            tr.type = .push
            tr.subtype = subtype
            tr.duration = 0.20
            tr.timingFunction = CAMediaTimingFunction(name: .easeOut)
            lcdViewport.layer?.add(tr, forKey: "ipodSlide")
        }

        switch currentScreen {
        case .nowPlaying:
            nowPlayingContainer.isHidden = false
            menuView.isHidden = true
            lyricsView.isHidden = true
        case .lyrics:
            nowPlayingContainer.isHidden = true
            menuView.isHidden = true
            lyricsView.isHidden = false
            lastLyrics = nil
            lyricsView.lines = [L10n.t("Şarkı sözleri yükleniyor…", "Loading lyrics…")]
            bridge.ipodFetchLyrics()
        default:
            nowPlayingContainer.isHidden = true
            lyricsView.isHidden = true
            menuView.isHidden = false
            rebuildMenuRows(preserveSelection: false)
        }
        needsDisplay = true
    }

    private func rebuildMenuRows(preserveSelection: Bool) {
        let prevIdx = preserveSelection ? menuView.selectedIndex : (selectionMemory[screenKey(currentScreen)] ?? 0)
        var items: [IPodMenuRowModel] = []

        switch currentScreen {
        case .rootMenu:
            let npSub = trackState.title.isEmpty ? "" : (trackState.playing ? "▶" : "❚❚")
            let qDetail = snapshot.queueTotal > 0 ? "\(snapshot.queueTotal)" : ""
            items = [
                IPodMenuRowModel(title: L10n.t("Şu An Çalıyor", "Now Playing"), detail: npSub, hasChevron: true, isPlayingMarker: trackState.playing) { [weak self] in
                    self?.pushScreen(.nowPlaying)
                },
                IPodMenuRowModel(title: L10n.t("Sıradaki Şarkılar", "Up Next"), detail: qDetail, hasChevron: true) { [weak self] in
                    self?.bridge.requestIPodSnapshot()
                    self?.pushScreen(.queue)
                },
                IPodMenuRowModel(title: L10n.t("Çalma Listelerim", "Playlists"), detail: snapshot.playlists.isEmpty ? "" : "\(snapshot.playlists.count)", hasChevron: true) { [weak self] in
                    self?.bridge.requestIPodSnapshot()
                    self?.pushScreen(.playlists)
                },
                IPodMenuRowModel(title: L10n.t("Son Dinlenenler", "Recently Played"), detail: snapshot.history.isEmpty ? "" : "\(snapshot.history.count)", hasChevron: true) { [weak self] in
                    self?.bridge.requestIPodSnapshot()
                    self?.pushScreen(.history)
                },
                IPodMenuRowModel(title: L10n.t("Work & Uyku", "Work & Sleep"), detail: L10n.t("Sözsüz", "Instrumental"), hasChevron: true) { [weak self] in
                    self?.pushScreen(.workSleep)
                },
                IPodMenuRowModel(title: L10n.t("Şarkı Sözleri", "Lyrics"), detail: "", hasChevron: true) { [weak self] in
                    self?.pushScreen(.lyrics)
                },
                IPodMenuRowModel(title: L10n.t("Karışık Çal", "Shuffle"), detail: snapshot.shuffleActive ? L10n.t("Açık", "On") : "", hasChevron: false) { [weak self] in
                    guard let self else { return }
                    self.bridge.ipodToggleShuffle()
                    self.showHUD(self.snapshot.shuffleActive ? L10n.t("Karışık: Kapalı", "Shuffle: Off") : L10n.t("Karışık: Açık", "Shuffle: On"))
                },
                IPodMenuRowModel(title: L10n.t("Ayarlar", "Settings"), detail: "", hasChevron: true) { [weak self] in
                    self?.pushScreen(.settings)
                }
            ]
            menuView.emptyMessage = L10n.t("Menü hazır", "Menu ready")

        case .queue:
            items = snapshot.queue.map { tr in
                IPodMenuRowModel(
                    title: tr.title.isEmpty ? L10n.t("Parça", "Track") : tr.title,
                    detail: tr.duration.isEmpty ? tr.artist : tr.duration,
                    hasChevron: false,
                    isPlayingMarker: tr.active
                ) { [weak self] in
                    self?.bridge.ipodPlayTrack(videoId: tr.videoId, playlistId: tr.playlistId)
                    self?.navigateToNowPlaying()
                }
            }
            menuView.emptyMessage = L10n.t("Sıradaki parça yok", "Queue is empty")

        case .playlists:
            items = snapshot.playlists.map { pl in
                IPodMenuRowModel(
                    title: pl.title,
                    detail: "",
                    hasChevron: true
                ) { [weak self] in
                    guard let self else { return }
                    if !pl.browseId.isEmpty {
                        self.bridge.ipodFetchPlaylist(browseId: pl.browseId)
                        self.pushScreen(.playlistDetail(browseId: pl.browseId, title: pl.title))
                    } else if !pl.videoId.isEmpty {
                        self.bridge.ipodPlayTrack(videoId: pl.videoId, playlistId: pl.playlistId)
                        self.navigateToNowPlaying()
                    }
                }
            }
            menuView.emptyMessage = L10n.t("Çalma listesi bulunamadı", "No playlists found")

        case .playlistDetail(let bid, _):
            if let det = playlistCache[bid] {
                items.append(IPodMenuRowModel(title: L10n.t("Tümünü Çal", "Play All"), detail: L10n.t("\(det.tracks.count) parça", "\(det.tracks.count) tracks"), hasChevron: false, isPlayingMarker: true) { [weak self] in
                    self?.bridge.ipodPlayPlaylist(browseId: bid, shuffle: false)
                    self?.navigateToNowPlaying()
                })
                items.append(IPodMenuRowModel(title: L10n.t("Karışık Çal", "Shuffle Play"), detail: "⇄", hasChevron: false) { [weak self] in
                    self?.bridge.ipodPlayPlaylist(browseId: bid, shuffle: true)
                    self?.navigateToNowPlaying()
                })
                for tr in det.tracks {
                    items.append(IPodMenuRowModel(
                        title: tr.title,
                        detail: tr.duration.isEmpty ? tr.artist : tr.duration,
                        hasChevron: false,
                        isPlayingMarker: tr.active
                    ) { [weak self] in
                        self?.bridge.ipodPlayTrack(videoId: tr.videoId, playlistId: tr.playlistId.isEmpty ? det.playlistId : tr.playlistId)
                        self?.navigateToNowPlaying()
                    })
                }
                menuView.emptyMessage = L10n.t("Bu listede parça yok", "No tracks in this playlist")
            } else {
                menuView.emptyMessage = L10n.t("Liste yükleniyor…", "Loading playlist…")
            }

        case .history:
            items = snapshot.history.map { tr in
                IPodMenuRowModel(
                    title: tr.title.isEmpty ? L10n.t("Parça", "Track") : tr.title,
                    detail: tr.artist,
                    hasChevron: false,
                    isPlayingMarker: tr.active
                ) { [weak self] in
                    self?.bridge.ipodPlayTrack(videoId: tr.videoId, playlistId: "")
                    self?.navigateToNowPlaying()
                }
            }
            menuView.emptyMessage = L10n.t("Henüz dinleme geçmişi yok", "No listening history yet")

        case .workSleep:
            let moods: [(String, String, String, String)] = [
                (L10n.t("Work • Tümü", "Work • All"), L10n.t("Sözsüz", "Instrumental"), "__work__", "all"),
                ("Chill Lounge", "Work", "__work__", "chill"),
                ("Jazz", "Work", "__work__", "jazz"),
                ("Lo-Fi", "Work", "__work__", "lofi"),
                (L10n.t("Piyano & Klasik", "Piano & Classical"), "Work", "__work__", "piano"),
                ("Ambient", "Work", "__work__", "ambient"),
                ("Focus", "Work", "__work__", "focus"),
                (L10n.t("Sleep • Uyku", "Sleep"), L10n.t("Sakin", "Calm"), "__sleep__", "all")
            ]
            items = moods.map { (lbl, det, m, sub) in
                IPodMenuRowModel(title: lbl, detail: det, hasChevron: false) { [weak self] in
                    self?.bridge.ipodPlayMood(mood: m, sub: sub)
                    self?.navigateToNowPlaying()
                    self?.showHUD(L10n.t("\(lbl) başlatılıyor…", "Starting \(lbl)…"))
                }
            }
            menuView.emptyMessage = ""

        case .settings:
            let repLabel: String = {
                switch snapshot.repeatMode {
                case "ALL": return L10n.t("Tümü", "All")
                case "ONE": return L10n.t("Tek (1)", "One (1)")
                default: return L10n.t("Kapalı", "Off")
                }
            }()
            items = [
                IPodMenuRowModel(title: L10n.t("Tekrar", "Repeat"), detail: repLabel, hasChevron: false) { [weak self] in
                    self?.bridge.ipodCycleRepeat()
                },
                IPodMenuRowModel(title: L10n.t("Karışık", "Shuffle"), detail: snapshot.shuffleActive ? L10n.t("Açık", "On") : L10n.t("Kapalı", "Off"), hasChevron: false) { [weak self] in
                    self?.bridge.ipodToggleShuffle()
                },
                IPodMenuRowModel(title: L10n.t("Sadece Sözsüz", "Instrumental Only"), detail: snapshot.strictInstrumental ? L10n.t("Açık", "On") : L10n.t("Kapalı", "Off"), hasChevron: false) { [weak self] in
                    self?.bridge.ipodToggleStrict()
                },
                IPodMenuRowModel(title: L10n.t("Click Sesi", "Click Sound"), detail: IPodClickAudio.shared.enabled ? L10n.t("Açık", "On") : L10n.t("Kapalı", "Off"), hasChevron: false) { [weak self] in
                    IPodClickAudio.shared.enabled.toggle()
                    if IPodClickAudio.shared.enabled { IPodClickAudio.shared.playTick() }
                    self?.rebuildMenuRows(preserveSelection: true)
                },
                IPodMenuRowModel(title: L10n.t("Benzer Radyo", "Similar Radio"), detail: L10n.t("Başlat", "Start"), hasChevron: false) { [weak self] in
                    self?.bridge.ipodStartRadio()
                    self?.navigateToNowPlaying()
                    self?.showHUD(L10n.t("Radyo başlatılıyor…", "Starting radio…"))
                },
                IPodMenuRowModel(title: L10n.t("Ana Pencereyi Aç", "Open Main Window"), detail: "⤢", hasChevron: false) { [weak self] in
                    self?.onExpandMain()
                }
            ]
            menuView.emptyMessage = ""

        case .nowPlaying, .lyrics:
            break
        }

        menuView.rows = items
        if !items.isEmpty {
            menuView.selectedIndex = max(0, min(prevIdx, items.count - 1))
        }
    }

    // MARK: - Now Playing Alt Modları & HUD

    private func showVolumeOsd(_ vol: Int) {
        isShowingVolumeOsd = true
        npOverlayBar.mode = .volume(vol)
        volumeOsdTimer?.invalidate()
        volumeOsdTimer = Timer.scheduledTimer(withTimeInterval: 1.5, repeats: false) { [weak self] _ in
            self?.hideVolumeOsd()
        }
    }

    private func hideVolumeOsd() {
        volumeOsdTimer?.invalidate()
        volumeOsdTimer = nil
        isShowingVolumeOsd = false
        if npSubMode == .normal {
            npOverlayBar.mode = .hidden
        }
    }

    private func scheduleNPModeRevert() {
        npModeRevertTimer?.invalidate()
        npModeRevertTimer = Timer.scheduledTimer(withTimeInterval: 4.0, repeats: false) { [weak self] _ in
            self?.resetNPSubMode()
        }
    }

    private func resetNPSubMode() {
        npModeRevertTimer?.invalidate()
        npModeRevertTimer = nil
        npSubMode = .normal
        if !isShowingVolumeOsd {
            npOverlayBar.mode = .hidden
        }
    }

    private func showHUD(_ text: String) {
        hudPill.stringValue = text
        hudPill.isHidden = false
        hudTimer?.invalidate()
        hudTimer = Timer.scheduledTimer(withTimeInterval: 1.4, repeats: false) { [weak self] _ in
            self?.hudPill.isHidden = true
        }
    }

    // MARK: - Anodize Gümüş Kasa & iPod OS Üst Durum Çubuğu Çizimi

    override func draw(_ dirtyRect: NSRect) {
        let bodyRect = bounds.insetBy(dx: 0.6, dy: 0.6)
        let bodyPath = NSBezierPath(roundedRect: bodyRect, xRadius: 24, yRadius: 24)

        NSGraphicsContext.saveGraphicsState()
        bodyPath.addClip()

        // Anodize fırçalanmış gümüş alüminyum gövde
        let alumGrad = NSGradient(colors: [
            .hex(0xF2F5F9),
            .hex(0xD8DFE8),
            .hex(0xC0C8D6),
            .hex(0xD4DCE6)
        ])
        alumGrad?.draw(in: bodyRect, angle: 90)

        // İnce dikey metalik ipek dokusu
        NSColor.white.withAlphaComponent(0.16).setFill()
        for x in stride(from: CGFloat(6), to: bounds.width - 6, by: 4) {
            NSRect(x: x, y: 0, width: 0.6, height: bounds.height).fill()
        }

        // Gömme renkli LCD Ekran (232 × 174)
        let bezelRect = NSRect(x: 16, y: 24, width: 232, height: 174)
        let bezelPath = NSBezierPath(roundedRect: bezelRect, xRadius: 8, yRadius: 8)
        NSColor.hex(0x1E242E).setFill()
        bezelPath.fill()

        let lcdRect = bezelRect.insetBy(dx: 2, dy: 2)
        let lcdPath = NSBezierPath(roundedRect: lcdRect, xRadius: 6, yRadius: 6)
        NSGraphicsContext.saveGraphicsState()
        lcdPath.addClip()

        let lcdGrad = NSGradient(starting: .hex(0xF9FBFF), ending: .hex(0xECF2FA))
        lcdGrad?.draw(in: lcdRect, angle: 90)

        // iPod OS Üst Başlık Çubuğu (20px)
        let barRect = NSRect(x: lcdRect.minX, y: lcdRect.minY, width: lcdRect.width, height: 20)
        let barGrad = NSGradient(starting: .hex(0xF4F7FB), ending: .hex(0xCCD6E5))
        barGrad?.draw(in: barRect, angle: 90)
        NSColor.hex(0xA4B2C5).setFill()
        NSRect(x: barRect.minX, y: barRect.maxY - 0.8, width: barRect.width, height: 0.8).fill()

        // Dinamik Ekran Başlığı
        let pStyle = NSMutableParagraphStyle()
        pStyle.alignment = .center
        pStyle.lineBreakMode = .byTruncatingTail
        NSString(string: screenTitle(currentScreen)).draw(
            in: NSRect(x: barRect.minX + 34, y: barRect.minY + 3, width: barRect.width - 78, height: 14),
            withAttributes: [
                .font: NSFont.systemFont(ofSize: 10.5, weight: .bold),
                .foregroundColor: NSColor.hex(0x1E293B),
                .paragraphStyle: pStyle
            ]
        )

        // Sol oynatma ikonu (▶ / ❚❚)
        let statusStr = trackState.playing ? "▶" : "❚❚"
        NSString(string: statusStr).draw(
            at: NSPoint(x: barRect.minX + 8, y: barRect.minY + 3.5),
            withAttributes: [
                .font: NSFont.systemFont(ofSize: 9, weight: .bold),
                .foregroundColor: trackState.playing ? NSColor.hex(0x176BE6) : NSColor.hex(0x64748B)
            ]
        )

        // Sağ Shuffle / Repeat mikro rozetleri
        var badgeX = barRect.maxX - 36
        if snapshot.repeatMode == "ALL" || snapshot.repeatMode == "ONE" {
            let repGlyph = snapshot.repeatMode == "ONE" ? "↻1" : "↻"
            NSString(string: repGlyph).draw(
                at: NSPoint(x: badgeX - 6, y: barRect.minY + 3.5),
                withAttributes: [
                    .font: NSFont.systemFont(ofSize: 8.5, weight: .bold),
                    .foregroundColor: NSColor.hex(0x176BE6)
                ]
            )
            badgeX -= 14
        }
        if snapshot.shuffleActive {
            NSString(string: "⇄").draw(
                at: NSPoint(x: badgeX - 4, y: barRect.minY + 3.5),
                withAttributes: [
                    .font: NSFont.systemFont(ofSize: 9, weight: .bold),
                    .foregroundColor: NSColor.hex(0x176BE6)
                ]
            )
        }

        // Sağ yeşil pil ikonu
        let batRect = NSRect(x: barRect.maxX - 24, y: barRect.minY + 6, width: 15, height: 8)
        NSColor.hex(0x475569).setStroke()
        let batPath = NSBezierPath(roundedRect: batRect, xRadius: 1.5, yRadius: 1.5)
        batPath.lineWidth = 0.9
        batPath.stroke()
        NSColor.hex(0x475569).setFill()
        NSRect(x: batRect.maxX, y: batRect.midY - 2, width: 1.6, height: 4).fill()
        NSColor.hex(0x22C55E).setFill()
        NSRect(x: batRect.minX + 1.5, y: batRect.minY + 1.5, width: batRect.width - 3, height: batRect.height - 3).fill()

        NSGraphicsContext.restoreGraphicsState()
        NSGraphicsContext.restoreGraphicsState()

        // Metalik dış pah ve iç beyaz speküler kenar
        let innerHighlight = NSBezierPath(roundedRect: bodyRect.insetBy(dx: 1, dy: 1), xRadius: 23, yRadius: 23)
        NSColor.white.withAlphaComponent(0.72).setStroke()
        innerHighlight.lineWidth = 1.0
        innerHighlight.stroke()

        NSColor.hex(0x7B8494).setStroke()
        bodyPath.lineWidth = 1.1
        bodyPath.stroke()
    }

    @objc private func didTapLike() {
        bridge.toggleLike()
        IPodClickAudio.shared.playTick()
    }
    @objc private func didExpand() { onExpandMain() }
    @objc private func didClose() { window?.orderOut(nil) }
}

// ============================================================================
// MARK: - PERSONA 3: PIONEER / MARANTZ TWIN-VU AMPLIFIER MINI DECK (352 × 222)
// ============================================================================

private final class AnalogVUMeterView: NSView {
    let channelTitle: String
    var needleDb: Double = -48.0 { didSet { needsDisplay = true } }
    var peakLit: Bool = false { didSet { needsDisplay = true } }
    var isBacklitBright: Bool = false { didSet { needsDisplay = true } }

    override var isFlipped: Bool { true }

    init(channelTitle: String) {
        self.channelTitle = channelTitle
        super.init(frame: NSRect(x: 0, y: 0, width: 152, height: 82))
    }

    required init?(coder: NSCoder) { fatalError() }

    /// dB değerini [-40°, +40°] radyan ibre açısına dönüştürür (hem kadran çizgileri hem ibre aynı fonksiyonu kullanır).
    static func angleRadians(forDb db: Double) -> CGFloat {
        let clamped = max(-42.0, min(4.5, db))
        // Gerçekçi VU ölçek eğrisi: -20 -> -29°, -10 -> -14°, -3 -> +4°, 0 -> +16°, +3 -> +33°
        let points: [(Double, CGFloat)] = [
            (-42.0, -40.0),
            (-20.0, -28.0),
            (-10.0, -13.0),
            (-6.0, -4.0),
            (-3.0, 4.5),
            (0.0, 16.5),
            (3.0, 33.0),
            (4.5, 40.0)
        ]
        for i in 0..<(points.count - 1) {
            let (d0, a0) = points[i]
            let (d1, a1) = points[i + 1]
            if clamped <= d1 {
                let t = CGFloat((clamped - d0) / (d1 - d0))
                return (a0 + t * (a1 - a0)) * (.pi / 180.0)
            }
        }
        return 40.0 * (.pi / 180.0)
    }

    override func draw(_ dirtyRect: NSRect) {
        // 1) Derin Koyu Anodize Çerçeve (152 × 82)
        let outer = NSBezierPath(roundedRect: bounds.insetBy(dx: 0.5, dy: 0.5), xRadius: 6, yRadius: 6)
        NSColor.hex(0x1B1F27).setFill()
        outer.fill()

        let dialRect = bounds.insetBy(dx: 4, dy: 4)
        let dialPath = NSBezierPath(roundedRect: dialRect, xRadius: 3.5, yRadius: 3.5)

        NSGraphicsContext.saveGraphicsState()
        dialPath.addClip()

        // 2) Sıcak Akkor Amber Kadran Aydınlatması
        let topAmber = isBacklitBright ? NSColor.hex(0xFFF3C4) : NSColor.hex(0xEBD6A7)
        let midAmber = isBacklitBright ? NSColor.hex(0xFFD175) : NSColor.hex(0xCFA86A)
        let edgeAmber = isBacklitBright ? NSColor.hex(0xE09638) : NSColor.hex(0xAD8247)
        let dialGrad = NSGradient(colors: [topAmber, midAmber, edgeAmber])
        dialGrad?.draw(in: dialRect, angle: 90)

        // Üst iç gölge (derin çerçeve hissi)
        NSColor.black.withAlphaComponent(0.22).setFill()
        NSRect(x: dialRect.minX, y: dialRect.minY, width: dialRect.width, height: 3.5).fill()

        let cx = bounds.midX
        let pivotY = bounds.maxY + 12.0
        let arcR: CGFloat = 67.0

        func ptOnArc(radius: CGFloat, rad: CGFloat) -> NSPoint {
            NSPoint(x: cx + radius * sin(rad), y: pivotY - radius * cos(rad))
        }

        // 3) Kavisli dB Ölçek Yayı (Siyah bölge: -40° .. 0dB, Kırmızı +3dB aşırı yük bölgesi: 0dB .. +40°)
        let zeroRad = Self.angleRadians(forDb: 0.0)
        let minRad = Self.angleRadians(forDb: -42.0)
        let maxRad = Self.angleRadians(forDb: 4.5)

        let blackArc = NSBezierPath()
        let steps1 = 28
        for i in 0...steps1 {
            let a = minRad + CGFloat(i) / CGFloat(steps1) * (zeroRad - minRad)
            let p = ptOnArc(radius: arcR, rad: a)
            if i == 0 { blackArc.move(to: p) } else { blackArc.line(to: p) }
        }
        NSColor.hex(0x2B1D0E).setStroke()
        blackArc.lineWidth = 1.2
        blackArc.stroke()

        let redArc = NSBezierPath()
        let steps2 = 14
        for i in 0...steps2 {
            let a = zeroRad + CGFloat(i) / CGFloat(steps2) * (maxRad - zeroRad)
            let p = ptOnArc(radius: arcR, rad: a)
            if i == 0 { redArc.move(to: p) } else { redArc.line(to: p) }
        }
        NSColor.hex(0xC91D1D).setStroke()
        redArc.lineWidth = 2.4
        redArc.stroke()

        // Çentikler ve Ölçek Rakamları (-20, -10, -3, 0, +3)
        let majorTicks: [(Double, String)] = [
            (-20, "-20"),
            (-10, "-10"),
            (-3, "-3"),
            (0, "0"),
            (3, "+3")
        ]
        let minorDbs: [Double] = [-34, -26, -15, -7, -5, -1.5, 1.5]
        for mdb in minorDbs {
            let a = Self.angleRadians(forDb: mdb)
            let p1 = ptOnArc(radius: arcR - 2.5, rad: a)
            let p2 = ptOnArc(radius: arcR + 2.0, rad: a)
            let tick = NSBezierPath()
            tick.move(to: p1); tick.line(to: p2)
            (mdb > 0 ? NSColor.hex(0xC91D1D) : NSColor.hex(0x3B2814)).setStroke()
            tick.lineWidth = 0.8
            tick.stroke()
        }

        let pStyle = NSMutableParagraphStyle()
        pStyle.alignment = .center
        for (dbVal, label) in majorTicks {
            let a = Self.angleRadians(forDb: dbVal)
            let p1 = ptOnArc(radius: arcR - 4.0, rad: a)
            let p2 = ptOnArc(radius: arcR + 3.5, rad: a)
            let tick = NSBezierPath()
            tick.move(to: p1); tick.line(to: p2)
            let isRed = dbVal > 0
            (isRed ? NSColor.hex(0xC91D1D) : NSColor.hex(0x1F160C)).setStroke()
            tick.lineWidth = 1.3
            tick.stroke()

            let lp = ptOnArc(radius: arcR + 10.5, rad: a)
            NSString(string: label).draw(
                in: NSRect(x: lp.x - 12, y: lp.y - 5, width: 24, height: 10),
                withAttributes: [
                    .font: NSFont.monospacedDigitSystemFont(ofSize: 7.5, weight: .bold),
                    .foregroundColor: isRed ? NSColor.hex(0xB91C1C) : NSColor.hex(0x261A0D),
                    .paragraphStyle: pStyle
                ]
            )
        }

        // Merkez "VU" ve kanal ("LEFT" / "RIGHT") tipografisi
        NSString(string: "VU").draw(
            in: NSRect(x: cx - 18, y: 43, width: 36, height: 14),
            withAttributes: [
                .font: NSFont.systemFont(ofSize: 11, weight: .black),
                .foregroundColor: NSColor.hex(0x2A1C0E, alpha: 0.85),
                .paragraphStyle: pStyle,
                .kern: 1.2
            ]
        )
        NSString(string: channelTitle).draw(
            at: NSPoint(x: dialRect.minX + 6, y: dialRect.maxY - 13),
            withAttributes: [
                .font: NSFont.monospacedSystemFont(ofSize: 7.0, weight: .bold),
                .foregroundColor: NSColor.hex(0x4A3319)
            ]
        )

        // 4) Sağ Üst Kırmızı PEAK LED'i
        let peakLedRect = NSRect(x: dialRect.maxX - 13, y: dialRect.minY + 6, width: 6, height: 6)
        if peakLit {
            NSColor.hex(0xFF1F1F, alpha: 0.42).setFill()
            NSBezierPath(ovalIn: peakLedRect.insetBy(dx: -2.5, dy: -2.5)).fill()
            NSColor.hex(0xFF1E1E).setFill()
        } else {
            NSColor.hex(0x5C1D1D).setFill()
        }
        NSBezierPath(ovalIn: peakLedRect).fill()
        NSString(string: "PEAK").draw(
            at: NSPoint(x: dialRect.maxX - 34, y: dialRect.minY + 4.5),
            withAttributes: [
                .font: NSFont.monospacedSystemFont(ofSize: 6.2, weight: .bold),
                .foregroundColor: NSColor.hex(0x5C1D1D)
            ]
        )

        // 5) Gerçek Canlı İbre + Gölgesi
        let needleRad = Self.angleRadians(forDb: needleDb)
        let tip = ptOnArc(radius: arcR + 4.5, rad: needleRad)
        let basePt = ptOnArc(radius: 12.0, rad: needleRad)

        let shadowNeedle = NSBezierPath()
        shadowNeedle.move(to: NSPoint(x: basePt.x + 1.4, y: basePt.y + 1.2))
        shadowNeedle.line(to: NSPoint(x: tip.x + 1.4, y: tip.y + 1.2))
        NSColor.black.withAlphaComponent(0.18).setStroke()
        shadowNeedle.lineWidth = 1.6
        shadowNeedle.stroke()

        let needle = NSBezierPath()
        needle.move(to: basePt)
        needle.line(to: tip)
        NSColor.hex(0x1C140D).setStroke()
        needle.lineWidth = 1.5
        needle.stroke()

        // 6) Alt Gümüş Pivot Kapağı
        let capR: CGFloat = 13.5
        let capRect = NSRect(x: cx - capR, y: dialRect.maxY - 8, width: capR * 2, height: capR * 2)
        let capPath = NSBezierPath(ovalIn: capRect)
        NSGraphicsContext.saveGraphicsState()
        capPath.addClip()
        let capGrad = NSGradient(starting: .hex(0xF1F5F9), ending: .hex(0x64748B))
        capGrad?.draw(in: capRect, angle: 90)
        NSGraphicsContext.restoreGraphicsState()
        NSColor.hex(0x334155).setStroke()
        capPath.lineWidth = 0.8
        capPath.stroke()

        // 7) Cam Yansıma Parlaması
        let glassGlare = NSBezierPath()
        glassGlare.move(to: NSPoint(x: dialRect.minX, y: dialRect.minY))
        glassGlare.line(to: NSPoint(x: dialRect.minX + 62, y: dialRect.minY))
        glassGlare.line(to: NSPoint(x: dialRect.minX + 26, y: dialRect.maxY))
        glassGlare.line(to: NSPoint(x: dialRect.minX, y: dialRect.maxY))
        glassGlare.close()
        NSColor.white.withAlphaComponent(0.11).setFill()
        glassGlare.fill()

        NSGraphicsContext.restoreGraphicsState()

        // Metalik iç pah çerçevesi
        NSColor.white.withAlphaComponent(0.28).setStroke()
        outer.lineWidth = 1.0
        outer.stroke()
    }
}

private final class AnalogDeckPersonaView: NSView {
    private let bridge: PlayerBridge
    private let onExpandMain: () -> Void
    private let onOpenArtist: () -> Void

    private let leftMeter = AnalogVUMeterView(channelTitle: "CH • L")
    private let rightMeter = AnalogVUMeterView(channelTitle: "CH • R")
    private let titleLabel = NSTextField(labelWithString: "Yoopla")
    private let timeLabel = NSTextField(labelWithString: "00:00 / 00:00")
    private let artistButton = ClickableArtistButton()
    private let likeBtn = NSButton()
    private let progressBar = InteractiveProgressBar()

    private let prevKey: MechanicalKeyButton
    private let playKey: MechanicalKeyButton
    private let pauseKey: MechanicalKeyButton
    private let nextKey: MechanicalKeyButton
    private var expandBtn: NSButton?
    private var closeBtn: NSButton?

    private var isPlaying = false
    private var currentDuration: Double = 0
    private var targetLeftDb: Double = -48.0
    private var targetRightDb: Double = -48.0
    private var smoothLeftDb: Double = -48.0
    private var smoothRightDb: Double = -48.0
    private var lastAudioPacketAt: TimeInterval = 0

    override var isFlipped: Bool { true }

    init(bridge: PlayerBridge, onExpandMain: @escaping () -> Void, onOpenArtist: @escaping () -> Void) {
        self.bridge = bridge
        self.onExpandMain = onExpandMain
        self.onOpenArtist = onOpenArtist

        self.prevKey = MechanicalKeyButton(
            frame: NSRect(x: 22, y: 174, width: 72, height: 32),
            glyph: .prev,
            theme: .deckSilver,
            tooltip: L10n.t("Önceki Şarkı", "Previous Track")
        )
        self.playKey = MechanicalKeyButton(
            frame: NSRect(x: 100, y: 174, width: 80, height: 32),
            glyph: .play,
            theme: .deckPlayAmber,
            tooltip: L10n.t("Oynat (Çalarken amber ışıklı basılı kalır)", "Play (Stays latched with amber LED while playing)")
        )
        self.pauseKey = MechanicalKeyButton(
            frame: NSRect(x: 186, y: 174, width: 70, height: 32),
            glyph: .pause,
            theme: .deckSilver,
            tooltip: L10n.t("Duraklat / Devam Et", "Pause / Resume")
        )
        self.nextKey = MechanicalKeyButton(
            frame: NSRect(x: 262, y: 174, width: 68, height: 32),
            glyph: .next,
            theme: .deckSilver,
            tooltip: L10n.t("Sonraki Şarkı", "Next Track")
        )

        super.init(frame: NSRect(x: 0, y: 0, width: 352, height: 222))
        wantsLayer = true
        setupSubviews()
    }

    required init?(coder: NSCoder) { fatalError() }

    private func setupSubviews() {
        let exp = makeWindowIconButton(
            symbol: "arrow.up.left.and.arrow.down.right",
            size: 10,
            frame: NSRect(x: 286, y: 6, width: 20, height: 20),
            tint: .hex(0x1E293B),
            target: self,
            action: #selector(didExpand),
            tooltip: L10n.t("Ana pencereyi göster", "Show main window")
        )
        let cls = makeWindowIconButton(
            symbol: "xmark",
            size: 10.5,
            frame: NSRect(x: 308, y: 6, width: 20, height: 20),
            tint: .hex(0x1E293B),
            target: self,
            action: #selector(didClose),
            tooltip: L10n.t("Mini oynatıcıyı kapat", "Close mini player")
        )
        expandBtn = exp
        closeBtn = cls
        addSubview(exp)
        addSubview(cls)

        // İki büyük (152 × 82) ikiz Analog VU Metre
        leftMeter.frame = NSRect(x: 18, y: 31, width: 152, height: 82)
        rightMeter.frame = NSRect(x: 182, y: 31, width: 152, height: 82)
        addSubview(leftMeter)
        addSubview(rightMeter)

        // Gravürlü parça adı + süre + tıklanabilir sanatçı
        titleLabel.frame = NSRect(x: 18, y: 119, width: 230, height: 17)
        titleLabel.font = .systemFont(ofSize: 12, weight: .bold)
        titleLabel.textColor = .hex(0x141C28)
        titleLabel.lineBreakMode = .byTruncatingTail
        addSubview(titleLabel)

        timeLabel.frame = NSRect(x: 252, y: 121, width: 82, height: 14)
        timeLabel.alignment = .right
        timeLabel.font = .monospacedDigitSystemFont(ofSize: 10, weight: .bold)
        timeLabel.textColor = .hex(0x334155)
        addSubview(timeLabel)

        artistButton.frame = NSRect(x: 18, y: 136, width: 282, height: 16)
        artistButton.textFont = .systemFont(ofSize: 11, weight: .semibold)
        artistButton.normalColor = .hex(0x334868)
        artistButton.hoverColor = .hex(0x0F3D91)
        artistButton.onArtistClick = { [weak self] in self?.onOpenArtist() }
        addSubview(artistButton)

        // Beğen butonu
        likeBtn.frame = NSRect(x: 310, y: 134, width: 24, height: 20)
        likeBtn.isBordered = false
        likeBtn.imagePosition = .imageOnly
        likeBtn.target = self
        likeBtn.action = #selector(didLike)
        likeBtn.toolTip = L10n.t("Şarkıyı Beğen", "Like Track")
        addSubview(likeBtn)

        // İnce metal oyuk ilerleme çubuğu
        progressBar.frame = NSRect(x: 18, y: 156, width: 316, height: 11)
        progressBar.style = .metallicGroove
        progressBar.accentColor = .hex(0xD97706)
        progressBar.onSeek = { [weak self] frac in
            guard let self, self.currentDuration > 0 else { return }
            self.bridge.seek(to: frac * self.currentDuration)
        }
        addSubview(progressBar)

        // CNC işlenmiş gümüş piyano tuşları
        prevKey.target = self; prevKey.action = #selector(didPrev)
        playKey.target = self; playKey.action = #selector(didPlay)
        pauseKey.target = self; pauseKey.action = #selector(didPause)
        nextKey.target = self; nextKey.action = #selector(didNext)
        [prevKey, playKey, pauseKey, nextKey].forEach { addSubview($0) }
    }

    func refreshLocalization() {
        prevKey.toolTip = L10n.t("Önceki Şarkı", "Previous Track")
        playKey.toolTip = L10n.t("Oynat (Çalarken amber ışıklı basılı kalır)", "Play (Stays latched with amber LED while playing)")
        pauseKey.toolTip = L10n.t("Duraklat / Devam Et", "Pause / Resume")
        nextKey.toolTip = L10n.t("Sonraki Şarkı", "Next Track")
        expandBtn?.toolTip = L10n.t("Ana pencereyi göster", "Show main window")
        closeBtn?.toolTip = L10n.t("Mini oynatıcıyı kapat", "Close mini player")
        likeBtn.toolTip = L10n.t("Şarkıyı Beğen", "Like Track")
        artistButton.refreshLocalization()
        if !artistButton.isArtistInteractive {
            artistButton.artistText = L10n.t("Hi-Fi Analog Çıkış Hazır", "Hi-Fi Analog Output Ready")
        }
    }

    func update(state: TrackState) {
        let hasTrack = !state.title.isEmpty
        isPlaying = state.playing
        currentDuration = state.duration

        titleLabel.stringValue = hasTrack ? state.title : "STEREO VU AMPLIFIER"
        artistButton.artistText = state.artist.isEmpty ? L10n.t("Hi-Fi Analog Çıkış Hazır", "Hi-Fi Analog Output Ready") : state.artist
        artistButton.isArtistInteractive = !state.artist.isEmpty
        timeLabel.stringValue = "\(MiniTimeFmt.mmss(state.position, padMinutes: true)) / \(MiniTimeFmt.mmss(state.duration, padMinutes: true))"

        progressBar.progress = state.duration > 0 ? state.position / state.duration : 0

        let cfg = NSImage.SymbolConfiguration(pointSize: 12.5, weight: .bold)
        likeBtn.image = NSImage(systemSymbolName: state.liked ? "heart.fill" : "heart", accessibilityDescription: L10n.t("Beğen", "Like"))?
            .withSymbolConfiguration(cfg)
        likeBtn.contentTintColor = state.liked ? .hex(0xC91D1D) : .hex(0x334155)

        leftMeter.isBacklitBright = state.playing
        rightMeter.isBacklitBright = state.playing

        if !state.playing {
            targetLeftDb = -48.0
            targetRightDb = -48.0
            leftMeter.peakLit = false
            rightMeter.peakLit = false
        }

        playKey.isLatched = state.playing
        pauseKey.isLatched = (!state.playing && hasTrack)
        needsDisplay = true
    }

    func updateAudioLevels(lDb: Double, rDb: Double) {
        lastAudioPacketAt = Date.timeIntervalSinceReferenceDate
        if isPlaying {
            targetLeftDb = lDb
            targetRightDb = rDb
            leftMeter.peakLit = lDb > 0.3
            rightMeter.peakLit = rDb > 0.3
        } else {
            targetLeftDb = -48.0
            targetRightDb = -48.0
            leftMeter.peakLit = false
            rightMeter.peakLit = false
        }
    }

    func stepAnimation() {
        let now = Date.timeIntervalSinceReferenceDate
        let stale = (now - lastAudioPacketAt) > 0.45
        let effL = (isPlaying && !stale) ? targetLeftDb : -48.0
        let effR = (isPlaying && !stale) ? targetRightDb : -48.0
        if stale {
            leftMeter.peakLit = false
            rightMeter.peakLit = false
        }

        // Gerçekçi analog VU ibre balistiği (hızlı yükseliş, yumuşak sönümleme)
        let alphaL = effL > smoothLeftDb ? 0.46 : 0.18
        let alphaR = effR > smoothRightDb ? 0.46 : 0.18
        smoothLeftDb += (effL - smoothLeftDb) * alphaL
        smoothRightDb += (effR - smoothRightDb) * alphaR

        if abs(leftMeter.needleDb - smoothLeftDb) > 0.04 {
            leftMeter.needleDb = smoothLeftDb
        }
        if abs(rightMeter.needleDb - smoothRightDb) > 0.04 {
            rightMeter.needleDb = smoothRightDb
        }
    }

    override func draw(_ dirtyRect: NSRect) {
        let panelRect = bounds.insetBy(dx: 0.5, dy: 0.5)
        let panelPath = NSBezierPath(roundedRect: panelRect, xRadius: 10, yRadius: 10)

        NSGraphicsContext.saveGraphicsState()
        panelPath.addClip()

        // Ağır Fırçalanmış Gümüş Alüminyum Ön Panel (#D6DCE5 -> #BCC4D0)
        let faceGrad = NSGradient(colors: [
            .hex(0xE4E9F0),
            .hex(0xD3DAE4),
            .hex(0xBCC4D0),
            .hex(0xCBD3DF)
        ])
        faceGrad?.draw(in: panelRect, angle: 90)

        // İnce yatay alüminyum fırça çizgileri
        for i in 0..<72 {
            let y = CGFloat(i) * 3.1
            let col = (i % 2 == 0)
                ? NSColor.white.withAlphaComponent(0.18)
                : NSColor.black.withAlphaComponent(0.045)
            col.setFill()
            NSRect(x: 0, y: y, width: bounds.width, height: 0.7).fill()
        }

        // Üst parlak pah ve alt koyu gölge
        NSColor.white.withAlphaComponent(0.8).setFill()
        NSRect(x: 0, y: 0, width: bounds.width, height: 1.5).fill()
        NSColor.black.withAlphaComponent(0.24).setFill()
        NSRect(x: 0, y: bounds.height - 1.5, width: bounds.width, height: 1.5).fill()

        // 4 Köşe Torna Vida Başları (⊕)
        let screws = [
            NSPoint(x: 10, y: 10),
            NSPoint(x: bounds.width - 10, y: 10),
            NSPoint(x: 10, y: bounds.height - 10),
            NSPoint(x: bounds.width - 10, y: bounds.height - 10)
        ]
        for sc in screws {
            drawScrewHead(center: sc)
        }

        // Amber POWER Mücevher LED'i + Gravür Başlık
        let pwrRect = NSRect(x: 24, y: 11, width: 8, height: 8)
        if isPlaying {
            NSColor.hex(0xFF9F1C, alpha: 0.38).setFill()
            NSBezierPath(ovalIn: pwrRect.insetBy(dx: -2.5, dy: -2.5)).fill()
            NSColor.hex(0xFFA51E).setFill()
        } else {
            NSColor.hex(0x6E4B1F).setFill()
        }
        NSBezierPath(ovalIn: pwrRect).fill()
        NSColor.hex(0x334155).setStroke()
        NSBezierPath(ovalIn: pwrRect).stroke()

        NSString(string: "POWER").draw(
            at: NSPoint(x: 35, y: 10.5),
            withAttributes: [
                .font: NSFont.monospacedSystemFont(ofSize: 7.2, weight: .bold),
                .foregroundColor: NSColor.hex(0x475569)
            ]
        )
        NSString(string: "STEREO VU AMPLIFIER • HI-FI").draw(
            at: NSPoint(x: 72, y: 9.5),
            withAttributes: [
                .font: NSFont.systemFont(ofSize: 9.8, weight: .black),
                .foregroundColor: NSColor.hex(0x1E293B),
                .kern: 1.0
            ]
        )

        // Alt CNC Mekanik Tuş Yuvası
        let keyWell = NSRect(x: 18, y: 171, width: 316, height: 38)
        NSColor.hex(0x1D232E).setFill()
        NSBezierPath(roundedRect: keyWell, xRadius: 5, yRadius: 5).fill()

        NSGraphicsContext.restoreGraphicsState()

        NSColor.hex(0x7B8494).setStroke()
        panelPath.lineWidth = 1.2
        panelPath.stroke()
    }

    private func drawScrewHead(center: NSPoint) {
        let r: CGFloat = 4.2
        let rect = NSRect(x: center.x - r, y: center.y - r, width: r * 2, height: r * 2)
        let path = NSBezierPath(ovalIn: rect)
        let grad = NSGradient(starting: .hex(0xF1F5F9), ending: .hex(0x8892A2))
        NSGraphicsContext.saveGraphicsState()
        path.addClip()
        grad?.draw(in: rect, angle: 45)
        NSGraphicsContext.restoreGraphicsState()
        NSColor.hex(0x525C6B).setStroke()
        path.lineWidth = 0.8
        path.stroke()

        // Yıldız/artı vida yarığı
        let slot = NSBezierPath()
        slot.move(to: NSPoint(x: center.x - 2.3, y: center.y))
        slot.line(to: NSPoint(x: center.x + 2.3, y: center.y))
        slot.move(to: NSPoint(x: center.x, y: center.y - 2.3))
        slot.line(to: NSPoint(x: center.x, y: center.y + 2.3))
        NSColor.hex(0x3B4351).setStroke()
        slot.lineWidth = 0.85
        slot.stroke()
    }

    @objc private func didPrev() { bridge.previousSmart() }
    @objc private func didPlay() { bridge.play() }
    @objc private func didPause() { bridge.playPause() }
    @objc private func didNext() { bridge.nextSmart() }
    @objc private func didLike() { bridge.toggleLike() }
    @objc private func didExpand() { onExpandMain() }
    @objc private func didClose() { window?.orderOut(nil) }
}

// ============================================================================
// MARK: - PERSONA 4: CLASSIC 1999 WINAMP 2.91 MINI PLAYER (354 × 156)
// ============================================================================

private final class WinampSpectrumView: NSView {
    private var levels = [Double](repeating: 0, count: 14)
    private var peaks = [Double](repeating: 0, count: 14)

    override var isFlipped: Bool { true }

    func ingest(bands: [Double], isPlaying: Bool) {
        guard isPlaying, !bands.isEmpty else { return }
        for i in 0..<14 {
            let srcPos = Double(i) / 13.0 * Double(max(0, bands.count - 1))
            let i0 = min(bands.count - 1, Int(floor(srcPos)))
            let i1 = min(bands.count - 1, i0 + 1)
            let frac = srcPos - Double(i0)
            let v = max(0, min(1, bands[i0] * (1 - frac) + bands[i1] * frac))
            levels[i] = max(v, levels[i] * 0.65)
            if levels[i] > peaks[i] {
                peaks[i] = levels[i]
            }
        }
        needsDisplay = true
    }

    func decayStep(isPlaying: Bool) {
        var changed = false
        let fall = isPlaying ? 0.045 : 0.09
        for i in 0..<14 {
            if levels[i] > 0.005 {
                levels[i] = max(0, levels[i] - fall)
                changed = true
            }
            if peaks[i] > 0.005 {
                peaks[i] = max(levels[i], peaks[i] - 0.022)
                changed = true
            }
        }
        if changed { needsDisplay = true }
    }

    override func draw(_ dirtyRect: NSRect) {
        let cols = 14
        let rows = 10
        let gapX: CGFloat = 1.6
        let colW = (bounds.width - CGFloat(cols - 1) * gapX) / CGFloat(cols)
        let segH: CGFloat = 2.4
        let segStep: CGFloat = bounds.height / CGFloat(rows)

        // Hafif yeşil fosfor arka ızgara noktaları
        NSColor.hex(0x0E2415).setFill()
        for c in 0..<cols {
            let x = CGFloat(c) * (colW + gapX)
            for r in 0..<rows {
                let y = bounds.height - CGFloat(r + 1) * segStep + (segStep - segH)
                NSRect(x: x, y: y, width: colW, height: segH).fill()
            }
        }

        for c in 0..<cols {
            let x = CGFloat(c) * (colW + gapX)
            let litCount = Int(round(levels[c] * Double(rows)))
            if litCount > 0 {
                for r in 0..<min(rows, litCount) {
                    let y = bounds.height - CGFloat(r + 1) * segStep + (segStep - segH)
                    let segCol: NSColor
                    if r >= 8 {
                        segCol = .hex(0xFF2A2A)
                    } else if r >= 6 {
                        segCol = .hex(0xFFE600)
                    } else {
                        segCol = .hex(0x00FF41)
                    }
                    segCol.setFill()
                    NSRect(x: x, y: y, width: colW, height: segH).fill()
                }
            }

            let peakRow = min(rows - 1, Int(round(peaks[c] * Double(rows))) - 1)
            if peakRow >= 0 && peaks[c] > 0.05 {
                let py = bounds.height - CGFloat(peakRow + 1) * segStep + (segStep - segH)
                NSColor.hex(0xB8FFCA).setFill()
                NSRect(x: x, y: py, width: colW, height: 1.5).fill()
            }
        }
    }
}

private final class WinampPersonaView: NSView {
    private let bridge: PlayerBridge
    private let onExpandMain: () -> Void
    private let onOpenArtist: () -> Void

    private let clockLabel = NSTextField(labelWithString: "00:00")
    private let spectrumView = WinampSpectrumView()
    private let titleLabel = NSTextField(labelWithString: "WINAMP 2.91")
    private let artistButton = ClickableArtistButton()
    private let progressBar = InteractiveProgressBar()

    private let prevKey: MechanicalKeyButton
    private let playKey: MechanicalKeyButton
    private let pauseKey: MechanicalKeyButton
    private let nextKey: MechanicalKeyButton
    private let likeKey: MechanicalKeyButton
    private var expandBtn: NSButton?
    private var closeBtn: NSButton?

    private var isPlaying = false
    private var currentDuration: Double = 0

    override var isFlipped: Bool { true }

    init(bridge: PlayerBridge, onExpandMain: @escaping () -> Void, onOpenArtist: @escaping () -> Void) {
        self.bridge = bridge
        self.onExpandMain = onExpandMain
        self.onOpenArtist = onOpenArtist

        self.prevKey = MechanicalKeyButton(
            frame: NSRect(x: 10, y: 123, width: 58, height: 25),
            glyph: .prev,
            theme: .winampSteel,
            tooltip: L10n.t("Önceki Şarkı", "Previous Track")
        )
        self.playKey = MechanicalKeyButton(
            frame: NSRect(x: 72, y: 123, width: 66, height: 25),
            glyph: .play,
            theme: .winampSteel,
            tooltip: L10n.t("Oynat", "Play")
        )
        self.pauseKey = MechanicalKeyButton(
            frame: NSRect(x: 142, y: 123, width: 62, height: 25),
            glyph: .pause,
            theme: .winampSteel,
            tooltip: L10n.t("Duraklat / Devam Et", "Pause / Resume")
        )
        self.nextKey = MechanicalKeyButton(
            frame: NSRect(x: 208, y: 123, width: 58, height: 25),
            glyph: .next,
            theme: .winampSteel,
            tooltip: L10n.t("Sonraki Şarkı", "Next Track")
        )
        self.likeKey = MechanicalKeyButton(
            frame: NSRect(x: 274, y: 123, width: 70, height: 25),
            glyph: .like,
            theme: .winampSteel,
            tooltip: L10n.t("Şarkıyı Beğen", "Like Track")
        )

        super.init(frame: NSRect(x: 0, y: 0, width: 354, height: 156))
        wantsLayer = true
        setupSubviews()
    }

    required init?(coder: NSCoder) { fatalError() }

    private func setupSubviews() {
        let exp = makeWindowIconButton(
            symbol: "arrow.up.left.and.arrow.down.right",
            size: 8.5,
            frame: NSRect(x: 314, y: 5, width: 16, height: 15),
            tint: .hex(0xE6C86E),
            target: self,
            action: #selector(didExpand),
            tooltip: L10n.t("Ana pencereyi göster", "Show main window")
        )
        let cls = makeWindowIconButton(
            symbol: "xmark",
            size: 9.5,
            frame: NSRect(x: 332, y: 5, width: 16, height: 15),
            tint: .hex(0xE6C86E),
            target: self,
            action: #selector(didClose),
            tooltip: L10n.t("Mini oynatıcıyı kapat", "Close mini player")
        )
        expandBtn = exp
        closeBtn = cls
        addSubview(exp)
        addSubview(cls)

        // Siyah Fosfor LCD Sol: Büyük #00FF41 Saat + 14-Bant LED Spektrum
        clockLabel.frame = NSRect(x: 28, y: 31, width: 106, height: 24)
        clockLabel.font = .monospacedSystemFont(ofSize: 19, weight: .bold)
        clockLabel.textColor = .hex(0x00FF41)
        addSubview(clockLabel)

        spectrumView.frame = NSRect(x: 18, y: 58, width: 118, height: 36)
        addSubview(spectrumView)

        // Siyah Fosfor LCD Sağ: #00FF41 Başlık + Tıklanabilir Sanatçı
        titleLabel.frame = NSRect(x: 142, y: 32, width: 194, height: 16)
        titleLabel.font = .monospacedSystemFont(ofSize: 11, weight: .bold)
        titleLabel.textColor = .hex(0x00FF41)
        titleLabel.lineBreakMode = .byTruncatingTail
        addSubview(titleLabel)

        artistButton.frame = NSRect(x: 146, y: 50, width: 190, height: 16)
        artistButton.textFont = .monospacedSystemFont(ofSize: 10.5, weight: .semibold)
        artistButton.normalColor = .hex(0x7DFF9B)
        artistButton.hoverColor = .white
        artistButton.onArtistClick = { [weak self] in self?.onOpenArtist() }
        addSubview(artistButton)

        // Oluklu Winamp İlerleme Sürgüsü
        progressBar.frame = NSRect(x: 10, y: 105, width: 334, height: 13)
        progressBar.style = .winampTrench
        progressBar.onSeek = { [weak self] frac in
            guard let self, self.currentDuration > 0 else { return }
            self.bridge.seek(to: frac * self.currentDuration)
        }
        addSubview(progressBar)

        // 3B Çelik Oynatma Tuşları
        prevKey.target = self; prevKey.action = #selector(didPrev)
        playKey.target = self; playKey.action = #selector(didPlay)
        pauseKey.target = self; pauseKey.action = #selector(didPause)
        nextKey.target = self; nextKey.action = #selector(didNext)
        likeKey.target = self; likeKey.action = #selector(didLike)
        [prevKey, playKey, pauseKey, nextKey, likeKey].forEach { addSubview($0) }
    }

    func refreshLocalization() {
        prevKey.toolTip = L10n.t("Önceki Şarkı", "Previous Track")
        playKey.toolTip = L10n.t("Oynat", "Play")
        pauseKey.toolTip = L10n.t("Duraklat / Devam Et", "Pause / Resume")
        nextKey.toolTip = L10n.t("Sonraki Şarkı", "Next Track")
        likeKey.toolTip = L10n.t("Şarkıyı Beğen", "Like Track")
        expandBtn?.toolTip = L10n.t("Ana pencereyi göster", "Show main window")
        closeBtn?.toolTip = L10n.t("Mini oynatıcıyı kapat", "Close mini player")
        artistButton.refreshLocalization()
    }

    func update(state: TrackState) {
        let hasTrack = !state.title.isEmpty
        isPlaying = state.playing
        currentDuration = state.duration

        clockLabel.stringValue = MiniTimeFmt.mmss(state.position, padMinutes: true)
        titleLabel.stringValue = hasTrack ? "*** \(state.title.uppercased()) ***" : "WINAMP 2.91 • READY"
        artistButton.artistText = state.artist.isEmpty ? "DJ LLAMA • 1999" : state.artist
        artistButton.isArtistInteractive = !state.artist.isEmpty

        progressBar.progress = state.duration > 0 ? state.position / state.duration : 0

        playKey.isLatched = state.playing
        pauseKey.isLatched = (!state.playing && hasTrack)
        likeKey.isActiveState = state.liked
        needsDisplay = true
    }

    func updateAudioLevels(bands: [Double]) {
        spectrumView.ingest(bands: bands, isPlaying: isPlaying)
    }

    func stepAnimation() {
        spectrumView.decayStep(isPlaying: isPlaying)
    }

    override func draw(_ dirtyRect: NSRect) {
        // 1999 Winamp 2.91 Koyu Çelik Pahlı Gövde (#1C1E2B)
        NSColor.hex(0x1C1E2B).setFill()
        bounds.fill()

        // Dış 3B kabartma kenar
        NSColor.hex(0x52597A).setFill()
        NSRect(x: 0, y: 0, width: bounds.width, height: 1.5).fill()
        NSRect(x: 0, y: 0, width: 1.5, height: bounds.height).fill()
        NSColor.hex(0x090A10).setFill()
        NSRect(x: 0, y: bounds.height - 1.5, width: bounds.width, height: 1.5).fill()
        NSRect(x: bounds.width - 1.5, y: 0, width: 1.5, height: bounds.height).fill()

        // Klasik Winamp Altın/Çelik Çizgili Başlık Çubuğu
        let tb = NSRect(x: 5, y: 4, width: bounds.width - 10, height: 17)
        NSColor.hex(0x262A40).setFill()
        tb.fill()

        NSColor.hex(0xB99746, alpha: 0.72).setFill()
        for y in stride(from: tb.minY + 4, through: tb.maxY - 5, by: 2.5) {
            NSRect(x: tb.minX + 6, y: y, width: 96, height: 1).fill()
            NSRect(x: tb.minX + 206, y: y, width: 96, height: 1).fill()
        }

        let pStyle = NSMutableParagraphStyle()
        pStyle.alignment = .center
        NSString(string: "WINAMP 2.91").draw(
            in: NSRect(x: tb.minX + 102, y: tb.minY + 2.5, width: 104, height: 13),
            withAttributes: [
                .font: NSFont.monospacedSystemFont(ofSize: 9.5, weight: .black),
                .foregroundColor: NSColor.hex(0xF0D27A),
                .paragraphStyle: pStyle
            ]
        )

        // Siyah Fosfor LCD Panel (#050806) (x: 10, y: 25, w: 334, h: 75)
        let lcd = NSRect(x: 10, y: 25, width: 334, height: 75)
        NSColor.hex(0x050806).setFill()
        lcd.fill()

        // LCD 3B gömme kenar
        NSColor.hex(0x020304).setFill()
        NSRect(x: lcd.minX, y: lcd.minY, width: lcd.width, height: 1.5).fill()
        NSRect(x: lcd.minX, y: lcd.minY, width: 1.5, height: lcd.height).fill()
        NSColor.hex(0x414763).setFill()
        NSRect(x: lcd.minX, y: lcd.maxY - 1.5, width: lcd.width, height: 1.5).fill()
        NSRect(x: lcd.maxX - 1.5, y: lcd.minY, width: 1.5, height: lcd.height).fill()

        // Saat solundaki küçük oynatma LED sembolü
        let stGlyph = isPlaying ? "▶" : "❚❚"
        NSString(string: stGlyph).draw(
            at: NSPoint(x: 16, y: 36),
            withAttributes: [
                .font: NSFont.monospacedSystemFont(ofSize: 9.5, weight: .bold),
                .foregroundColor: isPlaying ? NSColor.hex(0x00FF41) : NSColor.hex(0xFFB800)
            ]
        )

        // OPUS / 48KHZ / STEREO Fosfor Rozetleri
        drawLcdBadge("OPUS", rect: NSRect(x: 146, y: 74, width: 46, height: 16), lit: true)
        drawLcdBadge("48KHZ", rect: NSRect(x: 198, y: 74, width: 54, height: 16), lit: true)
        drawLcdBadge("STEREO", rect: NSRect(x: 258, y: 74, width: 64, height: 16), lit: isPlaying)
    }

    private func drawLcdBadge(_ text: String, rect: NSRect, lit: Bool) {
        NSColor.hex(0x0B160E).setFill()
        rect.fill()
        NSColor.hex(0x1B3B24).setStroke()
        NSBezierPath(rect: rect).stroke()

        let pStyle = NSMutableParagraphStyle()
        pStyle.alignment = .center
        NSString(string: text).draw(
            in: NSRect(x: rect.minX, y: rect.minY + 2.5, width: rect.width, height: 12),
            withAttributes: [
                .font: NSFont.monospacedSystemFont(ofSize: 8.5, weight: .bold),
                .foregroundColor: lit ? NSColor.hex(0x00FF41) : NSColor.hex(0x1F5E30),
                .paragraphStyle: pStyle
            ]
        )
    }

    @objc private func didPrev() { bridge.previousSmart() }
    @objc private func didPlay() { bridge.play() }
    @objc private func didPause() { bridge.playPause() }
    @objc private func didNext() { bridge.nextSmart() }
    @objc private func didLike() { bridge.toggleLike() }
    @objc private func didExpand() { onExpandMain() }
    @objc private func didClose() { window?.orderOut(nil) }
}

// ============================================================================
// MARK: - PERSONA 5: STANDARD SKIN-ADAPTIVE MINI PLAYER (348 × 118)
// (studio-dark, liquid-glass, vinyl-lounge, spotify-classic, cyber-neon, warm-daylight)
// ============================================================================

private final class AdaptiveArtworkDiscView: NSView {
    var image: NSImage? { didSet { needsDisplay = true } }
    var isVinylMode: Bool = false { didSet { needsDisplay = true } }
    var spinAngle: CGFloat = 0 { didSet { if isVinylMode { needsDisplay = true } } }
    var isLightSurface: Bool = false { didSet { needsDisplay = true } }
    var onTap: (() -> Void)?

    override var isFlipped: Bool { true }
    override var mouseDownCanMoveWindow: Bool { false }

    override func resetCursorRects() {
        addCursorRect(bounds, cursor: .pointingHand)
    }

    override func mouseUp(with event: NSEvent) {
        let pt = convert(event.locationInWindow, from: nil)
        if bounds.contains(pt) {
            onTap?()
        }
    }

    override func draw(_ dirtyRect: NSRect) {
        if isVinylMode {
            drawVinylRecord()
        } else {
            drawRoundedArtwork()
        }
    }

    private func drawRoundedArtwork() {
        let path = NSBezierPath(roundedRect: bounds, xRadius: 10, yRadius: 10)
        NSGraphicsContext.saveGraphicsState()
        path.addClip()

        (isLightSurface ? NSColor.hex(0xE7E2D8) : NSColor.white.withAlphaComponent(0.08)).setFill()
        bounds.fill()

        if let image {
            image.draw(in: bounds, from: .zero, operation: .sourceOver, fraction: 1.0, respectFlipped: true, hints: nil)
        } else {
            drawFallbackNote(color: isLightSurface ? .hex(0x78716C) : .secondaryLabelColor)
        }
        NSGraphicsContext.restoreGraphicsState()

        (isLightSurface ? NSColor.black.withAlphaComponent(0.1) : NSColor.white.withAlphaComponent(0.14)).setStroke()
        path.lineWidth = 1
        path.stroke()
    }

    private func drawVinylRecord() {
        let discRect = bounds.insetBy(dx: 1, dy: 1)
        let discPath = NSBezierPath(ovalIn: discRect)

        // Siyah 33⅓ LP Plak Gövdesi
        NSColor.hex(0x0D0C0B).setFill()
        discPath.fill()

        // Konsantrik plak yivleri
        let c = NSPoint(x: bounds.midX, y: bounds.midY)
        for r in stride(from: CGFloat(25), through: discRect.width / 2 - 2, by: 2.8) {
            let gRect = NSRect(x: c.x - r, y: c.y - r, width: r * 2, height: r * 2)
            NSColor.white.withAlphaComponent(0.07).setStroke()
            let gp = NSBezierPath(ovalIn: gRect)
            gp.lineWidth = 0.6
            gp.stroke()
        }

        // Dönen merkez plak etiketi (albüm kapağı)
        if let cg = NSGraphicsContext.current?.cgContext {
            cg.saveGState()
            cg.translateBy(x: c.x, y: c.y)
            cg.rotate(by: spinAngle)
            let labelR: CGFloat = 22
            let labelRect = CGRect(x: -labelR, y: -labelR, width: labelR * 2, height: labelR * 2)
            cg.addEllipse(in: labelRect)
            cg.clip()

            if let image {
                image.draw(
                    in: NSRect(x: -labelR, y: -labelR, width: labelR * 2, height: labelR * 2),
                    from: .zero,
                    operation: .sourceOver,
                    fraction: 1.0,
                    respectFlipped: true,
                    hints: nil
                )
            } else {
                NSColor.hex(0xB45309).setFill()
                NSRect(x: -labelR, y: -labelR, width: labelR * 2, height: labelR * 2).fill()
            }
            cg.restoreGState()
        }

        // Pirinç merkez mil deliği + altın plak çerçevesi
        NSColor.hex(0xD4A359).setFill()
        NSBezierPath(ovalIn: NSRect(x: c.x - 4, y: c.y - 4, width: 8, height: 8)).fill()
        NSColor.hex(0x18110D).setFill()
        NSBezierPath(ovalIn: NSRect(x: c.x - 1.8, y: c.y - 1.8, width: 3.6, height: 3.6)).fill()

        NSColor.hex(0xD4A359, alpha: 0.45).setStroke()
        discPath.lineWidth = 1.1
        discPath.stroke()
    }

    private func drawFallbackNote(color: NSColor) {
        let cfg = NSImage.SymbolConfiguration(pointSize: 24, weight: .medium)
        if let img = NSImage(systemSymbolName: "music.note", accessibilityDescription: nil)?.withSymbolConfiguration(cfg) {
            let sz = img.size
            let r = NSRect(x: (bounds.width - sz.width) / 2, y: (bounds.height - sz.height) / 2, width: sz.width, height: sz.height)
            img.draw(in: r, from: .zero, operation: .sourceOver, fraction: 0.65, respectFlipped: true, hints: nil)
            color.withAlphaComponent(0.2).setFill()
        }
    }
}

private final class FlippedOverlayView: NSView {
    override var isFlipped: Bool { true }
}

private final class StandardPersonaView: NSView {
    private let bridge: PlayerBridge
    private let onExpandMain: () -> Void
    private let onOpenArtist: () -> Void

    private let glassView = NSVisualEffectView()
    private let solidSurface = FlippedOverlayView()
    private let tintOverlay = FlippedOverlayView()
    private let layoutRoot = FlippedOverlayView()

    private let artView = AdaptiveArtworkDiscView()
    private let titleLabel = NSTextField(labelWithString: "Yoopla")
    private let artistButton = ClickableArtistButton()
    private let progressBar = InteractiveProgressBar()
    private let likeBtn = NSButton()
    private let prevBtn = NSButton()
    private let playBtn = NSButton()
    private let nextBtn = NSButton()
    private let avBtn = NSButton()
    private let expandBtn = NSButton()
    private let closeBtn = NSButton()

    private var skinId: String = "studio-dark"
    private var currentDuration: Double = 0
    private var lastState = TrackState()
    private var lastAccent: AccentPalette = .fallback
    private var isPlaying = false

    override var isFlipped: Bool { true }

    init(bridge: PlayerBridge, onExpandMain: @escaping () -> Void, onOpenArtist: @escaping () -> Void) {
        self.bridge = bridge
        self.onExpandMain = onExpandMain
        self.onOpenArtist = onOpenArtist
        super.init(frame: NSRect(x: 0, y: 0, width: 348, height: 118))
        wantsLayer = true
        layer?.cornerRadius = 17
        layer?.masksToBounds = true
        setupSubviews()
    }

    required init?(coder: NSCoder) { fatalError() }

    private func setupSubviews() {
        glassView.frame = bounds
        glassView.autoresizingMask = [.width, .height]
        glassView.material = .hudWindow
        glassView.blendingMode = .behindWindow
        glassView.state = .active
        addSubview(glassView)

        solidSurface.frame = bounds
        solidSurface.autoresizingMask = [.width, .height]
        solidSurface.wantsLayer = true
        solidSurface.isHidden = true
        addSubview(solidSurface)

        tintOverlay.frame = bounds
        tintOverlay.autoresizingMask = [.width, .height]
        tintOverlay.wantsLayer = true
        addSubview(tintOverlay)

        layoutRoot.frame = bounds
        layoutRoot.autoresizingMask = [.width, .height]
        addSubview(layoutRoot)

        artView.frame = NSRect(x: 14, y: 17, width: 84, height: 84)
        artView.onTap = { [weak self] in self?.onExpandMain() }
        layoutRoot.addSubview(artView)

        configureIconButton(expandBtn, symbol: "arrow.up.left.and.arrow.down.right", size: 10.5, frame: NSRect(x: 296, y: 9, width: 20, height: 20), action: #selector(didExpand), tooltip: L10n.t("Ana pencereyi göster", "Show main window"))
        configureIconButton(closeBtn, symbol: "xmark", size: 11, frame: NSRect(x: 320, y: 9, width: 20, height: 20), action: #selector(didClose), tooltip: L10n.t("Mini oynatıcıyı kapat", "Close mini player"))
        layoutRoot.addSubview(expandBtn)
        layoutRoot.addSubview(closeBtn)

        titleLabel.frame = NSRect(x: 110, y: 14, width: 182, height: 19)
        titleLabel.font = .systemFont(ofSize: 13.5, weight: .semibold)
        titleLabel.lineBreakMode = .byTruncatingTail
        layoutRoot.addSubview(titleLabel)

        artistButton.frame = NSRect(x: 110, y: 34, width: 212, height: 17)
        artistButton.textFont = .systemFont(ofSize: 12, weight: .medium)
        artistButton.onArtistClick = { [weak self] in self?.onOpenArtist() }
        layoutRoot.addSubview(artistButton)

        progressBar.frame = NSRect(x: 110, y: 56, width: 224, height: 12)
        progressBar.onSeek = { [weak self] frac in
            guard let self, self.currentDuration > 0 else { return }
            self.bridge.seek(to: frac * self.currentDuration)
        }
        layoutRoot.addSubview(progressBar)

        configureIconButton(likeBtn, symbol: "hand.thumbsup", size: 13, frame: NSRect(x: 108, y: 77, width: 26, height: 26), action: #selector(didLike), tooltip: L10n.t("Beğen", "Like"))
        configureIconButton(prevBtn, symbol: "backward.fill", size: 14, frame: NSRect(x: 162, y: 77, width: 28, height: 26), action: #selector(didPrev), tooltip: L10n.t("Önceki", "Previous"))
        configureIconButton(playBtn, symbol: "play.fill", size: 16, frame: NSRect(x: 198, y: 74, width: 32, height: 32), action: #selector(didPlayPause), tooltip: L10n.t("Oynat / Duraklat", "Play / Pause"))
        configureIconButton(nextBtn, symbol: "forward.fill", size: 14, frame: NSRect(x: 238, y: 77, width: 28, height: 26), action: #selector(didNext), tooltip: L10n.t("Sonraki", "Next"))
        configureIconButton(avBtn, symbol: "tv", size: 13, frame: NSRect(x: 306, y: 77, width: 28, height: 26), action: #selector(didToggleAV), tooltip: L10n.t("Şarkı / Video", "Song / Video"))

        playBtn.wantsLayer = true
        playBtn.layer?.cornerRadius = 16

        [likeBtn, prevBtn, playBtn, nextBtn, avBtn].forEach { layoutRoot.addSubview($0) }
    }

    private func configureIconButton(_ btn: NSButton, symbol: String, size: CGFloat, frame: NSRect, action: Selector, tooltip: String) {
        btn.frame = frame
        btn.isBordered = false
        btn.bezelStyle = .inline
        btn.imagePosition = .imageOnly
        btn.target = self
        btn.action = action
        btn.toolTip = tooltip
        let cfg = NSImage.SymbolConfiguration(pointSize: size, weight: .semibold)
        btn.image = NSImage(systemSymbolName: symbol, accessibilityDescription: tooltip)?.withSymbolConfiguration(cfg)
    }

    func setSkin(_ newSkinId: String) {
        skinId = newSkinId
        artView.isVinylMode = (newSkinId == "vinyl-lounge")
        applyThemePalette()
    }

    func refreshLocalization() {
        expandBtn.toolTip = L10n.t("Ana pencereyi göster", "Show main window")
        closeBtn.toolTip = L10n.t("Mini oynatıcıyı kapat", "Close mini player")
        likeBtn.toolTip = L10n.t("Beğen", "Like")
        prevBtn.toolTip = L10n.t("Önceki", "Previous")
        playBtn.toolTip = L10n.t("Oynat / Duraklat", "Play / Pause")
        nextBtn.toolTip = L10n.t("Sonraki", "Next")
        avBtn.toolTip = L10n.t("Şarkı / Video", "Song / Video")
        artistButton.refreshLocalization()
        if !artistButton.isArtistInteractive {
            artistButton.artistText = L10n.t("Çalmaya hazır", "Ready to play")
        }
    }

    func update(state: TrackState, artwork: NSImage?, accent: AccentPalette) {
        lastState = state
        lastAccent = accent
        isPlaying = state.playing
        currentDuration = state.duration

        titleLabel.stringValue = state.title.isEmpty ? "Yoopla" : state.title
        artistButton.artistText = state.artist.isEmpty ? L10n.t("Çalmaya hazır", "Ready to play") : state.artist
        artistButton.isArtistInteractive = !state.artist.isEmpty

        progressBar.progress = state.duration > 0 ? state.position / state.duration : 0
        artView.image = artwork

        let playCfg = NSImage.SymbolConfiguration(pointSize: 15, weight: .bold)
        playBtn.image = NSImage(systemSymbolName: state.playing ? "pause.fill" : "play.fill", accessibilityDescription: nil)?
            .withSymbolConfiguration(playCfg)

        let likeCfg = NSImage.SymbolConfiguration(pointSize: 13, weight: .semibold)
        likeBtn.image = NSImage(systemSymbolName: state.liked ? "hand.thumbsup.fill" : "hand.thumbsup", accessibilityDescription: nil)?
            .withSymbolConfiguration(likeCfg)

        avBtn.isHidden = !state.hasVideoToggle
        let avCfg = NSImage.SymbolConfiguration(pointSize: 13, weight: .semibold)
        avBtn.image = NSImage(systemSymbolName: state.isVideo ? "tv.fill" : "music.note", accessibilityDescription: nil)?
            .withSymbolConfiguration(avCfg)

        applyThemePalette()
    }

    func stepAnimation() {
        if skinId == "vinyl-lounge" && isPlaying {
            artView.spinAngle += 0.032
        }
    }

    private func applyThemePalette() {
        let isWarm = (skinId == "warm-daylight")
        artView.isLightSurface = isWarm

        var primaryText: NSColor = .white
        var secondaryText: NSColor = NSColor.white.withAlphaComponent(0.68)
        var hoverArtist: NSColor = .white
        var iconTint: NSColor = NSColor.white.withAlphaComponent(0.85)
        var playBg: NSColor = .white
        var playFg: NSColor = .black
        var barAccent: NSColor = lastAccent.color
        var trackBg: NSColor = NSColor.white.withAlphaComponent(0.16)
        var borderCol: NSColor = NSColor.white.withAlphaComponent(0.14)
        var borderW: CGFloat = 1.0

        switch skinId {
        case "liquid-glass":
            glassView.isHidden = false
            glassView.material = .hudWindow
            solidSurface.isHidden = true
            tintOverlay.layer?.backgroundColor = lastAccent.color.withAlphaComponent(0.10).cgColor
            borderCol = NSColor.white.withAlphaComponent(0.30)
            borderW = 1.2
            layer?.cornerRadius = 18

        case "warm-daylight":
            glassView.isHidden = true
            solidSurface.isHidden = false
            solidSurface.layer?.backgroundColor = NSColor.hex(0xF6F3EC).cgColor
            tintOverlay.layer?.backgroundColor = NSColor.clear.cgColor
            primaryText = .hex(0x1C1916)
            secondaryText = .hex(0x57534E)
            hoverArtist = .hex(0xB45309)
            iconTint = .hex(0x292524)
            playBg = .hex(0x1C1916)
            playFg = .hex(0xF6F3EC)
            barAccent = .hex(0xC2410C)
            trackBg = NSColor.black.withAlphaComponent(0.12)
            borderCol = .hex(0xD6CFC2)
            layer?.cornerRadius = 16

        case "spotify-classic":
            glassView.isHidden = true
            solidSurface.isHidden = false
            solidSurface.layer?.backgroundColor = NSColor.hex(0x121212).cgColor
            tintOverlay.layer?.backgroundColor = NSColor.hex(0x1ED760, alpha: 0.06).cgColor
            playBg = .hex(0x1ED760)
            playFg = .black
            barAccent = .hex(0x1ED760)
            hoverArtist = .hex(0x1ED760)
            borderCol = NSColor.white.withAlphaComponent(0.10)
            layer?.cornerRadius = 14

        case "cyber-neon":
            glassView.isHidden = true
            solidSurface.isHidden = false
            solidSurface.layer?.backgroundColor = NSColor.hex(0x0A061C).cgColor
            tintOverlay.layer?.backgroundColor = NSColor.hex(0xFF2A85, alpha: 0.07).cgColor
            primaryText = .hex(0xF0FDFF)
            secondaryText = .hex(0x7DD3FC)
            hoverArtist = .hex(0x00F0FF)
            iconTint = .hex(0xBAE6FD)
            playBg = .hex(0x00F0FF)
            playFg = .hex(0x0A061C)
            barAccent = .hex(0x00F0FF)
            borderCol = .hex(0x00F0FF, alpha: 0.72)
            borderW = 1.4
            layer?.cornerRadius = 14

        case "vinyl-lounge":
            glassView.isHidden = true
            solidSurface.isHidden = false
            solidSurface.layer?.backgroundColor = NSColor.hex(0x18110D).cgColor
            tintOverlay.layer?.backgroundColor = NSColor.hex(0xD4A359, alpha: 0.08).cgColor
            primaryText = .hex(0xFAF3E8)
            secondaryText = .hex(0xD6C2A8)
            hoverArtist = .hex(0xF5C270)
            iconTint = .hex(0xE7D5BE)
            playBg = .hex(0xD4A359)
            playFg = .hex(0x18110D)
            barAccent = .hex(0xD4A359)
            borderCol = .hex(0xD4A359, alpha: 0.42)
            layer?.cornerRadius = 16

        default: // studio-dark ve özel skin'ler
            glassView.isHidden = false
            glassView.material = .hudWindow
            solidSurface.isHidden = true
            tintOverlay.layer?.backgroundColor = lastAccent.color.withAlphaComponent(0.15).cgColor
            layer?.cornerRadius = 16
        }

        layer?.borderWidth = borderW
        layer?.borderColor = borderCol.cgColor

        titleLabel.textColor = primaryText
        artistButton.normalColor = secondaryText
        artistButton.hoverColor = hoverArtist

        progressBar.accentColor = barAccent
        progressBar.trackColor = trackBg

        playBtn.layer?.backgroundColor = playBg.cgColor
        playBtn.contentTintColor = playFg

        [prevBtn, nextBtn, expandBtn, closeBtn].forEach { $0.contentTintColor = iconTint }
        likeBtn.contentTintColor = lastState.liked ? barAccent : iconTint.withAlphaComponent(0.8)
        avBtn.contentTintColor = lastState.isVideo ? barAccent : iconTint.withAlphaComponent(0.75)
    }

    @objc private func didPlayPause() { bridge.playPause() }
    @objc private func didPrev() { bridge.previousSmart() }
    @objc private func didNext() { bridge.nextSmart() }
    @objc private func didLike() { bridge.toggleLike() }
    @objc private func didToggleAV() { bridge.toggleSongVideo() }
    @objc private func didExpand() { onExpandMain() }
    @objc private func didClose() { window?.orderOut(nil) }
}

// ============================================================================
// MARK: - SKIN-SYNCHRONIZED HARDWARE MINI PLAYER PANEL (⇧⌘M)
// ============================================================================

final class MiniPlayerPanel: NSPanel {
    private enum PersonaKind: Equatable {
        case walkman
        case ipod
        case analogDeck
        case winamp
        case standard
    }

    private let bridge: PlayerBridge
    private let onExpandMain: () -> Void
    private let onOpenArtist: () -> Void

    var onVisibilityChanged: ((Bool) -> Void)?
    var isMainWindowInWalkman: (() -> Bool)?
    private(set) var isHotlineActive = false

    private var activeSkinId: String = "studio-dark"
    private var activePersona: PersonaKind = .standard

    private lazy var walkmanView = WalkmanPersonaView(bridge: bridge, onExpandMain: onExpandMain, onOpenArtist: onOpenArtist)
    private lazy var ipodView = IPodPersonaView(bridge: bridge, onExpandMain: onExpandMain, onOpenArtist: onOpenArtist)
    private lazy var analogDeckView = AnalogDeckPersonaView(bridge: bridge, onExpandMain: onExpandMain, onOpenArtist: onOpenArtist)
    private lazy var winampView = WinampPersonaView(bridge: bridge, onExpandMain: onExpandMain, onOpenArtist: onOpenArtist)
    private lazy var standardView = StandardPersonaView(bridge: bridge, onExpandMain: onExpandMain, onOpenArtist: onOpenArtist)

    private var cachedState = TrackState()
    private var cachedArtwork: NSImage?
    private var cachedAccent: AccentPalette = .fallback
    private var animTimer: Timer?

    init(
        bridge: PlayerBridge,
        onExpandMain: @escaping () -> Void,
        onOpenArtist: @escaping () -> Void = {}
    ) {
        self.bridge = bridge
        self.onExpandMain = onExpandMain
        self.onOpenArtist = onOpenArtist

        super.init(
            contentRect: NSRect(x: 0, y: 0, width: 348, height: 118),
            styleMask: [.borderless, .nonactivatingPanel],
            backing: .buffered,
            defer: false
        )

        isFloatingPanel = true
        level = .floating
        collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary]
        isOpaque = false
        backgroundColor = .clear
        hasShadow = true
        isMovableByWindowBackground = true
        appearance = NSAppearance(named: .darkAqua)
        setFrameAutosaveName("YTMMiniPlayerWindow")

        contentView = standardView
        standardView.setSkin(activeSkinId)

        if frame.origin == .zero, let screen = NSScreen.main?.visibleFrame {
            setFrameOrigin(NSPoint(x: screen.maxX - frame.width - 24, y: screen.minY + 24))
        }

        NotificationCenter.default.addObserver(
            self,
            selector: #selector(handleAppDidUnhide(_:)),
            name: NSApplication.didUnhideNotification,
            object: nil
        )
    }

    deinit {
        NotificationCenter.default.removeObserver(self)
        animTimer?.invalidate()
    }

    override var canBecomeKey: Bool { true }

    override func keyDown(with event: NSEvent) {
        if activePersona == .ipod && ipodView.handleKeyEvent(event) {
            return
        }
        super.keyDown(with: event)
    }

    @objc private func handleAppDidUnhide(_ note: Notification) {
        if isVisible {
            syncAnimationTimer()
            if cachedState.playing {
                tickAnimation()
            }
        }
        DispatchQueue.main.async { [weak self] in
            guard let self, self.isVisible else { return }
            self.syncAnimationTimer()
        }
    }

    func setHotlineActive(_ active: Bool) {
        isHotlineActive = active
        walkmanView.setHotlineActive(active)
    }

    override func orderOut(_ sender: Any?) {
        super.orderOut(sender)
        stopAnimationTimer()
        if isHotlineActive && !(isMainWindowInWalkman?() ?? false) {
            setHotlineActive(false)
            bridge.toggleHotline(forceOff: true)
        }
        onVisibilityChanged?(false)
    }

    override func orderFrontRegardless() {
        super.orderFrontRegardless()
        syncAnimationTimer()
        if activePersona == .ipod { ipodView.onBecomeVisible() }
        onVisibilityChanged?(true)
    }

    override func makeKeyAndOrderFront(_ sender: Any?) {
        super.makeKeyAndOrderFront(sender)
        syncAnimationTimer()
        if activePersona == .ipod { ipodView.onBecomeVisible() }
        onVisibilityChanged?(true)
    }

    // MARK: - Skin Senkronizasyonu ve Yerinde Boyut Dönüşümü

    private static func personaKind(for skinId: String) -> PersonaKind {
        switch skinId {
        case "sony-walkman": return .walkman
        case "ipod-classic": return .ipod
        case "analog-deck":  return .analogDeck
        case "retro-winamp": return .winamp
        default:             return .standard
        }
    }

    private static func panelSize(for kind: PersonaKind) -> NSSize {
        switch kind {
        case .walkman:    return NSSize(width: 344, height: 224)
        case .ipod:       return NSSize(width: 264, height: 404)
        case .analogDeck: return NSSize(width: 352, height: 222)
        case .winamp:     return NSSize(width: 354, height: 156)
        case .standard:   return NSSize(width: 348, height: 118)
        }
    }

    func applySkin(_ skinId: String) {
        let normalized = skinId.isEmpty ? "studio-dark" : skinId
        guard normalized != activeSkinId || contentView == nil else { return }
        activeSkinId = normalized
        let targetKind = Self.personaKind(for: normalized)
        let targetSize = Self.panelSize(for: targetKind)

        if isHotlineActive && targetKind != .walkman && !(isMainWindowInWalkman?() ?? false) {
            setHotlineActive(false)
            bridge.toggleHotline(forceOff: true)
        }

        appearance = NSAppearance(named: normalized == "warm-daylight" ? .aqua : .darkAqua)

        // Sağ-üst köşeyi ekranda sabit tutarak yeni persona boyutuna dönüştür
        let oldFrame = frame
        let hasValidOrigin = oldFrame.origin != .zero
        var newOrigin = oldFrame.origin
        if hasValidOrigin {
            let topRight = NSPoint(x: oldFrame.maxX, y: oldFrame.maxY)
            newOrigin = NSPoint(x: topRight.x - targetSize.width, y: topRight.y - targetSize.height)
            if let vf = (self.screen ?? NSScreen.main)?.visibleFrame {
                newOrigin.x = max(vf.minX + 6, min(newOrigin.x, vf.maxX - targetSize.width - 6))
                newOrigin.y = max(vf.minY + 6, min(newOrigin.y, vf.maxY - targetSize.height - 6))
            }
        } else if let vf = NSScreen.main?.visibleFrame {
            newOrigin = NSPoint(x: vf.maxX - targetSize.width - 24, y: vf.minY + 24)
        }

        activePersona = targetKind
        let nextView: NSView
        switch targetKind {
        case .walkman:
            walkmanView.refreshLocalization()
            nextView = walkmanView
        case .ipod:
            ipodView.refreshLocalization()
            nextView = ipodView
        case .analogDeck:
            analogDeckView.refreshLocalization()
            nextView = analogDeckView
        case .winamp:
            winampView.refreshLocalization()
            nextView = winampView
        case .standard:
            standardView.setSkin(normalized)
            standardView.refreshLocalization()
            nextView = standardView
        }

        nextView.frame = NSRect(origin: .zero, size: targetSize)
        contentView = nextView
        setFrame(NSRect(origin: newOrigin, size: targetSize), display: true, animate: false)
        invalidateShadow()

        pushStateToActivePersona()
        if targetKind == .ipod && isVisible {
            ipodView.onBecomeVisible()
        }
        syncAnimationTimer()
    }

    func updateIPodSnapshot(_ snap: IPodSnapshotData) {
        ipodView.updateSnapshot(snap)
    }

    func updateIPodPlaylistTracks(_ det: IPodPlaylistDetailData) {
        ipodView.updatePlaylistDetail(det)
    }

    func updateIPodLyrics(_ lyr: IPodLyricsData) {
        ipodView.updateLyrics(lyr)
    }

    func performIPodCommand(_ cmd: String) {
        ipodView.performCommand(cmd)
    }

    func refreshLocalization() {
        switch activePersona {
        case .walkman:
            walkmanView.refreshLocalization()
        case .ipod:
            ipodView.refreshLocalization()
        case .analogDeck:
            analogDeckView.refreshLocalization()
        case .winamp:
            winampView.refreshLocalization()
        case .standard:
            standardView.refreshLocalization()
        }
        pushStateToActivePersona()
    }

    // MARK: - Durum ve Canlı Ses Güncellemeleri

    func update(state: TrackState, artwork: NSImage?, accent: AccentPalette) {
        cachedState = state
        cachedArtwork = artwork
        cachedAccent = accent
        pushStateToActivePersona()
        syncAnimationTimer()
    }

    func updateAudioLevels(lDb: Double, rDb: Double, bands: [Double]) {
        guard isVisible else { return }
        switch activePersona {
        case .analogDeck:
            analogDeckView.updateAudioLevels(lDb: lDb, rDb: rDb)
        case .winamp:
            winampView.updateAudioLevels(bands: bands)
        default:
            break
        }
    }

    private func pushStateToActivePersona() {
        switch activePersona {
        case .walkman:
            walkmanView.setHotlineActive(isHotlineActive)
            walkmanView.update(state: cachedState, artwork: cachedArtwork)
        case .ipod:
            ipodView.update(state: cachedState, artwork: cachedArtwork)
        case .analogDeck:
            analogDeckView.update(state: cachedState)
        case .winamp:
            winampView.update(state: cachedState)
        case .standard:
            standardView.update(state: cachedState, artwork: cachedArtwork, accent: cachedAccent)
        }
    }

    // MARK: - 30fps Donanım Animasyon Zamanlayıcısı (Yalnızca Görünürken Aktif)

    private func needsAnimationLoop() -> Bool {
        guard isVisible else { return false }
        switch activePersona {
        case .walkman:
            return cachedState.playing
        case .analogDeck, .winamp:
            return true // İbre / spektrum sönümlemesi dahil akıcı ~30fps güncelleme
        case .standard:
            return activeSkinId == "vinyl-lounge" && cachedState.playing
        case .ipod:
            return false
        }
    }

    private func syncAnimationTimer() {
        if needsAnimationLoop() {
            guard animTimer == nil else { return }
            let timer = Timer(timeInterval: 1.0 / 30.0, repeats: true) { [weak self] _ in
                self?.tickAnimation()
            }
            RunLoop.main.add(timer, forMode: .common)
            animTimer = timer
        } else {
            stopAnimationTimer()
        }
    }

    private func stopAnimationTimer() {
        animTimer?.invalidate()
        animTimer = nil
    }

    private func tickAnimation() {
        guard isVisible else {
            stopAnimationTimer()
            return
        }
        switch activePersona {
        case .walkman:
            walkmanView.stepAnimation()
        case .analogDeck:
            analogDeckView.stepAnimation()
        case .winamp:
            winampView.stepAnimation()
        case .standard:
            standardView.stepAnimation()
        case .ipod:
            break
        }
    }
}
