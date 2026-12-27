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
            await Task.Run(()=>cloud.Run("auto",new(),dir,standard));
        }catch(Exception){ /* CloudWorkspace retains a safe, user-visible error and pending changes. */ }
        finally{
            nextSync=DateTime.UtcNow.AddSeconds(45);
            checkingCloud=false;
            if(ready)Send(new{type="cloudState",state=cloud.State});
        }
    }
    async Task HandleCloud(JsonElement message){
        string id=message.GetProperty("id").GetString()!;
        try{
            if(cloud==null||locked)throw new CloudFault(403,"当前不可访问个人资料。");
            string op=message.GetProperty("op").GetString()!;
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
            Send(new{type="cloudReply",id,ok=true,result,state=cloud.State});
        }catch(Exception e){
            if(ready)Send(new{type="cloudReply",id,ok=false,status=(e as CloudFault)?.Status??0,error=CloudWorkspace.Explain(e),state=cloud?.State});
        }
    }
}
