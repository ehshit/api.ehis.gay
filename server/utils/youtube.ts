import { getUserAgent } from "./appconfig";

const FEED_BASE = "https://www.youtube.com/feeds/videos.xml";
const CACHE_TTL = 60 * 60 * 1000;

export type YoutubeFilter = "all" | "videos" | "livestreams" | "shorts";

export interface YoutubeVideo {
  id: string;
  title: string;
  url: string;
  thumbnail: string;
  published: string | null;
  updated: string | null;
  views: number | null;
  author: string | null;
}

export interface YoutubeChannelFeed {
  channel: string;
  channel_title: string | null;
  channel_url: string;
  filter: YoutubeFilter;
  feed: string;
  cached: boolean;
  count: number;
  latest: YoutubeVideo | null;
  videos: YoutubeVideo[];
}

interface CacheEntry {
  at: number;
  data: YoutubeChannelFeed;
}

const cache = new Map<string, CacheEntry>();
const channelTitleCache = new Map<string, { at: number; title: string | null }>();

async function getChannelTitle(channel: string): Promise<string | null> {
  const hit = channelTitleCache.get(channel);
  if (hit && Date.now() - hit.at < CACHE_TTL) return hit.title;

  let title: string | null = null;
  try {
    const res = await fetch(feedUrl(channel, "all"), {
      headers: {
        "User-Agent": getUserAgent(),
        Accept: "application/atom+xml, application/xml, text/xml, */*"
      }
    });
    if (res.ok) {
      const xml = await res.text();
      title = tag(xml.split("<entry", 1)[0] ?? "", "title");
    }
  } catch {
    title = null;
  }

  if (channelTitleCache.size > 500) channelTitleCache.clear();
  channelTitleCache.set(channel, { at: Date.now(), title });
  return title;
}

export function normalizeChannelId(input: string): string | null {
  const trimmed = input.trim();
  const fromUrl = /[?&]channel_id=(UC[a-zA-Z0-9_-]{22})/i.exec(trimmed)?.[1];
  if (fromUrl) return fromUrl;
  const inPath = /\/(UC[a-zA-Z0-9_-]{22})(?:[/?#]|$)/i.exec(trimmed)?.[1];
  if (inPath) return inPath;
  if (/^UC[a-zA-Z0-9_-]{22}$/i.test(trimmed)) return trimmed;
  return null;
}

export function parseFilter(input: unknown): YoutubeFilter {
  const raw = typeof input === "string" ? input.trim().toLowerCase() : "";
  if (raw === "videos" || raw === "video" || raw === "long" || raw === "uulf") return "videos";
  if (raw === "livestreams" || raw === "lives" || raw === "live" || raw === "streams" || raw === "uulv") return "livestreams";
  if (raw === "shorts" || raw === "uush") return "shorts";
  return "all";
}

function feedUrl(channel: string, filter: YoutubeFilter): string {
  const base = channel.slice(2);
  if (filter === "videos") return `${FEED_BASE}?playlist_id=UULF${base}`;
  if (filter === "livestreams") return `${FEED_BASE}?playlist_id=UULV${base}`;
  if (filter === "shorts") return `${FEED_BASE}?playlist_id=UUSH${base}`;
  return `${FEED_BASE}?channel_id=${channel}`;
}

function decodeXml(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number(dec)))
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function tag(block: string, name: string): string | null {
  const match = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${name}>`, "i").exec(block);
  return match ? decodeXml(match[1]!) : null;
}

function attr(block: string, name: string, attribute: string): string | null {
  const match = new RegExp(`<${name}\\b[^>]*\\b${attribute}="([^"]*)"`, "i").exec(block);
  return match ? decodeXml(match[1]!) : null;
}

function parseEntries(xml: string): { channelTitle: string | null; videos: YoutubeVideo[] } {
  const head = xml.split("<entry", 1)[0] ?? "";
  const channelTitle = tag(head, "title");
  const blocks = xml.split(/<entry\b/i).slice(1);
  const videos: YoutubeVideo[] = [];

  for (const raw of blocks) {
    const block = raw.split(/<\/entry>/i, 1)[0] ?? "";
    const id = tag(block, "yt:videoId");
    if (!id) continue;
    const link =
      /<link\b[^>]*\brel="alternate"[^>]*\bhref="([^"]+)"/i.exec(block)?.[1] ??
      `https://www.youtube.com/watch?v=${id}`;
    const viewsRaw = attr(block, "media:statistics", "views");
    videos.push({
      id,
      title: tag(block, "title") ?? "",
      url: link,
      thumbnail: attr(block, "media:thumbnail", "url") ?? `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      published: tag(block, "published"),
      updated: tag(block, "updated"),
      views: viewsRaw && /^\d+$/.test(viewsRaw) ? Number(viewsRaw) : null,
      author: tag(block, "name")
    });
  }

  return { channelTitle, videos };
}

export async function getYoutubeChannelFeed(channel: string, filter: YoutubeFilter): Promise<YoutubeChannelFeed> {
  const feed = feedUrl(channel, filter);
  const key = `${channel}:${filter}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL) {
    return { ...hit.data, cached: true };
  }

  const res = await fetch(feed, {
    headers: {
      "User-Agent": getUserAgent(),
      Accept: "application/atom+xml, application/xml, text/xml, */*"
    }
  });

  if (!res.ok) {
    throw createError({
      statusCode: res.status === 404 ? 404 : 502,
      statusMessage: res.status === 404 ? "Not Found" : "Bad Gateway",
      message: res.status === 404 ? "no youtube feed for this channel/playlist" : `youtube responded ${res.status}`
    });
  }

  const xml = await res.text();
  const { channelTitle, videos } = parseEntries(xml);
  const displayTitle =
    filter === "all" ? channelTitle : (await getChannelTitle(channel)) ?? channelTitle;
  const data: YoutubeChannelFeed = {
    channel,
    channel_title: displayTitle,
    channel_url: `https://www.youtube.com/channel/${channel}`,
    filter,
    feed,
    cached: false,
    count: videos.length,
    latest: videos[0] ?? null,
    videos
  };

  if (cache.size > 500) cache.clear();
  cache.set(key, { at: Date.now(), data });
  return data;
}