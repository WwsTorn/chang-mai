export type SkillTier = "beginner" | "intermediate" | "pro";
export type WorkshopLevel = "none" | "drill_basic" | "handheld_power" | "full_shop";
export type DisplayUnit = "mm" | "cm";
export type FurnitureCategory = "storage" | "seating" | "desk" | "cabinet";
export type ComplexityLevel = "low" | "medium" | "high";
export type AssetKind = "cover" | "blueprint_2d" | "assembly_diagram" | "photo";
export type FurnitureStatus = "draft" | "published" | "archived";

export interface DimensionsMm {
  widthMm: number;
  depthMm: number;
  heightMm: number;
}

export interface CutListItem {
  id: string;
  partName: string;
  material: string;
  widthMm: number;
  lengthMm: number;
  thicknessMm: number;
  qty: number;
  role?: "panel" | "frame" | "leg" | "shelf" | "door" | "drawer";
  notes?: string;
}

export interface ShoppingListItem {
  id: string;
  name: string;
  category: "wood" | "hardware" | "adhesive" | "abrasive" | "finish" | "consumable";
  spec: string;
  qty: number;
  unit: string;
  priceMinThb: number;
  priceMaxThb: number;
  whereToBuy?: string;
}

export interface ChecklistStep {
  id: string;
  phase: "prep" | "cut" | "join" | "sand" | "finish";
  title: string;
  detail: string;
  tip?: string;
  requiresCutTool?: boolean;
  highlightPartIds?: string[];
}

export interface WorkshopAdaptation {
  note: string;
  alternative?: string;
}

export interface TierPlan {
  tier: SkillTier;
  label: string;
  joineryMethod: string;
  finishMethod: string;
  minRecommendedWorkshop: WorkshopLevel;
  estimatedHours: number;
  overview: string;
  cutList: CutListItem[];
  shoppingList: ShoppingListItem[];
  checklist: ChecklistStep[];
  workshopAdaptations: Partial<Record<WorkshopLevel, WorkshopAdaptation>>;
}

export interface FurnitureAsset {
  id: string;
  furnitureId: string;
  kind: AssetKind;
  title: string;
  caption?: string | null;
  sortOrder: number;
  tierScope?: SkillTier | null;
  url: string;
  mimeType: string;
  sizeBytes: number;
  widthPx?: number | null;
  heightPx?: number | null;
  createdAt: string;
}

export interface FurnitureItem {
  id: string;
  slug: string;
  nameTh: string;
  nameEn: string;
  category: FurnitureCategory;
  complexity: ComplexityLevel;
  defaultUnit: DisplayUnit;
  overallSizeMm: DimensionsMm;
  summary: string;
  tags: string[];
  status?: FurnitureStatus;
  source?: {
    kind: "catalog" | "sketchup_demo" | "csv_import" | "json_import";
    originalFileName?: string;
  };
  reviewMeta: {
    status: "draft" | "reviewed";
    priceDisclaimer: string;
    lastReviewedAt?: string;
  };
  tiers: Record<SkillTier, TierPlan>;
  assets?: FurnitureAsset[];
}
