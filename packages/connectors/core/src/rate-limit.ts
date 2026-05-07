// Simple token-bucket rate limiter. Each connector configures its own bucket
// shape based on the upstream API's documented limits.

export interface RateLimiterOptions {
  capacity: number;
  refillPerSecond: number;
}

export class RateLimiter {
  private tokens: number;
  private lastRefill: number;

  constructor(private readonly opts: RateLimiterOptions) {
    this.tokens = opts.capacity;
    this.lastRefill = Date.now();
  }

  async take(cost = 1): Promise<void> {
    while (true) {
      this.refill();
      if (this.tokens >= cost) {
        this.tokens -= cost;
        return;
      }
      const waitMs = Math.max(50, ((cost - this.tokens) / this.opts.refillPerSecond) * 1000);
      await new Promise((res) => setTimeout(res, waitMs));
    }
  }

  private refill(): void {
    const now = Date.now();
    const elapsed = (now - this.lastRefill) / 1000;
    this.tokens = Math.min(this.opts.capacity, this.tokens + elapsed * this.opts.refillPerSecond);
    this.lastRefill = now;
  }
}
