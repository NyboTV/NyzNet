# Personal Relay Guide (Your Own €5 / 10-Gbit VPS)

You can turn any inexpensive Linux VPS (for example a €5/month server with a 10 Gbit/s datacenter uplink) into your **private NyzNet relay**.

Unlike a standard VPN (which only forwards packets unchanged), a NyzNet relay:
1. Fetches downloads at datacenter speed,
2. Re-compresses **already-packed `.gz`, `.zip`, `.png`, and `.jpg`** files (plus huge savings on text/JSON/logs/code) bit-exact,
3. Streams them home via **cut-through `NZS1`** (over HTTP) or **X25519 + ChaCha20-Poly1305 encrypted UDP + Reed-Solomon FEC**, and
4. **Never slows down Steam, Epic, Battle.net, Xbox, Netflix, YouTube, or Twitch** thanks to built-in Smart Auto-Bypass.

---

## 1. Where NyzNet Helps vs. Where It Automatically Bypasses

| Traffic Type | What Happens | Why |
|---|---|---|
| `.gz`, `.zip`, `.png`, `.jpg` downloads | Routed through your relay & repacked | NyzNet shrinks these **bit-exact** (`-11%` to `-30%`) — standard VPNs and CDNs cannot. |
| Text, JSON, CSV, logs, code, mirrors | Routed through your relay | Massive size reduction (up to `>15×` on structured data) and faster delivery. |
| Packet-lossy / slow-TCP routes | Encrypted UDP + FEC relay | Recovers dropped packets without TCP's 50% speed collapse. |
| **Steam / Epic / Battle.net / Xbox** | **Auto-Bypass (`DIRECT`, 0 ms)** | Game depots are encrypted with store-only keys (`AES`); no relay can shrink them. |
| **Netflix / YouTube / Twitch** | **Auto-Bypass (`DIRECT`, 0 ms)** | Modern streaming CDNs already sit close to your ISP with pre-encoded media. |
| `.xz`, `.7z`, `.zst`, `.mp4`, `.mkv`, `.webp` | Fast-Skip (`< 1 ms` raw passthrough) | Already maximally compressed; skipped cleanly without wasting CPU. |

---

## 2. Server Setup (Linux VPS)

Place `nyznet-edge` and `nyznet-bench` (Linux x86_64 release builds) in `/usr/local/bin/`.

### Option A: Automated systemd setup (private repo script)
```bash
sudo bash scripts/install-personal-relay.sh --http-port 8080 --udp-port 19400
```
It generates a random secret token in `/etc/nyznet-relay.env` (`chmod 600`) and starts both services:
- `nyznet-edge-relay.service` — HTTP/NZS1 cut-through relay (`:8080`, rate-limited)
- `nyznet-udp-relay.service` — Encrypted UDP+FEC relay (`:19400`, `--require-encrypt`)

### Option B: Manual start
```bash
export NYZNET_RELAY_TOKEN="$(openssl rand -hex 16)"

# 1) HTTP/NZS1 cut-through relay (for nyznet-agent & browser extension)
nyznet-edge --listen 0.0.0.0:8080 --upstream http://127.0.0.1:9 \
  --relay-token "$NYZNET_RELAY_TOKEN" --rate-limit-rps 30 --max-conns 512 --cors-origin "*"

# 2) Encrypted UDP+FEC relay (for nyznet-bench pull)
nyznet-bench server --bind 0.0.0.0:19400 --data-dir /var/lib/nyznet-relay \
  --max-mbps 0 --allow-relay --require-encrypt --relay-token "$NYZNET_RELAY_TOKEN"
```

> **Security tip:** Keep your relay private by using a strong random token and, ideally, connecting over **Tailscale / WireGuard** or placing HTTPS in front of `:8080`.

---

## 3. Connect Your PC (`nyznet-agent`)

```bash
nyznet-agent --relay http://YOUR_VPS_IP:8080 --relay-token YOUR_TOKEN
```

- **Fail-Open safety:** If your VPS is rebooting, offline, or unreachable (3 s connect timeout), `nyznet-agent` silently falls back to your normal direct connection. Your internet keeps working.
- **Built-in Smart Auto-Bypass:** `steamcontent.com`, `steampowered.com`, `steamcommunity.com`, `epicgames.com`, `blizzard.com`, `battle.net`, `xboxlive.com`, `nflxvideo.net`, `netflix.com`, `googlevideo.com`, `youtube.com`, `ttvnw.net`, `twitch.tv`, and `play.googleapis.com` are returned as `DIRECT` in `proxy.pac` and skipped internally (use `--no-default-bypass` only if you know what you are doing).
- **Check live counters:** Run `nyznet-agent --status` to view `relay_transfers`, `relay_fallbacks`, `bypass_hits`, and `bytes_saved`.

---

## 4. Connect the Browser Extension

1. Click the **NyzNet Accelerator** extension icon in Chrome, Edge, Brave, or Firefox.
2. In the **Personal Relay** box, enter `http://YOUR_VPS_IP:8080` and your token, then click **Save Relay**.
3. Right-click any download link → **Download with NyzNet**. Steam/YouTube/Netflix links automatically bypass the relay; if your VPS is offline, the download falls back seamlessly to your browser.

---

## 5. Maximum Speed Over Lossy Lines (Encrypted UDP Pull)

```bash
nyznet-bench pull \
  --relay YOUR_VPS_IP:19400 \
  --url https://deb.debian.org/debian/dists/bookworm/main/binary-amd64/Packages.gz \
  --token YOUR_TOKEN \
  --out Packages.gz
```

Every transfer uses ephemeral **X25519 + ChaCha20-Poly1305** encryption, stateless anti-amplification cookies, BBR-style smooth UDP pacing, Reed-Solomon FEC, and bit-exact **`SHA-256`** verification.
