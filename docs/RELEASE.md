# Build and release

## Build the launcher on Windows

Use Windows x64, Node 24 LTS with npm, Rust stable (x86_64-pc-windows-msvc), Visual Studio C++ Build Tools, Windows 10 or 11 SDK, PowerShell, tar.exe and curl.exe. CI uses windows-2025. Keep the npm and Cargo locks. The installer builder verifies the NSIS bundle against a fixed SHA-256. Electron Packager fetches the pinned Electron runtime. Electron install scripts are disabled in CI.

    npm ci --ignore-scripts --no-audit --no-fund
    npm test
    npm run build
    node tools/audit.cjs --package

Use a clean checkout and a local build directory with a conventional path. The identity helper, Electron app and setup must have identical ProductName and ProductVersion. The application archive contains a hash of the exact identity executable. Always package again if you change the helper or sign it.

## Release sequence

1. Obtain approval for the external game relationship. Follow [the eligibility checklist](SIGNPATH.md). Configure GitHub tag rules, the protected environment, organization, submitter-only token, policy, signer pin and reviewer roles. Keep the approval switch disabled until the Foundation accepts this project and setup.
2. Run an unsigned build for review. Review file lists, dependency notices, licenses, privacy text, asset ownership, installer UI, online and offline behavior. Verify network consent by running setup for a new Windows user with the network box unchecked and then checked. Test account startup, Microsoft opt-in when available, Play, repair, uninstallation and reinstall. Ensure the separately signed game manifest supports this launcher version.
3. For each new release update package.json, package-lock.json and both Rust package versions in Cargo.toml and Cargo.lock. Confirm the new launcher version matches the intended compatible manifest. Check that the tag points at a reviewed commit from protected main. Tag name must match launcher-v followed by the exact version, for example launcher-v0.3.39. Never reuse an existing release tag.
4. SignPath receives the helper first, followed by the customized Electron app and then the installer. Manually review every signing request. The workflow pins GitHub Actions by commit, checks the exact file list and verifies the returned Authenticode signature, timestamp, certificate SHA-256 and product metadata. The final Actions artifact is signed-setup.
5. Extract signed-setup. Check Get-AuthenticodeSignature and Get-FileHash -Algorithm SHA256 using a separate trusted machine. Confirm the expected signer and timestamp and compare the checksum to the Actions output. Publish the exact installer and its checksum on the download page along with the signing and privacy policies. Replace the former bundled distribution link only when this specific new launcher has been approved for deployment. Give it a distinct release filename and version.
6. Keep the closed game's release process independent. Release manifests are signed outside this repository. Private update keys, storage credentials and production deployment are never part of these jobs. This workflow does not modify the live website or publish GitHub Releases.

## Application ID

For Microsoft support set the repository variable REBACK_MS_CLIENT_ID before preparing the protected tag. For local builds set the environment variable of the same name before npm run build. A public desktop application's ID becomes visible in the executable. Never supply an OAuth secret. Ordinary local builds work without a configured ID. The official backend must allow the same desktop ID and protocol version.
