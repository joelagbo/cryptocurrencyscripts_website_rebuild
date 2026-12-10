import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import remoteSizes from "../data/remote-image-sizes.json";

// Sizes of images hosted on other sites (Medium, Hive, Substack...), recorded once with
// scripts/remote-image-sizes.py so the build never has to download them.
const remote = remoteSizes as Record<string, [number, number]>;

/**
 * Reads the pixel size of an image in /public at build time (PNG, JPEG, GIF, WebP).
 * Used to add width and height to <img> tags so the page does not jump while images load
 * (this improves the Core Web Vitals "layout shift" score). Returns undefined when unknown.
 */
const cache = new Map<string, { width: number; height: number } | undefined>();

export function imageSize(src: string | undefined) {
  if (!src) return undefined;
  if (/^https?:\/\//i.test(src)) {
    const r = remote[src] || remote[src.replace(/&amp;/g, "&")];
    return r ? { width: r[0], height: r[1] } : undefined;
  }
  if (!src.startsWith("/") || src.startsWith("//")) return undefined;
  const clean = decodeURIComponent(src.split(/[?#]/)[0]);
  if (cache.has(clean)) return cache.get(clean);
  let result: { width: number; height: number } | undefined;
  try {
    const file = join(process.cwd(), "public", clean);
    if (existsSync(file)) result = parse(readFileSync(file));
  } catch {
    result = undefined;
  }
  cache.set(clean, result);
  return result;
}

function parse(b: Buffer) {
  if (b.length < 30) return undefined;
  // PNG
  if (b.readUInt32BE(0) === 0x89504e47) return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
  // GIF
  if (b.toString("ascii", 0, 3) === "GIF") return { width: b.readUInt16LE(6), height: b.readUInt16LE(8) };
  // WebP
  if (b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") {
    const chunk = b.toString("ascii", 12, 16);
    if (chunk === "VP8X") return { width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3) };
    if (chunk === "VP8 ") return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
    if (chunk === "VP8L") {
      const bits = b.readUInt32LE(21);
      return { width: 1 + (bits & 0x3fff), height: 1 + ((bits >> 14) & 0x3fff) };
    }
    return undefined;
  }
  // JPEG
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i < b.length - 9) {
      if (b[i] !== 0xff) {
        i++;
        continue;
      }
      const marker = b[i + 1];
      const len = b.readUInt16BE(i + 2);
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { width: b.readUInt16BE(i + 7), height: b.readUInt16BE(i + 5) };
      }
      i += 2 + len;
    }
  }
  return undefined;
}
