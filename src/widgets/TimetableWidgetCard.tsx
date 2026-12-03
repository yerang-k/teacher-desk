import { useEffect, useState } from "react";
import {
  loadPeriodStarts,
  loadTimetable,
  saveTimetable,
  type DeskTimetableCell,
} from "@/lib/localData";

const DAYS = [
  { num: 1, label: "월" },
  { num: 2, label: "화" },
  { num: 3, label: "수" },
  { num: 4, label: "목" },
  { num: 5, label: "금" },
];
const PERIODS = [1, 2, 3, 4, 5, 6, 7];

function toMin(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

export default function TimetableWidgetCard() {
  const [map, setMap] = useState<Record<string, DeskTimetableCell>>(loadTimetable);
  const [starts, setStarts] = useState<string[]>(loadPeriodStarts);
  const [mode, setMode] = useState<"today" | "week">("week");
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [draftSub, setDraftSub] = useState("");
  const [draftRoom, setDraftRoom] = useState("");
  const [nowMin, setNowMin] = useState(() => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  });

  useEffect(() => {
    const id = window.setInterval(() => {
      const d = new Date();
      setNowMin(d.getHours() * 60 + d.getMinutes());
    }, 30_000);
    const onChanged = () => {
      setMap(loadTimetable());
      setStarts(loadPeriodStarts());
    };
    window.addEventListener("td-timetable-changed", onChanged);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("td-timetable-changed", onChanged);
    };
  }, []);

  const jsDay = new Date().getDay();
  const todayDay = jsDay >= 1 && jsDay <= 5 ? jsDay : 1;
  const isWeekend = jsDay === 0 || jsDay === 6;

  const openEdit = (key: string) => {
    const cur = map[key];
    setEditingKey(key);
    setDraftSub(cur?.subject ?? "");
    setDraftRoom(cur?.room ?? "");
  };

  const saveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingKey) return;
    const next = { ...map };
    if (draftSub.trim()) {
      next[editingKey] = { subject: draftSub.trim(), room: draftRoom.trim() || undefined };
    } else {
      delete next[editingKey];
    }
    setMap(next);
    saveTimetable(next);
    setEditingKey(null);
  };

  return (
    <div className="flex flex-col h-full gap-2">
      <div className="flex items-center justify-between shrink-0">
        <span className="text-[11px] text-slate-500">
          {mode === "week"
            ? "칸을 클릭해 직접 입력·수정"
            : isWeekend
            ? "주말 (월요일 미리보기)"
            : `오늘 (${DAYS[todayDay - 1].label})`}
        </span>
        <div className="flex rounded-md border border-slate-200 dark:border-slate-700 overflow-hidden text-[11px]">
          <button
            type="button"
            onClick={() => setMode("today")}
            className={`px-2 py-0.5 ${
              mode === "today" ? "bg-primary text-primary-foreground font-medium" : "text-slate-500"
            }`}
          >
            오늘
          </button>
          <button
            type="button"
            onClick={() => setMode("week")}
            className={`px-2 py-0.5 ${
              mode === "week" ? "bg-primary text-primary-foreground font-medium" : "text-slate-500"
            }`}
          >
            주간
          </button>
        </div>
      </div>

      {editingKey && (
        <form
          onSubmit={saveEdit}
          className="rounded-lg border border-primary/40 bg-slate-50 dark:bg-slate-800/80 p-2 space-y-1.5 shrink-0"
        >
          <div className="grid grid-cols-2 gap-1.5">
            <input
              autoFocus
              type="text"
              value={draftSub}
              onChange={(e) => setDraftSub(e.target.value)}
              placeholder="반/과목 (예: 2-3 국어)"
              className="h-7 px-2 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
            <input
              type="text"
              value={draftRoom}
              onChange={(e) => setDraftRoom(e.target.value)}
              placeholder="교실 (선택)"
              className="h-7 px-2 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
          <div className="flex justify-end gap-1">
            <button
              type="button"
              onClick={() => setEditingKey(null)}
              className="h-6 px-2 text-[11px] rounded border border-slate-200 dark:border-slate-700"
            >
              취소
            </button>
            <button
              type="submit"
              className="h-6 px-2.5 text-[11px] rounded bg-primary text-primary-foreground font-medium"
            >
              저장 (비우면 삭제)
            </button>
          </div>
        </form>
      )}

      {mode === "today" ? (
        <div className="space-y-1">
          {PERIODS.map((p, idx) => {
            const key = `${todayDay}-${p}`;
            const cell = map[key];
            const start = starts[idx] ?? "09:00";
            const isNow = !isWeekend && nowMin >= toMin(start) && nowMin <= toMin(start) + 50;
            return (
              <div
                key={p}
                onClick={() => openEdit(key)}
                className={`flex items-center gap-2 px-2 py-1.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                  isNow
                    ? "bg-primary/10 border-primary/40 ring-1 ring-primary/30"
                    : cell
                    ? "bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800 hover:border-primary/40"
                    : "bg-slate-50/50 dark:bg-slate-800/30 border-transparent text-slate-400 hover:border-slate-200"
                }`}
              >
                <div className="w-12 shrink-0 flex flex-col">
                  <span className={`font-semibold text-[11px] ${isNow ? "text-primary" : "text-slate-600 dark:text-slate-300"}`}>
                    {p}교시
                  </span>
                  <span className="text-[9px] text-slate-400">{start}</span>
                </div>
                {cell ? (
                  <div className="flex-1 min-w-0 flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                      {cell.subject}
                    </span>
                    {cell.room && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 shrink-0">
                        {cell.room}
                      </span>
                    )}
                  </div>
                ) : (
                  <span className="text-[11px] text-slate-400">공강 (클릭해 입력)</span>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <table className="w-full border-collapse text-[11px]">
          <thead>
            <tr>
              <th className="w-7 py-1 text-center text-slate-400 border-b border-slate-100 dark:border-slate-800">
                교시
              </th>
              {DAYS.map((d) => (
                <th
                  key={d.num}
                  className={`py-1 text-center font-semibold border-b border-slate-100 dark:border-slate-800 ${
                    !isWeekend && d.num === todayDay ? "text-primary bg-primary/5" : "text-slate-600 dark:text-slate-300"
                  }`}
                >
                  {d.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {PERIODS.map((p) => (
              <tr key={p} className="border-b border-slate-100/80 dark:border-slate-800/60">
                <td className="py-1 text-center text-[10px] text-slate-400 font-medium">{p}</td>
                {DAYS.map((d) => {
                  const key = `${d.num}-${p}`;
                  const cell = map[key];
                  return (
                    <td
                      key={d.num}
                      onClick={() => openEdit(key)}
                      className={`py-1 px-0.5 text-center cursor-pointer hover:bg-primary/10 transition-colors ${
                        !isWeekend && d.num === todayDay ? "bg-primary/5" : ""
                      }`}
                    >
                      {cell ? (
                        <div className="rounded bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 px-1 py-0.5 leading-tight">
                          <div className="font-semibold truncate max-w-[56px] mx-auto">
                            {cell.subject}
                          </div>
                          {cell.room && (
                            <div className="text-[9px] opacity-75 truncate">{cell.room}</div>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-300 dark:text-slate-700">-</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
