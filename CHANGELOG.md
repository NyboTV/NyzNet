# Changelog

All notable changes to **NyzNet** are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.2.0] - 2026-12-30

### Added
- **Encrypted Layer-1 UDP (`nyznet-core/src/udp_crypto.rs`):** Stateless HMAC-SHA256 anti-amplification cookies, ephemeral X25519 key exchange, ChaCha20-Poly1305 AEAD, and 64-packet sliding anti-replay window (`--require-encrypt` default-on server enforcement, `--no-encrypt` opt-out for lab tests).
- **Async `tokio` Edge & 64-Session UDP Demux:** Upgraded `nyznet-edge` to `tokio` async with `--max-conns`, `--max-pack-jobs`, `--rate-limit-rps` (`429`/`503` + clean FIN drain), and 5s Slowloris timeout; concurrent multi-session UDP demultiplexer sharing a single port.
- **BBR-Style Windowed UDP Pacing (`nyznet-core/src/scheduler.rs`):** Replaced runaway `1.25×` compounding with an 8-window rolling max bandwidth estimator and drain/cruise/probe gain (`-99.99%` WAN retransmits in VM 201 A/B checks, up to `198 Mbit/s` eff. / `179 Mbit/s` encrypted).
- **Automatic HTTP → Encrypted UDP+FEC Upgrade (`nyznet-agent` + `browser-extension`):** Recognizes `X-NyzNet-UDP`, exposes a local `POST /udp-fetch` bridge for browser downloads, and fails open silently to HTTP/HTTPS when UDP is blocked.
- **Multi-GB Low-RAM `NZS1` Streaming (`nyznet-edge`):** Responses larger than `max_pack_bytes` stream cut-through as `NZS1` (`~4 MiB` constant RAM) for authorized NyzNet clients while normal browsers receive raw passthrough.
- **Smart Auto-Bypass & Fast-Skip:** 14 default bypass domains (Steam, Epic, Battle.net, Xbox, Netflix, YouTube, Twitch) routed `DIRECT` with `0 ms` overhead; `< 1 ms` header Fast-Skip for `.xz`, `.7z`, `.zst`, `.mp4`, `.mkv`, `.ogg`, `.flac`, `.mp3`, `.webp`.
- **Opt-In Browser Auto-Accelerate Toggle:** Optional `downloads.onCreated` helper for public links (off by default; skips cookies/bypassed CDNs).
- **Protocol Spec, Dual License Profile & Fuzzing:** Frozen `docs/PROTOCOL_SPEC.md`, `X-NyzNet-Caps: v=1;f=0x3f`, `--no-default-features` zero-LGPL build profile, anti-bomb limits across all decoders, `fuzz/` targets, and `nyznet-bench fuzz-check` (`200,000` iters, `0` panics).

### Changed
- Transparently documented client-only vs. server+client capabilities and Smart Auto-Bypass limits in `README.md`.

## [1.1.0] - 2026-12-27

### Added
- **Cached Layer-1 UDP GZIP Relay (`MODE_NYZNET_GZIP_SOLID = 9` / `nyznet-gzip`):**
  - Added bounded in-memory transcoded cache (`transcode_cache`, max 4 entries / 64 MiB) + deduplicated background pre-warm worker in `nyznet-bench server` (`--allow-relay`).
  - Cold unthrottled `.gz` requests under `--mode auto` ship immediately as `nyznet-raw` over Layer-1 UDP while pre-warming `NGZ1+zstd L9` in the background; subsequent downloads and bandwidth-capped links automatically serve the cached bit-exact `NGZ1+zstd L9` payload (`12,084,798 B -> 10,673,092 B`, `1.13x` / `-11.7%`, `sha256_ok=true`, self-delimiting `[flag][mz_len][rz_len][mz][rz]` framing).
- **Bit-Exact RFC 1952 GZIP Unwrapper (`nyznet-core/src/gzip_unwrap.rs`, `NGZ1`, `CODEC_GZIP_PREDICT = 5`):**
  - Single- and multi-member `.gz` / `.tar.gz` unwrapper preserving `FEXTRA`, `FNAME`, `FCOMMENT`, `FHCRC`, CRC32/ISIZE trailers, and trailing bytes (`catch_unwind`-guarded). Exported across C-FFI, WASM, Node, Python, Go, and C#.
- **Pure Client-Side Acceleration Engine (`nyznet-core/src/client_accel.rs`, `nyznet-bench client-accel`):**
  - Adaptive AIMD concurrency (floor `4` for files `>= 2 MiB` to avoid warmup lag on healthy small CDNs, scaling up to `12` and backing off on `429`/`503`), straggler-only speculative tail-chunk hedging (`>= 3` samples, `age >= max(250 ms, 2.5x median)`, max 1 hedge, detaching winning completion from losing sockets), transparent `Accept-Encoding: gzip` negotiation, multi-IP DNS telemetry, and `.nyzpart.json` resume sidecars.
- **Zero-Disk Cut-Through Relay Endpoints (`nyznet-edge` & `nyznet-bench relay-bench`):**
  - Token-gated (`X-NyzNet-Relay-Token`, constant-time), SSRF-guarded (`--allow-private-relay` default `false` with full DNS + IPv4/IPv6/mapped-IP + redirect validation) endpoints: `/_nyznet/relay-stream`, `/_nyznet/relay-meta`, `/_nyznet/relay-chunk`, and `/_nyznet/relay-transcode` (`ngz1-zstd`, `zip-zstd`, `zstd`, `nzp1`, `raw`).
- **Client-Side vs. 10-Gbit/s Relay Research Report:** [`docs/CLIENT_VS_RELAY_RESEARCH.md`](docs/CLIENT_VS_RELAY_RESEARCH.md).

## [1.0.0] - 2026-12-19

### Added
- **Layer 1 — Transport Engine (`nyznet-core`)**:
  - Compact 14-byte `ShardHeader` (`SHARD_PAYLOAD = 1184 B`, MTU-safe inside Tailscale/WireGuard 1,280 B MTU) and 24-byte control `Header`.
  - Pure-Rust systematic `GF(2^8)` Cauchy Reed-Solomon FEC (`K <= 16`, `P <= 4`) with Gauss-Jordan matrix inversion.
  - `MicroScheduler` with microsecond RTT gradient tracking, rolling delivery-rate estimation, per-shard microsecond pacing, periodic disturbance detection, adaptive parity (`0..=4`), and congestion window scaling (`16..=320` generations).
  - Selective Acknowledgment (`PKT_SACK`) recovery loop and 4 MiB socket buffers via `socket2`.
- **Layer 2 — Synchronized Prediction & Format-Aware Streams**:
  - Deterministic pure-integer `SyncedPredictor` (`FRAME_SIZE = 65,536 B`, `RING_SLOTS = 256` = 16 MiB rolling context) ensuring cross-platform Windows/Linux bit-exact sync.
  - Fast 2 KiB entropy auto-bypass (`MODE_RAW = 0`), exact repeat references (`MODE_EXACT_REF = 1`), 8-anchor XOR delta + LZ77 (`MODE_DELTA_RESIDUAL = 2`), 4-way lazy LZ77 (`MODE_SELF_LZ = 3`), Order-1/2 linear signal predictor with optimal Rice coding (`MODE_SIGNAL_PREDICT = 4`), length-limited Canonical Huffman (`MODE_LZ_HUFF = 5`), adaptive lag signal mode (`MODE_SIGNAL_LAG = 7`), 16-way lazy LZ with 8-slot repeat-offset cache and 4 independent Canonical Huffman streams (`MODE_LZ_SPLIT_HUFF = 8`), and Order-2 ZigZag byte-plane residual LZ (`MODE_SIGNAL_RESIDUAL_LZ = 9`).
  - Streaming bit-exact ZIP/DEFLATE unwrapper (`zip_unwrap.rs`) powered by `preflate-rs 0.7` and a Central Directory parser (supporting Data Descriptors `gp_flag & 0x0008`).
  - Live bit-exact JPEG (`nyznet-jpeg`, `lepton_jpeg 0.5`) and PNG (`nyznet-png`, `NPNG` wire + `preflate-rs 0.7` + `zstd`) streaming transports plus `probe-media`.
  - Unified `--mode auto` format router with **Hybrid 1:1 TCP Passthrough Bypass** (`MODE_NYZNET_TCP_BYPASS`) on clean rate-capped links with incompressible data, plus automatic TCP fallback on UDP handshake timeout.
  - Dynamic runtime **Nyzro SDK FFI bridge** (`nyzro_bridge.rs`, `nyznet-nyzro`) streaming `4 MiB` chunks directly without intermediate unpacking.
  - Client-side **multi-connection HTTP/1.1 Range downloader** (`http_pull.rs`, `nyznet-bench http-pull`) with work-stealing chunk queue, single-connection fallback, and full `SHA-256` verification.
- **Commercial Licensing & Privacy (Matching Nyzro)**:
  - Offline Ed25519 `NYZLIC-1` license verifier (`nyznet-core/src/license.rs`) sharing NYEO's offline release key vault, with compile-time `NYZNET_BUILD_DATE` (`build.rs`) and `nyznet-bench license [--key ...]`.
  - Complete legal pack: `LICENSE.md`, `LICENSE_SDK_COMMERCIAL.md` (free personal, `< €50k` LTM Community, 30-day eval, Indie/Small Studio/Studio/Publisher/Enterprise tiers, Rent-to-Own, Fair Breakout-Hit protection), `PRIVACY.md` (EN + DE), and `THIRD_PARTY_NOTICES.md`.
- **Website, Platform & Browser Ecosystem**:
  - Canonical pure-Rust `NZP1` wire envelope (`nyznet-core/src/envelope.rs`, 48 B header + `SHA-256`) identical across Native and WebAssembly.
  - Configurable `receiver_policy` (`extension | custom_client | both`, `allowed_app_ids`, optional HMAC-SHA256 auth, and `require_monetized_license`) in `nyznet-core/src/policy.rs`.
  - Two-tier offline Ed25519 licensing (`monetized_resale: bool`, `max_servers`) distinguishing **Base Integration** vs. **Monetized / Resale** (*"Pay for faster downloads"*).
  - `nyznet-ffi` C-ABI SDK (`nyznet_sdk.dll` / `libnyznet_sdk.so` + `include/nyznet_sdk.h`), `nyznet-wasm` (`611 KB` zero-dependency WebAssembly module), `sdk/node/` (ESM + Express middleware), and `sdk/python/` (zero-dep `ctypes` + FastAPI example).
  - `nyznet-edge` reverse-proxy sidecar for filehosters (GoFile/PixelDrain) with `/_nyznet/status` metrics and guaranteed standard HTTP fallback.
  - `nyznet-agent` invisible zero-GUI Fail-Open background service serving `proxy.pac` (`PROXY 127.0.0.1:19402; DIRECT`) with Windows `--install-pac`/`--uninstall-pac`.
  - Multi-Browser WebExtension MV3 (`browser-extension/` for Chrome, Edge, Brave, and Firefox) bundling `nyznet-wasm` with hybrid upgrade to `nyznet-agent`, Offscreen Blob large-file downloads, optional non-forced Multi-Channel download toggle, dynamic `declarativeNetRequest` origin rules, and live savings popup with Reset Stats.
- **Fine-Tuning & Hardening (Key-Blind CryptoBlind, Multi-Chunk, Streaming `NZS1`, Cache & Resilience)**:
  - **Key-Blind `CryptoBlind` (`nyznet-core/src/crypto_blind.rs`, `NCB1` Modes `1..=7`, `CODEC_CRYPTO_BLIND = 4`):** Pure Safe Rust (identical on Native & WASM) covering periodic XOR/Sub, intra-file keystream reuse (fundamental smallest period), ECB block-aligned MTF dict, CBC/feedback XOR double-diff, sparse high-entropy page split (`512B`/`256B`), and Mode 7 `ZeroAndRepeat16Strip`. Entropy-gated (`>= 5.5 bit/byte`) auto-selection + middle-slice two-family pre-scorer (`2.5×` faster packing). True CSPRNG cleanly falls back to `CODEC_RAW`.
  - **Streaming Chunked `NZS1` (`pack_stream` / `unpack_stream`):** Constant-RAM multi-GB framing across `nyznet-core`, `nyznet-ffi` (`nyznet_pack_file` / `nyznet_unpack_file`), `nyznet-wasm` (`packStream` / `unpackStream`), `nyznet-agent`, Python, Go (`sdk/go/nyznet.go`), and C# (`sdk/csharp/NyzNetSdk.cs`).
  - **Optional Non-Forced Multi-Chunk HTTP Range (`http_pull.rs`):** Per-worker HTTP/1.1 Keep-Alive connection reuse, `http_pull_bytes`, and strict silent fallback to single-stream GET on missing `Accept-Ranges` or non-`206` responses. Live CT 107 `--compare` measured `1.16x` speedup (`11.69 -> 13.55 Mbps`).
  - **`nyznet-edge` Production Hardening:** Shared `ureq::Agent` keep-alive pool, bounded ETag/SHA-256 LRU packed cache (`--cache-mb 64`, `X-NyzNet-Cache: HIT|MISS`), full `HEAD` + `Range`/`206` forwarding, zero-`413` streaming passthrough for payloads `> max_pack_bytes`, `--cors-origin`, `--min-pack-bytes`, and `packaging/nyznet-edge.service`.
  - **`nyznet-agent` Enhancements:** Optional non-forced Multi-Chunk acceleration (`--multi-chunk`, `--chunk-conns`), live `POST /config`, `NZS1` decoding, `--bypass-hosts` PAC exclusions, `--self-test`, `udp_upgrade_hints_seen`, and Windows user-level install/uninstall PowerShell scripts.
  - **Jitter-Aware `MicroScheduler`:** RFC-6298-style `rttvar_us` variance tracking widens backoff slack on high-jitter DERP/NAT links.
  - **Upstream Panic Guard & Adversarial Tests:** Wrapped all 4 `preflate-rs 0.7.6` call sites (`media_probe.rs`, `zip_unwrap.rs`) with `std::panic::catch_unwind` after `self-bench` caught an upstream `tree_predictor.rs:169` panic; added adversarial corrupt-input tests (`28/28` `nyznet-core` tests passing).
  - **CLI & Packaging:** Added `nyznet-bench self-bench`, `http-pull --compare`, parallel multi-core `nyznet-bench pack` / `unpack` (`pack_stream_parallel`), `nyznet-agent --status`, `nyznet-edge` `If-None-Match` (`304 Not Modified`) + `X-NyzNet-Codec`, `sdk/node/bench_wasm.mjs`, `scripts/build_dist_bundle.py`, and updated `scripts/sync_repos.py`.
  - **Performance & Proofs:** Halved `lz_split_huff_encode` and `lz_compress` (`<= 64 KiB`) hash tables (`u32 -> u16`, L2-cache friendly) and lazy-allocated `cm_t1/2/4` (`-512 KiB` RAM per `SyncedPredictor`, up to `+77%` faster unpack). Added exhaustive `C(16, 4) = 1,820` four-erasure Cauchy RS FEC proof (`fec.rs`) and malformed ZIP fuzz test (`zip_unwrap.rs`).
  - **Zero-Install Web SDK & Cross-Platform Services:** Added `sdk/web/` (`nyznet-web.js`, `.d.ts`, `demo.html`, `test_web_sdk.mjs`) for extension-less browser downloads across all platforms (incl. iOS/Android), plus Linux user unit (`packaging/nyznet-agent.service`) and macOS LaunchAgent (`packaging/eu.nyeo.nyznet-agent.plist`).
- **CLI & Release Distribution (`nyznet-bench`)**:
  - Subcommands: `gen-files`, `gen-suite`, `probe-zip`, `probe-media`, `server`, `client`, `pull`, `local-bridge`, `http-pull`, `client-accel`, `relay-bench`, `self-bench`, `pack`, `unpack`, `license`.
  - Flags: `--version` / `-V` / `version`, `--help` / `-h` / `help`.
  - Windows x64 release archive (`NyzNet-v1.0.0-windows-x64.zip`) and `SHA256SUMS.txt`.
  - Dual-repository publishing and GitHub Release automation (`scripts/sync_repos.py`).
