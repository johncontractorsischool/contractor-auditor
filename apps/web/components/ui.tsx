import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

export function Button({ className, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button className={cn("inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--navy)] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[var(--navy-2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--orange)] disabled:opacity-50", className)} {...props} />;
}
export function ButtonLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return <Link href={href} className={cn("inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--orange)] px-5 py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-[var(--orange-dark)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--navy)]", className)}>{children}</Link>;
}
export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-2xl border border-slate-200 bg-white shadow-[0_8px_30px_rgba(15,38,71,.06)]", className)} {...props} />;
}
export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: "success" | "danger" | "warning" | "info" | "neutral" }) {
  const styles = { success: "bg-emerald-50 text-emerald-700 ring-emerald-200", danger: "bg-red-50 text-red-700 ring-red-200", warning: "bg-amber-50 text-amber-800 ring-amber-200", info: "bg-blue-50 text-blue-700 ring-blue-200", neutral: "bg-slate-100 text-slate-700 ring-slate-200" };
  return <span className={cn("inline-flex rounded-full px-2.5 py-1 text-xs font-bold ring-1 ring-inset", styles[tone])}>{children}</span>;
}
export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return <label className="grid gap-2 text-sm font-bold text-slate-800">{label}{children}{hint && <span className="text-xs font-normal leading-5 text-slate-500">{hint}</span>}</label>;
}
export const inputClass = "min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[var(--blue)] focus:ring-4 focus:ring-blue-100";
