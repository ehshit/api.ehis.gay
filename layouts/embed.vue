<script setup lang="ts">
const route = useRoute();

const transparent = computed(
  () =>
    route.query.transparent === "1" ||
    route.query.transparent === "true" ||
    route.query.bg === "transparent"
);

useHead({
  style: () =>
    transparent.value
      ? [{ innerHTML: "html, body, #__nuxt, .yt-embed-root { background: transparent !important; color-scheme: light !important; }" }]
      : []
});
</script>

<template>
  <div class="yt-embed-root">
    <slot />
  </div>
</template>

<style>
html,
body,
#__nuxt,
.yt-embed-root {
  margin: 0;
  padding: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #17181c;
  color: #f0ece8;
  font-family: system-ui, -apple-system, sans-serif;
}
</style>