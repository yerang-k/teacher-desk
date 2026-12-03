export type WidgetType =
  | "calendar"
  | "tasks"
  | "timetable"
  | "extensions"
  | "meal"
  | "neisSchedule"
  | "weather"
  | "bookmarks"
  | "sticky"
  | "timer"
  | "qrCode"
  | "routine";

export interface WidgetConfig {
  id: WidgetType;
  enabled: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex?: number;
}

export interface WidgetMeta {
  id: WidgetType;
  title: string;
  description: string;
  defaultWidth: number;
  minWidth: number;
  maxWidth: number;
  defaultHeight: number;
  minHeight: number;
  maxHeight: number;
}

export const GRID_SNAP = 12;

export function snap(val: number): number {
  return Math.max(0, Math.round(val / GRID_SNAP) * GRID_SNAP);
}

export const WIDGET_CATALOG: WidgetMeta[] = [
  {
    id: "calendar",
    title: "달력",
    description: "날짜를 클릭해 개인 일정·할 일을 기록하고 나이스 학사일정을 함께 봅니다.",
    defaultWidth: 612,
    minWidth: 324,
    maxWidth: 1404,
    defaultHeight: 612,
    minHeight: 300,
    maxHeight: 960,
  },
  {
    id: "tasks",
    title: "업무 체크리스트",
    description: "할 일과 마감일을 등록하고 완료 체크합니다. 마감일은 달력에도 표시됩니다.",
    defaultWidth: 312,
    minWidth: 228,
    maxWidth: 960,
    defaultHeight: 300,
    minHeight: 168,
    maxHeight: 840,
  },
  {
    id: "timetable",
    title: "시간표",
    description: "주간 탭에서 칸을 클릭해 시간표를 직접 입력하고 오늘 수업을 확인합니다.",
    defaultWidth: 312,
    minWidth: 228,
    maxWidth: 960,
    defaultHeight: 300,
    minHeight: 168,
    maxHeight: 840,
  },
  {
    id: "extensions",
    title: "내선번호 검색",
    description: "엑셀·CSV·PDF·텍스트 파일을 올려 내선번호를 초성·이름으로 즉시 검색합니다.",
    defaultWidth: 312,
    minWidth: 228,
    maxWidth: 960,
    defaultHeight: 300,
    minHeight: 168,
    maxHeight: 840,
  },
  {
    id: "meal",
    title: "오늘의 급식",
    description: "나이스(NEIS)에서 우리 학교 조식·중식·석식 식단과 칼로리를 불러옵니다.",
    defaultWidth: 312,
    minWidth: 228,
    maxWidth: 720,
    defaultHeight: 288,
    minHeight: 168,
    maxHeight: 720,
  },
  {
    id: "neisSchedule",
    title: "나이스 학사일정",
    description: "나이스(NEIS)에서 우리 학교 월간 학사일정과 휴업일을 자동으로 불러옵니다.",
    defaultWidth: 312,
    minWidth: 228,
    maxWidth: 720,
    defaultHeight: 288,
    minHeight: 168,
    maxHeight: 720,
  },
  {
    id: "weather",
    title: "날씨 · 미세먼지",
    description: "전국 어디든 현재 기온, 날씨, 강수확률, 미세먼지·초미세먼지를 확인합니다.",
    defaultWidth: 288,
    minWidth: 228,
    maxWidth: 540,
    defaultHeight: 192,
    minHeight: 168,
    maxHeight: 420,
  },
  {
    id: "bookmarks",
    title: "자주 쓰는 사이트",
    description: "업무포털·나이스·드라이브 등 매일 여는 사이트를 원클릭으로 엽니다.",
    defaultWidth: 312,
    minWidth: 228,
    maxWidth: 720,
    defaultHeight: 240,
    minHeight: 168,
    maxHeight: 600,
  },
  {
    id: "sticky",
    title: "포스트잇 메모",
    description: "전화 받으며 급하게 적고 지우는 색깔별 초간단 포스트잇 메모지입니다.",
    defaultWidth: 288,
    minWidth: 216,
    maxWidth: 720,
    defaultHeight: 240,
    minHeight: 168,
    maxHeight: 640,
  },
  {
    id: "timer",
    title: "타이머 · 스톱워치",
    description: "수업·모둠활동 카운트다운(종료 알림음), 뽀모도로, 스톱워치를 지원합니다.",
    defaultWidth: 288,
    minWidth: 228,
    maxWidth: 540,
    defaultHeight: 252,
    minHeight: 204,
    maxHeight: 480,
  },
  {
    id: "qrCode",
    title: "즉시 QR코드 생성기",
    description: "수업 자료·설문 링크를 붙여넣으면 즉시 QR코드를 생성하고 크게 띄웁니다.",
    defaultWidth: 288,
    minWidth: 228,
    maxWidth: 540,
    defaultHeight: 288,
    minHeight: 228,
    maxHeight: 540,
  },
  {
    id: "routine",
    title: "매일 루틴 체크",
    description: "항목별 알림 시각을 지정해 알림창을 받고 매일 자정 자동 초기화됩니다.",
    defaultWidth: 288,
    minWidth: 228,
    maxWidth: 540,
    defaultHeight: 264,
    minHeight: 192,
    maxHeight: 600,
  },
];

export const DEFAULT_WIDGET_LAYOUT: WidgetConfig[] = [
  { id: "calendar", enabled: true, x: 0, y: 0, width: 612, height: 612, zIndex: 1 },
  { id: "tasks", enabled: true, x: 624, y: 0, width: 312, height: 300, zIndex: 2 },
  { id: "meal", enabled: true, x: 948, y: 0, width: 312, height: 300, zIndex: 3 },
  { id: "timetable", enabled: true, x: 624, y: 312, width: 312, height: 300, zIndex: 4 },
  { id: "extensions", enabled: true, x: 948, y: 312, width: 312, height: 300, zIndex: 5 },
  { id: "weather", enabled: false, x: 0, y: 624, width: 288, height: 192, zIndex: 6 },
  { id: "bookmarks", enabled: false, x: 300, y: 624, width: 312, height: 240, zIndex: 7 },
  { id: "neisSchedule", enabled: false, x: 624, y: 624, width: 312, height: 288, zIndex: 8 },
  { id: "sticky", enabled: false, x: 948, y: 624, width: 288, height: 240, zIndex: 9 },
  { id: "timer", enabled: false, x: 0, y: 864, width: 288, height: 252, zIndex: 10 },
  { id: "qrCode", enabled: false, x: 300, y: 864, width: 288, height: 288, zIndex: 11 },
  { id: "routine", enabled: false, x: 600, y: 864, width: 288, height: 264, zIndex: 12 },
];

export function getWidgetMeta(id: WidgetType): WidgetMeta {
  return WIDGET_CATALOG.find((w) => w.id === id) ?? WIDGET_CATALOG[0];
}

export function autoArrangeBentoLayout(
  current: WidgetConfig[],
  containerWidth: number,
  containerHeight: number
): WidgetConfig[] {
  const gap = GRID_SNAP;
  const usableW = Math.max(324, snap(containerWidth - 12));
  const usableH = Math.max(480, snap(containerHeight - 12));

  const enabled = current.filter((w) => w.enabled);
  const cal = enabled.find((w) => w.id === "calendar");
  const others = enabled.filter((w) => w.id !== "calendar");

  const nextMap = new Map<WidgetType, WidgetConfig>();
  current.forEach((w) => nextMap.set(w.id, { ...w }));

  if (cal && usableW >= 880 && others.length > 0) {
    const calW = snap(Math.min(Math.max(480, usableW * 0.48), 720));
    const calH = snap(Math.max(540, usableH));
    nextMap.set("calendar", { ...cal, x: 0, y: 0, width: calW, height: calH });

    const rightX = calW + gap;
    const rightW = Math.max(264, usableW - rightX);
    const cols = rightW >= 540 ? 2 : 1;
    const cardW = snap((rightW - gap * (cols - 1)) / cols);
    const rowsInRight = Math.max(2, Math.ceil(others.length / cols));
    const cardH = snap(Math.max(204, (calH - gap * (rowsInRight - 1)) / rowsInRight));

    others.forEach((w, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      nextMap.set(w.id, {
        ...w,
        x: rightX + col * (cardW + gap),
        y: row * (cardH + gap),
        width: cardW,
        height: cardH,
      });
    });
  } else {
    const cols = usableW >= 960 ? 3 : usableW >= 620 ? 2 : 1;
    const cardW = snap((usableW - gap * (cols - 1)) / cols);
    const colY = new Array(cols).fill(0);
    enabled.forEach((w) => {
      let minCol = 0;
      for (let c = 1; c < cols; c++) if (colY[c] < colY[minCol]) minCol = c;
      const meta = getWidgetMeta(w.id);
      const h = snap(Math.max(meta.minHeight, w.height || meta.defaultHeight));
      nextMap.set(w.id, { ...w, x: minCol * (cardW + gap), y: colY[minCol], width: cardW, height: h });
      colY[minCol] += h + gap;
    });
  }

  return current.map((w) => nextMap.get(w.id) ?? w);
}
