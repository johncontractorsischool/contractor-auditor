import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { AuditProgress } from "@/components/audit-progress";
import { Report } from "@/components/report";
import { demoBusiness, demoChecks, demoRuns } from "@/lib/demo";
import { isDemo, serverSupabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";
export default async function AuditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (isDemo()) {
    const run = demoRuns.find((item) => item.id === id) ?? demoRuns[0]!;
    return <main className="min-h-screen"><SiteHeader app/><Report run={run} checks={demoChecks} websiteId={demoBusiness.website.id} artifacts={{}}/></main>;
  }
  const supabase = await serverSupabase();
  const { data: run } = await supabase.from("audit_runs").select("*, websites!inner(id)").eq("id", id).maybeSingle();
  if (!run) notFound();
  if (run.status !== "completed") return <main className="min-h-screen"><SiteHeader app/><AuditProgress auditId={id} initial={run}/></main>;
  const [{ data: checks }, { data: artifacts }] = await Promise.all([
    supabase.from("audit_checks").select("*").eq("audit_run_id", id),
    supabase.from("audit_artifacts").select("artifact_type,storage_path").eq("audit_run_id", id)
  ]);
  const signed = Object.fromEntries(await Promise.all((artifacts ?? []).map(async (item) => {
    const { data } = await supabase.storage.from("audit-screenshots").createSignedUrl(item.storage_path, 3600);
    return [item.artifact_type, data?.signedUrl ?? ""];
  })));
  return <main className="min-h-screen"><SiteHeader app/><Report run={run} checks={checks ?? []} websiteId={run.websites.id} artifacts={signed}/></main>;
}
