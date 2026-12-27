// Package nyznet provides a thin cgo wrapper around the NyzNet C-ABI SDK
// (`libnyznet_sdk.so` / `nyznet_sdk.dll` / `libnyznet_sdk.dylib`).
//
// Build example:
//   CGO_LDFLAGS="-L/path/to/lib -lnyznet_sdk" go build ./...
package nyznet

/*
#cgo CFLAGS: -I../../nyznet-ffi/include
#include "nyznet_sdk.h"
#include <stdlib.h>
*/
import "C"

import (
	"encoding/json"
	"fmt"
	"unsafe"
)

const (
	CodecRaw         uint8 = 0
	CodecPredict     uint8 = 1
	CodecZipPredict  uint8 = 2
	CodecPngPredict  uint8 = 3
	CodecCryptoBlind uint8 = 4
	CodecGzipPredict uint8 = 5
	CodecAuto        uint8 = 255
)

// Version returns the active NyzNet SDK version string.
func Version() string {
	return C.GoString(C.nyznet_sdk_version())
}

// SetLicenseKey installs an offline NYZLIC-1 license key (empty string clears it).
func SetLicenseKey(key string) error {
	var ckey *C.char
	if key != "" {
		ckey = C.CString(key)
		defer C.free(unsafe.Pointer(ckey))
	}
	if rc := C.nyznet_set_license_key(ckey); rc != 0 {
		return fmt.Errorf("nyznet_set_license_key failed: %d", int(rc))
	}
	return nil
}

// PackBuffer compresses arbitrary bytes into a canonical bit-exact NZP1 envelope.
func PackBuffer(src []byte, codec uint8) ([]byte, error) {
	var srcPtr *C.uint8_t
	if len(src) > 0 {
		srcPtr = (*C.uint8_t)(unsafe.Pointer(&src[0]))
	}
	var outPtr *C.uint8_t
	var outLen C.size_t
	rc := C.nyznet_pack_buffer(C.uint8_t(codec), srcPtr, C.size_t(len(src)), &outPtr, &outLen)
	if rc != 0 {
		return nil, fmt.Errorf("nyznet_pack_buffer failed: %d", int(rc))
	}
	defer C.nyznet_free_buffer(outPtr, outLen)
	return C.GoBytes(unsafe.Pointer(outPtr), C.int(outLen)), nil
}

// UnpackBuffer decodes an NZP1 envelope and verifies exact length + SHA-256.
func UnpackBuffer(wire []byte) ([]byte, error) {
	if len(wire) == 0 {
		return nil, fmt.Errorf("empty NZP1 buffer")
	}
	var outPtr *C.uint8_t
	var outLen C.size_t
	rc := C.nyznet_unpack_buffer((*C.uint8_t)(unsafe.Pointer(&wire[0])), C.size_t(len(wire)), &outPtr, &outLen)
	if rc != 0 {
		return nil, fmt.Errorf("nyznet_unpack_buffer failed: %d", int(rc))
	}
	defer C.nyznet_free_buffer(outPtr, outLen)
	return C.GoBytes(unsafe.Pointer(outPtr), C.int(outLen)), nil
}

// EvaluatePolicy evaluates receiver policy JSON against incoming request headers.
func EvaluatePolicy(config map[string]any, clientHeader, authHeader, path string) (map[string]any, error) {
	cfgBytes, err := json.Marshal(config)
	if err != nil {
		return nil, err
	}
	cCfg := C.CString(string(cfgBytes))
	defer C.free(unsafe.Pointer(cCfg))
	cPath := C.CString(path)
	defer C.free(unsafe.Pointer(cPath))

	var cClient *C.char
	if clientHeader != "" {
		cClient = C.CString(clientHeader)
		defer C.free(unsafe.Pointer(cClient))
	}
	var cAuth *C.char
	if authHeader != "" {
		cAuth = C.CString(authHeader)
		defer C.free(unsafe.Pointer(cAuth))
	}

	buf := make([]byte, 4096)
	n := C.nyznet_evaluate_policy_json(cCfg, cClient, cAuth, cPath, (*C.uint8_t)(unsafe.Pointer(&buf[0])), C.size_t(len(buf)))
	if n <= 0 {
		return nil, fmt.Errorf("nyznet_evaluate_policy_json failed: %d", int(n))
	}
	var res map[string]any
	if err := json.Unmarshal(buf[:int(n)], &res); err != nil {
		return nil, err
	}
	return res, nil
}

// PackFile streams srcPath into dstPath as NZS1 (constant RAM for multi-GB files).
func PackFile(srcPath, dstPath string, codec uint8) error {
	cSrc := C.CString(srcPath)
	defer C.free(unsafe.Pointer(cSrc))
	cDst := C.CString(dstPath)
	defer C.free(unsafe.Pointer(cDst))
	if rc := C.nyznet_pack_file(C.uint8_t(codec), cSrc, cDst); rc != 0 {
		return fmt.Errorf("nyznet_pack_file failed: %d", int(rc))
	}
	return nil
}

// UnpackFile streams an NZS1 archive from srcPath into dstPath, verifying SHA-256 per chunk.
func UnpackFile(srcPath, dstPath string) error {
	cSrc := C.CString(srcPath)
	defer C.free(unsafe.Pointer(cSrc))
	cDst := C.CString(dstPath)
	defer C.free(unsafe.Pointer(cDst))
	if rc := C.nyznet_unpack_file(cSrc, cDst); rc != 0 {
		return fmt.Errorf("nyznet_unpack_file failed: %d", int(rc))
	}
	return nil
}
