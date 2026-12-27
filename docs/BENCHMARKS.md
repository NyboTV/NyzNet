# NyzNet Verified Benchmarks (`v1.0.0`)

## Test Environment

- **Server:** Linux (`VM 201`, `100.110.92.76:19400`), Rust release build (`opt-level = 3`, `lto = "thin"`, `codegen-units = 1`).
- **Client:** Windows PC (`x86_64`), direct Tailscale WireGuard link (`145.224.75.249:38605`, MTU `1,280 B`, no DERP relay).
- **Measured Line Characteristics:** ~`0.29%` real packet loss and reordering on the unthrottled link (verified via `ss -tinp` on Linux; triggers TCP Cubic `ssthresh=21` collapse to `8.3–14.3 Mbit/s`).
- **Integrity Requirement:** Every single benchmark row listed below passed full end-to-end `SHA-256` verification (`sha256_ok=true`, 0 bit errors).
- **Rate Limiting:** For `10.0 Mbit/s` capped runs (`--max-mbps 10`), the server applies an identical wire-budget limiter counting payload, headers, parity shards, and retransmissions.

---

## 1. Hard `10.0 Mbit/s` Wire Cap (Identical Wire Budget)

### Latest Results (`v1.0.0` / research iteration `v1.7`)

| Dataset | Original Size | TCP Baseline | NyzNet Mode | NyzNet Time | Wire Sent | Effective Rate | Wire Rate | Savings | Speedup vs. TCP |
|---|---:|---:|---|---:|---:|---:|---:|---:|---:|
| `01_uncompressed_text_100m.bin` | `100 MiB` | `~83.91 s` | `nyznet-solid` (`zstd L9`, `64 MiB`) | **`5.43 s`** | `6.62 MB` (`0 retx`) | **`154.56 Mbit/s`** | `9.87 Mbit/s` | **`15.85x`** | **`15.45x`** |
| `04_delta_binary_100m.bin` | `100 MiB` | `~83.91 s` | `nyznet-solid` | **`20.21 s`** | `24.54 MB` (`64 retx`) | **`41.51 Mbit/s`** | — | **`4.27x`** | **`4.15x`** |
| `05_raw_signal_100m.bin` (16-bit) | `100 MiB` | `~83.91 s` | `nyznet` (`MODE_SIGNAL_RESIDUAL_LZ`) | **`27.86 s`** | `33.26 MB` (`sig_lz=1600`) | **`30.11 Mbit/s`** | — | **`3.15x`** | **`3.01x`** |
| `Skylan.zip` (real, 13,814 files) | `247.14 MiB` | `208.81 s` (`9.93 Mbit/s`) | `nyznet-zip` (`preflate-rs` + `zstd L12 / 256 MiB`) | **`157.07 s`** | `180.72 MiB` (`361 retx`) | **`13.20 Mbit/s`** | `9.98 Mbit/s` | **`1.37x` (`-26.9%`)** | **`1.33x` (`-51.74 s`)** |
| `02_compressed_real_100m.zip` *(truncated prefix, no CD)* | `100 MiB` | **`83.91 s`** (`10.00 Mbit/s`) | `nyznet` (auto-bypass) | `86.27 s` | `100 MiB` + UDP (`118 retx`) | `9.72 Mbit/s` | `9.72 Mbit/s` | `1.00x` | `0.97x` (`+2.35 s`) |

### Prediction Progression on `10.0 Mbit/s` Cap (`100 MiB` Suite)

| Milestone | `01_uncompressed_text` | `04_delta_binary` | `05_raw_signal` (16-bit) | `02_compressed_real` (trunc. ZIP) |
|---|---:|---:|---:|---:|
| Prototype `v1` (24B hdr, 1-slot LZ) | `23.13 s` (`3.81x`) | `20.60 s` (`4.26x`) | `88.31 s` (`1.00x`) | `87.44 s` (`292 retx`) |
| `v1.1` (14B hdr, µs pacing) | — | — | — | `86.17 s` (`183 retx`) |
| `v1.2` (`MODE_SIGNAL_PREDICT`, `MODE_LZ_HUFF`) | `16.94 s` (`5.15x`) | `20.50 s` (`4.26x`) | `36.28 s` (`2.39x`) | `85.98 s` (`182 retx`) |
| `v1.3` (4-way lazy LZ, `SIG_ESC_Q=10`) | `16.30 s` (`5.39x`) | `20.29 s` (`4.26x`) | `33.37 s` (`2.58x`) | `86.27 s` (`118 retx`) |
| `v1.5a` (`MODE_LZ_SPLIT_HUFF`) | `10.71 s` (`8.09x`) | `20.28 s` (`4.26x`) | `33.36 s` (`2.58x`) | — |
| **`v1.7` / `1.0.0`** (`nyznet-solid` / `MODE_SIGNAL_RESIDUAL_LZ`) | **`5.43 s` (`15.85x`)** | **`20.21 s` (`4.27x`)** | **`27.86 s` (`3.15x`)** | — |

### Real ZIP Progression (`Skylan.zip`, `247.14 MiB`, `10.0 Mbit/s` Cap)

- **`preflate-rs` Disassembly Analysis:** `11,419 / 11,667` DEFLATE entries (`97.9%`) matched bit-exacly (`663.65 MiB` uncompressed raw payload recovered; total CABAC correction stream only `2.99 MiB` / `1.44%`; `sha256_ok=true`).
- **TCP Baseline:** `208.81 s` (`9.93 Mbit/s`, `247.14 MiB`).
- **NyzNet `v1.6` (`preflate-rs` + `zstd L6 / 128 MiB`):** `167.82 s` (`12.35 Mbit/s` eff, `189.16 MiB`, `1.31x`, `-23.5%`, `55` FEC recovered).
- **NyzNet `v1.7` / `1.0.0` (`preflate-rs` + `zstd L12 / 256 MiB`):** **`157.07 s` (`13.20 Mbit/s` eff, `180.72 MiB` / `-66.42 MiB` / `-26.9%`, `1.37x`, `361` retx, `51.74 s` faster than TCP)**.

---

## 2. Unthrottled Real Line (Direct Tailscale)

### `100 MiB` Suite

| Dataset | Best Measured Time | Effective Rate | Wire Rate / Notes |
|---|---:|---:|---|
| `01_uncompressed_text_100m.bin` | **`1.62 s`** (`v1.3`) | **`516.85 Mbit/s`** | `v1.5a`: `1.80 s` (`466.59 Mbit/s`, `0 retx`, `0 fec`) |
| `04_delta_binary_100m.bin` | **`1.33 s`** (`v1.5a`) | **`631.20 Mbit/s`** | `149.77 Mbit/s` wire, `4 retx` |
| `05_raw_signal_100m.bin` | **`2.26 s`** (`v1.5a`) | **`371.04 Mbit/s`** | `149.90 Mbit/s` wire, `475 retx` |
| `02_compressed_real_100m.zip` | **`6.60 s`** (`v1.3`) | **`127.09 Mbit/s`** | `151.08 Mbit/s` wire |
| `03_encrypted_random_100m.bin` | **`6.85 s`** (`v1`) | **`122.51 Mbit/s`** | Aggressive vs. `v1.2`: `12.95 s` (`64.76 Mbit/s`, `152 retx`) |

### Real Archive, Incompressible Baseline, FEC Recovery & `2 GiB` Stress Tests

| Test | Size | TCP Cubic | NyzNet | Result |
|---|---:|---:|---:|---|
| `Skylan.zip` (real archive) | `247.14 MiB` | `145.43 s` (`14.26 Mbit/s`) | **`16.71 s` (`124.07 Mbit/s`)** | **`8.7x` faster** |
| `encrypted_random` (incompressible) | `128 MiB` | `129.79 s` (`8.27 Mbit/s`) | **`9.60 s` (`111.87 Mbit/s`)** | **`13.5x` faster** |
| `update_delta` + `2.5%` simulated extra loss | `128 MiB` | — | **`2.85 s` (`376.45 Mbit/s`)** | `2.60 s` baseline; **`675` shards recovered via Cauchy RS FEC** |
| `telemetry_structured_2gb.bin` | `2.0 GiB` | — | **`75.18 s` (`228.51 Mbit/s`)** | `3.87x` savings, `sha256_ok=true` |
| `update_delta_2gb.bin` | `2.0 GiB` | — | **`41.40 s` (`414.99 Mbit/s`)** | `4.91x` savings, `sha256_ok=true` |
| `encrypted_random_2gb.bin` | `2.0 GiB` | — | **`161.73 s` (`106.22 Mbit/s`)** | `1.00x` auto-bypass, `sha256_ok=true` |

---

## 3. Lossless Media Verification (`probe-media`)

All files verified bit-for-bit identical after full encode/decode roundtrip (`sha256_ok=true`).

| File | Codec | Original | Re-Predicted | Savings | Ratio | Elapsed |
|---|---|---:|---:|---:|---:|---:|
| `vwakeup.jpg` | `lepton_jpeg 0.5.9` | `3.75 MB` | **`3.14 MB`** | **`-16.29%`** | **`1.195x`** | `0.20 s` |
| `spearfishing6.jpg` | `lepton_jpeg 0.5.9` | `2.36 MB` | **`2.01 MB`** | **`-14.80%`** | **`1.174x`** | `0.10 s` |
| `deck_face.png` | `preflate-rs 0.7` + `zstd L12` | `14.75 MB` | **`13.13 MB`** | **`-10.97%`** | **`1.123x`** | `2.84 s` |

---

## 4. Negative Results & Discarded Experiments

- **Cold-start per-frame `MODE_CONTEXT_MIX` (`v1.4`):** A Witten-Neal-Cleary Order-4-bit binary arithmetic coder initialized fresh per `64 KiB` frame never beat `MODE_LZ_HUFF` (`cm=0`) and added `+5.54 s` CPU overhead on unthrottled `100 MiB` text (`7.16 s` vs `1.62 s`). Speculative invocation was disabled (`#[allow(dead_code)]`); future work requires a persistent cross-frame mixer or entropy coding directly over LZ tokens.
- **Naive `redeflate == orig` ZIP unwrapping (`v1.5a`):** Standard `zlib-rs` matched `7,197 / 11,667` small entries (`61.7%`) but diverged on large Linux-compressed binaries (e.g. `typescript.js` at byte `10,003`), yielding only `1.0%` savings. Replaced with `preflate-rs`, raising coverage to `97.9%` (`11,419 / 11,667`) and live savings to **`26.9%`**.

---

## 5. Reproduction Commands

```sh
# 1. Build and run unit tests
cargo test --release
cargo build --release

# 2. Generate 100 MiB benchmark suite (plus optional real ZIP)
./target/release/nyznet-bench gen-suite --dir /var/tmp/nyznet-suite --size-mb 100 --zip-source /path/to/Skylan.zip

# 3. Start server with 10 Mbit/s wire cap
./target/release/nyznet-bench server --bind 0.0.0.0:19400 --data-dir /var/tmp/nyznet-suite --max-mbps 10

# 4. Run client comparisons
./target/release/nyznet-bench client --server <server-ip>:19400 --file 01_uncompressed_text_100m.bin --mode tcp
./target/release/nyznet-bench client --server <server-ip>:19400 --file 01_uncompressed_text_100m.bin --mode nyznet-solid
./target/release/nyznet-bench client --server <server-ip>:19400 --file 05_raw_signal_100m.bin --mode nyznet
./target/release/nyznet-bench client --server <server-ip>:19400 --file Skylan.zip --mode nyznet-zip
./target/release/nyznet-bench self-bench --size-kb 256
```

---

## 6. Ecosystem Fine-Tuning Benchmarks (`self-bench`, Live CT 107 & 32-Client Stress)

### Built-in `nyznet-bench self-bench --size-kb 256` (`sha256_ok=true` on all rows)

| Class | Original | Wire | Ratio | Codec | Pack | Unpack |
|---|---:|---:|---:|---:|---:|---:|
| `logs_text` | `262,144 B` | `24,880 B` | **`10.54x`** | `1` (`PREDICT`) | `22.2 MB/s` | `104.2 MB/s` |
| `zip_deflated` | `35,386 B` | `25,160 B` | **`1.41x`** | `2` (`ZIP_PREDICT`) | `1.4 MB/s` | `8.6 MB/s` |
| `png_rgb` | `51,138 B` | `49,457 B` | **`1.03x`** | `3` (`PNG_PREDICT`) | `20.4 MB/s` | `36.3 MB/s` |
| `xor_16b_enc` | `262,144 B` | `40,985 B` | **`6.40x`** | `4` (`CRYPTO_BLIND`) | `4.7 MB/s` | `140.6 MB/s` |
| `roll_add_32b` | `262,144 B` | `40,127 B` | **`6.53x`** | `4` (`CRYPTO_BLIND`) | `4.9 MB/s` | `142.4 MB/s` |
| `ecb_16b_enc` | `262,144 B` | `1,191 B` | **`220.10x`** | `1` (`PREDICT`) | `137.6 MB/s` | `322.1 MB/s` |
| `sparse_pak` | `262,144 B` | `197,568 B` | **`1.33x`** | `1` (`PREDICT`) | `4.3 MB/s` | `268.0 MB/s` |
| `csprng_ctrl` | `262,144 B` | `262,192 B` | **`1.00x`** | `0` (`RAW` ctrl) | `12.1 MB/s` | `804.9 MB/s` |
| `nzs1_stream` | `524,288 B` | `67,886 B` | **`7.72x`** | `NZS1` (64 KiB chunks) | — | — |

### Live CT 107 (`100.68.128.114`, DERP `fra`) E2E & Multi-Chunk Comparison
- `/logs.json` (`300,000 B`): **`10,807 B` (`27.76x`)**, `X-NyzNet-Cache: MISS -> HIT`, `170.2 ms`, `sha256_ok=true`
- `/pack.zip` (`21,188 B`): `decoded=nzp1`, `184.3 ms`, `sha256_ok=true`
- `/xor_enc.bin` (`160,000 B`): `decoded=nzp1` (`CODEC_CRYPTO_BLIND`), `226.1 ms`, `sha256_ok=true`
- `/csprng.bin` (`262,144 B`): `raw` passthrough (0 bloat), `363.8 ms`, `sha256_ok=true`
- `/big8m.bin` (`8 MiB`, standard HTTP origin via `nyznet-agent`): `MultiChunk=4x`, `3.847 s` (`17.45 Mbps`), `sha256_ok=true`
- **`nyznet-bench http-pull --compare` (`8 MiB`):** `1x` `5.740 s (11.69 Mbps)` vs. **`4x` keep-alive `4.952 s (13.55 Mbps, 1.16x speedup)`**, `sha256_ok=true`
- **32-Client Concurrent Stress Test (local `nyznet-edge` + `nyznet-agent`):** `32/32` OK in `2.292 s` (`0` errors, `13` cache hits, `8` CryptoBlind packs, zero-413 streaming passthrough on `5 MiB` file > `--max-pack-mb 4`, `1,643,656 B` saved, `sha256_ok=true`).

### Cycles 6–8: Full `Skylan.zip`, Exhaustive FEC Proof, L2-Cache `predictor.rs`, Pure WASM Suite & Parallel `NZS1`
- **Exhaustive Cauchy RS FEC Proof (`fec.rs`):** All **`1,820 / 1,820`** possible 4-shard erasures (`K=16, P=4`) recovered bit-exact in `0.07 s`.
- **Full `Skylan.zip` Read-Only `probe-zip --verify 1` (`247.14 MiB`, `13,814` files):** `11,419 / 11,667` DEFLATE streams unwrapped (`663.65 MiB` raw, `2.99 MiB` / `1.44%` corrections), **`247.14 MiB -> 189.16 MiB` (`1.307x`, `57.98 MiB` saved)**, `rebuilt_len=259,146,557`, **`sha256_ok=true`**, `0` panics.
- **`predictor.rs` L2-Cache & Memory Win (`u16` `split_htab` + lazy `cm_t1/2/4`):** `logs_text` unpack `104.2 -> 145.2 MB/s (+39%)`, `png_rgb` unpack `36.3 -> 64.2 MB/s (+77%)`, `sparse_pak` unpack `268.0 -> 393.9 MB/s (+47%)`, `csprng_ctrl` unpack `804.9 -> 956.4 MB/s (+19%)`, `-512 KiB` RAM per `SyncedPredictor`.
- **Pure WebAssembly Suite (`node sdk/node/bench_wasm.mjs`, `128 KiB`):** `logs_text` `10.45x`, `xor_16b` **`12.03x` (`codec=4`)**, `roll_add_32` **`11.29x` (`codec=4`)**, `feedback_xor` **`7.88x` (`codec=4`)**, `ecb_16b` **`211.75x`**, `sparse_pak` `1.33x`, `fine_rep16` `1.29x`, `csprng_ctrl` `1.00x` (`codec=0`), `nzs1_stream` **`11.06x`**, corrupt guards OK, `sha256_ok=true` on all rows.
- **Parallel Multi-Core `NZS1` (`32.8 MiB` mixed text + XOR):** `1T` pack `158.27 MB/s` -> **`4T` pack `269.15 MB/s`**, `1T` unpack `318.89 MB/s` -> **`4T` unpack `709.48 MB/s` (`2.22x` speedup)**, identical `64,437 B` (`509.54x`), `sha256_ok=true`.
- **Fail-Open Crash Verification (`nyznet-agent`):** Abrupt kill after `--status` and `If-None-Match` (`304 Not Modified`) + `X-NyzNet-Codec=predict` passed with `0` interruption.

### Cycle 10: `lz_compress` `u16` L2-Cache Speedup & Zero-Install Web SDK (`sdk/web/`)
- **Native `self-bench` speedup (`lz_compress` `u16` + `96 B` early exit):** `logs_text` pack `21.6 -> 35.7 MB/s (+65%)`, unpack `145.2 -> 195.8 MB/s`; `ecb_16b_enc` pack `117.7 -> 168.5 MB/s (+43%)`, unpack `275.2 -> 443.2 MB/s (+61%)`; `csprng_ctrl` unpack **`1,494.3 MB/s`**.
- **Pure WASM (`bench_wasm.mjs`):** `sparse_pak` unpack `19.0 -> 79.5 MB/s (4.2x)`, `fine_rep16` unpack `23.2 -> 56.1 MB/s (2.4x)`, `csprng_ctrl` unpack **`269.3 MB/s`**, `sha256_ok=true`.
- **Zero-Install Browser Web SDK (`node sdk/web/test_web_sdk.mjs`):** `logs.json` `761.90x` (`nzp1/predict`), `xor.bin` `20.86x` (`nzp1/cryptoblind`), `stream.nzs1` `21.53x` (`nzs1`), `big4m_range` `multi-channel 4x`, `big4m_noranges` silent `1x` fallback — `sha256_ok=true` on all 5 rows (`WEB_SDK_ALL_OK`).

---

## 7. Track A (Client-Side) vs. Track B (Relay Server) Research (`2026-12-26`)

Full methodology, negative results, and architectural conclusions: [`docs/CLIENT_VS_RELAY_RESEARCH.md`](CLIENT_VS_RELAY_RESEARCH.md).

- **Fair Straggler CDN (`16 MiB` random, 3× `1.25 s` stalls on every mode):** `1x` `4.520 s (29.70 Mbit/s)`, `4x` `2.114 s (63.50 Mbit/s)`, **`track_a_hedged` `0.758 s (176.99 Mbit/s, hedged=3/3, 5.96x vs 1x, 2.79x vs 4x)`**.
- **Origin GZIP Negotiation (`4 MiB` JSON):** `4,194,304 B -> 14,362 B` (**`292.04x`**, `-99.66%`).
- **Live `cdn.kernel.org/linux-6.12.1.tar.gz` (`32 MiB` range, direct):** `1x` `5.161 s (52.01 Mbit/s)`, `4x` `2.769 s (96.94 Mbit/s)`, **`track_a` `2.545 s (105.48 Mbit/s, 2.03x vs 1x, 0 B waste)`**.
- **Live `deb.debian.org/Packages.gz` (`12,084,798 B`):**
  - Direct `1x`: `1.471 s (65.72 Mbit/s)` · Direct `4x`: `0.970 s (99.65 Mbit/s)`.
  - **`NGZ1+zstd L9` transcode:** **`10,673,087 B` (`1.132x`, `-11.7%` tighter than Debian's `gzip -9`, `sha256_ok=true`, cached TTFB `213 ms`)**.
  - **VM 201 Layer-1 UDP Relay (`nyznet-bench pull --mode auto`, `ratio=1.00x`):** **`0.755 s (128.08 Mbit/s eff / 154.93 Mbit/s wire, 4.12x vs relay TCP, 1.95x vs direct 1x, 1.28x vs direct 4x)`**.
- **Live `deb.debian.org/Packages.xz` (`8,790,396 B`, incompressible):** honest `1.000x` raw passthrough (`raw-incompressible`, `sha256_ok=true`).
- **VM 201 Layer-1 UDP + FEC (`16 MiB` random):** `tcp` (`0%` loss) `9.731 s (13.79 Mbit/s)` vs. **`nyznet-raw` (`0%` loss) `0.796 s (168.53 Mbit/s, 12.22x)`** and **`nyznet-raw` (`2.5%` loss, `316` FEC recoveries) `1.004 s (133.74 Mbit/s, 9.70x)`**.
- **`v1.1.0` Cached Layer-1 UDP `nyznet-gzip` + Tuned Track A (`2026-12-27`):**
  - Tuned Track A (`floor=4` for `>= 2 MiB`, `0 B` hedge waste): `Packages.gz` **`1.142 s (84.65 Mbit/s, 3.30x vs 1x, 1.23x vs 4x)`**; `linux-6.12.1.tar.gz` 32 MiB **`2.231 s (120.31 Mbit/s, 7.05x vs 1x, 1.04x vs 4x)`**; `Packages.xz` `1.201 s (58.57 Mbit/s, 1.90x vs 1x)`.
  - VM 201 `nyznet-bench pull` (`Packages.gz`, `12,084,798 B`): cold `auto` -> `nyznet-raw` (`1.151 s`, `133.51 Mbit/s` wire, warms cache in background); warm `auto` -> **`nyznet-gzip` (`10,673,092 B`, `1.13x` / `-11.7%`, `99.30 Mbit/s` wire, `2.126 s` incl. `~1.07 s` client `preflate` rebuild, `sha256_ok=true`)**.
