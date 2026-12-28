import "dotenv/config";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaClient, type Prisma } from "@prisma/client";
import {
  DEFAULT_FINISHES,
  DEFAULT_MATERIALS,
  furnitureItemSchema,
} from "@chang-mai/shared";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SEED_DIR = path.resolve(__dirname, "../../web/src/data/furniture");

const prisma = new PrismaClient();

async function main() {
  for (const mat of DEFAULT_MATERIALS) {
    const data = {
      code: mat.code,
      nameTh: mat.nameTh,
      nameEn: mat.nameEn,
      thicknessMm: mat.thicknessMm,
      sheetWidthMm: mat.sheetWidthMm,
      sheetHeightMm: mat.sheetHeightMm,
      priceMinThb: mat.priceMinThb,
      priceMaxThb: mat.priceMaxThb,
      priceMultiplier: mat.priceMultiplier,
      supplierNote: mat.supplierNote ?? null,
      isActive: mat.isActive,
      sortOrder: mat.sortOrder,
    };
    await prisma.material.upsert({
      where: { code: mat.code },
      create: { id: mat.id, ...data },
      update: data,
    });
    console.log(`Seeded material: ${mat.code} (${mat.nameTh})`);
  }

  for (const fin of DEFAULT_FINISHES) {
    const data = {
      code: fin.code,
      nameTh: fin.nameTh,
      nameEn: fin.nameEn,
      finishType: fin.finishType,
      swatchHex: fin.swatchHex,
      svgPalette: fin.svgPalette as unknown as Prisma.InputJsonValue,
      extraCostMinThb: fin.extraCostMinThb,
      extraCostMaxThb: fin.extraCostMaxThb,
      isActive: fin.isActive,
      sortOrder: fin.sortOrder,
    };
    await prisma.colorFinish.upsert({
      where: { code: fin.code },
      create: { id: fin.id, ...data },
      update: data,
    });
    console.log(`Seeded finish: ${fin.code} (${fin.nameTh})`);
  }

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

    console.log(`Seeded furniture: ${item.slug} (${item.nameTh})`);
  }

  console.log(
    `Done. Seeded ${DEFAULT_MATERIALS.length} material(s), ${DEFAULT_FINISHES.length} finish(es), ${files.length} furniture item(s).`
  );
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
