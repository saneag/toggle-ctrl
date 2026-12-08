// Reads flags with plain fetch (Node 18 or newer). No SDK needed.
const baseUrl = process.env.TOGGLE_CTRL_URL;
const serverKey = process.env.TOGGLE_CTRL_SERVER_KEY;
const cacheSeconds = 60;

const cache = new Map();
let pausedUntil = 0;

// Returns defaultValue when the flag is unknown or the request fails for any reason.
export async function isEnabled(flag, user, defaultValue) {
  const flags = await getFlags(user);
  return flags?.[flag] ?? defaultValue;
}

async function getFlags(user) {
  const cacheKey = JSON.stringify(user);
  const cached = cache.get(cacheKey);
  if (cached && cached.expires > Date.now()) return cached.flags;
  // After a 429, make no requests until Retry-After has passed.
  if (Date.now() < pausedUntil) return undefined;

  try {
    const response = await fetch(`${baseUrl}/api/sdk/v1/flags`, {
      method: "POST",
      headers: { Authorization: `Bearer ${serverKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ user }),
      signal: AbortSignal.timeout(2000),
    });
    if (response.status === 429) {
      pausedUntil = Date.now() + Number(response.headers.get("Retry-After") ?? 60) * 1000;
      return undefined;
    }
    if (!response.ok) return undefined;
    const { flags } = await response.json();
    cache.set(cacheKey, { flags, expires: Date.now() + cacheSeconds * 1000 });
    return flags;
  } catch {
    return undefined;
  }
}
