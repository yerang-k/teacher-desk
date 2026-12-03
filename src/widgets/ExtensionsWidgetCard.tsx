import { useMemo, useRef, useState } from "react";
import { loadExtensions, saveExtensions, type DeskExtension } from "@/lib/localData";
import { uid } from "@/lib/dateUtils";
import { parseExtensionFile, parsePlainTextToExtensions } from "@/lib/extensionParser";
import { toast } from "sonner";
import { Search, Upload, Copy, Check, Plus, Trash2, ClipboardPaste, Phone, X } from "lucide-react";

const CHOSUNG = ["ㄱ","ㄲ","ㄴ","ㄷ","ㄸ","ㄹ","ㅁ","ㅂ","ㅃ","ㅅ","ㅆ","ㅇ","ㅈ","ㅉ","ㅊ","ㅋ","ㅌ","ㅍ","ㅎ"];
function extractChosung(text: string): string {
  let out = "";
  for (const ch of text) {
    const code = ch.charCodeAt(0) - 0xac00;
    out += code >= 0 && code <= 11171 ? CHOSUNG[Math.floor(code / 588)] : ch.toLowerCase();
  }
  return out;
}

export default function ExtensionsWidgetCard() {
  const [entries, setEntries] = useState<DeskExtension[]>(loadExtensions);
  const [query, setQuery] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [panel, setPanel] = useState<"none" | "paste" | "manual">("none");
  const [pasteText, setPasteText] = useState("");
  const [manualName, setManualName] = useState("");
  const [manualDept, setManualDept] = useState("");
  const [manualExt, setManualExt] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const persist = (next: DeskExtension[]) => {
    setEntries(next);
    saveExtensions(next);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries;
    const isCho = /^[ㄱ-ㅎ\s]+$/.test(q);
    return entries.filter((item) => {
      const hay = `${item.name} ${item.department ?? ""} ${item.extension} ${item.note ?? ""}`.toLowerCase();
      if (hay.includes(q)) return true;
      if (isCho) return extractChosung(`${item.name}${item.department ?? ""}`).includes(q.replace(/\s+/g, ""));
      return false;
    });
  }, [entries, query]);

  const mergeImport = (drafts: Omit<DeskExtension, "id">[]) => {
    const seen = new Set(entries.map((e) => `${e.name.toLowerCase()}|${e.extension.replace(/\s+/g, "")}`));
    const toAdd: DeskExtension[] = [];
    for (const d of drafts) {
      if (!d.name.trim() || !d.extension.trim()) continue;
      const key = `${d.name.trim().toLowerCase()}|${d.extension.replace(/\s+/g, "")}`;
      if (seen.has(key)) continue;
      seen.add(key);
      toAdd.push({ ...d, id: uid("ext") });
    }
    if (toAdd.length > 0) persist([...entries, ...toAdd]);
    return toAdd.length;
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    try {
      let total = 0;
      for (let i = 0; i < files.length; i++) {
        const parsed = await parseExtensionFile(files[i]);
        total += mergeImport(parsed);
      }
      if (total === 0) toast.error("파일에서 새 내선번호를 찾지 못했습니다. '붙여넣기'를 이용해 보세요.");
      else toast.success(`내선번호 ${total}건을 불러왔습니다.`);
    } catch {
      toast.error("파일을 읽는 중 오류가 발생했습니다.");
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleCopy = async (id: string, ext: string, name: string) => {
    try {
      await navigator.clipboard.writeText(ext);
      setCopiedId(id);
      toast.success(`${name} (${ext}) 복사됨`);
      setTimeout(() => setCopiedId((c) => (c === id ? null : c)), 1400);
    } catch {
      toast.error("복사에 실패했습니다.");
    }
  };

  return (
    <div
      className={`flex flex-col h-full gap-2 rounded-lg ${isDragging ? "ring-2 ring-primary bg-primary/5" : ""}`}
      onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => { e.preventDefault(); setIsDragging(false); void handleFiles(e.dataTransfer.files); }}
    >
      <div className="flex items-center gap-1 shrink-0">
        <div className="relative flex-1 min-w-0">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="이름·부서·번호·초성 검색"
            className="w-full h-7 pl-7 pr-6 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/70 focus:outline-none focus:ring-1 focus:ring-primary"
          />
          {query && (
            <button type="button" onClick={() => setQuery("")} className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400">
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
        <input ref={fileInputRef} type="file" accept=".xlsx,.xls,.csv,.tsv,.txt,.pdf" multiple onChange={(e) => void handleFiles(e.target.files)} className="hidden" />
        <button type="button" onClick={() => fileInputRef.current?.click()} title="파일 불러오기" className="h-7 px-2 rounded-md border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 flex items-center gap-1 shrink-0">
          <Upload className="w-3.5 h-3.5" />
        </button>
        <button type="button" onClick={() => setPanel((p) => (p === "paste" ? "none" : "paste"))} title="붙여넣기" className="h-7 px-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 shrink-0">
          <ClipboardPaste className="w-3.5 h-3.5" />
        </button>
        <button type="button" onClick={() => setPanel((p) => (p === "manual" ? "none" : "manual"))} title="직접 추가" className="h-7 px-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 shrink-0">
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      {panel === "paste" && (
        <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-2 space-y-1.5 shrink-0">
          <textarea rows={3} value={pasteText} onChange={(e) => setPasteText(e.target.value)} placeholder="엑셀·한글 표를 복사해 붙여넣으세요..." className="w-full p-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
          <div className="flex justify-end gap-1">
            <button type="button" onClick={() => setPanel("none")} className="h-6 px-2 text-[11px] rounded border">취소</button>
            <button
              type="button"
              onClick={() => {
                const count = mergeImport(parsePlainTextToExtensions(pasteText, "붙여넣기"));
                if (count > 0) { toast.success(`${count}건 저장됨`); setPasteText(""); setPanel("none"); }
                else toast.error("인식된 내선번호가 없습니다.");
              }}
              className="h-6 px-2.5 text-[11px] rounded bg-primary text-primary-foreground font-medium"
            >
              가져오기
            </button>
          </div>
        </div>
      )}

      {panel === "manual" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!manualName.trim() || !manualExt.trim()) return;
            persist([...entries, { id: uid("ext"), name: manualName.trim(), department: manualDept.trim() || undefined, extension: manualExt.trim() }]);
            setManualName(""); setManualDept(""); setManualExt(""); setPanel("none");
          }}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-2 space-y-1.5 shrink-0"
        >
          <div className="grid grid-cols-3 gap-1">
            <input type="text" required value={manualName} onChange={(e) => setManualName(e.target.value)} placeholder="이름*" className="h-7 px-2 text-xs rounded border bg-white dark:bg-slate-900" />
            <input type="text" value={manualDept} onChange={(e) => setManualDept(e.target.value)} placeholder="부서" className="h-7 px-2 text-xs rounded border bg-white dark:bg-slate-900" />
            <input type="text" required value={manualExt} onChange={(e) => setManualExt(e.target.value)} placeholder="번호*" className="h-7 px-2 text-xs rounded border bg-white dark:bg-slate-900" />
          </div>
          <div className="flex justify-end gap-1">
            <button type="button" onClick={() => setPanel("none")} className="h-6 px-2 text-[11px] rounded border">취소</button>
            <button type="submit" className="h-6 px-2.5 text-[11px] rounded bg-primary text-primary-foreground font-medium">저장</button>
          </div>
        </form>
      )}

      {entries.length === 0 ? (
        <div onClick={() => fileInputRef.current?.click()} className="flex-1 min-h-[100px] rounded-lg border-2 border-dashed border-slate-200 dark:border-slate-700 hover:border-primary/60 flex flex-col items-center justify-center gap-1 p-3 text-center cursor-pointer">
          <Phone className="w-6 h-6 text-slate-300" />
          <p className="text-xs font-medium text-slate-600 dark:text-slate-300">내선번호 파일을 드래그하거나 클릭하세요</p>
          <p className="text-[10px] text-slate-400">엑셀·CSV·TXT·PDF · 붙여넣기 지원</p>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between text-[10px] text-slate-400 shrink-0">
            <span>{query ? `검색 ${filtered.length}건 / 전체 ${entries.length}건` : `총 ${entries.length}건 · 클릭해 복사`}</span>
            <button type="button" onClick={() => { if (window.confirm("모두 삭제할까요?")) persist([]); }} className="hover:text-rose-500">비우기</button>
          </div>
          <ul className="space-y-1">
            {filtered.slice(0, 80).map((item) => (
              <li
                key={item.id}
                onClick={() => void handleCopy(item.id, item.extension, item.name)}
                className="group/item flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg border border-slate-100 dark:border-slate-800 hover:border-primary/40 hover:bg-primary/5 cursor-pointer"
              >
                <div className="min-w-0 flex items-center gap-1.5">
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">{item.name}</span>
                  {item.department && <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 truncate max-w-[100px]">{item.department}</span>}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <span className="font-mono text-xs font-bold text-primary bg-primary/10 px-2 py-0.5 rounded">{item.extension}</span>
                  {copiedId === item.id ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3 h-3 text-slate-300 group-hover/item:text-primary" />}
                  <button type="button" onClick={(e) => { e.stopPropagation(); persist(entries.filter((x) => x.id !== item.id)); }} className="opacity-0 group-hover/item:opacity-100 text-slate-400 hover:text-rose-500">
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
