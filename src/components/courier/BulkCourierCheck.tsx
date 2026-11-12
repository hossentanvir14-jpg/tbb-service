import { CircleCheck, CircleX, Download, FileSpreadsheet, Loader2, LogOut, ShieldCheck } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { bulkCheckRows } from "@/lib/bulk-admin.functions";
import type { BulkRow } from "@/lib/courier";
import { cn } from "@/lib/utils";

const MAX_BYTES = 20 * 1024 * 1024;
const CHUNK = 2000;
type Filter = "all" | "right" | "wrong";

// The spreadsheet library is loaded only when a file is chosen, so the page stays light.
const loadXlsx = () => import("xlsx");

type Cell = string | number | boolean | null;

/** Bulk check UI — rendered only after admin login; every check is re-authorized on the server. */
export function BulkCourierCheck({ token, onLogout, onExpired }: { token: string; onLogout: () => void; onExpired: () => void }) {
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<BulkRow[] | null>(null);
  const [fileName, setFileName] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [dragging, setDragging] = useState(false);

  async function readFile(file: File) {
    if (file.size > MAX_BYTES) {
      toast.error("সর্বোচ্চ ২০ MB");
      return;
    }
    setBusy(true);
    try {
      const XLSX = await loadXlsx();
      const wb = XLSX.read(await file.arrayBuffer());
      const sheet = wb.Sheets[wb.SheetNames[0] ?? ""];
      const data = sheet ? XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" }) : [];
      const clean = data.map((r) => {
        const o: Record<string, Cell> = {};
        for (const [k, v] of Object.entries(r)) o[k] = typeof v === "number" || typeof v === "boolean" ? v : v == null ? null : String(v);
        return o;
      });
      let checked: BulkRow[] | null = clean.length ? [] : null;
      for (let i = 0; i < clean.length && checked; i += CHUNK) {
        const res = await bulkCheckRows({ data: { token, rows: clean.slice(i, i + CHUNK) } });
        if (!res.ok) {
          toast.error("Admin session শেষ হয়েছে — আবার লগইন করুন");
          onExpired();
          return;
        }
        checked = res.rows ? checked.concat(res.rows) : null;
      }
      if (!checked) {
        toast.error("'Customer Address' ও 'Delivery Partner' কলাম পাওয়া যায়নি");
        return;
      }
      setRows(checked);
      setFileName(file.name);
      setFilter("all");
    } catch {
      toast.error("ফাইলটি পড়া যায়নি");
    } finally {
      setBusy(false);
    }
  }

  const counts = useMemo(() => {
    const r = rows ?? [];
    return { total: r.length, right: r.filter((x) => x.match).length, wrong: r.filter((x) => !x.match).length };
  }, [rows]);
  const shown = (rows ?? []).filter((r) => filter === "all" || (filter === "right" ? r.match : !r.match));

  async function download() {
    if (!rows) return;
    const XLSX = await loadXlsx();
    const sheet = XLSX.utils.json_to_sheet(
      rows.map((r) => ({
        Invoice: r.invoice,
        "Customer Address": r.address,
        "Delivery Partner": r.partner,
        "Expected Courier": r.expected,
        Thana: r.thana ?? "",
        Result: r.match ? "Right" : "Wrong",
      })),
    );
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet, "Courier Check");
    XLSX.writeFile(wb, `courier-check-${fileName.replace(/\.[^.]+$/, "")}.xlsx`);
  }

  const chip = "rounded-full border px-3 py-1 text-sm transition-colors";

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <FileSpreadsheet className="size-7 text-primary" />
        <h2 className="font-display text-2xl font-bold">বাল্ক যাচাই (Excel / CSV)</h2>
        <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2.5 py-0.5 text-xs font-medium text-secondary-foreground">
          <ShieldCheck className="size-3.5" />
          Admin
        </span>
        <Button size="sm" variant="outline" className="ms-auto" onClick={onLogout}>
          <LogOut />
          Logout
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        অর্ডার এক্সপোর্ট ফাইল দিন — <b>Customer Address</b> ও <b>Delivery Partner</b> কলাম মিলিয়ে প্রতিটি অর্ডার Right না
        Wrong তা দেখাবে।
      </p>

      <label
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const f = e.dataTransfer.files[0];
          if (f) void readFile(f);
        }}
        className={cn(
          "block cursor-pointer rounded-xl border-2 border-dashed border-border p-8 text-center text-muted-foreground transition-colors hover:border-primary/50",
          dragging && "border-primary bg-primary-soft",
        )}
      >
        {busy ? (
          <span className="inline-flex items-center gap-2">
            <Loader2 className="size-4 animate-spin" />
            যাচাই হচ্ছে…
          </span>
        ) : (
          "ফাইল নির্বাচন করুন বা এখানে টেনে আনুন"
        )}
        <div className="text-xs">.xlsx, .csv · সর্বোচ্চ ২০ MB</div>
        <input
          aria-label="বাল্ক ফাইল"
          type="file"
          accept=".xlsx,.xls,.csv"
          className="hidden"
          disabled={busy}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void readFile(f);
            e.target.value = "";
          }}
        />
      </label>

      {rows && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={cn(chip, "border-border", filter === "all" && "font-bold")} onClick={() => setFilter("all")}>
              মোট {counts.total}
            </button>
            <button
              type="button"
              className={cn(chip, "border-tone-green/40 bg-tone-green/10 text-tone-green", filter === "right" && "font-bold")}
              onClick={() => setFilter("right")}
            >
              Right {counts.right}
            </button>
            <button
              type="button"
              className={cn(chip, "border-destructive/40 bg-destructive/10 text-destructive", filter === "wrong" && "font-bold")}
              onClick={() => setFilter("wrong")}
            >
              Wrong {counts.wrong}
            </button>
            <Button size="sm" variant="outline" className="ms-auto" onClick={() => void download()}>
              <Download />
              ফলাফল ডাউনলোড
            </Button>
          </div>

          <div className="max-h-[32rem] overflow-auto rounded-xl border border-border bg-background">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-secondary text-left">
                <tr>
                  {["Invoice", "ঠিকানা", "Delivery Partner", "হওয়া উচিত", "ফলাফল"].map((h) => (
                    <th key={h} className="px-3 py-2 font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.slice(0, 1000).map((r, i) => (
                  <tr key={`${r.invoice}-${i}`} className="border-t border-border align-top">
                    <td className="whitespace-nowrap px-3 py-2">{r.invoice}</td>
                    <td className="max-w-md px-3 py-2">
                      {r.address}
                      {r.thana && <div className="text-xs text-muted-foreground">{r.thana}</div>}
                    </td>
                    <td className="px-3 py-2">{r.partner}</td>
                    <td className={cn("px-3 py-2 font-semibold", r.expected === "Hian Courier" ? "text-tone-green" : "text-destructive")}>
                      {r.expected}
                    </td>
                    <td className="px-3 py-2">
                      {r.match ? (
                        <span className="inline-flex items-center gap-1 font-bold text-tone-green">
                          <CircleCheck className="size-4" />
                          Right
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-bold text-destructive">
                          <CircleX className="size-4" />
                          Wrong
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {shown.length > 1000 && (
            <p className="text-xs text-muted-foreground">প্রথম ১০০০টি দেখানো হচ্ছে — সব দেখতে ফলাফল ডাউনলোড করুন।</p>
          )}
        </>
      )}
    </section>
  );
}
