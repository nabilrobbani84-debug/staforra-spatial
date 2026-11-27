import http from 'node:http';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { logger } from './lib/logger.js';
import { prisma } from './lib/prisma.js';
import { initRealtimeServer } from './modules/realtime/socket.js';

const app = createApp();
const server = http.createServer(app);

initRealtimeServer(server);

server.listen(env.PORT, () => {
  logger.info(
    { port: env.PORT, env: env.NODE_ENV, docs: `http://localhost:${env.PORT}/api/docs` },
    'STAFFORA SPATIAL API & Socket.IO server started',
  );
});

async function shutdown(signal: string) {
  logger.info({ signal }, 'Shutting down STAFFORA SPATIAL API...');
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
