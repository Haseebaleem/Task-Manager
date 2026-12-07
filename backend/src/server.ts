import { createServer } from "node:http";
import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { prisma } from "./config/prisma.js";
import { closeRedis, connectRedis } from "./config/redis.js";
import { refreshDemoIfDue } from "./services/demo.service.js";
import { initSocket } from "./socket/index.js";
import { invalidateCache } from "./utils/cache.js";

await connectRedis();
const server = createServer(createApp());
const io = initSocket(server);
server.listen(env.PORT, () => {
  logger.info(`Task-Manager API + Socket.io on http://localhost:${env.PORT} (web: ${env.CLIENT_URL})`);
});

// The public demo resets once per UTC day; the check also runs when a sleeping free host wakes up.
const demoTick = async () => {
  try {
    if (await refreshDemoIfDue()) {
      await invalidateCache();
      io.emit("demo:reset");
    }
  } catch (e) {
    logger.error(`Demo refresh failed: ${(e as Error).message}`);
  }
};
if (env.DEMO_MODE) {
  void demoTick();
  setInterval(demoTick, 60 * 60 * 1000).unref();
}

const shutdown = (signal: string) => {
  logger.info(`${signal}: shutting down`);
  void io.close();
  server.close(async () => {
    await Promise.allSettled([prisma.$disconnect(), closeRedis()]);
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
};
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
