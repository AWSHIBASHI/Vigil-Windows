using System;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Threading;
using System.Threading.Tasks;

namespace Vigil;

sealed record InvitePayload(
    [property: JsonPropertyName("v")] int V,
    [property: JsonPropertyName("relayUrl")] string RelayUrl,
    [property: JsonPropertyName("roomId")] string RoomId,
    [property: JsonPropertyName("roomSecret")] string RoomSecret,
    [property: JsonPropertyName("hostNickname")] string HostNickname,
    [property: JsonPropertyName("guestNickname")] string GuestNickname,
    [property: JsonPropertyName("includeCloud")] bool IncludeCloud,
    [property: JsonPropertyName("cloudProvider")] string CloudProvider,
    [property: JsonPropertyName("cloudModel")] string CloudModel,
    [property: JsonPropertyName("cloudCustomUrl")] string CloudCustomUrl,
    [property: JsonPropertyName("cloudDirectDomestic")] bool CloudDirectDomestic,
    [property: JsonPropertyName("cloudApiKey")] string CloudApiKey);

sealed record PartnerReaction(
    [property: JsonPropertyName("fromMember")] string FromMember,
    [property: JsonPropertyName("date")] string Date,
    [property: JsonPropertyName("sticker")] string Sticker,
    [property: JsonPropertyName("note")] string Note,
    [property: JsonPropertyName("updatedAt")] long UpdatedAt);

static class PartnerSync {
    public const string InvitePrefix = "VIGIL1:";
    const int SaltSize = 16;
    const int NonceSize = 12;
    const int TagSize = 16;
    const int KeySize = 32;
    const int Pbkdf2Iterations = 100_000;
    const string BadInviteMessage = "暗号不正确或邀请口令不完整，请核对后重试";

    static readonly JsonSerializerOptions JsonOpts = new() {
        PropertyNameCaseInsensitive = true
    };

    // 独立于国产云端 AI 通道的双 HttpClient：默认走系统代理（适配 *.workers.dev），也支持切换直连
    static readonly HttpClient proxyClient = BuildClient(useProxy: true);
    static readonly HttpClient directClient = BuildClient(useProxy: false);

    static HttpClient BuildClient(bool useProxy) => new(new HttpClientHandler {
        AllowAutoRedirect = false,
        UseProxy = useProxy,
        AutomaticDecompression = DecompressionMethods.GZip | DecompressionMethods.Deflate
    }) { Timeout = TimeSpan.FromSeconds(12) };

    static HttpClient PickClient(bool useSystemProxy) => useSystemProxy ? proxyClient : directClient;

    public static string NewRoomId() =>
        "r_" + Convert.ToHexString(RandomNumberGenerator.GetBytes(6)).ToLowerInvariant();

    public static string NewRoomSecret() =>
        Convert.ToHexString(RandomNumberGenerator.GetBytes(32)).ToLowerInvariant();

    public static string ComputeRoomAuth(string roomId, string roomSecret) {
        var input = Encoding.UTF8.GetBytes((roomId ?? "").Trim() + ":" + (roomSecret ?? "").Trim());
        var hash = SHA256.HashData(input);
        return Convert.ToHexString(hash).ToLowerInvariant();
    }

    public static string NormalizeRelayUrl(string relayUrl) {
        var raw = (relayUrl ?? "").Trim().TrimEnd('/');
        if (string.IsNullOrWhiteSpace(raw))
            throw new InvalidOperationException("请先填写伴侣中继服务地址");
        if (!Uri.TryCreate(raw, UriKind.Absolute, out var uri))
            throw new InvalidOperationException("中继服务地址格式无效");
        if (!uri.IsLoopback && !uri.Scheme.Equals("https", StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException("出于安全考虑，公网中继地址仅支持 HTTPS");
        if (!uri.Scheme.Equals("https", StringComparison.OrdinalIgnoreCase) && !uri.Scheme.Equals("http", StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException("中继服务地址仅支持 HTTP/HTTPS 协议");
        return uri.ToString().TrimEnd('/');
    }

    public static string CreateInvite(InvitePayload payload, string passphrase) {
        var pass = (passphrase ?? "").Trim();
        if (pass.Length < 4)
            throw new InvalidOperationException("请设置至少 4 位的共享暗号");
        if (payload == null)
            throw new InvalidOperationException("邀请参数为空");

        var normalizedRelay = NormalizeRelayUrl(payload.RelayUrl);
        var roomId = (payload.RoomId ?? "").Trim();
        var roomSecret = (payload.RoomSecret ?? "").Trim();
        if (roomId == "" || roomSecret == "")
            throw new InvalidOperationException("缺少房间标识或密钥");

        var cleanPayload = payload with {
            V = 1,
            RelayUrl = normalizedRelay,
            RoomId = roomId,
            RoomSecret = roomSecret,
            HostNickname = string.IsNullOrWhiteSpace(payload.HostNickname) ? "我" : payload.HostNickname.Trim(),
            GuestNickname = string.IsNullOrWhiteSpace(payload.GuestNickname) ? "TA" : payload.GuestNickname.Trim(),
            CloudProvider = (payload.CloudProvider ?? "").Trim(),
            CloudModel = (payload.CloudModel ?? "").Trim(),
            CloudCustomUrl = (payload.CloudCustomUrl ?? "").Trim(),
            CloudApiKey = payload.IncludeCloud ? (payload.CloudApiKey ?? "").Trim() : ""
        };

        var plaintext = Encoding.UTF8.GetBytes(JsonSerializer.Serialize(cleanPayload, JsonOpts));
        var salt = new byte[SaltSize];
        var nonce = new byte[NonceSize];
        var tag = new byte[TagSize];
        var ciphertext = new byte[plaintext.Length];
        RandomNumberGenerator.Fill(salt);
        RandomNumberGenerator.Fill(nonce);

        var key = Rfc2898DeriveBytes.Pbkdf2(
            Encoding.UTF8.GetBytes(pass),
            salt,
            Pbkdf2Iterations,
            HashAlgorithmName.SHA256,
            KeySize);
        try {
            using var aes = new AesGcm(key, TagSize);
            aes.Encrypt(nonce, plaintext, ciphertext, tag);
        } finally {
            CryptographicOperations.ZeroMemory(key);
            CryptographicOperations.ZeroMemory(plaintext);
        }

        var packed = new byte[SaltSize + NonceSize + TagSize + ciphertext.Length];
        Buffer.BlockCopy(salt, 0, packed, 0, SaltSize);
        Buffer.BlockCopy(nonce, 0, packed, SaltSize, NonceSize);
        Buffer.BlockCopy(tag, 0, packed, SaltSize + NonceSize, TagSize);
        Buffer.BlockCopy(ciphertext, 0, packed, SaltSize + NonceSize + TagSize, ciphertext.Length);

        return InvitePrefix + Base64UrlEncode(packed);
    }

    public static InvitePayload DecryptInvite(string code, string passphrase) {
        var pass = (passphrase ?? "").Trim();
        if (pass.Length < 4)
            throw new InvalidDataException(BadInviteMessage);

        // 兼容聊天工具复制粘贴时可能混入的换行或空格
        var compact = new string((code ?? "").Where(c => !char.IsWhiteSpace(c)).ToArray());
        if (!compact.StartsWith(InvitePrefix, StringComparison.Ordinal))
            throw new InvalidDataException(BadInviteMessage);

        byte[] packed;
        try {
            packed = Base64UrlDecode(compact[InvitePrefix.Length..]);
        } catch {
            throw new InvalidDataException(BadInviteMessage);
        }

        const int headerLen = SaltSize + NonceSize + TagSize;
        if (packed.Length <= headerLen + 1)
            throw new InvalidDataException(BadInviteMessage);

        var salt = packed[..SaltSize];
        var nonce = packed[SaltSize..(SaltSize + NonceSize)];
        var tag = packed[(SaltSize + NonceSize)..headerLen];
        var ciphertext = packed[headerLen..];
        var plaintext = new byte[ciphertext.Length];

        var key = Rfc2898DeriveBytes.Pbkdf2(
            Encoding.UTF8.GetBytes(pass),
            salt,
            Pbkdf2Iterations,
            HashAlgorithmName.SHA256,
            KeySize);
        try {
            using var aes = new AesGcm(key, TagSize);
            aes.Decrypt(nonce, ciphertext, tag, plaintext);
            var json = Encoding.UTF8.GetString(plaintext);
            var payload = JsonSerializer.Deserialize<InvitePayload>(json, JsonOpts);
            if (payload == null
                || payload.V != 1
                || string.IsNullOrWhiteSpace(payload.RoomId)
                || string.IsNullOrWhiteSpace(payload.RoomSecret)
                || string.IsNullOrWhiteSpace(payload.RelayUrl)) {
                throw new InvalidDataException(BadInviteMessage);
            }
            var normalizedRelay = NormalizeRelayUrl(payload.RelayUrl);
            return payload with {
                RelayUrl = normalizedRelay,
                RoomId = payload.RoomId.Trim(),
                RoomSecret = payload.RoomSecret.Trim(),
                HostNickname = string.IsNullOrWhiteSpace(payload.HostNickname) ? "TA" : payload.HostNickname.Trim(),
                GuestNickname = string.IsNullOrWhiteSpace(payload.GuestNickname) ? "我" : payload.GuestNickname.Trim(),
                CloudProvider = (payload.CloudProvider ?? "").Trim(),
                CloudModel = (payload.CloudModel ?? "").Trim(),
                CloudCustomUrl = (payload.CloudCustomUrl ?? "").Trim(),
                CloudApiKey = (payload.CloudApiKey ?? "").Trim()
            };
        } catch (InvalidDataException) {
            throw;
        } catch {
            throw new InvalidDataException(BadInviteMessage);
        } finally {
            CryptographicOperations.ZeroMemory(key);
            CryptographicOperations.ZeroMemory(plaintext);
        }
    }

    public static async Task<(bool ok, long ms, string message)> TestRelayAsync(
        string relayUrl,
        bool useSystemProxy,
        CancellationToken ct) {
        var sw = Stopwatch.StartNew();
        try {
            var baseUrl = NormalizeRelayUrl(relayUrl);
            var client = PickClient(useSystemProxy);
            using var req = new HttpRequestMessage(HttpMethod.Get, baseUrl + "/health");
            using var res = await client.SendAsync(req, ct);
            var body = await res.Content.ReadAsStringAsync(ct);
            sw.Stop();
            if (!res.IsSuccessStatusCode)
                return (false, sw.ElapsedMilliseconds, FriendlyStatusError(res.StatusCode));

            bool healthy = true;
            try {
                using var doc = JsonDocument.Parse(body);
                if (doc.RootElement.TryGetProperty("ok", out var okEl) && okEl.ValueKind == JsonValueKind.False)
                    healthy = false;
            } catch {
                // 非 JSON 时只要 HTTP 2xx 仍视为连通，但提示检查地址
                return (false, sw.ElapsedMilliseconds, "目标地址响应格式不符，请确认填写的是 Vigil 伴侣中继地址");
            }
            if (!healthy)
                return (false, sw.ElapsedMilliseconds, "中继服务健康检查未通过");

            var mode = useSystemProxy ? "跟随系统代理" : "直连模式";
            return (true, sw.ElapsedMilliseconds, $"伴侣中继连接正常 · {mode} · 耗时 {sw.ElapsedMilliseconds} ms");
        } catch (Exception ex) {
            sw.Stop();
            return (false, sw.ElapsedMilliseconds, FriendlyNetworkError(ex, useSystemProxy));
        }
    }

    public static async Task<(bool ok, string snapshotJson, string error)> SyncAsync(
        string relayUrl,
        string roomId,
        string roomSecret,
        string memberId,
        bool useSystemProxy,
        string date,
        string[] weekDates,
        JsonElement? presence,
        JsonElement? dayPayload,
        CancellationToken ct) {
        try {
            var baseUrl = NormalizeRelayUrl(relayUrl);
            var cleanRoom = (roomId ?? "").Trim();
            var cleanSecret = (roomSecret ?? "").Trim();
            var cleanMember = (memberId ?? "").Trim();
            var cleanDate = (date ?? "").Trim();
            if (cleanRoom == "" || cleanSecret == "")
                return (false, "", "未找到伴侣房间凭证，请重新配对");
            if (cleanMember == "" || cleanDate == "")
                return (false, "", "伴侣同步参数不完整");

            var auth = ComputeRoomAuth(cleanRoom, cleanSecret);
            var client = PickClient(useSystemProxy);
            var escRoom = Uri.EscapeDataString(cleanRoom);
            var escMember = Uri.EscapeDataString(cleanMember);
            var escDate = Uri.EscapeDataString(cleanDate);

            if (presence.HasValue && presence.Value.ValueKind == JsonValueKind.Object) {
                using var putPres = new HttpRequestMessage(HttpMethod.Put, $"{baseUrl}/v1/room/{escRoom}/presence/{escMember}");
                putPres.Headers.Add("X-Room-Auth", auth);
                putPres.Content = new StringContent(presence.Value.GetRawText(), Encoding.UTF8, "application/json");
                using var resPres = await client.SendAsync(putPres, ct);
                if (!resPres.IsSuccessStatusCode)
                    return (false, "", FriendlyStatusError(resPres.StatusCode));
            }

            if (dayPayload.HasValue && dayPayload.Value.ValueKind == JsonValueKind.Object) {
                using var putDay = new HttpRequestMessage(HttpMethod.Put, $"{baseUrl}/v1/room/{escRoom}/day/{escDate}/{escMember}");
                putDay.Headers.Add("X-Room-Auth", auth);
                putDay.Content = new StringContent(dayPayload.Value.GetRawText(), Encoding.UTF8, "application/json");
                using var resDay = await client.SendAsync(putDay, ct);
                if (!resDay.IsSuccessStatusCode)
                    return (false, "", FriendlyStatusError(resDay.StatusCode));
            }

            var daysJoined = weekDates != null && weekDates.Length > 0
                ? string.Join(",", weekDates.Where(x => !string.IsNullOrWhiteSpace(x)).Select(x => x.Trim()))
                : cleanDate;
            var snapUrl = $"{baseUrl}/v1/room/{escRoom}/snapshot?date={escDate}&days={Uri.EscapeDataString(daysJoined)}";
            using var getSnap = new HttpRequestMessage(HttpMethod.Get, snapUrl);
            getSnap.Headers.Add("X-Room-Auth", auth);
            using var resSnap = await client.SendAsync(getSnap, ct);
            var snapBody = await resSnap.Content.ReadAsStringAsync(ct);
            if (!resSnap.IsSuccessStatusCode)
                return (false, "", FriendlyStatusError(resSnap.StatusCode));

            using var _ = JsonDocument.Parse(snapBody);
            return (true, snapBody, "");
        } catch (Exception ex) {
            return (false, "", FriendlyNetworkError(ex, useSystemProxy));
        }
    }

    public static async Task<(bool ok, PartnerReaction? reaction, string error)> SendReactionAsync(
        string relayUrl,
        string roomId,
        string roomSecret,
        bool useSystemProxy,
        string fromMember,
        string date,
        string sticker,
        string note,
        CancellationToken ct) {
        try {
            var baseUrl = NormalizeRelayUrl(relayUrl);
            var cleanRoom = (roomId ?? "").Trim();
            var cleanSecret = (roomSecret ?? "").Trim();
            var cleanMember = (fromMember ?? "").Trim();
            var cleanDate = (date ?? "").Trim();
            var cleanSticker = (sticker ?? "").Trim();
            var cleanNote = (note ?? "").Trim();
            if (cleanNote.Length > 80) cleanNote = cleanNote[..80];

            if (cleanRoom == "" || cleanSecret == "")
                return (false, null, "未找到伴侣房间凭证，请重新配对");
            if (cleanMember == "" || cleanDate == "" || cleanSticker == "")
                return (false, null, "回应内容不完整");

            var reaction = new PartnerReaction(
                cleanMember,
                cleanDate,
                cleanSticker,
                cleanNote,
                DateTimeOffset.UtcNow.ToUnixTimeMilliseconds());

            var auth = ComputeRoomAuth(cleanRoom, cleanSecret);
            var client = PickClient(useSystemProxy);
            var escRoom = Uri.EscapeDataString(cleanRoom);

            using var req = new HttpRequestMessage(HttpMethod.Post, $"{baseUrl}/v1/room/{escRoom}/react");
            req.Headers.Add("X-Room-Auth", auth);
            req.Content = new StringContent(JsonSerializer.Serialize(reaction, JsonOpts), Encoding.UTF8, "application/json");
            using var res = await client.SendAsync(req, ct);
            if (!res.IsSuccessStatusCode)
                return (false, null, FriendlyStatusError(res.StatusCode));

            return (true, reaction, "");
        } catch (Exception ex) {
            return (false, null, FriendlyNetworkError(ex, useSystemProxy));
        }
    }

    static string FriendlyStatusError(HttpStatusCode code) => code switch {
        HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden => "房间鉴权失败，请确认双方使用同一邀请口令或重新配对",
        HttpStatusCode.NotFound => "中继接口路径不存在（404），请检查 Worker 地址",
        HttpStatusCode.RequestEntityTooLarge => "同步数据超出单次上限（413）",
        HttpStatusCode.TooManyRequests => "同步请求过于频繁（429），请稍后再试",
        HttpStatusCode.BadRequest => "同步数据格式不被中继接受（400）",
        _ => $"伴侣中继返回异常（{(int)code}）"
    };

    static string FriendlyNetworkError(Exception ex, bool useSystemProxy) {
        if (ex is InvalidOperationException or InvalidDataException) return ex.Message;
        if (ex is HttpRequestException hre) {
            if (hre.StatusCode.HasValue) return FriendlyStatusError(hre.StatusCode.Value);
            return useSystemProxy
                ? "无法连接伴侣中继服务，请检查网络或代理设置"
                : "直连伴侣中继失败，若使用 workers.dev 请开启“跟随系统代理”";
        }
        if (ex is TaskCanceledException) {
            return useSystemProxy
                ? "连接伴侣中继超时（12 秒），请检查代理或网络"
                : "直连伴侣中继超时（12 秒），若使用 workers.dev 请开启“跟随系统代理”";
        }
        if (ex is JsonException)
            return "中继返回内容无法解析，请确认服务地址正确";
        return "伴侣同步暂不可用：" + ex.Message;
    }

    static string Base64UrlEncode(byte[] data) =>
        Convert.ToBase64String(data).TrimEnd('=').Replace('+', '-').Replace('/', '_');

    static byte[] Base64UrlDecode(string text) {
        var s = text.Replace('-', '+').Replace('_', '/');
        switch (s.Length % 4) {
            case 0: break;
            case 2: s += "=="; break;
            case 3: s += "="; break;
            default: throw new FormatException("Invalid Base64Url length");
        }
        return Convert.FromBase64String(s);
    }
}
