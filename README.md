# Reback Launcher

A Windows x64 launcher for Reback. It manages sign-in, account switching, optional Microsoft authentication, settings, news and cosmetic previews. It can verify a release manifest, fetch game files on request and launch a compatible game on Windows.

**Distribution boundary.** This repository contains the Windows launcher and the Rust identity helper under [MIT](LICENSE). The same team also maintains a separate proprietary game. The game, servers and production signing keys are excluded from this repository and its installer. MIT applies to the contributors' original launcher work. Third-party components retain their own licenses. The project name and artwork identify the original product. No right to impersonate the official publisher is granted.

## Install

A launcher-only build is intended for Windows x64. Read the [Privacy policy](PRIVACY.md) shown by setup and choose whether to enable online functions. Network functions are off by default. Offline use provides the local interface and support report. Run the installer again to change that choice. Uninstall through Windows Settings → Apps → Installed apps. The game and local profile data are kept on disk.

With networking enabled, Reback restores saved accounts, checks the online count and reads news and signed update metadata. Choosing Play or verifying files can retrieve the separate proprietary Windows client. Play runs it after verification. Reback accounts and optional Microsoft authentication require the public service. The helper is included in the repository. No third-party launcher credentials are needed to compile it.

The signed manifest is verified with the [public verification key](launcher/update-key.json). A compatible launcher version and valid file size and SHA-256 are required to install game bytes. A new installation requires an available signed manifest. The launcher in this source snapshot does not automatically install a replacement launcher. Download launcher upgrades manually from a reviewed release of this same project. An online game release can change independently of the launcher. The game is outside the scope of any SignPath request for this project.

## Notifications

With online features enabled, closing the window keeps the launcher in the Windows notification area. Right-click its icon and select Exit to stop it. A tray-only launcher is excluded from the player count. The launcher checks for account rewards during its usual presence check. It keeps a per-account delivery position locally with Windows-protected storage. Coins, cosmetics, bundles and update notices appear in the active launcher or through Windows when it is in the background. Windows notification settings determine whether a banner is shown. Full exit stops delivery until the next start. Launcher upgrades require manual installation.

## Build from source

On a Windows x64 build machine with Node.js 24 LTS, the Rust MSVC toolchain and Windows SDK installed, run the following in a fresh checkout.

    npm ci --ignore-scripts --no-audit --no-fund
    npm test
    npm run build
    node tools/audit.cjs --package

The output is in out/setup. The optional public Microsoft desktop application ID is supplied by the release owner. Leave it unset for a local build with standard Reback access. See the [build instructions](docs/RELEASE.md), [dependency inventory](DEPENDENCIES.md) and [third-party notices](THIRD-PARTY.md).

## Code signing policy

Signing status is pending review. The [Code signing policy](SIGNING.md) explains the signing scope, the roles that review releases and how to verify published files. The [Privacy policy](PRIVACY.md) describes the network behavior, storage and third-party services. The installer and the separately fetched game have distinct release processes.

## Maintenance

See [Contributing](CONTRIBUTING.md) and [Security](SECURITY.md). For requests about your personal data use the private support form at [Reback](https://reback.pro/). Avoid posting any account details in public issues.

## License and releases

[MIT license](LICENSE) · [Code signing policy](SIGNING.md) · [Privacy policy](PRIVACY.md) · [Release guide](docs/RELEASE.md) · [SignPath checklist](docs/SIGNPATH.md)
