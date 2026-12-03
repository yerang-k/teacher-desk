import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";

const STICKY_KEY = "teacher_widget_sticky_notes_v1";

type StickyColor = "yellow" | "pink" | "mint" | "sky" | "lavender";

interface StickyNote {
  id: string;
  color: StickyColor;
  text: string;
}

const COLOR_STYLES: Record<
  StickyColor,
  { dot: string; bg: string; border: string; label: string }
> = {
  yellow: {
    dot: "bg-amber-300",
    bg: "bg-amber-50/90 dark:bg-amber-950/30",
    border: "border-amber-200/80 dark:border-amber-800/50",
    label: "노랑",
  },
  pink: {
    dot: "bg-rose-300",
    bg: "bg-rose-50/90 dark:bg-rose-950/30",
    border: "border-rose-200/80 dark:border-rose-800/50",
    label: "분홍",
  },
  mint: {
    dot: "bg-emerald-300",
    bg: "bg-emerald-50/90 dark:bg-emerald-950/30",
    border: "border-emerald-200/80 dark:border-emerald-800/50",
    label: "민트",
  },
  sky: {
    dot: "bg-sky-300",
    bg: "bg-sky-50/90 dark:bg-sky-950/30",
    border: "border-sky-200/80 dark:border-sky-800/50",
    label: "하늘",
  },
  lavender: {
    dot: "bg-violet-300",
    bg: "bg-violet-50/90 dark:bg-violet-950/30",
    border: "border-violet-200/80 dark:border-violet-800/50",
    label: "라벤더",
  },
};

const COLOR_KEYS: StickyColor[] = ["yellow", "pink", "mint", "sky", "lavender"];

function loadNotes(): StickyNote[] {
  try {
    const raw = localStorage.getItem(STICKY_KEY);
    if (!raw) {
      return [{ id: "st-1", color: "yellow", text: "" }];
    }
    const parsed = JSON.parse(raw) as StickyNote[];
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed
      : [{ id: "st-1", color: "yellow", text: "" }];
  } catch {
    return [{ id: "st-1", color: "yellow", text: "" }];
  }
}

export default function StickyNoteWidgetCard() {
  const [notes, setNotes] = useState<StickyNote[]>(loadNotes);
  const [activeId, setActiveId] = useState<string>(() => loadNotes()[0].id);

  useEffect(() => {
    try {
      localStorage.setItem(STICKY_KEY, JSON.stringify(notes));
    } catch {
      // ignore
    }
  }, [notes]);

  const active = notes.find((n) => n.id === activeId) ?? notes[0];
  const style = COLOR_STYLES[active.color] ?? COLOR_STYLES.yellow;

  const addNote = () => {
    const nextColor = COLOR_KEYS[notes.length % COLOR_KEYS.length];
    const next: StickyNote = { id: `st-${Date.now()}`, color: nextColor, text: "" };
    setNotes((prev) => [...prev, next]);
    setActiveId(next.id);
  };

  const removeActive = () => {
    if (notes.length <= 1) {
      setNotes([{ ...active, text: "" }]);
      return;
    }
    const remaining = notes.filter((n) => n.id !== active.id);
    setNotes(remaining);
    setActiveId(remaining[0].id);
  };

  return (
    <div className="flex flex-col h-full gap-1.5">
      {/* 메모 탭 & 색상 선택 */}
      <div className="flex items-center justify-between gap-1 shrink-0">
        <div className="flex items-center gap-1 overflow-x-auto">
          {notes.map((n, idx) => (
            <button
              key={n.id}
              type="button"
              onClick={() => setActiveId(n.id)}
              className={`h-5 px-2 rounded-full text-[10px] font-semibold flex items-center gap-1 shrink-0 transition-all ${
                n.id === active.id
                  ? "bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-800"
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${COLOR_STYLES[n.color].dot}`} />
              <span>{idx + 1}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={addNote}
            title="새 포스트잇 추가"
            className="h-5 w-5 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-primary hover:text-white text-slate-500 flex items-center justify-center shrink-0"
          >
            <Plus className="w-3 h-3" />
          </button>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {COLOR_KEYS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() =>
                setNotes((prev) =>
                  prev.map((n) => (n.id === active.id ? { ...n, color: c } : n))
                )
              }
              title={COLOR_STYLES[c].label}
              className={`w-3.5 h-3.5 rounded-full ${COLOR_STYLES[c].dot} ${
                active.color === c ? "ring-2 ring-slate-600 ring-offset-1" : "opacity-65 hover:opacity-100"
              }`}
            />
          ))}
          <button
            type="button"
            onClick={removeActive}
            title={notes.length > 1 ? "이 포스트잇 삭제" : "내용 비우기"}
            className="p-0.5 ml-0.5 text-slate-400 hover:text-rose-500"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 포스트잇 본문 */}
      <textarea
        value={active.text}
        onChange={(e) => {
          const val = e.target.value;
          setNotes((prev) =>
            prev.map((n) => (n.id === active.id ? { ...n, text: val } : n))
          );
        }}
        placeholder="전화 메모, 급한 전달사항을 바로 적어두세요... (자동 저장)"
        className={`widget-scroll flex-1 w-full resize-none rounded-xl border p-2.5 text-xs leading-relaxed text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-primary/50 ${style.bg} ${style.border}`}
      />
    </div>
  );
}
