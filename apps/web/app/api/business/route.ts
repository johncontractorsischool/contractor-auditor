import { NextResponse } from "next/server";
import { businessSchema } from "@contractor-audit/shared";
import { normalizeUrl } from "@contractor-audit/audit-core";
import { isDemo, serverSupabase } from "@/lib/supabase";

export async function POST(request: Request) {
  try {
    const input = businessSchema.parse(await request.json());
    const normalized = normalizeUrl(input.websiteUrl);
    if (isDemo()) return NextResponse.json({ businessId: "9a0b1795-309e-481b-9661-092dd1f57dc0", websiteId: "6a46f170-932e-40fc-8de4-b12cd64cb990" });
    const supabase = await serverSupabase();
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return NextResponse.json({ error: "Please log in to save your business." }, { status: 401 });
    const row = {
      user_id: auth.user.id, business_name: input.businessName, cslb_number: input.cslbNumber,
      phone: input.phone, email: input.email, address: input.address || null, service_areas: input.serviceAreas,
      cis_student_id: input.cisStudentId || null
    };
    const { data: existing } = await supabase.from("businesses").select("id").eq("user_id", auth.user.id).limit(1).maybeSingle();
    const query = existing ? supabase.from("businesses").update(row).eq("id", existing.id).select("id").single() : supabase.from("businesses").insert(row).select("id").single();
    const { data: business, error } = await query;
    if (error) throw error;
    const { data: existingWebsite } = await supabase.from("websites").select("id").eq("business_id", business.id).order("created_at").limit(1).maybeSingle();
    const websiteQuery = existingWebsite
      ? supabase.from("websites").update({ url: input.websiteUrl, normalized_url: normalized }).eq("id", existingWebsite.id).select("id").single()
      : supabase.from("websites").insert({ business_id: business.id, url: input.websiteUrl, normalized_url: normalized }).select("id").single();
    const { data: website, error: websiteError } = await websiteQuery;
    if (websiteError) throw websiteError;
    return NextResponse.json({ businessId: business.id, websiteId: website.id });
  } catch (error) {
    const message = error instanceof Error && error.name === "ZodError" ? "Please correct the highlighted business details." : "We could not save these details.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
