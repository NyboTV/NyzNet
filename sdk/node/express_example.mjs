// Minimal Express integration example for GoFile / PixelDrain-style Node.js backends.
import express from "express";
import { loadNyzNet, nyzNetMiddleware } from "./index.mjs";

const app = express();
const nyznet = await loadNyzNet();

app.use(
  nyzNetMiddleware(nyznet, {
    policy: "both", // "extension" | "custom_client" | "both"
    allowed_app_ids: ["my-hoster-client"],
    require_monetized_license: false,
  }),
);

app.get("/download/:file", (req, res) => {
  const payload = Buffer.from(`Sample payload for ${req.params.file}\n`.repeat(2000));
  res.sendNyzNet(payload, "application/octet-stream");
});

app.listen(8088, () => console.log("NyzNet Node.js example listening on :8088"));
