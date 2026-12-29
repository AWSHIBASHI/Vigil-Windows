using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.Data.Sqlite;
using Xunit;

public partial class ApiTests
{
    [Fact]
    public async Task BackupOnlyIncludesCurrentDataWithoutSessions()
    {
        var (one, two) = await Pair();
        await Call("PUT", "me/presence", one, new { status = "running" });
        await Call("PUT", blob, a, new { data = Enc("ciphertext") });
        await Call("POST", commit, a, Commit(0, "obsolete"));
        await Call("POST", commit, a, Commit(1, "current"));
        using var rsa = RSA.Create(3072);
        var path = file + ".backup";
        var key = file + ".pub";
        try
        {
            File.WriteAllText(key, rsa.ExportSubjectPublicKeyInfoPem());
            Program.Export(file, key, path);
            File.WriteAllText(key, rsa.ExportPkcs8PrivateKeyPem());
            Program.VerifyBackup(key, path);
            var damaged = File.ReadAllBytes(path);
            damaged[^1] ^= 1;
            File.WriteAllBytes(path, damaged);
            Assert.ThrowsAny<CryptographicException>(() => Program.VerifyBackup(key, path));
            damaged[^1] ^= 1;
            File.WriteAllBytes(path, damaged);
            using var stream = new BinaryReader(File.OpenRead(path));
            Assert.Equal("VigilBackup1", stream.ReadString());
            var secret = rsa.Decrypt(stream.ReadBytes(stream.ReadInt32()), RSAEncryptionPadding.OaepSHA256);
            using var aes = new AesGcm(secret, 16);
            List<string> lines = [];
            for (int i = 0; ; i++)
            {
                var bytes = stream.ReadBytes(stream.ReadInt32());
                var plain = new byte[bytes.Length];
                aes.Decrypt(stream.ReadBytes(12), bytes, stream.ReadBytes(16), plain, BitConverter.GetBytes(i));
                if (plain.Length == 0) break;
                lines.Add(Encoding.UTF8.GetString(plain));
            }
            Assert.Equal(stream.BaseStream.Length, stream.BaseStream.Position);
            var data = string.Join("\n", lines);
            Assert.Contains(Enc("sealedcurrent"), data);
            Assert.Contains(Enc("ciphertext"), data);
            Assert.DoesNotContain(Enc("sealedobsolete"), data);
            foreach (var excluded in new[] { "running", "password", "recovery", "sessions", "activation", one, two, a, b, password, code })
                Assert.DoesNotContain(excluded, data);
        }
        finally
        {
            File.Delete(path);
            File.Delete(key);
        }
    }

    [Fact]
    public async Task RestartCollectsExpiredHistoryButPreservesHead()
    {
        await Activate();
        await Call("PUT", blob, a, new { data = Enc("ciphertext") });
        await Call("POST", commit, a, Commit(0, "old"));
        await Call("POST", commit, a, Commit(1, "new"));
        await app.DisposeAsync();
        using var db = new SqliteConnection($"Data Source={file};Pooling=False");
        db.Open();
        using var sql = db.CreateCommand();
        sql.CommandText = "UPDATE versions SET created=0; UPDATE blobs SET created=0";
        sql.ExecuteNonQuery();
        await InitializeAsync();
        sql.CommandText = "SELECT count(*) FROM versions";
        Assert.Equal(1L, sql.ExecuteScalar());
        await Call("GET", versions + "/2", a);
        await Call("GET", blob, a);
    }

    [Fact]
    public async Task ActiveSessionsRenewButExpiredOnesStayExpired()
    {
        await Activate();
        using var db = new SqliteConnection($"Data Source={file};Pooling=False");
        db.Open();
        using var sql = db.CreateCommand();
        var limit = DateTimeOffset.UtcNow.AddHours(1).ToUnixTimeMilliseconds();
        sql.CommandText = $"UPDATE sessions SET expires={limit}";
        sql.ExecuteNonQuery();
        await Call("GET", versions, a);
        sql.CommandText = $"SELECT count(*) FROM sessions WHERE expires>{limit}";
        Assert.Equal(1L, sql.ExecuteScalar());
        sql.CommandText = "UPDATE sessions SET expires=0";
        sql.ExecuteNonQuery();
        await Call("GET", versions, a, null, 401);
    }
}



