import type {
  AssetKind,
  ColorFinishOption,
  ComplexityLevel,
  FinishType,
  FurnitureAsset,
  FurnitureCategory,
  FurnitureItem,
  FurnitureStatus,
  MaterialOption,
  SkillTier,
  SvgColorPalette,
} from "@chang-mai/shared";

const ADMIN_TOKEN_STORAGE_KEY = "chang-mai:admin-token";
const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/+$/, "");

export class ApiError extends Error {
  readonly status: number;
  readonly details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

export function resolveAssetUrl(url: string): string {
  if (!url) return url;
  if (/^https?:\/\//i.test(url) || url.startsWith("data:") || url.startsWith("blob:")) {
    return url;
  }
  return API_BASE ? `${API_BASE}${url.startsWith("/") ? "" : "/"}${url}` : url;
}

function normalizeAsset(asset: FurnitureAsset): FurnitureAsset {
  return {
    ...asset,
    url: resolveAssetUrl(asset.url),
  };
}

function normalizeItem(item: FurnitureItem): FurnitureItem {
  return {
    ...item,
    assets: (item.assets ?? []).map(normalizeAsset),
  };
}

async function parseErrorResponse(res: Response): Promise<ApiError> {
  let message = `HTTP ${res.status}`;
  let details: unknown;
  try {
    const data = (await res.json()) as { error?: string; details?: unknown };
    if (data?.error) message = data.error;
    details = data?.details;
  } catch {
    // keep default message
  }
  return new ApiError(res.status, message, details);
}

export function loadAdminToken(): string {
  try {
    return window.sessionStorage.getItem(ADMIN_TOKEN_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

export function saveAdminToken(token: string): void {
  try {
    window.sessionStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, token.trim());
  } catch {
    // ignore storage errors
  }
}

export function clearAdminToken(): void {
  try {
    window.sessionStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export interface ListFurnitureParams {
  q?: string;
  category?: FurnitureCategory;
  complexity?: ComplexityLevel;
  status?: FurnitureStatus;
}

export async function listFurniture(
  params?: ListFurnitureParams
): Promise<FurnitureItem[]> {
  const qs = new URLSearchParams();
  if (params?.q) qs.set("q", params.q);
  if (params?.category) qs.set("category", params.category);
  if (params?.complexity) qs.set("complexity", params.complexity);
  if (params?.status) qs.set("status", params.status);

  const query = qs.toString();
  const res = await fetch(`${API_BASE}/api/furniture${query ? `?${query}` : ""}`);
  if (!res.ok) throw await parseErrorResponse(res);

  const data = (await res.json()) as { items: FurnitureItem[] };
  return (data.items ?? []).map(normalizeItem);
}

export async function getFurnitureBySlug(slug: string): Promise<FurnitureItem | null> {
  const res = await fetch(`${API_BASE}/api/furniture/${encodeURIComponent(slug)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw await parseErrorResponse(res);

  const data = (await res.json()) as { item: FurnitureItem };
  return normalizeItem(data.item);
}

export async function verifyAdminToken(token: string): Promise<boolean> {
  const res = await fetch(`${API_BASE}/api/admin/verify`, {
    headers: { Authorization: `Bearer ${token.trim()}` },
  });
  if (res.status === 401) return false;
  if (!res.ok) throw await parseErrorResponse(res);
  return true;
}

export type CreateFurniturePayload = Omit<FurnitureItem, "id" | "assets"> & {
  id?: string;
};

export async function createFurniture(
  token: string,
  payload: CreateFurniturePayload
): Promise<FurnitureItem> {
  const res = await fetch(`${API_BASE}/api/furniture`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token.trim()}`,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await parseErrorResponse(res);
  const data = (await res.json()) as { item: FurnitureItem };
  return normalizeItem(data.item);
}

export async function updateFurniture(
  token: string,
  id: string,
  payload: Partial<CreateFurniturePayload>
): Promise<FurnitureItem> {
  const res = await fetch(`${API_BASE}/api/furniture/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token.trim()}`,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await parseErrorResponse(res);
  const data = (await res.json()) as { item: FurnitureItem };
  return normalizeItem(data.item);
}

export async function deleteFurniture(token: string, id: string): Promise<void> {
  const res = await fetch(`${API_BASE}/api/furniture/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token.trim()}` },
  });
  if (!res.ok) throw await parseErrorResponse(res);
}

export interface UploadAssetInput {
  file: File;
  kind: AssetKind;
  title?: string;
  caption?: string;
  sortOrder?: number;
  tierScope?: SkillTier | null;
  finishId?: string | null;
}

export async function uploadFurnitureAsset(
  token: string,
  furnitureId: string,
  input: UploadAssetInput
): Promise<FurnitureAsset> {
  const form = new FormData();
  form.set("file", input.file);
  form.set("kind", input.kind);
  if (input.title !== undefined) form.set("title", input.title);
  if (input.caption !== undefined) form.set("caption", input.caption);
  if (input.sortOrder !== undefined) form.set("sortOrder", String(input.sortOrder));
  if (input.tierScope) form.set("tierScope", input.tierScope);
  if (input.finishId) form.set("finishId", input.finishId);

  const res = await fetch(
    `${API_BASE}/api/furniture/${encodeURIComponent(furnitureId)}/assets`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token.trim()}` },
      body: form,
    }
  );
  if (!res.ok) throw await parseErrorResponse(res);
  const data = (await res.json()) as { asset: FurnitureAsset };
  return normalizeAsset(data.asset);
}

export interface UpdateAssetPayload {
  title?: string;
  caption?: string | null;
  kind?: AssetKind;
  sortOrder?: number;
  tierScope?: SkillTier | null;
  finishId?: string | null;
}

export async function updateFurnitureAsset(
  token: string,
  furnitureId: string,
  assetId: string,
  payload: UpdateAssetPayload
): Promise<FurnitureAsset> {
  const res = await fetch(
    `${API_BASE}/api/furniture/${encodeURIComponent(furnitureId)}/assets/${encodeURIComponent(assetId)}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token.trim()}`,
      },
      body: JSON.stringify(payload),
    }
  );
  if (!res.ok) throw await parseErrorResponse(res);
  const data = (await res.json()) as { asset: FurnitureAsset };
  return normalizeAsset(data.asset);
}

export async function deleteFurnitureAsset(
  token: string,
  furnitureId: string,
  assetId: string
): Promise<void> {
  const res = await fetch(
    `${API_BASE}/api/furniture/${encodeURIComponent(furnitureId)}/assets/${encodeURIComponent(assetId)}`,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token.trim()}` },
    }
  );
  if (!res.ok) throw await parseErrorResponse(res);
}

// Materials
export async function listMaterials(activeOnly = false): Promise<MaterialOption[]> {
  const qs = activeOnly ? "?activeOnly=true" : "";
  const res = await fetch(`${API_BASE}/api/materials${qs}`);
  if (!res.ok) throw await parseErrorResponse(res);
  const data = (await res.json()) as { items: MaterialOption[] };
  return data.items ?? [];
}

export type CreateMaterialPayload = Omit<MaterialOption, "id">;

export async function createMaterial(
  token: string,
  payload: CreateMaterialPayload
): Promise<MaterialOption> {
  const res = await fetch(`${API_BASE}/api/materials`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token.trim()}`,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await parseErrorResponse(res);
  const data = (await res.json()) as { item: MaterialOption };
  return data.item;
}

export async function updateMaterial(
  token: string,
  id: string,
  payload: Partial<CreateMaterialPayload>
): Promise<MaterialOption> {
  const res = await fetch(`${API_BASE}/api/materials/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token.trim()}`,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await parseErrorResponse(res);
  const data = (await res.json()) as { item: MaterialOption };
  return data.item;
}

export async function deleteMaterial(token: string, id: string): Promise<void> {
  const res = await fetch(`${API_BASE}/api/materials/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token.trim()}` },
  });
  if (!res.ok) throw await parseErrorResponse(res);
}

// Color Finishes
export async function listFinishes(activeOnly = false): Promise<ColorFinishOption[]> {
  const qs = activeOnly ? "?activeOnly=true" : "";
  const res = await fetch(`${API_BASE}/api/finishes${qs}`);
  if (!res.ok) throw await parseErrorResponse(res);
  const data = (await res.json()) as { items: ColorFinishOption[] };
  return data.items ?? [];
}

export interface CreateFinishPayload {
  code: string;
  nameTh: string;
  nameEn: string;
  finishType: FinishType;
  swatchHex: string;
  svgPalette: SvgColorPalette;
  extraCostMinThb: number;
  extraCostMaxThb: number;
  isActive: boolean;
  sortOrder: number;
}

export async function createFinish(
  token: string,
  payload: CreateFinishPayload
): Promise<ColorFinishOption> {
  const res = await fetch(`${API_BASE}/api/finishes`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token.trim()}`,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await parseErrorResponse(res);
  const data = (await res.json()) as { item: ColorFinishOption };
  return data.item;
}

export async function updateFinish(
  token: string,
  id: string,
  payload: Partial<CreateFinishPayload>
): Promise<ColorFinishOption> {
  const res = await fetch(`${API_BASE}/api/finishes/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token.trim()}`,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await parseErrorResponse(res);
  const data = (await res.json()) as { item: ColorFinishOption };
  return data.item;
}

export async function deleteFinish(token: string, id: string): Promise<void> {
  const res = await fetch(`${API_BASE}/api/finishes/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token.trim()}` },
  });
  if (!res.ok) throw await parseErrorResponse(res);
}
