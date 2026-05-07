import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const ALGO = "aes-256-gcm";
const IV_BYTES = 12;
const TAG_BYTES = 16;

export interface SecretBox {
  encrypt(plaintext: string): string;
  decrypt(cipher: string): string;
}

const decodeKey = (raw: string): Buffer => {
  // Accept either raw 32-byte base64 or hex (64 chars).
  if (/^[0-9a-f]{64}$/i.test(raw)) {
    return Buffer.from(raw, "hex");
  }
  const buf = Buffer.from(raw, "base64");
  if (buf.length !== 32) {
    throw new Error(
      `secret encryption key must decode to 32 bytes; got ${buf.length}`,
    );
  }
  return buf;
};

export const createSecretBox = (keys: readonly string[]): SecretBox => {
  if (keys.length === 0) {
    throw new Error("createSecretBox: at least one key is required");
  }
  const decoded = keys.map(decodeKey);
  const encryptKey = decoded[0]!;

  return {
    encrypt(plaintext: string): string {
      const iv = randomBytes(IV_BYTES);
      const cipher = createCipheriv(ALGO, encryptKey, iv);
      const encrypted = Buffer.concat([
        cipher.update(plaintext, "utf8"),
        cipher.final(),
      ]);
      const tag = cipher.getAuthTag();
      // Format: v1:<keyIndex>:<iv>:<tag>:<ciphertext>  (all base64url)
      return [
        "v1",
        "0",
        iv.toString("base64url"),
        tag.toString("base64url"),
        encrypted.toString("base64url"),
      ].join(":");
    },
    decrypt(payload: string): string {
      const parts = payload.split(":");
      if (parts.length !== 5 || parts[0] !== "v1") {
        throw new Error("decrypt: unsupported cipher format");
      }
      const keyIndex = Number(parts[1]);
      const iv = Buffer.from(parts[2]!, "base64url");
      const tag = Buffer.from(parts[3]!, "base64url");
      const data = Buffer.from(parts[4]!, "base64url");
      if (iv.length !== IV_BYTES || tag.length !== TAG_BYTES) {
        throw new Error("decrypt: malformed iv/tag");
      }
      const key = decoded[keyIndex];
      if (!key) {
        throw new Error(`decrypt: no key at index ${keyIndex}`);
      }
      const decipher = createDecipheriv(ALGO, key, iv);
      decipher.setAuthTag(tag);
      const plaintext = Buffer.concat([decipher.update(data), decipher.final()]);
      return plaintext.toString("utf8");
    },
  };
};
