# MuseBox — 10 Muse accounts, 1 place

One tap, straight in.

MuseBox is a wrapper for muse.ai: one app for up to 10 Muse accounts, each account signed in on its own tab / process and staying signed in.

> MuseBox is not an official Meta app. It only opens muse.ai.

## Layout

```
musebox/
├── android/                  # APK source — Java, manual aapt2/javac/d8 build (no Gradle)
│   ├── build.sh              # Build script -> MuseBox-v0.2.1.apk
│   ├── tools/
│   │   └── gen_voxel_assets.py   # Regenerates the voxel avatar PNGs
│   └── app/src/main/
│       ├── AndroidManifest.xml
│       ├── java/id/koncoku/musemultiaccount/
│       │   ├── MainActivity.java
│       │   ├── WebActivity.java
│       │   ├── WebActivity0-9.java   # 10 real activities, one process each
│       │   ├── AccountStore.java
│       │   ├── VoxelAvatar.java
│       │   └── LocaleHelper.java
│       └── res/
│           ├── layout/       # activity_main, activity_web, item_account
│           ├── values/       # strings.xml (ID), colors.xml, styles.xml
│           ├── values-en/    # strings.xml (EN)
│           └── drawable/     # XML drawables + avatar_<letter>.png (generated)
└── windows/                  # Desktop source — Electron
    ├── main.js, preload.js
    ├── package.json
    ├── renderer/             # home, toolbar, i18n EN/ID, voxel styles
    │   ├── home.html, home.js, styles.css
    │   ├── toolbar.html, toolbar.js
    │   ├── i18n.js
    │   └── voxels/           # <letter>.png, logo-m.png (generated)
    └── scripts/
        ├── gen-voxel-avatars.py
        ├── make-icon.py
        └── cdp-smoke-test.js
```

### Home screen layout

```
┌───────────────────────────────────────────────┐
│  [M logo]  MuseBox              ⚙ Settings    │
│  10 Muse accounts, 1 place.                   │
│  One tap, straight in.                        │
│  [ Open All ]                                 │
│                                               │
│  MY ACCOUNTS                    3 accounts    │
│  ┌─────┐  ┌─────┐  ┌─────┐                    │
│  │  K  │  │  P  │  │  L  │   voxel letter,    │
│  │Koncoku│ │Paijo│ │Lotus│   one colour       │
│  └─────┘  └─────┘  └─────┘   per letter       │
│                                               │
│  + Add a Muse account                         │
│                                               │
│  MuseBox v0.2.1 · Created by Araz x Miss Asuna│
└───────────────────────────────────────────────┘
```

Top: `MuseBox` wordmark as text, `⚙ Settings` button on the right.
Below it: tagline, `Open All` button, then the account grid — a different voxel letter colour per account letter.
Footer: `MuseBox v0.2.1 · Created by Araz x Miss Asuna`.

## Screenshots

![Home, English](docs/screenshots/home-en-1280.png)

![Home, Indonesian](docs/screenshots/home-id-1280.png)

![Settings, Indonesian, 900px](docs/screenshots/settings-id-900.png)

![Empty state](docs/screenshots/empty-state-1280.png)

## Features — v0.2.1

- 10 accounts, separate cookies and sessions per account
- Voxel 3D letter avatars, a different colour per letter
- Text Settings button, language choice English / Indonesian (saved)
- Windows: login data in a `MuseBox-data` folder next to the `.exe` (truly portable) + automatic migration of old accounts
- Android: package ID unchanged, accounts safe on update
- Credit: Created by Araz x Miss Asuna

## What is NOT here

- Push notifications per account while the app is closed — impossible in a wrapper, with no Firebase / official Meta push server.
- Notification badges on account letters — investigated in v0.2.1 and decided NOT to implement yet: muse.ai has not been shown to expose an unread count in the tab title or DOM. Deciding test (no code): open muse.ai in desktop Chrome, send a message from another account, see if the tab title becomes `(1) Muse`.

## Build

Voxel avatar PNGs are generated, not committed. Run the generator once before building:

Android:
```sh
cd android
python3 tools/gen_voxel_assets.py
./build.sh
# output: build/MuseBox-v0.2.1.apk
```

Windows:
```sh
cd windows
python3 scripts/gen-voxel-avatars.py
npm install
npm run dist
# output: dist/MuseBox-0.2.1-Windows-Portable.exe
```

## Releases

`.apk` and `.exe` files are NOT in this repo — download them from Releases. The repo holds source code only.

## License

MIT
