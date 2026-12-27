import AppKit
import Carbon.HIToolbox

/// Uygulama arka plandayken bile hiçbir Erişilebilirlik izni istemeden çalışan genel macOS kısayolları.
/// Kısayollar:
/// - ⌃⌥⌘P : Oynat / Duraklat
/// - ⌃⌥⌘→ : Sonraki Şarkı
/// - ⌃⌥⌘← : Önceki Şarkı
/// - ⌃⌥⌘L : Şarkıyı Beğen
/// - ⌃⌥⌘M : Mini Oynatıcıyı Aç / Kapat
final class GlobalHotkeys {
    enum Action: UInt32 {
        case playPause = 1
        case next = 2
        case previous = 3
        case like = 4
        case miniPlayer = 5
    }

    var onTrigger: ((Action) -> Void)?
    private var hotKeyRefs: [EventHotKeyRef?] = []
    private var eventHandlerRef: EventHandlerRef?

    var isEnabled: Bool = true {
        didSet {
            if isEnabled { registerAll() } else { unregisterAll() }
        }
    }

    init() {
        installHandler()
    }

    deinit {
        unregisterAll()
        if let eventHandlerRef {
            RemoveEventHandler(eventHandlerRef)
        }
    }

    private func installHandler() {
        var eventSpec = EventTypeSpec(
            eventClass: OSType(kEventClassKeyboard),
            eventKind: UInt32(kEventHotKeyPressed)
        )
        let selfPtr = Unmanaged.passUnretained(self).toOpaque()
        InstallEventHandler(
            GetApplicationEventTarget(),
            { _, event, userData -> OSStatus in
                guard let event, let userData else { return OSStatus(eventNotHandledErr) }
                var hotKeyID = EventHotKeyID()
                let status = GetEventParameter(
                    event,
                    EventParamName(kEventParamDirectObject),
                    EventParamType(typeEventHotKeyID),
                    nil,
                    MemoryLayout<EventHotKeyID>.size,
                    nil,
                    &hotKeyID
                )
                guard status == noErr,
                      hotKeyID.signature == GlobalHotkeys.signature,
                      let act = Action(rawValue: hotKeyID.id) else {
                    return OSStatus(eventNotHandledErr)
                }
                let manager = Unmanaged<GlobalHotkeys>.fromOpaque(userData).takeUnretainedValue()
                DispatchQueue.main.async {
                    manager.onTrigger?(act)
                }
                return noErr
            },
            1,
            &eventSpec,
            selfPtr,
            &eventHandlerRef
        )
    }

    func registerAll() {
        unregisterAll()
        guard isEnabled else { return }

        let mods = UInt32(cmdKey | optionKey | controlKey)
        let bindings: [(Action, Int)] = [
            (.playPause, kVK_ANSI_P),
            (.next, kVK_RightArrow),
            (.previous, kVK_LeftArrow),
            (.like, kVK_ANSI_L),
            (.miniPlayer, kVK_ANSI_M),
        ]

        for (action, keyCode) in bindings {
            var ref: EventHotKeyRef?
            let hkID = EventHotKeyID(signature: Self.signature, id: action.rawValue)
            let status = RegisterEventHotKey(
                UInt32(keyCode),
                mods,
                hkID,
                GetApplicationEventTarget(),
                0,
                &ref
            )
            if status == noErr {
                hotKeyRefs.append(ref)
            }
        }
    }

    func unregisterAll() {
        for ref in hotKeyRefs {
            if let ref { UnregisterEventHotKey(ref) }
        }
        hotKeyRefs.removeAll()
    }

    // 'YTMH' dört karakter imzası
    private static let signature: OSType = 0x5954_4D48
}
