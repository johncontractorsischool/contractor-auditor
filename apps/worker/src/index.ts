import { SupabaseAuditRepository } from "@contractor-audit/database";
import { processJob, workerId } from "./processor.js";

const repo = SupabaseAuditRepository.fromEnv();
let stopping = false;
process.on("SIGTERM", () => { stopping = true; });
process.on("SIGINT", () => { stopping = true; });

console.log(JSON.stringify({ level: "info", event: "worker_started", worker_id: workerId }));
while (!stopping) {
  const job = await repo.claimJob(workerId);
  if (job) await processJob(repo, job);
  else await new Promise((resolve) => setTimeout(resolve, 2_000));
}
console.log(JSON.stringify({ level: "info", event: "worker_stopped", worker_id: workerId }));
