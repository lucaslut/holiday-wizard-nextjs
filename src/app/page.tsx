'use client';
import React, { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

const fmt = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const daysInclusive = (a: Date, b: Date) => Math.round((+b - +a) / 86400000) + 1;

const ZRH_2025: Record<string, string> = {
  "2025-01-01": "New Year's Day",
  "2025-01-02": "Berchtold's Day",
  "2025-04-18": "Good Friday",
  "2025-04-21": "Easter Monday",
  "2025-05-01": "Labour Day",
  "2025-05-29": "Ascension Day",
  "2025-06-09": "Whit Monday",
  "2025-08-01": "Swiss National Day",
  "2025-12-25": "Christmas Day",
  "2025-12-26": "St Stephen's Day",
};

function buildWindows(year: number) {
  const start = new Date(year, 0, 1);
  const end = new Date(year, 11, 31);
  const hol = new Map(Object.entries(ZRH_2025).map(([k, v]) => [k, v]));
  const windows: { start: Date; end: Date; pto: number; note: string }[] = [];

  for (let d = new Date(start); d <= end; d = addDays(d, 1)) {
    if (d.getDay() === 5) {
      const s = new Date(d);
      const e = addDays(d, 2);
      windows.push({ start: s, end: e, pto: 0, note: "Weekend" });
      const mon = addDays(d, 3);
      const friHol = hol.get(fmt(d));
      const monHol = hol.get(fmt(mon));
      if (friHol) windows.push({ start: new Date(d), end: e, pto: 0, note: `${friHol} long weekend` });
      if (monHol) windows.push({ start: new Date(d), end: mon, pto: 0, note: `Weekend + ${monHol}` });
    }
  }
  for (const [iso, name] of hol.entries()) {
    const hd = new Date(iso);
    const wd = hd.getDay();
    if (wd === 4) {
      windows.push({ start: new Date(hd), end: addDays(hd, 3), pto: 1, note: `${name} + Bridge (Fri)` });
    } else if (wd === 2) {
      windows.push({ start: addDays(hd, -3), end: new Date(hd), pto: 1, note: `Bridge (Mon) + ${name}` });
    } else if (wd === 3) {
      windows.push({ start: addDays(hd, -1), end: addDays(hd, 3), pto: 2, note: `${name} + Bridges (Tue/Thu)` });
    }
  }
  const key = (w: { start: Date; end: Date; pto: number; note: string }) => `${fmt(w.start)}_${fmt(w.end)}_${w.pto}_${w.note}`;
  const map = new Map<string, (typeof windows)[number]>();
  for (const w of windows) map.set(key(w), w);
  return Array.from(map.values()).sort((a, b) => +a.start - +b.start);
}

function weatherScore(monthIdx: number) {
  const m = monthIdx + 1;
  if ([4, 5, 6, 9, 10].includes(m)) return 9;
  if ([3, 11].includes(m)) return 7;
  if ([7, 8, 12, 1, 2].includes(m)) return 5;
  return 6;
}
function holidayScore(note: string, pto: number) {
  const hasHoliday = /(Weekend \+|long weekend|Bridge)/i.test(note);
  if (hasHoliday && pto === 0) return 9;
  if (hasHoliday && pto === 1) return 8;
  if (hasHoliday && pto === 2) return 7;
  return 6;
}
function totalScore(monthIdx: number, note: string, pto: number) {
  const w = weatherScore(monthIdx);
  const h = holidayScore(note, pto);
  return Math.round((0.6 * w + 0.4 * h) * 10) / 10;
}

type DestinationInput = { id: string; name: string; desiredDays: number; months?: number[]; };

const StepShell: React.FC<{ title: string; children: React.ReactNode; onNext?: () => void; onBack?: () => void; nextLabel?: string; backLabel?: string; canNext?: boolean; }> = ({ title, children, onNext, onBack, nextLabel = "Next", backLabel = "Back", canNext = true }) => (
  <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} className="mx-auto max-w-3xl">
    <div className="bg-white/70 backdrop-blur rounded-3xl shadow-xl ring-1 ring-black/5 p-6 md:p-8">
      <h2 className="text-2xl md:text-3xl font-semibold tracking-tight mb-4">{title}</h2>
      <div>{children}</div>
      <div className="mt-6 flex items-center justify-between">
        <button onClick={onBack} className={`px-4 py-2 rounded-xl transition ${onBack ? "opacity-100" : "opacity-0 pointer-events-none"} bg-gray-100 hover:bg-gray-200`}>{backLabel}</button>
        <button onClick={onNext} disabled={!canNext} className={`px-4 py-2 rounded-xl text-white transition ${canNext ? "bg-black hover:bg-gray-800" : "bg-gray-400"}`}>{nextLabel}</button>
      </div>
    </div>
  </motion.div>
);

const MonthChips: React.FC<{ selected: number[]; onChange: (v: number[]) => void; }> = ({ selected, onChange }) => {
  const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  return (
    <div className="flex flex-wrap gap-2">
      {months.map((m, i) => {
        const active = selected.includes(i);
        return (
          <button key={m} onClick={() => onChange(active ? selected.filter(x => x !== i) : [...selected, i])}
            className={`px-3 py-1 rounded-full text-sm border ${active ? "bg-black text-white border-black" : "bg-white hover:bg-gray-50 border-gray-300"}`}>
            {m}
          </button>
        );
      })}
    </div>
  );
};

export default function Page() {
  const [step, setStep] = useState(0);
  const [year, setYear] = useState<number>(2025);
  const [pto, setPto] = useState<number>(20);
  const [destName, setDestName] = useState("");
  const [destinations, setDestinations] = useState<DestinationInput[]>([]);

  const windows = useMemo(() => buildWindows(year), [year]);

  const proposals = useMemo(() => {
    return destinations.map(dest => {
      let best: any = null;
      for (const w of windows) {
        const dur = daysInclusive(w.start, w.end);
        if (Math.abs(dur - dest.desiredDays) > 1) continue;
        if (dest.months && dest.months.length > 0 && !dest.months.includes(w.start.getMonth())) continue;
        const s = totalScore(w.start.getMonth(), w.note, w.pto);
        if (!best || s > best.score) {
          best = { score: s, weather: weatherScore(w.start.getMonth()), holiday: holidayScore(w.note, w.pto), start: w.start, end: w.end, pto: w.pto, note: w.note };
        }
      }
      return { dest, best };
    });
  }, [destinations, windows]);

  function downloadIcs(name: string, s: Date, e: Date, ptoCount: number, note: string, score: number) {
    const dt = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, "");
    const ics = [
      "BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//HolidayWizard//EN",
      "BEGIN:VEVENT",
      `UID:${Date.now()}-${name.replace(/\s+/g,'_')}@holidaywizard`,
      `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').replace(/\..+/, 'Z')}`,
      `DTSTART;VALUE=DATE:${dt(s)}`,
      `DTEND;VALUE=DATE:${dt(addDays(e,1))}`,
      `SUMMARY:${name} trip`,
      `DESCRIPTION:PTO ${ptoCount} | ${note} | Score ${score}`,
      "END:VEVENT","END:VCALENDAR"
    ].join("\n");
    const blob = new Blob([ics], { type: "text/calendar" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `trip_${name}_${fmt(s)}.ics`; a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-neutral-50 to-neutral-200 p-4 md:p-10">
      <div className="mx-auto max-w-4xl mb-8">
        <h1 className="text-3xl md:text-5xl font-semibold tracking-tight">Holiday Calculator — Wizard</h1>
        <p className="text-neutral-600 mt-2">Single-card flow. Answer a few sleek questions → get one best date per destination with transparent scores.</p>
      </div>

      <div className="mb-6 flex items-center gap-2 text-sm text-neutral-700">
        <span className={`inline-flex items-center justify-center w-7 h-7 rounded-full ${step>=0?"bg-black text-white":"bg-neutral-300"}`}>1</span>
        <span>Destinations</span>
        <span className="opacity-50">—</span>
        <span className={`inline-flex items-center justify-center w-7 h-7 rounded-full ${step>=1?"bg-black text-white":"bg-neutral-300"}`}>2</span>
        <span>Lengths & Months</span>
        <span className="opacity-50">—</span>
        <span className={`inline-flex items-center justify-center w-7 h-7 rounded-full ${step>=2?"bg-black text-white":"bg-neutral-300"}`}>3</span>
        <span>Year & PTO</span>
        <span className="opacity-50">—</span>
        <span className={`inline-flex items-center justify-center w-7 h-7 rounded-full ${step>=3?"bg-black text-white":"bg-neutral-300"}`}>4</span>
        <span>Proposal</span>
      </div>

      <AnimatePresence mode="wait">
        {step === 0 && (
          <StepShell title="Where do you want to go? (Add destinations)" onNext={() => setStep(1)} canNext={destinations.length>0}>
            <div className="space-y-4">
              <div className="flex gap-2">
                <input value={destName} onChange={(e)=>setDestName(e.target.value)} placeholder="e.g., Lisbon, Vienna, Sicily, Tokyo" className="flex-1 rounded-xl border px-4 py-3 bg-white/50"/>
                <button onClick={()=>{ if(!destName.trim()) return; setDestinations([...destinations, { id: crypto.randomUUID(), name: destName.trim(), desiredDays: 3 }]); setDestName(""); }} className="px-4 py-3 rounded-xl bg-black text-white">Add</button>
              </div>
              {destinations.length>0 && (
                <div className="flex flex-wrap gap-2">
                  {destinations.map(d => (
                    <span key={d.id} className="inline-flex items-center gap-2 bg-white border rounded-full px-3 py-1">
                      <span className="font-medium">{d.name}</span>
                      <button className="text-neutral-500 hover:text-black" onClick={()=>setDestinations(destinations.filter(x=>x.id!==d.id))}>✕</button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </StepShell>
        )}

        {step === 1 && (
          <StepShell title="For each destination, set desired trip length and (optionally) months" onNext={() => setStep(2)} onBack={() => setStep(0)}>
            <div className="grid gap-4">
              {destinations.map(d => (
                <div key={d.id} className="rounded-2xl border bg-white/70 p-4">
                  <div className="flex items-center justify-between flex-wrap gap-3">
                    <div>
                      <div className="text-lg font-semibold">{d.name}</div>
                      <div className="text-sm text-neutral-600">Ideal length (days): {d.desiredDays}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button onClick={()=>setDestinations(destinations.filter(x=>x.id!==d.id))} className="px-3 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700">Remove</button>
                    </div>
                  </div>
                  <input type="range" min={2} max={14} value={d.desiredDays} onChange={(e)=>{
                    const v = parseInt(e.target.value,10); setDestinations(destinations.map(x=>x.id===d.id?{...x, desiredDays:v}:x));
                  }} className="w-full mt-4" />
                  <div className="mt-4">
                    <div className="text-sm font-medium mb-2">Preferred months (optional)</div>
                    <MonthChips selected={d.months ?? []} onChange={(arr)=>setDestinations(destinations.map(x=>x.id===d.id?{...x, months:arr}:x))} />
                  </div>
                </div>
              ))}
            </div>
          </StepShell>
        )}

        {step === 2 && (
          <StepShell title="Year & PTO settings" onNext={() => setStep(3)} onBack={() => setStep(1)}>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border bg-white/70 p-4">
                <label className="block text-sm font-medium mb-2">Year</label>
                <input type="number" value={year} min={2025} max={2100} onChange={(e)=>setYear(parseInt(e.target.value,10)||2025)} className="w-full rounded-xl border px-4 py-2"/>
                <p className="text-xs text-neutral-600 mt-2">Windows are generated for Zurich public holidays of the selected year.</p>
              </div>
              <div className="rounded-2xl border bg-white/70 p-4">
                <label className="block text-sm font-medium mb-2">Available PTO days</label>
                <input type="number" value={pto} min={0} max={60} onChange={(e)=>setPto(parseInt(e.target.value,10)||0)} className="w-full rounded-xl border px-4 py-2"/>
                <p className="text-xs text-neutral-600 mt-2">We favor windows using holidays and fewer PTO bridge days.</p>
              </div>
            </div>
          </StepShell>
        )}

        {step === 3 && (
          <StepShell title="Your proposal" onBack={() => setStep(2)} nextLabel="Restart" onNext={()=>{ setStep(0); setDestinations([]); }}>
            <div className="grid gap-4">
              {proposals.map(({ dest, best }) => (
                <div key={dest.id} className="rounded-2xl border bg-white p-5">
                  <div className="flex items-start justify-between gap-4 flex-wrap">
                    <div>
                      <div className="text-xl font-semibold">{dest.name}</div>
                      {best ? (
                        <>
                          <div className="text-sm text-neutral-700 mt-1">{fmt(best.start)} → {fmt(best.end)} • {daysInclusive(best.start, best.end)} days • PTO {best.pto}</div>
                          <div className="text-sm text-neutral-500">{best.note}</div>
                        </>
                      ) : (
                        <div className="text-sm text-neutral-500 mt-1">No great windows match your desired length. Try loosening months or length.</div>
                      )}
                    </div>
                    {best && (
                      <button onClick={()=>downloadIcs(dest.name, best.start, best.end, best.pto, best.note, best.score)} className="px-4 py-2 rounded-xl bg-black text-white">Add to Calendar (ICS)</button>
                    )}
                  </div>
                  {best && (
                    <div className="mt-4 grid md:grid-cols-3 gap-4">
                      <ScoreBar label="Total score" value={best.score} />
                      <ScoreBar label="Weather" value={best.weather} />
                      <ScoreBar label="Holiday fit" value={best.holiday} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </StepShell>
        )}
      </AnimatePresence>

      <footer className="mt-10 text-center text-xs text-neutral-500">
        Scores = 60% weather comfort + 40% holiday compatibility. One best date per destination.
      </footer>
    </div>
  );
}

const ScoreBar: React.FC<{ label: string; value: number }> = ({ label, value }) => {
  const pct = Math.max(0, Math.min(100, Math.round((value / 10) * 100)));
  return (
    <div className="bg-neutral-50 border rounded-xl p-3">
      <div className="text-sm font-medium mb-2">{label} · <span className="tabular-nums">{value.toFixed(1)}/10</span></div>
      <div className="h-2 rounded bg-neutral-200 overflow-hidden">
        <div className="h-full bg-black" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
};
