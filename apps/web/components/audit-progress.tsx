"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, LoaderCircle } from "lucide-react";
import { Badge, Card } from "./ui";
const steps = ["queued", "crawling", "analyzing", "scoring", "completed"];
export function AuditProgress({ auditId, initial }: { auditId: string; initial: { status: string; current_step?: string; pages_crawled?: number; user_safe_error?: string } }) {
  const [run, setRun] = useState(initial); const router = useRouter();
  useEffect(() => {
    if (["completed", "failed"].includes(run.status)) return;
    const timer = setInterval(async () => {
      const response = await fetch(`/api/audits/${auditId}`, { cache: "no-store" });
      if (response.ok) {
        const next = await response.json() as typeof run; setRun(next);
        if (next.status === "completed") router.refresh();
      }
    }, 2500);
    return () => clearInterval(timer);
  }, [auditId, router, run.status]);
  const current = steps.indexOf(run.status);
  return <div className="mx-auto max-w-3xl px-5 py-16 text-center">
    <Badge tone={run.status === "failed" ? "danger" : "info"}>{run.status.replaceAll("_", " ")}</Badge>
    <h1 className="mt-5 text-4xl font-black text-[var(--navy)]">{run.status === "failed" ? "The audit needs another try" : "Your website audit is underway"}</h1>
    <p className="mx-auto mt-3 max-w-xl leading-7 text-slate-600">{run.status === "failed" ? run.user_safe_error : "You can safely leave this page. Your progress and report will be here when you return."}</p>
    <Card className="mt-10 p-6 text-left sm:p-8"><div className="grid gap-3">{steps.slice(0, -1).map((step, index) => <div key={step} className={`flex items-center gap-4 rounded-xl p-4 ${index === current ? "bg-blue-50" : ""}`}><span className={`grid size-10 place-items-center rounded-full ${index < current ? "bg-emerald-500 text-white" : index === current ? "bg-[var(--blue)] text-white" : "bg-slate-100 text-slate-400"}`}>{index < current ? <Check size={19}/> : index === current ? <LoaderCircle size={19} className="animate-spin"/> : index + 1}</span><div><p className="font-extrabold capitalize text-slate-900">{step}</p>{index === current && <p className="mt-1 text-sm text-slate-600">{run.current_step ?? "Working through this step…"}</p>}</div></div>)}</div><div className="mt-6 border-t border-slate-100 pt-5 text-sm font-semibold text-slate-500">{run.pages_crawled ?? 0} pages saved so far</div></Card>
  </div>;
}
