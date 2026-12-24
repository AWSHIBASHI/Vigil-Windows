using System;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Interop;
using System.Windows.Threading;
using System.Text.Json;
using System.Runtime.InteropServices;
namespace Vigil;
public partial class Island : Window {
    readonly DispatcherTimer fold = new(){Interval=TimeSpan.FromMilliseconds(350)};
    DateTime until;
    string last="";
    [DllImport("user32.dll")] static extern bool SetWindowDisplayAffinity(IntPtr hwnd, uint affinity);
    public Island(Action<string> action) {
        InitializeComponent();
        SourceInitialized+=(_,_)=>{
            var hwnd=new WindowInteropHelper(this).Handle;
            SetWindowDisplayAffinity(hwnd,0x11);
            var src=HwndSource.FromHwnd(hwnd);
            src.AddHook(NoActivate);
        };
        Head.MouseLeftButtonDown+=(_,_)=>action("open");
        MouseEnter+=(_,_)=>{fold.Stop(); Layout(true);};
        MouseLeave+=(_,_)=>fold.Start();
        fold.Tick+=(_,_)=>{fold.Stop();if(!IsMouseOver && DateTime.UtcNow>until)Layout(false);};
        AddHandler(Button.ClickEvent,new RoutedEventHandler((_,e)=>{
            if(e.OriginalSource is Button b && b.Tag is string t) action(t);
        }));
        Layout(false);
    }
    static IntPtr NoActivate(IntPtr h,int m,IntPtr w,IntPtr l,ref bool handled){
        if(m==0x21){handled=true;return new IntPtr(3);}
        return IntPtr.Zero;
    }
    void Layout(bool open){
        bool showDivert=Divert.Visibility==Visibility.Visible;
        Panel.Width=open?(showDivert?398:342):216;
        Details.Visibility=open?Visibility.Visible:Visibility.Collapsed;
        Left=Math.Round((SystemParameters.PrimaryScreenWidth-Panel.Width)/2); Top=7;
    }
    internal void Preview(string path){
        Layout(true);UpdateLayout();
        var bmp=new System.Windows.Media.Imaging.RenderTargetBitmap((int)ActualWidth,(int)Math.Ceiling(ActualHeight),96,96,PixelFormats.Pbgra32);
        bmp.Render(Panel);
        var img=new System.Windows.Media.Imaging.PngBitmapEncoder();
        img.Frames.Add(System.Windows.Media.Imaging.BitmapFrame.Create(bmp));
        using var output=System.IO.File.Create(path);
        img.Save(output);
    }
    public void RenderState(JsonElement data){
        string Get(string k)=>data.GetProperty(k).GetString()??"";
        bool paused=data.GetProperty("paused").GetBoolean();
        bool showCorrect=data.GetProperty("correct").GetBoolean();
        string prompt=Get("prompt");
        Goal.Text=Get("task"); State.Text="DEV · "+Get("state"); Clock.Text=Get("clock");
        Progress.Value=data.GetProperty("progress").GetDouble();
        Message.Text=Get("message"); Pause.Content=paused?"继续":"暂停";
        Dot.Fill=paused?Brushes.LightGray:prompt!=""?Brushes.SandyBrown:Brushes.MediumAquamarine;
        Correct.Visibility=showCorrect?Visibility.Visible:Visibility.Collapsed;
        Divert.Visibility=showCorrect?Visibility.Visible:Visibility.Collapsed;
        Mute.Visibility=data.GetProperty("ai").GetBoolean()?Visibility.Visible:Visibility.Collapsed;
        if(!IsVisible){Layout(false);Show();}
        if(prompt!=""&&last!=prompt){until=DateTime.UtcNow.AddSeconds(7);Layout(true);}
        last=prompt;
        if(!IsMouseOver&&DateTime.UtcNow>until&&!fold.IsEnabled&&Details.IsVisible)Layout(false);
    }
}
