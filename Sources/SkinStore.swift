import AppKit
import Foundation

/// Kullanıcının kendi .css skin dosyalarını ~/Library/Application Support/Yoopla/Skins/
/// klasöründen okur ve ilk açılışta açıklamalı bir örnek şablon oluşturur.
enum SkinStore {
    static var skinsDirectory: URL {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
            ?? FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent("Library/Application Support", isDirectory: true)
        return base
            .appendingPathComponent("Yoopla", isDirectory: true)
            .appendingPathComponent("Skins", isDirectory: true)
    }

    private static func ensureSkinsDirectory() -> URL {
        let dir = skinsDirectory
        let base = dir.deletingLastPathComponent().deletingLastPathComponent()
        let needsMigrate = !FileManager.default.fileExists(atPath: dir.path)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        if needsMigrate {
            for legacyName in ["YouTubeMusicMac"] {
                let legacy = base
                    .appendingPathComponent(legacyName, isDirectory: true)
                    .appendingPathComponent("Skins", isDirectory: true)
                if let files = try? FileManager.default.contentsOfDirectory(at: legacy, includingPropertiesForKeys: nil) {
                    for f in files where f.pathExtension.lowercased() == "css" {
                        let dst = dir.appendingPathComponent(f.lastPathComponent)
                        if !FileManager.default.fileExists(atPath: dst.path) {
                            try? FileManager.default.copyItem(at: f, to: dst)
                        }
                    }
                }
            }
        }
        ensureExampleFile(in: dir)
        return dir
    }

    private static func ensureExampleFile(in dir: URL) {
        let exampleURL = dir.appendingPathComponent("Ornek-Kendi-Skinin.css.example")
        guard !FileManager.default.fileExists(atPath: exampleURL.path) else { return }
        let sample = """
        /*
         * Özel Skin Şablonu — Aktifleştirmek için dosya sonundaki .example uzantısını silip
         * örneğin "Gece-Kahvesi.css" olarak kaydedin ve Skin Galerisi'nden "Yeniden Tara"ya tıklayın.
         */
        #ytm-studio {
          --acc: #ff7b54 !important;
          --acc-rgb: 255, 123, 84 !important;
          --sk-root: #120e0c;
          --sk-sidebar: #181310;
          --sk-main: #120e0c;
          --sk-card: #211a16;
          --sk-np: #181310;
          --sk-player: #0d0a08;
          --sk-text: #f7efe8;
          --sk-muted: #b09e90;
          --sk-border: rgba(255, 225, 200, 0.09);
          --sk-radius: 12px;
        }
        """
        try? sample.data(using: .utf8)?.write(to: exampleURL, options: .atomic)
    }

    /// Klasördeki tüm *.css dosyalarını JSON dizisi olarak döndürür: [{ "id": "custom:...", "name": "...", "css": "..." }]
    static func loadCustomSkinsJSON() -> String {
        let dir = ensureSkinsDirectory()
        guard let urls = try? FileManager.default.contentsOfDirectory(
            at: dir,
            includingPropertiesForKeys: nil,
            options: [.skipsHiddenFiles]
        ) else {
            return "[]"
        }

        var items: [[String: String]] = []
        for url in urls.sorted(by: { $0.lastPathComponent < $1.lastPathComponent }) {
            guard url.pathExtension.lowercased() == "css",
                  let css = try? String(contentsOf: url, encoding: .utf8) else {
                continue
            }
            let baseName = url.deletingPathExtension().lastPathComponent
                .replacingOccurrences(of: "-", with: " ")
                .replacingOccurrences(of: "_", with: " ")
            items.append([
                "id": "custom:" + url.lastPathComponent,
                "name": baseName,
                "css": css,
            ])
        }

        guard let data = try? JSONSerialization.data(withJSONObject: items),
              let json = String(data: data, encoding: .utf8) else {
            return "[]"
        }
        return json
    }

    static func openInFinder() {
        NSWorkspace.shared.open(ensureSkinsDirectory())
    }
}
