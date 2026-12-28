<script setup lang="ts">
interface YoutubeVideo {
  id: string;
  title: string;
  url: string;
  thumbnail: string;
  published: string | null;
  updated: string | null;
  views: number | null;
  author: string | null;
}

interface YoutubeChannelFeed {
  channel: string;
  channel_title: string | null;
  channel_url: string;
  filter: string;
  cached: boolean;
  count: number;
  latest: YoutubeVideo | null;
  videos: YoutubeVideo[];
}

const props = withDefaults(
  defineProps<{
    channel?: string;
    filter?: string;
    mode?: "player" | "card";
    color?: "red" | "white";
    width?: string;
    height?: string;
    transparent?: boolean;
  }>(),
  { channel: "", filter: "all", mode: "player", color: "red" }
);

function cssSize(value?: string): string | undefined {
  if (!value) return undefined;
  const s = value.trim();
  if (/^\d+(\.\d+)?$/.test(s)) return `${s}px`;
  if (/^\d+(\.\d+)?(px|%|em|rem|vh|vw)$/i.test(s)) return s;
  return undefined;
}

const widthStyle = computed(() => cssSize(props.width));
const heightStyle = computed(() => cssSize(props.height));

const playerStyle = computed(() => {
  const style: Record<string, string> = {};
  if (props.transparent && !widthStyle.value && !heightStyle.value) {
    style.width = "100vw";
    style.height = "100vh";
    style["max-width"] = "none";
    style["aspect-ratio"] = "auto";
    style.margin = "0";
    return style;
  }
  if (widthStyle.value) style.width = widthStyle.value;
  if (heightStyle.value) {
    style.height = heightStyle.value;
    style["aspect-ratio"] = "auto";
  } else {
    style.height = "auto";
    style["aspect-ratio"] = "16 / 9";
  }
  return style;
});

const cardStyle = computed(() => (widthStyle.value ? { maxWidth: widthStyle.value, width: "100%" } : undefined));

const query = computed(() => ({ channel: props.channel, filter: props.filter }));

const { data, error } = await useFetch<YoutubeChannelFeed>("/v1/youtube-channel", {
  query,
  watch: [query]
});

const video = computed(() => data.value?.latest ?? null);
const channelTitle = computed(() => data.value?.channel_title || "YouTube");
const channelUrl = computed(() => data.value?.channel_url || `https://www.youtube.com/channel/${props.channel}`);
const missing = computed(() => !props.channel || !!error.value || !video.value);

const embedSrc = computed(() => {
  const v = video.value;
  if (!v) return "";
  const params = new URLSearchParams();
  if (props.color === "white") params.set("color", "white");
  params.set("rel", "0");
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.id)}?${params.toString()}`;
});

const label = computed(() => {
  if (props.filter === "livestreams") return "Latest livestream";
  if (props.filter === "shorts") return "Latest short";
  if (props.filter === "videos") return "Latest video";
  return "Latest upload";
});

const date = computed(() => (video.value?.published ? video.value.published.slice(0, 10) : ""));

let timer: ReturnType<typeof setInterval> | undefined;
onMounted(() => {
  timer = setInterval(() => location.reload(), 3600000);
});
onUnmounted(() => {
  if (timer) clearInterval(timer);
});

useHead({
  title: () => (video.value ? `${video.value.title} · ${channelTitle.value}` : channelTitle.value)
});
</script>

<template>
  <div v-if="missing" class="empty">
    <div class="face">:(</div>
    <p>No {{ props.filter }} found for {{ channelTitle }}.</p>
    <v-btn
      variant="elevated"
      color="primary"
      :href="channelUrl"
      target="_blank"
      rel="noopener"
    >
      Visit channel
    </v-btn>
  </div>

  <iframe
    v-else-if="props.mode === 'player'"
    class="player"
    :style="playerStyle"
    :src="embedSrc"
    :title="video!.title"
    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
    referrerpolicy="strict-origin-when-cross-origin"
    allowfullscreen
  />

  <a
    v-else
    class="card"
    :style="cardStyle"
    :href="video!.url"
    target="_blank"
    rel="noopener"
  >
    <img :src="video!.thumbnail" :alt="video!.title" loading="lazy" />
    <div class="body">
      <div class="k">{{ label }} · {{ channelTitle }}</div>
      <p class="t">{{ video!.title }}</p>
      <div class="m">
        {{ date }}<template v-if="video!.views !== null"> · {{ video!.views.toLocaleString("en-US") }} views</template>
        · Watch on YouTube ↗
      </div>
    </div>
  </a>
</template>

<style scoped>
.player {
  display: block;
  width: 100%;
  height: auto;
  max-width: 560px;
  aspect-ratio: 16 / 9;
  border: 0;
  margin: 0 auto;
}

.empty {
  display: grid;
  place-items: center;
  align-content: center;
  height: 100%;
  text-align: center;
  padding: 1rem;
  background: #17181c;
}

.face {
  font-size: 48px;
  line-height: 1;
  margin-bottom: 12px;
}

.empty p {
  margin: 0 0 16px;
  max-width: 340px;
  line-height: 1.5;
}

.card {
  display: block;
  max-width: 420px;
  margin: 0 auto;
  background: #1e1f24;
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 6px 24px #0006;
  color: inherit;
  text-decoration: none;
}

.card:hover .t {
  color: #f59e0b;
}

.card img {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  object-fit: cover;
  background: #2a2c33;
}

.body {
  padding: 12px 14px 14px;
}

.k {
  font-size: 11px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #03dac6;
  margin-bottom: 6px;
}

.t {
  font-size: 15px;
  font-weight: 600;
  line-height: 1.35;
  margin: 0 0 8px;
  transition: color 0.15s;
}

.m {
  font-size: 12px;
  color: #a9a4a0;
}
</style>