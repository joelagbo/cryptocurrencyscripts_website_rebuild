// Restores the old WordPress images that were lost when the site moved to Astro.
//
// The list of missing files is in scripts/missing-images.json. For each file this script asks the
// Internet Archive (Wayback Machine) for a saved copy of the original image, saves it to
// public/uploads/<same path>, and puts it back into the posts that used it:
//   - lead images: sets "featuredImage" again
//   - images inside articles: turns the "<!-- missing-image: ... -->" note back into an <img>
//
// Run it from the project folder with:  npm run images:restore
// Files it cannot find are listed at the end and left as they are. Nothing is invented.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const API = process.env.WAYBACK_API || "https://archive.org/wayback/available";
const RAW = process.env.WAYBACK_RAW || "https://web.archive.org/web";
const manifest = JSON.parse(await readFile(join(ROOT, "scripts", "missing-images.json"), "utf8"));
const postsPath = join(ROOT, "src", "data", "posts.json");
const posts = JSON.parse(await readFile(postsPath, "utf8"));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function findSnapshot(url) {
  const res = await fetch(`${API}?url=${encodeURIComponent(url)}`);
  if (!res.ok) return null;
  const data = await res.json();
  const snap = data?.archived_snapshots?.closest;
  return snap?.available ? snap.timestamp : null;
}

async function download(url, timestamp) {
  // "id_" asks for the original file without the Wayback toolbar added.
  const res = await fetch(`${RAW}/${timestamp}id_/${url}`);
  if (!res.ok) return null;
  const type = res.headers.get("content-type") || "";
  if (!type.startsWith("image/")) return null;
  return Buffer.from(await res.arrayBuffer());
}

const recovered = [];
const missing = [];
for (const item of manifest) {
  const dest = join(ROOT, "public", "uploads", item.file);
  let ok = existsSync(dest);
  if (!ok) {
    try {
      const timestamp = await findSnapshot(item.originalUrl);
      const bytes = timestamp ? await download(item.originalUrl, timestamp) : null;
      if (bytes) {
        await mkdir(dirname(dest), { recursive: true });
        await writeFile(dest, bytes);
        ok = true;
        if (bytes.length > 500 * 1024) console.log(`  note: ${item.file} is ${(bytes.length / 1024).toFixed(0)} KB, consider compressing it`);
      }
    } catch (error) {
      console.log(`  error for ${item.file}: ${error.message}`);
    }
    await sleep(1500); // be polite to archive.org
  }
  console.log(`${ok ? "recovered" : "NOT FOUND"}  ${item.file}`);
  (ok ? recovered : missing).push(item);
}

let changed = 0;
for (const item of recovered) {
  for (const post of posts) {
    if (item.leadImageFor.includes(post.slug) && !post.featuredImage) {
      post.featuredImage = `/uploads/${item.file}`;
      changed++;
    }
    if (item.inArticle.includes(post.slug)) {
      post.content = post.content.replace(
        new RegExp(`<!-- missing-image: ${item.file.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \\| ([^>]*?) -->`, "g"),
        (_, alt) =>
          `<figure class="wp-block-image size-large"><img loading="lazy" decoding="async" src="/uploads/${item.file}" alt="${alt}" /></figure>`,
      );
      changed++;
    }
  }
}
if (changed) await writeFile(postsPath, JSON.stringify(posts, null, 2) + "\n");

console.log(`\nRecovered ${recovered.length} of ${manifest.length} files; ${missing.length} still missing.`);
if (missing.length) console.log("Still missing:\n" + missing.map((m) => "  " + m.file).join("\n"));
