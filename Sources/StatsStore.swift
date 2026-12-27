import Foundation

/// Dinleme geçmişi ve haftalık özet verilerini Mac diskinde
/// ~/Library/Application Support/Yoopla/listening_stats.json altında kalıcı olarak saklar.
enum StatsStore {
    private static var fileURL: URL {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first!
        let dir = base.appendingPathComponent("Yoopla", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let target = dir.appendingPathComponent("listening_stats.json")
        if !FileManager.default.fileExists(atPath: target.path) {
            for legacyName in ["YouTubeMusicMac"] {
                let legacy = base
                    .appendingPathComponent(legacyName, isDirectory: true)
                    .appendingPathComponent("listening_stats.json")
                if FileManager.default.fileExists(atPath: legacy.path) {
                    try? FileManager.default.copyItem(at: legacy, to: target)
                    break
                }
            }
        }
        return target
    }

    static func loadJSON() -> String {
        guard let data = try? Data(contentsOf: fileURL),
              let str = String(data: data, encoding: .utf8),
              !str.isEmpty else {
            return "{}"
        }
        return str
    }

    static func saveJSON(_ jsonString: String) {
        guard let data = jsonString.data(using: .utf8) else { return }
        try? data.write(to: fileURL, options: .atomic)
    }
}
