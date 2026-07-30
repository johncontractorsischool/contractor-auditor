import { NextResponse } from "next/server";
import { startAuditSchema } from "@contractor-audit/shared";
import { assertSafeUrl } from "@contractor-audit/audit-core";
import { SupabaseAuditQueue } from "@contractor-audit/database";
import { isDemo, serverSupabase, serviceSupabase } from "@/lib/supabase";
import { auditRateLimiter } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    const { websiteId } = startAuditSchema.parse(await request.json());
    if (isDemo()) return NextResponse.json({ auditId: "11111111-1111-4111-8111-111111111111" }, { status: 202 });
    const client = await serverSupabase();
    const { data: auth } = await client.auth.getUser();
    if (!auth.user) return NextResponse.json({ error: "Please log in to run an audit." }, { status: 401 });
    const limit = await auditRateLimiter.check(auth.user.id);
    if (!limit.allowed) return NextResponse.json({ error: "You’ve started several audits recently. Please try again later." }, { status: 429, headers: { "retry-after": String(limit.retryAfterSeconds) } });
    const { data: website } = await client.from("websites").select("id,url,businesses!inner(user_id)").eq("id", websiteId).maybeSingle();
    if (!website) return NextResponse.json({ error: "Website not found." }, { status: 404 });
    await assertSafeUrl(website.url);
    const admin = serviceSupabase();
    const { data: active } = await admin.from("audit_runs").select("id").eq("website_id", websiteId).in("status", ["queued","crawling","analyzing","scoring"]).maybeSingle();
    if (active) return NextResponse.json({ auditId: active.id, alreadyActive: true }, { status: 202 });
    const { data: run, error } = await admin.from("audit_runs").insert({ website_id: websiteId, status: "queued", current_step: "Waiting for a worker" }).select("id").single();
    if (error) throw error;
    await new SupabaseAuditQueue(admin).enqueue(run.id, websiteId);
    return NextResponse.json({ auditId: run.id }, { status: 202 });
  } catch (error) {
    const unsafe = error instanceof Error && error.name === "UrlSafetyError";
    return NextResponse.json({ error: unsafe ? "This website address cannot be safely audited." : "We could not start the audit." }, { status: 400 });
  }
}
