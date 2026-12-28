import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FurnitureAsset, FurnitureItem } from "@chang-mai/shared";
import { createApp } from "../src/app.js";
import { LocalStorageAdapter } from "../src/storage/local.js";
import type {
  CreateAssetInput,
  CreateFurnitureInput,
  FurnitureListFilter,
  FurnitureRepository,
  FurnitureWithStoredAssets,
  StoredAssetRecord,
  UpdateAssetInput,
  UpdateFurnitureInput,
} from "../src/repositories/furnitureRepo.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SEED_WALL_SHELF_PATH = path.resolve(
  __dirname,
  "../../web/src/data/furniture/wall-shelf.json"
);

class InMemoryFurnitureRepository implements FurnitureRepository {
  private items = new Map<string, FurnitureItem>();
  private assets = new Map<string, StoredAssetRecord>();

  constructor(private readonly storage: LocalStorageAdapter) {}

  async ping(): Promise<void> {}

  private attachAssets(item: FurnitureItem): FurnitureItem {
    const publicAssets: FurnitureAsset[] = [...this.assets.values()]
      .filter((a) => a.furnitureId === item.id)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map(({ storageKey: _storageKey, ...pub }) => pub);
    return { ...item, assets: publicAssets };
  }

  async list(filter: FurnitureListFilter): Promise<FurnitureItem[]> {
    const q = filter.q?.trim().toLowerCase();
    return [...this.items.values()]
      .filter((item) => {
        if (filter.category && item.category !== filter.category) return false;
        if (filter.complexity && item.complexity !== filter.complexity) return false;
        if (filter.status && item.status !== filter.status) return false;
        if (q) {
          const hay = `${item.nameTh} ${item.nameEn} ${item.summary} ${item.tags.join(" ")}`.toLowerCase();
          return hay.includes(q);
        }
        return true;
      })
      .map((item) => this.attachAssets(item));
  }

  async findBySlug(slug: string): Promise<FurnitureItem | null> {
    const found = [...this.items.values()].find((i) => i.slug === slug);
    return found ? this.attachAssets(found) : null;
  }

  async findByIdWithAssets(id: string): Promise<FurnitureWithStoredAssets | null> {
    const found = this.items.get(id);
    if (!found) return null;
    const storedAssets = [...this.assets.values()]
      .filter((a) => a.furnitureId === id)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    return { ...found, assets: storedAssets };
  }

  async create(input: CreateFurnitureInput): Promise<FurnitureItem> {
    const id = input.id ?? randomUUID();
    const item: FurnitureItem = {
      ...input,
      id,
      status: input.status ?? "published",
      assets: [],
    };
    this.items.set(id, item);
    return this.attachAssets(item);
  }

  async update(id: string, input: UpdateFurnitureInput): Promise<FurnitureItem | null> {
    const existing = this.items.get(id);
    if (!existing) return null;
    const updated: FurnitureItem = { ...existing, ...input, id };
    this.items.set(id, updated);
    return this.attachAssets(updated);
  }

  async delete(id: string): Promise<void> {
    this.items.delete(id);
    for (const [assetId, asset] of this.assets.entries()) {
      if (asset.furnitureId === id) {
        this.assets.delete(assetId);
      }
    }
  }

  async createAsset(input: CreateAssetInput): Promise<FurnitureAsset> {
    const id = randomUUID();
    const record: StoredAssetRecord = {
      id,
      furnitureId: input.furnitureId,
      kind: input.kind,
      title: input.title,
      caption: input.caption ?? null,
      sortOrder: input.sortOrder,
      tierScope: input.tierScope ?? null,
      storageKey: input.storageKey,
      url: this.storage.getPublicUrl(input.storageKey),
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
      widthPx: input.widthPx ?? null,
      heightPx: input.heightPx ?? null,
      createdAt: new Date().toISOString(),
    };
    this.assets.set(id, record);
    const { storageKey: _storageKey, ...pub } = record;
    return pub;
  }

  async findAssetById(
    furnitureId: string,
    assetId: string
  ): Promise<StoredAssetRecord | null> {
    const found = this.assets.get(assetId);
    if (!found || found.furnitureId !== furnitureId) return null;
    return found;
  }

  async updateAsset(
    furnitureId: string,
    assetId: string,
    input: UpdateAssetInput
  ): Promise<FurnitureAsset | null> {
    const existing = this.assets.get(assetId);
    if (!existing || existing.furnitureId !== furnitureId) return null;
    const updated: StoredAssetRecord = { ...existing, ...input };
    this.assets.set(assetId, updated);
    const { storageKey: _storageKey, ...pub } = updated;
    return pub;
  }

  async deleteAsset(furnitureId: string, assetId: string): Promise<void> {
    const existing = this.assets.get(assetId);
    if (existing && existing.furnitureId === furnitureId) {
      this.assets.delete(assetId);
    }
  }
}

const VALID_PNG_BYTES = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);
const VALID_PDF_BYTES = Buffer.from("%PDF-1.4\n%test blueprint\n", "ascii");

describe("Chang Mai API", () => {
  const ADMIN_TOKEN = "test-admin-secret";
  let tempUploadsDir = "";
  let app: ReturnType<typeof createApp>;
  let seedItem: FurnitureItem;
  let createdId = "";
  let uploadedPngAssetId = "";
  let uploadedPngUrl = "";
  let uploadedPdfUrl = "";

  beforeAll(async () => {
    tempUploadsDir = await mkdtemp(path.join(os.tmpdir(), "chang-mai-api-test-"));
    const storage = new LocalStorageAdapter(tempUploadsDir);
    const repo = new InMemoryFurnitureRepository(storage);
    app = createApp({
      repo,
      storage,
      adminToken: ADMIN_TOKEN,
      localUploadsDir: tempUploadsDir,
    });
    seedItem = JSON.parse(await readFile(SEED_WALL_SHELF_PATH, "utf8")) as FurnitureItem;
  });

  afterAll(async () => {
    if (tempUploadsDir) {
      await rm(tempUploadsDir, { recursive: true, force: true });
    }
  });

  it("GET /api/health returns 200 ok", async () => {
    const res = await app.request("/api/health");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, db: "up" });
  });

  it("GET /api/admin/verify enforces Bearer token", async () => {
    const unauth = await app.request("/api/admin/verify");
    expect(unauth.status).toBe(401);

    const wrong = await app.request("/api/admin/verify", {
      headers: { Authorization: "Bearer wrong-token" },
    });
    expect(wrong.status).toBe(401);

    const ok = await app.request("/api/admin/verify", {
      headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
    });
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ ok: true });
  });

  it("POST /api/furniture validates auth and Zod schema, then creates and queries item", async () => {
    const noAuth = await app.request("/api/furniture", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(seedItem),
    });
    expect(noAuth.status).toBe(401);

    const invalid = await app.request("/api/furniture", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${ADMIN_TOKEN}`,
      },
      body: JSON.stringify({ nameTh: "missing required fields" }),
    });
    expect(invalid.status).toBe(400);

    const createdRes = await app.request("/api/furniture", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${ADMIN_TOKEN}`,
      },
      body: JSON.stringify(seedItem),
    });
    expect(createdRes.status).toBe(201);
    const createdJson = (await createdRes.json()) as { item: FurnitureItem };
    createdId = createdJson.item.id;
    expect(createdJson.item.slug).toBe(seedItem.slug);

    const listRes = await app.request(`/api/furniture?category=${seedItem.category}&q=wall`);
    expect(listRes.status).toBe(200);
    const listJson = (await listRes.json()) as { items: FurnitureItem[] };
    expect(listJson.items).toHaveLength(1);

    const detailRes = await app.request(`/api/furniture/${seedItem.slug}`);
    expect(detailRes.status).toBe(200);
    const detailJson = (await detailRes.json()) as { item: FurnitureItem };
    expect(detailJson.item.id).toBe(createdId);
  });

  it("POST /api/furniture/:id/assets uploads valid PNG/PDF and rejects invalid/oversized files", async () => {
    const pngForm = new FormData();
    pngForm.set("kind", "cover");
    pngForm.set("title", "ภาพปกตัวอย่าง");
    pngForm.set("file", new File([VALID_PNG_BYTES], "cover.png", { type: "image/png" }));

    const pngRes = await app.request(`/api/furniture/${createdId}/assets`, {
      method: "POST",
      headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
      body: pngForm,
    });
    expect(pngRes.status).toBe(201);
    const pngJson = (await pngRes.json()) as { asset: FurnitureAsset };
    uploadedPngAssetId = pngJson.asset.id;
    uploadedPngUrl = pngJson.asset.url;
    expect(uploadedPngUrl).toMatch(/^\/uploads\/furniture\/.+\.png$/);

    const servedPng = await app.request(uploadedPngUrl);
    expect(servedPng.status).toBe(200);
    expect(servedPng.headers.get("content-type")).toBe("image/png");

    const pdfForm = new FormData();
    pdfForm.set("kind", "blueprint_2d");
    pdfForm.set("title", "แปลน 2D");
    pdfForm.set("file", new File([VALID_PDF_BYTES], "plan.pdf", { type: "application/pdf" }));

    const pdfRes = await app.request(`/api/furniture/${createdId}/assets`, {
      method: "POST",
      headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
      body: pdfForm,
    });
    expect(pdfRes.status).toBe(201);
    const pdfJson = (await pdfRes.json()) as { asset: FurnitureAsset };
    uploadedPdfUrl = pdfJson.asset.url;

    const badMimeForm = new FormData();
    badMimeForm.set("kind", "photo");
    badMimeForm.set("file", new File(["#!/bin/sh"], "bad.sh", { type: "application/x-sh" }));
    const badMimeRes = await app.request(`/api/furniture/${createdId}/assets`, {
      method: "POST",
      headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
      body: badMimeForm,
    });
    expect(badMimeRes.status).toBe(400);

    const spoofForm = new FormData();
    spoofForm.set("kind", "photo");
    spoofForm.set("file", new File(["not-a-real-png"], "fake.png", { type: "image/png" }));
    const spoofRes = await app.request(`/api/furniture/${createdId}/assets`, {
      method: "POST",
      headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
      body: spoofForm,
    });
    expect(spoofRes.status).toBe(400);

    const oversizedBuf = Buffer.alloc(10 * 1024 * 1024 + 10);
    VALID_PNG_BYTES.copy(oversizedBuf, 0);
    const bigForm = new FormData();
    bigForm.set("kind", "photo");
    bigForm.set("file", new File([oversizedBuf], "huge.png", { type: "image/png" }));
    const bigRes = await app.request(`/api/furniture/${createdId}/assets`, {
      method: "POST",
      headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
      body: bigForm,
    });
    expect(bigRes.status).toBe(413);
  });

  it("PATCH and DELETE asset update metadata and remove stored file", async () => {
    const patchRes = await app.request(
      `/api/furniture/${createdId}/assets/${uploadedPngAssetId}`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${ADMIN_TOKEN}`,
        },
        body: JSON.stringify({ title: "ภาพปกใหม่", kind: "photo", sortOrder: 2 }),
      }
    );
    expect(patchRes.status).toBe(200);
    const patchJson = (await patchRes.json()) as { asset: FurnitureAsset };
    expect(patchJson.asset.title).toBe("ภาพปกใหม่");
    expect(patchJson.asset.kind).toBe("photo");
    expect(patchJson.asset.sortOrder).toBe(2);

    const delRes = await app.request(
      `/api/furniture/${createdId}/assets/${uploadedPngAssetId}`,
      {
        method: "DELETE",
        headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
      }
    );
    expect(delRes.status).toBe(200);

    const afterDel = await app.request(uploadedPngUrl);
    expect(afterDel.status).toBe(404);
  });

  it("DELETE /api/furniture/:id removes remaining asset files from storage", async () => {
    const delRes = await app.request(`/api/furniture/${createdId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
    });
    expect(delRes.status).toBe(200);

    const pdfAfter = await app.request(uploadedPdfUrl);
    expect(pdfAfter.status).toBe(404);

    const missing = await app.request(`/api/furniture/${seedItem.slug}`);
    expect(missing.status).toBe(404);
  });
});
