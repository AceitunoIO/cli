export const MAX_RESPONSE_BYTES = 65536;
const TIMEOUT_MS = 9500;

const NOT_FORWARDED = new Set([
  "host",
  "content-length",
  "connection",
  "keep-alive",
  "transfer-encoding",
  "te",
  "trailer",
  "upgrade",
  "proxy-connection",
]);

const ERROR_CODES = {
  ECONNREFUSED: "econnrefused",
  ENOTFOUND: "nxdomain",
  EAI_AGAIN: "nxdomain",
  ECONNRESET: "econnreset",
  UND_ERR_SOCKET: "econnreset",
};

export function forwardedHeaders(headers) {
  return Object.fromEntries(
    Object.entries(headers).filter(([name]) => !NOT_FORWARDED.has(name.toLowerCase())),
  );
}

export function errorCode(error) {
  if (error?.name === "TimeoutError" || error?.name === "AbortError") return "timeout";
  const code = error?.cause?.code ?? error?.code;
  return ERROR_CODES[code] ?? "local_request_failed";
}

export function eventName(headers, body) {
  const fromHeader = headers["x-github-event"] ?? headers["x-shopify-topic"];
  if (fromHeader) return fromHeader;
  try {
    const parsed = JSON.parse(body.toString());
    if (typeof parsed?.type === "string") return parsed.type;
    if (typeof parsed?.event === "string") return parsed.event;
  } catch {}
  return "event";
}

export async function forward(request, target, fetchImpl = fetch, timeoutMs = TIMEOUT_MS) {
  try {
    const response = await fetchImpl(target, {
      method: "POST",
      headers: forwardedHeaders(request.headers),
      body: request.body,
      redirect: "manual",
      signal: AbortSignal.timeout(timeoutMs),
    });
    const body = Buffer.from(await response.arrayBuffer());
    return { status: response.status, body: body.subarray(0, MAX_RESPONSE_BYTES) };
  } catch (error) {
    return { error: errorCode(error) };
  }
}
