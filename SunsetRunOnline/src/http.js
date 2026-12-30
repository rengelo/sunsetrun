export class HttpError extends Error {
  constructor(status, message, reason) { super(message); this.status = status; this.reason = reason; }
}
export const now = () => Date.now();
const url64 = bytes => btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
export const random = size => url64(crypto.getRandomValues(new Uint8Array(size)));
export const hash = async text => url64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))));
export function sameText(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
export const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers }
});
export async function readJson(request, limit) {
  // Answering before an oversized body has arrived can cut the connection, and
  // the player would never see why. So discard the rest, up to a hard stop.
  const parts = [];
  let size = 0;
  for await (const part of request.body || []) {
    size += part.length;
    if (size <= limit) parts.push(part); else parts.length = 0;
    if (size > limit + 4_000_000) break;
  }
  if (size > limit) throw new HttpError(413, 'This career is too large to save online.');
  try {
    const data = JSON.parse(await new Blob(parts).text());
    if (data && typeof data === 'object') return data;
  } catch { /* reported below */ }
  throw new HttpError(400, 'Unreadable request.');
}
export function page(title, body, status = 200, { nonce, ...headers } = {}) {
  return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title} | Sunset Run</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#18142b;color:#fff3d4;font:18px/1.5 system-ui,sans-serif}main{max-width:36em;padding:2em}h1{color:#ffad46}.code{font:700 2em ui-monospace,monospace;letter-spacing:.2em}a{color:#ffad46}</style>
<main>${body}</main></html>`, { status, headers: {
    'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': `default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'` + (nonce ? `; script-src 'nonce-${nonce}'` : ''),
    ...headers } });
}
