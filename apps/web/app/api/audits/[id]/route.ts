import { NextResponse } from "next/server";
import { auditIdSchema } from "@contractor-audit/shared";
import { isDemo, serverSupabase } from "@/lib/supabase";
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; const parsed = auditIdSchema.safeParse({ auditId: id });
  if (!parsed.success) return NextResponse.json({ error: "Invalid audit." }, { status: 400 });
  if (isDemo()) return NextResponse.json({ status: "completed", current_step: "Report ready", pages_crawled: 12 });
  const client = await serverSupabase();
  const { data, error } = await client.from("audit_runs").select("status,current_step,pages_crawled,user_safe_error,overall_score,readiness_label").eq("id", id).maybeSingle();
  if (error || !data) return NextResponse.json({ error: "Audit not found." }, { status: 404 });
  return NextResponse.json(data, { headers: { "cache-control": "no-store" } });
}
