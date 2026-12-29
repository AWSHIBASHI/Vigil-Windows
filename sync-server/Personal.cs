sealed partial class Store
{
    record Blob(string Data);
    record Commit(long BaseVersion, string RequestId, string Envelope, string Manifest, string[] Objects);
    record Move(long BaseVersion, string RequestId, string Password);
    record Confirm(string Password);

    static long Head(SessionDb db, string owner) => (long)db.Value("SELECT head FROM accounts WHERE id=@0", owner)!;
    static byte[] Decode(string value, int max)
    {
        Require(value.Length <= 4 * ((max + 2) / 3), 413, "too_large");
        try
        {
            var data = Convert.FromBase64String(value);
            Require(data.Length > 0 && data.Length <= max && Convert.ToBase64String(data) == value);
            return data;
        }
        catch (FormatException) { throw new Rejected(400, "invalid_base64"); }
    }
    static long Once(SessionDb db, string owner, string scope, string id, object body, Func<long> write)
    {
        Require(Id(id));
        var digest = Hash(System.Text.Json.JsonSerializer.Serialize(body));
        var old = db.Rows("SELECT digest,result FROM receipts WHERE owner=@0 AND scope=@1 AND request=@2",
            r => new { hash = r.GetString(0), result = r.GetInt64(1) }, owner, scope, id).SingleOrDefault();
        if (old != null)
        {
            Require(old.hash == digest, 409, "request_reused");
            return old.result;
        }
        var result = write();
        db.Run("INSERT INTO receipts VALUES(@0,@1,@2,@3,@4,@5)", owner, scope, id, digest, result, Now);
        return result;
    }
    void Space(SessionDb db, string owner, int bytes)
    {
        var used = (long)db.Value("""
            SELECT coalesce((SELECT sum(length(data)) FROM blobs WHERE owner=@0),0)
                 + coalesce((SELECT sum(length(manifest)) FROM versions WHERE owner=@0),0)
            """, owner)!;
        var drive = new DriveInfo(Path.GetPathRoot(new Microsoft.Data.Sqlite.SqliteConnectionStringBuilder(connectionString).DataSource)!);
        Require(used + bytes <= 512L * 1024 * 1024 && drive.AvailableFreeSpace > 2147483648L + bytes, 507, "capacity");
    }
    static void Collect(SessionDb db)
    {
        db.Run("DELETE FROM versions WHERE created<@0 AND id<>(SELECT head FROM accounts WHERE id=versions.owner)", Now - 30 * Day);
        db.Run("DELETE FROM blobs WHERE created<@0 AND NOT EXISTS (SELECT 1 FROM refs WHERE owner=blobs.owner AND blob=blobs.id)", Now - Day);
        db.Run("DELETE FROM receipts WHERE created<@0", Now - 90 * Day);
    }
    void PersonalRoutes(RouteGroupBuilder group)
    {
        var api = group.MapGroup("personal");
        Map<Empty>(api, "GET", "versions", "reader", (db, s, x, c) =>
        {
            Collect(db);
            return new
            {
                writer = s.Role == "writer",
                accountId = s.Owner,
                head = Head(db, s.Owner),
                envelope = db.Value("SELECT envelope FROM accounts WHERE id=@0", s.Owner),
                versions = db.Rows("SELECT id,created FROM versions WHERE owner=@0 ORDER BY id DESC",
                    r => new { id = r.GetInt64(0), createdAt = r.GetInt64(1) }, s.Owner)
            };
        });
        Map<Empty>(api, "GET", "versions/{id:long}", "reader", (db, s, x, c) =>
        {
            var version = c.Request.RouteValues["id"];
            var manifest = db.Value("SELECT manifest FROM versions WHERE owner=@0 AND id=@1 AND (created>=@2 OR id=@3)",
                s.Owner, version, Now - 30 * Day, Head(db, s.Owner)) as byte[] ?? throw new Rejected(404, "missing");
            return new
            {
                manifest = Convert.ToBase64String(manifest),
                objects = db.Rows("SELECT blob FROM refs WHERE owner=@0 AND version=@1 ORDER BY rowid", r => r.GetString(0), s.Owner, version)
            };
        });
        Map<Blob>(api, "PUT", "objects/{id}", "writer", (db, s, x, c) =>
        {
            string id = (string)c.Request.RouteValues["id"]!;
            Require(Id(id));
            var data = Decode(x.Data, 8 * 1024 * 1024);
            if (db.Value("SELECT data FROM blobs WHERE owner=@0 AND id=@1", s.Owner, id) is byte[] old)
                Require(old.SequenceEqual(data), 409, "immutable");
            else
            {
                Space(db, s.Owner, data.Length);
                db.Run("INSERT INTO blobs VALUES(@0,@1,@2,@3)", s.Owner, id, data, Now);
            }
            return new { ok = true };
        });
        Map<Empty>(api, "GET", "objects/{id}", "reader", (db, s, x, c) =>
        {
            var data = db.Value("SELECT data FROM blobs WHERE owner=@0 AND id=@1", s.Owner, c.Request.RouteValues["id"]) as byte[]
                ?? throw new Rejected(404, "missing");
            return new { data = Convert.ToBase64String(data) };
        });
        Map<Commit>(api, "POST", "commit", "writer", (db, s, x, c) => new
        {
            head = Once(db, s.Owner, "commit", x.RequestId, x, () =>
        {
            Require(Head(db, s.Owner) == x.BaseVersion, 409, "head_changed");
            Require(x.Objects.Length <= 50000 && x.Objects.All(Id) && x.Objects.Distinct().Count() == x.Objects.Length);
            Decode(x.Envelope, 65536);
            var manifest = Decode(x.Manifest, 16 * 1024 * 1024);
            Space(db, s.Owner, manifest.Length);
            long next = x.BaseVersion + 1;
            db.Run("INSERT INTO versions VALUES(@0,@1,@2,@3)", s.Owner, next, manifest, Now);
            foreach (var id in x.Objects)
            {
                Require(db.Value("SELECT 1 FROM blobs WHERE owner=@0 AND id=@1", s.Owner, id) != null, 409, "missing_object");
                db.Run("INSERT INTO refs VALUES(@0,@1,@2)", s.Owner, next, id);
            }
            db.Run("UPDATE accounts SET head=@1,envelope=@2 WHERE id=@0", s.Owner, next, x.Envelope);
            return next;
        })
        });
        Map<Move>(api, "POST", "takeover", "reader", (db, s, x, c) =>
        {
            Verify(db, s.Owner, x.Password);
            var head = Once(db, s.Owner, "move", x.RequestId, new { x.BaseVersion, s.Hash }, () =>
            {
                Require(Head(db, s.Owner) == x.BaseVersion, 409, "head_changed");
                Revoke(db, s.Owner, s.Hash);
                db.Run("UPDATE sessions SET role='writer' WHERE hash=@0", s.Hash);
                return x.BaseVersion;
            });
            return new { writer = true, head };
        }).RequireRateLimiting("auth");
        Map<Confirm>(api, "DELETE", "", "writer", (db, s, x, c) =>
        {
            Verify(db, s.Owner, x.Password);
            db.Run("DELETE FROM versions WHERE owner=@0", s.Owner);
            db.Run("DELETE FROM blobs WHERE owner=@0", s.Owner);
            db.Run("DELETE FROM receipts WHERE owner=@0 AND scope IN ('commit','move')", s.Owner);
            db.Run("UPDATE accounts SET head=0,envelope='',generation=generation+1 WHERE id=@0", s.Owner);
            db.Run("UPDATE sessions SET role='reader' WHERE hash=@0", s.Hash);
            db.Run("INSERT INTO deletions VALUES(@0,'personal','all',@1)", s.Owner, Now);
            return new { head = 0, writer = false };
        }).RequireRateLimiting("auth");
    }
}
