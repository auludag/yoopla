# Yoopla

A lightweight, native macOS music player wrapping `music.youtube.com` with 10 handcrafted themes, 5 skin-synced AppKit mini players, EN/TR localization, and custom Apple HIG app icons — signed and notarized with Apple Developer ID.

## Screenshots

| Silver Hi-Fi VU Deck | Vinyl Hi-Fi Lounge |
| :---: | :---: |
| ![Silver Hi-Fi VU Deck](docs/screenshots/analog-deck.jpg) | ![Vinyl Hi-Fi Lounge](docs/screenshots/vinyl-lounge.jpg) |

| Sony Walkman TPS-L2 | Retro Winamp 2.91 |
| :---: | :---: |
| ![Sony Walkman TPS-L2](docs/screenshots/sony-walkman.jpg) | ![Retro Winamp 2.91](docs/screenshots/retro-winamp.jpg) |

<p align="center">
  <img src="docs/screenshots/ipod-classic.jpg" alt="iPod Classic" width="75%" />
</p>

## Features

- **Native & Lightweight:** Swift + AppKit + `WKWebView` Universal Binary (`arm64` + `x86_64`, macOS 13.0+, ~5 MB).
- **10 Built-in Skins:** Including 5 tactile hardware skins (`analog-deck`, `ipod-classic`, `sony-walkman`, `retro-winamp`, `vinyl-lounge`).
- **5 Skin-Synced Mini Players:** Including an 8-screen iPod Classic OS experience with Click Wheel navigation.
- **Custom App Icons:** 10 bundled Apple HIG icons + custom image import (`~/Library/Application Support/Yoopla/custom_app_icon.png`).
- **Custom CSS Skins:** Drop `.css` files into `~/Library/Application Support/Yoopla/Skins/`.
- **Automation & Shortcuts:** Native macOS AppIntents and `yoopla://` URL scheme (`work`, `sleep`, `pomodoro`, `sleeptimer`, `toggle`, `play`, `skin`).
- **Zero Extra Permissions:** Does not request system audio capture or screen recording permissions.
- **EN / TR Localization:** Instant live switching without reloading playback.
- **GitHub Releases Update Checker:** Built-in check via `Yoopla → Check for Updates…`.

## Installation

1. Download the latest `Yoopla-v*-universal.zip` from [**Releases**](https://github.com/auludag/yoopla/releases/latest) (direct download: [Yoopla-v3.0-universal.zip](https://github.com/auludag/yoopla/releases/download/v3.0/Yoopla-v3.0-universal.zip)).
2. Unzip and drag **Yoopla.app** into `/Applications`.
3. Launch directly — signed and notarized with **Apple Developer ID** (`arm64` + `x86_64`), so no Gatekeeper warnings or `xattr` commands are needed.

## Building from Source

```bash
# Build local Universal Binary
./build.sh

# Build & install to /Applications/Yoopla.app
./build.sh --install

# Build release zip
./build.sh --release

# Sign with Developer ID, notarize with Apple, staple, and package release zip
./build.sh --notarize
```

> `./build.sh --notarize` expects a stored `notarytool` profile named `yoopla-notary` (override with `YOOPLA_NOTARY_PROFILE`).

## URL Scheme Examples

```text
yoopla://work
yoopla://work?sub=jazz
yoopla://sleep
yoopla://pomodoro
yoopla://sleeptimer?minutes=30
yoopla://toggle
yoopla://skin?sub=retro-winamp
```

## Disclaimer & Trademarks

Yoopla is an independent, unofficial personal macOS music client. It has **no official affiliation, partnership, sponsorship, or endorsement from Google LLC or YouTube**. It does not host, copy, or redistribute any audio or video content; it simply provides a native macOS interface over your own session on `music.youtube.com`.

All product names, logos, and brands (including YouTube™, YouTube Music™, macOS®, iPod®, Walkman®, Winamp®, and Spotify®) are the property of their respective owners. The included retro hardware themes are purely nostalgic design tributes.

## Privacy

Listening history, stats, focus/sleep timers, and theme preferences are stored locally on your Mac only and are never sent to third-party servers.

## License

MIT — see [LICENSE](LICENSE).
