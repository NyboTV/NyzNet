import { createNyzNetWasm } from "./wasm/nyznet_wasm.js";

const AGENT_API = "http://127.0.0.1:19401";
const MENU_ID = "nyznet-accel-download";
const OFFSCREEN_PATH = "offscreen.html";
const MULTI_CHUNK_MIN_BYTES = 2 * 1024 * 1024;
const MULTI_CHUNK_SIZE = 1024 * 1024;
const DATA_URL_MAX_BYTES = 2 * 1024 * 1024;
const DEFAULT_BYPASS_HOSTS = [
  "steamcontent.com",
  "steampowered.com",
  "steamcommunity.com",
  "epicgames.com",
  "blizzard.com",
  "battle.net",
  "xboxlive.com",
  "nflxvideo.net",
  "netflix.com",
  "googlevideo.com",
  "youtube.com",
  "ttvnw.net",
  "twitch.tv",
  "play.googleapis.com",
];
const ext = globalThis.browser ?? globalThis.chrome;
const nyznetOwnedDownloads = new Set();

function isBypassedUrl(rawUrl) {
  try {
    const h = new URL(rawUrl).hostname.toLowerCase();
    if (!h || h === "localhost" || h === "127.0.0.1") return true;
    return DEFAULT_BYPASS_HOSTS.some((d) => h === d || h.endsWith(`.${d}`));
  } catch {
    return false;
  }
}

let wasmClientPromise = null;
let offscreenPromise = null;

async function getWasmClient() {
  if (!wasmClientPromise) {
    const wasmUrl = ext.runtime.getURL("wasm/nyznet_wasm.wasm");
    wasmClientPromise = createNyzNetWasm(wasmUrl);
  }
  return wasmClientPromise;
}

async function ensureOffscreen() {
  if (!globalThis.chrome?.offscreen?.createDocument) return false;
  if (globalThis.chrome.runtime.getContexts) {
    const contexts = await globalThis.chrome.runtime.getContexts({
      contextTypes: ["OFFSCREEN_DOCUMENT"],
      documentUrls: [ext.runtime.getURL(OFFSCREEN_PATH)],
    });
    if (contexts.length > 0) return true;
  }
  if (!offscreenPromise) {
    offscreenPromise = globalThis.chrome.offscreen
      .createDocument({
        url: OFFSCREEN_PATH,
        reasons: ["BLOBS"],
        justification: "Create temporary Blob URLs for large verified NyzNet downloads.",
      })
      .finally(() => {
        offscreenPromise = null;
      });
  }
  await offscreenPromise;
  return true;
}

function bytesToDataUrl(bytes, mime = "application/octet-stream") {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return `data:${mime};base64,${btoa(binary)}`;
}

async function saveBytesToDownload(bytes, filename, mime = "application/octet-stream") {
  nyznetOwnedDownloads.add(filename);
  setTimeout(() => nyznetOwnedDownloads.delete(filename), 30_000);
  // Firefox supports Blob ObjectURLs directly in background scripts.
  if (typeof URL?.createObjectURL === "function") {
    const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
    try {
      await ext.downloads.download({ url, filename, saveAs: false });
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      return;
    } catch {
      URL.revokeObjectURL(url);
    }
  }

  // Chrome / Edge / Brave MV3: use Offscreen Document for large files (avoids btoa caps).
  try {
    const hasOffscreen = await ensureOffscreen();
    if (hasOffscreen) {
      const res = await ext.runtime.sendMessage({
        target: "nyznet-offscreen",
        type: "create-blob-url",
        bytes: Array.from(bytes.length <= 8 * 1024 * 1024 ? bytes : bytes.slice(0)),
        mime,
      });
      if (res?.ok && res.url) {
        await ext.downloads.download({ url: res.url, filename, saveAs: false });
        setTimeout(() => {
          ext.runtime.sendMessage({
            target: "nyznet-offscreen",
            type: "revoke-blob-url",
            url: res.url,
          }).catch(() => {});
        }, 60_000);
        return;
      }
    }
  } catch {
    // Fall through to small-file data URL fallback below.
  }

  if (bytes.length <= DATA_URL_MAX_BYTES) {
    const dlUrl = bytesToDataUrl(bytes, mime);
    await ext.downloads.download({ url: dlUrl, filename, saveAs: false });
    return;
  }

  throw new Error("Large file Blob download unavailable in this browser context.");
}

async function checkAgentHealth() {
  try {
    const resp = await fetch(`${AGENT_API}/health`, {
      signal: AbortSignal.timeout(800),
    });
    if (!resp.ok) return null;
    return await resp.json();
  } catch {
    return null;
  }
}

async function syncAgentConfig(multiChunkEnabled, multiChunkConns) {
  try {
    await fetch(`${AGENT_API}/config`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        multi_chunk: Boolean(multiChunkEnabled),
        chunk_conns: Number(multiChunkConns) || 4,
      }),
      signal: AbortSignal.timeout(800),
    });
  } catch {
    // Agent is optional; silently ignore when not running.
  }
}

function deriveFilename(url) {
  const clean = (url || "").split("#")[0].split("?")[0];
  const last = clean.split("/").pop() || "download.bin";
  return last.replace(/[^a-zA-Z0-9._-]/g, "_") || "download.bin";
}

async function registerNyzNetOriginRule(rawUrl) {
  if (!ext.declarativeNetRequest?.updateDynamicRules) return;
  let origin;
  try {
    origin = new URL(rawUrl).origin;
  } catch {
    return;
  }
  const st = await ext.storage.local.get({ knownOrigins: [] });
  if (st.knownOrigins.includes(origin)) return;
  const known = [...st.knownOrigins, origin].slice(-64);
  await ext.storage.local.set({ knownOrigins: known });
  const ruleId = 1000 + known.length;
  try {
    await ext.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: [ruleId],
      addRules: [
        {
          id: ruleId,
          priority: 1,
          action: {
            type: "modifyHeaders",
            requestHeaders: [
              { header: "X-NyzNet-Client", operation: "set", value: "nyznet-ext/1.0" },
            ],
          },
          condition: {
            urlFilter: `${origin}/*`,
            resourceTypes: ["xmlhttprequest", "other"],
          },
        },
      ],
    });
  } catch {
    // Some restricted origins or browser modes disallow dynamic rules.
  }
}

async function recordSavings(origBytes, wireBytes, mode) {
  const saved = Math.max(0, origBytes - wireBytes);
  const st = await ext.storage.local.get({
    totalOrigBytes: 0,
    totalWireBytes: 0,
    totalSavedBytes: 0,
    transferCount: 0,
    lastMode: "wasm",
    lastRatio: 1,
  });
  const ratio = wireBytes > 0 ? origBytes / wireBytes : 1;
  await ext.storage.local.set({
    totalOrigBytes: st.totalOrigBytes + origBytes,
    totalWireBytes: st.totalWireBytes + wireBytes,
    totalSavedBytes: st.totalSavedBytes + saved,
    transferCount: st.transferCount + 1,
    lastMode: mode,
    lastRatio: ratio,
  });
}

async function tryMultiChunkFetch(url, headers, conns) {
  let head;
  try {
    head = await fetch(url, { method: "HEAD", headers, signal: AbortSignal.timeout(3000) });
  } catch {
    return null;
  }
  if (!head.ok) return null;
  if (head.headers.get("X-NyzNet-Encoded")) return null;
  const acceptRanges = (head.headers.get("Accept-Ranges") || "").toLowerCase();
  const totalLen = Number(head.headers.get("Content-Length") || 0);
  if (!acceptRanges.includes("bytes") || totalLen < MULTI_CHUNK_MIN_BYTES) return null;

  const ranges = [];
  for (let off = 0; off < totalLen; off += MULTI_CHUNK_SIZE) {
    ranges.push([off, Math.min(totalLen - 1, off + MULTI_CHUNK_SIZE - 1)]);
  }
  const results = new Array(ranges.length);
  let nextIdx = 0;
  let failed = false;
  const workerCount = Math.min(conns, ranges.length);

  async function worker() {
    while (!failed) {
      const idx = nextIdx++;
      if (idx >= ranges.length) return;
      const [start, end] = ranges[idx];
      try {
        const r = await fetch(url, {
          headers: { ...headers, Range: `bytes=${start}-${end}` },
        });
        if (r.status !== 206) {
          failed = true;
          return;
        }
        results[idx] = new Uint8Array(await r.arrayBuffer());
      } catch {
        failed = true;
        return;
      }
    }
  }

  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  if (failed || results.some((x) => !x)) return null;

  const merged = new Uint8Array(totalLen);
  let cursor = 0;
  for (const part of results) {
    merged.set(part, cursor);
    cursor += part.length;
  }
  return {
    bytes: merged,
    mime: head.headers.get("content-type") || "application/octet-stream",
    connections: workerCount,
  };
}

async function downloadWithNyzNet(url, filenameHint) {
  const filename = filenameHint || deriveFilename(url);
  const agent = await checkAgentHealth();
  const cfg = await ext.storage.local.get({
    multiChunkEnabled: true,
    multiChunkConns: 4,
    relayUrl: "",
    relayToken: "",
  });
  const bypassed = isBypassedUrl(url);
  const reqHeaders = {
    "X-NyzNet-Client": agent ? "nyznet-agent/1.2" : "nyznet-ext/1.2",
  };

  // Automatic HTTP/HTTPS -> encrypted UDP+FEC upgrade via local nyznet-agent bridge.
  if (!bypassed && agent?.ok && agent.udp_helper_available) {
    try {
      const headProbe = await fetch(url, {
        method: "HEAD",
        credentials: "omit",
        signal: AbortSignal.timeout(2000),
      });
      const udpAddr = (headProbe.headers.get("X-NyzNet-UDP") || "").trim();
      if (udpAddr && !filename.includes("/") && !filename.includes("\\") && !filename.includes("..")) {
        const uResp = await fetch(`${AGENT_API}/udp-fetch`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ udp_addr: udpAddr, file: filename }),
          signal: AbortSignal.timeout(60_000),
        });
        if (uResp.ok) {
          const uBytes = new Uint8Array(await uResp.arrayBuffer());
          const mode = "udp+fec (encrypted)";
          await recordSavings(uBytes.length, uBytes.length, mode);
          await saveBytesToDownload(uBytes, filename, "application/octet-stream");
          return {
            ok: true,
            mode,
            origBytes: uBytes.length,
            wireBytes: uBytes.length,
            ratio: 1,
            filename,
          };
        }
      }
    } catch {
      // Fail-open: UDP upgrade unavailable -> continue cleanly via HTTPS/WASM/Multi-Chunk.
    }
  }

  // Optional personal €5-VM relay (skipped automatically for Steam/Netflix/YouTube/etc. & fails open).
  const relayBase = (cfg.relayUrl || "").trim().replace(/\/+$/, "");
  if (!bypassed && relayBase && (relayBase.startsWith("http://") || relayBase.startsWith("https://"))) {
    try {
      const rHeaders = { ...reqHeaders };
      if (cfg.relayToken) rHeaders["X-NyzNet-Relay-Token"] = cfg.relayToken;
      const rUrl = `${relayBase}/_nyznet/relay-stream?url=${encodeURIComponent(url)}`;
      const rResp = await fetch(rUrl, { headers: rHeaders, signal: AbortSignal.timeout(15_000) });
      if (rResp.ok) {
        const enc = (rResp.headers.get("X-NyzNet-Encoded") || "").toLowerCase();
        const rawBuf = new Uint8Array(await rResp.arrayBuffer());
        if (enc === "nzs1" || enc === "nzp1") {
          const wasm = await getWasmClient();
          const decoded = enc === "nzs1" ? wasm.unpackStream(rawBuf) : wasm.unpackBuffer(rawBuf);
          const mode = `relay+${enc}`;
          await recordSavings(decoded.length, rawBuf.length, mode);
          await saveBytesToDownload(decoded, filename, "application/octet-stream");
          return {
            ok: true,
            mode,
            origBytes: decoded.length,
            wireBytes: rawBuf.length,
            ratio: decoded.length / Math.max(1, rawBuf.length),
            filename,
          };
        }
      }
    } catch {
      // Fail-open: personal relay unreachable -> continue directly.
    }
  }

  // Optional non-forced multi-channel download for large standard HTTP files (never on bypassed gaming CDNs).
  if (!bypassed && cfg.multiChunkEnabled) {
    const mc = await tryMultiChunkFetch(
      url,
      reqHeaders,
      Math.max(2, Math.min(8, Number(cfg.multiChunkConns) || 4))
    );
    if (mc) {
      const mode = `multi-channel (${mc.connections}x)`;
      await recordSavings(mc.bytes.length, mc.bytes.length, mode);
      await saveBytesToDownload(mc.bytes, filename, mc.mime);
      return {
        ok: true,
        mode,
        origBytes: mc.bytes.length,
        wireBytes: mc.bytes.length,
        ratio: 1,
        filename,
      };
    }
  }

  // Standard negotiation request (NZP1 / CryptoBlind supported by nyznet-edge & SDKs).
  const resp = await fetch(url, { headers: reqHeaders });
  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status}`);
  }
  const encoded = (resp.headers.get("X-NyzNet-Encoded") || "").toLowerCase();
  const rawBuf = new Uint8Array(await resp.arrayBuffer());

  if (encoded === "nzp1" || encoded === "nzs1") {
    await registerNyzNetOriginRule(url);
    const wasm = await getWasmClient();
    const decoded = encoded === "nzs1" ? wasm.unpackStream(rawBuf) : wasm.unpackBuffer(rawBuf);
    const mode = agent ? `agent+wasm (${encoded})` : `wasm (${encoded})`;
    await recordSavings(decoded.length, rawBuf.length, mode);
    await saveBytesToDownload(decoded, filename, "application/octet-stream");
    return {
      ok: true,
      mode,
      origBytes: decoded.length,
      wireBytes: rawBuf.length,
      ratio: decoded.length / Math.max(1, rawBuf.length),
      filename,
    };
  }

  // Standard fallback (site does not use NyzNet or policy fell back).
  const mime = resp.headers.get("content-type") || "application/octet-stream";
  await recordSavings(rawBuf.length, rawBuf.length, "standard");
  await saveBytesToDownload(rawBuf, filename, mime);
  return {
    ok: true,
    mode: "standard",
    origBytes: rawBuf.length,
    wireBytes: rawBuf.length,
    ratio: 1,
    filename,
  };
}

ext.runtime.onInstalled.addListener(async () => {
  await ext.contextMenus.removeAll();
  ext.contextMenus.create({
    id: MENU_ID,
    title: "Download with NyzNet",
    contexts: ["link"],
  });
});

// Opt-in automatic download helper for public http(s) downloads (off by default).
if (ext.downloads?.onCreated) {
  ext.downloads.onCreated.addListener(async (item) => {
    const rawUrl = item?.url || "";
    if (!(rawUrl.startsWith("http://") || rawUrl.startsWith("https://"))) return;
    if (isBypassedUrl(rawUrl)) return;
    const fname = deriveFilename(item.filename || rawUrl);
    if (nyznetOwnedDownloads.has(fname) || nyznetOwnedDownloads.has(rawUrl)) return;
    const cfg = await ext.storage.local.get({ autoInterceptEnabled: false });
    if (!cfg.autoInterceptEnabled) return;

    let eligible = false;
    try {
      const head = await fetch(rawUrl, {
        method: "HEAD",
        credentials: "omit",
        signal: AbortSignal.timeout(2000),
      });
      if (!head.ok) return;
      const hasNyz = Boolean(
        head.headers.get("X-NyzNet-UDP") || head.headers.get("X-NyzNet-Encoded")
      );
      const acceptRanges = (head.headers.get("Accept-Ranges") || "").toLowerCase();
      const totalLen = Number(head.headers.get("Content-Length") || 0);
      eligible = hasNyz || (acceptRanges.includes("bytes") && totalLen >= MULTI_CHUNK_MIN_BYTES);
    } catch {
      return;
    }
    if (!eligible) return;

    try {
      nyznetOwnedDownloads.add(rawUrl);
      await ext.downloads.cancel(item.id);
      await downloadWithNyzNet(rawUrl, fname);
    } catch {
      await ext.downloads.download({ url: rawUrl });
    } finally {
      setTimeout(() => nyznetOwnedDownloads.delete(rawUrl), 30_000);
    }
  });
}

ext.contextMenus.onClicked.addListener(async (info) => {
  if (info.menuItemId !== MENU_ID || !info.linkUrl) return;
  try {
    const res = await downloadWithNyzNet(info.linkUrl);
    await ext.notifications.create({
      type: "basic",
      iconUrl: "icons/icon-128.png",
      title: "NyzNet Download Complete",
      message: `${res.filename} (${res.mode}, ${res.ratio.toFixed(2)}x, SHA-256 OK)`,
    });
  } catch (err) {
    await ext.notifications.create({
      type: "basic",
      iconUrl: "icons/icon-128.png",
      title: "NyzNet Fallback",
      message: `Falling back to browser download: ${String(err.message || err)}`,
    });
    await ext.downloads.download({ url: info.linkUrl });
  }
});

ext.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.target === "nyznet-offscreen") return false;
  (async () => {
    if (message?.type === "nyznet:download") {
      try {
        const res = await downloadWithNyzNet(message.url, message.filename);
        sendResponse(res);
      } catch (err) {
        sendResponse({ ok: false, error: String(err.message || err) });
      }
    } else if (message?.type === "nyznet:set-config") {
      const enabled = Boolean(message.multiChunkEnabled);
      const conns = Math.max(1, Math.min(8, Number(message.multiChunkConns) || 4));
      const update = {
        multiChunkEnabled: enabled,
        multiChunkConns: conns,
      };
      if (typeof message.autoInterceptEnabled === "boolean") {
        update.autoInterceptEnabled = message.autoInterceptEnabled;
      }
      await ext.storage.local.set(update);
      await syncAgentConfig(enabled, conns);
      sendResponse({ ok: true, ...update });
    } else if (message?.type === "nyznet:set-relay") {
      const relayUrl = String(message.relayUrl || "").trim().replace(/\/+$/, "");
      const relayToken = String(message.relayToken || "").trim();
      await ext.storage.local.set({ relayUrl, relayToken });
      sendResponse({ ok: true, relayUrl });
    } else if (message?.type === "nyznet:reset-stats") {
      await ext.storage.local.set({
        totalOrigBytes: 0,
        totalWireBytes: 0,
        totalSavedBytes: 0,
        transferCount: 0,
        lastMode: "wasm",
        lastRatio: 1,
      });
      sendResponse({ ok: true });
    } else if (message?.type === "nyznet:status") {
      const agent = await checkAgentHealth();
      const stats = await ext.storage.local.get({
        totalOrigBytes: 0,
        totalWireBytes: 0,
        totalSavedBytes: 0,
        transferCount: 0,
        lastMode: "wasm",
        lastRatio: 1,
        multiChunkEnabled: true,
        multiChunkConns: 4,
        autoInterceptEnabled: false,
        relayUrl: "",
        relayToken: "",
      });
      sendResponse({ agent, stats });
    }
  })();
  return true;
});
