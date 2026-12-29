using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.Data.Sqlite;

public partial class Program
{
    const string BackupFormat = "VigilBackup1";

    public static void Export(string file, string key, string path)
    {
        using var rsa = RSA.Create();
        rsa.ImportFromPem(File.ReadAllText(key));
        if (rsa.KeySize < 3072) throw new InvalidDataException("Use a 3072-bit or larger RSA public key.");
        using var db = new SqliteConnection(new SqliteConnectionStringBuilder
        {
            DataSource = file,
            Mode = SqliteOpenMode.ReadOnly,
            Pooling = false
        }.ToString());
        db.Open();
        using var tx = db.BeginTransaction(deferred: true);
        var temp = path + "." + Guid.NewGuid() + ".tmp";
        try
        {
            using (var output = new BinaryWriter(File.Open(temp, FileMode.CreateNew, FileAccess.Write, FileShare.None)))
            {
                output.Write(BackupFormat);
                var secret = RandomNumberGenerator.GetBytes(32);
                var wrapped = rsa.Encrypt(secret, RSAEncryptionPadding.OaepSHA256);
                output.Write(wrapped.Length);
                output.Write(wrapped);
                using var aes = new AesGcm(secret, 16);
                CryptographicOperations.ZeroMemory(secret);
                int index = 0;
                void Write(byte[] plain)
                {
                    var nonce = RandomNumberGenerator.GetBytes(12);
                    var tag = new byte[16];
                    var data = new byte[plain.Length];
                    aes.Encrypt(nonce, plain, data, tag, BitConverter.GetBytes(index++));
                    output.Write(data.Length);
                    output.Write(data);
                    output.Write(nonce);
                    output.Write(tag);
                }
                void Rows(string type, string sql)
                {
                    using var cmd = db.CreateCommand();
                    cmd.Transaction = tx;
                    cmd.CommandText = sql;
                    using var rows = cmd.ExecuteReader();
                    while (rows.Read())
                    {
                        var row = new Dictionary<string, object>();
                        for (int i = 0; i < rows.FieldCount; i++) row.Add(rows.GetName(i), rows.GetValue(i));
                        Write(JsonSerializer.SerializeToUtf8Bytes(new { type, row }));
                    }
                }
                using var check = db.CreateCommand();
                check.Transaction = tx;
                check.CommandText = "PRAGMA integrity_check";
                if (check.ExecuteScalar() as string != "ok") throw new InvalidDataException("SQLite integrity check failed.");
                check.CommandText = "PRAGMA foreign_key_check";
                if (check.ExecuteScalar() != null) throw new InvalidDataException("Broken references.");
                Rows("accounts", "SELECT id,username,head,envelope FROM accounts WHERE password IS NOT NULL");
                Rows("versions", "SELECT v.* FROM versions v JOIN accounts a ON v.owner=a.id AND v.id=a.head");
                Rows("refs", "SELECT r.* FROM refs r JOIN accounts a ON r.owner=a.id AND r.version=a.head ORDER BY r.rowid");
                Rows("blobs", "SELECT b.* FROM blobs b JOIN refs r ON b.owner=r.owner AND b.id=r.blob JOIN accounts a ON a.id=r.owner AND a.head=r.version");
                Rows("pair", "SELECT owner,guest,name,other,paired FROM pair WHERE paired>0");
                Rows("days", "SELECT * FROM days WHERE date>=date('now','+8 hours','-29 days')");
                Rows("deletions", "SELECT * FROM deletions");
                Write([]); // A missing final authenticated frame indicates a truncated backup.
            }
            tx.Commit();
            File.Move(temp, path);
        }
        finally { File.Delete(temp); }
    }

    public static void VerifyBackup(string key, string file)
    {
        using var rsa = RSA.Create();
        rsa.ImportFromPem(File.ReadAllText(key));
        using var stream = new BinaryReader(File.OpenRead(file));
        if (stream.ReadString() != BackupFormat || stream.ReadInt32() != rsa.KeySize / 8)
            throw new InvalidDataException();
        var secret = rsa.Decrypt(stream.ReadBytes(rsa.KeySize / 8), RSAEncryptionPadding.OaepSHA256);
        using var aes = new AesGcm(secret, 16);
        CryptographicOperations.ZeroMemory(secret);
        var heads = new HashSet<(string, long)>();
        var refs = new HashSet<(string, string)>();
        for (int index = 0; ; index++)
        {
            var size = stream.ReadInt32();
            if (size < 0 || size > 32 * 1024 * 1024) throw new InvalidDataException();
            var data = stream.ReadBytes(size);
            var plain = new byte[size];
            aes.Decrypt(stream.ReadBytes(12), data, stream.ReadBytes(16), plain, BitConverter.GetBytes(index));
            if (size == 0) break;
            using var record = JsonDocument.Parse(plain);
            var row = record.RootElement.GetProperty("row");
            string Text(string k) => row.GetProperty(k).GetString()!;
            long Number(string k) => row.GetProperty(k).GetInt64();
            switch (record.RootElement.GetProperty("type").GetString())
            {
                case "accounts" when Number("head") > 0: heads.Add((Text("id"), Number("head"))); break;
                case "versions":
                    if (!heads.Remove((Text("owner"), Number("id")))) throw new InvalidDataException();
                    break;
                case "refs": refs.Add((Text("owner"), Text("blob"))); break;
                case "blobs":
                    if (!refs.Remove((Text("owner"), Text("id")))) throw new InvalidDataException();
                    break;
            }
        }
        if (heads.Count != 0 || refs.Count != 0 || stream.BaseStream.Position != stream.BaseStream.Length)
            throw new InvalidDataException();
    }
}
