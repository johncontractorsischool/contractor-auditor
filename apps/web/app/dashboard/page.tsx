import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, Building2, Calendar, Globe2, History } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { Badge, Card } from "@/components/ui";
import { demoBusiness, demoRuns } from "@/lib/demo";
import { isDemo, serverSupabase } from "@/lib/supabase";
import { StartAudit } from "@/components/start-audit";

async function data() {
  if (isDemo()) return { business: demoBusiness, runs: demoRuns };
  const supabase = await serverSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { business: null, runs: [] };
  const { data: business } = await supabase.from("businesses").select("*, websites(id,url)").eq("user_id", auth.user.id).order("created_at").limit(1).maybeSingle();
  if (!business) return { business: null, runs: [] };
  const website = business.websites?.[0];
  const { data: runs } = website ? await supabase.from("audit_runs").select("*").eq("website_id", website.id).order("created_at", { ascending: false }).limit(10) : { data: [] };
  return { business: { ...business, website }, runs: runs ?? [] };
}
export default async function Dashboard() {
  const { business, runs } = await data();
  if (!business) return <main><SiteHeader app/><div className="mx-auto max-w-4xl px-5 py-20 text-center"><h1 className="text-4xl font-black text-[var(--navy)]">Set up your business first</h1><Link className="mt-6 inline-block font-bold text-[var(--orange)]" href="/setup">Add business details →</Link></div></main>;
  const latest = runs[0]; const previous = runs[1]; const change = (latest?.overall_score ?? 0) - (previous?.overall_score ?? 0);
  return <main className="min-h-screen"><SiteHeader app/><div className="mx-auto max-w-6xl px-5 py-10">
    <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end"><div><p className="text-sm font-extrabold uppercase tracking-[.16em] text-[var(--orange)]">Your audit workspace</p><h1 className="mt-2 text-4xl font-black text-[var(--navy)]">Good morning, contractor.</h1><p className="mt-2 text-slate-600">Here’s how your online presence is shaping up.</p></div><StartAudit websiteId={business.website.id}/></div>
    <div className="mt-9 grid gap-5 lg:grid-cols-[1.2fr_.8fr_.8fr]">
      <Card className="p-6"><div className="flex items-start justify-between"><div><span className="grid size-10 place-items-center rounded-xl bg-blue-50 text-[var(--blue)]"><Building2/></span><h2 className="mt-4 text-xl font-black text-[var(--navy)]">{business.business_name}</h2><p className="mt-1 text-sm text-slate-500">CSLB #{business.cslb_number}</p></div><Badge tone="success">Profile complete</Badge></div><div className="mt-6 border-t border-slate-100 pt-5 text-sm"><p className="flex gap-2 text-slate-600"><Globe2 size={17}/>{business.website.url}</p><p className="mt-3 font-bold text-[var(--blue)]">{business.service_areas.join(" · ")}</p></div></Card>
      <Card className="p-6"><p className="text-xs font-extrabold uppercase tracking-[.15em] text-slate-400">Latest score</p><div className="mt-3 flex items-end gap-3"><span className="text-6xl font-black text-[var(--navy)]">{latest?.overall_score ?? "—"}</span><span className="pb-2 text-slate-400">/ 100</span></div><Badge tone="success">{latest?.readiness_label ?? "No audit yet"}</Badge>{previous && <p className={`mt-4 flex items-center gap-1 text-sm font-bold ${change >= 0 ? "text-emerald-700" : "text-red-700"}`}>{change >= 0 ? <ArrowUpRight size={17}/> : <ArrowDownRight size={17}/>}{Math.abs(change)} points since last audit</p>}</Card>
      <Card className="p-6"><p className="text-xs font-extrabold uppercase tracking-[.15em] text-slate-400">Latest audit</p><div className="mt-5"><Badge tone={latest?.status === "completed" ? "success" : "info"}>{latest?.status ?? "Not started"}</Badge><p className="mt-4 text-lg font-black text-[var(--navy)]">{latest?.pages_crawled ?? 0} pages reviewed</p><p className="mt-2 flex gap-2 text-sm text-slate-500"><Calendar size={16}/>{latest ? new Date(latest.created_at).toLocaleDateString("en-US", { dateStyle: "medium" }) : "Run your first audit"}</p>{latest && <Link href={`/audits/${latest.id}`} className="mt-5 inline-block text-sm font-extrabold text-[var(--orange)]">View full report →</Link>}</div></Card>
    </div>
    <Card className="mt-6 overflow-hidden"><div className="flex items-center gap-3 border-b border-slate-200 p-6"><History className="text-[var(--blue)]"/><div><h2 className="text-xl font-black text-[var(--navy)]">Audit history</h2><p className="text-sm text-slate-500">Track improvement over time.</p></div></div><div className="divide-y divide-slate-100">{runs.map((run) => <Link href={`/audits/${run.id}`} key={run.id} className="grid grid-cols-[1fr_auto] items-center gap-4 p-5 transition hover:bg-slate-50 sm:grid-cols-[1fr_1fr_1fr_auto]"><div><p className="font-extrabold text-slate-900">{new Date(run.created_at).toLocaleDateString("en-US", { dateStyle: "medium" })}</p><p className="text-xs text-slate-500">Website audit</p></div><Badge tone={run.status === "completed" ? "success" : "info"}>{run.status}</Badge><p className="hidden text-sm font-bold text-slate-600 sm:block">{run.pages_crawled} pages</p><p className="text-2xl font-black text-[var(--navy)]">{run.overall_score ?? "—"}</p></Link>)}</div></Card>
  </div></main>;
}
