import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { ButtonLink } from "./ui";
export function SiteHeader({ app = false }: { app?: boolean }) {
  return <header className="border-b border-slate-200/80 bg-white/90 backdrop-blur">
    <div className="mx-auto flex h-18 max-w-6xl items-center justify-between px-5">
      <Link href="/" className="flex items-center gap-3 font-extrabold tracking-tight text-[var(--navy)]">
        <span className="grid size-10 place-items-center rounded-xl bg-[var(--navy)] text-white"><ShieldCheck size={21} /></span>
        <span><span className="block text-[15px] leading-4">Contractor</span><span className="text-[12px] font-bold uppercase tracking-[.16em] text-[var(--orange)]">Presence Audit</span></span>
      </Link>
      <nav className="flex items-center gap-5 text-sm font-bold text-slate-600">
        {app ? <><Link href="/dashboard" className="hover:text-[var(--navy)]">Dashboard</Link><span className="hidden rounded-full bg-slate-100 px-3 py-2 sm:block">Demo account</span></> :
          <><Link href="/login" className="hover:text-[var(--navy)]">Log in</Link><ButtonLink href="/setup" className="hidden sm:inline-flex">Start your free audit</ButtonLink></>}
      </nav>
    </div>
  </header>;
}
