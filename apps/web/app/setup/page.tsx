import { SiteHeader } from "@/components/site-header";
import { SetupForm } from "@/components/setup-form";
export default function SetupPage() {
  return <main className="min-h-screen"><SiteHeader app/><div className="mx-auto max-w-3xl px-5 py-12"><div className="mb-9"><p className="text-sm font-extrabold uppercase tracking-[.16em] text-[var(--orange)]">Business setup</p><h1 className="mt-2 text-4xl font-black text-[var(--navy)]">Tell us what to verify</h1><p className="mt-3 max-w-2xl leading-7 text-slate-600">We’ll look for these exact details and show you where they appear—or where they’re missing.</p><div className="mt-6 h-2 overflow-hidden rounded-full bg-slate-200"><div className="h-full w-2/3 rounded-full bg-[var(--orange)]"/></div></div><SetupForm/></div></main>;
}
