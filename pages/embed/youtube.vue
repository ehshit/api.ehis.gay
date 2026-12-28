<script setup lang="ts">
definePageMeta({ layout: "embed" });

const route = useRoute();

const channel = computed(() => String(route.query.channel || ""));
const filter = computed(() => String(route.query.filter || "all"));
const mode = computed<"player" | "card">(() => (route.query.mode === "card" ? "card" : "player"));
const color = computed<"red" | "white">(() => (route.query.color === "white" ? "white" : "red"));
const width = computed(() => (route.query.width ? String(route.query.width) : undefined));
const height = computed(() => (route.query.height ? String(route.query.height) : undefined));
const transparent = computed(
  () =>
    route.query.transparent === "1" ||
    route.query.transparent === "true" ||
    route.query.bg === "transparent"
);
</script>

<template>
  <YoutubeEmbed
    :channel="channel"
    :filter="filter"
    :mode="mode"
    :color="color"
    :width="width"
    :height="height"
    :transparent="transparent"
  />
</template>