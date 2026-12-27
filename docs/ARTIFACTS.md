# Artifact configurations for SignPath review

These are constraints to set in the SignPath project. The administrator must confirm the available configurations, trust rules, size limits and certificate with the Foundation.

## identity

Input: GitHub artifact unsigned-helper. One ZIP entry at the root, reback-identity.exe. Require ProductName Reback Launcher, ProductVersion 0.3.39, FileVersion 0.3.39 and Windows PE x64 MSVC or customized Electron executable. Apply timestamped Authenticode to this file and return the same single member. Reject sibling files, subfolders, wildcard signing of other executables and extra archives.
## launcher

Input: GitHub artifact unsigned-app. One ZIP entry at the root, Reback.exe. Require ProductName Reback Launcher, ProductVersion 0.3.39, FileVersion 0.3.39 and Windows PE x64 MSVC or customized Electron executable. Apply timestamped Authenticode to this file and return the same single member. Reject sibling files, subfolders, wildcard signing of other executables and extra archives.
## setup

Input: GitHub artifact unsigned-setup. One ZIP entry at the root, Reback-Setup-0.3.39.exe. Require ProductName Reback Launcher, ProductVersion 0.3.39, FileVersion 0.3.39 and Windows PE x64 target installation (NSIS stub may be PE32). Apply timestamped Authenticode to this file and return the same single member. Reject sibling files, subfolders, wildcard signing of other executables and extra archives.

Check the protected tag version against the version resource of each target. All three are built from the same commit, in one GitHub Actions run. Narrow the setup filename rule to the exact version before each request. Require manual approval for each of the three configuration slugs, never an auto-sign policy. Monitor for missing timestamps, certificate rotation, mismatched provenance or a wrong helper digest. Verify all embedded Electron and Rust notices, and retain SHA-256 hashes of the release inputs.

NSIS setup is intentionally a launcher-only installer. Its self-generated uninstall program, upstream Electron runtime DLLs, external game and signing server are excluded from standalone signing requests. Ask the Foundation to review this distribution model. Test the final installer on an isolated Windows machine and verify each installed executable before release.
