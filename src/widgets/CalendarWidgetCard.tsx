import { useEffect, useMemo, useState } from "react";
import { toDateKey, todayKey, uid } from "@/lib/dateUtils";
import {
  loadEvents,
  loadTasks,
  saveEvents,
  type DeskEvent,
  type DeskTask,
} from "@/lib/localData";
import {
  fetchNeisSchedule,
  loadNeisConfig,
  type NeisScheduleItem,
  type NeisSchoolConfig,
} from "@/lib/neisApi";
import { Plus, Trash2, X } from "lucide-react";

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

export default function CalendarWidgetCard() {
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return d;
  });
  const [events, setEvents] = useState<DeskEvent[]>(loadEvents);
  const [tasks, setTasks] = useState<DeskTask[]>(loadTasks);
  const [neisConfig, setNeisConfig] = useState<NeisSchoolConfig | null>(loadNeisConfig);
  const [neisItems, setNeisItems] = useState<NeisScheduleItem[]>([]);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftTime, setDraftTime] = useState("");

  useEffect(() => {
    const onTasks = () => setTasks(loadTasks());
    const onEvents = () => setEvents(loadEvents());
    const onNeis = () => setNeisConfig(loadNeisConfig());
    window.addEventListener("td-tasks-changed", onTasks);
    window.addEventListener("td-events-changed", onEvents);
    window.addEventListener("neis-config-changed", onNeis);
    return () => {
      window.removeEventListener("td-tasks-changed", onTasks);
      window.removeEventListener("td-events-changed", onEvents);
      window.removeEventListener("neis-config-changed", onNeis);
    };
  }, []);

  const cells = useMemo(() => {
    const y = cursor.getFullYear();
    const m = cursor.getMonth();
    const startOffset = new Date(y, m, 1).getDay();
    const gridStart = new Date(y, m, 1 - startOffset);
    const days: Date[] = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(gridStart);
      d.setDate(gridStart.getDate() + i);
      days.push(d);
    }
    const lastRow = days.slice(35, 42);
    return lastRow.every((d) => d.getMonth() !== m) ? days.slice(0, 35) : days;
  }, [cursor]);

  const fromKey = toDateKey(cells[0]);
  const toKey = toDateKey(cells[cells.length - 1]);

  useEffect(() => {
    if (!neisConfig) {
      setNeisItems([]);
      return;
    }
    let cancelled = false;
    void fetchNeisSchedule(neisConfig, fromKey, toKey)
      .then((list) => {
        if (!cancelled) setNeisItems(list);
      })
      .catch(() => {
        if (!cancelled) setNeisItems([]);
      });
    return () => {
      cancelled = true;
    };
  }, [neisConfig, fromKey, toKey]);

  const weekRows = Math.ceil(cells.length / 7);
  const today = todayKey();
  const monthLabel = `${cursor.getFullYear()}년 ${cursor.getMonth() + 1}월`;

  const handleAddEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDate || !draftTitle.trim()) return;
    const next: DeskEvent[] = [
      ...events,
      {
        id: uid("ev"),
        title: draftTitle.trim(),
        date: selectedDate,
        time: draftTime || undefined,
        color: "teal",
      },
    ];
    setEvents(next);
    saveEvents(next);
    setDraftTitle("");
    setDraftTime("");
  };

  const handleDeleteEvent = (id: string) => {
    const next = events.filter((e) => e.id !== id);
    setEvents(next);
    saveEvents(next);
  };

  return (
    <div className="flex h-full flex-col gap-1.5">
      {/* 슬림 월 이동 바 */}
      <div className="flex items-center justify-between px-0.5 shrink-0">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setCursor((c) => new Date(c.getFullYear(), c.getMonth() - 1, 1))}
            className="h-5 w-5 inline-flex items-center justify-center rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-sm"
          >
            ‹
          </button>
          <span className="text-xs font-bold text-slate-800 dark:text-slate-100 min-w-[76px] text-center">
            {monthLabel}
          </span>
          <button
            type="button"
            onClick={() => setCursor((c) => new Date(c.getFullYear(), c.getMonth() + 1, 1))}
            className="h-5 w-5 inline-flex items-center justify-center rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-sm"
          >
            ›
          </button>
        </div>
        <button
          type="button"
          onClick={() => {
            const d = new Date();
            d.setDate(1);
            setCursor(d);
          }}
          className="h-5 px-2 rounded border border-slate-200 dark:border-slate-700 text-[10px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          오늘
        </button>
      </div>

      {/* 자동 높이 확장 월간 그리드 */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700">
        <div
          className="grid grid-cols-7 gap-px bg-slate-200 dark:bg-slate-700 w-full h-full flex-1 text-xs"
          style={{ gridTemplateRows: `auto repeat(${weekRows}, minmax(0, 1fr))` }}
        >
          {WEEKDAYS.map((w, i) => (
            <div
              key={w}
              className={`bg-slate-50 dark:bg-slate-800 py-1 text-center text-[11px] font-medium ${
                i === 0 ? "text-rose-500" : i === 6 ? "text-blue-500" : "text-slate-500"
              }`}
            >
              {w}
            </div>
          ))}
          {cells.map((d) => {
            const key = toDateKey(d);
            const inMonth = d.getMonth() === cursor.getMonth();
            const isToday = key === today;
            const dow = d.getDay();
            const dayEvents = events.filter((ev) => ev.date === key);
            const dayNeis = neisItems.filter((n) => n.date === key);
            const dayTasks = tasks.filter((t) => t.dueDate === key);

            return (
              <div
                key={key}
                onClick={() => setSelectedDate((cur) => (cur === key ? null : key))}
                className={`flex flex-col h-full min-h-0 gap-0.5 p-1 overflow-hidden cursor-pointer transition-colors ${
                  isToday
                    ? "bg-emerald-50 dark:bg-emerald-950/40"
                    : selectedDate === key
                    ? "bg-blue-50/70 dark:bg-blue-950/30"
                    : "bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                } ${inMonth ? "" : "opacity-40"}`}
              >
                <span
                  className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-semibold shrink-0 ${
                    isToday
                      ? "bg-emerald-600 text-white"
                      : dow === 0
                      ? "text-rose-500"
                      : dow === 6
                      ? "text-blue-500"
                      : "text-slate-700 dark:text-slate-200"
                  }`}
                >
                  {d.getDate()}
                </span>

                <div className="flex-1 space-y-0.5 overflow-hidden">
                  {dayNeis.slice(0, 2).map((n) => (
                    <div
                      key={n.id}
                      title={n.title}
                      className="truncate rounded px-1 py-0.2 text-[10px] font-medium bg-violet-500 text-white"
                    >
                      {n.title}
                    </div>
                  ))}
                  {dayEvents.slice(0, 2).map((ev) => (
                    <div
                      key={ev.id}
                      title={ev.title}
                      className="truncate rounded px-1 py-0.2 text-[10px] font-medium bg-teal-600 text-white"
                    >
                      {ev.time ? `${ev.time} ` : ""}
                      {ev.title}
                    </div>
                  ))}
                  {dayTasks.slice(0, 2).map((t) => (
                    <div
                      key={t.id}
                      title={t.title}
                      className={`truncate rounded px-1 py-0.2 text-[10px] font-medium ${
                        t.done
                          ? "bg-slate-200 text-slate-500 line-through"
                          : "bg-blue-500 text-white"
                      }`}
                    >
                      {t.title}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 날짜 클릭 시 일정 확인 & 바로 추가 */}
      {selectedDate && (
        <div className="shrink-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/90 dark:bg-slate-800/70 p-2 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
              {selectedDate} 일정
            </span>
            <button
              type="button"
              onClick={() => setSelectedDate(null)}
              className="p-0.5 text-slate-400 hover:text-slate-700"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-1 text-[11px] max-h-20 overflow-y-auto widget-scroll">
            {neisItems
              .filter((n) => n.date === selectedDate)
              .map((n) => (
                <div key={n.id} className="text-violet-700 dark:text-violet-300 truncate">
                  • [학사] {n.title}
                </div>
              ))}
            {events
              .filter((ev) => ev.date === selectedDate)
              .map((ev) => (
                <div key={ev.id} className="flex items-center justify-between gap-1 text-teal-700 dark:text-teal-300">
                  <span className="truncate">
                    • {ev.time ? `${ev.time} ` : ""}
                    {ev.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDeleteEvent(ev.id)}
                    className="text-slate-400 hover:text-rose-500 shrink-0"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            {tasks
              .filter((t) => t.dueDate === selectedDate)
              .map((t) => (
                <div key={t.id} className="text-blue-700 dark:text-blue-300 truncate">
                  • [할 일] {t.title} {t.done ? "(완료)" : ""}
                </div>
              ))}
          </div>

          <form onSubmit={handleAddEvent} className="flex items-center gap-1">
            <input
              type="text"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              placeholder="일정 제목 입력..."
              className="flex-1 min-w-0 h-6 px-2 text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
            <input
              type="time"
              value={draftTime}
              onChange={(e) => setDraftTime(e.target.value)}
              className="h-6 w-[76px] px-1 text-[10px] rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
            <button
              type="submit"
              disabled={!draftTitle.trim()}
              className="h-6 px-2 rounded bg-primary text-primary-foreground text-[11px] flex items-center disabled:opacity-40"
            >
              <Plus className="w-3 h-3" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
