import { useEffect, useRef, useState } from "react";
import { Play, Pause, RotateCcw, Volume2, VolumeX, Flag } from "lucide-react";

type TimerMode = "countdown" | "pomodoro" | "stopwatch";

function playBellChime() {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99]; // C5 - E5 - G5
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.14;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.18, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.6);
    });
  } catch {
    // ignore
  }
}

function fmtMMSS(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const hh = Math.floor(s / 3600);
  const mm = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  if (hh > 0) {
    return `${hh}:${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
  }
  return `${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
}

export default function TimerWidgetCard() {
  const [mode, setMode] = useState<TimerMode>("countdown");
  const [running, setRunning] = useState(false);
  const [muted, setMuted] = useState(false);

  // 카운트다운 / 뽀모도로 상태
  const [presetSec, setPresetSec] = useState(300); // 기본 5분
  const [remainSec, setRemainSec] = useState(300);
  const [pomoPhase, setPomoPhase] = useState<"focus" | "break">("focus");

  // 스톱워치 상태
  const [elapsedSec, setElapsedSec] = useState(0);
  const [laps, setLaps] = useState<number[]>([]);

  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      if (mode === "stopwatch") {
        setElapsedSec((s) => s + 1);
      } else {
        setRemainSec((prev) => {
          if (prev <= 1) {
            if (!mutedRef.current) playBellChime();
            if (mode === "pomodoro") {
              setPomoPhase((ph) => {
                const next = ph === "focus" ? "break" : "focus";
                const nextSec = next === "focus" ? 25 * 60 : 5 * 60;
                setPresetSec(nextSec);
                setRemainSec(nextSec);
                return next;
              });
              return 0;
            }
            setRunning(false);
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, mode]);

  const switchMode = (next: TimerMode) => {
    setRunning(false);
    setMode(next);
    if (next === "pomodoro") {
      setPomoPhase("focus");
      setPresetSec(25 * 60);
      setRemainSec(25 * 60);
    } else if (next === "countdown") {
      setPresetSec(300);
      setRemainSec(300);
    } else {
      setElapsedSec(0);
      setLaps([]);
    }
  };

  const applyPreset = (sec: number) => {
    setRunning(false);
    setPresetSec(sec);
    setRemainSec(sec);
  };

  const handleReset = () => {
    setRunning(false);
    if (mode === "stopwatch") {
      setElapsedSec(0);
      setLaps([]);
    } else {
      setRemainSec(presetSec);
    }
  };

  const progress =
    mode === "stopwatch"
      ? 0
      : presetSec > 0
      ? Math.round(((presetSec - remainSec) / presetSec) * 100)
      : 0;

  return (
    <div className="flex flex-col h-full justify-between gap-2">
      {/* 모드 탭 + 음소거 */}
      <div className="flex items-center justify-between gap-1 shrink-0">
        <div className="flex rounded-md border border-slate-200 dark:border-slate-700 overflow-hidden text-[11px]">
          {(
            [
              { id: "countdown", label: "타이머" },
              { id: "pomodoro", label: "뽀모도로" },
              { id: "stopwatch", label: "스톱워치" },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => switchMode(m.id)}
              className={`px-2 py-0.5 transition-colors ${
                mode === m.id
                  ? "bg-primary text-primary-foreground font-medium"
                  : "text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setMuted((v) => !v)}
          title={muted ? "알림음 켜기" : "알림음 끄기"}
          className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
        >
          {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5 text-primary" />}
        </button>
      </div>

      {/* 메인 시간 표시 */}
      <div className="rounded-xl bg-slate-50/90 dark:bg-slate-800/60 py-2.5 px-3 text-center space-y-1.5">
        {mode === "pomodoro" && (
          <div className="text-[10px] font-semibold uppercase tracking-wide text-primary">
            {pomoPhase === "focus" ? "🔥 집중 시간 (25분)" : "☕ 휴식 시간 (5분)"}
          </div>
        )}
        <div
          className={`font-mono text-3xl font-extrabold tracking-tight ${
            mode !== "stopwatch" && remainSec === 0
              ? "text-rose-500 animate-pulse"
              : "text-slate-800 dark:text-slate-100"
          }`}
        >
          {mode === "stopwatch" ? fmtMMSS(elapsedSec) : fmtMMSS(remainSec)}
        </div>
        {mode !== "stopwatch" && (
          <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
            <div
              className="h-full bg-primary transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
        )}
      </div>

      {/* 프리셋 버튼 (타이머 모드) 또는 랩 기록 (스톱워치) */}
      {mode === "countdown" && (
        <div className="flex flex-wrap items-center justify-center gap-1 shrink-0">
          {[
            { label: "1분", sec: 60 },
            { label: "3분", sec: 180 },
            { label: "5분", sec: 300 },
            { label: "10분", sec: 600 },
            { label: "15분", sec: 900 },
          ].map((p) => (
            <button
              key={p.sec}
              type="button"
              onClick={() => applyPreset(p.sec)}
              className={`px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                presetSec === p.sec
                  ? "bg-primary/15 border-primary/50 text-primary"
                  : "border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      )}

      {mode === "stopwatch" && laps.length > 0 && (
        <div className="max-h-14 overflow-y-auto widget-scroll space-y-0.5 text-[10px] text-slate-500 px-1">
          {laps.map((l, idx) => (
            <div key={idx} className="flex justify-between font-mono">
              <span>구간 {laps.length - idx}</span>
              <span className="font-semibold text-slate-700 dark:text-slate-300">{fmtMMSS(l)}</span>
            </div>
          ))}
        </div>
      )}

      {/* 시작 / 일시정지 / 초기화 컨트롤 */}
      <div className="flex items-center justify-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => setRunning((r) => !r)}
          className={`flex-1 h-7 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-colors ${
            running
              ? "bg-amber-500 text-white hover:bg-amber-600"
              : "bg-primary text-primary-foreground hover:opacity-90"
          }`}
        >
          {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          {running ? "일시정지" : "시작"}
        </button>

        {mode === "stopwatch" && running && (
          <button
            type="button"
            onClick={() => setLaps((prev) => [elapsedSec, ...prev])}
            className="h-7 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1"
            title="구간 기록"
          >
            <Flag className="w-3 h-3" />
            랩
          </button>
        )}

        <button
          type="button"
          onClick={handleReset}
          className="h-7 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center"
          title="초기화"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
