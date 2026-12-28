import "dotenv/config";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaClient, type Prisma } from "@prisma/client";
import { furnitureItemSchema } from "@chang-mai/shared";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SEED_DIR = path.resolve(__dirname, "../../web/src/data/furniture");

const prisma = new PrismaClient();

async function main() {
  const files = readdirSync(SEED_DIR)
    .filter((f) => f.endsWith(".json"))
    .sort();

  for (const file of files) {
    const raw = JSON.parse(readFileSync(path.join(SEED_DIR, file), "utf8"));
    const item = furnitureItemSchema.parse(raw);

    const lastReviewedAt = item.reviewMeta.lastReviewedAt
      ? new Date(item.reviewMeta.lastReviewedAt)
      : null;

    const data = {
      slug: item.slug,
      nameTh: item.nameTh,
      nameEn: item.nameEn,
      category: item.category,
      complexity: item.complexity,
      defaultUnit: item.defaultUnit,
      widthMm: Math.round(item.overallSizeMm.widthMm),
      depthMm: Math.round(item.overallSizeMm.depthMm),
      heightMm: Math.round(item.overallSizeMm.heightMm),
      summary: item.summary,
      tags: item.tags,
      status: item.status ?? "published",
      reviewStatus: item.reviewMeta.status,
      priceDisclaimer: item.reviewMeta.priceDisclaimer,
      lastReviewedAt,
      sourceKind: item.source?.kind ?? "catalog",
      originalFileName: item.source?.originalFileName ?? null,
      tiers: item.tiers as unknown as Prisma.InputJsonValue,
    };

    await prisma.furnitureItem.upsert({
      where: { slug: item.slug },
      create: {
        id: item.id,
        ...data,
      },
      update: data,
    });

    console.log(`Seeded: ${item.slug} (${item.nameTh})`);
  }

  console.log(`Done. Seeded ${files.length} furniture item(s).`);
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
