"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Building2, Globe2, MapPin } from "lucide-react";
import { Button, Card, Field, inputClass } from "./ui";

export function SetupForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    const form = new FormData(event.currentTarget);
    const body = {
      businessName: form.get("businessName"), cslbNumber: form.get("cslbNumber"),
      phone: form.get("phone"), email: form.get("email"), address: form.get("address"),
      serviceAreas: String(form.get("serviceAreas") ?? "").split(",").map((item) => item.trim()).filter(Boolean),
      websiteUrl: form.get("websiteUrl"), cisStudentId: form.get("cisStudentId")
    };
    const response = await fetch("/api/business", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const data = await response.json() as { error?: string };
    if (!response.ok) { setError(data.error ?? "Please check your information."); setBusy(false); return; }
    router.push("/dashboard");
  }
  return <form onSubmit={submit} className="grid gap-6">
    <Card className="p-6 sm:p-8">
      <div className="mb-7 flex items-center gap-4"><span className="grid size-11 place-items-center rounded-xl bg-blue-50 text-[var(--blue)]"><Building2/></span><div><h2 className="text-xl font-black text-[var(--navy)]">Business details</h2><p className="text-sm text-slate-500">We compare these details with what customers can find.</p></div></div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Licensed business name"><input className={inputClass} name="businessName" required defaultValue="Golden State Home Works" autoComplete="organization"/></Field>
        <Field label="CSLB license number" hint="Enter 6–8 digits without spaces."><input className={inputClass} name="cslbNumber" required inputMode="numeric" pattern="\d{6,8}" defaultValue="1122334"/></Field>
        <Field label="Business phone"><input className={inputClass} name="phone" required type="tel" defaultValue="(916) 555-0188" autoComplete="tel"/></Field>
        <Field label="Business email"><input className={inputClass} name="email" required type="email" defaultValue="hello@goldenstatehomeworks.com" autoComplete="email"/></Field>
        <Field label="Business address" hint="Optional"><input className={inputClass} name="address" autoComplete="street-address" placeholder="123 Main Street, Sacramento, CA"/></Field>
        <Field label="CIS student ID" hint="Optional—helps connect your account later."><input className={inputClass} name="cisStudentId" placeholder="CIS-12345"/></Field>
      </div>
    </Card>
    <Card className="p-6 sm:p-8">
      <div className="mb-7 flex items-center gap-4"><span className="grid size-11 place-items-center rounded-xl bg-orange-50 text-[var(--orange)]"><MapPin/></span><div><h2 className="text-xl font-black text-[var(--navy)]">Where you work</h2><p className="text-sm text-slate-500">Add cities, counties, or regions separated by commas.</p></div></div>
      <Field label="Service areas"><input className={inputClass} name="serviceAreas" required defaultValue="Sacramento, Roseville, Folsom"/></Field>
    </Card>
    <Card className="p-6 sm:p-8">
      <div className="mb-7 flex items-center gap-4"><span className="grid size-11 place-items-center rounded-xl bg-emerald-50 text-emerald-700"><Globe2/></span><div><h2 className="text-xl font-black text-[var(--navy)]">Website to audit</h2><p className="text-sm text-slate-500">Use the public homepage address, including https://.</p></div></div>
      <Field label="Website URL" hint="The audit is read-only and will never submit forms."><input className={inputClass} name="websiteUrl" required type="url" defaultValue="https://goldenstatehomeworks.example" placeholder="https://yourcontractorwebsite.com"/></Field>
    </Card>
    {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-bold text-red-700">{error}</div>}
    <div className="flex justify-end"><Button disabled={busy} className="gap-2 bg-[var(--orange)] hover:bg-[var(--orange-dark)]">{busy ? "Saving…" : "Save and continue"}<ArrowRight size={18}/></Button></div>
  </form>;
}
