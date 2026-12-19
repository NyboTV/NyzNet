# Third-Party Notices

NyzNet exclusively uses permissively licensed third-party Rust crates. No copyleft (`GPL`, `LGPL`, `AGPL`) dependencies are linked or bundled.

| Crate | Version | License | Purpose |
|---|---|---|---|
| `socket2` | `0.5` | `MIT OR Apache-2.0` | Cross-platform 4 MiB UDP/TCP socket buffer configuration |
| `preflate-rs` | `0.7` | `Apache-2.0` | Bit-exact DEFLATE stream disassembly and reconstruction for ZIP/PNG |
| `lepton_jpeg` | `0.5` | `Apache-2.0` | Bit-exact lossless JPEG recompression and reconstruction |
| `sha2` | `0.10` | `MIT OR Apache-2.0` | End-to-end SHA-256 integrity verification in `nyznet-bench` |
| `zstd` | `0.13` | `MIT` | Solid sliding-window backend (`nyznet-solid`, `nyznet-zip`, PNG probe) |
| `flate2` *(dev-only)* | `1` (`zlib-rs`) | `MIT OR Apache-2.0` | Synthetic DEFLATE test fixture generation for unit tests |

> **Note:** Complete upstream license texts are distributed with each crate via crates.io / Cargo cache and can be inspected using `cargo metadata` or `cargo license`.
