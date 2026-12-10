import postsData from "../data/posts.json";
import categoriesData from "../data/categories.json";
import tagsData from "../data/tags.json";
import { imageSize } from "./imagesize";

export interface Post {
  id: number;
  slug: string;
  date: string;
  modified: string;
  title: string;
  excerpt: string;
  excerptText: string;
  content: string;
  categories: number[];
  tags: number[];
  featuredImage: string;
  seoTitle: string;
  seoDescription: string;
  readingTime: string;
}

export interface Category {
  id: number;
  slug: string;
  name: string;
  count: number;
}

export interface Tag {
  id: number;
  slug: string;
  name: string;
  count: number;
}

const posts = postsData as Post[];
const categories = categoriesData as Category[];
const tags = tagsData as Tag[];

export const POSTS_PER_PAGE = 10;
export const reservedSlugs = new Set([
  "blog",
  "contact-us",
  "about-us",
  "contact",
  "category",
  "tag",
  "search",
  "admin",
  "cms",
  "sitemap",
]);

export function getPosts(): Post[] {
  return [...posts].sort((a, b) => +new Date(b.date) - +new Date(a.date));
}

export function getPost(slug: string) {
  return getPosts().find((p) => p.slug === slug);
}

export function getCategories(): Category[] {
  return categories.map((c) => ({
    ...c,
    count: posts.filter((p) => p.categories.includes(c.id)).length,
  }));
}

export function getTags(): Tag[] {
  // Counts are worked out from the posts at build time, so a stale "count" in tags.json never matters.
  return tags.map((t) => ({
    ...t,
    count: posts.filter((p) => (p.tags || []).includes(t.id)).length,
  }));
}

export function categoryById(id: number) {
  return categories.find((c) => c.id === id);
}

export function tagById(id: number) {
  return tags.find((t) => t.id === id);
}

export function postsByCategory(slug: string) {
  const cat = categories.find((c) => c.slug === slug);
  if (!cat) return [];
  return getPosts().filter((p) => p.categories.includes(cat.id));
}

export function postsByTag(slug: string) {
  const tag = tags.find((t) => t.slug === slug);
  if (!tag) return [];
  return getPosts().filter((p) => p.tags.includes(tag.id));
}

export function decodeEntities(value: string) {
  return value
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

export function plainTitle(post: Post) {
  return decodeEntities(post.seoTitle || post.title).replace(/\s+-\s+CryptocurrencyScripts$/i, "") || decodeEntities(post.title);
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Readable date, e.g. "28 Nov 2026". */
export function formatDate(iso: string) {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** Plain-text excerpt with HTML codes such as &#8217; turned into real characters. */
export function excerptOf(post: Post) {
  return decodeEntities(post.excerptText || post.excerpt || post.seoDescription || "");
}

/** Plain-text title (no HTML, no entity codes). */
export function titleText(post: Post) {
  return decodeEntities(post.title);
}

/** "5 minutes" -> "5 min read". Falls back to counting the words. */
export function readingLabel(post: Post) {
  const m = /(\d+)/.exec(post.readingTime || "");
  const mins = m ? Number(m[1]) : Math.max(1, Math.round(decodeEntities(post.content).split(/\s+/).length / 200));
  return `${mins} min read`;
}

/**
 * Tidy leftover WordPress markup for display only (posts.json is not changed).
 * Only removes elements that hold no text at all: empty paragraphs, paragraphs that
 * contain nothing but <br> or &nbsp;, and empty headings. It also gives every H2 an id
 * so the table of contents can link to it.
 */
function escapeAttr(value: string) {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/**
 * Image clean-up for search engines and page speed (display only; posts.json is unchanged):
 * - an image with an empty alt gets the nearest heading above it (or the article title) as its alt text;
 * - local images get width and height, so the page does not jump while they load;
 * - every image after the first is lazy-loaded.
 */
function prepareImages(html: string, fallbackAlt: string) {
  let lastHeading = "";
  let count = 0;
  return html.replace(/<h[2-4][^>]*>([\s\S]*?)<\/h[2-4]>|<img\b([^>]*?)\/?>/gi, (whole, heading: string | undefined, attrs: string | undefined) => {
    if (heading !== undefined) {
      lastHeading = decodeEntities(heading);
      return whole;
    }
    let a = attrs || "";
    count++;
    const src = /\ssrc="([^"]*)"/i.exec(a)?.[1];
    const altMatch = /\salt="([^"]*)"/i.exec(a);
    const alt = altMatch ? decodeEntities(altMatch[1]) : "";
    const betterAlt = alt || lastHeading || fallbackAlt;
    if (altMatch) a = a.replace(altMatch[0], ` alt="${escapeAttr(betterAlt)}"`);
    else a += ` alt="${escapeAttr(betterAlt)}"`;
    const hasW = /\swidth="\d+"/i.test(a);
    const hasH = /\sheight="\d+"/i.test(a);
    if (!hasW || !hasH) {
      const size = imageSize(src);
      if (size && size.width && size.height) {
        if (!hasW && !hasH) a += ` width="${size.width}" height="${size.height}"`;
        else if (hasW) {
          const w = Number(/\swidth="(\d+)"/i.exec(a)![1]);
          a += ` height="${Math.round((w * size.height) / size.width)}"`;
        } else {
          const h = Number(/\sheight="(\d+)"/i.exec(a)![1]);
          a += ` width="${Math.round((h * size.width) / size.height)}"`;
        }
      }
    }
    if (count > 1 && !/\sloading=/i.test(a)) a += ` loading="lazy"`;
    if (!/\sdecoding=/i.test(a)) a += ` decoding="async"`;
    return `<img${a} />`;
  });
}

export function prepareContent(html: string, title = "") {
  const used = new Set<string>();
  const headings: { id: string; text: string }[] = [];
  let out = (html || "")
    .replace(/<p>(?:\s|&nbsp;|\u00a0|<br\s*\/?>)*<\/p>/gi, "")
    .replace(/<h([1-6])[^>]*>(?:\s|&nbsp;|\u00a0|<br\s*\/?>)*<\/h\1>/gi, "")
    // The page title is the only H1; headings written as H1 inside an article become H2.
    .replace(/<h1(\s[^>]*)?>/gi, (_m, attrs = "") => `<h2${attrs}>`)
    .replace(/<\/h1>/gi, "</h2>")
    .replace(/\n{3,}/g, "\n\n");
  out = prepareImages(out, title);
  out = out.replace(/<h2([^>]*)>([\s\S]*?)<\/h2>/gi, (whole, attrs: string, inner: string) => {
    const text = decodeEntities(inner);
    if (!text) return whole;
    const existing = /\sid="([^"]+)"/.exec(attrs);
    let id = existing ? existing[1] : text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "section";
    let n = 2;
    const base = id;
    while (used.has(id)) id = `${base}-${n++}`;
    used.add(id);
    headings.push({ id, text });
    return existing ? whole : `<h2${attrs} id="${id}">${inner}</h2>`;
  });
  return { html: out, headings };
}

export function paginate<T>(items: T[], page: number, perPage = POSTS_PER_PAGE) {
  const totalPages = Math.max(1, Math.ceil(items.length / perPage));
  const current = Math.min(Math.max(1, page), totalPages);
  const start = (current - 1) * perPage;
  return {
    items: items.slice(start, start + perPage),
    current,
    totalPages,
    total: items.length,
  };
}

export function relatedPosts(post: Post, limit = 5) {
  const score = (p: Post) =>
    p.categories.filter((id) => post.categories.includes(id)).length +
    2 * (p.tags || []).filter((id) => (post.tags || []).includes(id)).length;
  return getPosts()
    .filter((p) => p.slug !== post.slug)
    .sort((a, b) => score(b) - score(a))
    .slice(0, limit);
}

export function neighbors(post: Post) {
  const all = getPosts();
  const i = all.findIndex((p) => p.slug === post.slug);
  return {
    newer: i > 0 ? all[i - 1] : undefined,
    older: i >= 0 && i < all.length - 1 ? all[i + 1] : undefined,
  };
}

/** Search-result descriptions for category pages (keyed by the category URL slug). */
export const CATEGORY_DESCRIPTIONS: Record<string, string> = {
  "case-studies": "Client case studies from CryptocurrencyScripts: how we handled content, technical writing and growth work for CoinGecko, Movement Labs and DexCheck.",
  "educational-contents": "Crypto guides and explainers from CryptocurrencyScripts: arbitrage, airdrops, on-chain analysis, pump and dumps, Bitcoin layer-2s and more.",
  "uncategorized": "Free flow posts from CryptocurrencyScripts: Snack Talk market chats, yearly reviews, annual reports and personal takes on the crypto market.",
  "official-announcements": "Official announcements from CryptocurrencyScripts, including our annual reports and updates to our Medium publication.",
  "opinion-corner": "Opinion pieces from CryptocurrencyScripts on memecoins, DAOs, ETFs, CBDCs, AI and the debates shaping the crypto market.",
  "promotional-contents": "Project spotlights from CryptocurrencyScripts on crypto tokens, tools and platforms, including DexCheck, Nervos, Tectum and CoinLore."
};

export function categoryDescription(slug: string, name: string) {
  return CATEGORY_DESCRIPTIONS[slug] || `Articles in ${name} from CryptocurrencyScripts.`;
}

/** Description for a tag page, built from the newest article titles in that tag. */
export function tagDescription(name: string, items: Post[]) {
  const n = items.length;
  const lead = `${n} CryptocurrencyScripts article${n === 1 ? "" : "s"} about ${name}`;
  const titles = items.slice(0, 2).map((p) => `“${decodeEntities(p.title).replace(/[.!]+$/, "")}”`);
  let text = titles.length ? `${lead}, including ${titles.join(" and ")}.` : `${lead}.`;
  if (text.length > 160) text = titles.length ? `${lead}, including ${titles[0]}.` : text;
  if (text.length > 160) text = `${lead}.`;
  return text;
}
