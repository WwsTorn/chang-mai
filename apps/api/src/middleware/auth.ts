import { createHash, timingSafeEqual } from "node:crypto";
import type { MiddlewareHandler } from "hono";

function sha256(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

export function requireAdmin(adminToken: string | undefined): MiddlewareHandler {
  return async (c, next) => {
    if (!adminToken || adminToken.trim().length === 0) {
      return c.json({ error: "Admin authentication is not configured" }, 503);
    }

    const authHeader = c.req.header("authorization") ?? "";
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!match) {
      return c.json({ error: "Unauthorized" }, 401);
    }

    const providedDigest = sha256(match[1].trim());
    const expectedDigest = sha256(adminToken.trim());

    if (!timingSafeEqual(providedDigest, expectedDigest)) {
      return c.json({ error: "Unauthorized" }, 401);
    }

    await next();
  };
}
