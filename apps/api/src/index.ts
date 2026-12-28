import "dotenv/config";
import { serve } from "@hono/node-server";
import { PrismaClient } from "@prisma/client";
import { createApp } from "./app.js";
import { PrismaFurnitureRepository } from "./repositories/furnitureRepo.js";
import { createStorageFromEnv } from "./storage/adapter.js";

const port = Number(process.env.PORT ?? 4000);
const hostname = process.env.HOST ?? "0.0.0.0";
const prisma = new PrismaClient();
const { storage, localUploadsDir } = createStorageFromEnv(process.env);
const repo = new PrismaFurnitureRepository(prisma, storage);

const app = createApp({
  repo,
  storage,
  adminToken: process.env.ADMIN_TOKEN,
  corsOrigin: process.env.CORS_ORIGIN ?? "http://localhost:5173",
  localUploadsDir,
});

const server = serve(
  {
    fetch: app.fetch,
    port,
    hostname,
  },
  (info) => {
    console.log(`Chang Mai API listening on http://${hostname}:${info.port}`);
  }
);

async function shutdown() {
  server.close();
  await prisma.$disconnect();
  process.exit(0);
}

process.on("SIGINT", () => void shutdown());
process.on("SIGTERM", () => void shutdown());
