import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { Hono } from "hono";
import { cors } from "hono/cors";
import {
  assetKindSchema,
  complexityLevelSchema,
  createFinishInputSchema,
  createFurnitureInputSchema,
  createMaterialInputSchema,
  furnitureCategorySchema,
  furnitureStatusSchema,
  skillTierSchema,
  updateAssetInputSchema,
  updateFinishInputSchema,
  updateFurnitureInputSchema,
  updateMaterialInputSchema,
} from "@chang-mai/shared";
import { requireAdmin } from "./middleware/auth.js";
import {
  getMimeTypeForExtension,
  UploadValidationError,
  validateUploadFile,
} from "./lib/uploadValidation.js";
import type { FurnitureRepository } from "./repositories/furnitureRepo.js";
import type { StorageAdapter } from "./storage/adapter.js";

export interface AppDependencies {
  repo: FurnitureRepository;
  storage: StorageAdapter;
  adminToken?: string;
  corsOrigin?: string;
  localUploadsDir?: string;
}

function getPrismaErrorCode(err: unknown): string | undefined {
  if (err && typeof err === "object" && "code" in err && typeof err.code === "string") {
    return err.code;
  }
  return undefined;
}

export function createApp(deps: AppDependencies): Hono {
  const app = new Hono();
  const adminGuard = requireAdmin(deps.adminToken);

  const corsMiddleware = cors({
    origin: deps.corsOrigin
      ? deps.corsOrigin.split(",").map((s) => s.trim())
      : "*",
    allowMethods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
  });

  app.use("/api/*", corsMiddleware);
  app.use("/uploads/*", corsMiddleware);

  app.onError((err, c) => {
    if (err instanceof UploadValidationError) {
      return c.json({ error: err.message }, err.status);
    }

    const prismaCode = getPrismaErrorCode(err);
    if (prismaCode === "P2002") {
      return c.json({ error: "Resource with this unique field already exists" }, 409);
    }
    if (prismaCode === "P2025") {
      return c.json({ error: "Resource not found" }, 404);
    }

    console.error("Unhandled API error:", err);
    return c.json({ error: "Internal server error" }, 500);
  });

  if (deps.localUploadsDir) {
    const baseDir = path.resolve(deps.localUploadsDir);
    app.get("/uploads/*", async (c) => {
      const rel = c.req.path.replace(/^\/uploads\/?/, "");
      if (!rel) return c.json({ error: "Not found" }, 404);

      const resolved = path.resolve(baseDir, rel);
      if (resolved !== baseDir && !resolved.startsWith(baseDir + path.sep)) {
        return c.json({ error: "Forbidden" }, 403);
      }

      try {
        const data = await readFile(resolved);
        return new Response(new Uint8Array(data), {
          status: 200,
          headers: {
            "Content-Type": getMimeTypeForExtension(resolved),
            "Cache-Control": "public, max-age=3600",
            "X-Content-Type-Options": "nosniff",
          },
        });
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code === "ENOENT") {
          return c.json({ error: "File not found" }, 404);
        }
        throw err;
      }
    });
  }

  app.get("/api/health", async (c) => {
    try {
      await deps.repo.ping();
      return c.json({ ok: true, db: "up" });
    } catch {
      return c.json({ ok: false, db: "down" }, 503);
    }
  });

  app.get("/api/admin/verify", adminGuard, (c) => {
    return c.json({ ok: true });
  });

  app.get("/api/furniture", async (c) => {
    const q = c.req.query("q");
    const rawCategory = c.req.query("category");
    const rawComplexity = c.req.query("complexity");
    const rawStatus = c.req.query("status");

    const categoryParsed = rawCategory
      ? furnitureCategorySchema.safeParse(rawCategory)
      : undefined;
    if (categoryParsed && !categoryParsed.success) {
      return c.json({ error: "Invalid category filter" }, 400);
    }

    const complexityParsed = rawComplexity
      ? complexityLevelSchema.safeParse(rawComplexity)
      : undefined;
    if (complexityParsed && !complexityParsed.success) {
      return c.json({ error: "Invalid complexity filter" }, 400);
    }

    const statusParsed = rawStatus
      ? furnitureStatusSchema.safeParse(rawStatus)
      : undefined;
    if (statusParsed && !statusParsed.success) {
      return c.json({ error: "Invalid status filter" }, 400);
    }

    const items = await deps.repo.list({
      q: q || undefined,
      category: categoryParsed?.data,
      complexity: complexityParsed?.data,
      status: statusParsed?.data,
    });

    return c.json({ items });
  });

  app.get("/api/furniture/:slug", async (c) => {
    const slug = c.req.param("slug");
    const item = await deps.repo.findBySlug(slug);
    if (!item) {
      return c.json({ error: "Furniture item not found" }, 404);
    }
    return c.json({ item });
  });

  app.post("/api/furniture", adminGuard, async (c) => {
    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: "Invalid JSON body" }, 400);
    }

    const parsed = createFurnitureInputSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        {
          error: "Validation failed",
          details: parsed.error.issues.map((i) => ({
            path: i.path.join("."),
            message: i.message,
          })),
        },
        400
      );
    }

    const { assets: _assets, ...createPayload } = parsed.data;
    const item = await deps.repo.create(createPayload);
    return c.json({ item }, 201);
  });

  app.patch("/api/furniture/:id", adminGuard, async (c) => {
    const id = c.req.param("id");
    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: "Invalid JSON body" }, 400);
    }

    const parsed = updateFurnitureInputSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        {
          error: "Validation failed",
          details: parsed.error.issues.map((i) => ({
            path: i.path.join("."),
            message: i.message,
          })),
        },
        400
      );
    }

    const { assets: _assets, ...updatePayload } = parsed.data;
    const item = await deps.repo.update(id, updatePayload);
    if (!item) {
      return c.json({ error: "Furniture item not found" }, 404);
    }
    return c.json({ item });
  });

  app.delete("/api/furniture/:id", adminGuard, async (c) => {
    const id = c.req.param("id");
    const existing = await deps.repo.findByIdWithAssets(id);
    if (!existing) {
      return c.json({ error: "Furniture item not found" }, 404);
    }

    for (const asset of existing.assets) {
      await deps.storage.delete(asset.storageKey);
    }
    await deps.repo.delete(id);
    return c.json({ deleted: true, id });
  });

  app.post("/api/furniture/:id/assets", adminGuard, async (c) => {
    const furnitureId = c.req.param("id");
    const existing = await deps.repo.findByIdWithAssets(furnitureId);
    if (!existing) {
      return c.json({ error: "Furniture item not found" }, 404);
    }

    const formData = await c.req.formData();
    const rawFile = formData.get("file");
    if (!(rawFile instanceof File)) {
      return c.json({ error: "Multipart field 'file' is required" }, 400);
    }

    const rawKind = String(formData.get("kind") ?? "blueprint_2d");
    const kindParsed = assetKindSchema.safeParse(rawKind);
    if (!kindParsed.success) {
      return c.json({ error: `Invalid asset kind "${rawKind}"` }, 400);
    }

    const rawTitle = String(formData.get("title") ?? "").trim();
    const title = rawTitle || rawFile.name || "Untitled asset";

    const rawCaption = formData.get("caption");
    const caption =
      typeof rawCaption === "string" && rawCaption.trim().length > 0
        ? rawCaption.trim()
        : null;

    const rawSortOrder = formData.get("sortOrder");
    const sortOrderParsed =
      typeof rawSortOrder === "string" && rawSortOrder.trim() !== ""
        ? Number(rawSortOrder)
        : existing.assets.length;
    const sortOrder =
      Number.isInteger(sortOrderParsed) && sortOrderParsed >= 0
        ? sortOrderParsed
        : existing.assets.length;

    const rawTierScope = formData.get("tierScope");
    let tierScope: "beginner" | "intermediate" | "pro" | null = null;
    if (typeof rawTierScope === "string" && rawTierScope.trim() !== "") {
      const parsedScope = skillTierSchema.safeParse(rawTierScope.trim());
      if (!parsedScope.success) {
        return c.json({ error: `Invalid tierScope "${rawTierScope}"` }, 400);
      }
      tierScope = parsedScope.data;
    }

    const rawFinishId = formData.get("finishId");
    const finishId =
      typeof rawFinishId === "string" && rawFinishId.trim().length > 0
        ? rawFinishId.trim()
        : null;

    const validated = await validateUploadFile(rawFile);
    const storageKey = `furniture/${furnitureId}/${randomUUID()}${validated.ext}`;

    await deps.storage.put(storageKey, validated.buffer, validated.mimeType);

    try {
      const asset = await deps.repo.createAsset({
        furnitureId,
        finishId,
        kind: kindParsed.data,
        title,
        caption,
        sortOrder,
        tierScope,
        storageKey,
        mimeType: validated.mimeType,
        sizeBytes: validated.sizeBytes,
      });
      return c.json({ asset }, 201);
    } catch (err) {
      await deps.storage.delete(storageKey);
      throw err;
    }
  });

  app.patch("/api/furniture/:id/assets/:assetId", adminGuard, async (c) => {
    const furnitureId = c.req.param("id");
    const assetId = c.req.param("assetId");

    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: "Invalid JSON body" }, 400);
    }

    const parsed = updateAssetInputSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        {
          error: "Validation failed",
          details: parsed.error.issues.map((i) => ({
            path: i.path.join("."),
            message: i.message,
          })),
        },
        400
      );
    }

    const asset = await deps.repo.updateAsset(furnitureId, assetId, parsed.data);
    if (!asset) {
      return c.json({ error: "Asset not found" }, 404);
    }
    return c.json({ asset });
  });

  app.delete("/api/furniture/:id/assets/:assetId", adminGuard, async (c) => {
    const furnitureId = c.req.param("id");
    const assetId = c.req.param("assetId");

    const existing = await deps.repo.findAssetById(furnitureId, assetId);
    if (!existing) {
      return c.json({ error: "Asset not found" }, 404);
    }

    await deps.storage.delete(existing.storageKey);
    await deps.repo.deleteAsset(furnitureId, assetId);
    return c.json({ deleted: true, id: assetId });
  });

  // Materials (Wood types)
  app.get("/api/materials", async (c) => {
    const activeOnly = c.req.query("activeOnly") === "true";
    const items = await deps.repo.listMaterials(activeOnly);
    return c.json({ items });
  });

  app.post("/api/materials", adminGuard, async (c) => {
    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: "Invalid JSON body" }, 400);
    }
    const parsed = createMaterialInputSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        {
          error: "Validation failed",
          details: parsed.error.issues.map((i) => ({
            path: i.path.join("."),
            message: i.message,
          })),
        },
        400
      );
    }
    const item = await deps.repo.createMaterial(parsed.data);
    return c.json({ item }, 201);
  });

  app.patch("/api/materials/:id", adminGuard, async (c) => {
    const id = c.req.param("id");
    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: "Invalid JSON body" }, 400);
    }
    const parsed = updateMaterialInputSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        {
          error: "Validation failed",
          details: parsed.error.issues.map((i) => ({
            path: i.path.join("."),
            message: i.message,
          })),
        },
        400
      );
    }
    const item = await deps.repo.updateMaterial(id, parsed.data);
    if (!item) return c.json({ error: "Material not found" }, 404);
    return c.json({ item });
  });

  app.delete("/api/materials/:id", adminGuard, async (c) => {
    const id = c.req.param("id");
    await deps.repo.deleteMaterial(id);
    return c.json({ deleted: true, id });
  });

  // Color Finishes
  app.get("/api/finishes", async (c) => {
    const activeOnly = c.req.query("activeOnly") === "true";
    const items = await deps.repo.listFinishes(activeOnly);
    return c.json({ items });
  });

  app.post("/api/finishes", adminGuard, async (c) => {
    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: "Invalid JSON body" }, 400);
    }
    const parsed = createFinishInputSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        {
          error: "Validation failed",
          details: parsed.error.issues.map((i) => ({
            path: i.path.join("."),
            message: i.message,
          })),
        },
        400
      );
    }
    const item = await deps.repo.createFinish(parsed.data);
    return c.json({ item }, 201);
  });

  app.patch("/api/finishes/:id", adminGuard, async (c) => {
    const id = c.req.param("id");
    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: "Invalid JSON body" }, 400);
    }
    const parsed = updateFinishInputSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        {
          error: "Validation failed",
          details: parsed.error.issues.map((i) => ({
            path: i.path.join("."),
            message: i.message,
          })),
        },
        400
      );
    }
    const item = await deps.repo.updateFinish(id, parsed.data);
    if (!item) return c.json({ error: "Color finish not found" }, 404);
    return c.json({ item });
  });

  app.delete("/api/finishes/:id", adminGuard, async (c) => {
    const id = c.req.param("id");
    await deps.repo.deleteFinish(id);
    return c.json({ deleted: true, id });
  });

  return app;
}
