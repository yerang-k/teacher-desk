import { useEffect, useState } from "react";
import { Plus, Trash2, ExternalLink, Pencil } from "lucide-react";

const BOOKMARKS_KEY = "teacher_widget_bookmarks_v1";

interface BookmarkItem {
  id: string;
  title: string;
  url: string;
  emoji: string;
}

const DEFAULT_BOOKMARKS: BookmarkItem[] = [
  { id: "bm-1", title: "전북 나이스", url: "https://jbe.neis.go.kr", emoji: "🏫" },
  { id: "bm-2", title: "전북 업무포털", url: "https://jbe.eduptl.kr", emoji: "📋" },
  { id: "bm-3", title: "구글 드라이브", url: "https://drive.google.com", emoji: "📁" },
  { id: "bm-4", title: "구글 캘린더", url: "https://calendar.google.com", emoji: "📅" },
  { id: "bm-5", title: "캔바", url: "https://www.canva.com", emoji: "🎨" },
  { id: "bm-6", title: "ChatGPT", url: "https://chatgpt.com", emoji: "🤖" },
];

const EMOJI_CHOICES = ["🌐", "🏫", "📋", "📁", "📅", "🎨", "🤖", "📝", "📧", "📊", "🎓", "⭐"];

function loadBookmarks(): BookmarkItem[] {
  try {
    const raw = localStorage.getItem(BOOKMARKS_KEY);
    if (!raw) return DEFAULT_BOOKMARKS;
    const parsed = JSON.parse(raw) as BookmarkItem[];
    if (!Array.isArray(parsed)) return DEFAULT_BOOKMARKS;
    // 예전 기본값(neis.go.kr 대국민서비스)이 그대로 있으면 전북 나이스 교직원 주소로 자동 보정
    return parsed.map((item) => {
      if (item.id === "bm-1" && item.url === "https://neis.go.kr") {
        return { ...item, title: "전북 나이스", url: "https://jbe.neis.go.kr" };
      }
      if (item.id === "bm-2" && item.url === "https://klef.jbe.go.kr") {
        return { ...item, title: "전북 업무포털", url: "https://jbe.eduptl.kr" };
      }
      return item;
    });
  } catch {
    return DEFAULT_BOOKMARKS;
  }
}

export default function BookmarksWidgetCard() {
  const [items, setItems] = useState<BookmarkItem[]>(loadBookmarks);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [emoji, setEmoji] = useState("🌐");

  useEffect(() => {
    try {
      localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(items));
    } catch {
      // ignore
    }
  }, [items]);

  const openAdd = () => {
    setEditingId(null);
    setTitle("");
    setUrl("");
    setEmoji("🌐");
    setFormOpen((v) => (editingId ? true : !v));
  };

  const openEdit = (item: BookmarkItem) => {
    setEditingId(item.id);
    setTitle(item.title);
    setUrl(item.url);
    setEmoji(item.emoji);
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const t = title.trim();
    let u = url.trim();
    if (!t || !u) return;
    if (!/^https?:\/\//i.test(u)) u = `https://${u}`;

    if (editingId) {
      setItems((prev) =>
        prev.map((x) => (x.id === editingId ? { ...x, title: t, url: u, emoji } : x))
      );
    } else {
      setItems((prev) => [
        ...prev,
        { id: `bm-${Date.now()}`, title: t, url: u, emoji },
      ]);
    }
    setEditingId(null);
    setTitle("");
    setUrl("");
    setEmoji("🌐");
    setFormOpen(false);
  };

  return (
    <div className="flex flex-col h-full gap-2">
      <div className="flex items-center justify-between shrink-0">
        <span className="text-[10px] text-slate-400">
          클릭하면 기본 브라우저로 바로 열립니다
        </span>
        <button
          type="button"
          onClick={openAdd}
          className="h-6 px-2 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-0.5"
        >
          <Plus className="w-3 h-3" />
          추가
        </button>
      </div>

      {formOpen && (
        <form
          onSubmit={handleSave}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-2 space-y-1.5 shrink-0"
        >
          <div className="flex flex-wrap gap-1">
            {EMOJI_CHOICES.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => setEmoji(em)}
                className={`w-6 h-6 rounded text-xs flex items-center justify-center ${
                  emoji === em
                    ? "bg-primary/20 ring-1 ring-primary"
                    : "hover:bg-slate-200/70 dark:hover:bg-slate-700"
                }`}
              >
                {em}
              </button>
            ))}
          </div>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="사이트 이름 (예: 전북 나이스)"
            className="w-full h-7 px-2 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
          <input
            type="text"
            required
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="주소 (예: https://jbe.neis.go.kr)"
            className="w-full h-7 px-2 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
          <div className="flex justify-end gap-1">
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                setEditingId(null);
              }}
              className="h-6 px-2 text-[11px] rounded border border-slate-200 dark:border-slate-700"
            >
              취소
            </button>
            <button
              type="submit"
              className="h-6 px-2.5 text-[11px] rounded bg-primary text-primary-foreground font-medium"
            >
              {editingId ? "수정" : "저장"}
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-2 gap-1.5">
        {items.map((item) => (
          <div
            key={item.id}
            onClick={() => window.open(item.url, "_blank", "noopener,noreferrer")}
            className="group/bm relative flex items-center gap-2 px-2.5 py-2 rounded-xl border border-slate-150 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 hover:border-primary/50 hover:bg-primary/5 cursor-pointer transition-colors"
            title={item.url}
          >
            <span className="text-base leading-none shrink-0">{item.emoji}</span>
            <span className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate flex-1">
              {item.title}
            </span>
            <ExternalLink className="w-3 h-3 text-slate-300 group-hover/bm:text-primary shrink-0" />
            <div className="absolute -top-1.5 -right-1.5 flex items-center gap-0.5 opacity-0 group-hover/bm:opacity-100 transition-opacity">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  openEdit(item);
                }}
                title="수정"
                className="w-4 h-4 rounded-full bg-slate-700 text-white flex items-center justify-center shadow hover:bg-primary"
              >
                <Pencil className="w-2.5 h-2.5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setItems((prev) => prev.filter((x) => x.id !== item.id));
                }}
                title="삭제"
                className="w-4 h-4 rounded-full bg-rose-500 text-white flex items-center justify-center shadow"
              >
                <Trash2 className="w-2.5 h-2.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
