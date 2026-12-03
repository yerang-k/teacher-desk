import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  autoArrangeBentoLayout,
  DEFAULT_WIDGET_LAYOUT,
  WIDGET_CATALOG,
  type WidgetConfig,
  type WidgetType,
} from "@/widgets/types";
import ResizableWidgetFrame, { type CardTexture } from "@/widgets/ResizableWidgetFrame";
import type { SnapGuide } from "@/widgets/snapEngine";
import CalendarWidgetCard from "@/widgets/CalendarWidgetCard";
import TasksWidgetCard from "@/widgets/TasksWidgetCard";
import TimetableWidgetCard from "@/widgets/TimetableWidgetCard";
import ExtensionsWidgetCard from "@/widgets/ExtensionsWidgetCard";
import MealWidgetCard from "@/widgets/MealWidgetCard";
import NeisScheduleWidgetCard from "@/widgets/NeisScheduleWidgetCard";
import WeatherWidgetCard from "@/widgets/WeatherWidgetCard";
import BookmarksWidgetCard from "@/widgets/BookmarksWidgetCard";
import StickyNoteWidgetCard from "@/widgets/StickyNoteWidgetCard";
import TimerWidgetCard from "@/widgets/TimerWidgetCard";
import QrWidgetCard from "@/widgets/QrWidgetCard";
import RoutineWidgetCard from "@/widgets/RoutineWidgetCard";
import NeisSchoolSetupInline from "@/widgets/NeisSchoolSetupInline";
import { loadNeisConfig, saveNeisConfig, type NeisSchoolConfig } from "@/lib/neisApi";
import { exportAllDeskBackup, importAllDeskBackup } from "@/lib/localData";
import {
  CheckSquare,
  Clock,
  Calendar as CalendarIcon,
  Phone,
  UtensilsCrossed,
  CalendarDays,
  CloudSun,
  Bookmark,
  FileText,
  Hourglass,
  QrCode,
  ListChecks,
  Plus,
  Pin,
  PinOff,
  X,
  RotateCcw,
  Settings2,
  Power,
  LayoutGrid,
  Palette,
  Monitor,
  Sparkles,
  Pencil,
  Check,
  Download,
  Upload,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";

const LAYOUT_KEY = "td_layout_v1";
const APPEARANCE_KEY = "td_appearance_v1";

type BgMode = "transparent" | "frosted" | "solid";

interface WidgetAppearance {
  opacity: number;
  fontScale: number;
  texture: CardTexture;
  bgMode: BgMode;
  accentColor: string;
  bannerEnabled: boolean;
  bannerMode: "static" | "marquee";
  bannerText: string;
}

const ACCENT_PALETTE = [
  { name: "코발트", value: "#2f5f9e" },
  { name: "스카이", value: "#0284c7" },
  { name: "틸", value: "#0d9488" },
  { name: "에메랄드", value: "#059669" },
  { name: "오렌지", value: "#ea580c" },
  { name: "로즈", value: "#e11d48" },
  { name: "바이올렛", value: "#7c3aed" },
  { name: "슬레이트", value: "#334155" },
];

const DEFAULT_APPEARANCE: WidgetAppearance = {
  opacity: 0.88,
  fontScale: 1,
  texture: "glass",
  bgMode: "transparent",
  accentColor: "#2f5f9e",
  bannerEnabled: true,
  bannerMode: "static",
  bannerText: "오늘도 아이들과 함께 빛나는 하루 ✨",
};

function loadAppearance(): WidgetAppearance {
  try {
    const raw = localStorage.getItem(APPEARANCE_KEY);
    if (!raw) return DEFAULT_APPEARANCE;
    return { ...DEFAULT_APPEARANCE, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_APPEARANCE;
  }
}

function loadLayout(): WidgetConfig[] {
  try {
    const raw = localStorage.getItem(LAYOUT_KEY);
    if (!raw) return DEFAULT_WIDGET_LAYOUT;
    const parsed = JSON.parse(raw) as Partial<WidgetConfig>[];
    if (!Array.isArray(parsed)) return DEFAULT_WIDGET_LAYOUT;
    const byId = new Map(parsed.map((w) => [w.id, w]));
    return DEFAULT_WIDGET_LAYOUT.map((def) => {
      const saved = byId.get(def.id);
      if (!saved) return def;
      return {
        id: def.id,
        enabled: saved.enabled ?? def.enabled,
        x: typeof saved.x === "number" ? saved.x : def.x,
        y: typeof saved.y === "number" ? saved.y : def.y,
        width: typeof saved.width === "number" ? saved.width : def.width,
        height: typeof saved.height === "number" ? saved.height : def.height,
        zIndex: typeof saved.zIndex === "number" ? saved.zIndex : def.zIndex,
      };
    });
  } catch {
    return DEFAULT_WIDGET_LAYOUT;
  }
}

const WIDGET_ICONS: Record<WidgetType, React.ReactNode> = {
  calendar: <CalendarIcon className="w-3.5 h-3.5" />,
  tasks: <CheckSquare className="w-3.5 h-3.5" />,
  timetable: <Clock className="w-3.5 h-3.5" />,
  extensions: <Phone className="w-3.5 h-3.5" />,
  meal: <UtensilsCrossed className="w-3.5 h-3.5" />,
  neisSchedule: <CalendarDays className="w-3.5 h-3.5" />,
  weather: <CloudSun className="w-3.5 h-3.5" />,
  bookmarks: <Bookmark className="w-3.5 h-3.5" />,
  sticky: <FileText className="w-3.5 h-3.5" />,
  timer: <Hourglass className="w-3.5 h-3.5" />,
  qrCode: <QrCode className="w-3.5 h-3.5" />,
  routine: <ListChecks className="w-3.5 h-3.5" />,
};

export default function App() {
  const [layout, setLayout] = useState<WidgetConfig[]>(loadLayout);
  const [appearance, setAppearance] = useState<WidgetAppearance>(loadAppearance);
  const [pinned, setPinned] = useState(false);
  const [autoLaunch, setAutoLaunch] = useState(false);
  const [modalTab, setModalTab] = useState<"none" | "design" | "widgets" | "settings">("none");
  const [neisConfig, setNeisConfig] = useState<NeisSchoolConfig | null>(loadNeisConfig);
  const [snapGuides, setSnapGuides] = useState<SnapGuide[]>([]);
  const [displays, setDisplays] = useState<
    { id: number; index: number; isPrimary: boolean; width: number; height: number; label: string }[]
  >([]);
  const [activeDisplayId, setActiveDisplayId] = useState<number | null>(null);
  const [editingBanner, setEditingBanner] = useState(false);
  const [bannerDraft, setBannerDraft] = useState("");
  const [bannerIdx, setBannerIdx] = useState(0);
  const [appVersion, setAppVersion] = useState("1.0.1");
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [downloadingUpdate, setDownloadingUpdate] = useState(false);
  const [downloadPercent, setDownloadPercent] = useState(0);
  const [updateInfo, setUpdateInfo] = useState<{
    latestVersion: string;
    currentVersion: string;
    releaseNotes: string;
    downloadUrl: string;
    fileName: string;
    releaseUrl: string;
  } | null>(null);

  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const lastIgnoreRef = useRef<boolean | null>(null);
  const electronAPI = (window as any).electronAPI;

  const bannerLines = useMemo(
    () => appearance.bannerText.split(/\r?\n/).map((s) => s.trim()).filter(Boolean),
    [appearance.bannerText]
  );

  useEffect(() => {
    if (bannerLines.length <= 1 || appearance.bannerMode !== "static") return;
    const id = window.setInterval(() => setBannerIdx((i) => (i + 1) % bannerLines.length), 8000);
    return () => window.clearInterval(id);
  }, [bannerLines.length, appearance.bannerMode]);

  // 빈 바탕화면 클릭 투과 제어
  useEffect(() => {
    if (!electronAPI?.setDashboardIgnoreMouse) return;
    const applyIgnore = (ignore: boolean) => {
      if (lastIgnoreRef.current === ignore) return;
      lastIgnoreRef.current = ignore;
      void electronAPI.setDashboardIgnoreMouse(ignore);
    };
    if (modalTab !== "none" || updateInfo !== null || appearance.bgMode !== "transparent") {
      applyIgnore(false);
      return;
    }
    const onMove = (e: MouseEvent) => {
      if (e.buttons !== 0) {
        applyIgnore(false);
        return;
      }
      const el = document.elementFromPoint(e.clientX, e.clientY);
      applyIgnore(!el?.closest("[data-widget-interactive='true']"));
    };
    window.addEventListener("mousemove", onMove);
    return () => window.removeEventListener("mousemove", onMove);
  }, [electronAPI, modalTab, updateInfo, appearance.bgMode]);

  useEffect(() => {
    const onNeis = () => setNeisConfig(loadNeisConfig());
    window.addEventListener("neis-config-changed", onNeis);
    return () => window.removeEventListener("neis-config-changed", onNeis);
  }, []);

  useEffect(() => {
    try { localStorage.setItem(LAYOUT_KEY, JSON.stringify(layout)); } catch { /* ignore */ }
  }, [layout]);

  useEffect(() => {
    try { localStorage.setItem(APPEARANCE_KEY, JSON.stringify(appearance)); } catch { /* ignore */ }
  }, [appearance]);

  useEffect(() => {
    if (electronAPI?.getDashboardPinned) {
      void electronAPI.getDashboardPinned().then((v: boolean) => setPinned(Boolean(v)));
    }
    if (electronAPI?.getAutoLaunch) {
      void electronAPI.getAutoLaunch().then((v: boolean) => setAutoLaunch(Boolean(v)));
    }
    if (electronAPI?.getDisplays) {
      void electronAPI.getDisplays().then((res: any) => {
        if (res?.displays) setDisplays(res.displays);
        if (res?.activeDisplayId !== undefined) setActiveDisplayId(res.activeDisplayId);
      });
    }
    if (electronAPI?.getAppVersion) {
      void electronAPI.getAppVersion().then((v: string) => {
        if (v) setAppVersion(v);
      });
    }
  }, [electronAPI]);

  const handleCheckUpdate = async (silent = false) => {
    if (!electronAPI?.checkForUpdates) {
      if (!silent) toast.info("업데이트 확인은 설치된 데스크톱 앱에서 동작합니다.");
      return;
    }
    setCheckingUpdate(true);
    try {
      const res = await electronAPI.checkForUpdates();
      if (!res?.ok) {
        if (!silent) toast.error(res?.error || "업데이트 확인에 실패했습니다.");
        return;
      }
      if (res.hasUpdate) {
        setUpdateInfo({
          latestVersion: res.latestVersion,
          currentVersion: res.currentVersion,
          releaseNotes: res.releaseNotes || "",
          downloadUrl: res.downloadUrl || "",
          fileName: res.fileName || "",
          releaseUrl: res.releaseUrl || "",
        });
      } else if (!silent) {
        toast.success(`현재 최신 버전(v${res.currentVersion})을 사용 중입니다.`);
      }
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleStartUpdate = async () => {
    if (!updateInfo || !electronAPI?.downloadAndRunUpdate) return;
    setDownloadingUpdate(true);
    setDownloadPercent(0);
    try {
      const res = await electronAPI.downloadAndRunUpdate({
        downloadUrl: updateInfo.downloadUrl,
        fileName: updateInfo.fileName,
        releaseUrl: updateInfo.releaseUrl,
      });
      if (res?.openedBrowser) {
        toast.info("다운로드 페이지를 브라우저로 열었습니다.");
        setUpdateInfo(null);
      } else if (res?.launched) {
        toast.success("새 버전 설치 프로그램을 실행합니다.");
      }
    } finally {
      setDownloadingUpdate(false);
    }
  };

  // 실행 5초 후 자동 업데이트 확인 (새 버전이 있을 때만 선택 팝업 표시) & 트레이 메뉴 이벤트 수신
  useEffect(() => {
    if (!electronAPI?.checkForUpdates) return;
    const timer = window.setTimeout(() => void handleCheckUpdate(true), 5000);
    const offProgress = electronAPI.onUpdateProgress?.((pct: number) => setDownloadPercent(pct));
    const offTrigger = electronAPI.onTriggerUpdateCheck?.(() => void handleCheckUpdate(false));
    return () => {
      window.clearTimeout(timer);
      offProgress?.();
      offTrigger?.();
    };
  }, [electronAPI]);

  const enabledWidgets = useMemo(() => layout.filter((w) => w.enabled), [layout]);

  const bringToFront = (id: WidgetType) => {
    setLayout((prev) => {
      const maxZ = prev.reduce((m, w) => Math.max(m, w.zIndex ?? 1), 1);
      const cur = prev.find((w) => w.id === id);
      if (cur && (cur.zIndex ?? 1) === maxZ) return prev;
      return prev.map((w) => (w.id === id ? { ...w, zIndex: maxZ + 1 } : w));
    });
  };

  const findOpenSpot = (w: number, h: number, existing: WidgetConfig[]) => {
    const maxX = Math.max(0, window.innerWidth - w - 32);
    const maxY = Math.max(0, window.innerHeight - h - 72);
    const gap = 12;
    const overlaps = (x: number, y: number) =>
      existing.some(
        (o) => x < o.x + o.width + gap && x + w + gap > o.x && y < o.y + o.height + gap && y + h + gap > o.y
      );
    for (let y = 0; y <= maxY; y += 24) {
      for (let x = 0; x <= maxX; x += 24) {
        if (!overlaps(x, y)) return { x, y };
      }
    }
    return {
      x: Math.max(0, Math.round((window.innerWidth - w) / 2)),
      y: Math.max(0, Math.round((window.innerHeight - h) / 2) - 24),
    };
  };

  const toggleWidget = (id: WidgetType) => {
    setLayout((prev) => {
      const target = prev.find((w) => w.id === id);
      if (!target) return prev;
      if (target.enabled) {
        return prev.map((w) => (w.id === id ? { ...w, enabled: false } : w));
      }
      const maxZ = prev.reduce((m, w) => Math.max(m, w.zIndex ?? 1), 1);
      const others = prev.filter((w) => w.enabled && w.id !== id);
      const spot = findOpenSpot(target.width, target.height, others);
      return prev.map((w) =>
        w.id === id ? { ...w, enabled: true, x: spot.x, y: spot.y, zIndex: maxZ + 1 } : w
      );
    });
  };

  const updateWidget = (id: WidgetType, patch: Partial<Pick<WidgetConfig, "x" | "y" | "width" | "height">>) => {
    setLayout((prev) => prev.map((w) => (w.id === id ? { ...w, ...patch } : w)));
  };

  const handleAutoArrange = () => {
    setLayout((prev) => autoArrangeBentoLayout(prev, window.innerWidth - 48, window.innerHeight - 108));
    toast.success("바탕화면 크기에 맞춰 깔끔하게 정렬했습니다.");
  };

  const handleTogglePin = async () => {
    const next = !pinned;
    setPinned(next);
    if (electronAPI?.setDashboardPinned) {
      const actual = await electronAPI.setDashboardPinned(next);
      setPinned(Boolean(actual));
    }
    toast.success(next ? "위젯을 항상 위에 고정했습니다." : "항상 위 고정을 해제했습니다.");
  };

  const handleCycleDisplay = async () => {
    if (!electronAPI?.cycleDashboardDisplay) return;
    const res = await electronAPI.cycleDashboardDisplay();
    if (res?.displays) setDisplays(res.displays);
    if (res?.activeDisplayId !== undefined) setActiveDisplayId(res.activeDisplayId);
    const chosen = res?.displays?.find((d: any) => d.id === res.activeDisplayId);
    if (chosen) toast.success(`${chosen.label}로 이동했습니다.`);
  };

  const handleSelectDisplay = async (displayId: number) => {
    if (!electronAPI?.setDashboardDisplay) return;
    const res = await electronAPI.setDashboardDisplay(displayId);
    if (res?.displays) setDisplays(res.displays);
    if (res?.activeDisplayId !== undefined) setActiveDisplayId(res.activeDisplayId);
    const chosen = res?.displays?.find((d: any) => d.id === res.activeDisplayId);
    if (chosen) toast.success(`${chosen.label}로 이동했습니다.`);
  };

  const handleToggleAutoLaunch = async () => {
    if (!electronAPI?.setAutoLaunch) return;
    const actual = await electronAPI.setAutoLaunch(!autoLaunch);
    setAutoLaunch(Boolean(actual));
    toast.success(actual ? "Windows 시작 시 자동으로 실행됩니다." : "시작 시 자동 실행을 해제했습니다.");
  };

  const renderWidget = (id: WidgetType) => {
    switch (id) {
      case "calendar": return <CalendarWidgetCard />;
      case "tasks": return <TasksWidgetCard />;
      case "timetable": return <TimetableWidgetCard />;
      case "extensions": return <ExtensionsWidgetCard />;
      case "meal": return <MealWidgetCard />;
      case "neisSchedule": return <NeisScheduleWidgetCard />;
      case "weather": return <WeatherWidgetCard />;
      case "bookmarks": return <BookmarksWidgetCard />;
      case "sticky": return <StickyNoteWidgetCard />;
      case "timer": return <TimerWidgetCard />;
      case "qrCode": return <QrWidgetCard />;
      case "routine": return <RoutineWidgetCard />;
    }
  };

  const bgStyle: React.CSSProperties =
    appearance.bgMode === "transparent"
      ? { background: "transparent" }
      : appearance.bgMode === "frosted"
      ? { background: "rgba(241, 245, 249, 0.35)", backdropFilter: "blur(8px)" }
      : { background: "#eef3f9" };

  return (
    <div className="relative h-screen w-screen overflow-hidden select-none" style={bgStyle}>
      {/* 최상단 중앙 전광판 배너 */}
      {appearance.bannerEnabled && (
        <div data-widget-interactive="true" className="fixed top-2.5 left-1/2 -translate-x-1/2 z-[9994] max-w-[68vw]">
          {editingBanner ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setAppearance((a) => ({ ...a, bannerText: bannerDraft.trim() || DEFAULT_APPEARANCE.bannerText }));
                setBannerIdx(0);
                setEditingBanner(false);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-2xl border border-white/50 bg-slate-900/90 text-white backdrop-blur-md shadow-xl"
            >
              <input
                autoFocus
                type="text"
                value={bannerDraft}
                onChange={(e) => setBannerDraft(e.target.value)}
                placeholder="좋은 문구나 기억할 사항을 입력하세요..."
                className="w-[340px] max-w-[50vw] bg-white/10 text-xs text-white placeholder:text-slate-400 px-2.5 py-1 rounded-lg focus:outline-none focus:ring-1 focus:ring-sky-400"
              />
              <button type="submit" className="p-1.5 rounded-lg bg-primary text-white"><Check className="w-3.5 h-3.5" /></button>
              <button type="button" onClick={() => setEditingBanner(false)} className="p-1.5 rounded-lg hover:bg-white/15 text-slate-300"><X className="w-3.5 h-3.5" /></button>
            </form>
          ) : (
            <div
              onClick={() => {
                setBannerDraft(appearance.bannerText.replace(/\r?\n/g, " · "));
                setEditingBanner(true);
              }}
              title="클릭해서 전광판 문구 수정"
              className="group/b flex items-center gap-2 px-4 py-1.5 rounded-full border border-white/25 bg-slate-900/75 text-white/95 backdrop-blur-md shadow-lg cursor-pointer hover:bg-slate-900/85"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              {appearance.bannerMode === "marquee" ? (
                <div className="w-[360px] max-w-[52vw] overflow-hidden">
                  <span className="animate-widget-marquee text-xs font-medium tracking-wide">
                    {bannerLines.join("   ✦   ") || DEFAULT_APPEARANCE.bannerText}
                  </span>
                </div>
              ) : (
                <span className="text-xs font-medium tracking-wide truncate max-w-[56vw]">
                  {bannerLines[bannerIdx % Math.max(1, bannerLines.length)] || DEFAULT_APPEARANCE.bannerText}
                </span>
              )}
              <Pencil className="w-3 h-3 text-white/40 group-hover/b:text-white/90 shrink-0" />
            </div>
          )}
        </div>
      )}

      {/* 위젯 카드 캔버스 (글자 크기만 독립 스케일) */}
      <div
        className="widget-font-scaled relative h-full w-full p-4 pt-12"
        style={{ "--wf-scale": appearance.fontScale ?? 1 } as React.CSSProperties}
      >
        {enabledWidgets.map((cfg) => (
          <ResizableWidgetFrame
            key={cfg.id}
            config={cfg}
            otherWidgets={enabledWidgets.filter((w) => w.id !== cfg.id)}
            opacity={appearance.opacity}
            texture={appearance.texture}
            accentColor={appearance.accentColor}
            icon={WIDGET_ICONS[cfg.id]}
            onFocus={() => bringToFront(cfg.id)}
            onUpdate={(patch) => updateWidget(cfg.id, patch)}
            onGuidesChange={setSnapGuides}
            onRemove={() => toggleWidget(cfg.id)}
          >
            {renderWidget(cfg.id)}
          </ResizableWidgetFrame>
        ))}

        {snapGuides.map((g, i) =>
          g.axis === "x" ? (
            <div
              key={`gx-${i}`}
              className="pointer-events-none absolute border-l-2 border-dashed border-sky-500/90 z-[9990]"
              style={{ left: `${g.pos}px`, top: `${Math.max(0, g.start - 12)}px`, height: `${Math.max(24, g.end - g.start + 24)}px` }}
            />
          ) : (
            <div
              key={`gy-${i}`}
              className="pointer-events-none absolute border-t-2 border-dashed border-sky-500/90 z-[9990]"
              style={{ top: `${g.pos}px`, left: `${Math.max(0, g.start - 12)}px`, width: `${Math.max(24, g.end - g.start + 24)}px` }}
            />
          )
        )}
      </div>

      {/* 하단 중앙 미니 플로팅 독 */}
      <div
        data-widget-interactive="true"
        className="fixed bottom-3 left-1/2 -translate-x-1/2 z-[9995] flex items-center gap-1 px-2.5 py-1.5 rounded-full border border-white/60 bg-slate-900/75 text-white backdrop-blur-md shadow-xl"
      >
        <button
          type="button"
          onClick={() => setModalTab((t) => (t === "widgets" ? "none" : "widgets"))}
          className={`h-7 px-2.5 rounded-full text-[11px] font-medium flex items-center gap-1 ${
            modalTab === "widgets" ? "bg-white text-slate-900" : "hover:bg-white/15"
          }`}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>위젯</span>
        </button>

        <button
          type="button"
          onClick={handleAutoArrange}
          className="h-7 px-2.5 rounded-full text-[11px] font-medium flex items-center gap-1 hover:bg-white/15"
        >
          <LayoutGrid className="w-3.5 h-3.5" />
          <span>정렬</span>
        </button>

        {displays.length > 1 && (
          <button
            type="button"
            onClick={() => void handleCycleDisplay()}
            className="h-7 px-2.5 rounded-full text-[11px] font-medium flex items-center gap-1 hover:bg-white/15"
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>모니터</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setModalTab((t) => (t === "design" ? "none" : "design"))}
          className={`h-7 px-2.5 rounded-full text-[11px] font-medium flex items-center gap-1 ${
            modalTab === "design" ? "bg-white text-slate-900" : "hover:bg-white/15"
          }`}
        >
          <Palette className="w-3.5 h-3.5" />
          <span>디자인</span>
        </button>

        <button
          type="button"
          onClick={() => setModalTab((t) => (t === "settings" ? "none" : "settings"))}
          className={`h-7 px-2.5 rounded-full text-[11px] font-medium flex items-center gap-1 ${
            modalTab === "settings" ? "bg-white text-slate-900" : "hover:bg-white/15"
          }`}
        >
          <Settings2 className="w-3.5 h-3.5" />
          <span>설정</span>
        </button>

        <div className="w-px h-4 bg-white/20 mx-0.5" />

        <button
          type="button"
          onClick={() => void handleTogglePin()}
          title={pinned ? "항상 위 고정 해제" : "항상 위에 고정"}
          className={`p-1.5 rounded-full ${pinned ? "bg-amber-400 text-slate-900" : "hover:bg-white/15"}`}
        >
          {pinned ? <Pin className="w-3.5 h-3.5" /> : <PinOff className="w-3.5 h-3.5" />}
        </button>

        <button
          type="button"
          onClick={() => { if (electronAPI?.hideDashboardWidget) void electronAPI.hideDashboardWidget(); }}
          title="트레이로 숨기기"
          className="p-1.5 rounded-full hover:bg-rose-500/80"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* 중앙 설정 팝업 모달 */}
      {modalTab !== "none" && (
        <div
          data-widget-interactive="true"
          className="fixed inset-0 z-[9998] flex items-center justify-center bg-black/25 backdrop-blur-[2px] p-4"
          onClick={(e) => { if (e.target === e.currentTarget) setModalTab("none"); }}
        >
          <div className="w-full max-w-xl max-h-[82vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setModalTab("design")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                    modalTab === "design" ? "bg-primary text-primary-foreground" : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <Palette className="w-3.5 h-3.5" />
                  디자인
                </button>
                <button
                  type="button"
                  onClick={() => setModalTab("widgets")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                    modalTab === "widgets" ? "bg-primary text-primary-foreground" : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  위젯 ({enabledWidgets.length}/{WIDGET_CATALOG.length})
                </button>
                <button
                  type="button"
                  onClick={() => setModalTab("settings")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                    modalTab === "settings" ? "bg-primary text-primary-foreground" : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <Settings2 className="w-3.5 h-3.5" />
                  학교 · 백업 · 시스템
                </button>
              </div>
              <button type="button" onClick={() => setModalTab("none")} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="widget-scroll flex-1 overflow-y-auto p-4 space-y-5 text-xs">
              {modalTab === "design" && (
                <>
                  <div className="space-y-2">
                    <div className="font-semibold text-slate-700">포인트 색상</div>
                    <div className="flex flex-wrap gap-2">
                      {ACCENT_PALETTE.map((c) => (
                        <button
                          key={c.value}
                          type="button"
                          onClick={() => setAppearance((a) => ({ ...a, accentColor: c.value }))}
                          title={c.name}
                          className={`w-7 h-7 rounded-lg border-2 ${
                            appearance.accentColor === c.value ? "border-slate-900 scale-110" : "border-transparent"
                          }`}
                          style={{ backgroundColor: c.value }}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="font-semibold text-slate-700">카드 질감</div>
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          { id: "glass", label: "기본 (유리)" },
                          { id: "paper", label: "지면 (종이)" },
                          { id: "memo", label: "메모지" },
                          { id: "chalkboard", label: "칠판 (다크)" },
                        ] as const
                      ).map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setAppearance((a) => ({ ...a, texture: t.id }))}
                          className={`px-3 py-1.5 rounded-lg border text-xs font-medium ${
                            appearance.texture === t.id ? "bg-primary text-primary-foreground border-primary" : "border-slate-200 text-slate-600"
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-700">위젯 글자 크기</span>
                      <span className="font-mono font-semibold text-primary">
                        {Math.round((appearance.fontScale ?? 1) * 100)}%
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { label: "작게", val: 0.85 },
                        { label: "보통", val: 1 },
                        { label: "크게", val: 1.15 },
                        { label: "아주 크게", val: 1.3 },
                      ].map((p) => (
                        <button
                          key={p.val}
                          type="button"
                          onClick={() => setAppearance((a) => ({ ...a, fontScale: p.val }))}
                          className={`px-2.5 py-1 rounded-lg border text-xs font-medium ${
                            Math.abs((appearance.fontScale ?? 1) - p.val) < 0.02
                              ? "bg-primary text-primary-foreground border-primary"
                              : "border-slate-200 text-slate-600"
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                    <input
                      type="range"
                      min={80}
                      max={140}
                      step={5}
                      value={Math.round((appearance.fontScale ?? 1) * 100)}
                      onChange={(e) =>
                        setAppearance((a) => ({ ...a, fontScale: Number(e.target.value) / 100 }))
                      }
                      className="w-full accent-primary"
                    />
                    <p className="text-[11px] text-slate-400">
                      맞춰둔 위젯 카드 크기와 위치는 그대로 유지되고, 내부 글자 크기만 조절됩니다.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-700">카드 진하기 (투명도)</span>
                      <span className="font-mono font-semibold text-primary">{Math.round(appearance.opacity * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={55}
                      max={100}
                      value={Math.round(appearance.opacity * 100)}
                      onChange={(e) => setAppearance((a) => ({ ...a, opacity: Number(e.target.value) / 100 }))}
                      className="w-full accent-primary"
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="font-semibold text-slate-700">바탕화면 배경 채우기</div>
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          { id: "transparent", label: "없음 (투명 · 바탕화면 클릭 가능)" },
                          { id: "frosted", label: "반투명 판" },
                          { id: "solid", label: "꽉 채움" },
                        ] as const
                      ).map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => setAppearance((a) => ({ ...a, bgMode: b.id }))}
                          className={`px-3 py-1.5 rounded-lg border text-xs font-medium ${
                            appearance.bgMode === b.id ? "bg-primary text-primary-foreground border-primary" : "border-slate-200 text-slate-600"
                          }`}
                        >
                          {b.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2 pt-3 border-t border-slate-100">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                        상단 전광판 배너
                      </span>
                      <button
                        type="button"
                        onClick={() => setAppearance((a) => ({ ...a, bannerEnabled: !a.bannerEnabled }))}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-medium ${
                          appearance.bannerEnabled ? "bg-primary text-primary-foreground" : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {appearance.bannerEnabled ? "표시 중" : "숨김"}
                      </button>
                    </div>
                    {appearance.bannerEnabled && (
                      <>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setAppearance((a) => ({ ...a, bannerMode: "static" }))}
                            className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium ${
                              appearance.bannerMode === "static" ? "bg-primary text-primary-foreground border-primary" : "border-slate-200 text-slate-600"
                            }`}
                          >
                            고정 / 순환
                          </button>
                          <button
                            type="button"
                            onClick={() => setAppearance((a) => ({ ...a, bannerMode: "marquee" }))}
                            className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium ${
                              appearance.bannerMode === "marquee" ? "bg-primary text-primary-foreground border-primary" : "border-slate-200 text-slate-600"
                            }`}
                          >
                            흐르는 전광판
                          </button>
                        </div>
                        <textarea
                          rows={3}
                          value={appearance.bannerText}
                          onChange={(e) => setAppearance((a) => ({ ...a, bannerText: e.target.value }))}
                          placeholder="한 줄에 하나씩 문구나 기억할 사항을 적어두세요."
                          className="w-full p-2 text-xs rounded-lg border border-slate-200 bg-slate-50"
                        />
                      </>
                    )}
                  </div>
                </>
              )}

              {modalTab === "widgets" && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">원하는 위젯을 켜고 끄세요. 기존 위젯 위치는 유지됩니다.</span>
                    <button
                      type="button"
                      onClick={() => { setLayout(DEFAULT_WIDGET_LAYOUT); toast.success("기본 배치로 복원했습니다."); }}
                      className="text-[11px] text-primary hover:underline flex items-center gap-1 shrink-0"
                    >
                      <RotateCcw className="w-3 h-3" />
                      기본 배치 복원
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {WIDGET_CATALOG.map((meta) => {
                      const active = Boolean(layout.find((w) => w.id === meta.id)?.enabled);
                      return (
                        <button
                          key={meta.id}
                          type="button"
                          onClick={() => toggleWidget(meta.id)}
                          className={`flex items-start gap-2.5 p-2.5 rounded-xl border text-left ${
                            active ? "border-primary bg-primary/5" : "border-slate-200 hover:bg-slate-50"
                          }`}
                        >
                          <span className={`mt-0.5 ${active ? "text-primary" : "text-slate-400"}`}>{WIDGET_ICONS[meta.id]}</span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs font-semibold text-slate-800">{meta.title}</span>
                              <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${active ? "bg-primary text-primary-foreground" : "bg-slate-100 text-slate-400"}`}>
                                {active ? "켜짐" : "추가"}
                              </span>
                            </div>
                            <p className="text-[10px] text-slate-400 mt-0.5">{meta.description}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {modalTab === "settings" && (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-700">나이스(NEIS) 학교 설정 (급식·학사일정)</span>
                      {neisConfig && (
                        <button type="button" onClick={() => { saveNeisConfig(null); setNeisConfig(null); }} className="text-[11px] text-slate-400 hover:text-rose-500">
                          학교 변경
                        </button>
                      )}
                    </div>
                    {neisConfig ? (
                      <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs">
                        <span className="font-semibold text-emerald-800">{neisConfig.schoolName} ({neisConfig.eduOfficeName})</span>
                        <span className="text-emerald-600">연동됨</span>
                      </div>
                    ) : (
                      <NeisSchoolSetupInline onSelected={setNeisConfig} />
                    )}
                  </div>

                  {displays.length > 1 && (
                    <div className="space-y-1.5 pt-3 border-t border-slate-100">
                      <div className="flex items-center gap-1.5 font-semibold text-slate-700">
                        <Monitor className="w-3.5 h-3.5 text-primary" />
                        <span>표시할 모니터 선택</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {displays.map((d) => (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => void handleSelectDisplay(d.id)}
                            className={`px-3 py-1.5 rounded-lg border text-xs font-medium ${
                              activeDisplayId === d.id ? "bg-primary text-primary-foreground border-primary" : "border-slate-200 text-slate-600"
                            }`}
                          >
                            {d.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5 pt-3 border-t border-slate-100">
                    <div className="font-semibold text-slate-700">데이터 백업 · 복원 (다른 PC로 옮기기)</div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => { exportAllDeskBackup(); toast.success("백업 파일을 저장했습니다."); }}
                        className="h-8 px-3 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5" />
                        백업 파일 저장 (.json)
                      </button>
                      <input
                        ref={backupInputRef}
                        type="file"
                        accept=".json"
                        className="hidden"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          try {
                            await importAllDeskBackup(f);
                            toast.success("복원 완료! 화면을 새로고침합니다.");
                            setTimeout(() => window.location.reload(), 600);
                          } catch (err) {
                            toast.error((err as Error).message);
                          }
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => backupInputRef.current?.click()}
                        className="h-8 px-3 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        백업 불러오기
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                    <div className="flex items-center gap-2 text-slate-700 font-medium">
                      <Power className="w-4 h-4 text-primary" />
                      <span>Windows 시작 시 자동 실행</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleToggleAutoLaunch()}
                      className={`px-3 py-1 rounded-lg text-xs font-medium ${
                        autoLaunch ? "bg-primary text-primary-foreground" : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {autoLaunch ? "켜짐" : "꺼짐"}
                    </button>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                    <div className="text-slate-700 font-medium">
                      버전 정보 <span className="font-mono text-primary ml-1">v{appVersion}</span>
                    </div>
                    <button
                      type="button"
                      disabled={checkingUpdate}
                      onClick={() => void handleCheckUpdate(false)}
                      className="h-8 px-3 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${checkingUpdate ? "animate-spin text-primary" : ""}`} />
                      {checkingUpdate ? "확인 중..." : "업데이트 확인"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 새 버전 업데이트 선택 팝업 */}
      {updateInfo && (
        <div
          data-widget-interactive="true"
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/35 backdrop-blur-[2px] p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-primary flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  새 버전 업데이트 안내
                </div>
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 mt-1">
                  티처 데스크 v{updateInfo.latestVersion} 출시!
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  현재 v{updateInfo.currentVersion} → 최신 v{updateInfo.latestVersion}
                </p>
              </div>
              {!downloadingUpdate && (
                <button
                  type="button"
                  onClick={() => setUpdateInfo(null)}
                  className="p-1 rounded-lg text-slate-400 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {updateInfo.releaseNotes && (
              <div className="max-h-32 overflow-y-auto widget-scroll rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-100 dark:border-slate-700 p-3 text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                {updateInfo.releaseNotes}
              </div>
            )}

            {downloadingUpdate ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                  <span>설치 파일 다운로드 중...</span>
                  <span className="font-mono text-primary">{downloadPercent}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-primary transition-all"
                    style={{ width: `${downloadPercent}%` }}
                  />
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleStartUpdate()}
                  className="flex-1 h-9 rounded-xl bg-primary text-primary-foreground text-xs font-semibold flex items-center justify-center gap-1.5 hover:opacity-90"
                >
                  <Download className="w-3.5 h-3.5" />
                  지금 업데이트
                </button>
                <button
                  type="button"
                  onClick={() => setUpdateInfo(null)}
                  className="h-9 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50"
                >
                  나중에
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
