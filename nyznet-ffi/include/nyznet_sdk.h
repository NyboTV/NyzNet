/*
 * NyzNet Developer, Platform & Browser Engine SDK — C / C++ Header
 * Copyright (c) 2026 NYEO Digital - Inh. Nico Eichhorn. All Rights Reserved.
 * Licensor: NYEO Digital - Inh. Nico Eichhorn, Umlaenderwiek links 61, 26871 Papenburg, Germany
 * Commercial Licensing: info@nyeo.eu | SPDX: LicenseRef-NYEO-NyzNet-Commercial-SDK
 *
 * Base Integration vs. Monetized / Resale licensing applies (see LICENSE_SDK_COMMERCIAL.md).
 */
#ifndef NYZNET_SDK_H
#define NYZNET_SDK_H

#include <stddef.h>
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

/* Canonical NZP1 Envelope Codecs */
#define NYZNET_CODEC_RAW          0u
#define NYZNET_CODEC_PREDICT      1u
#define NYZNET_CODEC_ZIP_PREDICT  2u
#define NYZNET_CODEC_PNG_PREDICT  3u
#define NYZNET_CODEC_CRYPTO_BLIND 4u
#define NYZNET_CODEC_GZIP_PREDICT 5u
#define NYZNET_CODEC_AUTO         255u

/* Canonical FFI Return Codes */
#define NYZNET_OK                    0
#define NYZNET_ERR_INVALID_ARG      (-1)
#define NYZNET_ERR_BUFFER_TOO_SMALL (-4)
#define NYZNET_ERR_DECODE           (-10)
#define NYZNET_ERR_POLICY_JSON      (-11)

const char* nyznet_sdk_version(void);
int32_t nyznet_set_license_key(const char* key_or_null);
int32_t nyznet_license_status_json(uint8_t* out_buf, size_t out_cap);

uint8_t nyznet_detect_codec(const uint8_t* head_ptr, size_t head_len);

int32_t nyznet_pack_buffer(
    uint8_t codec,
    const uint8_t* src_ptr,
    size_t src_len,
    uint8_t** out_ptr,
    size_t* out_len
);

int32_t nyznet_unpack_buffer(
    const uint8_t* src_ptr,
    size_t src_len,
    uint8_t** out_ptr,
    size_t* out_len
);

int32_t nyznet_evaluate_policy_json(
    const char* config_json,
    const char* client_header_or_null,
    const char* auth_header_or_null,
    const char* path,
    uint8_t* out_buf,
    size_t out_cap
);

int32_t nyznet_pack_file(
    uint8_t codec,
    const char* src_path,
    const char* dst_path
);

int32_t nyznet_unpack_file(
    const char* src_path,
    const char* dst_path
);

void nyznet_free_buffer(uint8_t* ptr, size_t len);

#ifdef __cplusplus
}
#endif

#endif /* NYZNET_SDK_H */
