# NyzNet

**Embeddable predictive transport & acceleration ecosystem for websites, filehosters, launchers, browsers, and end-users — in pure Rust + WebAssembly.**

> **Version:** `1.1.0` · **License:** Proprietary EULA ([`LICENSE.md`](LICENSE.md)) + Two-Tier Commercial License ([`LICENSE_SDK_COMMERCIAL.md`](LICENSE_SDK_COMMERCIAL.md)) · **Copyright (c) 2026 NYEO Digital**

NyzNet lets platforms like **GoFile, PixelDrain, mod portals, and game launchers** cut egress bandwidth and accelerate downloads **100% bit-exact (`SHA-256` verified)** — while giving end-users **zero-GUI, automatic, crash-safe** acceleration via either a **Multi-Browser Extension (`nyznet-wasm`)** or an **invisible Fail-Open Background Agent (`nyznet-agent`)**.

---

## Ecosystem Components

| Component | Target / Format | Purpose |
|---|---|---|
| **`nyznet-core`** | Pure Rust (Native + WASM) | `NZP1` + streaming `NZS1` envelopes, `SyncedPredictor` (16 MiB ring), key-blind `CryptoBlind` (`NCB1` Modes `1..=7`), `preflate-rs` ZIP/PNG unwrapper (`catch_unwind`-hardened), Layer 1 UDP + `GF(2^8)` Cauchy RS FEC + jitter-aware `MicroScheduler`, keep-alive `http_pull`, `policy.rs`, offline `NYZLIC-1` licensing |
| **`nyznet-ffi`** | `nyznet_sdk.dll` / `.so` / `.dylib` + `nyznet_sdk.h` | C-ABI SDK (buffer & streaming `nyznet_pack_file`/`nyznet_unpack_file`) for **browser engines**, custom hoster clients, C/C++, Go (`sdk/go/`), C# (`sdk/csharp/`), and Python (`sdk/python/`) |
| **`nyznet-wasm`** | `nyznet_wasm.wasm` + ESM JS | Zero-dependency WebAssembly Layer-2 codec (`NZP1`, `NZS1` streaming, `CryptoBlind`) & policy module for Chrome, Edge, Brave, Firefox, and Node.js |
| **`sdk/node/`** | Node.js ESM + TypeScript `.d.ts` | Drop-in website wrapper + Express middleware (`nyzNetMiddleware`) |
| **`sdk/web/`** | Zero-install Browser Web SDK | Drop-in `createNyzNetWeb()` for **100% of browsers** (Chrome, Edge, Safari, Firefox, iOS, Android) with **zero extension and zero agent** — supports `NZP1`, `NZS1`, `CryptoBlind`, and optional multi-channel Range |
| **`sdk/python/`** | Zero-dep `ctypes` wrapper | Drop-in Python wrapper + FastAPI middleware example (`python sdk/python/nyznet_sdk.py --self-test`) |
| **`sdk/go/` & `sdk/csharp/`** | `cgo` & P/Invoke wrappers | Drop-in Go and .NET/C# bindings matching `nyznet_sdk.h` |
| **`nyznet-edge`** | Reverse-proxy sidecar binary | Drop-in sidecar in front of Nginx/S3/object storage with shared keep-alive pool, bounded ETag/LRU cache (`--cache-mb`), full `Range`/`206` support, zero-413 streaming passthrough, `--cors-origin`, `--min-pack-bytes`, `receiver_policy`, HMAC auth, `monetized_resale` gating, and `/_nyznet/status` metrics |
| **`nyznet-agent`** | Invisible Fail-Open background service | Zero-GUI user-space agent serving `proxy.pac` (`PROXY 127.0.0.1:19402; DIRECT`, `--bypass-hosts`), optional non-forced Multi-Chunk HTTP Range accelerator (`--multi-chunk`), `NZP1` + `NZS1` decoding, live `POST /config`, `--self-test`, and `--install-pac`/`--uninstall-pac` |
| **`browser-extension/`** | WebExtensions MV3 (Chrome/Edge/Brave/Firefox) | Bundles `nyznet-wasm`, Offscreen Blob large-file downloads, optional non-forced Multi-Channel toggle, dynamic `declarativeNetRequest` header rules for known NyzNet origins, auto-upgrade to `nyznet-agent`, live savings popup + Reset Stats |
| **`nyznet-bench`** | Standalone CLI & benchmark harness | Layer 1+2 transport benchmarks, `self-bench`, `http-pull --compare`, media probes, `pull`, `local-bridge`, and offline license check |

---

## Verified Live Results (`sha256_ok=true`)

### Ecosystem End-to-End (Local + Live CT 107 `100.68.128.114`)
- **Python C-FFI (`nyznet_sdk.dll`):** `79,500 B -> 184 B` (`432.07x`), XOR-16B `CryptoBlind` `5.82x`, `policy_allow=allow`, `policy_block=fallback_standard`.
- **Node.js / Browser WebAssembly (`nyznet_wasm.wasm`):** identical `79,500 B -> 184 B` (`432.07x`), XOR-16B `5.82x`, `NZS1` streaming `9.81x`.
- **Live CT 107 `nyznet-edge` + Windows `nyznet-agent` (`sha256_ok=true`):**
  - `/logs.json` (`300,000 B`): **`10,807 B` (`27.76x`)**, LRU cache `MISS -> HIT`, `170.2 ms`
  - `/pack.zip` (`21,188 B`): `decoded=nzp1`, `184.3 ms`
  - `/xor_enc.bin` (`160,000 B`): `decoded=nzp1` (`CODEC_CRYPTO_BLIND`), `226.1 ms`
  - `/csprng.bin` (`262,144 B`): `raw` passthrough (0 overhead), `363.8 ms`
  - `/big8m.bin` (`8 MiB`, standard non-NyzNet HTTP origin): `MultiChunk=4x` (`17.45 Mbps` via agent), **`http-pull --compare`:** `1x` `5.740 s (11.69 Mbps)` vs. **`4x` keep-alive `4.952 s (13.55 Mbps, 1.16x speedup)`**
- **32-Client Concurrent Stress Test:** `32/32` OK in `2.292 s` (`0` errors, `13` cache hits, `8` CryptoBlind packs, zero-413 streaming passthrough on `> max_pack_bytes`, `sha256_ok=true`).
- **Built-in `nyznet-bench self-bench` (`256 KiB`):** `logs_text` `10.54x`, `zip_deflated` `1.41x`, `png_rgb` `1.03x` (`codec=3`), `xor_16b_enc` `6.40x` (`4.7 MB/s` pack / `140.6 MB/s` unpack), `roll_add_32b` `6.53x` (`4.9 MB/s`), `ecb_16b_enc` `220.10x` (`137.6 MB/s`), `sparse_pak` `1.33x`, `csprng_ctrl` `1.00x` (`raw`), `nzs1_stream` `7.72x`.
- **Fail-Open `nyznet-agent --self-test`:** `nzp1_ratio=178.95x`, `cryptoblind_ratio=26.90x`, `fail_open=DIRECT`.

### Hard `10.0 Mbit/s` Wire Cap (VM 201 <-> Windows PC)

| Dataset | Size | TCP Time | NyzNet Time | Effective Rate | Savings |
|---|---:|---:|---:|---:|---:|
| `01_uncompressed_text_100m.bin` | `100 MiB` | `~83.91 s` | **`5.43 s`** (`nyznet-solid`) | **`154.56 Mbit/s`** | **`15.85x`** |
| `04_delta_binary_100m.bin` | `100 MiB` | `~83.91 s` | **`20.21 s`** (`nyznet-solid`) | **`41.51 Mbit/s`** | **`4.27x`** |
| `05_raw_signal_100m.bin` (16-bit) | `100 MiB` | `~83.91 s` | **`27.86 s`** (`MODE_SIGNAL_RESIDUAL_LZ`) | **`30.11 Mbit/s`** | **`3.15x`** |
| `Skylan.zip` (real 13,814-file ZIP) | `247.14 MiB` | `208.81 s` | **`157.07 s`** (`nyznet-zip`) | **`13.20 Mbit/s`** | **`1.37x` (`-26.9%`)** |

### Unthrottled Real Line (~0.29% Live Packet Loss)
- `Skylan.zip` (`247.14 MiB`): TCP Cubic `145.43 s` vs. NyzNet **`16.71 s` (`124.07 Mbit/s`, `8.7x` faster)**
- `encrypted_random` (`128 MiB`, incompressible): TCP Cubic `129.79 s` vs. NyzNet **`9.60 s` (`111.87 Mbit/s`, `13.5x` faster)**

Full methodology: [`docs/BENCHMARKS.md`](docs/BENCHMARKS.md).

---

## Quickstart

### 1. Build Native + WebAssembly
```sh
cargo test --release --workspace --exclude nyznet-wasm
cargo build --release --workspace --exclude nyznet-wasm
cargo build --release --target wasm32-unknown-unknown -p nyznet-wasm
```

### 2. Website / Filehoster Integration (`nyznet-edge`)
```sh
# Allow both official browser extension and your own signed custom client:
./nyznet-edge --listen 0.0.0.0:8080 --upstream http://127.0.0.1:9000 \
  --policy both --allowed-apps my-hoster-cli --hmac-secret "<secret>"

# For paid speed tiers ("Pay for faster downloads"), pass a monetized_resale=true NYZLIC-1 key:
./nyznet-edge --listen 0.0.0.0:8080 --upstream http://127.0.0.1:9000 \
  --policy custom_client --allowed-apps my-hoster-cli --monetized --license-key "NYZLIC-1..."
```

### 3. End-User Fail-Open Agent (`nyznet-agent`)
```sh
./nyznet-agent --proxy-bind 127.0.0.1:19402 --pac-bind 127.0.0.1:19403 --api-bind 127.0.0.1:19401
# Optional Windows PAC auto-registration (instant DIRECT fallback if agent stops):
./nyznet-agent --install-pac
./nyznet-agent --uninstall-pac
```

### 4. Multi-Browser Extension (`browser-extension/`)
- **Chrome / Edge / Brave:** Open `chrome://extensions` -> enable *Developer mode* -> *Load unpacked* -> select `browser-extension/`.
- **Firefox:** Open `about:debugging#/runtime/this-firefox` -> *Load Temporary Add-on* -> select `browser-extension/manifest.firefox.json`.

### 5. SDK Self-Tests
```sh
python sdk/python/nyznet_sdk.py --self-test
node sdk/node/test.mjs
```

---

## Commercial Licensing & Pricing

Two transparent license tracks — **0% royalties**, **100% offline Ed25519 `NYZLIC-1` verification**, **zero cloud DRM**:

| Tier | Base Integration *(free for end-users)* | Monetized / Resale *(paid speed tier / paywall)* | Scope |
|---|---:|---:|---|
| **Personal / Community** | **€0** | *(not permitted)* | `< €50,000` LTM, `"Powered by NyzNet"` notice |
| **Starter** | **€290** *(€29/mo × 12)* | **€790** *(€79/mo × 12)* | `< 5` people, `< €250k` LTM, up to **3 prod servers** |
| **Growth** | **€990** *(€99/mo × 12)* | **€2,490** *(€249/mo × 12)* | `≤ 15` people, `< €1M` LTM, up to **15 prod servers** |
| **Business** | **€2,900** *(€290/mo × 12)* | **€6,900** *(€690/mo × 12)* | Up to `€10M` revenue, **unlimited servers** (1 product) |
| **Enterprise** | **from €12,000 / yr** | **from €25,000 / yr** | Unlimited products/servers, native browser embedding, SLA & NDA |

- **Nyzro Bundle:** **20% off** any NyzNet tier for active Nyzro commercial license holders.
- **Fair Breakout-Hit Protection:** 100% fee credit on upgrades + 15% proactive self-report discount.
- **Contact:** `info@nyeo.eu` · **Discord:** `https://discord.gg/cNv8P6ecm2` · **NYEO Digital**, Papenburg, Germany.

---

## Documentation & Legal
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) · [`docs/BENCHMARKS.md`](docs/BENCHMARKS.md) · [`docs/CLIENT_VS_RELAY_RESEARCH.md`](docs/CLIENT_VS_RELAY_RESEARCH.md) · [`docs/RELAY_AND_PROXY_CONCEPT.md`](docs/RELAY_AND_PROXY_CONCEPT.md)
- [`LICENSE.md`](LICENSE.md) · [`LICENSE_SDK_COMMERCIAL.md`](LICENSE_SDK_COMMERCIAL.md) · [`PRIVACY.md`](PRIVACY.md) · [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) · [`CHANGELOG.md`](CHANGELOG.md)
