export interface RateLimiter { check(key: string): Promise<{ allowed: boolean; retryAfterSeconds: number }> }
class MemoryRateLimiter implements RateLimiter {
  private readonly attempts = new Map<string, number[]>();
  constructor(private readonly limit = 5, private readonly windowMs = 60 * 60 * 1000) {}
  async check(key: string) {
    const now = Date.now(); const active = (this.attempts.get(key) ?? []).filter((time) => now - time < this.windowMs);
    if (active.length >= this.limit) return { allowed: false, retryAfterSeconds: Math.ceil((this.windowMs - (now - active[0]!)) / 1000) };
    active.push(now); this.attempts.set(key, active); return { allowed: true, retryAfterSeconds: 0 };
  }
}
export const auditRateLimiter: RateLimiter = new MemoryRateLimiter();
// Production can replace this interface with Upstash or a Postgres-backed sliding window.
