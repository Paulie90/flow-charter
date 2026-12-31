const UUID_BYTES = 16;
const HEX_RADIX = 16;
// the bits that mark a UUID as version 4, variant `10`
const VERSION = { byte: 6, mask: 0x0f, bits: 0x40 } as const;
const VARIANT = { byte: 8, mask: 0x3f, bits: 0x80 } as const;

/** Returns a random UUID v4, also over plain HTTP, where `crypto.randomUUID()` does not exist. */
export function createId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();

  const bytes = crypto.getRandomValues(new Uint8Array(UUID_BYTES));

  for (const { byte, mask, bits } of [VERSION, VARIANT]) bytes[byte] = ((bytes[byte] ?? 0) & mask) | bits;

  const hex = Array.from(bytes, (byte) => byte.toString(HEX_RADIX).padStart(2, "0")).join("");

  // matches the first 20 digits, e.g. "0123456789abcdef0123" (not "0123"), to put dashes after 8, 4, 4 and 4
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})/, "$1-$2-$3-$4-");
}
