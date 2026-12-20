export const apiBase = (process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000")
  .replace(/\/+$/, "");

const states = ["connected", "unavailable", "unconfigured", "no_permission"] as const;
type DatabaseStatus = (typeof states)[number];
export type Connection = DatabaseStatus | "offline";

function isDatabaseStatus(value: unknown): value is DatabaseStatus {
  return states.some((state) => state === value);
}

export async function checkConnection(signal: AbortSignal): Promise<Connection> {
  try {
    const response = await fetch(apiBase + "/health", { cache: "no-store", signal });
    if (response.status !== 200 && response.status !== 503) return "offline";
    const data: unknown = await response.json();
    if (!data || typeof data !== "object" || !("api" in data) || data.api !== "ok" ||
        !("database" in data) || !isDatabaseStatus(data.database)) return "offline";
    // A degraded API is still reachable. Only a successful probe means ready.
    if (!response.ok && data.database === "connected") return "unavailable";
    return data.database;
  } catch {
    return "offline";
  }
}
