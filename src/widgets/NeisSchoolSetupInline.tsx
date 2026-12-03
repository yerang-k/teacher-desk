import { useState } from "react";
import { saveNeisConfig, searchNeisSchools, type NeisSchoolConfig } from "@/lib/neisApi";
import { Search, School } from "lucide-react";
import { toast } from "sonner";

export default function NeisSchoolSetupInline({
  onSelected,
}: {
  onSelected: (cfg: NeisSchoolConfig) => void;
}) {
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<NeisSchoolConfig[]>([]);

  const handleSearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    try {
      const list = await searchNeisSchools(query.trim());
      setResults(list);
      if (list.length === 0) {
        toast.info("검색된 학교가 없습니다. 학교명을 정확히 입력해 주세요.");
      } else if (list.length === 1) {
        saveNeisConfig(list[0]);
        onSelected(list[0]);
        toast.success(`${list[0].schoolName} 연동 완료!`);
      }
    } catch (err) {
      toast.error((err as Error).message || "학교 검색에 실패했습니다.");
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="flex flex-col gap-2 py-1">
      <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
        <School className="w-3.5 h-3.5 text-primary shrink-0" />
        <span>학교를 검색해 선택하면 급식·학사일정이 자동 연동됩니다.</span>
      </div>
      <form onSubmit={handleSearch} className="flex items-center gap-1.5">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="학교명 입력 (예: OO고등학교)"
          className="flex-1 min-w-0 h-7 px-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:outline-none focus:ring-1 focus:ring-primary"
        />
        <button
          type="submit"
          disabled={searching || !query.trim()}
          className="h-7 px-2.5 rounded-md bg-primary text-primary-foreground text-xs font-medium flex items-center gap-1 shrink-0 disabled:opacity-40"
        >
          <Search className="w-3 h-3" />
          {searching ? "검색 중" : "검색"}
        </button>
      </form>
      {results.length > 1 && (
        <ul className="max-h-36 overflow-y-auto widget-scroll space-y-1 border-t border-slate-100 dark:border-slate-800 pt-1.5">
          {results.map((s) => (
            <li key={`${s.eduOfficeCode}-${s.schoolCode}`}>
              <button
                type="button"
                onClick={() => {
                  saveNeisConfig(s);
                  onSelected(s);
                  toast.success(`${s.schoolName} 연동 완료!`);
                }}
                className="w-full text-left px-2 py-1.5 rounded-md border border-slate-100 dark:border-slate-800 hover:border-primary/50 hover:bg-primary/5"
              >
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">{s.schoolName}</div>
                <div className="text-[10px] text-slate-400 truncate">
                  {s.eduOfficeName} {s.address ? `· ${s.address}` : ""}
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
