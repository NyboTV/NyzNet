# NyzNet C / C++ / Browser Engine SDK (`nyznet-ffi`)

Embed NyzNet's bit-exact **`NZP1`** packer (server/website side), unpacker (client/browser side), receiver policy engine, and offline `NYZLIC-1` license verifier in any language with C ABI support (C, C++, Chromium/Gecko/Electron, Go `cgo`, C# P/Invoke, Python `ctypes`).

## Build Outputs
- Windows: `nyznet_sdk.dll`
- Linux: `libnyznet_sdk.so`
- macOS: `libnyznet_sdk.dylib`
- Header: [`include/nyznet_sdk.h`](include/nyznet_sdk.h)

## Quick C Example
```c
#include "nyznet_sdk.h"

uint8_t* wire = NULL;
size_t wire_len = 0;
if (nyznet_pack_buffer(NYZNET_CODEC_AUTO, input, input_len, &wire, &wire_len) == NYZNET_OK) {
    /* Transmit wire[0..wire_len] with header X-NyzNet-Encoded: nzp1 */
    nyznet_free_buffer(wire, wire_len);
}
```
On the receiver side (custom desktop client or native browser integration), call `nyznet_unpack_buffer(...)` — full length and `SHA-256` verification are enforced automatically before returning decoded bytes.

## Licensing
See `LICENSE_SDK_COMMERCIAL.md` (Base Integration vs. Monetized / Resale tiers). Contact `info@nyeo.eu`.
