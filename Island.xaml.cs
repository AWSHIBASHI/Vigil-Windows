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
    static readonly SolidColorBrush DotPaused = MakeBrush(0x9A, 0xB0, 0xA8);
    static readonly SolidColorBrush DotWarn = MakeBrush(0xF2, 0xB9, 0x68);
    static readonly SolidColorBrush DotFocus = MakeBrush(0x8C, 0xE5, 0xB0);
    readonly DispatcherTimer fold = new(){Interval=TimeSpan.FromMilliseconds(350)};
    DateTime until;
    string last="";
    [DllImport("user32.dll")] static extern bool SetWindowDisplayAffinity(IntPtr hwnd, uint affinity);
    static SolidColorBrush MakeBrush(byte r, byte g, byte b){
        var brush = new SolidColorBrush(Color.FromRgb(r, g, b));
        brush.Freeze();
        return brush;
    }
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
            var b=e.Source as Button ?? e.OriginalSource as Button;
            if(b?.Tag is string t) action(t);
        }));
        Layout(false);
    }
    static IntPtr NoActivate(IntPtr h,int m,IntPtr w,IntPtr l,ref bool handled){
        if(m==0x21){handled=true;return new IntPtr(3);}
        return IntPtr.Zero;
    }
    void Layout(bool open){
        bool showExtend=Extend.Visibility==Visibility.Visible;
        bool showDivert=Divert.Visibility==Visibility.Visible;
        bool showMute=Mute.Visibility==Visibility.Visible;
        double expandedWidth =
            (showDivert && showExtend) ? (showMute ? 488 : 420) :
            showDivert ? (showMute ? 420 : 396) :
            showExtend ? 396 :
            348;
        Panel.Width=open?expandedWidth:216;
        Details.Visibility=open?Visibility.Visible:Visibility.Collapsed;
        Left=Math.Round((SystemParameters.PrimaryScreenWidth-Panel.Width)/2); Top=7;
    }
    internal void Preview(string path){
        Layout(true);UpdateLayout();
        var w=Math.Max(1,(int)Math.Ceiling(ActualWidth));
        var h=Math.Max(1,(int)Math.Ceiling(ActualHeight));
        var bmp=new System.Windows.Media.Imaging.RenderTargetBitmap(w,h,96,96,PixelFormats.Pbgra32);
        bmp.Render(Panel);
        var img=new System.Windows.Media.Imaging.PngBitmapEncoder();
        img.Frames.Add(System.Windows.Media.Imaging.BitmapFrame.Create(bmp));
        using var output=System.IO.File.Create(path);
        img.Save(output);
    }
    public void RenderState(JsonElement data){
        string Get(string k)=>data.TryGetProperty(k,out var v)&&v.ValueKind==JsonValueKind.String?(v.GetString()??""):"";
        bool GetBool(string k,bool fallback=false)=>data.TryGetProperty(k,out var v)&&(v.ValueKind==JsonValueKind.True||v.ValueKind==JsonValueKind.False)?v.GetBoolean():fallback;
        double GetDouble(string k,double fallback=0)=>data.TryGetProperty(k,out var v)&&v.ValueKind==JsonValueKind.Number&&v.TryGetDouble(out var n)?n:fallback;
        bool paused=GetBool("paused");
        bool showCorrect=GetBool("correct");
        bool overtime=GetBool("overtime");
        bool warmup=GetBool("warmup");
        string prompt=Get("prompt");
        string msg=Get("message");
        Goal.Text=Get("task"); State.Text=Get("state"); Clock.Text=Get("clock");
        Progress.Value=GetDouble("progress");
        Message.Text=msg;
        Message.Visibility=string.IsNullOrWhiteSpace(msg)?Visibility.Collapsed:Visibility.Visible;
        Pause.Content=paused?"继续":"暂停";
        Dot.Fill=paused?DotPaused:(prompt!=""||overtime)?DotWarn:DotFocus;
        Extend.Content=warmup?"顺着继续":"+10 分";
        Extend.Visibility=overtime?Visibility.Visible:Visibility.Collapsed;
        Correct.Visibility=showCorrect?Visibility.Visible:Visibility.Collapsed;
        Divert.Visibility=showCorrect?Visibility.Visible:Visibility.Collapsed;
        Mute.Visibility=GetBool("ai")?Visibility.Visible:Visibility.Collapsed;
        if(!IsVisible){Layout(false);Show();}
        if(prompt!=""&&last!=prompt){until=DateTime.UtcNow.AddSeconds(7);Layout(true);}
        last=prompt;
        if(!IsMouseOver&&DateTime.UtcNow>until&&!fold.IsEnabled&&Details.IsVisible)Layout(false);
        else if(Details.IsVisible)Layout(true);
    }
}
