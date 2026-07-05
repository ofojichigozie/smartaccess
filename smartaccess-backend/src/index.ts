import http from "http";
import app from "./app";
import connectDB from "./config/database";
import { env } from "./config/env";
import { initSocket } from "./config/socket";
import logger from "./utils/logger";

const server = http.createServer(app);
initSocket(server);

// ── Bootstrap ─────────────────────────────────────────────────────────────────
const start = async (): Promise<void> => {
  await connectDB();

  server.listen(env.port, () => {
    logger.info(`Server running on port ${env.port} [${env.nodeEnv}]`);
  });
};

start().catch((error) => {
  logger.error("Failed to start server:", error);
  process.exit(1);
});
