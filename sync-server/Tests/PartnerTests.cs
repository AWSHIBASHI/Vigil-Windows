using Xunit;

public partial class ApiTests
{
    string Today => DateTime.UtcNow.AddHours(8).ToString("yyyy-MM-dd");
    string Snapshot => $"snapshot?from={Today}&to={Today}";
    string day => "me/days/" + Today;
    async Task<(string A, string B)> Pair()
    {
        await Activate();
        var invite = new { nickname = "Al" };
        var code = (await Call("POST", "invites", a, invite))["code"]!.ToString();
        var join = new { code, nickname = "Bo" };
        await Call("POST", "preview", b, new { code });
        var phrase = (await Call("POST", "join", b, join))["phrase"]!.ToString();
        await Call("POST", "join", b, join, 409);
        await Call("POST", "claim", b, new { }, 409);
        Assert.Equal(phrase, (await Call("GET", "invites", a))["phrase"]!.ToString());
        await Call("POST", "approve", a, new { phrase = "wrong" }, 409);
        var first = await Call("POST", "approve", a, new { phrase });
        var second = await Call("POST", "claim", b, new { });
        return (first["token"]!.ToString(), second["token"]!.ToString());
    }

    [Fact]
    public async Task RevokingCardRemovesTextAndReactionsAndBlocksReplay()
    {
        var (one, two) = await Pair();
        var card = new { requestId = "check", revision = 0, count = 2, minutes = 45, published = true, titles = new[] { "Book" }, message = "Read", restDay = false };
        await Call("PUT", day, one, new { card, window = "private" }, 400);
        await Call("PUT", day, one, card with { message = @"C:\private" }, 400);
        await Call("PUT", day, one, card with { published = false }, 400);
        await Call("PUT", day, one, card);
        await Call("PUT", "me/reactions/" + Today, two, new { requestId = "ok", revision = 1, kind = "很棒", message = "Great" });
        Assert.Contains("Great", (await Call("GET", Snapshot, two)).ToJsonString());
        await Call("PUT", day, one, card with { revision = 1, requestId = "clear", count = 0, minutes = 0, published = false, titles = Array.Empty<string>(), message = "" });
        await Call("PUT", day, one, card);
        await Call("PUT", day, one, card with { requestId = "late" }, 409);
        var snapshot = await Call("GET", Snapshot, two);
        Assert.DoesNotContain("Read", snapshot.ToJsonString());
        Assert.DoesNotContain("Great", snapshot.ToJsonString());
        Assert.Equal(2, snapshot["peer"]!["days"]![Today]!["revision"]!.GetValue<int>());
    }

    [Fact]
    public async Task TakeoverClearsPresenceAndUnpairDoesNotDeletePersonal()
    {
        var (one, two) = await Pair();
        await Call("GET", versions, one, null, 403);
        await Call("GET", Snapshot, a, null, 403);
        await Call("PUT", "me/presence", one, new { status = "running" });
        Assert.Contains("running", (await Call("GET", Snapshot, two)).ToJsonString());
        var next = await Login();
        await Call("POST", takeover, next, new { password, baseVersion = 0, requestId = "move" });
        await Call("GET", Snapshot, one, null, 401);
        Assert.DoesNotContain("running", (await Call("GET", Snapshot, two)).ToJsonString());
        var token = (await Call("POST", "claim", next, new { }))["token"]!.ToString();
        await Call("DELETE", "pair", token);
        await Call("DELETE", "pair", token);
        await Call("GET", Snapshot, two, null, 401);
        await Call("GET", versions, b);
    }

    [Fact]
    public async Task DeletingPersonalCloudBlocksOldUploadsWhileKeepingPartnerSession()
    {
        var (one, two) = await Pair();
        await Call("PUT", blob, a, new { data = Enc("personal") });
        await Call("POST", commit, a, Commit(0, "initial"));
        var deleted = await Call("DELETE", "personal", a, new { password });
        Assert.Equal(0L, deleted["head"]!.GetValue<long>());
        Assert.False(deleted["writer"]!.GetValue<bool>());
        var meta = await Call("GET", versions, a);
        Assert.Equal(0L, meta["head"]!.GetValue<long>());
        Assert.False(meta["writer"]!.GetValue<bool>());
        await Call("PUT", blob, a, new { data = Enc("retry") }, 403);
        await Call("POST", commit, a, Commit(0, "retry"), 403);
        var card = new { requestId = "still-paired", revision = 0, count = 1, minutes = 25, published = true, titles = new[] { "Reading" }, message = "Still synced", restDay = false };
        await Call("PUT", day, one, card);
        await Call("PUT", "me/presence", one, new { status = "running" });
        var peerView = await Call("GET", Snapshot, two);
        Assert.Equal(25, peerView["peer"]!["days"]![Today]!["minutes"]!.GetValue<int>());
        Assert.Equal("running", peerView["peer"]!["presence"]!.ToString());
    }
}
