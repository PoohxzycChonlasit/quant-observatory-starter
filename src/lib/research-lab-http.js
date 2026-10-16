export class ResearchLabHttpError extends Error {
  /** @param {string} code @param {number} status */
  constructor(code, status) {
    super(code);
    this.name = "ResearchLabHttpError";
    this.code = code;
    this.status = status;
  }
}

/** @param {string} hostname */
function isLoopback(hostname) {
  const normalized = hostname.toLocaleLowerCase("en-US").replace(/^\[|\]$/g, "");
  return normalized === "127.0.0.1" || normalized === "localhost" || normalized === "::1";
}

/** Only same-origin browser requests to a loopback Observatory may mutate local run storage. */
/** @param {Request} request */
export function isAuthorizedResearchLabOrigin(request) {
  try {
    const requestUrl = new URL(request.url);
    const originHeader = request.headers.get("origin");
    const hostHeader = request.headers.get("host");
    if (requestUrl.protocol !== "http:" || !originHeader || !hostHeader
      || hostHeader !== hostHeader.trim() || /[/?#@\\]/.test(hostHeader)) return false;
    const requestAuthority = new URL(`${requestUrl.protocol}//${hostHeader}`);
    const origin = new URL(originHeader);
    return origin.protocol === "http:"
      && !requestAuthority.username && !requestAuthority.password
      && requestAuthority.pathname === "/" && !requestAuthority.search && !requestAuthority.hash
      && isLoopback(requestAuthority.hostname)
      && origin.origin === requestAuthority.origin;
  } catch {
    return false;
  }
}

/** @param {Request} request @param {number} maximumBytes */
export async function readBoundedResearchLabJson(request, maximumBytes) {
  const contentType = request.headers.get("content-type")?.split(";", 1)[0]?.trim().toLocaleLowerCase("en-US");
  if (contentType !== "application/json") throw new ResearchLabHttpError("RESEARCH_LAB_CONTENT_TYPE_INVALID", 415);
  const contentLength = request.headers.get("content-length");
  if (contentLength !== null) {
    if (!/^\d+$/.test(contentLength)) throw new ResearchLabHttpError("RESEARCH_LAB_CONTENT_LENGTH_INVALID", 400);
    if (Number(contentLength) > maximumBytes) throw new ResearchLabHttpError("RESEARCH_LAB_REQUEST_TOO_LARGE", 413);
  }
  if (!request.body) throw new ResearchLabHttpError("RESEARCH_LAB_REQUEST_BODY_EMPTY", 400);
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maximumBytes) {
        await reader.cancel().catch(() => {});
        throw new ResearchLabHttpError("RESEARCH_LAB_REQUEST_TOO_LARGE", 413);
      }
      chunks.push(Buffer.from(value));
    }
  } finally {
    reader.releaseLock();
  }
  let text;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks, total));
  } catch {
    throw new ResearchLabHttpError("RESEARCH_LAB_REQUEST_INVALID_UTF8", 400);
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new ResearchLabHttpError("RESEARCH_LAB_REQUEST_JSON_INVALID", 400);
  }
}

export const RESEARCH_LAB_MAX_REQUEST_BYTES = 4 * 1024;
