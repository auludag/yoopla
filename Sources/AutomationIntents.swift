import AppIntents
import AppKit

extension Notification.Name {
    static let ytmAutomationCommand = Notification.Name("YTMAutomationCommand")
}

private func postAutomation(_ cmd: String, minutes: Int? = nil) {
    DispatchQueue.main.async {
        var info: [String: Any] = ["command": cmd]
        if let minutes { info["minutes"] = minutes }
        NotificationCenter.default.post(name: .ytmAutomationCommand, object: nil, userInfo: info)
    }
}

@available(macOS 13.0, *)
struct StartWorkMusicIntent: AppIntent {
    static let title: LocalizedStringResource = "Start Work (Instrumental) Mode"
    static let description = IntentDescription("Opens and plays the instrumental Work / Focus stream in Yoopla.")
    static let openAppWhenRun: Bool = true

    func perform() async throws -> some IntentResult {
        postAutomation("work")
        return .result()
    }
}

@available(macOS 13.0, *)
struct StartSleepMusicIntent: AppIntent {
    static let title: LocalizedStringResource = "Start Sleep Mode"
    static let description = IntentDescription("Opens and plays the calm Sleep stream in Yoopla.")
    static let openAppWhenRun: Bool = true

    func perform() async throws -> some IntentResult {
        postAutomation("sleep")
        return .result()
    }
}

@available(macOS 13.0, *)
struct StartPomodoroIntent: AppIntent {
    static let title: LocalizedStringResource = "Start Pomodoro Focus Session"
    static let description = IntentDescription("Starts a 25-minute focus + 5-minute break Pomodoro timer with instrumental Work music.")
    static let openAppWhenRun: Bool = true

    func perform() async throws -> some IntentResult {
        postAutomation("pomodoro")
        return .result()
    }
}

@available(macOS 13.0, *)
struct SetSleepTimerIntent: AppIntent {
    static let title: LocalizedStringResource = "Set Sleep Timer"
    static let description = IntentDescription("Gradually fades out the volume and stops playback after the specified minutes.")
    static let openAppWhenRun: Bool = false

    @Parameter(title: "Minutes", default: 30)
    var minutes: Int

    func perform() async throws -> some IntentResult {
        postAutomation("sleeptimer", minutes: max(1, minutes))
        return .result()
    }
}

@available(macOS 13.0, *)
struct PlayPauseMusicIntent: AppIntent {
    static let title: LocalizedStringResource = "Play or Pause Music"
    static let description = IntentDescription("Plays or pauses the current track in Yoopla.")
    static let openAppWhenRun: Bool = false

    func perform() async throws -> some IntentResult {
        postAutomation("toggle")
        return .result()
    }
}

@available(macOS 13.0, *)
struct NextTrackMusicIntent: AppIntent {
    static let title: LocalizedStringResource = "Next Track"
    static let description = IntentDescription("Skips to the next track in Yoopla.")
    static let openAppWhenRun: Bool = false

    func perform() async throws -> some IntentResult {
        postAutomation("next")
        return .result()
    }
}

@available(macOS 13.0, *)
struct YooplaShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(
            intent: StartWorkMusicIntent(),
            phrases: ["Start Work mode in \(.applicationName)", "Play work music in \(.applicationName)"],
            shortTitle: "Work Mode",
            systemImageName: "laptopcomputer"
        )
        AppShortcut(
            intent: StartSleepMusicIntent(),
            phrases: ["Start Sleep mode in \(.applicationName)", "Play sleep music in \(.applicationName)"],
            shortTitle: "Sleep Mode",
            systemImageName: "moon.stars.fill"
        )
        AppShortcut(
            intent: StartPomodoroIntent(),
            phrases: ["Start Pomodoro in \(.applicationName)"],
            shortTitle: "Start Pomodoro",
            systemImageName: "timer"
        )
        AppShortcut(
            intent: PlayPauseMusicIntent(),
            phrases: ["Play or pause \(.applicationName)"],
            shortTitle: "Play / Pause",
            systemImageName: "playpause.fill"
        )
    }
}
