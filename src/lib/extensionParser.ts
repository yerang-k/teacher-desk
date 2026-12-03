import * as XLSX from "xlsx";
import type { DeskExtension } from "./localData";

export type ExtensionDraft = Omit<DeskExtension, "id">;

const NAME_HEADERS = [
  "이름", "성명", "교사", "선생님", "담당자", "실명", "호실", "장소",
  "부서명", "실별", "부서/실", "구분", "직위", "담당", "name",
];
const DEPT_HEADERS = [
  "부서", "소속", "학년", "교무실", "직위", "직책", "과목", "교과",
  "팀", "층", "위치", "건물", "department", "dept",
];
const EXT_HEADERS = [
  "내선", "내선번호", "번호", "전화", "전화번호", "연락처", "직통",
  "구내", "구내번호", "팩스", "fax", "ext", "extension", "tel", "phone",
];
const NOTE_HEADERS = ["비고", "업무", "담당업무", "메모", "note", "memo"];

function isPhoneLike(val: string): boolean {
  const s = val.trim();
  if (!s) return false;
  if (/^[#*]?[0-9]{2,5}(?:\s*[,/~-]\s*[0-9]{2,5})*$/.test(s)) return true;
  if (/^(?:0\d{1,2}[-.)\s]*)?\d{3,4}[-.\s]\d{4}$/.test(s)) return true;
  if (/^(?:내선|구내|tel|t|☎)\s*[:.]?\s*[0-9-]{2,13}$/i.test(s)) return true;
  return false;
}

function normalizePhone(val: string): string {
  return val.trim().replace(/^(?:내선|구내|tel|t|☎)\s*[:.]?\s*/i, "").trim();
}

function matchHeader(cell: string, keywords: string[]): boolean {
  const norm = cell.replace(/\s+/g, "").toLowerCase();
  if (!norm || norm.length > 14) return false;
  return keywords.some((k) => norm === k || norm.includes(k));
}

function extractInlinePairs(text: string): { name: string; ext: string }[] {
  const out: { name: string; ext: string }[] = [];
  const parenRegex =
    /([가-힣a-zA-Z0-9·.\-_/\s]{1,20}?)\s*\(\s*([0-9]{2,5}(?:[-~/,][0-9]{2,5})*|0\d{1,2}[-.)\s]?\d{3,4}[-.\s]?\d{4})\s*\)/g;
  let m: RegExpExecArray | null;
  while ((m = parenRegex.exec(text)) !== null) {
    const name = m[1].trim();
    const ext = m[2].trim();
    if (name && !/^\d+$/.test(name)) out.push({ name, ext });
  }
  if (out.length > 0) return out;

  const trailing = text.match(
    /^([가-힣a-zA-Z0-9·.\-_/\s]{1,24}?)\s*[:：\-]?\s+([0-9]{2,5}(?:[-~/,][0-9]{2,5})*|0\d{1,2}[-.)\s]?\d{3,4}[-.\s]?\d{4})$/
  );
  if (trailing) {
    const name = trailing[1].trim();
    const ext = trailing[2].trim();
    if (name && !/^\d+$/.test(name)) out.push({ name, ext });
  }
  return out;
}

export function parseRowsToExtensions(rawRows: string[][], sourceFile?: string): ExtensionDraft[] {
  const rows = rawRows
    .map((r) => r.map((c) => String(c ?? "").replace(/\r?\n/g, " ").trim()))
    .filter((r) => r.some((c) => c.length > 0));
  if (rows.length === 0) return [];

  let headerRowIdx = -1;
  let extCols: number[] = [];

  for (let i = 0; i < Math.min(15, rows.length); i++) {
    const r = rows[i];
    const foundExt: number[] = [];
    let hasLabel = false;
    r.forEach((cell, idx) => {
      if (matchHeader(cell, EXT_HEADERS)) foundExt.push(idx);
      else if (matchHeader(cell, NAME_HEADERS) || matchHeader(cell, DEPT_HEADERS)) hasLabel = true;
    });
    if (foundExt.length > 0 && hasLabel) {
      headerRowIdx = i;
      extCols = foundExt;
      break;
    }
  }

  const results: ExtensionDraft[] = [];

  if (headerRowIdx !== -1 && extCols.length > 0) {
    const header = rows[headerRowIdx];
    const blocks = extCols.map((eCol, idx) => {
      const prevExt = idx > 0 ? extCols[idx - 1] : -1;
      const nextExt = idx < extCols.length - 1 ? extCols[idx + 1] : header.length;
      let startCol = prevExt + 1;
      while (startCol < eCol && !header[startCol]) startCol++;
      const endCol = idx < extCols.length - 1 ? Math.min(nextExt - 1, eCol + 1) : header.length - 1;
      let nameCol = -1;
      let deptCol = -1;
      let noteCol = -1;

      for (let c = startCol; c <= endCol; c++) {
        if (c === eCol) continue;
        const h = header[c] ?? "";
        if (!h) continue;
        if (noteCol === -1 && matchHeader(h, NOTE_HEADERS)) noteCol = c;
        else if (deptCol === -1 && matchHeader(h, DEPT_HEADERS) && !matchHeader(h, ["이름", "성명", "실명", "호실"])) deptCol = c;
        else if (nameCol === -1 && matchHeader(h, NAME_HEADERS)) nameCol = c;
      }
      if (nameCol === -1 && eCol > startCol) {
        for (let c = eCol - 1; c >= startCol; c--) {
          if (c !== deptCol && c !== noteCol) { nameCol = c; break; }
        }
      }
      return { startCol, endCol, extCol: eCol, nameCol, deptCol, noteCol, lastDept: "" };
    });

    for (let rIdx = headerRowIdx + 1; rIdx < rows.length; rIdx++) {
      const row = rows[rIdx];
      for (const blk of blocks) {
        const dRaw = blk.deptCol !== -1 ? row[blk.deptCol] ?? "" : "";
        if (dRaw && !matchHeader(dRaw, DEPT_HEADERS)) blk.lastDept = dRaw;
        const eRaw = row[blk.extCol] ?? "";
        if (!eRaw || matchHeader(eRaw, EXT_HEADERS)) continue;
        const phoneMatch = eRaw.match(
          /(0\d{1,2}[-.)\s]?\d{3,4}[-.\s]?\d{4}|[0-9]{2,5}(?:\s*[,/~-]\s*[0-9]{2,5})*)/
        );
        if (!phoneMatch) continue;
        let fallbackName = blk.nameCol !== -1 ? row[blk.nameCol] ?? "" : "";
        if (!fallbackName) {
          for (let c = blk.startCol; c <= blk.endCol; c++) {
            if (c === blk.extCol || c === blk.noteCol) continue;
            if (row[c]) { fallbackName = row[c]; break; }
          }
        }
        const finalName = fallbackName || dRaw || blk.lastDept;
        if (!finalName) continue;
        results.push({
          name: finalName,
          department:
            fallbackName && (dRaw || blk.lastDept) && (dRaw || blk.lastDept) !== fallbackName
              ? dRaw || blk.lastDept
              : undefined,
          extension: normalizePhone(phoneMatch[1]),
          note: blk.noteCol !== -1 ? row[blk.noteCol] || undefined : undefined,
          sourceFile,
        });
      }
    }
    if (results.length > 0) return results;
  }

  for (const row of rows) {
    let inlineHit = false;
    for (const cell of row) {
      if (!cell) continue;
      const pairs = extractInlinePairs(cell);
      if (pairs.length > 0) {
        inlineHit = true;
        for (const p of pairs) results.push({ name: p.name, extension: normalizePhone(p.ext), sourceFile });
      }
    }
    if (inlineHit) continue;
    const nonEmpty = row.filter((c) => c.length > 0);
    if (nonEmpty.length < 2) continue;
    let textBuf: string[] = [];
    for (const cell of nonEmpty) {
      if (isPhoneLike(cell)) {
        if (textBuf.length > 0) {
          results.push({
            name: textBuf[textBuf.length - 1],
            department: textBuf.length >= 2 ? textBuf.slice(0, -1).join(" · ") : undefined,
            extension: normalizePhone(cell),
            sourceFile,
          });
          textBuf = [];
        }
      } else {
        if (/^\d{1,2}$/.test(cell) && textBuf.length === 0) continue;
        textBuf.push(cell);
      }
    }
  }
  return results;
}

export function parsePlainTextToExtensions(text: string, sourceFile?: string): ExtensionDraft[] {
  const lines = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n").map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return [];
  const rows = lines.map((line) => {
    if (line.includes("\t")) return line.split("\t").map((s) => s.trim());
    if (line.includes(",")) return line.split(",").map((s) => s.replace(/^"|"$/g, "").trim());
    if (line.includes("|")) return line.split("|").map((s) => s.trim());
    if (/\s{2,}/.test(line)) return line.split(/\s{2,}/).map((s) => s.trim());
    if (/[:：]/.test(line)) return line.split(/[:：]/).map((s) => s.trim());
    return line.split(/\s+/).map((s) => s.trim());
  });
  return parseRowsToExtensions(rows, sourceFile);
}

async function parseExcelFile(file: File): Promise<ExtensionDraft[]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array" });
  const all: ExtensionDraft[] = [];
  for (const sheetName of wb.SheetNames) {
    const ws = wb.Sheets[sheetName];
    if (!ws) continue;
    const merges = ws["!merges"] ?? [];
    for (const m of merges) {
      const topLeftCell = ws[XLSX.utils.encode_cell({ r: m.s.r, c: m.s.c })];
      if (!topLeftCell) continue;
      if (m.s.c === m.e.c && m.e.r > m.s.r) {
        for (let r = m.s.r + 1; r <= m.e.r; r++) {
          const addr = XLSX.utils.encode_cell({ r, c: m.s.c });
          if (!ws[addr]) ws[addr] = { ...topLeftCell };
        }
      }
    }
    const raw = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: "" });
    const rows = raw.map((r) => (Array.isArray(r) ? r.map((c) => String(c ?? "").trim()) : []));
    all.push(...parseRowsToExtensions(rows, file.name));
  }
  return all;
}

async function parsePdfFile(file: File): Promise<ExtensionDraft[]> {
  const [pdfjsLib, workerMod] = await Promise.all([
    import("pdfjs-dist"),
    import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
  ]);
  pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default;
  const buf = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise;
  const rows: string[][] = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const buckets: { y: number; items: { x: number; text: string }[] }[] = [];
    for (const item of content.items) {
      if (!("str" in item)) continue;
      const text = item.str.trim();
      if (!text) continue;
      const x = item.transform[4];
      const y = item.transform[5];
      let b = buckets.find((x) => Math.abs(x.y - y) <= 5);
      if (!b) { b = { y, items: [] }; buckets.push(b); }
      b.items.push({ x, text });
    }
    buckets.sort((a, b) => b.y - a.y);
    for (const b of buckets) {
      b.items.sort((a, c) => a.x - c.x);
      rows.push(b.items.map((it) => it.text));
    }
  }
  return parseRowsToExtensions(rows, file.name);
}

async function readTextSmart(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const utf8 = new TextDecoder("utf-8", { fatal: false }).decode(buf);
  if ((utf8.match(/\uFFFD/g) || []).length > 2) {
    try { return new TextDecoder("euc-kr").decode(buf); } catch { return utf8; }
  }
  return utf8;
}

export async function parseExtensionFile(file: File): Promise<ExtensionDraft[]> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".xlsx") || lower.endsWith(".xls")) return parseExcelFile(file);
  if (lower.endsWith(".pdf")) return parsePdfFile(file);
  return parsePlainTextToExtensions(await readTextSmart(file), file.name);
}
