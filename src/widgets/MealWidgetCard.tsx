import { useCallback, useEffect, useState } from "react";
import {
  fetchNeisMeals,
  loadNeisConfig,
  saveNeisConfig,
  type NeisMealItem,
  type NeisSchoolConfig,
} from "@/lib/neisApi";
import { formatDateWithDay, todayKey } from "@/lib/dateUtils";
import NeisSchoolSetupInline from "./NeisSchoolSetupInline";
import { ChevronLeft, ChevronRight, UtensilsCrossed, RefreshCw } from "lucide-react";

function shiftDate(dateKey: string, delta: number): string {
  const d = new Date(dateKey + "T00:00:00");
  d.setDate(d.getDate() + delta);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function MealWidgetCard() {
  const [config, setConfig] = useState<NeisSchoolConfig | null>(loadNeisConfig);
  const [dateKey, setDateKey] = useState(todayKey);
  const [meals, setMeals] = useState<NeisMealItem[]>([]);
  const [activeMealType, setActiveMealType] = useState("중식");
  const [showAllergy, setShowAllergy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onChanged = () => setConfig(loadNeisConfig());
    window.addEventListener("neis-config-changed", onChanged);
    return () => window.removeEventListener("neis-config-changed", onChanged);
  }, []);

  const loadMeals = useCallback(
    async (force = false) => {
      if (!config) return;
      setLoading(true);
      setError(null);
      try {
        const list = await fetchNeisMeals(config, dateKey, dateKey, force);
        setMeals(list);
        if (list.length > 0 && !list.some((m) => m.mealType === activeMealType)) {
          const lunch = list.find((m) => m.mealType === "중식");
          setActiveMealType(lunch ? lunch.mealType : list[0].mealType);
        }
      } catch (err) {
        setError((err as Error).message || "급식 정보를 불러오지 못했습니다.");
      } finally {
        setLoading(false);
      }
    },
    [config, dateKey, activeMealType]
  );

  useEffect(() => {
    void loadMeals();
  }, [loadMeals]);

  if (!config) return <NeisSchoolSetupInline onSelected={setConfig} />;
  const currentMeal = meals.find((m) => m.mealType === activeMealType) ?? meals[0] ?? null;

  return (
    <div className="flex flex-col h-full gap-2">
      <div className="flex items-center justify-between gap-1 shrink-0">
        <div className="flex items-center gap-0.5">
          <button type="button" onClick={() => setDateKey((d) => shiftDate(d, -1))} className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500">
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => setDateKey(todayKey())} className="text-xs font-semibold text-slate-700 dark:text-slate-200 px-1.5 py-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800">
            {formatDateWithDay(dateKey)}
          </button>
          <button type="button" onClick={() => setDateKey((d) => shiftDate(d, 1))} className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500">
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowAllergy((v) => !v)}
            className={`text-[10px] px-1.5 py-0.5 rounded border ${
              showAllergy ? "bg-slate-800 text-white border-slate-800" : "border-slate-200 dark:border-slate-700 text-slate-400"
            }`}
          >
            알레르기
          </button>
          <button type="button" disabled={loading} onClick={() => void loadMeals(true)} className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400">
            <RefreshCw className={`w-3 h-3 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {meals.length > 1 && (
        <div className="flex items-center gap-1 shrink-0">
          {meals.map((m) => (
            <button
              key={m.mealCode}
              type="button"
              onClick={() => setActiveMealType(m.mealType)}
              className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${
                currentMeal?.mealType === m.mealType ? "bg-primary text-primary-foreground" : "bg-slate-100 dark:bg-slate-800 text-slate-500"
              }`}
            >
              {m.mealType}
            </button>
          ))}
        </div>
      )}

      {loading && meals.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-xs text-slate-400">불러오는 중...</div>
      ) : error ? (
        <div className="flex-1 flex items-center justify-center text-xs text-rose-500 text-center">{error}</div>
      ) : !currentMeal ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-1 text-slate-400 text-center">
          <UtensilsCrossed className="w-5 h-5 opacity-40" />
          <span className="text-xs">등록된 급식 정보가 없습니다.</span>
          <button type="button" onClick={() => { saveNeisConfig(null); setConfig(null); }} className="text-[10px] text-primary hover:underline">
            {config.schoolName} · 학교 변경
          </button>
        </div>
      ) : (
        <div className="flex-1 flex flex-col justify-between gap-2">
          <ul className="space-y-1">
            {currentMeal.dishes.map((d, i) => (
              <li key={i} className="flex items-baseline justify-between gap-2 text-xs text-slate-800 dark:text-slate-100 px-1.5 py-0.5">
                <span className="font-medium">{d.name}</span>
                {showAllergy && d.allergies && <span className="text-[10px] text-slate-400 shrink-0">({d.allergies})</span>}
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800">
            <button type="button" onClick={() => { saveNeisConfig(null); setConfig(null); }} className="hover:text-primary hover:underline truncate">
              {config.schoolName} · {currentMeal.mealType} (변경)
            </button>
            {currentMeal.calories && <span className="font-semibold text-primary shrink-0">{currentMeal.calories}</span>}
          </div>
        </div>
      )}
    </div>
  );
}
