import { NextResponse } from "next/server";
import { auditIdSchema } from "@contractor-audit/shared";
import { SupabaseAuditQueue } from "@contractor-audit/database";
import { isDemo, serverSupabase, serviceSupabase } from "@/lib/supabase";
export async function POST(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; if (!auditIdSchema.safeParse({ auditId: id }).success) return NextResponse.json({ error: "Invalid audit." }, { status: 400 });
  if (isDemo()) return NextResponse.json({ auditId: id });
  const client = await serverSupabase();
  const { data: run } = await client.from("audit_runs").select("id,website_id,status").eq("id", id).maybeSingle();
  if (!run || run.status !== "failed") return NextResponse.json({ error: "This audit is not eligible for retry." }, { status: 409 });
  const admin = serviceSupabase();
  await admin.from("audit_runs").update({ status: "queued", current_step: "Waiting for retry", error_code: null, user_safe_error: null, completed_at: null }).eq("id", id);
  await admin.from("audit_jobs").delete().eq("audit_run_id", id);
  await new SupabaseAuditQueue(admin).enqueue(id, run.website_id);
  return NextResponse.json({ auditId: id }, { status: 202 });
}
