const pendingUrls = new Map();

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.target !== "nyznet-offscreen") return false;

  if (message.type === "create-blob-url") {
    try {
      const bytes =
        message.bytes instanceof Uint8Array
          ? message.bytes
          : new Uint8Array(message.bytes);
      const blob = new Blob([bytes], {
        type: message.mime || "application/octet-stream",
      });
      const url = URL.createObjectURL(blob);
      const timer = setTimeout(() => {
        URL.revokeObjectURL(url);
        pendingUrls.delete(url);
      }, 5 * 60 * 1000);
      pendingUrls.set(url, timer);
      sendResponse({ ok: true, url });
    } catch (err) {
      sendResponse({ ok: false, error: String(err?.message || err) });
    }
    return true;
  }

  if (message.type === "revoke-blob-url" && message.url) {
    const timer = pendingUrls.get(message.url);
    if (timer) {
      clearTimeout(timer);
      pendingUrls.delete(message.url);
    }
    URL.revokeObjectURL(message.url);
    sendResponse({ ok: true });
    return true;
  }

  return false;
});
