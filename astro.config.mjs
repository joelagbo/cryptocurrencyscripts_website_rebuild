// @ts-check
import { readFileSync } from "node:fs";
import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

const posts = JSON.parse(readFileSync(new URL("./src/data/posts.json", import.meta.url), "utf8"));
const categories = JSON.parse(readFileSync(new URL("./src/data/categories.json", import.meta.url), "utf8"));
const lastmods = new Map(
  posts.map((post) => [`https://cryptocurrencyscripts.com/${post.slug}/`, post.modified || post.date]),
);
// Listing pages change when a post in them changes, so they use the newest post date
// (not the build time, which would make every page look "updated" on every deploy).
const newest = (list) => list.map((p) => p.modified || p.date).sort().at(-1);
const newestOverall = newest(posts);
for (const path of ["/", "/blog/", "/sitemap/"]) lastmods.set(`https://cryptocurrencyscripts.com${path}`, newestOverall);
for (const cat of categories) {
  const inCat = posts.filter((p) => (p.categories || []).includes(cat.id));
  if (inCat.length) lastmods.set(`https://cryptocurrencyscripts.com/category/${cat.slug}/`, newest(inCat));
}

export default defineConfig({
  site: "https://cryptocurrencyscripts.com",
  trailingSlash: "always",
  integrations: [
    sitemap({
      filter(page) {
        const pathname = new URL(page).pathname;
        if (pathname === "/search/" || pathname === "/contact/" || pathname === "/admin/" || pathname === "/cms/") return false;
        // Tag pages are thin (most have one post), so keep them out of the sitemap.
        if (pathname.startsWith("/tag/")) return false;
        if (/^\/blog\/\d+\/$/.test(pathname)) return false;
        if (/^\/category\/.+\/\d+\/$/.test(pathname)) return false;
        return true;
      },
      serialize(item) {
        const pathname = new URL(item.url).pathname;
        const lastmod = lastmods.get(item.url);
        let changefreq = "weekly";
        let priority = 0.6;
        if (pathname === "/") {
          changefreq = "weekly";
          priority = 1;
        } else if (pathname === "/blog/" || pathname === "/sitemap/") {
          changefreq = "daily";
          priority = 0.9;
        } else if (lastmods.has(item.url) && !pathname.startsWith("/category/")) {
          changefreq = "monthly";
          priority = 0.8;
        } else if (pathname.startsWith("/category/")) {
          changefreq = "weekly";
          priority = 0.7;
        } else if (pathname === "/about-us/" || pathname === "/contact-us/") {
          changefreq = "yearly";
          priority = 0.5;
        }
        return {
          ...item,
          // Pages with no meaningful date (About, Contact) get no lastmod rather than a fake one.
          lastmod: lastmod ? new Date(lastmod).toISOString() : undefined,
          changefreq,
          priority,
        };
      },
    }),
  ],
  redirects: {
    "/contact": "/contact-us/",
    "/admin": "/cms/",
  },
});
