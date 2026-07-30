"use client";
import { useMemo, useState } from "react";
import Image from "next/image";
import { AlertTriangle, CheckCircle2, ChevronDown, CircleHelp, ExternalLink, Monitor, Smartphone, XCircle } from "lucide-react";
import { Badge, Card } from "./ui";
import { StartAudit } from "./start-audit";

type Check = { check_key?: string; key?: string; category: string; title: string; description?: string; status: string; priority: string; evidence: Array<{ label: string; value: string }>; recommendation: string; weight: number };
const config: Record<string, { icon: typeof CheckCircle2; tone: "success"|"danger"|"warning"|"neutral"; label: string }> = {
  passed: { icon: CheckCircle2, tone: "success", label: "Passed" }, failed: { icon: XCircle, tone: "danger", label: "Failed" },
  warning: { icon: AlertTriangle, tone: "warning", label: "Warning" }, manual_verification: { icon: CircleHelp, tone: "neutral", label: "Manual" },
  unable_to_verify: { icon: CircleHelp, tone: "neutral", label: "Unavailable" }, not_applicable: { icon: CircleHelp, tone: "neutral", label: "Not applicable" }
};
const filters = [["all","All"],["failed","Failed"],["warning","Warnings"],["passed","Passed"],["manual","Manual"]] as const;
const priorityOrder: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };
export function Report({ run, checks, websiteId, artifacts }: { run: { overall_score: number; readiness_label: string; created_at: string }; checks: Check[]; websiteId: string; artifacts: Record<string,string> }) {
  const [filter, setFilter] = useState("all");
  const shown = useMemo(() => checks
    .filter((check) => filter === "all" || (filter === "manual" ? ["manual_verification","unable_to_verify"].includes(check.status) : check.status === filter))
    .sort((a,b) => (priorityOrder[a.priority] ?? 9) - (priorityOrder[b.priority] ?? 9)), [checks, filter]);
  const category = (name: string) => {
    const values = checks.filter((check) => check.category === name && ["passed","failed","warning"].includes(check.status));
    const available = values.reduce((sum, item) => sum + item.weight, 0);
    const earned = values.reduce((sum, item) => sum + (item.status === "passed" ? item.weight : item.status === "warning" ? item.weight / 2 : 0), 0);
    return available ? Math.round(earned / available * 100) : 0;
  };
  return <div className="mx-auto max-w-6xl px-5 py-10">
    <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end"><div><p className="text-sm font-extrabold uppercase tracking-[.16em] text-[var(--orange)]">Website audit report</p><h1 className="mt-2 text-4xl font-black text-[var(--navy)]">Your online presence, clearly scored.</h1><p className="mt-2 text-sm text-slate-500">Audit completed {new Date(run.created_at).toLocaleDateString("en-US", { dateStyle: "long" })}</p></div><StartAudit websiteId={websiteId}/></div>
    <div className="mt-8 grid gap-5 lg:grid-cols-[1.1fr_1.9fr]">
      <Card className="flex items-center gap-6 p-7"><div className="grid size-32 shrink-0 place-items-center rounded-full border-[11px] border-emerald-500"><span className="text-center"><strong className="block text-4xl font-black text-[var(--navy)]">{run.overall_score}</strong><span className="text-xs font-bold text-slate-400">out of 100</span></span></div><div><Badge tone="success">{run.readiness_label}</Badge><p className="mt-3 leading-6 text-slate-600">Your foundation is solid. Address the critical items first to build stronger customer trust.</p></div></Card>
      <div className="grid gap-4 sm:grid-cols-3">{([["technical","Technical"],["business","Business details"],["quality","Experience"]] as const).map(([key,label]) => <Card key={key} className="p-6"><p className="text-xs font-extrabold uppercase tracking-[.12em] text-slate-400">{label}</p><p className="mt-3 text-4xl font-black text-[var(--navy)]">{category(key)}<span className="text-base text-slate-400">%</span></p><div className="mt-4 h-2 rounded-full bg-slate-100"><div className="h-full rounded-full bg-[var(--blue)]" style={{ width:`${category(key)}%` }}/></div></Card>)}</div>
    </div>
    <section className="mt-8"><div className="mb-4 flex items-end justify-between"><div><h2 className="text-2xl font-black text-[var(--navy)]">Homepage previews</h2><p className="mt-1 text-sm text-slate-500">What the audit browser captured.</p></div></div><div className="grid gap-5 md:grid-cols-[1.7fr_.7fr]">
      <Screenshot title="Desktop" icon={Monitor} src={artifacts.desktop_screenshot}/><Screenshot title="Mobile" icon={Smartphone} src={artifacts.mobile_screenshot} mobile/>
    </div></section>
    <section className="mt-10"><div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><h2 className="text-2xl font-black text-[var(--navy)]">Audit checks</h2><p className="mt-1 text-sm text-slate-500">{checks.length} checks with saved evidence and recommended fixes.</p></div><div className="flex max-w-full gap-2 overflow-x-auto pb-1">{filters.map(([value,label]) => <button key={value} onClick={() => setFilter(value)} className={`rounded-lg px-3 py-2 text-sm font-extrabold ${filter === value ? "bg-[var(--navy)] text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"}`}>{label}<span className="ml-1.5 opacity-60">{value === "all" ? checks.length : checks.filter((check) => value === "manual" ? ["manual_verification","unable_to_verify"].includes(check.status) : check.status === value).length}</span></button>)}</div></div>
      <div className="mt-5 grid gap-3">{shown.map((check) => <CheckItem key={check.check_key ?? check.key} check={check}/>)}</div>
    </section>
  </div>;
}
function Screenshot({ title, icon: Icon, src, mobile = false }: { title:string; icon:typeof Monitor; src: string | undefined; mobile?:boolean }) {
  return <Card className="overflow-hidden"><div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3 text-sm font-extrabold text-slate-700"><Icon size={17}/>{title}</div><div className={`grid min-h-56 place-items-center bg-slate-100 p-5 ${mobile ? "px-16" : ""}`}>{src ? <Image unoptimized src={src} width={mobile ? 390 : 1440} height={mobile ? 844 : 900} alt={`${title} homepage screenshot`} className={`max-h-80 w-full rounded-lg border bg-white object-cover object-top shadow-md ${mobile ? "max-w-40" : ""}`}/> : <div className={`h-52 w-full rounded-lg border bg-white p-4 shadow-md ${mobile ? "max-w-40" : ""}`}><div className="h-4 w-2/3 rounded bg-[var(--navy)]"/><div className="mt-5 h-20 rounded bg-orange-100"/><div className="mt-3 h-2 w-full rounded bg-slate-200"/><div className="mt-2 h-2 w-4/5 rounded bg-slate-200"/><p className="mt-6 text-center text-xs font-bold text-slate-400">Demo screenshot preview</p></div>}</div></Card>;
}
function CheckItem({ check }: { check: Check }) {
  const item = config[check.status] ?? config.unable_to_verify!; const Icon = item.icon;
  return <details className={`group rounded-2xl border bg-white ${check.status === "failed" && check.priority === "critical" ? "border-red-300 ring-2 ring-red-50" : "border-slate-200"}`}><summary className="flex cursor-pointer list-none items-center gap-4 p-5"><span className={`grid size-10 shrink-0 place-items-center rounded-xl ${check.status === "passed" ? "bg-emerald-50 text-emerald-700" : check.status === "failed" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700"}`}><Icon size={21}/></span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="font-black text-slate-900">{check.title}</h3>{check.priority === "critical" && <Badge tone="danger">Critical</Badge>}</div><p className="mt-1 truncate text-sm text-slate-500">{check.evidence[0]?.value ?? "Open to review evidence"}</p></div><Badge tone={item.tone}>{item.label}</Badge><ChevronDown className="text-slate-400 transition group-open:rotate-180" size={20}/></summary><div className="grid gap-5 border-t border-slate-100 px-5 py-6 md:grid-cols-2"><div><h4 className="text-xs font-extrabold uppercase tracking-[.12em] text-slate-400">Saved evidence</h4><div className="mt-3 grid gap-2">{check.evidence.map((evidence,index) => <div key={index} className="rounded-xl bg-slate-50 p-4"><p className="text-xs font-bold text-slate-500">{evidence.label}</p><p className="mt-1 break-words text-sm leading-6 text-slate-700">{evidence.value}</p></div>)}</div></div><div><h4 className="text-xs font-extrabold uppercase tracking-[.12em] text-[var(--orange)]">Recommended fix</h4><p className="mt-3 rounded-xl border border-orange-100 bg-orange-50 p-4 text-sm font-semibold leading-6 text-slate-700">{check.recommendation}</p><p className="mt-3 flex items-center gap-1 text-xs font-bold capitalize text-slate-400"><ExternalLink size={13}/> {check.priority} priority</p></div></div></details>;
}
