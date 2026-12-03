import { useCallback, useEffect, useState } from "react";
import {
  fetchNeisSchedule,
  loadNeisConfig,
  saveNeisConfig,
  type NeisScheduleItem,
  type NeisSchoolConfig,
} from "@/lib/neisApi";
import { todayKey } from "@/lib/dateUtils";
import NeisSchoolSetupInline from "./NeisSchoolSetupInline";
import { ChevronLeft, ChevronRight, CalendarDays, RefreshCw } from "lucide-react";

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

export default function NeisScheduleWidgetCard() {
  const [config, setConfig] = useState<NeisSchoolConfig | null>(loadNeisConfig);
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() };
  });
  const [items, setItems] = useState<NeisScheduleItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const today = todayKey();

  useEffect(() => {
    const onChanged = () => setConfig(loadNeisConfig());
    window.addEventListener("neis-config-changed", onChanged);
    return () => window.removeEventListener("neis-config-changed", onChanged);
  }, []);

  const loadSchedule = useCallback(
    async (force = false) => {
      if (!config) return;
      setLoading(true);
      setError(null);
      try {
        const m = String(cursor.month + 1).padStart(2, "0");
        const last = new Date(cursor.year, cursor.month + 1, 0).getDate();
        const list = await fetchNeisSchedule(config, `${cursor.year}-${m}-01`, `${cursor.year}-${m}-${String(last).padStart(2, "0")}`, force);
        setItems(list);
      } catch (err) {
        setError((err as Error).message || "학사일정을 불러오지 못했습니다.");
      } finally {
        setLoading(false);
      }
    },
    [config, cursor]
  );

  useEffect(() => {
    void loadSchedule();
  }, [loadSchedule]);

  if (!config) return <NeisSchoolSetupInline onSelected={setConfig} />;

  const moveMonth = (delta: number) => {
    setCursor((prev) => {
      const d = new Date(prev.year, prev.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  return (
    <div className="flex flex-col h-full gap-2">
      <div className="flex items-center justify-between shrink-0">
        <div className="flex items-center gap-0.5">
          <button type="button" onClick={() => moveMonth(-1)} className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500">
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              const d = new Date();
              setCursor({ year: d.getFullYear(), month: d.getMonth() });
            }}
            className="text-xs font-semibold text-slate-700 dark:text-slate-200 px-1.5 py-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {cursor.year}년 {cursor.month + 1}월
          </button>
          <button type="button" onClick={() => moveMonth(1)} className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500">
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => { saveNeisConfig(null); setConfig(null); }} className="text-[10px] text-slate-400 hover:text-primary hover:underline truncate max-w-[100px]">
            {config.schoolName}
          </button>
          <button type="button" disabled={loading} onClick={() => void loadSchedule(true)} className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400">
            <RefreshCw className={`w-3 h-3 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {loading && items.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-xs text-slate-400">불러오는 중...</div>
      ) : error ? (
        <div className="flex-1 flex items-center justify-center text-xs text-rose-500 text-center">{error}</div>
      ) : items.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-1 text-slate-400 text-center">
          <CalendarDays className="w-5 h-5 opacity-40" />
          <span className="text-xs">이 달에 등록된 나이스 학사일정이 없습니다.</span>
        </div>
      ) : (
        <ul className="space-y-1">
          {items.map((ev) => {
            const dow = WEEKDAYS[new Date(ev.date + "T00:00:00").getDay()];
            const isPast = ev.date < today;
            const isToday = ev.date === today;
            return (
              <li
                key={ev.id}
                className={`flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg border text-xs ${
                  isToday
                    ? "bg-primary/10 border-primary/40"
                    : ev.dayType
                    ? "bg-rose-50/50 dark:bg-rose-950/20 border-rose-200/60"
                    : "bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800"
                } ${isPast ? "opacity-55" : ""}`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`font-mono text-[11px] font-semibold shrink-0 w-12 ${ev.dayType ? "text-rose-600" : "text-slate-500"}`}>
                    {ev.date.slice(5)}({dow})
                  </span>
                  <span className="font-medium text-slate-800 dark:text-slate-100 truncate">{ev.title}</span>
                </div>
                {ev.dayType && (
                  <span className="text-[9px] px-1.5 py-0.2 rounded bg-rose-100 text-rose-700 font-medium shrink-0">
                    {ev.dayType}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
