// Implementasi Web Push minimal tanpa dependensi, hanya memakai WebCrypto.
// - Enkripsi payload: RFC 8291 (Content-Encoding: aes128gcm, RFC 8188)
// - Autentikasi server: RFC 8292 (VAPID, JWT ES256)
// Berjalan di Supabase Edge Functions (Deno) maupun Node.js 20+.

export interface PushSubscriptionKeys {
  endpoint: string;
  p256dh: string; // base64url, kunci publik P-256 tak terkompresi (65 byte)
  auth: string; // base64url, 16 byte
}

export interface VapidConfig {
  publicKey: string; // base64url (65 byte)
  privateKey: string; // base64url (32 byte)
  subject: string; // "mailto:..." atau "https://..."
}

export interface PushOptions {
  ttl?: number; // detik
  urgency?: "very-low" | "low" | "normal" | "high";
  topic?: string;
}

export interface PushResult {
  ok: boolean;
  status: number;
  /** true bila subscription sudah tidak berlaku dan sebaiknya dihapus */
  gone: boolean;
  /** true bila kegagalan bersifat sementara dan layak dicoba lagi */
  retryable: boolean;
  body?: string;
}

const encoder = new TextEncoder();

export function base64UrlEncode(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function base64UrlDecode(input: string): Uint8Array<ArrayBuffer> {
  const normalized = input.trim().replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

function concat(...parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const length = parts.reduce((sum, p) => sum + p.length, 0);
  const out = new Uint8Array(length);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

async function hkdf(
  salt: Uint8Array<ArrayBuffer>,
  ikm: Uint8Array<ArrayBuffer>,
  info: Uint8Array<ArrayBuffer>,
  length: number,
): Promise<Uint8Array<ArrayBuffer>> {
  const key = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "HKDF", hash: "SHA-256", salt, info },
    key,
    length * 8,
  );
  return new Uint8Array(bits);
}

/** Enkripsi payload sesuai RFC 8291 (aes128gcm, satu record). */
export async function encryptPayload(
  payload: Uint8Array,
  p256dh: string,
  authSecret: string,
  // parameter opsional untuk pengujian deterministik
  testOverrides?: { salt?: Uint8Array<ArrayBuffer>; keyPair?: CryptoKeyPair },
): Promise<Uint8Array<ArrayBuffer>> {
  const uaPublic = base64UrlDecode(p256dh);
  const auth = base64UrlDecode(authSecret);
  if (uaPublic.length !== 65 || uaPublic[0] !== 0x04) {
    throw new Error("Invalid p256dh key");
  }
  if (auth.length < 16) throw new Error("Invalid auth secret");

  const asKeys =
    testOverrides?.keyPair ??
    ((await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, [
      "deriveBits",
    ])) as CryptoKeyPair);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey("raw", asKeys.publicKey));

  const uaKey = await crypto.subtle.importKey(
    "raw",
    uaPublic,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    [],
  );
  const ecdhSecret = new Uint8Array(
    await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, asKeys.privateKey, 256),
  );

  // IKM = HKDF(auth_secret, ecdh_secret, "WebPush: info" || 0x00 || ua_public || as_public, 32)
  const keyInfo = concat(encoder.encode("WebPush: info\0"), uaPublic, asPublic);
  const ikm = await hkdf(auth, ecdhSecret, keyInfo, 32);

  const salt = testOverrides?.salt ?? crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, encoder.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, encoder.encode("Content-Encoding: nonce\0"), 12);

  // Satu record: payload + delimiter 0x02 (record terakhir), tanpa padding.
  const plaintext = concat(payload, new Uint8Array([0x02]));
  const aesKey = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce, tagLength: 128 }, aesKey, plaintext),
  );

  const recordSize = 4096;
  if (plaintext.length + 16 > recordSize) throw new Error("Payload too large");

  const header = new Uint8Array(16 + 4 + 1 + asPublic.length);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, recordSize, false);
  header[20] = asPublic.length;
  header.set(asPublic, 21);

  return concat(header, ciphertext);
}

const signingKeyCache = new Map<string, Promise<CryptoKey>>();

function importVapidPrivateKey(vapid: VapidConfig): Promise<CryptoKey> {
  const cacheKey = vapid.publicKey + vapid.privateKey;
  let cached = signingKeyCache.get(cacheKey);
  if (!cached) {
    const pub = base64UrlDecode(vapid.publicKey);
    if (pub.length !== 65 || pub[0] !== 0x04) throw new Error("Invalid VAPID public key");
    const jwk: JsonWebKey = {
      kty: "EC",
      crv: "P-256",
      d: vapid.privateKey.trim(),
      x: base64UrlEncode(pub.slice(1, 33)),
      y: base64UrlEncode(pub.slice(33, 65)),
      ext: false,
    };
    cached = crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, [
      "sign",
    ]);
    signingKeyCache.set(cacheKey, cached);
  }
  return cached;
}

/** Membuat header Authorization VAPID (RFC 8292). */
export async function createVapidAuthorization(
  endpoint: string,
  vapid: VapidConfig,
  expiresInSeconds = 12 * 60 * 60,
): Promise<string> {
  const audience = new URL(endpoint).origin;
  const header = base64UrlEncode(encoder.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = base64UrlEncode(
    encoder.encode(
      JSON.stringify({
        aud: audience,
        exp: Math.floor(Date.now() / 1000) + expiresInSeconds,
        sub: vapid.subject,
      }),
    ),
  );
  const unsigned = `${header}.${claims}`;
  const key = await importVapidPrivateKey(vapid);
  // WebCrypto menghasilkan tanda tangan ECDSA dalam format r||s (64 byte) sesuai JWS.
  const signature = new Uint8Array(
    await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, encoder.encode(unsigned)),
  );
  return `vapid t=${unsigned}.${base64UrlEncode(signature)}, k=${vapid.publicKey.trim()}`;
}

/** Mengirim satu pesan Web Push terenkripsi. */
export async function sendWebPush(
  subscription: PushSubscriptionKeys,
  payload: string,
  vapid: VapidConfig,
  options: PushOptions = {},
): Promise<PushResult> {
  const body = await encryptPayload(encoder.encode(payload), subscription.p256dh, subscription.auth);
  const headers: Record<string, string> = {
    "Content-Type": "application/octet-stream",
    "Content-Encoding": "aes128gcm",
    TTL: String(options.ttl ?? 60 * 60),
    Urgency: options.urgency ?? "high",
    Authorization: await createVapidAuthorization(subscription.endpoint, vapid),
  };
  if (options.topic) headers.Topic = options.topic.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32);

  let response: Response;
  try {
    response = await fetch(subscription.endpoint, { method: "POST", headers, body });
  } catch (error) {
    return {
      ok: false,
      status: 0,
      gone: false,
      retryable: true,
      body: error instanceof Error ? error.message : String(error),
    };
  }

  const status = response.status;
  const text = status >= 200 && status < 300 ? undefined : (await response.text()).slice(0, 300);
  if (status >= 200 && status < 300) {
    await response.body?.cancel();
  }
  return {
    ok: status >= 200 && status < 300,
    status,
    gone: status === 404 || status === 410,
    retryable: status === 429 || status >= 500,
    body: text,
  };
}
