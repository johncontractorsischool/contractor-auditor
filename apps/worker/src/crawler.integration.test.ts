import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createServer, type Server } from "node:http";
import { crawlWebsite } from "./crawler.js";
let server: Server; let url: string;
beforeAll(async () => {
  server=createServer((request,response)=>{
    if(request.url==="/broken"){response.writeHead(404,{"content-type":"text/html"}).end("missing");return;}
    response.writeHead(200,{"content-type":"text/html"}).end(`<!doctype html><html><head><title>Fixture Contractor</title><meta name="viewport" content="width=device-width"><meta name="description" content="Fixture"><link rel="icon" href="/icon.png"></head><body><h1>Fixture Contractor</h1><p>Remodeling services in Sacramento. CSLB 1122334. Call (916) 555-0188. owner@fixture.test</p><a href="/contact">Contact</a><a href="/broken">Broken</a><button>Request a Quote</button></body></html>`);
  });
  await new Promise<void>((resolve)=>server.listen(0,"127.0.0.1",resolve));
  const address=server.address(); if(!address||typeof address==="string") throw new Error("fixture failed");
  url=`http://127.0.0.1:${address.port}/`;
});
afterAll(()=>new Promise<void>((resolve,reject)=>server.close((error)=>error?reject(error):resolve())));
describe("safe local worker crawl", () => {
  it("crawls fixture pages and captures rendered homepage", async () => {
    const output=await crawlWebsite(url,{maxPages:3,delayMs:0,allowedDevelopmentHosts:["127.0.0.1"]});
    expect(output.pages[0]).toMatchObject({status:200,title:"Fixture Contractor",hasViewport:true});
    expect(output.pages.some((page)=>page.url.includes("/contact"))).toBe(true);
    expect(output.brokenLinks).toContainEqual(expect.objectContaining({status:404}));
    expect(output.render).toMatchObject({desktop:true,mobile:true,overflow:false});
    expect(output.screenshots.desktop?.byteLength).toBeGreaterThan(1000);
  },30_000);
});
