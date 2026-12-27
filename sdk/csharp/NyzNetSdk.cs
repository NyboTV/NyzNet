// Thin C# P/Invoke wrapper for the NyzNet C-ABI SDK (`nyznet_sdk.dll` / `libnyznet_sdk.so`).
// Suitable for ASP.NET Core backends, desktop apps, and game launchers (.NET 6+ / Unity).
using System;
using System.Runtime.InteropServices;
using System.Text;

namespace NyzNet.Sdk
{
    public static class NyzNetSdk
    {
        public const byte CodecRaw = 0;
        public const byte CodecPredict = 1;
        public const byte CodecZipPredict = 2;
        public const byte CodecPngPredict = 3;
        public const byte CodecCryptoBlind = 4;
        public const byte CodecGzipPredict = 5;
        public const byte CodecAuto = 255;

        private const string LibName = "nyznet_sdk";

        [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
        private static extern IntPtr nyznet_sdk_version();

        [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
        private static extern int nyznet_set_license_key(string? key);

        [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
        private static extern int nyznet_license_status_json(byte[] outBuf, nuint outCap);

        [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
        private static extern int nyznet_pack_buffer(byte codec, byte[] src, nuint srcLen, out IntPtr outPtr, out nuint outLen);

        [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
        private static extern int nyznet_unpack_buffer(byte[] src, nuint srcLen, out IntPtr outPtr, out nuint outLen);

        [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
        private static extern int nyznet_evaluate_policy_json(
            string configJson,
            string? clientHeader,
            string? authHeader,
            string path,
            byte[] outBuf,
            nuint outCap
        );

        [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
        private static extern int nyznet_pack_file(byte codec, string srcPath, string dstPath);

        [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
        private static extern int nyznet_unpack_file(string srcPath, string dstPath);

        [DllImport(LibName, CallingConvention = CallingConvention.Cdecl)]
        private static extern void nyznet_free_buffer(IntPtr ptr, nuint len);

        public static string Version() =>
            Marshal.PtrToStringAnsi(nyznet_sdk_version()) ?? "unknown";

        public static void SetLicenseKey(string? key)
        {
            int rc = nyznet_set_license_key(key);
            if (rc != 0)
                throw new InvalidOperationException($"nyznet_set_license_key failed: {rc}");
        }

        public static string LicenseStatusJson()
        {
            var buf = new byte[4096];
            int n = nyznet_license_status_json(buf, (nuint)buf.Length);
            if (n <= 0)
                throw new InvalidOperationException($"nyznet_license_status_json failed: {n}");
            return Encoding.UTF8.GetString(buf, 0, n);
        }

        public static byte[] PackBuffer(byte[] data, byte codec = CodecAuto)
        {
            int rc = nyznet_pack_buffer(codec, data, (nuint)data.Length, out IntPtr ptr, out nuint len);
            if (rc != 0)
                throw new InvalidOperationException($"nyznet_pack_buffer failed: {rc}");
            try
            {
                var result = new byte[(int)len];
                Marshal.Copy(ptr, result, 0, result.Length);
                return result;
            }
            finally
            {
                nyznet_free_buffer(ptr, len);
            }
        }

        public static byte[] UnpackBuffer(byte[] wire)
        {
            int rc = nyznet_unpack_buffer(wire, (nuint)wire.Length, out IntPtr ptr, out nuint len);
            if (rc != 0)
                throw new InvalidOperationException($"nyznet_unpack_buffer failed: {rc}");
            try
            {
                var result = new byte[(int)len];
                Marshal.Copy(ptr, result, 0, result.Length);
                return result;
            }
            finally
            {
                nyznet_free_buffer(ptr, len);
            }
        }

        public static string EvaluatePolicyJson(string configJson, string? clientHeader, string? authHeader, string path)
        {
            var buf = new byte[4096];
            int n = nyznet_evaluate_policy_json(configJson, clientHeader, authHeader, path, buf, (nuint)buf.Length);
            if (n <= 0)
                throw new InvalidOperationException($"nyznet_evaluate_policy_json failed: {n}");
            return Encoding.UTF8.GetString(buf, 0, n);
        }

        public static void PackFile(string srcPath, string dstPath, byte codec = CodecAuto)
        {
            int rc = nyznet_pack_file(codec, srcPath, dstPath);
            if (rc != 0)
                throw new InvalidOperationException($"nyznet_pack_file failed: {rc}");
        }

        public static void UnpackFile(string srcPath, string dstPath)
        {
            int rc = nyznet_unpack_file(srcPath, dstPath);
            if (rc != 0)
                throw new InvalidOperationException($"nyznet_unpack_file failed: {rc}");
        }
    }
}
