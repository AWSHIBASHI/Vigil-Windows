using System.Globalization;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.RegularExpressions;

sealed partial class Store
{
    // This installation has exactly two accounts and one possible pair.
    record Pair(string Owner, string Name, string Guest, string Other, string Phrase, long Expires, long PairedAt);
    record Invite(string Nickname);
    record Join(string Nickname, string Code);
    record Preview(string Code);
    record Approve(string Phrase);
    record Heartbeat(string Status);
    record Card(string RequestId, long Revision, int Count, int Minutes, bool Published, bool RestDay, string[] Titles, string Message);
    record Reaction(string RequestId, long Revision, string Kind = "", string Message = "");
    readonly Dictionary<string, (string status, long expires)> presence = new();
    static DateOnly Today => DateOnly.FromDateTime(DateTime.UtcNow.AddHours(8));
    static string Key(DateOnly date) => date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
    static DateOnly Date(string? date)
    {
        Require(DateOnly.TryParseExact(date, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var value)
            && value <= Today && value > Today.AddDays(-30));
        return value;
    }
    static bool Safe(string? text, int max = 120) => text != null && text.Length <= max && !text.Any(char.IsControl)
        && !Regex.IsMatch(text, @"\\|[a-z]:/|(?:^|\s)/[^/]+/|file:|sk-|bearer\s|api[-_ ]?key|-----BEGIN|[a-z0-9_-]{32,}",
            RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);
    static string Name(string name)
    {
        Require(Safe(name, 32) && !string.IsNullOrWhiteSpace(name));
        return name.Trim();
    }
    partial void OnRevoke(SessionDb db, string owner)
    {
        db.Run("DELETE FROM pair WHERE paired=0 AND (owner=@0 OR guest=@0)", owner);
        presence.Remove(owner);
    }
    static Pair? Current(SessionDb db) => db.Rows("""
        SELECT owner,name,guest,other,phrase,expires,paired FROM pair WHERE paired>0 OR expires>@0
        """, r => new Pair(r.GetString(0), r.GetString(1), r.GetString(2), r.GetString(3), r.GetString(4), r.GetInt64(5), r.GetInt64(6)), Now).SingleOrDefault();
    static Pair Pending(SessionDb db, Session s, string code)
    {
        var p = Current(db) ?? throw new Rejected(409, "expired");
        Require(p.Owner != s.Owner && p.PairedAt == 0 && p.Guest == "" && db.Value("SELECT code FROM pair") as string == Hash(code), 409, "invalid_invite");
        return p;
    }
    static Pair Active(SessionDb db, string owner)
    {
        var p = Current(db);
        return p != null && p.PairedAt > 0 && (p.Owner == owner || p.Guest == owner) ? p : throw new Rejected(409, "not_paired");
    }
    object Claim(SessionDb db, string owner)
    {
        var p = Active(db, owner);
        db.Run("DELETE FROM sessions WHERE owner=@0 AND role='partner'", owner);
        return new { token = Issue(db, owner, "partner"), pairedAt = p.PairedAt, nickname = owner == p.Owner ? p.Other : p.Name };
    }

    partial void PartnerRoutes(RouteGroupBuilder group)
    {
        Transaction(db =>
        {
            db.Run("""
                CREATE TABLE IF NOT EXISTS pair(owner TEXT PRIMARY KEY, name TEXT, code TEXT, expires INTEGER,
                    guest TEXT DEFAULT '', other TEXT DEFAULT '', phrase TEXT DEFAULT '', paired INTEGER DEFAULT 0);
                CREATE TABLE IF NOT EXISTS days(owner TEXT, date TEXT, revision INTEGER,
                    count INTEGER, minutes INTEGER, published INTEGER, rest INTEGER, titles TEXT, message TEXT,
                    kind TEXT DEFAULT '', reply TEXT DEFAULT '', PRIMARY KEY(owner,date));
                """);
            return true;
        });
        Map<Invite>(group, "POST", "invites", "writer", (db, s, x, c) =>
        {
            var p = Current(db);
            Require(p == null || p.Owner == s.Owner && p.PairedAt == 0, 409, "already_paired");
            db.Run("DELETE FROM pair");
            var code = Secret();
            db.Run("INSERT INTO pair(owner,name,code,expires) VALUES(@0,@1,@2,@3)", s.Owner, Name(x.Nickname), Hash(code), Now + 600000);
            return new { code };
        }).RequireRateLimiting("auth");
        Map<Preview>(group, "POST", "preview", "writer", (db, s, x, c) => new { nickname = Pending(db, s, x.Code).Name }).RequireRateLimiting("auth");
        Map<Join>(group, "POST", "join", "writer", (db, s, x, c) =>
        {
            var p = Pending(db, s, x.Code);
            string phrase = RandomNumberGenerator.GetInt32(100000, 1000000).ToString();
            db.Run("UPDATE pair SET guest=@0,other=@1,phrase=@2,code=''", s.Owner, Name(x.Nickname), phrase);
            return new { nickname = p.Name, phrase };
        }).RequireRateLimiting("auth");
        Map<Empty>(group, "GET", "invites", "writer", (db, s, x, c) =>
        {
            var p = Current(db) ?? throw new Rejected(409, "expired");
            Require(p.Owner == s.Owner && p.PairedAt == 0, 409, "expired");
            return new { nickname = p.Other, phrase = p.Phrase };
        });
        Map<Empty>(group, "DELETE", "invites", "writer", (db, s, x, c) =>
        {
            OnRevoke(db, s.Owner);
            return new { ok = true };
        });
        Map<Approve>(group, "POST", "approve", "writer", (db, s, x, c) =>
        {
            var p = Current(db) ?? throw new Rejected(409, "expired");
            Require(p.Owner == s.Owner && p.Guest != "" && p.PairedAt == 0 && x.Phrase == p.Phrase, 409, "invalid_phrase");
            db.Run("UPDATE pair SET paired=@0,phrase=''", Now);
            return Claim(db, s.Owner);
        }).RequireRateLimiting("auth");
        Map<Empty>(group, "POST", "claim", "writer", (db, s, x, c) => Claim(db, s.Owner));
        Map<Empty>(group, "DELETE", "pair", "partner", (db, s, x, c) =>
        {
            if (s.Role == "closed") return new { ok = true };
            var p = Active(db, s.Owner);
            db.Run("INSERT INTO deletions VALUES(@0,'pair',@1,@2)", s.Owner, p.PairedAt, Now);
            db.Run("DELETE FROM pair; DELETE FROM days; UPDATE sessions SET role='closed' WHERE role='partner'");
            presence.Clear();
            return new { ok = true };
        });
        Map<Heartbeat>(group, "PUT", "me/presence", "partner", (db, s, x, c) =>
        {
            Require(x.Status is "" or "running" or "paused");
            if (x.Status == "") presence.Remove(s.Owner);
            else presence[s.Owner] = (x.Status, Now + 180000);
            return new { ok = true };
        });
        Map<Card>(group, "PUT", "me/days/{date}", "partner", ReplaceDay);
        Map<Reaction>(group, "PUT", "me/reactions/{date}", "partner", Respond);
        Map<Reaction>(group, "DELETE", "me/reactions/{date}", "partner", Respond);
        Map<Empty>(group, "GET", "snapshot", "partner", Snapshot);
    }

    static string CardDate(HttpContext c, Pair pair)
    {
        var date = Date(c.Request.RouteValues["date"] as string);
        Require(date >= DateOnly.FromDateTime(DateTimeOffset.FromUnixTimeMilliseconds(pair.PairedAt).UtcDateTime.AddHours(8)));
        return Key(date);
    }
    static object ReplaceDay(SessionDb db, Session s, Card x, HttpContext c)
    {
        var p = Active(db, s.Owner);
        var date = CardDate(c, p);
        Require(x.Count is >= 0 and <= 2880 && x.Minutes is >= 0 and <= 2880 && x.Minutes >= x.Count &&
            (x.Count > 0 ? !x.RestDay : x.Minutes == 0 && !x.Published) &&
            x.Titles.Length <= 3 && x.Titles.All(t => Safe(t) && !string.IsNullOrWhiteSpace(t)) && Safe(x.Message) &&
            (x.Published || x.Titles.Length == 0 && x.Message == ""));
        var revision = Once(db, s.Owner, "day" + p.PairedAt, x.RequestId, new { date, x }, () =>
        {
            long prior = db.Value("SELECT revision FROM days WHERE owner=@0 AND date=@1", s.Owner, date) as long? ?? 0;
            Require(x.Revision == prior, 409, "revision_changed");
            // Replacing a card also clears the only possible peer reaction.
            db.Run("""
                INSERT OR REPLACE INTO days(owner,date,revision,count,minutes,published,rest,titles,message)
                VALUES(@0,@1,@2,@3,@4,@5,@6,@7,@8)
                """, s.Owner, date, prior + 1, x.Count, x.Minutes, x.Published, x.RestDay, JsonSerializer.Serialize(x.Titles), x.Message);
            if (prior > 0) db.Run("INSERT INTO deletions VALUES(@0,@1,@2,@3)", s.Owner, "day" + p.PairedAt, date + "/" + prior, Now);
            return prior + 1;
        });
        return new { revision };
    }
    static object Respond(SessionDb db, Session s, Reaction x, HttpContext c)
    {
        var p = Active(db, s.Owner);
        var date = CardDate(c, p);
        var target = s.Owner == p.Owner ? p.Guest : p.Owner;
        var remove = HttpMethods.IsDelete(c.Request.Method);
        Require(remove || (x.Kind is "很棒" or "辛苦啦" or "明天继续") && Safe(x.Message));
        var revision = Once(db, s.Owner, "reaction" + p.PairedAt, x.RequestId, new { date, x, remove }, () =>
        {
            Require(db.Value("SELECT revision FROM days WHERE owner=@0 AND date=@1 AND published=1", target, date) as long? == x.Revision,
                409, "revision_changed");
            db.Run("UPDATE days SET kind=@2,reply=@3 WHERE owner=@0 AND date=@1", target, date, remove ? "" : x.Kind, remove ? "" : x.Message);
            if (remove) db.Run("INSERT INTO deletions VALUES(@0,@1,@2,@3)", s.Owner, "reaction" + p.PairedAt, date, Now);
            return x.Revision;
        });
        return new { revision };
    }
    object Snapshot(SessionDb db, Session s, Empty x, HttpContext c)
    {
        var p = Active(db, s.Owner);
        var from = Date(c.Request.Query["from"]);
        var to = Date(c.Request.Query["to"]);
        Require(from <= to);
        db.Run("DELETE FROM days WHERE date<@0", Key(Today.AddDays(-29)));
        object View(string owner, string name) => new
        {
            nickname = name,
            presence = presence.TryGetValue(owner, out var live) && live.expires > Now ? live.status : "",
            days = db.Rows("""
                SELECT date,revision,count,minutes,published,rest,titles,message,kind,reply FROM days
                WHERE owner=@0 AND date BETWEEN @1 AND @2 ORDER BY date
                """, r => (date: r.GetString(0), value: new
            {
                revision = r.GetInt64(1),
                count = r.GetInt32(2),
                minutes = r.GetInt32(3),
                published = r.GetBoolean(4),
                restDay = r.GetBoolean(5),
                titles = JsonSerializer.Deserialize<string[]>(r.GetString(6)),
                message = r.GetString(7),
                reaction = r.GetString(8) == "" ? null : new { kind = r.GetString(8), message = r.GetString(9) }
            }), owner, Key(from), Key(to)).ToDictionary(d => d.date, d => d.value)
        };
        var first = View(p.Owner, p.Name);
        var second = View(p.Guest, p.Other);
        var data = new { pairedAt = p.PairedAt, me = p.Owner == s.Owner ? first : second, peer = p.Owner == s.Owner ? second : first };
        var etag = '"' + Hash(JsonSerializer.Serialize(data)) + '"';
        c.Response.Headers.ETag = etag;
        return c.Request.Headers.IfNoneMatch == etag ? Results.StatusCode(304) : Results.Json(data);
    }
}
