import { useEffect, useState } from "react";
import { QrCode, Download, Copy, Maximize2, X, Trash2 } from "lucide-react";
import { toast } from "sonner";

const QR_HISTORY_KEY = "teacher_widget_qr_history_v1";

interface QrHistoryItem {
  id: string;
  label: string;
  url: string;
}

function loadHistory(): QrHistoryItem[] {
  try {
    const raw = localStorage.getItem(QR_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as QrHistoryItem[];
    return Array.isArray(parsed) ? parsed.slice(0, 6) : [];
  } catch {
    return [];
  }
}

function buildQrUrl(text: string, size = 280): string {
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=8&ecc=M&data=${encodeURIComponent(
    text
  )}`;
}

export default function QrWidgetCard() {
  const [input, setInput] = useState("");
  const [activeText, setActiveText] = useState("");
  const [history, setHistory] = useState<QrHistoryItem[]>(loadHistory);
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(QR_HISTORY_KEY, JSON.stringify(history));
    } catch {
      // ignore
    }
  }, [history]);

  const handleGenerate = (e?: React.FormEvent) => {
    e?.preventDefault();
    const val = input.trim();
    if (!val) return;
    setActiveText(val);

    // 최근 목록에 저장 (중복 제거, 최대 6개)
    const shortLabel = val
      .replace(/^https?:\/\//i, "")
      .replace(/^www\./i, "")
      .slice(0, 22);
    setHistory((prev) => {
      const dedup = prev.filter((x) => x.url !== val);
      return [{ id: `qr-${Date.now()}`, label: shortLabel, url: val }, ...dedup].slice(0, 6);
    });
  };

  const handleCopyImage = async () => {
    if (!activeText) return;
    try {
      const res = await fetch(buildQrUrl(activeText, 400));
      const blob = await res.blob();
      await navigator.clipboard.write([
        new ClipboardItem({ [blob.type || "image/png"]: blob }),
      ]);
      toast.success("QR 이미지를 클립보드에 복사했습니다 (Ctrl+V로 붙여넣기).");
    } catch {
      // 클립보드 이미지 복사 미지원 시 링크 복사 폴백
      await navigator.clipboard.writeText(activeText);
      toast.info("링크 주소를 복사했습니다.");
    }
  };

  const handleDownload = async () => {
    if (!activeText) return;
    try {
      const res = await fetch(buildQrUrl(activeText, 500));
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `qrcode-${Date.now()}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success("QR 이미지를 저장했습니다.");
    } catch {
      toast.error("이미지 저장에 실패했습니다.");
    }
  };

  return (
    <div className="flex flex-col h-full gap-2">
      {/* 링크 입력 바 */}
      <form onSubmit={handleGenerate} className="flex items-center gap-1 shrink-0">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="설문·패들렛·자료 링크 붙여넣기 (Enter)"
          className="flex-1 min-w-0 h-7 px-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/80 focus:outline-none focus:ring-1 focus:ring-primary"
        />
        <button
          type="submit"
          disabled={!input.trim()}
          className="h-7 px-2.5 rounded-md bg-primary text-primary-foreground text-[11px] font-medium shrink-0 disabled:opacity-40"
        >
          생성
        </button>
      </form>

      {/* QR 코드 표시 영역 */}
      {activeText ? (
        <div className="flex-1 min-h-0 flex flex-col items-center justify-center gap-1.5">
          <div className="relative group/qr p-1.5 rounded-xl bg-white border border-slate-200 shadow-sm">
            <img
              src={buildQrUrl(activeText, 260)}
              alt="QR Code"
              className="w-32 h-32 object-contain"
            />
            <button
              type="button"
              onClick={() => setZoomed(true)}
              title="수업 화면용 크게 보기"
              className="absolute top-1 right-1 p-1 rounded-md bg-slate-900/70 text-white opacity-0 group-hover/qr:opacity-100 transition-opacity"
            >
              <Maximize2 className="w-3 h-3" />
            </button>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setZoomed(true)}
              className="h-6 px-2 rounded-md border border-slate-200 dark:border-slate-700 text-[10px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1"
            >
              <Maximize2 className="w-3 h-3" />
              크게 보기
            </button>
            <button
              type="button"
              onClick={() => void handleCopyImage()}
              className="h-6 px-2 rounded-md border border-slate-200 dark:border-slate-700 text-[10px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1"
            >
              <Copy className="w-3 h-3" />
              복사
            </button>
            <button
              type="button"
              onClick={() => void handleDownload()}
              className="h-6 px-2 rounded-md border border-slate-200 dark:border-slate-700 text-[10px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1"
            >
              <Download className="w-3 h-3" />
              저장
            </button>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-1 text-slate-400">
          <QrCode className="w-7 h-7 opacity-40" />
          <p className="text-xs">링크를 붙여넣으면 즉시 QR코드가 생성됩니다</p>
        </div>
      )}

      {/* 최근 QR 빠른 전환 */}
      {history.length > 0 && (
        <div className="flex items-center gap-1 overflow-x-auto widget-scroll pt-1 border-t border-slate-100 dark:border-slate-800 shrink-0">
          {history.map((h) => (
            <div
              key={h.id}
              onClick={() => {
                setInput(h.url);
                setActiveText(h.url);
              }}
              className={`group/h flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] cursor-pointer shrink-0 border ${
                activeText === h.url
                  ? "bg-primary/10 border-primary/40 text-primary font-semibold"
                  : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500"
              }`}
              title={h.url}
            >
              <span className="truncate max-w-[90px]">{h.label}</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setHistory((prev) => prev.filter((x) => x.id !== h.id));
                }}
                className="opacity-0 group-hover/h:opacity-100 hover:text-rose-500"
              >
                <Trash2 className="w-2.5 h-2.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* 수업용 크게 보기 오버레이 */}
      {zoomed && activeText && (
        <div
          data-widget-interactive="true"
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-sm p-6"
          onClick={() => setZoomed(false)}
        >
          <div
            className="bg-white rounded-3xl p-6 shadow-2xl flex flex-col items-center gap-3 max-w-md w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full flex items-center justify-between">
              <span className="text-sm font-bold text-slate-800">QR코드 스캔</span>
              <button
                type="button"
                onClick={() => setZoomed(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={buildQrUrl(activeText, 420)}
              alt="Large QR Code"
              className="w-72 h-72 object-contain"
            />
            <p className="text-xs text-slate-500 break-all text-center max-w-full">
              {activeText}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
