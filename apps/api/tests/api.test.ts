import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type {
  ColorFinishOption,
  FurnitureAsset,
  FurnitureItem,
  MaterialOption,
} from "@chang-mai/shared";
import { createApp } from "../src/app.js";
import { LocalStorageAdapter } from "../src/storage/local.js";
import type {
  CreateAssetInput,
  CreateFinishInput,
  CreateFurnitureInput,
  CreateMaterialInput,
  FurnitureListFilter,
  FurnitureRepository,
  FurnitureWithStoredAssets,
  StoredAssetRecord,
  UpdateAssetInput,
  UpdateFinishInput,
  UpdateFurnitureInput,
  UpdateMaterialInput,
} from "../src/repositories/furnitureRepo.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SEED_WALL_SHELF_PATH = path.resolve(
  __dirname,
  "../../web/src/data/furniture/wall-shelf.json"
);

class InMemoryFurnitureRepository implements FurnitureRepository {
  private items = new Map<string, FurnitureItem>();
  private assets = new Map<string, StoredAssetRecord>();
  private materials = new Map<string, MaterialOption>();
  private finishes = new Map<string, ColorFinishOption>();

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
      finishId: input.finishId ?? null,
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

  async listMaterials(activeOnly = false): Promise<MaterialOption[]> {
    return [...this.materials.values()]
      .filter((m) => (activeOnly ? m.isActive : true))
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }

  async createMaterial(input: CreateMaterialInput): Promise<MaterialOption> {
    const id = randomUUID();
    const record: MaterialOption = { ...input, id };
    this.materials.set(id, record);
    return record;
  }

  async updateMaterial(
    id: string,
    input: UpdateMaterialInput
  ): Promise<MaterialOption | null> {
    const existing = this.materials.get(id);
    if (!existing) return null;
    const updated: MaterialOption = { ...existing, ...input, id };
    this.materials.set(id, updated);
    return updated;
  }

  async deleteMaterial(id: string): Promise<void> {
    this.materials.delete(id);
  }

  async listFinishes(activeOnly = false): Promise<ColorFinishOption[]> {
    return [...this.finishes.values()]
      .filter((f) => (activeOnly ? f.isActive : true))
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }

  async createFinish(input: CreateFinishInput): Promise<ColorFinishOption> {
    const id = randomUUID();
    const record: ColorFinishOption = { ...input, id };
    this.finishes.set(id, record);
    return record;
  }

  async updateFinish(
    id: string,
    input: UpdateFinishInput
  ): Promise<ColorFinishOption | null> {
    const existing = this.finishes.get(id);
    if (!existing) return null;
    const updated: ColorFinishOption = { ...existing, ...input, id };
    this.finishes.set(id, updated);
    return updated;
  }

  async deleteFinish(id: string): Promise<void> {
    this.finishes.delete(id);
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

  it("supports full CRUD for /api/materials with auth and activeOnly filtering", async () => {
    const unauth = await app.request("/api/materials", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: "teak" }),
    });
    expect(unauth.status).toBe(401);

    const bad = await app.request("/api/materials", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${ADMIN_TOKEN}`,
      },
      body: JSON.stringify({ code: "bad", nameTh: "x", nameEn: "x", priceMinThb: 500, priceMaxThb: 100 }),
    });
    expect(bad.status).toBe(400);

    const createRes = await app.request("/api/materials", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${ADMIN_TOKEN}`,
      },
      body: JSON.stringify({
        code: "teak_test",
        nameTh: "ไม้สักทดสอบ",
        nameEn: "Teak Test",
        thicknessMm: 20,
        sheetWidthMm: 1220,
        sheetHeightMm: 2440,
        priceMinThb: 1800,
        priceMaxThb: 2400,
        priceMultiplier: 1.8,
        isActive: true,
        sortOrder: 0,
      }),
    });
    expect(createRes.status).toBe(201);
    const { item: mat } = (await createRes.json()) as { item: MaterialOption };

    const patchRes = await app.request(`/api/materials/${mat.id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${ADMIN_TOKEN}`,
      },
      body: JSON.stringify({ isActive: false, priceMaxThb: 2600 }),
    });
    expect(patchRes.status).toBe(200);

    const activeList = (await (await app.request("/api/materials?activeOnly=true")).json()) as {
      items: MaterialOption[];
    };
    expect(activeList.items).toHaveLength(0);

    const allList = (await (await app.request("/api/materials")).json()) as {
      items: MaterialOption[];
    };
    expect(allList.items).toHaveLength(1);
    expect(allList.items[0].priceMaxThb).toBe(2600);

    const delRes = await app.request(`/api/materials/${mat.id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
    });
    expect(delRes.status).toBe(200);
  });

  it("supports full CRUD for /api/finishes with hex validation", async () => {
    const badHex = await app.request("/api/finishes", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${ADMIN_TOKEN}`,
      },
      body: JSON.stringify({
        code: "bad",
        nameTh: "สีผิด",
        nameEn: "Bad",
        finishType: "opaque_paint",
        swatchHex: "not-a-hex",
        svgPalette: {
          top: "#ffffff",
          front: "#ffffff",
          side: "#ffffff",
          accent: "#ffffff",
          stroke: "#000000",
        },
      }),
    });
    expect(badHex.status).toBe(400);

    const createRes = await app.request("/api/finishes", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${ADMIN_TOKEN}`,
      },
      body: JSON.stringify({
        code: "walnut_test",
        nameTh: "วอลนัททดสอบ",
        nameEn: "Walnut Test",
        finishType: "wood_stain",
        swatchHex: "#6f4a2e",
        svgPalette: {
          top: "#8a6040",
          front: "#6f4a2e",
          side: "#593922",
          accent: "#472c1a",
          stroke: "#2d1a0e",
        },
        extraCostMinThb: 150,
        extraCostMaxThb: 300,
        isActive: true,
        sortOrder: 0,
      }),
    });
    expect(createRes.status).toBe(201);
    const { item: fin } = (await createRes.json()) as { item: ColorFinishOption };

    const listRes = await app.request("/api/finishes?activeOnly=true");
    expect(listRes.status).toBe(200);
    const listJson = (await listRes.json()) as { items: ColorFinishOption[] };
    expect(listJson.items).toHaveLength(1);

    const delRes = await app.request(`/api/finishes/${fin.id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
    });
    expect(delRes.status).toBe(200);
  });

  it("POST /api/furniture validates auth, Zod schema, and sizeConstraints, then queries item", async () => {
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
      body: JSON.stringify({
        ...seedItem,
        sizeConstraints: { minWidthMm: 400, maxWidthMm: 1600 },
      }),
    });
    expect(createdRes.status).toBe(201);
    const createdJson = (await createdRes.json()) as { item: FurnitureItem };
    createdId = createdJson.item.id;
    expect(createdJson.item.slug).toBe(seedItem.slug);
    expect(createdJson.item.sizeConstraints?.maxWidthMm).toBe(1600);

    const listRes = await app.request(`/api/furniture?category=${seedItem.category}&q=wall`);
    expect(listRes.status).toBe(200);
    const listJson = (await listRes.json()) as { items: FurnitureItem[] };
    expect(listJson.items).toHaveLength(1);

    const detailRes = await app.request(`/api/furniture/${seedItem.slug}`);
    expect(detailRes.status).toBe(200);
    const detailJson = (await detailRes.json()) as { item: FurnitureItem };
    expect(detailJson.item.id).toBe(createdId);
  });

  it("POST /api/furniture/:id/assets uploads valid PNG/PDF with finishId and rejects invalid/oversized files", async () => {
    const pngForm = new FormData();
    pngForm.set("kind", "cover");
    pngForm.set("title", "ภาพปกตัวอย่าง");
    pngForm.set("finishId", "fin-walnut");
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
    expect(pngJson.asset.finishId).toBe("fin-walnut");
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

  it("POST /api/furniture/:id/assets supports valid .glb 3D model and rejects spoofed .glb", async () => {
    const createRes = await app.request("/api/furniture", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${ADMIN_TOKEN}`,
      },
      body: JSON.stringify({ ...seedItem, id: "glb-test-item", slug: "glb-test-item" }),
    });
    expect(createRes.status).toBe(201);

    const validGlb = Buffer.from([0x67, 0x6c, 0x54, 0x46, 0x02, 0x00, 0x00, 0x00, 0x0c, 0x00, 0x00, 0x00]);
    const glbForm = new FormData();
    glbForm.set("kind", "model_3d");
    glbForm.set("title", "โมเดล 3D ทดสอบ");
    glbForm.set("file", new File([validGlb], "cabinet.glb", { type: "application/octet-stream" }));

    const glbRes = await app.request("/api/furniture/glb-test-item/assets", {
      method: "POST",
      headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
      body: glbForm,
    });
    expect(glbRes.status).toBe(201);
    const glbJson = (await glbRes.json()) as { asset: FurnitureAsset };
    expect(glbJson.asset.mimeType).toBe("model/gltf-binary");
    expect(glbJson.asset.url).toMatch(/\.glb$/);

    const servedGlb = await app.request(glbJson.asset.url);
    expect(servedGlb.status).toBe(200);
    expect(servedGlb.headers.get("content-type")).toBe("model/gltf-binary");

    const spoofForm = new FormData();
    spoofForm.set("kind", "model_3d");
    spoofForm.set("file", new File(["not-a-glb"], "fake.glb", { type: "model/gltf-binary" }));
    const spoofRes = await app.request("/api/furniture/glb-test-item/assets", {
      method: "POST",
      headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
      body: spoofForm,
    });
    expect(spoofRes.status).toBe(400);

    await app.request("/api/furniture/glb-test-item", {
      method: "DELETE",
      headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
    });
  });
});
