using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Builder;
using Xunit;

public partial class ApiTests : IAsyncLifetime
{
    readonly string file = Path.Combine(Path.GetTempPath(), Guid.NewGuid() + ".sqlite");
    readonly string code = Guid.NewGuid().ToString("N");
    readonly string code2 = Guid.NewGuid().ToString("N");
    readonly string password = Guid.NewGuid().ToString("N");
    readonly HttpClient http = new(new HttpClientHandler { UseProxy = false });
    WebApplication app = null!;
    string host = "";
    string a = "", b = "";
    public async Task InitializeAsync()
    {
        app = Program.Build(["--urls=http://127.0.0.1:0", "--VIGIL_DB="+file,
            "--VIGIL_USER1=alice","--VIGIL_USER2=bob","--VIGIL_CODE1="+code,"--VIGIL_CODE2="+code2]);
        await app.StartAsync();
        host = app.Urls.Single() + "/v2/";
    }
    public async Task DisposeAsync()
    {
        http.Dispose();
        await app.DisposeAsync();
        File.Delete(file);
    }
    async Task<JsonNode> Call(string method, string route, string token = "", object? body = null, int status = 200)
    {
        using var request = new HttpRequestMessage(new HttpMethod(method), host + route);
        if (body != null) request.Content = JsonContent.Create(body);
        if (token != "") request.Headers.Authorization = new("Bearer", token);
        using var response = await http.SendAsync(request);
        Assert.True((int)response.StatusCode == status, $"{method} {route} expected {status}, got {response.StatusCode}");
        return (await response.Content.ReadFromJsonAsync<JsonNode>())!;
    }
    async Task<string> Activate()
    {
        var result = await Call("POST", "activate", "", new { username = "alice", password, code });
        a = result["token"]!.ToString();
        b = (await Call("POST", "activate", "", new { username = "bob", password, code = code2 }))["token"]!.ToString();
        return result["recoveryCode"]!.ToString();
    }
    async Task<string> Login() =>
        (await Call("POST", "account/login", "", new { username = "alice", password }))["token"]!.ToString();

    [Fact]
    public async Task RecoveryIsOneTimeAndRevokesSessions()
    {
        Assert.Equal("vigil-sync", (await Call("GET", "../health"))["service"]!.ToString());
        var recovery = await Activate();
        await Call("POST", "activate", "", new { username = "alice", password, code }, 401);
        var reset = new { username = "alice", password = password + "x", code = recovery };
        await Call("POST", "account/recover", "", reset);
        await Call("POST", "account/recover", "", reset, 401);
        await Call("GET", "personal/versions", a, null, 401);
        await Call("POST", "account/login", "", new { username = "alice", password }, 401);
        await Call("POST", "account/logout", b, new { });
        await Call("GET", "personal/versions", b, null, 401);
    }

    const string blob = "personal/objects/abc", versions = "personal/versions", commit = "personal/commit", takeover = "personal/takeover";
    static string Enc(string s) => Convert.ToBase64String(System.Text.Encoding.UTF8.GetBytes(s));
    object Commit(long v, string id) => new { baseVersion = v, requestId = id, envelope = Enc("wrapped"), manifest = Enc("sealed" + id), objects = new[] { "abc" } };

    [Fact]
    public async Task ImmutableObjectsAndVersionChecksAreAccountScoped()
    {
        await Activate();
        var data = Enc("test");
        await Call("POST", commit, a, Commit(0, "save"), 409);
        await Call("PUT", blob, a, new { data });
        await Call("PUT", blob, a, new { data });
        await Call("PUT", blob, a, new { data = Enc("other") }, 409);
        await Call("GET", blob, b, null, 404);
        await Call("POST", commit, b, Commit(0, "save"), 409);
        await Call("POST", commit, a, Commit(0, "save"));
        await Call("POST", commit, a, Commit(0, "save"));
        await Call("POST", commit, a, Commit(1, "save"), 409);
        await Call("POST", commit, a, Commit(0, "again"), 409);
        var reader = await Login();
        Assert.False((await Call("GET", versions, reader))["writer"]!.GetValue<bool>());
        Assert.Equal(data, (await Call("GET", blob, reader))["data"]!.ToString());
        Assert.Equal(Enc("sealedsave"), (await Call("GET", versions + "/1", reader))["manifest"]!.ToString());
        await Call("PUT", blob, reader, new { data }, 403);
        await Call("POST", takeover, reader, new { baseVersion = 0, password, requestId = "move" }, 409);
        var move = new { baseVersion = 1, password, requestId = "move" };
        await Call("POST", takeover, reader, move);
        await Call("POST", takeover, reader, move);
        await Call("GET", versions, a, null, 401);
        await Call("POST", commit, reader, Commit(1, "again"));
        await Call("DELETE", "personal", reader, new { password = "incorrect" }, 401);
        await Call("DELETE", "personal", reader, new { password });
        await Call("GET", blob, await Login(), null, 404);
    }
}
