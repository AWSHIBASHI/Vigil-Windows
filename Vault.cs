using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Threading.Tasks;

namespace Vigil;

internal sealed partial class Vault(Func<string,string,object?,Task<JsonObject>> request) {
    const string Api="/v2/personal/", Offline="local-package";
    const int MaxManifest=16*MiB, MaxPackage=240*MiB;
    sealed record Block(string Name, string Id, string Hash, int Length, long Created);
    sealed record Manifest(int Format, string RequestId, bool Detailed, VaultPreview Preview, Block[] Blocks);
    sealed record Package(int Format, string Envelope, string Manifest, Dictionary<string,string> Objects);
    sealed record Remote(string Account,long Head,string Envelope);
    sealed record Unlocked(byte[] Key, Manifest Index);

    public static string NewKey() => Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));

    static byte[] Decode(string value,int limit) {
        Require(value.Length<=((limit+2)/3)*4);
        byte[] bytes;
        try { bytes=Convert.FromBase64String(value); }
        catch (FormatException) { throw new InvalidDataException("密钥或资料编码不正确。"); }
        Require(bytes.Length<=limit);
        return bytes;
    }

    // Random nonce || authentication tag || ciphertext. Never derive nonces from mutable content.
    static string Seal(byte[] key,string purpose,byte[] data) {
        var output=new byte[data.Length+28];
        RandomNumberGenerator.Fill(output.AsSpan(0,12));
        using var cipher=new AesGcm(key,16);
        cipher.Encrypt(output.AsSpan(0,12),data,output.AsSpan(28),output.AsSpan(12,16),Encoding.UTF8.GetBytes(purpose));
        return Convert.ToBase64String(output);
    }

    static byte[] Open(byte[] key,string purpose,string value,int limit) {
        var input=Decode(value,limit);
        Require(input.Length>=28);
        var data=new byte[input.Length-28];
        using var cipher=new AesGcm(key,16);
        cipher.Decrypt(input.AsSpan(0,12),input.AsSpan(28),input.AsSpan(12,16),data,Encoding.UTF8.GetBytes(purpose));
        return data;
    }

    static byte[] Recovery(string key) {
        var bytes=Decode(key.Trim(),32);
        Require(bytes.Length==32,"请核对恢复密钥。");
        return bytes;
    }

    static string Wrap(string key,string account,byte[] secret) =>
        Seal(Recovery(key),"Vigil/1/envelope/"+account,secret);

    static byte[] Unwrap(string key,string account,string envelope) {
        var secret=Open(Recovery(key),"Vigil/1/envelope/"+account,envelope,60);
        Require(secret.Length==32);
        return secret;
    }

    static string Scope(string account,long version,string purpose) =>
        FormattableString.Invariant($"Vigil/1/{account}/{version}/{purpose}");

    static string Index(byte[] secret,string account,long version,Manifest manifest) {
        var bytes=JsonSerializer.SerializeToUtf8Bytes(manifest);
        Require(bytes.Length<=MaxManifest-28,"同步清单过大。");
        return Seal(secret,Scope(account,version,"manifest"),bytes);
    }

    static Unlocked Unlock(string key,string account,long version,string envelope,string index) {
        var secret=Unwrap(key,account,envelope);
        var bytes=Open(secret,Scope(account,version,"manifest"),index,MaxManifest);
        var m=JsonSerializer.Deserialize<Manifest>(bytes)!;
        Require(m.Format==1 && m.Blocks.Length<=MaxCount && m.Blocks.Sum(b=>(long)b.Length)<=MaxTotal &&
                m.Blocks.All(b=>b.Created>0 && b.Created<=version && b.Length is >=0 and <=MaxBlock && Guid.TryParseExact(b.Id,"N",out _)) &&
                m.Blocks.Select(b=>b.Id).Distinct().Count()==m.Blocks.Length);
        return new(secret,m);
    }

    static Item Decrypt(Unlocked vault,string account,Block b,string data) {
        var bytes=Open(vault.Key,Scope(account,b.Created,"object/"+b.Id),data,b.Length+28);
        var item=new Item(b.Name,bytes);
        Require(bytes.Length==b.Length && item.Hash==b.Hash);
        return item;
    }

    static bool Same(Manifest m,Snapshot s) =>
        m.Blocks.Select(b=>(b.Name,b.Hash)).SequenceEqual(s.Items.Select(i=>(i.Name,i.Hash)));

    // Immutable references retain their original version when a later snapshot reuses them.
    static Package Encrypt(string key,string account,long version,Snapshot snapshot,bool detailed,
                           Unlocked? previous=null,string? envelope=null) {
        var secret=previous?.Key ?? RandomNumberGenerator.GetBytes(32);
        var old=previous?.Index.Blocks.ToDictionary(b=>b.Name) ?? new();
        var changes=new Dictionary<string,string>();
        var blocks=new List<Block>();
        foreach (var item in snapshot.Items) {
            if (old.TryGetValue(item.Name,out var existing) && existing.Hash==item.Hash) {
                blocks.Add(existing);
                continue;
            }
            string id=Guid.NewGuid().ToString("N");
            changes[id]=Seal(secret,Scope(account,version,"object/"+id),item.Bytes);
            blocks.Add(new(item.Name,id,item.Hash,item.Bytes.Length,version));
        }
        var manifest=new Manifest(1,Guid.NewGuid().ToString("N"),detailed,snapshot.Preview,blocks.ToArray());
        return new(1,envelope ?? Wrap(key,account,secret),Index(secret,account,version,manifest),changes);
    }

    static void SavePackage(Package package,string path,bool replace) {
        CheckPath(path);
        var tmp=path+"."+Guid.NewGuid().ToString("N")+".tmp";
        try {
            var bytes=JsonSerializer.SerializeToUtf8Bytes(package);
            Require(bytes.Length<=MaxPackage,"加密包过大。");
            WriteNew(tmp,bytes);
            File.Move(tmp,path,replace);
        } finally { File.Delete(tmp); }
    }

    static Package ReadPackage(string path) {
        var package=JsonSerializer.Deserialize<Package>(Read(path,MaxPackage))!;
        Require(package.Format==1 && package.Objects.Count<=MaxCount);
        return package;
    }

    public void Export(string key,string db,string taskDir,string[] files,bool detailed,string path) {
        var snapshot=Scan(db,taskDir,files,detailed);
        SavePackage(Encrypt(key,Offline,1,snapshot,detailed),path,false);
    }

    static VaultPreview Local(string key,string path,string? destination) {
        var package=ReadPackage(path);
        var vault=Unlock(key,Offline,1,package.Envelope,package.Manifest);
        Require(package.Objects.Count==vault.Index.Blocks.Length);
        var items=new List<Item>();
        foreach (var block in vault.Index.Blocks) {
            Require(package.Objects.TryGetValue(block.Id,out var data));
            items.Add(Decrypt(vault,Offline,block,data!));
        }
        if (destination!=null) Stage(destination,vault.Index,items);
        return vault.Index.Preview;
    }

    public static VaultPreview InspectPackage(string key,string path) => Local(key,path,null);
    public void Import(string key,string path,string destination) => Local(key,path,destination);

    async Task<Remote> Status(bool writing) {
        var info=await request("GET",Api+"versions",null);
        if (writing) Require(info["writer"]!.GetValue<bool>(),"此设备未获得写入权限，请先恢复并接管。");
        var account=info["accountId"]!.GetValue<string>();
        Require(account.Length>0 && account!=Offline);
        return new(account,info["head"]!.GetValue<long>(),info["envelope"]!.GetValue<string>());
    }

    async Task<Unlocked> Fetch(string key,Remote remote,long version) {
        Require(version>0 && version<=remote.Head,"云端版本已变化，请刷新预览。");
        var result=await request("GET",Api+"versions/"+version,null);
        var vault=Unlock(key,remote.Account,version,remote.Envelope,result["manifest"]!.GetValue<string>());
        var ids=result["objects"]!.AsArray().Select(id=>id!.GetValue<string>()).ToArray();
        Require(ids.Length==vault.Index.Blocks.Length && ids.ToHashSet().SetEquals(vault.Index.Blocks.Select(b=>b.Id)));
        return vault;
    }

    public async Task<VaultPreview> PreviewAsync(string key,long version) =>
        (await Fetch(key,await Status(false),version)).Index.Preview;

    // Only verified ciphertext survives a failed download, scoped to one authenticated manifest.
    readonly Dictionary<string,string> downloads = new();
    string? downloading;

    public async Task RestoreAsync(string key,long version,string destination) {
        var remote=await Status(false);
        var vault=await Fetch(key,remote,version);
        if (downloading!=vault.Index.RequestId) {
            downloads.Clear();
            downloading=vault.Index.RequestId;
        }
        var items=new List<Item>();
        foreach (var block in vault.Index.Blocks) {
            if (!downloads.TryGetValue(block.Id,out var data)) {
                var obj=await request("GET",Api+"objects/"+block.Id,null);
                data=obj["data"]!.GetValue<string>();
            }
            items.Add(Decrypt(vault,remote.Account,block,data));
            downloads[block.Id]=data;
        }
        downloads.Clear();
        Stage(destination,vault.Index,items);
    }

    async Task<long> Commit(long baseVersion,Manifest index,string manifest,string envelope) {
        var result=await request("POST",Api+"commit",new {
            baseVersion,requestId=index.RequestId,envelope,manifest,objects=index.Blocks.Select(b=>b.Id).ToArray()
        });
        Require(result["head"]!.GetValue<long>()==baseVersion+1);
        return baseVersion+1;
    }

    public async Task<long> RewrapAsync(string key,string newKey,long baseVersion) {
        var remote=await Status(true);
        if (remote.Head==baseVersion+1 && key!=newKey) {
            // The previous commit may already have succeeded before the connection dropped.
            var current=await Fetch(newKey,remote,remote.Head);
            var prior=await Fetch(newKey,remote,baseVersion);
            Require(current.Index.Blocks.SequenceEqual(prior.Index.Blocks),"云端版本已变化，请重新核对。");
            return remote.Head;
        }
        Require(remote.Head==baseVersion,"云端版本已变化，请重新核对。");
        var vault=await Fetch(key,remote,baseVersion);
        var next=vault.Index with {RequestId=Guid.NewGuid().ToString("N")};
        return await Commit(baseVersion,next,Index(vault.Key,remote.Account,baseVersion+1,next),Wrap(newKey,remote.Account,vault.Key));
    }

    public async Task<long> UploadAsync(string key,long baseVersion,string db,string taskDir,string[] files,
                                        bool detailed,bool allowClear=false) {
        var snapshot=Scan(db,taskDir,files,detailed);
        var remote=await Status(true);
        var account=remote.Account;
        var next=checked(baseVersion+1);
        // Retain one encrypted request journal until the caller has persisted its new baseVersion.
        // A lost response is recognized only by the exact manifest, never by a matching row count.
        var pendingPath=db+".vault-pending";
        var previous=remote.Head==0 ? null : await Fetch(key,remote,remote.Head);
        bool recovering=remote.Head!=baseVersion;
        if (recovering) {
            Require(remote.Head==next && File.Exists(pendingPath),"云端版本已变化，请刷新预览。");
            var receipt=ReadPackage(pendingPath);
            var acknowledged=Unlock(key,account,next,receipt.Envelope,receipt.Manifest);
            Require(acknowledged.Index.RequestId==previous!.Index.RequestId,"云端版本已变化，请刷新预览。");
            baseVersion=remote.Head;
            next=checked(baseVersion+1);
        }
        if (previous!=null) {
            if (Same(previous.Index,snapshot) && previous.Index.Detailed==detailed) {
                if (!recovering && File.Exists(pendingPath)) File.Delete(pendingPath);
                return remote.Head;
            }
            Require(allowClear || ((previous.Index.Preview.Tasks==0 || snapshot.Preview.Tasks>0) &&
                    (previous.Index.Preview.Rows==0 || snapshot.Preview.Rows>0)),"检测到任务或账本变空，请先确认范围。");
        }

        Package? pending=null;
        if (File.Exists(pendingPath)) {
            try {
                var saved=ReadPackage(pendingPath);
                var retry=Unlock(key,account,next,saved.Envelope,saved.Manifest);
                if (Same(retry.Index,snapshot) && retry.Index.Detailed==detailed &&
                    (previous==null || saved.Envelope==remote.Envelope)) pending=saved;
            } catch (Exception ex) when (ex is CryptographicException or InvalidDataException or JsonException) {
                // A journal for an older generation or another account cannot be reused.
            }
        }
        if (pending==null) {
            pending=Encrypt(key,account,next,snapshot,detailed,previous,previous==null?null:remote.Envelope);
            SavePackage(pending,pendingPath,true);
        }
        var vault=Unlock(key,account,next,pending.Envelope,pending.Manifest);
        var changes=vault.Index.Blocks.Where(b=>b.Created==next).ToArray();
        // One byte per acknowledged PUT. The server independently verifies all references at
        // commit and may collect unreferenced objects after 24 h, so restart older batches.
        var checkpoint=pendingPath+".ack";
        CheckPath(checkpoint);
        var header=Encoding.ASCII.GetBytes(vault.Index.RequestId);
        int done=0;
        if (File.Exists(checkpoint)) {
            var ack=Read(checkpoint,MaxCount+header.Length);
            if (ack.AsSpan().StartsWith(header) && ack.Length<=header.Length+changes.Length &&
                DateTime.UtcNow-File.GetLastWriteTimeUtc(pendingPath)<TimeSpan.FromHours(22))
                done=ack.Length-header.Length;
        }
        using (var log=new FileStream(checkpoint,FileMode.OpenOrCreate,FileAccess.Write,FileShare.None)) {
            if (done==0) {
                log.SetLength(0);
                log.Write(header);
            } else log.Seek(0,SeekOrigin.End);
            foreach (var block in changes.Skip(done)) {
                Require(pending.Objects.TryGetValue(block.Id,out var data));
                Decrypt(vault,account,block,data!);
                await request("PUT",Api+"objects/"+block.Id,new {data});
                log.WriteByte(1);
                log.Flush();
            }
        }
        File.Delete(checkpoint);
        Require(Same(vault.Index,Scan(db,taskDir,files,detailed)),"同步期间资料有变化，请重试。");
        return await Commit(baseVersion,vault.Index,pending.Manifest,pending.Envelope);
    }
}
