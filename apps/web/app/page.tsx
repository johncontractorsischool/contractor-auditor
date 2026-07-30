import { ArrowRight, BadgeCheck, ClipboardCheck, FileSearch, Gauge, ShieldCheck, Wrench } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { ButtonLink, Card } from "@/components/ui";

const checks = [
  ["License details", "CSLB number, business name and contact information"],
  ["Customer readiness", "Services, service areas and quote requests"],
  ["Technical quality", "HTTPS, mobile layout, links and page metadata"]
];
export default function Landing() {
  return <main className="min-h-screen bg-white">
    <SiteHeader />
    <section className="relative overflow-hidden bg-[var(--cream)]">
      <div className="absolute inset-0 opacity-35 [background-image:linear-gradient(#d8d2c6_1px,transparent_1px),linear-gradient(90deg,#d8d2c6_1px,transparent_1px)] [background-size:42px_42px]" />
      <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-5 py-20 lg:grid-cols-[1.08fr_.92fr] lg:py-28">
        <div>
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-orange-200 bg-orange-50 px-3 py-1.5 text-xs font-extrabold uppercase tracking-[.12em] text-[var(--orange-dark)]"><BadgeCheck size={16}/> Built for California contractors</div>
          <h1 className="max-w-3xl text-5xl font-black leading-[1.02] text-[var(--navy)] sm:text-6xl">Know if your website is ready to win trust.</h1>
          <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-600">Get a clear, evidence-backed audit of the details customers look for—from your CSLB number and service areas to mobile usability and working contact links.</p>
          <div className="mt-8 flex flex-wrap items-center gap-4"><ButtonLink href="/setup" className="gap-2 px-6">Run my website audit <ArrowRight size={18}/></ButtonLink><span className="text-sm font-semibold text-slate-500">No technical knowledge required</span></div>
          <div className="mt-9 flex flex-wrap gap-x-6 gap-y-2 text-sm font-bold text-slate-700"><span className="flex gap-2"><ShieldCheck size={18} className="text-emerald-600"/> Safe, read-only crawl</span><span className="flex gap-2"><ClipboardCheck size={18} className="text-emerald-600"/> Exact fixes, not vague advice</span></div>
        </div>
        <Card className="relative p-6 sm:p-8">
          <div className="flex items-start justify-between"><div><p className="text-xs font-extrabold uppercase tracking-[.16em] text-slate-400">Example readiness score</p><p className="mt-2 text-2xl font-black text-[var(--navy)]">Customer Ready</p></div><div className="grid size-24 place-items-center rounded-full border-[9px] border-emerald-500 bg-white text-3xl font-black text-[var(--navy)]">82</div></div>
          <div className="my-7 h-px bg-slate-200"/>
          <div className="grid gap-4">{checks.map(([title, detail], i) => <div key={title} className="flex gap-4"><span className={`grid size-9 shrink-0 place-items-center rounded-lg ${i === 1 ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"}`}>{i === 1 ? "!" : "✓"}</span><div><h3 className="font-extrabold text-slate-900">{title}</h3><p className="mt-1 text-sm leading-5 text-slate-500">{detail}</p></div></div>)}</div>
          <div className="mt-7 rounded-xl bg-slate-50 p-4 text-sm font-semibold text-slate-600"><span className="text-[var(--orange)]">Next priority:</span> Add your license number to the site footer.</div>
        </Card>
      </div>
    </section>
    <section className="mx-auto max-w-6xl px-5 py-20">
      <div className="mx-auto max-w-2xl text-center"><p className="text-sm font-extrabold uppercase tracking-[.18em] text-[var(--orange)]">A practical path forward</p><h2 className="mt-3 text-4xl font-black text-[var(--navy)]">From website URL to action plan</h2><p className="mt-4 text-slate-600">We inspect what customers can actually see and turn it into a prioritized checklist.</p></div>
      <div className="mt-12 grid gap-5 md:grid-cols-3">{[
        [FileSearch, "1. We inspect", "Up to 20 important pages, desktop and mobile—without submitting forms."],
        [Gauge, "2. We score", "Every applicable check contributes to a transparent 0–100 readiness score."],
        [Wrench, "3. You improve", "See the evidence, why each item matters, and the exact correction to make."]
      ].map(([Icon, title, text]) => { const C = Icon as typeof FileSearch; return <Card key={String(title)} className="p-7"><span className="grid size-12 place-items-center rounded-xl bg-blue-50 text-[var(--blue)]"><C/></span><h3 className="mt-5 text-xl font-black text-[var(--navy)]">{String(title)}</h3><p className="mt-3 leading-7 text-slate-600">{String(text)}</p></Card>; })}</div>
    </section>
    <section className="bg-[var(--navy)] px-5 py-16 text-white"><div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-6 text-center md:flex-row md:text-left"><div><h2 className="text-3xl font-black">Your professional website starts with clarity.</h2><p className="mt-2 text-blue-100">Run your first audit and know exactly what to fix next.</p></div><ButtonLink href="/setup" className="shrink-0 bg-white text-[var(--navy)] hover:bg-orange-50">Start the audit <ArrowRight className="ml-2" size={18}/></ButtonLink></div></section>
  </main>;
}
