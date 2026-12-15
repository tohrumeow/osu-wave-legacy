// Read-only geometry probe for the primary Windows taskbar.
// Emits physical pixels. No resizing or reparenting of Explorer windows.
using System;
using System.Runtime.InteropServices;
using System.Windows.Automation;
using System.Threading;
using System.Text;

class BarMetrics {
    [StructLayout(LayoutKind.Sequential)]
    struct Rect { public int Left, Top, Right, Bottom; }
    [DllImport("user32.dll", CharSet=CharSet.Unicode)]
    static extern IntPtr FindWindow(string cls, string name);
    [DllImport("user32.dll", CharSet=CharSet.Unicode)]
    static extern IntPtr FindWindowEx(IntPtr parent, IntPtr prev, string cls, string name);
    [DllImport("user32.dll")]
    static extern bool GetWindowRect(IntPtr window,out Rect bounds);
    [DllImport("user32.dll")]
    static extern bool SetProcessDpiAwarenessContext(IntPtr context);
    [DllImport("user32.dll")]
    static extern IntPtr GetForegroundWindow();
    [StructLayout(LayoutKind.Sequential)]
    struct Point { public int X, Y; }
    [DllImport("user32.dll")]
    static extern IntPtr WindowFromPoint(Point point);
    [DllImport("user32.dll")]
    static extern IntPtr GetAncestor(IntPtr hwnd,uint flag);
    [DllImport("user32.dll", CharSet=CharSet.Unicode)]
    static extern int GetClassName(IntPtr hwnd,StringBuilder name,int length);

    static string Read(bool debug) {
        IntPtr bar=FindWindow("Shell_TrayWnd",null);
        Rect r,tray;
        if(!GetWindowRect(bar,out r))return "missing";
        Rect bounds;
        var foreground=GetForegroundWindow();
        if(GetWindowRect(foreground,out bounds) && bounds.Left<=r.Left && bounds.Right>=r.Right &&
           bounds.Top<=0 && bounds.Bottom>=r.Bottom){
            var cls=new StringBuilder(128);
            GetClassName(foreground,cls,cls.Capacity);
            if(cls.ToString()!="Progman" && cls.ToString()!="WorkerW")return "fullscreen";
        }
        int left=r.Left;
        int right=GetWindowRect(FindWindowEx(bar,IntPtr.Zero,"TrayNotifyWnd",null),out tray)
            ? tray.Left : r.Right;
        if(debug)Console.Error.WriteLine("Taskbar {0},{1},{2},{3} Tray {4}",r.Left,r.Top,r.Right,r.Bottom,right);
        var root=AutomationElement.FromHandle(bar);
        var condition=new OrCondition(
            new PropertyCondition(AutomationElement.ControlTypeProperty,ControlType.Button),
            new PropertyCondition(AutomationElement.ControlTypeProperty,ControlType.ListItem),
            new PropertyCondition(AutomationElement.ControlTypeProperty,ControlType.CheckBox),
            new PropertyCondition(AutomationElement.ControlTypeProperty,ControlType.MenuItem));
        foreach(AutomationElement e in root.FindAll(TreeScope.Descendants,condition)){
            var b=e.Current.BoundingRectangle;
            if(b.IsEmpty || b.Width<2 || b.Height<2 || b.Bottom<=r.Top || b.Top>=r.Bottom)continue;
            string cls=e.Current.ClassName;
            if(debug)Console.Error.WriteLine("{0} {1}",cls,b);
            if(cls.StartsWith("SystemTray.") || b.Left>=right)right=Math.Min(right,(int)b.Left);
            else left=Math.Max(left,(int)Math.Ceiling(b.Right));
        }
        if(right==r.Right||left==r.Left)return "missing";
        var spot=new Point { X=right-50, Y=(r.Top+r.Bottom)/2 };
        // Explorer can jump ahead of topmost windows after a click in the tray.
        bool covered=GetAncestor(WindowFromPoint(spot),2)==bar;
        return string.Join(" ",left,r.Top,right,r.Bottom,covered?1:0);
    }
    static void Main(string[] args){
        try { SetProcessDpiAwarenessContext(new IntPtr(-4)); } catch(EntryPointNotFoundException){}
        bool debug=args.Length>0;
        if(!debug)ThreadPool.QueueUserWorkItem(delegate { Console.ReadLine(); Environment.Exit(0); });
        string last=null;
        do{
            string next;
            try{next=Read(debug);}catch(Exception){next="missing";}
            if(next!=last)Console.WriteLine(next);
            last=next;
            if(!debug)Thread.Sleep(2200);
        }while(!debug);
    }
}
