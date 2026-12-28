import type {
  Prisma,
  PrismaClient,
  FurnitureAsset as PrismaAsset,
  FurnitureItem as PrismaFurniture,
} from "@prisma/client";
import type {
  AssetKind,
  ComplexityLevel,
  DisplayUnit,
  FurnitureAsset,
  FurnitureCategory,
  FurnitureItem,
  FurnitureStatus,
  SkillTier,
  TierPlan,
} from "@chang-mai/shared";
import type { StorageAdapter } from "../storage/adapter.js";

export interface FurnitureListFilter {
  q?: string;
  category?: FurnitureCategory;
  complexity?: ComplexityLevel;
  status?: FurnitureStatus;
}

export interface CreateFurnitureInput extends Omit<FurnitureItem, "id" | "assets"> {
  id?: string;
}

export type UpdateFurnitureInput = Partial<CreateFurnitureInput>;

export interface StoredAssetRecord extends FurnitureAsset {
  storageKey: string;
}

export interface CreateAssetInput {
  furnitureId: string;
  kind: AssetKind;
  title: string;
  caption?: string | null;
  sortOrder: number;
  tierScope?: SkillTier | null;
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  widthPx?: number | null;
  heightPx?: number | null;
}

export interface UpdateAssetInput {
  title?: string;
  caption?: string | null;
  kind?: AssetKind;
  sortOrder?: number;
  tierScope?: SkillTier | null;
}

export interface FurnitureWithStoredAssets extends Omit<FurnitureItem, "assets"> {
  assets: StoredAssetRecord[];
}

export interface FurnitureRepository {
  ping(): Promise<void>;
  list(filter: FurnitureListFilter): Promise<FurnitureItem[]>;
  findBySlug(slug: string): Promise<FurnitureItem | null>;
  findByIdWithAssets(id: string): Promise<FurnitureWithStoredAssets | null>;
  create(input: CreateFurnitureInput): Promise<FurnitureItem>;
  update(id: string, input: UpdateFurnitureInput): Promise<FurnitureItem | null>;
  delete(id: string): Promise<void>;
  createAsset(input: CreateAssetInput): Promise<FurnitureAsset>;
  findAssetById(furnitureId: string, assetId: string): Promise<StoredAssetRecord | null>;
  updateAsset(
    furnitureId: string,
    assetId: string,
    input: UpdateAssetInput
  ): Promise<FurnitureAsset | null>;
  deleteAsset(furnitureId: string, assetId: string): Promise<void>;
}

export class PrismaFurnitureRepository implements FurnitureRepository {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly storage: StorageAdapter
  ) {}

  private mapAsset(row: PrismaAsset): StoredAssetRecord {
    return {
      id: row.id,
      furnitureId: row.furnitureId,
      kind: row.kind as AssetKind,
      title: row.title,
      caption: row.caption,
      sortOrder: row.sortOrder,
      tierScope: (row.tierScope as SkillTier | null) ?? null,
      storageKey: row.storageKey,
      url: this.storage.getPublicUrl(row.storageKey),
      mimeType: row.mimeType,
      sizeBytes: row.sizeBytes,
      widthPx: row.widthPx,
      heightPx: row.heightPx,
      createdAt: row.createdAt.toISOString(),
    };
  }

  private toPublicAsset(row: PrismaAsset): FurnitureAsset {
    const { storageKey: _storageKey, ...pub } = this.mapAsset(row);
    return pub;
  }

  private mapFurniture(
    row: PrismaFurniture & { assets?: PrismaAsset[] }
  ): FurnitureItem {
    return {
      id: row.id,
      slug: row.slug,
      nameTh: row.nameTh,
      nameEn: row.nameEn,
      category: row.category as FurnitureCategory,
      complexity: row.complexity as ComplexityLevel,
      defaultUnit: row.defaultUnit as DisplayUnit,
      overallSizeMm: {
        widthMm: row.widthMm,
        depthMm: row.depthMm,
        heightMm: row.heightMm,
      },
      summary: row.summary,
      tags: row.tags,
      status: row.status as FurnitureStatus,
      source: {
        kind: row.sourceKind as NonNullable<FurnitureItem["source"]>["kind"],
        originalFileName: row.originalFileName ?? undefined,
      },
      reviewMeta: {
        status: row.reviewStatus as FurnitureItem["reviewMeta"]["status"],
        priceDisclaimer: row.priceDisclaimer,
        lastReviewedAt: row.lastReviewedAt?.toISOString(),
      },
      tiers: row.tiers as unknown as Record<SkillTier, TierPlan>,
      assets: (row.assets ?? []).map((a) => this.toPublicAsset(a)),
    };
  }

  async ping(): Promise<void> {
    await this.prisma.$queryRaw`SELECT 1`;
  }

  async list(filter: FurnitureListFilter): Promise<FurnitureItem[]> {
    const where: Prisma.FurnitureItemWhereInput = {};
    if (filter.category) where.category = filter.category;
    if (filter.complexity) where.complexity = filter.complexity;
    if (filter.status) where.status = filter.status;
    if (filter.q && filter.q.trim().length > 0) {
      const q = filter.q.trim();
      where.OR = [
        { nameTh: { contains: q, mode: "insensitive" } },
        { nameEn: { contains: q, mode: "insensitive" } },
        { summary: { contains: q, mode: "insensitive" } },
        { tags: { has: q } },
      ];
    }

    const rows = await this.prisma.furnitureItem.findMany({
      where,
      include: { assets: { orderBy: { sortOrder: "asc" } } },
      orderBy: { createdAt: "desc" },
    });

    return rows.map((r) => this.mapFurniture(r));
  }

  async findBySlug(slug: string): Promise<FurnitureItem | null> {
    const row = await this.prisma.furnitureItem.findUnique({
      where: { slug },
      include: { assets: { orderBy: { sortOrder: "asc" } } },
    });
    return row ? this.mapFurniture(row) : null;
  }

  async findByIdWithAssets(id: string): Promise<FurnitureWithStoredAssets | null> {
    const row = await this.prisma.furnitureItem.findUnique({
      where: { id },
      include: { assets: { orderBy: { sortOrder: "asc" } } },
    });
    if (!row) return null;
    const base = this.mapFurniture(row);
    return {
      ...base,
      assets: row.assets.map((a) => this.mapAsset(a)),
    };
  }

  async create(input: CreateFurnitureInput): Promise<FurnitureItem> {
    const row = await this.prisma.furnitureItem.create({
      data: {
        ...(input.id ? { id: input.id } : {}),
        slug: input.slug,
        nameTh: input.nameTh,
        nameEn: input.nameEn,
        category: input.category,
        complexity: input.complexity,
        defaultUnit: input.defaultUnit,
        widthMm: Math.round(input.overallSizeMm.widthMm),
        depthMm: Math.round(input.overallSizeMm.depthMm),
        heightMm: Math.round(input.overallSizeMm.heightMm),
        summary: input.summary,
        tags: input.tags,
        status: input.status ?? "published",
        reviewStatus: input.reviewMeta.status,
        priceDisclaimer: input.reviewMeta.priceDisclaimer,
        lastReviewedAt: input.reviewMeta.lastReviewedAt
          ? new Date(input.reviewMeta.lastReviewedAt)
          : null,
        sourceKind: input.source?.kind ?? "catalog",
        originalFileName: input.source?.originalFileName ?? null,
        tiers: input.tiers as unknown as Prisma.InputJsonValue,
      },
      include: { assets: { orderBy: { sortOrder: "asc" } } },
    });
    return this.mapFurniture(row);
  }

  async update(id: string, input: UpdateFurnitureInput): Promise<FurnitureItem | null> {
    const data: Prisma.FurnitureItemUpdateInput = {};
    if (input.slug !== undefined) data.slug = input.slug;
    if (input.nameTh !== undefined) data.nameTh = input.nameTh;
    if (input.nameEn !== undefined) data.nameEn = input.nameEn;
    if (input.category !== undefined) data.category = input.category;
    if (input.complexity !== undefined) data.complexity = input.complexity;
    if (input.defaultUnit !== undefined) data.defaultUnit = input.defaultUnit;
    if (input.overallSizeMm !== undefined) {
      data.widthMm = Math.round(input.overallSizeMm.widthMm);
      data.depthMm = Math.round(input.overallSizeMm.depthMm);
      data.heightMm = Math.round(input.overallSizeMm.heightMm);
    }
    if (input.summary !== undefined) data.summary = input.summary;
    if (input.tags !== undefined) data.tags = input.tags;
    if (input.status !== undefined) data.status = input.status;
    if (input.reviewMeta !== undefined) {
      data.reviewStatus = input.reviewMeta.status;
      data.priceDisclaimer = input.reviewMeta.priceDisclaimer;
      data.lastReviewedAt = input.reviewMeta.lastReviewedAt
        ? new Date(input.reviewMeta.lastReviewedAt)
        : null;
    }
    if (input.source !== undefined) {
      data.sourceKind = input.source.kind;
      data.originalFileName = input.source.originalFileName ?? null;
    }
    if (input.tiers !== undefined) {
      data.tiers = input.tiers as unknown as Prisma.InputJsonValue;
    }

    const row = await this.prisma.furnitureItem.update({
      where: { id },
      data,
      include: { assets: { orderBy: { sortOrder: "asc" } } },
    });
    return this.mapFurniture(row);
  }

  async delete(id: string): Promise<void> {
    await this.prisma.furnitureItem.delete({ where: { id } });
  }

  async createAsset(input: CreateAssetInput): Promise<FurnitureAsset> {
    const row = await this.prisma.furnitureAsset.create({
      data: {
        furnitureId: input.furnitureId,
        kind: input.kind,
        title: input.title,
        caption: input.caption ?? null,
        sortOrder: input.sortOrder,
        tierScope: input.tierScope ?? null,
        storageKey: input.storageKey,
        mimeType: input.mimeType,
        sizeBytes: input.sizeBytes,
        widthPx: input.widthPx ?? null,
        heightPx: input.heightPx ?? null,
      },
    });
    return this.toPublicAsset(row);
  }

  async findAssetById(
    furnitureId: string,
    assetId: string
  ): Promise<StoredAssetRecord | null> {
    const row = await this.prisma.furnitureAsset.findFirst({
      where: { id: assetId, furnitureId },
    });
    return row ? this.mapAsset(row) : null;
  }

  async updateAsset(
    furnitureId: string,
    assetId: string,
    input: UpdateAssetInput
  ): Promise<FurnitureAsset | null> {
    const existing = await this.prisma.furnitureAsset.findFirst({
      where: { id: assetId, furnitureId },
    });
    if (!existing) return null;

    const row = await this.prisma.furnitureAsset.update({
      where: { id: assetId },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.caption !== undefined ? { caption: input.caption } : {}),
        ...(input.kind !== undefined ? { kind: input.kind } : {}),
        ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
        ...(input.tierScope !== undefined ? { tierScope: input.tierScope } : {}),
      },
    });
    return this.toPublicAsset(row);
  }

  async deleteAsset(furnitureId: string, assetId: string): Promise<void> {
    await this.prisma.furnitureAsset.deleteMany({
      where: { id: assetId, furnitureId },
    });
  }
}
