using System;
using System.IO;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Threading.Tasks;
using Microsoft.Win32;

namespace Vigil;

partial class Shell {
    readonly CloudWorkspace? cloud;
    DateTime nextSync=DateTime.UtcNow.AddSeconds(10);
    bool checkingCloud;
    async void ScheduleCloudCheck(){
        if(cloud==null||checkingCloud||locked||DateTime.UtcNow<nextSync||!cloud.Auto)return;
        checkingCloud=true;
        var dir=tasks.DirectoryPath;
        bool standard=tasks.IsDefaultDirectory;
        try{
            var result=await Task.Run(()=>cloud.Run("auto",new(),dir,standard));
            if(result.GetType().GetProperty("head")!=null)diag.Event(Area.同步,Topic.自动同步);
        }catch(Exception ex){diag.Event(Area.同步,Topic.自动同步,ex);}
        finally{
            nextSync=DateTime.UtcNow.AddSeconds(45);
            checkingCloud=false;
            if(ready)Send(new{type="cloudState",state=cloud.State});
        }
    }
    async Task HandleCloud(JsonElement message){
        string id=message.GetProperty("id").GetString()!;
        string op=message.GetProperty("op").GetString()!;
        void Report(Exception? error=null){
            Topic? topic=op switch {
                "sync"=>Topic.手动同步,"enable"=>Topic.启用同步,"pause"=>Topic.暂停同步,
                "partner"=>Topic.伙伴请求,"health"=>Topic.同步服务检测,
                "export" or "import" or "restore" or "preview" or "inspectPackage"=>Topic.资料迁移,
                "state" or "list" or "generate" or "inspect"=>null,_=>Topic.账号操作
            };
            if(topic.HasValue)diag.Event(op=="partner"?Area.伙伴:Area.同步,topic.Value,error);
        }
        try{
            if(cloud==null||locked)throw new CloudFault(403,"当前不可访问个人资料。");
            var args=JsonNode.Parse(message.GetProperty("args").GetRawText())!.AsObject();
            if(op=="closeAfterRestore"&&cloud.Switching){quitting=true;Close();return;}
            if(active && op is "restore" or "import" or "preview" or "inspectPackage" or "export")
                throw new CloudFault(409,"请先结束当前专注，再迁移资料。");
            string? file=null;
            if(op=="export"){
                var save=new SaveFileDialog { Title="导出加密资料包",Filter="Vigil 加密资料包|*.vigil",FileName=$"Vigil-{DateTime.Now:yyyyMMdd-HHmmss}.vigil",AddExtension=true };
                if(save.ShowDialog(this)!=true)throw new CloudFault(400,"已取消。");
                file=save.FileName;
                if(File.Exists(file)||!file.EndsWith(".vigil",StringComparison.OrdinalIgnoreCase))
                    throw new CloudFault(400,"请使用新的 .vigil 文件名。");
            }
            if(op=="inspectPackage"){
                var open=new OpenFileDialog { Title="选择加密资料包",Filter="Vigil 加密资料包|*.vigil" };
                if(open.ShowDialog(this)!=true)throw new CloudFault(400,"已取消。");
                file=open.FileName;
            }
            var dir=tasks.DirectoryPath;
            bool standard=tasks.IsDefaultDirectory;
            var result=await Task.Run(()=>cloud.Run(op,args,dir,standard,file));
            Report();
            Send(new{type="cloudReply",id,ok=true,result,state=cloud.State});
        }catch(Exception e){
            Report(e);
            if(ready)Send(new{type="cloudReply",id,ok=false,status=(e as CloudFault)?.Status??0,error=CloudWorkspace.Explain(e),state=cloud?.State});
        }
    }
}
