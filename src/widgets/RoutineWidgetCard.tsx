import { useEffect, useRef, useState } from "react";
import { todayKey } from "@/lib/dateUtils";
import {
  CheckCircle2,
  Circle,
  Plus,
  Trash2,
  Flame,
  Bell,
  BellOff,
  X,
  Clock,
} from "lucide-react";

const ROUTINE_STORAGE_KEY = "teacher_widget_daily_routine_v1";

interface RoutineItem {
  id: string;
  text: string;
  done: boolean;
  /** 알림 시각 ("HH:MM", 예: "16:20") */
  alarmTime?: string;
}

interface RoutineState {
  date: string;
  streak: number;
  lastCompletedDate: string | null;
  items: RoutineItem[];
}

const DEFAULT_ITEMS: RoutineItem[] = [
  { id: "rt-1", text: "💧 물 충분히 마시기", done: false, alarmTime: "10:30" },
  { id: "rt-2", text: "🧘 목·어깨 스트레칭", done: false, alarmTime: "14:30" },
  { id: "rt-3", text: "📋 오늘 출결·진도 마감 확인", done: false, alarmTime: "16:00" },
  { id: "rt-4", text: "🔌 퇴근 전 문단속·PC 정리", done: false, alarmTime: "16:30" },
];

function loadRoutine(): RoutineState {
  const today = todayKey();
  try {
    const raw = localStorage.getItem(ROUTINE_STORAGE_KEY);
    if (!raw) {
      return { date: today, streak: 0, lastCompletedDate: null, items: DEFAULT_ITEMS };
    }
    const parsed = JSON.parse(raw) as RoutineState;
    if (!Array.isArray(parsed.items)) {
      return { date: today, streak: 0, lastCompletedDate: null, items: DEFAULT_ITEMS };
    }
    // 날짜가 바뀌었으면 체크 상태 자동 초기화 (알림 시각은 그대로 유지!)
    if (parsed.date !== today) {
      return {
        date: today,
        streak: parsed.streak ?? 0,
        lastCompletedDate: parsed.lastCompletedDate ?? null,
        items: parsed.items.map((it) => ({ ...it, done: false })),
      };
    }
    return parsed;
  } catch {
    return { date: today, streak: 0, lastCompletedDate: null, items: DEFAULT_ITEMS };
  }
}

function currentHHMM(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function addMinutesHHMM(hhmm: string, mins: number): string {
  const [h, m] = hhmm.split(":").map(Number);
  const total = (h * 60 + m + mins) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

function playGentleChime() {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    const ctx = new AudioCtx();
    [587.33, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.14;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.16, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.5);
    });
  } catch {
    // ignore
  }
}

export default function RoutineWidgetCard() {
  const [state, setState] = useState<RoutineState>(loadRoutine);
  const [draft, setDraft] = useState("");
  const [draftTime, setDraftTime] = useState("");
  const [editingTimeId, setEditingTimeId] = useState<string | null>(null);
  const [activeAlert, setActiveAlert] = useState<RoutineItem | null>(null);

  // 오늘 이미 울린 알림 기록 ("YYYY-MM-DD|itemId|HH:MM")
  const firedRef = useRef<Set<string>>(new Set());
  // 스누즈(5분 뒤 다시 알림) 예약 맵 (itemId -> "HH:MM")
  const snoozeRef = useRef<Map<string, string>>(new Map());
  const stateRef = useRef(state);
  stateRef.current = state;

  // 15초마다 날짜 변경 및 루틴 알림 시각 확인
  useEffect(() => {
    const check = () => {
      const today = todayKey();
      const cur = stateRef.current;

      // 자정이 지났으면 자동 초기화
      if (cur.date !== today) {
        firedRef.current.clear();
        snoozeRef.current.clear();
        setState((prev) => ({
          ...prev,
          date: today,
          items: prev.items.map((it) => ({ ...it, done: false })),
        }));
        return;
      }

      const nowTime = currentHHMM();
      for (const item of cur.items) {
        if (item.done) continue;
        const targetTime = snoozeRef.current.get(item.id) ?? item.alarmTime;
        if (!targetTime || targetTime !== nowTime) continue;

        const key = `${today}|${item.id}|${targetTime}`;
        if (firedRef.current.has(key)) continue;
        firedRef.current.add(key);
        snoozeRef.current.delete(item.id);

        // 1) 부드러운 알림음
        playGentleChime();
        // 2) 위젯 화면 알림 팝업
        setActiveAlert(item);
        // 3) Windows 네이티브 알림 팝업 (다른 창 작업 중에도 화면에 뜸)
        const api = (window as any).electronAPI;
        if (api?.showNotification) {
          void api.showNotification(
            `⏰ 루틴 알림 (${targetTime})`,
            item.text
          );
        } else if ("Notification" in window && Notification.permission === "granted") {
          new Notification(`⏰ 루틴 알림 (${targetTime})`, { body: item.text });
        }
      }
    };

    check();
    const id = window.setInterval(check, 15_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(ROUTINE_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
  }, [state]);

  const doneCount = state.items.filter((i) => i.done).length;
  const totalCount = state.items.length;
  const percent = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  const toggleItem = (id: string) => {
    setState((prev) => {
      const nextItems = prev.items.map((it) =>
        it.id === id ? { ...it, done: !it.done } : it
      );
      const allDone = nextItems.length > 0 && nextItems.every((i) => i.done);
      let streak = prev.streak;
      let lastCompletedDate = prev.lastCompletedDate;
      if (allDone && prev.lastCompletedDate !== prev.date) {
        streak = prev.streak + 1;
        lastCompletedDate = prev.date;
      }
      return { ...prev, items: nextItems, streak, lastCompletedDate };
    });
  };

  const updateItemTime = (id: string, time: string) => {
    snoozeRef.current.delete(id);
    setState((prev) => ({
      ...prev,
      items: prev.items.map((it) =>
        it.id === id ? { ...it, alarmTime: time || undefined } : it
      ),
    }));
  };

  const addItem = (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setState((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          id: `rt-${Date.now()}`,
          text,
          done: false,
          alarmTime: draftTime || undefined,
        },
      ],
    }));
    setDraft("");
    setDraftTime("");
  };

  const removeItem = (id: string) => {
    snoozeRef.current.delete(id);
    setState((prev) => ({
      ...prev,
      items: prev.items.filter((it) => it.id !== id),
    }));
  };

  return (
    <div className="flex flex-col h-full gap-2">
      {/* 오늘 달성률 + 연속 일수 */}
      <div className="space-y-1 shrink-0">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            {percent === 100 && totalCount > 0
              ? "🎉 오늘 루틴 모두 완료!"
              : `오늘 달성 ${doneCount}/${totalCount} (${percent}%)`}
          </span>
          {state.streak > 0 && (
            <span className="flex items-center gap-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-400">
              <Flame className="w-3 h-3" />
              {state.streak}일 달성
            </span>
          )}
        </div>
        <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${
              percent === 100 ? "bg-emerald-500" : "bg-primary"
            }`}
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>

      {/* 루틴 추가 입력 + 알림 시각 선택 */}
      <form onSubmit={addItem} className="flex items-center gap-1 shrink-0">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="루틴 추가 (Enter)..."
          className="flex-1 min-w-0 h-7 px-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/70 focus:outline-none focus:ring-1 focus:ring-primary"
        />
        <input
          type="time"
          value={draftTime}
          onChange={(e) => setDraftTime(e.target.value)}
          title="알림 시각 설정 (선택)"
          className="h-7 w-[82px] px-1 text-[10px] rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 shrink-0"
        />
        <button
          type="submit"
          disabled={!draft.trim()}
          className="h-7 px-2 rounded-md bg-primary text-primary-foreground text-xs flex items-center disabled:opacity-40 shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </form>

      {/* 루틴 목록 */}
      <ul className="space-y-1">
        {state.items.map((item) => (
          <li
            key={item.id}
            onClick={() => toggleItem(item.id)}
            className={`group/rt flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg border cursor-pointer transition-colors ${
              item.done
                ? "bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200/60 dark:border-emerald-900/40"
                : "bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800 hover:border-slate-300"
            }`}
          >
            <div className="flex items-center gap-1.5 min-w-0 flex-1">
              {item.done ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              ) : (
                <Circle className="w-4 h-4 text-slate-300 shrink-0" />
              )}
              <span
                className={`text-xs truncate ${
                  item.done
                    ? "line-through text-slate-400"
                    : "font-medium text-slate-800 dark:text-slate-100"
                }`}
              >
                {item.text}
              </span>
            </div>

            {/* 알림 시각 설정/편집 칩 */}
            <div
              className="flex items-center gap-1 shrink-0"
              onClick={(e) => e.stopPropagation()}
            >
              {editingTimeId === item.id ? (
                <div className="flex items-center gap-0.5">
                  <input
                    autoFocus
                    type="time"
                    value={item.alarmTime ?? ""}
                    onChange={(e) => updateItemTime(item.id, e.target.value)}
                    onBlur={() => setEditingTimeId(null)}
                    className="h-5 w-[78px] px-1 text-[10px] rounded border border-primary bg-white dark:bg-slate-800"
                  />
                  {item.alarmTime && (
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        updateItemTime(item.id, "");
                        setEditingTimeId(null);
                      }}
                      title="알림 끄기"
                      className="p-0.5 text-slate-400 hover:text-rose-500"
                    >
                      <BellOff className="w-3 h-3" />
                    </button>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setEditingTimeId(item.id)}
                  title="알림 시각 설정/변경"
                  className={`flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-mono transition-colors ${
                    item.alarmTime
                      ? "bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200/70 dark:border-amber-800/50"
                      : "text-slate-300 opacity-0 group-hover/rt:opacity-100 hover:text-primary"
                  }`}
                >
                  <Bell className="w-2.5 h-2.5" />
                  {item.alarmTime ? item.alarmTime : "알림"}
                </button>
              )}

              <button
                type="button"
                onClick={() => removeItem(item.id)}
                className="opacity-0 group-hover/rt:opacity-100 text-slate-400 hover:text-rose-500 p-0.5"
                title="삭제"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          </li>
        ))}
      </ul>

      <div className="text-[10px] text-slate-400 text-center mt-auto pt-1">
        시각을 지정하면 해당 시간에 알림창이 뜹니다 · 매일 자정 초기화
      </div>

      {/* 지정 시각 도달 시 중앙 알림 팝업 */}
      {activeAlert && (
        <div
          data-widget-interactive="true"
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/35 backdrop-blur-[2px] p-4"
          onClick={() => setActiveAlert(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800/60 shadow-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-full bg-amber-100 dark:bg-amber-950/70 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
                  <Bell className="w-4 h-4" />
                </span>
                <div>
                  <div className="text-xs font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    루틴 알림 · {activeAlert.alarmTime}
                  </div>
                  <div className="text-sm font-bold text-slate-800 dark:text-slate-100 mt-0.5">
                    {activeAlert.text}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveAlert(null)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  toggleItem(activeAlert.id);
                  setActiveAlert(null);
                }}
                className="flex-1 h-9 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                완료 체크하기
              </button>
              <button
                type="button"
                onClick={() => {
                  snoozeRef.current.set(
                    activeAlert.id,
                    addMinutesHHMM(currentHHMM(), 5)
                  );
                  setActiveAlert(null);
                }}
                className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                5분 뒤 다시
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
