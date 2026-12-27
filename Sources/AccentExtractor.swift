import AppKit
import CoreGraphics

struct AccentPalette: Equatable {
    let r: Int
    let g: Int
    let b: Int

    static let fallback = AccentPalette(r: 235, g: 68, b: 58)

    var color: NSColor {
        NSColor(srgbRed: CGFloat(r) / 255.0, green: CGFloat(g) / 255.0, blue: CGFloat(b) / 255.0, alpha: 1)
    }

    var rgbString: String { "\(r), \(g), \(b)" }
    var cssColor: String { "rgb(\(r), \(g), \(b))" }
}

/// Albüm kapağından canlı ve koyu arka planda okunaklı baskın vurgu rengini çıkarır.
enum AccentExtractor {
    static func extract(from image: NSImage) -> AccentPalette {
        guard let cg = image.cgImage(forProposedRect: nil, context: nil, hints: nil) else {
            return .fallback
        }

        let size = 24
        var pixels = [UInt8](repeating: 0, count: size * size * 4)
        let colorSpace = CGColorSpaceCreateDeviceRGB()
        guard let ctx = CGContext(
            data: &pixels,
            width: size,
            height: size,
            bitsPerComponent: 8,
            bytesPerRow: size * 4,
            space: colorSpace,
            bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
        ) else {
            return .fallback
        }

        ctx.interpolationQuality = .medium
        ctx.draw(cg, in: CGRect(x: 0, y: 0, width: size, height: size))

        // Renk tonuna göre 24 kova; doygun ve orta parlaklıktaki piksellere yüksek ağırlık ver.
        struct Bucket {
            var weight: Double = 0
            var r: Double = 0
            var g: Double = 0
            var b: Double = 0
        }
        var buckets = Array(repeating: Bucket(), count: 24)

        for i in stride(from: 0, to: pixels.count, by: 4) {
            let a = Double(pixels[i + 3]) / 255.0
            if a < 0.5 { continue }
            let rf = Double(pixels[i]) / 255.0
            let gf = Double(pixels[i + 1]) / 255.0
            let bf = Double(pixels[i + 2]) / 255.0

            let maxC = max(rf, gf, bf)
            let minC = min(rf, gf, bf)
            let delta = maxC - minC
            let brightness = maxC
            let saturation = maxC > 0 ? delta / maxC : 0

            // Çok karanlık, çok beyaz veya tamamen gri pikselleri ele
            if brightness < 0.18 || saturation < 0.18 { continue }

            var hue: Double = 0
            if delta > 0 {
                if maxC == rf {
                    hue = ((gf - bf) / delta).truncatingRemainder(dividingBy: 6)
                } else if maxC == gf {
                    hue = ((bf - rf) / delta) + 2
                } else {
                    hue = ((rf - gf) / delta) + 4
                }
                hue /= 6.0
                if hue < 0 { hue += 1.0 }
            }

            let idx = min(23, Int(hue * 24.0))
            // Canlı renkleri öne çıkar
            let brightScore = 1.0 - abs(brightness - 0.68)
            let w = (saturation * saturation) * max(0.25, brightScore)
            buckets[idx].weight += w
            buckets[idx].r += rf * w
            buckets[idx].g += gf * w
            buckets[idx].b += bf * w
        }

        guard let best = buckets.max(by: { $0.weight < $1.weight }), best.weight > 0.35 else {
            return .fallback
        }

        let r = CGFloat(best.r / best.weight)
        let g = CGFloat(best.g / best.weight)
        let b = CGFloat(best.b / best.weight)

        // Koyu arayüzde parlak ve okunaklı kalması için HSB aralığına çek
        let base = NSColor(srgbRed: r, green: g, blue: b, alpha: 1)
        var h: CGFloat = 0, s: CGFloat = 0, v: CGFloat = 0, alpha: CGFloat = 0
        base.getHue(&h, saturation: &s, brightness: &v, alpha: &alpha)

        let clampedS = min(max(s, 0.48), 0.88)
        let clampedV = min(max(v, 0.72), 0.96)
        let tuned = NSColor(hue: h, saturation: clampedS, brightness: clampedV, alpha: 1)
            .usingColorSpace(.sRGB) ?? base

        return AccentPalette(
            r: Int(round(tuned.redComponent * 255)),
            g: Int(round(tuned.greenComponent * 255)),
            b: Int(round(tuned.blueComponent * 255))
        )
    }
}
