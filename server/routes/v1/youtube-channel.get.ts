import {
  getYoutubeChannelFeed,
  normalizeChannelId,
  parseFilter
} from "~~/server/utils/youtube";
import { clientIp, rateLimitedResponse, readAllowed } from "~~/server/utils/boobs";

export default defineEventHandler(async (event) => {
  if (!readAllowed(clientIp(event))) throw rateLimitedResponse();

  const query = getQuery(event);
  const channel = normalizeChannelId(typeof query.channel === "string" ? query.channel : "");

  if (!channel) {
    throw createError({
      statusCode: 400,
      statusMessage: "Bad Request",
      message:
        "provide ?channel=UC... or add &filter=all|videos|livestreams|shorts"
    });
  }

  const filter = parseFilter(query.filter);
  const data = await getYoutubeChannelFeed(channel, filter);
  setResponseHeader(event, "Cache-Control", "public, max-age=60");
  return data;
});