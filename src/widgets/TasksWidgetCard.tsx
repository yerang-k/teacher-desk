import { useEffect, useMemo, useState } from "react";
import { todayKey } from "@/lib/dateUtils";
import {
  addTaskQuick,
  loadTasks,
  saveTasks,
  type DeskTask,
  type TaskPriority,
} from "@/lib/localData";
import { CheckCircle2, Circle, Plus, Trash2, AlertCircle } from "lucide-react";

const PRIORITY_DOT: Record<TaskPriority, string> = {
  긴급: "bg-rose-500",
  높음: "bg-amber-500",
  보통: "bg-blue-500",
  낮음: "bg-slate-400",
};

export default function TasksWidgetCard() {
  const [tasks, setTasks] = useState<DeskTask[]>(loadTasks);
  const [showCompleted, setShowCompleted] = useState(false);
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const today = todayKey();

  useEffect(() => {
    const onChanged = () => setTasks(loadTasks());
    window.addEventListener("td-tasks-changed", onChanged);
    return () => window.removeEventListener("td-tasks-changed", onChanged);
  }, []);

  const visible = useMemo(
    () =>
      tasks
        .filter((t) => (showCompleted ? true : !t.done))
        .sort((a, b) => Number(a.done) - Number(b.done) || (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999")),
    [tasks, showCompleted]
  );

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addTaskQuick(title, dueDate || undefined, "보통");
    setTitle("");
    setDueDate("");
  };

  const toggleDone = (id: string) => {
    const next = tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t));
    setTasks(next);
    saveTasks(next);
  };

  const removeTask = (id: string) => {
    const next = tasks.filter((t) => t.id !== id);
    setTasks(next);
    saveTasks(next);
  };

  return (
    <div className="flex flex-col h-full gap-2">
      <form onSubmit={handleAdd} className="flex items-center gap-1 shrink-0">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="할 일 입력 (Enter)..."
          className="flex-1 min-w-0 h-7 px-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/70 focus:outline-none focus:ring-1 focus:ring-primary"
        />
        <input
          type="date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          title="마감일 (선택 — 달력에도 표시됨)"
          className="h-7 w-[100px] px-1 text-[10px] rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/70 shrink-0"
        />
        <button
          type="submit"
          disabled={!title.trim()}
          className="h-7 px-2 rounded-md bg-primary text-primary-foreground text-xs flex items-center disabled:opacity-40 shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </form>

      <div className="flex items-center justify-between text-[10px] text-slate-400 shrink-0">
        <span>남은 업무 {tasks.filter((t) => !t.done).length}건</span>
        <button
          type="button"
          onClick={() => setShowCompleted((v) => !v)}
          className="hover:text-primary"
        >
          {showCompleted ? "완료 숨기기" : "완료 포함 보기"}
        </button>
      </div>

      {visible.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-xs text-slate-400">
          남은 업무가 없습니다.
        </div>
      ) : (
        <ul className="space-y-1.5">
          {visible.map((task) => {
            const isOverdue = !task.done && !!task.dueDate && task.dueDate < today;
            return (
              <li
                key={task.id}
                className={`group/t flex items-center justify-between gap-2 rounded-lg border px-2 py-1.5 transition-colors ${
                  task.done
                    ? "bg-slate-50/70 dark:bg-slate-800/40 border-slate-100 dark:border-slate-800 opacity-60"
                    : isOverdue
                    ? "bg-rose-50/50 dark:bg-rose-950/20 border-rose-200/70"
                    : "bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800 hover:border-slate-300"
                }`}
              >
                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => toggleDone(task.id)}
                    className="shrink-0 text-slate-400 hover:text-primary"
                  >
                    {task.done ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    ) : (
                      <Circle className="w-4 h-4" />
                    )}
                  </button>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${PRIORITY_DOT[task.priority]}`} />
                      <span
                        className={`text-xs font-medium truncate ${
                          task.done ? "line-through text-slate-400" : "text-slate-800 dark:text-slate-100"
                        }`}
                      >
                        {task.title}
                      </span>
                    </div>
                    {task.dueDate && (
                      <div
                        className={`text-[10px] flex items-center gap-0.5 ${
                          isOverdue
                            ? "text-rose-600 font-semibold"
                            : task.dueDate === today
                            ? "text-blue-600 font-semibold"
                            : "text-slate-400"
                        }`}
                      >
                        {isOverdue && <AlertCircle className="w-2.5 h-2.5" />}
                        {task.dueDate === today ? "오늘 마감" : task.dueDate.slice(5)}
                      </div>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => removeTask(task.id)}
                  className="opacity-0 group-hover/t:opacity-100 text-slate-400 hover:text-rose-500 p-0.5 shrink-0"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
