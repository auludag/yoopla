// Yoopla macOS uygulama simgesini (1024x1024 Apple HIG squircle PNG) üretir:
// swift scripts/make_icon.swift <çıktı.png>
import AppKit
import CoreGraphics

let size = 1024
let out = CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : "icon_1024.png"

// Apple macOS HIG sürekli köşe (superellipse / squircle) eğrisi
func macOSSquirclePath(in rect: CGRect, cornerRatio: CGFloat = 0.2237) -> CGPath {
    let r = min(rect.width, rect.height) * cornerRatio
    let path = CGMutablePath()
    let minX = rect.minX, maxX = rect.maxX
    let minY = rect.minY, maxY = rect.maxY
    let k: CGFloat = 1.28

    path.move(to: CGPoint(x: minX + r * k, y: maxY))
    path.addLine(to: CGPoint(x: maxX - r * k, y: maxY))
    path.addCurve(
        to: CGPoint(x: maxX, y: maxY - r * k),
        control1: CGPoint(x: maxX - r * 0.28, y: maxY),
        control2: CGPoint(x: maxX, y: maxY - r * 0.28)
    )
    path.addLine(to: CGPoint(x: maxX, y: minY + r * k))
    path.addCurve(
        to: CGPoint(x: maxX - r * k, y: minY),
        control1: CGPoint(x: maxX, y: minY + r * 0.28),
        control2: CGPoint(x: maxX - r * 0.28, y: minY)
    )
    path.addLine(to: CGPoint(x: minX + r * k, y: minY))
    path.addCurve(
        to: CGPoint(x: minX, y: minY + r * k),
        control1: CGPoint(x: minX + r * 0.28, y: minY),
        control2: CGPoint(x: minX, y: minY + r * 0.28)
    )
    path.addLine(to: CGPoint(x: minX, y: maxY - r * k))
    path.addCurve(
        to: CGPoint(x: minX + r * k, y: maxY),
        control1: CGPoint(x: minX, y: maxY - r * 0.28),
        control2: CGPoint(x: minX + r * 0.28, y: maxY)
    )
    path.closeSubpath()
    return path
}

let rep = NSBitmapImageRep(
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
)!

NSGraphicsContext.saveGraphicsState()
let gfx = NSGraphicsContext(bitmapImageRep: rep)!
NSGraphicsContext.current = gfx
let ctx = gfx.cgContext
ctx.interpolationQuality = .high
ctx.setAllowsAntialiasing(true)
ctx.setShouldAntialias(true)

// Apple HIG 1024px ızgarası: 100px dış boşluk → 824x824 simge gövdesi
let tile = CGRect(x: 100, y: 100, width: 824, height: 824)
let squircle = macOSSquirclePath(in: tile)

// 1) Dock & masaüstü için doğal yumuşak gölge
ctx.saveGState()
ctx.setShadow(
    offset: CGSize(width: 0, height: -14),
    blur: 30,
    color: NSColor.black.withAlphaComponent(0.32).cgColor
)
ctx.setFillColor(NSColor(srgbRed: 0.85, green: 0.86, blue: 0.87, alpha: 1).cgColor)
ctx.addPath(squircle)
ctx.fillPath()
ctx.restoreGState()

// 2) Braun Click-Wheel kaynak sanatını squircle içine milimetrik oturt
let sourceURL = URL(fileURLWithPath: "Resources/yoopla_icon_source.png")
if let srcImg = NSImage(contentsOf: sourceURL),
   let cgImg = srcImg.cgImage(forProposedRect: nil, context: nil, hints: nil) {
    ctx.saveGState()
    ctx.addPath(squircle)
    ctx.clip()
    // 2px taşma ile dış köşe/çerçeve boşluğu kalmaz
    let drawRect = tile.insetBy(dx: -2, dy: -2)
    ctx.draw(cgImg, in: drawRect)
    ctx.restoreGState()
}

// 3) İnce dış kenar tanımı (hem açık hem koyu Dock/duvar kağıdında net ayrım)
ctx.saveGState()
ctx.setLineWidth(2.0)
ctx.setStrokeColor(NSColor.black.withAlphaComponent(0.16).cgColor)
ctx.addPath(squircle)
ctx.strokePath()
ctx.restoreGState()

NSGraphicsContext.restoreGraphicsState()

let pngData = rep.representation(using: .png, properties: [:])!
try! pngData.write(to: URL(fileURLWithPath: out))
print("Yoopla simgesi yazıldı: \(out)")
