"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Play } from "lucide-react";
import { Button } from "./ui";
export function StartAudit({ websiteId }: { websiteId: string }) {
  const router = useRouter(); const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  return <div><Button className="gap-2 bg-[var(--orange)] hover:bg-[var(--orange-dark)]" disabled={busy} onClick={async () => {
    setBusy(true); setError("");
    const response = await fetch("/api/audits", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ websiteId }) });
    const data = await response.json() as { auditId?: string; error?: string };
    if (response.ok && data.auditId) router.push(`/audits/${data.auditId}`);
    else { setError(data.error ?? "Could not start the audit."); setBusy(false); }
  }}><Play size={17} fill="currentColor"/>{busy ? "Starting…" : "Run website audit"}</Button>{error && <p className="mt-2 text-xs font-bold text-red-700">{error}</p>}</div>;
}
