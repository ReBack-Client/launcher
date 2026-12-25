# Code signing policy

**Status: preparing an application.** Signing by SignPath Foundation is subject to its review and approval. The current snapshot is unsigned. No certificate endorsement is claimed.

## Scope

Reback Launcher is the Windows launcher maintained by this project. The upstream Electron runtime is redistributed with its notices. We submit only the project's own identity helper, the customized launcher executable and the launcher-only installer for review. The tag and the source revision must be identifiable on GitHub Actions. A signed installer covers the bytes in that installer. The proprietary Reback game downloaded separately on request is outside this project. It is not signed with a Foundation certificate. The signature of a Reback update manifest is independent of Authenticode.

## Roles

- Authors and committers are the Reback Launcher repository maintainers with direct write permission.
- Reviewers are the maintainers authorized to review protected-branch changes. An independent reviewer must review security, CI, packaging and dependency changes.
- Approvers are the designated release maintainers in the protected GitHub environment and the project approver group in SignPath. Approval is manual for each request. Contributors cannot approve their own signing requests.

Before a release, the approver checks the reviewed commit, protected tag, logs, dependency changes, artifact ID, executable metadata and external downloads. All members must enable MFA on GitHub and SignPath. A failed signature, signer check, timestamp, artifact validation or trusted build check blocks distribution.

## Privacy policy

See [Privacy policy](PRIVACY.md), also displayed by setup. Network services require explicit opt-in. The application stores this choice locally. Read the policy before enabling online features.

## Verification and reporting

Check the Windows Digital Signatures tab and compare the SHA-256 with the checksum published for the same release. Report a suspected signing incident through [our reporting procedure](SECURITY.md). Stop distribution and notify the certificate provider if a signing incident is suspected.
