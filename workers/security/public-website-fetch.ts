/**
 * Defensive website fetch for the public-domain setup analyzer.
 *
 * Rejects local/private-looking hostnames and IP literals, revalidates every
 * redirect, limits redirects, time and response size. Workers do not expose a
 * portable DNS-resolution API, so this is defense in depth, not a substitute
 * for an outbound proxy with public-IP enforcement.
 */
const MAX_REDIRECTS = 3;
const MAX_BODY_BYTES = 1_000_000;
const BLOCKED_SUFFIXES = [".localhost", ".local", ".internal", ".test", ".invalid", ".example"];
const BLOCKED_HOSTS = new Set(["localhost", "metadata.google.internal", "metadata"]);

function isAllowedPublicHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\\.$/, "");
  if (!host || host.length > 253 || BLOCKED_HOSTS.has(host)) return false;
  if (host.includes(":") || /^\\d{1,3}(\\.\\d{1,3}){3}$/.test(host)) return false;
  if (BLOCKED_SUFFIXES.some((suffix) => host.endsWith(suffix))) return false;
  if (!host.includes(".")) return false;
  if (!/^[a-z0-9.-]+$/.test(host)) return false;
  if (host.split(".").some((label) => !label || label.length > 63 || label.startsWith("-") || label.endsWith("-"))) return false;
  return true;
}

function safeHttpsUrl(input: string): URL | null {
  try {
    const url = new URL(input);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    if (url.port && url.port !== "443") return null;
    if (!isAllowedPublicHostname(url.hostname)) return null;
    return url;
  } catch {
    return null;
  }
}

async function readBoundedBody(response: Response): Promise<string> {
  const declared = Number(response.headers.get("content-length") ?? 0);
  if (declared > MAX_BODY_BYTES) throw new Error("response-too-large");
  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BODY_BYTES) {
        await reader.cancel();
        throw new Error("response-too-large");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

export async function fetchPublicWebsite(domain: string): Promise<{ ok: boolean; status?: number; html?: string; error?: string }> {
  if (!domain || /[\\s\\/@?#]/.test(domain) || domain.includes("..")) return { ok: false, error: "invalid-domain" };
  const initial = safeHttpsUrl(`https://${domain}`);
  if (!initial || initial.pathname !== "/" || initial.search || initial.hash) return { ok: false, error: "blocked-host" };

  let current = initial;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const response = await fetch(current.toString(), {
        method: "GET",
        headers: { "User-Agent": "heyBoss-HERE-Website-Analyzer/1.0", "Accept": "text/html,application/xhtml+xml" },
        redirect: "manual",
        signal: controller.signal,
      });

      if ([301, 302, 303, 307, 308].includes(response.status)) {
        await response.body?.cancel();
        if (hop === MAX_REDIRECTS) return { ok: false, status: response.status, error: "too-many-redirects" };
        const location = response.headers.get("location");
        if (!location) return { ok: false, status: response.status, error: "invalid-redirect" };
        const next = safeHttpsUrl(new URL(location, current).toString());
        if (!next) return { ok: false, status: response.status, error: "blocked-redirect" };
        current = next;
        continue;
      }

      if (!response.ok) {
        await response.body?.cancel();
        return { ok: false, status: response.status, error: "upstream-error" };
      }
      const contentType = response.headers.get("content-type") ?? "";
      if (!/text\\/(html|plain)|application\\/(xhtml\\+xml|xml)/i.test(contentType)) {
        await response.body?.cancel();
        return { ok: false, status: response.status, error: "unsupported-content-type" };
      }
      return { ok: true, status: response.status, html: await readBoundedBody(response) };
    } catch (error) {
      return { ok: false, error: error instanceof Error && error.name === "AbortError" ? "timeout" : error instanceof Error ? error.message : "network-error" };
    } finally {
      clearTimeout(timeout);
    }
  }
  return { ok: false, error: "too-many-redirects" };
}
