import { headers } from "next/headers";

/**
 * Reads the real client IP and User-Agent from Next.js request headers.
 * Works in Server Actions and Route Handlers.
 */
export async function getRequestContext(): Promise<{ ip: string; userAgent: string }> {
  const headerStore = await headers();

  // Try common reverse-proxy headers first, then fall back to direct IP
  const ip =
    headerStore.get("x-forwarded-for")?.split(",")[0].trim() ||
    headerStore.get("x-real-ip") ||
    "127.0.0.1";

  const userAgent = headerStore.get("user-agent") || "unknown";

  return { ip, userAgent };
}
