# Third-Party Notices

NyzNet exclusively uses permissively licensed third-party Rust crates. No copyleft (`GPL`, `LGPL`, `AGPL`) dependencies are linked or bundled.

| Crate | Version | License | Purpose |
|---|---|---|---|
| `preflate-rs` | `0.7` | `Apache-2.0` | Bit-exact DEFLATE stream disassembly and reconstruction for ZIP/PNG (Native & WASM) |
| `sha2` | `0.10` | `MIT OR Apache-2.0` | End-to-end SHA-256 integrity verification (`NZP1` envelope, CLI, HTTP pull) |
| `hmac` | `0.12` | `MIT OR Apache-2.0` | Optional HMAC-SHA256 client authentication for `receiver_policy` |
| `ed25519-dalek` | `2` | `BSD-3-Clause` | Offline Ed25519 `NYZLIC-1` license signature verification (incl. `monetized_resale`) |
| `base64` | `0.22` | `MIT OR Apache-2.0` | URL-safe base64 decoding for `NYZLIC-1` license tokens |
| `serde` | `1` | `MIT OR Apache-2.0` | Serialization for license, policy, and status structures |
| `serde_json` | `1` | `MIT OR Apache-2.0` | JSON APIs across `nyznet-ffi`, `nyznet-wasm`, `nyznet-edge`, `nyznet-agent`, and CLI |
| `socket2` *(native-only)* | `0.5` | `MIT OR Apache-2.0` | Cross-platform 4 MiB UDP/TCP socket buffer configuration |
| `lepton_jpeg` *(native-only)* | `0.5` | `Apache-2.0` | Bit-exact lossless JPEG recompression and reconstruction |
| `libloading` *(native-only)* | `0.8` | `ISC` | Optional dynamic runtime loading of `nyzro_sdk.dll` / `libnyzro_sdk.so` |
| `zstd` *(bench-only)* | `0.13` | `MIT` | Solid sliding-window backend (`nyznet-solid`, `nyznet-zip`, PNG probe) |
| `ureq` *(edge/agent/bench)* | `2` | `MIT OR Apache-2.0` | Pure-Rust HTTP/HTTPS client (`rustls`) for `nyznet-edge`, `nyznet-agent`, and relay |
| `flate2` *(dev-only)* | `1` (`zlib-rs`) | `MIT OR Apache-2.0` | Synthetic DEFLATE/PNG test fixture generation for unit tests |

> **Note:** Complete upstream license texts are distributed with each crate via crates.io / Cargo cache and can be inspected using `cargo metadata`.
