# SignPath Foundation application checklist

Current status: [public launcher sources](https://github.com/ReBack-Client/launcher), signing disabled. This document records prerequisites. Read the [current terms](https://signpath.org/terms) and [GitHub integration](https://docs.signpath.io/trusted-build-systems/github).

## Eligibility and distribution review

- Confirm that every author agrees to MIT redistribution of their launcher contributions. Verify rights to all artwork, previews, fonts, icons and branding. Replace or remove anything without compatible rights. Keep the third-party notices. The separate game code and binary must stay outside the source tree, build, signing requests and installer.
- Confirm the privacy policy with the service operator. Verify actual recipients, retention, support contact and third-party policies. Test the installer with both choices and both language settings. Confirm that registration, presence, session restoration and diagnostics respect that choice.
- Ask the Foundation to evaluate the external proprietary game, including common ownership, online store and Play behavior. Do not conceal this relationship. Get a written eligibility decision before enabling signing. If rejected, keep signing disabled and discuss alternatives directly with SignPath.

## Repository and release requirements

- Keep launcher development visible in this standalone repository. Enable MFA for all project members. Protect the main branch and release tags. Require independent reviews, prevent self-approval and restrict direct pushes. Document the real people or teams with write, review and signing roles in SIGNING.md and on the official site.
- Establish public reviewable maintenance and a verifiable release history. Publish the exact launcher-only version for review and record the commit, workflow run, installer SHA-256 and public download URL. Do not relabel an older bundled game installer. Confirm that the program version is supported by the signed game manifest.
- Put a section titled **Code signing policy** on the project home page and on the download/release page. Include an accessible link to the policy, team roles, privacy policy and independent game disclosure. Keep the pre-approval wording until actually accepted.
- Complete the [Foundation application](https://signpath.org/apply). Include the public project, license, privacy policy, team, release page and build links. The Foundation can require changes or decline the application. This workflow cannot grant a certificate.

## Trusted build and certificate

Use a GitHub integration for this repository only. Restrict signing to this workflow and protected tags from reviewed commits. Give the submitter permission to submit only. Configure a separate human approver for every request. Require artifact provenance verification. The signer must allow GitHub ZIP artifacts, same-run jobs and a returned ZIP with the same single root filename. Check limits for an installer of about 170 MiB. Agree the exact artifact rules with the Foundation.

| Configuration slug | Expected single ZIP member | ProductName | ProductVersion |
| --- | --- | --- | --- |
| identity | reback-identity.exe | Reback Launcher | 0.3.16 |
| launcher | Reback.exe | Reback Launcher | 0.3.16 |
| setup | Reback-Setup-0.3.16.exe | Reback Launcher | 0.3.16 |

Use package.json version for VERSION in the table. The numeric PE fixed record appends a fourth zero. Require the exact release version and original filename where available. Enforce file attributes in SignPath itself. For a version bump update the installer rule. Verify timestamping and the certificate fingerprint. Never submit unmodified third-party software for signature. The customized Electron host contains upstream code. Obtain explicit review of this target and embedded unsigned third-party DLLs and NSIS uninstaller.

Required GitHub settings:
- REBACK_MS_CLIENT_ID — repository variable, public OAuth application ID
- FOUNDATION_APPROVED — repository variable, leave unset until approved
- SIGNPATH_API_TOKEN — secret, protected signpath environment only
- SIGNPATH_ORGANIZATION_ID — protected signpath environment variable
- SIGNPATH_PROJECT_SLUG — protected signpath environment variable
- SIGNPATH_SIGNING_POLICY_SLUG — protected signpath environment variable
- SIGNPATH_CERT_SHA256 — set at repository level and in the protected signpath environment, using the same value

Never put a private certificate, production manifest signing key, SSH key, refresh token or password in this project. Configure the GitHub environment with required reviewers, prevention of self-review and a tag allowlist. Check that the release commit is reachable from protected main. Do not share production secrets with branch or pull-request builds.

## After approval only

Use the approved attribution in the Code signing policy on the home page and each download or release page:

> Free code signing provided by [SignPath.io](https://signpath.io/), certificate by [SignPath Foundation](https://signpath.org/)

Use the real team names and the published privacy link. After helper signing, repackage with its exact hash. After application signing, embed that signed executable in setup. After installer signing, verify the timestamp, pin and checksum of the final installer. Distribute that file byte for byte. Keep all closed game files on their own release channel. Never claim that a separately retrieved game or a previous setup is signed by the Foundation.


See [artifact rules](ARTIFACTS.md), [release instructions](RELEASE.md) and [the pre-approval website section](DOWNLOAD.html).
