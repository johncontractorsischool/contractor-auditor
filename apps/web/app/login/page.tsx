"use client";
import { useState, type FormEvent } from "react";
import { createBrowserClient } from "@supabase/ssr";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { Button, Card, Field, inputClass } from "@/components/ui";
export default function LoginPage() {
  const [mode, setMode] = useState<"login"|"signup"|"reset">("login"); const [message, setMessage] = useState(""); const router = useRouter();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = new FormData(event.currentTarget); const email = String(form.get("email")); const password = String(form.get("password") ?? "");
    if (process.env.NEXT_PUBLIC_DEMO_MODE === "true") { router.push("/dashboard"); return; }
    const client = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
    const result = mode === "signup" ? await client.auth.signUp({ email, password }) : mode === "reset" ? await client.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/login` }) : await client.auth.signInWithPassword({ email, password });
    if (result.error) setMessage(result.error.message); else if (mode === "reset") setMessage("Check your email for a reset link."); else router.push("/dashboard");
  }
  return <main className="min-h-screen bg-[var(--cream)]"><SiteHeader/><div className="mx-auto max-w-md px-5 py-16"><Card className="p-7 sm:p-9"><h1 className="text-3xl font-black text-[var(--navy)]">{mode === "login" ? "Welcome back" : mode === "signup" ? "Create your account" : "Reset your password"}</h1><p className="mt-2 text-sm leading-6 text-slate-500">{mode === "reset" ? "We’ll email you a secure reset link." : "Keep your business details and audit history in one place."}</p><form onSubmit={submit} className="mt-7 grid gap-5"><Field label="Email address"><input className={inputClass} required type="email" name="email" autoComplete="email"/></Field>{mode !== "reset" && <Field label="Password"><input className={inputClass} required minLength={8} type="password" name="password" autoComplete={mode === "signup" ? "new-password" : "current-password"}/></Field>}{message && <p role="alert" className="text-sm font-bold text-red-700">{message}</p>}<Button>{mode === "login" ? "Log in" : mode === "signup" ? "Create account" : "Send reset link"}</Button></form><div className="mt-6 flex justify-between text-sm font-bold"><button onClick={() => setMode(mode === "signup" ? "login" : "signup")} className="text-[var(--blue)]">{mode === "signup" ? "Already have an account?" : "Create an account"}</button><button onClick={() => setMode("reset")} className="text-slate-500">Forgot password?</button></div><p className="mt-7 border-t pt-5 text-center text-xs text-slate-400">By continuing, you agree to use the auditor only for websites you’re authorized to review.</p></Card><p className="mt-5 text-center text-sm text-slate-500"><Link href="/" className="font-bold text-[var(--blue)]">← Back to overview</Link></p></div></main>;
}
