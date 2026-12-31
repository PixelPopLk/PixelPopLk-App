const encoder = new TextEncoder();

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
}

export async function signDownloadToken(
  subtitleId: number,
  variant: "direct" | "telegram",
  secret: string,
  ttlSeconds = 6 * 60 * 60,
): Promise<{ exp: number; sig: string }> {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = `${subtitleId}:${variant}:${exp}`;
  const key = await importHmacKey(secret);
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(payload));
  return { exp, sig: toHex(signature) };
}

export async function verifyDownloadToken(
  subtitleId: number,
  variant: "direct" | "telegram",
  exp: number,
  sig: string,
  secret: string,
): Promise<boolean> {
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) {
    return false;
  }
  if (!/^[a-f0-9]{64}$/i.test(sig)) {
    return false;
  }
  const payload = `${subtitleId}:${variant}:${exp}`;
  const key = await importHmacKey(secret);
  const expected = toHex(await crypto.subtle.sign("HMAC", key, encoder.encode(payload)));
  return constantTimeEqual(sig.toLowerCase(), expected.toLowerCase());
}
