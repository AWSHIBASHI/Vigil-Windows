using System;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Media.Animation;
using System.Windows.Interop;
using System.Windows.Threading;
using System.Text.Json;
using System.Runtime.InteropServices;
namespace Vigil;
public partial class Island : Window {
    static readonly SolidColorBrush DotPaused = MakeBrush(0x9A, 0xB0, 0xA8);
    static readonly SolidColorBrush DotWarn = MakeBrush(0xF2, 0xB9, 0x68);
    static readonly SolidColorBrush DotFocus = MakeBrush(0x8C, 0xE5, 0xB0);
    static readonly SolidColorBrush Dark = MakeBrush(0x14,0x63,0x4F), Light = MakeBrush(0x84,0xC6,0xAA);
    static readonly SolidColorBrush Muted = MakeBrush(0x53,0x6E,0x68), Neutral = MakeBrush(0xD1,0xE0,0xD9);
    static readonly SolidColorBrush MinimalFill = MakeBrush(0x25,0x4E,0x45), BorderDefault = MakeBrush(0x2E,0x54,0x4C), BorderDone = MakeBrush(0xC6,0x97,0x48);
    string session="";
    double plan;
    bool minimal,wasPaused,isOvertime;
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
        Track.MouseLeftButtonDown+=(_,_)=>Layout(true);
        Track.SizeChanged+=(_,_)=>{
            var radius=Math.Max(2,Track.ActualHeight/2);
            Track.Clip=new RectangleGeometry(new Rect(Track.RenderSize),radius,radius);
        };
        IsVisibleChanged+=(_,_)=>{if(!IsVisible){
            fold.Stop();last=session="";until=DateTime.MinValue;
            NextScale.BeginAnimation(ScaleTransform.ScaleXProperty,null);
        }};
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
        Panel.Width=open?expandedWidth:(minimal?156:216);
        Panel.Padding=open?new Thickness(16,10,16,10):new Thickness(1);
        Panel.CornerRadius=new CornerRadius(open?18:7);
        Panel.BorderBrush=!open&&isOvertime&&!minimal?BorderDone:BorderDefault;
        Head.Visibility=Goal.Visibility=Details.Visibility=open?Visibility.Visible:Visibility.Collapsed;
        Track.Margin=open?new Thickness(0,10,0,10):new Thickness(0);
        Track.Height=open?6:9;
        Track.Visibility=open&&minimal?Visibility.Collapsed:Visibility.Visible;
        Goal.Margin=new Thickness(0,10,0,minimal?10:0);
        Left=Math.Round((SystemParameters.PrimaryScreenWidth-Panel.Width)/2); Top=7;
    }
    internal void Preview(string path,bool open=true){
        Layout(open);UpdateLayout();
        var w=Math.Max(1,(int)Math.Ceiling(Panel.ActualWidth));
        var h=Math.Max(1,(int)Math.Ceiling(Panel.ActualHeight));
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
        // 前端已按投入时间计算两个终点。只对同一任务的浅色终点向前过渡。
        var goal=GetDouble("plan");
        var next=Math.Clamp(GetDouble("ahead"),0,1);
        var bar=Get("bar");
        minimal=goal<=0||bar=="plain";
        var motion=Get("motion");
        var animate=IsVisible&&!paused&&!wasPaused&&session==Get("session")&&goal==plan&&
            Ahead.Visibility==Visibility.Visible&&bar=="dual"&&!minimal&&
            motion!="off"&&SystemParameters.ClientAreaAnimation;
        if(next!=NextScale.ScaleX||!animate){
            var from=NextScale.ScaleX;
            NextScale.BeginAnimation(ScaleTransform.ScaleXProperty,null);
            NextScale.ScaleX=next;
            if(animate&&next>from){
                var tween=new DoubleAnimation(from,next,TimeSpan.FromMilliseconds(motion=="subtle"?250:600)){
                    EasingFunction=new QuadraticEase{EasingMode=EasingMode.EaseOut},FillBehavior=FillBehavior.Stop
                };
                NextScale.BeginAnimation(ScaleTransform.ScaleXProperty,tween);
            }
        }
        SpentScale.ScaleX=Math.Clamp(GetDouble("progress"),0,1);
        session=Get("session");plan=goal;wasPaused=paused;isOvertime=overtime;
        Track.Background=minimal?(paused?Muted:MinimalFill):Neutral;
        Spent.Background=paused?Muted:Dark;
        Ahead.Background=paused?DotPaused:Light;
        Spent.Visibility=minimal?Visibility.Collapsed:Visibility.Visible;
        Ahead.Visibility=!minimal&&bar=="dual"?Visibility.Visible:Visibility.Collapsed;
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
        else Layout(Details.IsVisible);
    }
}
