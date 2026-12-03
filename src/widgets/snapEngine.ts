import { GRID_SNAP, snap, type WidgetConfig } from "./types";

export const SNAP_THRESHOLD = 14;
export const WIDGET_GAP = GRID_SNAP;

export interface SnapGuide {
  axis: "x" | "y";
  pos: number;
  start: number;
  end: number;
}

export function snapWidgetMove(
  active: WidgetConfig,
  rawX: number,
  rawY: number,
  others: WidgetConfig[]
): { x: number; y: number; guides: SnapGuide[] } {
  const clampedX = Math.max(0, rawX);
  const clampedY = Math.max(0, rawY);
  const w = active.width;
  const h = active.height;

  let bestDx = SNAP_THRESHOLD + 1;
  let snappedX: number | null = null;
  let guideX: SnapGuide | null = null;

  if (Math.abs(clampedX) <= SNAP_THRESHOLD) {
    bestDx = Math.abs(clampedX);
    snappedX = 0;
    guideX = { axis: "x", pos: 0, start: 0, end: clampedY + h + 40 };
  }

  for (const o of others) {
    const oLeft = o.x;
    const oRight = o.x + o.width;
    const oCenter = o.x + o.width / 2;
    const minY = Math.min(clampedY, o.y);
    const maxY = Math.max(clampedY + h, o.y + o.height);
    const candidates = [
      { targetX: oLeft, guidePos: oLeft },
      { targetX: oRight - w, guidePos: oRight },
      { targetX: oRight + WIDGET_GAP, guidePos: oRight + WIDGET_GAP },
      { targetX: oLeft - WIDGET_GAP - w, guidePos: oLeft - WIDGET_GAP },
      { targetX: Math.round(oCenter - w / 2), guidePos: oCenter },
    ];
    for (const c of candidates) {
      if (c.targetX < 0) continue;
      const dist = Math.abs(clampedX - c.targetX);
      if (dist < bestDx) {
        bestDx = dist;
        snappedX = c.targetX;
        guideX = { axis: "x", pos: c.guidePos, start: minY, end: maxY };
      }
    }
  }

  let bestDy = SNAP_THRESHOLD + 1;
  let snappedY: number | null = null;
  let guideY: SnapGuide | null = null;

  if (Math.abs(clampedY) <= SNAP_THRESHOLD) {
    bestDy = Math.abs(clampedY);
    snappedY = 0;
    guideY = { axis: "y", pos: 0, start: 0, end: clampedX + w + 40 };
  }

  for (const o of others) {
    const oTop = o.y;
    const oBottom = o.y + o.height;
    const oCenter = o.y + o.height / 2;
    const minX = Math.min(snappedX ?? clampedX, o.x);
    const maxX = Math.max((snappedX ?? clampedX) + w, o.x + o.width);
    const candidates = [
      { targetY: oTop, guidePos: oTop },
      { targetY: oBottom - h, guidePos: oBottom },
      { targetY: oBottom + WIDGET_GAP, guidePos: oBottom + WIDGET_GAP },
      { targetY: oTop - WIDGET_GAP - h, guidePos: oTop - WIDGET_GAP },
      { targetY: Math.round(oCenter - h / 2), guidePos: oCenter },
    ];
    for (const c of candidates) {
      if (c.targetY < 0) continue;
      const dist = Math.abs(clampedY - c.targetY);
      if (dist < bestDy) {
        bestDy = dist;
        snappedY = c.targetY;
        guideY = { axis: "y", pos: c.guidePos, start: minX, end: maxX };
      }
    }
  }

  const guides: SnapGuide[] = [];
  if (guideX) guides.push(guideX);
  if (guideY) guides.push(guideY);
  return {
    x: snappedX !== null ? snappedX : snap(clampedX),
    y: snappedY !== null ? snappedY : snap(clampedY),
    guides,
  };
}

export function snapWidgetResize(
  active: WidgetConfig,
  rawW: number,
  rawH: number,
  mode: "horizontal" | "vertical" | "corner",
  others: WidgetConfig[],
  limits: { minW: number; maxW: number; minH: number; maxH: number }
): {
  width: number;
  height: number;
  guides: SnapGuide[];
  matchedWidth?: number;
  matchedHeight?: number;
} {
  let width = Math.max(limits.minW, Math.min(limits.maxW, rawW));
  let height = Math.max(limits.minH, Math.min(limits.maxH, rawH));
  const guides: SnapGuide[] = [];
  let matchedWidth: number | undefined;
  let matchedHeight: number | undefined;

  if (mode === "horizontal" || mode === "corner") {
    let bestDiff = SNAP_THRESHOLD + 1;
    let bestW: number | null = null;
    let bestGuide: SnapGuide | null = null;
    let bestMatched: number | undefined;

    for (const o of others) {
      const minY = Math.min(active.y, o.y);
      const maxY = Math.max(active.y + height, o.y + o.height);
      const wAlignRight = o.x + o.width - active.x;
      if (wAlignRight >= limits.minW && wAlignRight <= limits.maxW) {
        const diff = Math.abs(width - wAlignRight);
        if (diff < bestDiff) {
          bestDiff = diff;
          bestW = wAlignRight;
          bestGuide = { axis: "x", pos: o.x + o.width, start: minY, end: maxY };
          bestMatched = undefined;
        }
      }
      const wGapLeft = o.x - WIDGET_GAP - active.x;
      if (wGapLeft >= limits.minW && wGapLeft <= limits.maxW) {
        const diff = Math.abs(width - wGapLeft);
        if (diff < bestDiff) {
          bestDiff = diff;
          bestW = wGapLeft;
          bestGuide = { axis: "x", pos: o.x - WIDGET_GAP, start: minY, end: maxY };
          bestMatched = undefined;
        }
      }
      if (o.width >= limits.minW && o.width <= limits.maxW) {
        const diff = Math.abs(width - o.width);
        if (diff < bestDiff) {
          bestDiff = diff;
          bestW = o.width;
          bestGuide = null;
          bestMatched = o.width;
        }
      }
    }
    if (bestW !== null) {
      width = bestW;
      matchedWidth = bestMatched;
      if (bestGuide) guides.push(bestGuide);
    } else {
      width = Math.max(limits.minW, Math.min(limits.maxW, snap(width)));
    }
  }

  if (mode === "vertical" || mode === "corner") {
    let bestDiff = SNAP_THRESHOLD + 1;
    let bestH: number | null = null;
    let bestGuide: SnapGuide | null = null;
    let bestMatched: number | undefined;

    for (const o of others) {
      const minX = Math.min(active.x, o.x);
      const maxX = Math.max(active.x + width, o.x + o.width);
      const hAlignBottom = o.y + o.height - active.y;
      if (hAlignBottom >= limits.minH && hAlignBottom <= limits.maxH) {
        const diff = Math.abs(height - hAlignBottom);
        if (diff < bestDiff) {
          bestDiff = diff;
          bestH = hAlignBottom;
          bestGuide = { axis: "y", pos: o.y + o.height, start: minX, end: maxX };
          bestMatched = undefined;
        }
      }
      const hGapTop = o.y - WIDGET_GAP - active.y;
      if (hGapTop >= limits.minH && hGapTop <= limits.maxH) {
        const diff = Math.abs(height - hGapTop);
        if (diff < bestDiff) {
          bestDiff = diff;
          bestH = hGapTop;
          bestGuide = { axis: "y", pos: o.y - WIDGET_GAP, start: minX, end: maxX };
          bestMatched = undefined;
        }
      }
      if (o.height >= limits.minH && o.height <= limits.maxH) {
        const diff = Math.abs(height - o.height);
        if (diff < bestDiff) {
          bestDiff = diff;
          bestH = o.height;
          bestGuide = null;
          bestMatched = o.height;
        }
      }
    }
    if (bestH !== null) {
      height = bestH;
      matchedHeight = bestMatched;
      if (bestGuide) guides.push(bestGuide);
    } else {
      height = Math.max(limits.minH, Math.min(limits.maxH, snap(height)));
    }
  }

  return { width, height, guides, matchedWidth, matchedHeight };
}
