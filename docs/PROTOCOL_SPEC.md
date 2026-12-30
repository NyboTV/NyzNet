# NyzNet Wire Protocol Specification (`v1` Frozen)

> **Status:** Frozen (`PROTOCOL_VERSION = 1`) · **Integrity:** End-to-end `SHA-256` on every decoded envelope and transfer.

This document specifies every wire format and header used across `nyznet-core`, `nyznet-ffi`, `nyznet-wasm`, `nyznet-edge`, `nyznet-agent`, and `nyznet-bench`. Unknown codecs or future capability bits MUST fall back cleanly to raw passthrough or standard HTTP.

---

## 1. Capability Negotiation (`X-NyzNet-Caps`)

HTTP clients and servers exchange capabilities in `X-NyzNet-Caps`:

```text
X-NyzNet-Caps: v=1;f=0x3f
```

| Bit | Constant | Meaning |
|---|---|---|
| `1 << 0` | `CAP_NZP1` | Single-buffer `NZP1` envelope |
| `1 << 1` | `CAP_NZS1` | Chunked streaming `NZS1` framing |
| `1 << 2` | `CAP_NGZ1` | Bit-exact RFC 1952 `.gz` unwrapper (`CODEC_GZIP_PREDICT = 5`) |
| `1 << 3` | `CAP_CRYPTO_BLIND` | Key-blind preconditioning (`NCB1`, `CODEC_CRYPTO_BLIND = 4`) |
| `1 << 4` | `CAP_UDP_AEAD` | Layer-1 UDP X25519 + ChaCha20-Poly1305 AEAD encryption |
| `1 << 5` | `CAP_UDP_COOKIE` | Stateless UDP anti-amplification cookie handshake |

Effective features = `client_caps & server_caps`.

---

## 2. `NZP1` Envelope (Native & WebAssembly)

Fixed **48-byte header** (little-endian integers) followed by codec payload:

| Offset | Size | Field |
|---|---|---|
| `0..4` | `4 B` | Magic `b"NZP1"` |
| `4` | `1 B` | Codec (`0=RAW`, `1=PREDICT`, `2=ZIP_PREDICT`, `3=PNG_PREDICT`, `4=CRYPTO_BLIND`, `5=GZIP_PREDICT`) |
| `5` | `1 B` | Flags (reserved, `0`) |
| `6..8` | `2 B` | Reserved (`0`) |
| `8..16` | `8 B` | `orig_len` (`u64 LE`) |
| `16..48` | `32 B` | `SHA-256(original_bytes)` |
| `48..` | var | Encoded payload |

**Safety limits:** `orig_len <= 256 MiB`; for non-RAW envelopes with `wire_len >= 4,096 B`, `orig_len <= wire_len × 1,024`. Decoders reject exceeding streams immediately without OOM.

---

## 3. `NZS1` Streaming Frame Format

Used for multi-gigabyte constant-RAM streams:

1. Header: `b"NZS1"` (4 B) + `chunk_size` (`u32 LE`, `64 KiB..=32 MiB`).
2. Zero or more frames: `frame_len` (`u32 LE`) + `frame_len` bytes of a self-contained `NZP1` envelope.
3. EOF sentinel: `frame_len = 0` (`u32 LE`).

---

## 4. `NGZ1` (GZIP) & `NCB1` (CryptoBlind) Inner Payloads

- **`NGZ1`:** `b"NGZ1"` (4 B) | `orig_len` (`u64 LE`) | `member_count` (`u32 LE`, max `4,096`) | per-member header, 8 B trailer, deflate len, corrections, raw payload | `trailing_len` (`u32 LE`) | trailing bytes.
- **`NCB1`:** `b"NCB1"` (4 B) | `mode` (`1..=7`) | mode-specific bounds-checked parameters and payload.
- **Safety limits:** `NGZ1` total output capped at `256 MiB` and `4,096` members; `NPNG` capped at `256 MiB` and `65,536` `IDAT` chunks; `ZipTransformDecoder` capped at `2 GiB` per stream.

---

## 5. Layer-1 UDP Transport, Anti-Amplification Cookie & AEAD

### Packet Types (`Header.pkt_type`, magic `b"NYZN"`, 24 B header)
- `1=START_REQ`, `2=START_OK`, `3=DATA_SHARD`, `4=PARITY_SHARD`, `5=SACK`, `6=DONE`, `7=DONE_ACK`, `8=ERR`, `9=RELAY_PROGRESS`
- `10=COOKIE_REQ`, `11=COOKIE_RESP`, `12=ENCRYPTED`

### Encrypted Handshake (`CAP_UDP_COOKIE | CAP_UDP_AEAD`)
1. Client sends `PKT_COOKIE_REQ` carrying its 32-byte ephemeral **X25519 public key**.
2. Server responds with a small `PKT_COOKIE_RESP` (never larger than the request — prevents amplification!) containing:
   - 16-byte stateless **HMAC-SHA256 cookie** bound to `(server_secret, peer_ip, server_pub)`
   - 32-byte server **X25519 public key**
3. Both sides derive directional 256-bit keys (`S2C` / `C2S`) via `SHA-256("NYZNET-UDP-AEAD-V1" || label || x25519_shared)`.
4. Client echoes the 16-byte cookie in its encrypted `PKT_START_REQ` (inside `ENCRYPTED` envelope). Server verifies the cookie in constant time **before** spawning a session or emitting any bulk data.

### Encrypted Datagram Wire Format
```text
[0]      = 0xE1 (ENCRYPTED_MAGIC)
[1..5]   = session_id (u32 LE)
[5..13]  = seq (u64 LE, monotonic per direction; 96-bit nonce = [0,0,0,0, seq_le])
[13..]   = ChaCha20-Poly1305 ciphertext || 16-byte Poly1305 authentication tag
```
- **AAD:** bytes `[0..13]`.
- **Replay protection:** 64-packet sliding bitmask per session, updated **only after** AEAD tag verification succeeds.
- **Data/Parity fast path:** inside the decrypted plaintext, shards use the compact 14-byte `ShardHeader` (`0xA3`/`0xA4`, `SHARD_PAYLOAD = 1,184 B`, safe inside 1,280 B MTU).

---

## 6. HTTP Edge Headers

| Header | Direction | Purpose |
|---|---|---|
| `X-NyzNet-Client` | Request | Client identifier (`nyznet-ext/...`, `nyznet-agent/...`, or hoster app id) |
| `X-NyzNet-Caps` | Both | Version and feature bitmask (`v=1;f=0x3f`) |
| `X-NyzNet-Supported` | Response | `1` when origin/sidecar speaks NyzNet |
| `X-NyzNet-Encoded` | Response | `nzp1`, `nzs1`, `ngz1-zstd`, `zip-zstd`, `zstd`, or `none` |
| `X-NyzNet-Orig-Len` | Response | Unencoded byte length |
| `X-NyzNet-Wire-Len` | Response | Encoded byte length |
| `X-NyzNet-Auth` | Request | Optional HMAC-SHA256 client signature |
| `X-NyzNet-Relay-Token` | Request | Constant-time token for `/_nyznet/relay-*` endpoints |
