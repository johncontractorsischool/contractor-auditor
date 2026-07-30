import { describe, expect, it } from "vitest";
import * as cheerio from "cheerio";
import { runDeterministicChecks } from "./checks.js";
import type { CrawledPage } from "./types.js";
const html = `<html><head><title>Acme Remodeling</title><meta name="description" content="Licensed remodeling"><meta name="viewport" content="width=device-width"></head><body><h1>Acme Remodeling</h1><p>CSLB #1122334 Call (916) 555-0188 or owner@acme.test</p><a href="tel:9165550188">Call</a><a href="mailto:owner@acme.test">Email</a><a href="/contact">Contact</a><img src="/kitchen.jpg" alt="Remodeled kitchen"></body></html>`;
function fixturePage(): CrawledPage {
  const $ = cheerio.load(html); const text = $("body").text();
  return { url:"https://acme.test",finalUrl:"https://acme.test",status:200,title:$("title").text(),metaDescription:$('meta[name="description"]').attr("content")!,text,
    headings:[{level:1,text:"Acme Remodeling"}],links:$("a").map((_,e)=>({href:new URL($(e).attr("href")!,"https://acme.test").toString(),text:$(e).text(),internal:!$(e).attr("href")!.includes(":")})).get(),
    forms:[],images:[{src:"https://acme.test/kitchen.jpg",alt:"Remodeled kitchen"}],contacts:{phones:["(916) 555-0188"],emails:["owner@acme.test"]},hasViewport:true,favicon:null };
}
describe("deterministic checks from saved HTML", () => {
  it("matches exact normalized business evidence without AI", () => {
    const page=fixturePage(); const checks=runDeterministicChecks({pages:[page],homepage:page,business:{businessName:"Acme Remodeling",cslbNumber:"1122334",phone:"+1 916-555-0188",email:"OWNER@acme.test",serviceAreas:["Sacramento"],websiteUrl:page.url},render:{desktop:true,mobile:true,overflow:false},brokenLinks:[]});
    for (const key of ["loads","viewport","business_name","cslb","phone","email","tel_link","mailto_link","alt_text","headings"]) expect(checks.find((item)=>item.key===key)?.status).toBe("passed");
    expect(checks.find((item)=>item.key==="pagespeed_performance")?.status).toBe("unable_to_verify");
  });
});
