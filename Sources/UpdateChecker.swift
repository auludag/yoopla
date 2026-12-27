import AppKit
import Foundation

/// Checks GitHub Releases for newer versions of Yoopla and notifies the user.
/// Set `YooplaGitHubRepo` in Info.plist (e.g. "username/yoopla") once published to GitHub.
final class UpdateChecker {
    static let shared = UpdateChecker()

    private let lastCheckKey = "yooplaUpdateLastCheck"
    private let skippedVersionKey = "yooplaUpdateSkippedVersion"
    private let repoOverrideKey = "yooplaGitHubRepo"
    private let checkInterval: TimeInterval = 24 * 60 * 60
    private var isChecking = false

    private init() {}

    var currentVersion: String {
        (Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String)?
            .trimmingCharacters(in: .whitespacesAndNewlines) ?? "3.0"
    }

    var githubRepo: String {
        if let override = UserDefaults.standard.string(forKey: repoOverrideKey)?
            .trimmingCharacters(in: .whitespacesAndNewlines), !override.isEmpty {
            return override
        }
        return (Bundle.main.object(forInfoDictionaryKey: "YooplaGitHubRepo") as? String)?
            .trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
    }

    func checkAutomaticallyIfDue() {
        guard !githubRepo.isEmpty else { return }
        let last = UserDefaults.standard.double(forKey: lastCheckKey)
        if last > 0 && Date().timeIntervalSince1970 - last < checkInterval {
            return
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 5.0) { [weak self] in
            self?.check(manual: false)
        }
    }

    func check(manual: Bool) {
        guard !isChecking else { return }
        let repo = githubRepo
        guard !repo.isEmpty, repo.contains("/") else {
            if manual {
                presentInfoAlert(
                    title: L10n.t("Güncelleme Kontrolü", "Check for Updates"),
                    message: L10n.t(
                        "GitHub deposu henüz yapılandırılmadı.\n\nYayınladığında Info.plist içindeki YooplaGitHubRepo alanına \"kullanici/repo\" eklemen yeterli.",
                        "No GitHub repository is configured yet.\n\nOnce published, set YooplaGitHubRepo in Info.plist to \"username/repo\"."
                    )
                )
            }
            return
        }

        guard let url = URL(string: "https://api.github.com/repos/\(repo)/releases/latest") else {
            return
        }

        isChecking = true
        var req = URLRequest(url: url, timeoutInterval: 12)
        req.setValue("application/vnd.github+json", forHTTPHeaderField: "Accept")
        req.setValue("Yoopla/\(currentVersion)", forHTTPHeaderField: "User-Agent")

        URLSession.shared.dataTask(with: req) { [weak self] data, response, error in
            DispatchQueue.main.async {
                guard let self else { return }
                self.isChecking = false

                if let error {
                    if manual {
                        self.presentInfoAlert(
                            title: L10n.t("Güncelleme Kontrolü Başarısız", "Update Check Failed"),
                            message: error.localizedDescription
                        )
                    }
                    return
                }

                let status = (response as? HTTPURLResponse)?.statusCode ?? 0
                if status == 404 {
                    if manual {
                        self.presentInfoAlert(
                            title: L10n.t("Henüz Sürüm Yok", "No Releases Yet"),
                            message: L10n.t(
                                "GitHub deposunda (\(repo)) henüz yayınlanmış bir sürüm bulunamadı.",
                                "No published release was found yet on GitHub (\(repo))."
                            )
                        )
                    }
                    return
                }
                guard status == 200,
                      let data,
                      let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
                      let tag = json["tag_name"] as? String else {
                    if manual {
                        self.presentInfoAlert(
                            title: L10n.t("Güncelleme Kontrolü Başarısız", "Update Check Failed"),
                            message: L10n.t("GitHub'dan geçerli bir sürüm bilgisi alınamadı.", "Could not read release information from GitHub.")
                        )
                    }
                    return
                }

                UserDefaults.standard.set(Date().timeIntervalSince1970, forKey: self.lastCheckKey)

                let latestClean = Self.normalizeVersion(tag)
                let currentClean = Self.normalizeVersion(self.currentVersion)
                let htmlURLString = (json["html_url"] as? String) ?? "https://github.com/\(repo)/releases/latest"
                let notes = ((json["body"] as? String) ?? "").trimmingCharacters(in: .whitespacesAndNewlines)

                if Self.isNewer(latestClean, than: currentClean) {
                    let skipped = UserDefaults.standard.string(forKey: self.skippedVersionKey)
                    if !manual && skipped == latestClean {
                        return
                    }
                    self.presentUpdateAvailable(
                        tag: tag,
                        latestVersion: latestClean,
                        notes: notes,
                        releaseURL: URL(string: htmlURLString)
                    )
                } else if manual {
                    self.presentInfoAlert(
                        title: L10n.t("Yoopla Güncel", "Yoopla is Up to Date"),
                        message: L10n.t(
                            "En son sürümü kullanıyorsun (v\(self.currentVersion)).",
                            "You're running the latest version (v\(self.currentVersion))."
                        )
                    )
                }
            }
        }.resume()
    }

    private func presentUpdateAvailable(tag: String, latestVersion: String, notes: String, releaseURL: URL?) {
        let alert = NSAlert()
        alert.alertStyle = .informational
        alert.messageText = L10n.t(
            "Yeni Yoopla sürümü mevcut: \(tag)",
            "A new version of Yoopla is available: \(tag)"
        )
        let summary = notes.isEmpty
            ? L10n.t("Mevcut sürümün: v\(currentVersion)", "Your current version: v\(currentVersion)")
            : {
                let clipped = notes.count > 420 ? String(notes.prefix(417)) + "…" : notes
                return L10n.t(
                    "Mevcut sürümün: v\(currentVersion)\n\nSürüm Notları:\n\(clipped)",
                    "Your current version: v\(currentVersion)\n\nRelease Notes:\n\(clipped)"
                )
            }()
        alert.informativeText = summary
        alert.addButton(withTitle: L10n.t("İndir / GitHub'da Aç", "Download / Open GitHub"))
        alert.addButton(withTitle: L10n.t("Daha Sonra", "Later"))
        alert.addButton(withTitle: L10n.t("Bu Sürümü Atla", "Skip This Version"))

        NSApp.activate(ignoringOtherApps: true)
        let response = alert.runModal()
        if response == .alertFirstButtonReturn, let releaseURL {
            NSWorkspace.shared.open(releaseURL)
        } else if response == .alertThirdButtonReturn {
            UserDefaults.standard.set(latestVersion, forKey: skippedVersionKey)
        }
    }

    private func presentInfoAlert(title: String, message: String) {
        let alert = NSAlert()
        alert.alertStyle = .informational
        alert.messageText = title
        alert.informativeText = message
        alert.addButton(withTitle: L10n.t("Tamam", "OK"))
        NSApp.activate(ignoringOtherApps: true)
        alert.runModal()
    }

    private static func normalizeVersion(_ raw: String) -> String {
        var s = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        if s.lowercased().hasPrefix("v") { s.removeFirst() }
        return s.split(separator: "-").first.map(String.init) ?? s
    }

    private static func isNewer(_ candidate: String, than current: String) -> Bool {
        let a = candidate.split(separator: ".").map { Int($0) ?? 0 }
        let b = current.split(separator: ".").map { Int($0) ?? 0 }
        let count = max(a.count, b.count)
        for i in 0..<count {
            let av = i < a.count ? a[i] : 0
            let bv = i < b.count ? b[i] : 0
            if av != bv { return av > bv }
        }
        return false
    }
}
