import { useServerFn } from "@tanstack/react-start";
import { CircleCheck, Check, Copy, ExternalLink, Loader2, MapPin, Search, Square, Truck } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { thanasInResult, type CourierResult } from "@/lib/courier";
import { checkCourierAddress } from "@/lib/courier.functions";
import { cn } from "@/lib/utils";

/** Result card text per outcome — the courier itself always comes from the 19-thana rules. */
const STATUS = {
  "Hian Courier": {
    name: "HIAN Select",
    status: "HIAN Select Eligible",
    message: "এই ঠিকানায় HIAN Select প্রযোজ্য।",
    box: "border-tone-green/40 bg-tone-green/10",
    text: "text-tone-green",
  },
  Pathao: {
    name: "Pathao Courier",
    status: "Pathao Eligible",
    message: "এই ঠিকানায় Pathao কুরিয়ার প্রযোজ্য।",
    box: "border-tone-red/30 bg-tone-red/10",
    text: "text-tone-red",
  },
} as const;
const PATHAO_REASON =
  "ম্যাপের তথ্যে নির্ধারিত ১৯ থানার কোনোটিই স্পষ্টভাবে মেলেনি। পূর্ণ ঠিকানা ও থানার নাম দিন। নির্ধারিত ১৯টি থানার কোনোটিতে মেলেনি, তাই Pathao।";

export function CourierZoneChecker() {
  const check = useServerFn(checkCourierAddress);
  const [address, setAddress] = useState("");
  const [checked, setChecked] = useState("");
  const [result, setResult] = useState<CourierResult | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const run = useRef(0);
  // Synchronous lock so a fast double Enter/click can't start two checks before state updates.
  const busy = useRef(false);

  async function submit() {
    if (busy.current || loading || !address.trim()) return;
    busy.current = true;
    const id = ++run.current;
    setLoading(true);
    setError("");
    setResult(null);
    setCopied(false);
    setShowMap(false);
    try {
      const r = await check({ data: { address } });
      if (run.current !== id) return;
      setChecked(address);
      // Anything that is not HIAN is Pathao — guards against older or partial responses.
      setResult({ ...r, courier: r.courier === "Hian Courier" ? "Hian Courier" : "Pathao", sources: r.sources ?? [] });
    } catch (e) {
      if (run.current === id) setError(e instanceof Error ? e.message : "যাচাই করা যায়নি।");
    } finally {
      if (run.current === id) {
        setLoading(false);
        busy.current = false;
      }
    }
  }

  const stop = () => {
    run.current++;
    busy.current = false;
    setLoading(false);
  };

  const thanas = result?.courier === "Hian Courier" ? thanasInResult(result) : [];
  const q = checked.replace(/\s+/g, " ").trim();

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Truck className="size-7 text-primary" />
        <h2 className="font-display text-2xl font-bold">Courier Zone Checker — Hian or Pathao</h2>
        <span className="rounded-full bg-gold-soft px-2.5 py-0.5 text-xs font-semibold text-gold">AI</span>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <label htmlFor="courier-address" className="flex items-center gap-2 font-semibold">
            <MapPin className="size-4" />
            ঠিকানা / এলাকা / থানা
          </label>
          <Textarea
            id="courier-address"
            className="min-h-52 resize-y bg-background text-base"
            maxLength={1200}
            placeholder="গ্রাহকের সম্পূর্ণ ঠিকানা লিখুন..."
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            onKeyDown={(e) => {
              // Enter runs the same check as the button; Shift+Enter adds a new line; ignore while typing with an IME.
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
            enterKeyHint="search"
            disabled={loading}
          />
          <div className="flex gap-2">
            <Button type="submit" disabled={loading || !address.trim()}>
              {loading ? <Loader2 className="animate-spin" /> : <Search />}
              {loading ? "যাচাই চলছে…" : "কুরিয়ার যাচাই"}
            </Button>
            {loading && (
              <Button type="button" variant="outline" onClick={stop}>
                <Square />
                থামান
              </Button>
            )}
          </div>
        </form>

        <div className="min-h-64 min-w-0 border-border md:border-s md:ps-6" aria-live="polite">
          <h3 className="mb-4 text-lg font-semibold">ফলাফল</h3>
          {error && (
            <p role="alert" className="break-words text-destructive">
              {error}
            </p>
          )}
          {loading && (
            <div role="status" className="flex items-center gap-2 text-muted-foreground">
              <Loader2 className="size-5 animate-spin" />
              ঠিকানা যাচাই হচ্ছে…
            </div>
          )}
          {!loading && !error && !result && (
            <div className="flex min-h-40 items-center justify-center text-muted-foreground">
              <Truck className="size-14 opacity-30" />
            </div>
          )}
          {result && result.courier === "Pathao" && (
            <div className="space-y-4 break-words">
              <p>
                <strong>Area/Thana:</strong> {result.thana ?? result.area}
                {result.thana && result.area !== result.thana ? ` (${result.area})` : ""}
              </p>
              <div className={cn("rounded-xl border px-4 py-3", STATUS.Pathao.box)}>
                <p className="font-display text-2xl font-bold">
                  Courier: <span className="font-bold text-pathao">Pathao</span>
                </p>
              </div>
              <p>
                <strong>Reason:</strong> {PATHAO_REASON}
              </p>
            </div>
          )}
          {result && result.courier !== "Pathao" && (
            <div className="space-y-4 break-words">
              {(() => {
                const st = STATUS[result.courier];
                return (
                  <div className={cn("space-y-1.5 rounded-xl border px-4 py-3", st.box)}>
                    <p className={cn("flex items-center gap-2 text-sm font-semibold uppercase tracking-wide", st.text)}>
                      <CircleCheck className="size-4" />
                      {st.status}
                    </p>
                    <p className={cn("font-display text-2xl font-bold", st.text)}>{st.name}</p>
                    <p className="font-medium">{st.message}</p>
                  </div>
                );
              })()}
              <p>
                <strong>Detected Thana:</strong> {result.thana ?? result.area}
                {result.thana && result.area !== result.thana ? ` (${result.area})` : ""}
              </p>
              <p>
                <strong>Reason:</strong> {result.reason}
              </p>

              {thanas.length > 0 && (
                <div className="space-y-3 rounded-xl border border-tone-green/40 bg-tone-green/10 p-4">
                  <p className="font-semibold">
                    ব্যাখ্যা: এই এলাকা {thanas.map((z) => `${z.bn} থানা`).join(" ও ")}-এর আওতাভুক্ত, যা HIAN Select-এর
                    নির্ধারিত ১৯টি থানার অন্তর্ভুক্ত।
                  </p>
                  {thanas.map((z) => (
                    <div key={z.en}>
                      <h4 className="font-semibold">{z.bn} থানা-এর আওতাভুক্ত এলাকাসমূহ:</h4>
                      <p className="text-sm text-muted-foreground">{z.subAreas.map((s) => s.bn).join(", ")}</p>
                    </div>
                  ))}
                </div>
              )}

            </div>
          )}
          {result && (
            <div className="mt-4 space-y-4 break-words">
              <p className="text-sm text-muted-foreground">
                <strong>যাচাইকৃত ঠিকানা:</strong> {q}
              </p>
              {result.sources.length > 0 && (
                <div className="space-y-2 border-t border-border pt-3">
                  <h4 className="text-sm font-semibold">তথ্যসূত্র</h4>
                  {result.sources.map((s, i) => (
                    <a
                      key={`${s.url}-${i}`}
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-start gap-2 break-all text-sm text-primary underline"
                    >
                      <ExternalLink className="mt-1 size-3 shrink-0" />
                      {s.title}
                    </a>
                  ))}
                </div>
              )}

              <div className="space-y-2 border-t border-border pt-3">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowMap((v) => !v)}>
                  <MapPin />
                  {showMap ? "ম্যাপ লুকান" : "ম্যাপে দেখুন"}
                </Button>
                {showMap && (
                  <iframe
                    title="ঠিকানার ম্যাপ"
                    className="h-64 w-full rounded-xl border border-border"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    src={`https://maps.google.com/maps?q=${encodeURIComponent(`${checked}, Bangladesh`)}&z=14&output=embed`}
                  />
                )}
              </div>

              <div className="space-y-2 border-t border-border pt-3">
                <h4 className="text-sm font-semibold">Google সার্চ রেফারেন্স</h4>
                <div className="flex flex-wrap gap-2">
                  {[
                    { t: `${q} কোন থানা`, q: `${q} কোন থানা` },
                    { t: `${result.thana ?? result.area} থানা এলাকা`, q: `${result.thana ?? result.area} থানা এলাকাসমূহ` },
                    {
                      t: `${q} police station`,
                      q: result.courier === "Hian Courier" ? `${q} Dhaka police station` : `${q} police station Bangladesh`,
                    },
                  ].map((s) => (
                    <a
                      key={s.q}
                      href={`https://www.google.com/search?q=${encodeURIComponent(s.q)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex max-w-full items-center gap-1 truncate rounded-full border border-border bg-background px-3 py-1 text-sm text-primary hover:bg-accent"
                    >
                      <ExternalLink className="size-3 shrink-0" />
                      {s.t}
                    </a>
                  ))}
                </div>
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(
                      result.courier === "Pathao"
                        ? `Area/Thana: ${result.thana ?? result.area}\nCourier: Pathao\nReason: ${PATHAO_REASON}`
                        : `Thana: ${result.thana ?? result.area}\nCourier: ${STATUS[result.courier].name}\nReason: ${result.reason}`,
                    );
                    setCopied(true);
                  } catch {
                    setError("কপি করা যায়নি।");
                  }
                }}
              >
                {copied ? <Check /> : <Copy />}
                {copied ? "কপি হয়েছে" : "কপি করুন"}
              </Button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
