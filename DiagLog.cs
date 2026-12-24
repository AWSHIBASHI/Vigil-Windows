using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;

namespace Vigil;

/// <summary>
/// 极简本机脱敏诊断日志：仅记录时间、引擎、模型、耗时、结果与脱敏错误摘要，
/// 绝不记录 API Key、桌面截图、任务名或完整窗口标题。
/// </summary>
sealed class DiagLog {
    const int MaxLines = 300;
    readonly string file;
    readonly bool persist;
    readonly object gate = new();
    readonly List<string> lines = new();

    public DiagLog(string folder, bool persist) {
        this.persist = persist;
        file = Path.Combine(folder, "diag.log");
        if (persist && File.Exists(file)) {
            try {
                lines.AddRange(File.ReadAllLines(file).TakeLast(MaxLines));
            } catch { }
        }
    }

    public void Record(string engine, string model, long ms, string outcome, string note = "") {
        var safeNote = Sanitize(note);
        var entry = $"{DateTime.Now:MM-dd HH:mm:ss} | {engine} | {Trim(model, 28)} | {ms}ms | {outcome}" +
                    (safeNote != "" ? " | " + safeNote : "");
        lock (gate) {
            lines.Add(entry);
            if (lines.Count > MaxLines) lines.RemoveRange(0, lines.Count - MaxLines);
            if (persist) {
                try { File.WriteAllLines(file, lines); } catch { }
            }
        }
    }

    public string[] Recent(int count = 60) {
        lock (gate) return lines.TakeLast(Math.Max(1, count)).Reverse().ToArray();
    }

    public void Clear() {
        lock (gate) {
            lines.Clear();
            if (persist && File.Exists(file)) {
                try { File.Delete(file); } catch { }
            }
        }
    }

    static string Trim(string s, int max) {
        s = (s ?? "").Trim();
        return s.Length <= max ? s : s[..(max - 1)] + "…";
    }

    static string Sanitize(string s) {
        if (string.IsNullOrWhiteSpace(s)) return "";
        var clean = s.Replace("\r", " ").Replace("\n", " ").Trim();
        return Trim(clean, 100);
    }
}
