using System;
using System.Collections.Generic;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;

namespace Vigil;

sealed class SecretStore {
    const uint CryptProtectUiForbidden = 0x01;
    readonly string file;
    readonly bool persist;
    readonly object gate = new();
    Dictionary<string, string> map;

    [StructLayout(LayoutKind.Sequential)]
    struct DataBlob {
        public int cbData;
        public IntPtr pbData;
    }

    [DllImport("crypt32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
    static extern bool CryptProtectData(
        ref DataBlob pDataIn,
        string? szDataDescr,
        IntPtr pOptionalEntropy,
        IntPtr pvReserved,
        IntPtr pPromptStruct,
        uint dwFlags,
        out DataBlob pDataOut);

    [DllImport("crypt32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
    static extern bool CryptUnprotectData(
        ref DataBlob pDataIn,
        IntPtr ppszDataDescr,
        IntPtr pOptionalEntropy,
        IntPtr pvReserved,
        IntPtr pPromptStruct,
        uint dwFlags,
        out DataBlob pDataOut);

    [DllImport("kernel32.dll", SetLastError = true)]
    static extern IntPtr LocalFree(IntPtr hMem);

    public SecretStore(string folder, bool persist) {
        this.persist = persist;
        file = Path.Combine(folder, "secrets.dat");
        map = persist ? ReadFromDisk() : new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
    }

    public string Get(string provider) {
        if (string.IsNullOrWhiteSpace(provider)) return "";
        lock (gate) return map.TryGetValue(provider.Trim(), out var v) ? v : "";
    }

    public bool Has(string provider) => !string.IsNullOrWhiteSpace(Get(provider));

    public void Set(string provider, string value) {
        if (string.IsNullOrWhiteSpace(provider)) return;
        var key = provider.Trim().ToLowerInvariant();
        var clean = (value ?? "").Trim();
        lock (gate) {
            if (clean == "") map.Remove(key);
            else map[key] = clean;
            if (persist) WriteToDisk(map);
        }
    }

    public Dictionary<string, object> Summaries(IEnumerable<string> providers) {
        var result = new Dictionary<string, object>();
        lock (gate) {
            foreach (var p in providers) {
                map.TryGetValue(p, out var val);
                val ??= "";
                result[p] = new { hasKey = val != "", mask = Mask(val) };
            }
        }
        return result;
    }

    public static string Mask(string secret) {
        if (string.IsNullOrEmpty(secret)) return "";
        if (secret.Length <= 8) return "••••";
        return secret[..4] + "••••" + secret[^4..];
    }

    Dictionary<string, string> ReadFromDisk() {
        try {
            if (!File.Exists(file)) return new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            var cipher = File.ReadAllBytes(file);
            if (cipher.Length == 0) return new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            var plain = Unprotect(cipher);
            var json = Encoding.UTF8.GetString(plain);
            var parsed = JsonSerializer.Deserialize<Dictionary<string, string>>(json);
            return parsed != null
                ? new Dictionary<string, string>(parsed, StringComparer.OrdinalIgnoreCase)
                : new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        } catch {
            return new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        }
    }

    void WriteToDisk(Dictionary<string, string> data) {
        var json = JsonSerializer.Serialize(data);
        var plain = Encoding.UTF8.GetBytes(json);
        var cipher = Protect(plain);
        var tmp = file + ".tmp";
        File.WriteAllBytes(tmp, cipher);
        File.Move(tmp, file, true);
    }

    static byte[] Protect(byte[] plain) {
        var input = ToBlob(plain);
        DataBlob output = default;
        try {
            if (!CryptProtectData(ref input, "VigilDevCloudKeys", IntPtr.Zero, IntPtr.Zero, IntPtr.Zero, CryptProtectUiForbidden, out output))
                throw new IOException("无法使用 Windows 本机加密保存密钥");
            return FromBlob(output);
        } finally {
            if (input.pbData != IntPtr.Zero) Marshal.FreeHGlobal(input.pbData);
            if (output.pbData != IntPtr.Zero) LocalFree(output.pbData);
        }
    }

    static byte[] Unprotect(byte[] cipher) {
        var input = ToBlob(cipher);
        DataBlob output = default;
        try {
            if (!CryptUnprotectData(ref input, IntPtr.Zero, IntPtr.Zero, IntPtr.Zero, IntPtr.Zero, CryptProtectUiForbidden, out output))
                throw new IOException("密钥解密失败");
            return FromBlob(output);
        } finally {
            if (input.pbData != IntPtr.Zero) Marshal.FreeHGlobal(input.pbData);
            if (output.pbData != IntPtr.Zero) LocalFree(output.pbData);
        }
    }

    static DataBlob ToBlob(byte[] bytes) {
        var ptr = Marshal.AllocHGlobal(bytes.Length);
        Marshal.Copy(bytes, 0, ptr, bytes.Length);
        return new DataBlob { cbData = bytes.Length, pbData = ptr };
    }

    static byte[] FromBlob(DataBlob blob) {
        var bytes = new byte[blob.cbData];
        Marshal.Copy(blob.pbData, bytes, 0, blob.cbData);
        return bytes;
    }
}
