const NEIS_BASE = "https://open.neis.go.kr/hub";
const NEIS_CONFIG_KEY = "td_neis_config_v1";

export interface NeisSchoolConfig {
  eduOfficeCode: string;
  eduOfficeName: string;
  schoolCode: string;
  schoolName: string;
  address?: string;
}

export interface NeisMealItem {
  date: string;
  mealType: string;
  mealCode: string;
  dishes: { name: string; allergies?: string }[];
  calories?: string;
}

export interface NeisScheduleItem {
  id: string;
  date: string;
  title: string;
  content?: string;
  dayType?: string;
  grades: number[];
}

const mealCache = new Map<string, NeisMealItem[]>();
const scheduleCache = new Map<string, NeisScheduleItem[]>();

export function loadNeisConfig(): NeisSchoolConfig | null {
  try {
    const raw = localStorage.getItem(NEIS_CONFIG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as NeisSchoolConfig;
    if (parsed?.eduOfficeCode && parsed?.schoolCode) return parsed;
  } catch {
    // ignore
  }
  return null;
}

export function saveNeisConfig(config: NeisSchoolConfig | null): void {
  try {
    if (config) localStorage.setItem(NEIS_CONFIG_KEY, JSON.stringify(config));
    else localStorage.removeItem(NEIS_CONFIG_KEY);
    mealCache.clear();
    scheduleCache.clear();
    window.dispatchEvent(new CustomEvent("neis-config-changed"));
  } catch {
    // ignore
  }
}

function toYmd(dateKey: string): string {
  return dateKey.replace(/-/g, "");
}
function fromYmd(ymd: string): string {
  if (ymd.length !== 8) return ymd;
  return `${ymd.slice(0, 4)}-${ymd.slice(4, 6)}-${ymd.slice(6, 8)}`;
}

async function neisFetch<T>(endpoint: string, params: Record<string, string>): Promise<T[]> {
  const qs = new URLSearchParams({ Type: "json", pIndex: "1", pSize: "100", ...params });
  const res = await fetch(`${NEIS_BASE}/${endpoint}?${qs.toString()}`);
  if (!res.ok) throw new Error(`나이스 서버 응답 오류 (${res.status})`);
  const data = await res.json();
  const section = data?.[endpoint];
  if (Array.isArray(section) && section[1]?.row) return section[1].row as T[];
  if (data?.RESULT?.CODE === "INFO-200") return [];
  if (data?.RESULT?.MESSAGE) throw new Error(data.RESULT.MESSAGE);
  return [];
}

export async function searchNeisSchools(schoolName: string): Promise<NeisSchoolConfig[]> {
  const q = schoolName.trim();
  if (!q) return [];
  const rows = await neisFetch<Record<string, string>>("schoolInfo", { SCHUL_NM: q });
  return rows.map((r) => ({
    eduOfficeCode: r.ATPT_OFCDC_SC_CODE,
    eduOfficeName: r.ATPT_OFCDC_SC_NM,
    schoolCode: r.SD_SCHUL_CODE,
    schoolName: r.SCHUL_NM,
    address: r.ORG_RDNMA || undefined,
  }));
}

function parseDishes(raw: string): { name: string; allergies?: string }[] {
  return raw
    .split(/<br\s*\/?>/i)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .map((line) => {
      const m = line.match(/^(.+?)\s*\(([0-9.\s]+)\)\s*$/);
      if (m) return { name: m[1].trim(), allergies: m[2].replace(/\.$/, "").trim() };
      return { name: line };
    });
}

export async function fetchNeisMeals(
  config: NeisSchoolConfig,
  fromDate: string,
  toDate: string,
  force = false
): Promise<NeisMealItem[]> {
  const key = `${config.eduOfficeCode}:${config.schoolCode}:${fromDate}:${toDate}`;
  if (!force && mealCache.has(key)) return mealCache.get(key)!;
  const rows = await neisFetch<Record<string, string>>("mealServiceDietInfo", {
    ATPT_OFCDC_SC_CODE: config.eduOfficeCode,
    SD_SCHUL_CODE: config.schoolCode,
    MLSV_FROM_YMD: toYmd(fromDate),
    MLSV_TO_YMD: toYmd(toDate),
  });
  const items: NeisMealItem[] = rows
    .map((r) => ({
      date: fromYmd(r.MLSV_YMD || ""),
      mealType: r.MMEAL_SC_NM || "중식",
      mealCode: r.MMEAL_SC_CODE || "2",
      dishes: parseDishes(r.DDISH_NM || ""),
      calories: r.CAL_INFO || undefined,
    }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.mealCode.localeCompare(b.mealCode));
  mealCache.set(key, items);
  return items;
}

export async function fetchNeisSchedule(
  config: NeisSchoolConfig,
  fromDate: string,
  toDate: string,
  force = false
): Promise<NeisScheduleItem[]> {
  const key = `${config.eduOfficeCode}:${config.schoolCode}:${fromDate}:${toDate}`;
  if (!force && scheduleCache.has(key)) return scheduleCache.get(key)!;
  const rows = await neisFetch<Record<string, string>>("SchoolSchedule", {
    ATPT_OFCDC_SC_CODE: config.eduOfficeCode,
    SD_SCHUL_CODE: config.schoolCode,
    AA_FROM_YMD: toYmd(fromDate),
    AA_TO_YMD: toYmd(toDate),
  });
  const items: NeisScheduleItem[] = rows
    .map((r, idx) => {
      const grades: number[] = [];
      if (r.ONE_GRADE_EVENT_YN === "Y") grades.push(1);
      if (r.TW_GRADE_EVENT_YN === "Y") grades.push(2);
      if (r.THREE_GRADE_EVENT_YN === "Y") grades.push(3);
      const date = fromYmd(r.AA_YMD || "");
      const title = (r.EVENT_NM || "").trim();
      const dayType =
        r.SBTR_DD_SC_NM && r.SBTR_DD_SC_NM !== "해당없음" ? r.SBTR_DD_SC_NM.trim() : undefined;
      return {
        id: `neis-${date}-${idx}-${title}`,
        date,
        title,
        content: r.EVENT_CNTNT?.trim() || undefined,
        dayType,
        grades,
      };
    })
    .filter((x) => x.date && x.title && x.title !== "토요휴업일")
    .sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title, "ko"));
  scheduleCache.set(key, items);
  return items;
}
