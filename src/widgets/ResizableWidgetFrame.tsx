import React, { useState } from "react";
import { X, GripHorizontal, GripVertical, Move } from "lucide-react";
import type { WidgetConfig } from "./types";
import { getWidgetMeta } from "./types";
import { snapWidgetMove, snapWidgetResize, type SnapGuide } from "./snapEngine";

export type CardTexture = "glass" | "paper" | "memo" | "chalkboard";

interface ResizableWidgetFrameProps {
  config: WidgetConfig;
  otherWidgets: WidgetConfig[];
  opacity: number;
  texture?: CardTexture;
  accentColor?: string;
  icon: React.ReactNode;
  onUpdate: (patch: Partial<Pick<WidgetConfig, "x" | "y" | "width" | "height">>) => void;
  onGuidesChange: (guides: SnapGuide[]) => void;
  onFocus: () => void;
  onRemove: () => void;
  children: React.ReactNode;
}

export default function ResizableWidgetFrame({
  config,
  otherWidgets,
  opacity,
  texture = "glass",
  accentColor,
  icon,
  onUpdate,
  onGuidesChange,
  onFocus,
  onRemove,
  children,
}: ResizableWidgetFrameProps) {
  const meta = getWidgetMeta(config.id);
  const [interacting, setInteracting] = useState<"none" | "drag" | "resize">("none");
  const [sizeBadge, setSizeBadge] = useState<string | null>(null);

  const startDragMove = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button")) return;
    e.preventDefault();
    onFocus();
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = config.x;
    const origY = config.y;
    setInteracting("drag");

    const onMove = (ev: PointerEvent) => {
      const maxX = Math.max(0, window.innerWidth - config.width);
      const maxY = Math.max(0, window.innerHeight - config.height);
      const rawX = Math.min(maxX, Math.max(0, origX + (ev.clientX - startX)));
      const rawY = Math.min(maxY, Math.max(0, origY + (ev.clientY - startY)));
      const snapped = snapWidgetMove(config, rawX, rawY, otherWidgets);
      onUpdate({
        x: Math.min(maxX, Math.max(0, snapped.x)),
        y: Math.min(maxY, Math.max(0, snapped.y)),
      });
      onGuidesChange(snapped.guides);
    };
    const onUp = () => {
      setInteracting("none");
      onGuidesChange([]);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const startDragResize = (e: React.PointerEvent, mode: "horizontal" | "vertical" | "corner") => {
    e.preventDefault();
    e.stopPropagation();
    onFocus();
    const startX = e.clientX;
    const startY = e.clientY;
    const startW = config.width;
    const startH = config.height;
    setInteracting("resize");

    const onMove = (ev: PointerEvent) => {
      const rawW = mode === "horizontal" || mode === "corner" ? startW + (ev.clientX - startX) : startW;
      const rawH = mode === "vertical" || mode === "corner" ? startH + (ev.clientY - startY) : startH;
      const snapped = snapWidgetResize(config, rawW, rawH, mode, otherWidgets, {
        minW: meta.minWidth,
        maxW: Math.min(meta.maxWidth, Math.max(meta.minWidth, window.innerWidth - config.x - 8)),
        minH: meta.minHeight,
        maxH: Math.min(meta.maxHeight, Math.max(meta.minHeight, window.innerHeight - config.y - 8)),
      });
      const patch: Partial<Pick<WidgetConfig, "width" | "height">> = {};
      if (mode === "horizontal" || mode === "corner") patch.width = snapped.width;
      if (mode === "vertical" || mode === "corner") patch.height = snapped.height;
      onUpdate(patch);
      onGuidesChange(snapped.guides);

      if (snapped.matchedWidth && snapped.matchedHeight) setSizeBadge(`크기 맞춤 · ${snapped.width}×${snapped.height}`);
      else if (snapped.matchedWidth) setSizeBadge(`너비 맞춤 · ${snapped.width}px`);
      else if (snapped.matchedHeight) setSizeBadge(`높이 맞춤 · ${snapped.height}px`);
      else setSizeBadge(`${snapped.width}×${snapped.height}`);
    };
    const onUp = () => {
      setInteracting("none");
      setSizeBadge(null);
      onGuidesChange([]);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const isDark = texture === "chalkboard";
  const cardBg =
    texture === "chalkboard"
      ? `rgba(24, 34, 46, ${opacity})`
      : texture === "memo"
      ? `rgba(255, 251, 232, ${opacity})`
      : texture === "paper"
      ? `rgba(255, 255, 255, ${Math.min(1, opacity + 0.08)})`
      : `rgba(255, 255, 255, ${opacity})`;

  const radius = texture === "paper" || texture === "memo" ? "rounded-lg" : "rounded-2xl";

  return (
    <section
      data-widget-interactive="true"
      onPointerDown={onFocus}
      className={`group absolute flex flex-col border transition-shadow ${radius} ${
        texture === "glass" ? "backdrop-blur-md" : ""
      } ${isDark ? "dark text-slate-100" : ""} ${
        interacting !== "none"
          ? "ring-2 ring-primary/70 shadow-2xl select-none"
          : isDark
          ? "border-slate-700/80 shadow-[0_8px_28px_rgba(0,0,0,0.35)]"
          : "border-white/75 shadow-[0_8px_28px_rgba(15,23,42,0.14)] hover:shadow-[0_12px_34px_rgba(15,23,42,0.2)]"
      }`}
      style={{
        left: `${config.x}px`,
        top: `${config.y}px`,
        width: `${config.width}px`,
        height: `${config.height}px`,
        zIndex: config.zIndex ?? 1,
        backgroundColor: cardBg,
      }}
    >
      <div
        onPointerDown={startDragMove}
        title="헤더를 드래그하면 다른 위젯에 자석처럼 맞춰집니다"
        className={`flex items-center justify-between gap-2 px-3 py-2 border-b shrink-0 ${
          isDark ? "border-slate-700/70" : "border-slate-200/50"
        } ${interacting === "drag" ? "cursor-grabbing" : "cursor-grab"}`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="shrink-0" style={{ color: accentColor || "hsl(var(--primary))" }}>
            {icon}
          </span>
          <h2 className={`text-xs font-semibold truncate ${isDark ? "text-slate-100" : "text-slate-800"}`}>
            {meta.title}
          </h2>
        </div>
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
          <Move className="w-3 h-3 text-slate-400" />
          <button
            type="button"
            onClick={onRemove}
            title="위젯 숨기기"
            className="p-1 rounded hover:bg-rose-50 dark:hover:bg-rose-950/50 text-slate-400 hover:text-rose-500"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="widget-scroll flex-1 min-h-0 overflow-y-auto pl-3 pr-3.5 py-2">
        {children}
      </div>

      {sizeBadge && (
        <div className="pointer-events-none absolute bottom-3 right-3 px-2 py-0.5 rounded-md bg-primary text-primary-foreground text-[10px] font-semibold shadow-md z-20">
          {sizeBadge}
        </div>
      )}

      <div
        onPointerDown={(e) => startDragResize(e, "horizontal")}
        className="absolute top-9 bottom-3 right-0 w-2.5 cursor-ew-resize flex items-center justify-center group/rbar hover:bg-slate-100/80 dark:hover:bg-slate-800/80 transition-colors"
      >
        <GripVertical className="w-2.5 h-4 text-slate-300 opacity-0 group-hover:opacity-100 group-hover/rbar:text-primary/80 transition-opacity" />
      </div>

      <div
        onPointerDown={(e) => startDragResize(e, "vertical")}
        className="h-2.5 shrink-0 flex items-center justify-center cursor-ns-resize group/bar rounded-b-xl hover:bg-slate-100/80 dark:hover:bg-slate-800/80 transition-colors"
      >
        <GripHorizontal className="w-4 h-2.5 text-slate-300 group-hover/bar:text-primary/70 transition-colors" />
      </div>

      <div
        onPointerDown={(e) => startDragResize(e, "corner")}
        className="absolute right-0.5 bottom-0.5 w-4 h-4 cursor-nwse-resize flex items-end justify-end p-0.5 opacity-50 hover:opacity-100 z-10"
      >
        <span className="block w-2.5 h-2.5 border-r-2 border-b-2 border-slate-400 dark:border-slate-500 rounded-br-[2px]" />
      </div>
    </section>
  );
}
