// Browser client for the Penny Chart account and state API (same origin only).
// The password never leaves the browser; the server gets a derived proof.
// crypto.subtle needs HTTPS or localhost.

import { TERMS_VERSION } from "./terms.mjs"; // the terms shown on this page

const ITERATIONS = 600_000;
const MAX_STATE_BYTES = 512 * 1024; // same as the server
const encoder = new TextEncoder();

// code is the server's machine code, or network, invalid_id, invalid_password.
export class ApiError extends Error {
  constructor(code, { status = 0, retryAfter = null, version = null, updatedAt = null } = {}) {
    super(code);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
    this.retryAfter = retryAfter; // seconds, for rate_limited
    this.version = version; // server version, for conflict
    this.updatedAt = updatedAt;
  }
}

// -> { id, recoveryCode }. Show the code once; nobody can read it again.
export const joinInfo = () => call("GET", "/api/account/join");
export async function signup(id, password, { answer, captcha }) {
  return identity(await call("POST", "/api/account/signup", { id, proof: await deriveProof(id, password), terms: TERMS_VERSION, answer, captcha }));
}

// The member agrees to the terms shown. termsNeeded() says if that is still open (known after me() or login()).
let open = false;
export const termsNeeded = () => open;
export async function agreeTerms(uid) {
  await call("POST", "/api/account/terms", { terms: TERMS_VERSION }, uid);
  open = false;
}

// -> { id }
export async function login(id, password) {
  const r = identity(await call("POST", "/api/account/login", { id, proof: await deriveProof(id, password) }));
  operator = r.admin === true;
  open = r.termsNeeded === true;
  return r;
}

export async function logout(uid) {
  await call("POST", "/api/account/logout", {}, uid);
}

// -> the signed-in ID, or null
export async function sessionInfo() {
  const r = identity(await call("GET", "/api/account/me"), true);
  operator = r.admin === true;
  open = r.termsNeeded === true;
  return r;
}
export async function me() { return (await sessionInfo()).id; }

// The signed-in ID may open the operator's page (known after me() or login()).
let operator = false;
// The page is open. Shown to the operator as "online"; nothing depends on it.
// what the apps keep in step, one JSON per kind (member-sync.mjs)
export const syncPull = async (uid, since) => checkedState(await call("GET", "/api/sync?since=" + (Number(since) || 0), undefined, uid), uid);
export const syncPush = async (uid, items) => checkedState(await call("PUT", "/api/sync", { items }, uid), uid);
export const here = uid => call("POST", "/api/account/here", {}, uid);

export const isOperator = () => operator;

export async function adminStats() {
  return call("GET", "/api/admin/stats"); // device_needed: this PC has not been allowed from the operator's mail
}
export const adminAsk = () => call("POST", "/api/admin/ask", {});
export const adminPc = async () => (await call("GET", "/api/admin/pc")).ok === true;
export const adminDrop = id => call("POST", "/api/admin/drop", { id });

// Signs out every other device.
export async function changePassword(uid, password, newPassword) {
  const id = await requireId(uid);
  const proof = await deriveProof(id, password);
  const newProof = await deriveProof(id, newPassword);
  await call("POST", "/api/account/password", { proof, newProof }, uid);
}

// -> { id, recoveryCode } with a new code. Signs out everywhere; call login next.
export async function recover(id, code, newPassword) {
  return call("POST", "/api/account/recover", { id, code, newProof: await deriveProof(id, newPassword) });
}

// Removes the account and its saved state for good.
export async function deleteAccount(uid, password) {
  const id = await requireId(uid);
  await call("DELETE", "/api/account/me", { proof: await deriveProof(id, password) }, uid);
}

// -> { version, updatedAt, data }. Version 0 with data {} means never saved.
export async function loadState(uid) {
  return checkedState(await call("GET", "/api/state", undefined, uid), uid);
}

// -> { version, updatedAt }. Throws code "conflict" if someone saved since baseVersion.
export async function saveState(uid, baseVersion, data) {
  // Checked here too, because an upload cut off midway can look like a network error.
  if (encoder.encode(JSON.stringify(data)).length > MAX_STATE_BYTES) throw new ApiError("too_large", { status: 413 });
  return checkedState(await call("PUT", "/api/state", { baseVersion, data }, uid), uid);
}

const validUid = uid => Number.isSafeInteger(uid) && uid > 0;
function requireUid(uid) {
  if (!validUid(uid)) throw new ApiError("workspace_update_required", { status: 409 });
  return uid;
}
function identity(r, allowGuest = false) {
  if (allowGuest && r?.id === null && r.uid === null) return r;
  if (!r || typeof r.id !== "string" || !validUid(r.uid)) throw new ApiError("workspace_update_required", { status: 409 });
  return r;
}
function checkedState(r, uid) {
  if (!r || r.uid !== uid) throw new ApiError("workspace_mismatch", { status: 409 });
  return r;
}
async function requireId(uid) {
  requireUid(uid);
  const session = await sessionInfo();
  if (!session.id) throw new ApiError("not_signed_in", { status: 401 });
  if (session.uid !== uid) throw new ApiError("workspace_mismatch", { status: 409 });
  return session.id;
}

async function deriveProof(id, password) {
  if (typeof id !== "string" || !/^[A-Za-z]{4,20}$/.test(id)) throw new ApiError("invalid_id");
  const length = typeof password === "string" ? [...password].length : 0;
  if (length < 8 || length > 128) throw new ApiError("invalid_password");
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const salt = encoder.encode(`penny-web-v1:${id.toLowerCase()}`);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: ITERATIONS }, key, 256);
  return btoa(String.fromCharCode(...new Uint8Array(bits))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

const scopedPaths = new Set(["/api/state", "/api/account/logout", "/api/account/terms", "/api/account/password", "/api/account/here", "/api/sync"]);
async function call(method, path, body, uid) {
  const options = { method, credentials: "same-origin", cache: "no-store", headers: {} };
  if (scopedPaths.has(path.split("?")[0]) || (path === "/api/account/me" && method === "DELETE")) {
    options.headers["X-Penny-Workspace-UID"] = String(requireUid(uid));
  }
  if (body !== undefined) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }
  let response;
  let result;
  try {
    response = await fetch(path, options);
    result = await response.json();
  } catch {
    throw new ApiError("network", { status: response ? response.status : 0 });
  }
  if (!response.ok) {
    throw new ApiError(result.error || "internal", {
      status: response.status,
      retryAfter: Number(response.headers.get("Retry-After")) || null,
      version: result.version ?? null,
      updatedAt: result.updatedAt ?? null,
    });
  }
  return result;
}
