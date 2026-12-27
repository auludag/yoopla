import Foundation

extension Notification.Name {
    static let yooplaLanguageChanged = Notification.Name("YooplaLanguageChanged")
}

enum L10n {
    static let prefKey = "yooplaLanguage"

    static var preference: String {
        get {
            let raw = UserDefaults.standard.string(forKey: prefKey)?.lowercased() ?? "auto"
            switch raw {
            case "en", "tr", "auto":
                return raw
            default:
                return "auto"
            }
        }
        set {
            let normalized: String
            switch newValue.lowercased() {
            case "en": normalized = "en"
            case "tr": normalized = "tr"
            default: normalized = "auto"
            }
            guard normalized != preference else { return }
            UserDefaults.standard.set(normalized, forKey: prefKey)
            if Thread.isMainThread {
                NotificationCenter.default.post(name: .yooplaLanguageChanged, object: nil)
            } else {
                DispatchQueue.main.async {
                    NotificationCenter.default.post(name: .yooplaLanguageChanged, object: nil)
                }
            }
        }
    }

    static var effectiveLang: String {
        switch preference {
        case "tr":
            return "tr"
        case "en":
            return "en"
        default:
            return Locale.preferredLanguages.first?.lowercased().hasPrefix("tr") == true ? "tr" : "en"
        }
    }

    static var isTurkish: Bool { effectiveLang == "tr" }

    static func t(_ tr: String, _ en: String) -> String {
        isTurkish ? tr : en
    }
}
