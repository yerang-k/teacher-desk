/**
 * 티처 데스크(Teacher Desk) 독립형 로컬 데이터 저장소.
 * 교사도우미 없이 단독으로 업무·일정·시간표·내선번호를 저장하고 백업/복원합니다.
 */
import { uid } from "./dateUtils";

export type TaskPriority = "낮음" | "보통" | "높음" | "긴급";

export interface DeskTask {
  id: string;
  title: string;
  done: boolean;
  priority: TaskPriority;
  dueDate?: string; // YYYY-MM-DD
  createdAt: number;
}

export interface DeskEvent {
  id: string;
  title: string;
  date: string;     // YYYY-MM-DD
  time?: string;    // HH:MM
  color?: "violet" | "rose" | "teal" | "blue";
}

export interface DeskTimetableCell {
  subject: string;
  room?: string;
}

export interface DeskExtension {
  id: string;
  name: string;
  department?: string;
  extension: string;
  note?: string;
  sourceFile?: string;
}

const TASKS_KEY = "td_tasks_v1";
const EVENTS_KEY = "td_events_v1";
const TIMETABLE_KEY = "td_timetable_v1";
const PERIOD_TIMES_KEY = "td_period_times_v1";
const EXTENSIONS_KEY = "td_extensions_v1";

export const DEFAULT_PERIOD_STARTS = [
  "08:30",
  "09:30",
  "10:30",
  "11:30",
  "13:25",
  "14:25",
  "15:25",
];

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown, eventName?: string) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    if (eventName) window.dispatchEvent(new CustomEvent(eventName));
  } catch {
    // ignore
  }
}

export function loadTasks(): DeskTask[] {
  return readJson<DeskTask[]>(TASKS_KEY, []);
}
export function saveTasks(tasks: DeskTask[]) {
  writeJson(TASKS_KEY, tasks, "td-tasks-changed");
}

export function loadEvents(): DeskEvent[] {
  return readJson<DeskEvent[]>(EVENTS_KEY, []);
}
export function saveEvents(events: DeskEvent[]) {
  writeJson(EVENTS_KEY, events, "td-events-changed");
}

export function loadTimetable(): Record<string, DeskTimetableCell> {
  return readJson<Record<string, DeskTimetableCell>>(TIMETABLE_KEY, {});
}
export function saveTimetable(map: Record<string, DeskTimetableCell>) {
  writeJson(TIMETABLE_KEY, map, "td-timetable-changed");
}

export function loadPeriodStarts(): string[] {
  const saved = readJson<string[]>(PERIOD_TIMES_KEY, DEFAULT_PERIOD_STARTS);
  return DEFAULT_PERIOD_STARTS.map((d, i) => saved[i] || d);
}
export function savePeriodStarts(starts: string[]) {
  writeJson(PERIOD_TIMES_KEY, starts, "td-timetable-changed");
}

export function loadExtensions(): DeskExtension[] {
  return readJson<DeskExtension[]>(EXTENSIONS_KEY, []);
}
export function saveExtensions(list: DeskExtension[]) {
  writeJson(EXTENSIONS_KEY, list, "td-extensions-changed");
}

export function addTaskQuick(title: string, dueDate?: string, priority: TaskPriority = "보통") {
  const list = loadTasks();
  const item: DeskTask = {
    id: uid("tk"),
    title: title.trim(),
    done: false,
    priority,
    dueDate: dueDate || undefined,
    createdAt: Date.now(),
  };
  saveTasks([item, ...list]);
  return item;
}

/** 전체 설정 및 데이터 JSON 백업 내보내기 */
export function exportAllDeskBackup(): void {
  const dump: Record<string, string | null> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k) dump[k] = localStorage.getItem(k);
  }
  const blob = new Blob([JSON.stringify({ app: "teacher-desk", version: 1, data: dump }, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `teacher-desk-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/** JSON 백업 복원 */
export async function importAllDeskBackup(file: File): Promise<number> {
  const text = await file.text();
  const parsed = JSON.parse(text) as { app?: string; data?: Record<string, string | null> };
  if (!parsed?.data || typeof parsed.data !== "object") {
    throw new Error("올바른 티처 데스크 백업 파일이 아닙니다.");
  }
  let count = 0;
  for (const [k, v] of Object.entries(parsed.data)) {
    if (typeof v === "string") {
      localStorage.setItem(k, v);
      count++;
    }
  }
  return count;
}
