using System;
using System.IO;
using System.Linq;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using System.Threading.Tasks;

namespace Vigil;

sealed class CloudFault(int status,string message):Exception(message) {
    public int Status {get;}=status;
}

sealed class CloudApi {
    static readonly HttpClient Client=new(new HttpClientHandler {
        UseCookies=false,UseProxy=false,AllowAutoRedirect=false
    }) {Timeout=TimeSpan.FromSeconds(30),MaxResponseContentBufferSize=32*1024*1024};
    public Uri Origin {get;}
    public static Uri Validate(string server){
        if(!Uri.TryCreate(server,UriKind.Absolute,out var uri) ||
           !(uri.Scheme=="https" || (uri.Scheme=="http" && uri.IsLoopback)) ||
           uri.AbsolutePath!="/" || uri.UserInfo!="" || uri.Query!="" || uri.Fragment!="")
            throw new CloudFault(400,"请检查同步服务地址。仅本机测试可使用 HTTP。");
        return uri;
    }
    public static string ResolveServer(string root,string baseDir,string? envUrl=null){
        var env=(envUrl??Environment.GetEnvironmentVariable("VIGIL_SYNC_URL")??"").Trim().TrimEnd('/');
        if(env!="")return env;
        foreach(var file in new[]{Path.Combine(root,"sync-url.txt"),Path.Combine(baseDir,"sync-url.txt")}){
            if(!File.Exists(file))continue;
            var line=File.ReadLines(file).Select(s=>s.Trim()).FirstOrDefault(s=>s!=""&&!s.StartsWith('#'))?.TrimEnd('/');
            if(string.IsNullOrEmpty(line))continue;
            try{Validate(line);return line;}catch(CloudFault){}
        }
        return "http://127.0.0.1:5189";
    }
    public CloudApi(string server){Origin=Validate(server);}
    public async Task<JsonObject> Send(string method,string path,object? body,string token=""){
        if(!path.StartsWith("/v2/",StringComparison.Ordinal) && path!="/health")throw new CloudFault(400,"无效请求。");
        var uri=new Uri(Origin,path);
        if(uri.GetLeftPart(UriPartial.Authority)!=Origin.GetLeftPart(UriPartial.Authority))throw new CloudFault(400,"无效地址。");
        using var msg=new HttpRequestMessage(new HttpMethod(method),uri);
        if(token!="")msg.Headers.Authorization=new AuthenticationHeaderValue("Bearer",token);
        if(body!=null)msg.Content=JsonContent.Create(body);
        using var res=await Client.SendAsync(msg).ConfigureAwait(false);
        if(!res.IsSuccessStatusCode){
            var status=(int)res.StatusCode;
            throw new CloudFault(status,status switch{
                400=>"请检查输入内容或资料格式。",
                401=>"登录信息无效或会话已过期，请重新验证。",
                403=>"没有操作权限，请核对口令和当前设备。",
                404=>"内容不存在或已过期。",
                409=>"状态已变化，请刷新后重试。未覆盖云端记录。",
                413=>"资料超过单次大小限制。",
                429=>"操作频繁，请稍后重试。",
                507=>"云空间不足，本机记录已保留。",
                _=>"同步服务暂不可用，请稍后重试。"
            });
        }
        if(res.StatusCode==System.Net.HttpStatusCode.NoContent)return new();
        return await res.Content.ReadFromJsonAsync<JsonObject>().ConfigureAwait(false)??new();
    }
}
