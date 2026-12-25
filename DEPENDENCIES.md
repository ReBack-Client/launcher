# Third-party dependency inventory

Locked npm packages. Release artifacts include the Electron runtime and the ZIP reader. The build toolchain stays on the runner.

| Package | Version | Declared license | Use |
|---|---|---|---|
| @electron-internal/extract-zip | 1.0.11 | MIT | Build |
| @electron/asar | 4.3.4 | MIT | Build |
| @electron/fuses | 2.1.3 | MIT | Build |
| @electron/get | 5.1.1 | MIT | Build |
| @electron/notarize | 3.1.2 | MIT | Build |
| @electron/osx-sign | 2.7.2 | BSD-2-Clause | Build |
| @electron/packager | 20.3.1 | BSD-2-Clause | Build |
| @electron/universal | 3.0.6 | MIT | Build |
| @electron/windows-sign | 2.1.0 | BSD-2-Clause | Build |
| @isaacs/nonrecursive-glob-match | 1.1.9 | BlueOak-1.0.0 | Build |
| @malept/cross-spawn-promise | 2.0.0 | Apache-2.0 | Build |
| @types/node | 24.19.5 | MIT | Build |
| @xmldom/xmldom | 0.9.12 | MIT | Build |
| adm-zip | 0.6.1 | MIT | Runtime |
| balanced-match | 4.0.4 | MIT | Build |
| brace-expansion | 5.1.6 | MIT | Build |
| commander | 9.5.0 | MIT | Build |
| cross-spawn | 7.1.2 | MIT | Build |
| debug | 4.4.3 | MIT | Build |
| electron | 45.8.2 | MIT | Build |
| env-paths | 3.0.0 | MIT | Build |
| err-code | 2.0.3 | MIT | Build |
| filename-reserved-regex | 3.0.0 | MIT | Build |
| filenamify | 6.0.0 | MIT | Build |
| flora-colossus | 3.0.2 | MIT | Build |
| galactus | 2.0.2 | MIT | Build |
| glob | 14.0.9 | BlueOak-1.0.0 | Build |
| graceful-fs | 4.2.12 | BlueOak-1.0.0 | Build |
| isbinaryfile | 4.0.10 | MIT | Build |
| isexe | 2.0.0 | ISC | Build |
| junk | 4.0.1 | MIT | Build |
| lru-cache | 11.6.6 | BlueOak-1.0.0 | Build |
| minimatch | 11.0.21 | BlueOak-1.0.0 | Build |
| minipass | 7.1.3 | BlueOak-1.0.0 | Build |
| ms | 2.1.3 | MIT | Build |
| path-key | 3.1.1 | MIT | Build |
| path-scurry | 3.0.3 | BlueOak-1.0.0 | Build |
| pe-library | 1.0.1 | MIT | Build |
| plist | 5.0.1 | MIT | Build |
| postject | 1.0.0-alpha.6 | MIT | Build |
| progress | 2.0.3 | MIT | Build |
| promise-retry | 2.0.1 | MIT | Build |
| resedit | 2.0.3 | MIT | Build |
| retry | 0.12.0 | MIT | Build |
| semver | 7.8.6 | ISC | Build |
| shebang-command | 2.0.0 | MIT | Build |
| shebang-regex | 3.0.0 | MIT | Build |
| sumchecker | 3.0.1 | Apache-2.0 | Build |
| undici | 7.30.5 | MIT | Build |
| undici-types | 7.24.6 | MIT | Build |
| which | 2.0.2 | ISC | Build |
| xmlbuilder | 15.1.1 | MIT | Build |
| yargs-parser | 22.0.1 | ISC | Build |

## Microsoft sign-in helper

Cargo.lock includes platform-specific packages. The helper is compiled for x86_64-pc-windows-msvc. See the upstream notices in the installer.

- [adler2 2.0.1](https://crates.io/crates/adler2/2.0.1)
- [base64 0.22.1](https://crates.io/crates/base64/0.22.1)
- [cc 1.15.0](https://crates.io/crates/cc/1.15.0)
- [cfg-if 1.0.5](https://crates.io/crates/cfg-if/1.0.5)
- [crc32fast 1.5.6](https://crates.io/crates/crc32fast/1.5.6)
- [displaydoc 0.2.7](https://crates.io/crates/displaydoc/0.2.7)
- [find-msvc-tools 0.1.18](https://crates.io/crates/find-msvc-tools/0.1.18)
- [flate2 1.1.11](https://crates.io/crates/flate2/1.1.11)
- [form_urlencoded 1.2.3](https://crates.io/crates/form_urlencoded/1.2.3)
- [getrandom 0.2.17](https://crates.io/crates/getrandom/0.2.17)
- [icu_collections 2.4.0](https://crates.io/crates/icu_collections/2.4.0)
- [icu_locale_core 2.4.0](https://crates.io/crates/icu_locale_core/2.4.0)
- [icu_normalizer 2.4.0](https://crates.io/crates/icu_normalizer/2.4.0)
- [icu_normalizer_data 2.4.0](https://crates.io/crates/icu_normalizer_data/2.4.0)
- [icu_properties 2.4.0](https://crates.io/crates/icu_properties/2.4.0)
- [icu_properties_data 2.4.0](https://crates.io/crates/icu_properties_data/2.4.0)
- [icu_provider 2.4.0](https://crates.io/crates/icu_provider/2.4.0)
- [idna 1.1.0](https://crates.io/crates/idna/1.1.0)
- [idna_adapter 1.2.2](https://crates.io/crates/idna_adapter/1.2.2)
- [itoa 1.0.19](https://crates.io/crates/itoa/1.0.19)
- [libc 0.2.191](https://crates.io/crates/libc/0.2.191)
- [litemap 0.8.3](https://crates.io/crates/litemap/0.8.3)
- [log 0.4.35](https://crates.io/crates/log/0.4.35)
- [memchr 2.8.4](https://crates.io/crates/memchr/2.8.4)
- [miniz_oxide 0.9.1](https://crates.io/crates/miniz_oxide/0.9.1)
- [once_cell 1.21.4](https://crates.io/crates/once_cell/1.21.4)
- [percent-encoding 2.3.2](https://crates.io/crates/percent-encoding/2.3.2)
- [potential_utf 0.1.6](https://crates.io/crates/potential_utf/0.1.6)
- [proc-macro2 1.0.107](https://crates.io/crates/proc-macro2/1.0.107)
- [quote 1.0.47](https://crates.io/crates/quote/1.0.47)
- [ring 0.17.14](https://crates.io/crates/ring/0.17.14)
- [rustls 0.23.49](https://crates.io/crates/rustls/0.23.49)
- [rustls-pki-types 1.16.0](https://crates.io/crates/rustls-pki-types/1.16.0)
- [rustls-webpki 0.103.17](https://crates.io/crates/rustls-webpki/0.103.17)
- [serde 1.0.230](https://crates.io/crates/serde/1.0.230)
- [serde_core 1.0.230](https://crates.io/crates/serde_core/1.0.230)
- [serde_derive 1.0.230](https://crates.io/crates/serde_derive/1.0.230)
- [serde_json 1.0.157](https://crates.io/crates/serde_json/1.0.157)
- [shlex 2.0.1](https://crates.io/crates/shlex/2.0.1)
- [simd-adler32 0.3.10](https://crates.io/crates/simd-adler32/0.3.10)
- [smallvec 1.16.7](https://crates.io/crates/smallvec/1.16.7)
- [stable_deref_trait 1.2.1](https://crates.io/crates/stable_deref_trait/1.2.1)
- [subtle 2.6.1](https://crates.io/crates/subtle/2.6.1)
- [syn 3.0.10](https://crates.io/crates/syn/3.0.10)
- [synstructure 0.14.0](https://crates.io/crates/synstructure/0.14.0)
- [tinystr 0.8.5](https://crates.io/crates/tinystr/0.8.5)
- [unicode-ident 1.0.27](https://crates.io/crates/unicode-ident/1.0.27)
- [untrusted 0.9.0](https://crates.io/crates/untrusted/0.9.0)
- [ureq 2.12.1](https://crates.io/crates/ureq/2.12.1)
- [url 2.5.9](https://crates.io/crates/url/2.5.9)
- [utf8_iter 1.1.0](https://crates.io/crates/utf8_iter/1.1.0)
- [utf_types 1.0.0](https://crates.io/crates/utf_types/1.0.0)
- [wasi 0.11.1+wasi-snapshot-preview1](https://crates.io/crates/wasi/0.11.1+wasi-snapshot-preview1)
- [webpki-roots 0.26.11](https://crates.io/crates/webpki-roots/0.26.11)
- [webpki-roots 1.0.12](https://crates.io/crates/webpki-roots/1.0.12)
- [windows-sys 0.52.0](https://crates.io/crates/windows-sys/0.52.0)
- [windows-targets 0.52.6](https://crates.io/crates/windows-targets/0.52.6)
- [windows_aarch64_gnullvm 0.52.6](https://crates.io/crates/windows_aarch64_gnullvm/0.52.6)
- [windows_aarch64_msvc 0.52.6](https://crates.io/crates/windows_aarch64_msvc/0.52.6)
- [windows_i686_gnu 0.52.6](https://crates.io/crates/windows_i686_gnu/0.52.6)
- [windows_i686_gnullvm 0.52.6](https://crates.io/crates/windows_i686_gnullvm/0.52.6)
- [windows_i686_msvc 0.52.6](https://crates.io/crates/windows_i686_msvc/0.52.6)
- [windows_x86_64_gnu 0.52.6](https://crates.io/crates/windows_x86_64_gnu/0.52.6)
- [windows_x86_64_gnullvm 0.52.6](https://crates.io/crates/windows_x86_64_gnullvm/0.52.6)
- [windows_x86_64_msvc 0.52.6](https://crates.io/crates/windows_x86_64_msvc/0.52.6)
- [writeable 0.6.4](https://crates.io/crates/writeable/0.6.4)
- [yoke 0.8.4](https://crates.io/crates/yoke/0.8.4)
- [yoke-derive 0.8.4](https://crates.io/crates/yoke-derive/0.8.4)
- [zerofrom 0.1.8](https://crates.io/crates/zerofrom/0.1.8)
- [zerofrom-derive 0.1.8](https://crates.io/crates/zerofrom-derive/0.1.8)
- [zeroize 1.9.2](https://crates.io/crates/zeroize/1.9.2)
- [zerotrie 0.2.5](https://crates.io/crates/zerotrie/0.2.5)
- [zerovec 0.11.9](https://crates.io/crates/zerovec/0.11.9)
- [zerovec-derive 0.11.7](https://crates.io/crates/zerovec-derive/0.11.7)
- [zlib-rs 0.6.10](https://crates.io/crates/zlib-rs/0.6.10)
- [zmij 1.0.23](https://crates.io/crates/zmij/1.0.23)
