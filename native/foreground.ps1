# A read-only foreground-window probe. No screenshots, window text, or keystrokes are collected.
$ErrorActionPreference = 'Stop'
Add-Type @'
using System;
using System.Runtime.InteropServices;
using System.Text;
public class BuddyForeground {
 [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
 [StructLayout(LayoutKind.Sequential)] public struct MONITORINFO { public int cbSize; public RECT monitor; public RECT work; public uint flags; }
 [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
 [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
 [DllImport("user32.dll")] public static extern IntPtr MonitorFromWindow(IntPtr h, uint flags);
 [DllImport("user32.dll", CharSet=CharSet.Auto)] public static extern bool GetMonitorInfo(IntPtr h, ref MONITORINFO m);
 [DllImport("user32.dll", CharSet=CharSet.Auto)] public static extern int GetClassName(IntPtr h, StringBuilder b, int n);
 public static bool Fullscreen() {
  var h = GetForegroundWindow(); if(h == IntPtr.Zero) return false;
  var b = new StringBuilder(256); GetClassName(h,b,256);
  var c = b.ToString(); if(c == "Progman" || c == "WorkerW" || c == "Shell_TrayWnd") return false;
  RECT r; if(!GetWindowRect(h,out r)) return false;
  var m = new MONITORINFO(); m.cbSize = Marshal.SizeOf(m);
  if(!GetMonitorInfo(MonitorFromWindow(h,2),ref m)) return false;
  return r.Left <= m.monitor.Left && r.Top <= m.monitor.Top && r.Right >= m.monitor.Right && r.Bottom >= m.monitor.Bottom;
 }
}
'@
while ($true) {
  try { if ([BuddyForeground]::Fullscreen()) { [Console]::WriteLine('1') } else { [Console]::WriteLine('0') } } catch { [Console]::WriteLine('error') }
  Start-Sleep -Milliseconds 900
}
