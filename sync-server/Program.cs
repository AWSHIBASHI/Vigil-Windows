using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Data.Sqlite;

public partial class Program
{
    public static void Main(string[] args)
    {
        if (args is ["backup", var pub, var output])
            Export(Environment.GetEnvironmentVariable("VIGIL_DB") ?? throw new InvalidOperationException("Set VIGIL_DB."), pub, output);
        else if (args is ["verify-backup", var key, var file]) VerifyBackup(key, file);
        else if (args.Length == 0) Build(args).Run();
        else throw new InvalidOperationException("Expected backup or verify-backup and two paths.");
    }

    public static WebApplication Build(string[] args)
    {
        var builder = WebApplication.CreateBuilder(args);
        builder.Logging.ClearProviders();
        var config = builder.Configuration;
        var urls = config["urls"] ?? "http://127.0.0.1:5189";
        if (urls.Split(';').Any(s => !Uri.TryCreate(s, UriKind.Absolute, out var u)
            || u.Scheme != "http" || u.Host != "127.0.0.1"))
            throw new InvalidOperationException("Local development requires http://127.0.0.1");
        builder.WebHost.UseUrls(urls).ConfigureKestrel(k =>
        {
            k.Limits.MaxRequestBodySize = 32 * 1024 * 1024;
            k.Limits.MaxConcurrentConnections = 12;
            k.AddServerHeader = false;
        });
        builder.Services.AddRateLimiter(o =>
        {
            o.AddFixedWindowLimiter("auth", options =>
            {
                options.PermitLimit = 30;
                options.Window = TimeSpan.FromMinutes(1);
            });
            o.OnRejected = (c, ct) =>
            {
                c.HttpContext.Response.Headers.RetryAfter = "60";
                c.HttpContext.Response.StatusCode = 429;
                return new(c.HttpContext.Response.WriteAsJsonAsync(new { error = "rate_limit" }, ct));
            };
        });
        var app = builder.Build();
        var store = new Store(config);
        app.UseRateLimiter();
        app.MapGet("/health", () => new { ok = true, protocol = 2, service = "vigil-sync" });
        store.Routes(app.MapGroup("/v2"));
        return app;
    }
}

sealed class Rejected(int status, string error) : Exception(error)
{
    public int Status => status;
}

sealed class SessionDb(SqliteConnection connection, SqliteTransaction tx)
{
    SqliteCommand Command(string sql, object?[] values)
    {
        var cmd = connection.CreateCommand();
        cmd.Transaction = tx;
        cmd.CommandText = sql;
        for (int i = 0; i < values.Length; i++)
            cmd.Parameters.AddWithValue("@" + i, values[i] ?? DBNull.Value);
        return cmd;
    }
    public void Run(string sql, params object?[] values)
    {
        using var cmd = Command(sql, values);
        cmd.ExecuteNonQuery();
    }
    public object? Value(string sql, params object?[] values)
    {
        using var cmd = Command(sql, values);
        return cmd.ExecuteScalar();
    }
    public List<T> Rows<T>(string sql, Func<SqliteDataReader, T> read, params object?[] values)
    {
        using var cmd = Command(sql, values);
        using var rows = cmd.ExecuteReader();
        List<T> list = [];
        while (rows.Read()) list.Add(read(rows));
        return list;
    }
}

sealed partial class Store
{
    readonly string connectionString;
    readonly object gate = new();
    readonly PasswordHasher<string> hasher = new();
    readonly JsonSerializerOptions json = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow,
        RespectNullableAnnotations = true,
        RespectRequiredConstructorParameters = true,
        AllowDuplicateProperties = false,
        MaxDepth = 5
    };
    static long Now => DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
    const long Day = 86400000;
    static string Secret() => Convert.ToHexStringLower(RandomNumberGenerator.GetBytes(32));
    static string Hash(string s) => Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(s)));
    static bool Id(string? s) => s is { Length: >= 1 and <= 128 } && s.All(c => char.IsAsciiLetterOrDigit(c) || c is '-' or '_');
    static void Require(bool ok, int status = 400, string error = "invalid_request")
    {
        if (!ok) throw new Rejected(status, error);
    }
    public Store(IConfiguration config)
    {
        var file = config["VIGIL_DB"];
        if (file == null || !Path.IsPathFullyQualified(file))
            throw new InvalidOperationException("Set VIGIL_DB to a dedicated absolute database path.");
        connectionString = new SqliteConnectionStringBuilder { DataSource = file, Pooling = false, ForeignKeys = true, DefaultTimeout = 5 }.ToString();
        Transaction(db =>
        {
            db.Run("""
                CREATE TABLE IF NOT EXISTS accounts(
                    id TEXT PRIMARY KEY, username TEXT UNIQUE, activation TEXT, password TEXT, recovery TEXT,
                    head INTEGER DEFAULT 0, envelope TEXT DEFAULT '', generation INTEGER DEFAULT 1);
                CREATE TABLE IF NOT EXISTS sessions(
                    hash TEXT PRIMARY KEY, owner TEXT REFERENCES accounts(id), role TEXT, expires INTEGER);
                CREATE TABLE IF NOT EXISTS blobs(
                    owner TEXT REFERENCES accounts(id), id TEXT, data BLOB, created INTEGER, PRIMARY KEY(owner,id));
                CREATE TABLE IF NOT EXISTS versions(
                    owner TEXT REFERENCES accounts(id), id INTEGER, manifest BLOB, created INTEGER, PRIMARY KEY(owner,id));
                CREATE TABLE IF NOT EXISTS refs(
                    owner TEXT, version INTEGER, blob TEXT, PRIMARY KEY(owner,version,blob),
                    FOREIGN KEY(owner,version) REFERENCES versions(owner,id) ON DELETE CASCADE,
                    FOREIGN KEY(owner,blob) REFERENCES blobs(owner,id));
                CREATE INDEX IF NOT EXISTS refs_by_blob ON refs(owner,blob);
                CREATE TABLE IF NOT EXISTS receipts(
                    owner TEXT, scope TEXT, request TEXT, digest TEXT, result INTEGER, created INTEGER,
                    PRIMARY KEY(owner,scope,request));
                CREATE TABLE IF NOT EXISTS deletions(
                    owner TEXT, scope TEXT, item TEXT, created INTEGER);
                PRAGMA secure_delete=ON;
                """);
            if (db.Value("SELECT id FROM accounts LIMIT 1") == null)
            {
                for (int i = 1; i <= 2; i++)
                {
                    var name = config["VIGIL_USER" + i];
                    var code = config["VIGIL_CODE" + i];
                    if (!Id(name) || name!.Length > 32 || name != name.ToLowerInvariant()
                        || code is not { Length: >= 16 and <= 256 } || config["VIGIL_CODE1"] == config["VIGIL_CODE2"])
                        throw new InvalidOperationException("Set two distinct VIGIL_USER and VIGIL_CODE pairs.");
                    db.Run("INSERT INTO accounts(id,username,activation) VALUES(@0,@1,@2)", Secret(), name, Hash(code));
                }
            }
            return true;
        });
    }

    T Transaction<T>(Func<SessionDb, T> action)
    {
        lock (gate)
        {
            using var conn = new SqliteConnection(connectionString);
            conn.Open();
            using var tx = conn.BeginTransaction();
            var result = action(new(conn, tx));
            tx.Commit();
            return result;
        }
    }

    record Session(string Owner, string Role, string Hash);
    record Empty;
    delegate object Handle<T>(SessionDb db, Session session, T body, HttpContext ctx);

    RouteHandlerBuilder Map<T>(RouteGroupBuilder group, string method, string path, string role, Handle<T> handle)
    {
        return group.MapMethods(path, [method], async (HttpContext ctx) =>
        {
            ctx.Response.Headers.CacheControl = "no-store";
            try
            {
                var request = ctx.Request;
                T body = typeof(T) == typeof(Empty) && !request.HasJsonContentType()
                    ? (T)(object)new Empty()
                    : request.HasJsonContentType()
                        ? await request.ReadFromJsonAsync<T>(json) ?? throw new Rejected(400, "empty")
                        : throw new Rejected(400, "json_required");
                var result = Transaction(db =>
                {
                    Session session = new("", "", "");
                    if (role != "public")
                    {
                        var header = request.Headers.Authorization.ToString();
                        Require(header.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase), 401, "unauthorized");
                        var digest = Hash(header[7..]);
                        session = db.Rows("SELECT owner,role FROM sessions WHERE hash=@0 AND expires>@1",
                            r => new Session(r.GetString(0), r.GetString(1), digest), digest, Now).SingleOrDefault()
                            ?? throw new Rejected(401, "unauthorized");
                        db.Run("UPDATE sessions SET expires=@0 WHERE hash=@1 AND expires<@2", Now + 7 * Day, digest, Now + 6 * Day);
                        Require(session.Role != "closed" || path == "pair", 401, "unauthorized");
                        Require(session.Role == "closed" && path == "pair" || session.Role == role || role == "reader" && session.Role == "writer", 403, "forbidden");
                    }
                    return handle(db, session, body, ctx);
                });
                return result as IResult ?? Results.Json(result);
            }
            catch (Rejected e) { return Results.Json(new { error = e.Message }, statusCode: e.Status); }
            catch (JsonException) { return Results.Json(new { error = "invalid_json" }, statusCode: 400); }
            catch (BadHttpRequestException e) { return Results.Json(new { error = "invalid_body" }, statusCode: e.StatusCode); }
            catch (SqliteException e) { return Results.Json(new { error = "storage" }, statusCode: e.SqliteErrorCode == 13 ? 507 : 503); }
        });
    }

    string Issue(SessionDb db, string owner, string role)
    {
        var token = Secret();
        db.Run("DELETE FROM sessions WHERE expires<=@0", Now);
        db.Run("INSERT INTO sessions VALUES(@0,@1,@2,@3)", Hash(token), owner, role, Now + Day * 7);
        return token;
    }
    void Verify(SessionDb db, string owner, string password)
    {
        var stored = db.Value("SELECT password FROM accounts WHERE id=@0", owner) as string;
        Require(password.Length <= 256 && stored != null && hasher.VerifyHashedPassword(owner, stored, password) != PasswordVerificationResult.Failed, 401, "unauthorized");
    }
    record Login(string Username, string Password);
    record Signup(string Username, string Password, string Code);
    string Owner(SessionDb db, string name) => db.Value("SELECT id FROM accounts WHERE username=@0", name) as string
        ?? throw new Rejected(401, "unauthorized");
    object SetPassword(SessionDb db, Signup signup, bool activate)
    {
        Require(signup.Password.Length is >= 8 and <= 256 && signup.Code.Length <= 256);
        string owner = Owner(db, signup.Username);
        Require(db.Value(activate ? "SELECT activation FROM accounts WHERE id=@0" : "SELECT recovery FROM accounts WHERE id=@0", owner)
            as string == Hash(signup.Code), 401, "unauthorized");
        var recoveryCode = Secret();
        db.Run("UPDATE accounts SET activation=NULL,password=@0,recovery=@1 WHERE id=@2",
            hasher.HashPassword(owner, signup.Password), Hash(recoveryCode), owner);
        Revoke(db, owner);
        return activate ? new { token = Issue(db, owner, "writer"), recoveryCode, writer = true } : new { recoveryCode };
    }
    void Revoke(SessionDb db, string owner, string keep = "")
    {
        db.Run("DELETE FROM sessions WHERE owner=@0 AND hash<>@1", owner, keep);
        db.Run("UPDATE accounts SET generation=generation+1 WHERE id=@0", owner);
        OnRevoke(db, owner);
    }
    partial void OnRevoke(SessionDb db, string owner);
    partial void PartnerRoutes(RouteGroupBuilder group);
    public void Cleanup() => Transaction(db =>
    {
        Collect(db);
        db.Run("DELETE FROM sessions WHERE expires<=@0", Now);
        db.Run("DELETE FROM pair WHERE paired=0 AND expires<=@0", Now);
        db.Run("DELETE FROM days WHERE date<@0", Key(Today.AddDays(-29)));
        return true;
    });

    public void Routes(RouteGroupBuilder group)
    {
        Map<Signup>(group, "POST", "activate", "public", (db, s, x, c) => SetPassword(db, x, true)).RequireRateLimiting("auth");
        Map<Signup>(group, "POST", "account/recover", "public", (db, s, x, c) => SetPassword(db, x, false)).RequireRateLimiting("auth");
        Map<Login>(group, "POST", "account/login", "public", (db, s, x, c) =>
        {
            var owner = Owner(db, x.Username);
            Verify(db, owner, x.Password);
            return new { token = Issue(db, owner, "reader"), writer = false };
        }).RequireRateLimiting("auth");
        Map<Empty>(group, "POST", "account/logout", "reader", (db, s, x, c) =>
        {
            if (s.Role == "writer") Revoke(db, s.Owner);
            else db.Run("DELETE FROM sessions WHERE hash=@0", s.Hash);
            return new { ok = true };
        });
        PersonalRoutes(group);
        PartnerRoutes(group);
        Cleanup();
    }
}

sealed class Retention(Store store) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken cancellation)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromHours(1));
        while (await timer.WaitForNextTickAsync(cancellation))
            store.Cleanup();
    }
}
