import type {
  ColorFinishOption,
  CutListItem,
  DimensionsMm,
  FurnitureItem,
  MaterialOption,
  ShoppingListItem,
  SizeConstraints,
  SvgColorPalette,
  TierPlan,
} from "@chang-mai/shared";
import { computeCutLayout } from "./cutLayout";

export interface CustomizationState {
  widthMm: number;
  depthMm: number;
  heightMm: number;
  materialId: string | null;
  finishId: string | null;
}

export interface EffectiveSizeBounds {
  minWidthMm: number;
  maxWidthMm: number;
  minDepthMm: number;
  maxDepthMm: number;
  minHeightMm: number;
  maxHeightMm: number;
}

export interface CustomizedResult {
  item: FurnitureItem;
  tierPlan: TierPlan;
  bounds: EffectiveSizeBounds;
  isCustomized: boolean;
  selectedMaterial: MaterialOption | null;
  selectedFinish: ColorFinishOption | null;
  palette: SvgColorPalette | undefined;
}

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

function roundToStep(val: number, step = 5): number {
  return Math.max(30, Math.round(val / step) * step);
}

export function getEffectiveSizeBounds(
  base: DimensionsMm,
  constraints?: SizeConstraints | null
): EffectiveSizeBounds {
  const defaultMin = (v: number) => Math.max(150, Math.round((v * 0.5) / 10) * 10);
  const defaultMax = (v: number) => Math.min(2400, Math.round((v * 2.0) / 10) * 10);

  const minWidthMm = constraints?.minWidthMm ?? defaultMin(base.widthMm);
  const maxWidthMm = Math.max(
    minWidthMm + 50,
    constraints?.maxWidthMm ?? defaultMax(base.widthMm)
  );
  const minDepthMm = constraints?.minDepthMm ?? defaultMin(base.depthMm);
  const maxDepthMm = Math.max(
    minDepthMm + 50,
    constraints?.maxDepthMm ?? defaultMax(base.depthMm)
  );
  const minHeightMm = constraints?.minHeightMm ?? defaultMin(base.heightMm);
  const maxHeightMm = Math.max(
    minHeightMm + 50,
    constraints?.maxHeightMm ?? defaultMax(base.heightMm)
  );

  return {
    minWidthMm,
    maxWidthMm,
    minDepthMm,
    maxDepthMm,
    minHeightMm,
    maxHeightMm,
  };
}

function scaleCutPart(
  part: CutListItem,
  scaleW: number,
  scaleD: number,
  scaleH: number
): CutListItem {
  let nextW = part.widthMm;
  let nextL = part.lengthMm;

  if (part.role === "leg") {
    nextL = roundToStep(part.lengthMm * scaleH);
  } else if (part.role === "door") {
    nextW = roundToStep(part.widthMm * scaleW);
    nextL = roundToStep(part.lengthMm * scaleH);
  } else if (part.role === "shelf") {
    nextW = roundToStep(part.widthMm * scaleD);
    nextL = roundToStep(part.lengthMm * scaleW);
  } else if (part.role === "drawer") {
    nextW = roundToStep(part.widthMm * scaleD);
    nextL = roundToStep(part.lengthMm * scaleW);
  } else if (part.role === "frame") {
    nextW = roundToStep(part.widthMm * (scaleD * 0.4 + scaleH * 0.6));
    nextL = roundToStep(part.lengthMm * scaleW);
  } else {
    // panel or unspecified
    nextW = roundToStep(part.widthMm * scaleD);
    nextL = roundToStep(part.lengthMm * scaleW);
  }

  return {
    ...part,
    widthMm: nextW,
    lengthMm: nextL,
  };
}

export function applyCustomization(
  item: FurnitureItem,
  tierPlan: TierPlan,
  state: CustomizationState,
  materials: MaterialOption[],
  finishes: ColorFinishOption[]
): CustomizedResult {
  const bounds = getEffectiveSizeBounds(item.overallSizeMm, item.sizeConstraints);

  const widthMm = Math.round(clamp(state.widthMm, bounds.minWidthMm, bounds.maxWidthMm));
  const depthMm = Math.round(clamp(state.depthMm, bounds.minDepthMm, bounds.maxDepthMm));
  const heightMm = Math.round(clamp(state.heightMm, bounds.minHeightMm, bounds.maxHeightMm));

  const sizeChanged =
    widthMm !== item.overallSizeMm.widthMm ||
    depthMm !== item.overallSizeMm.depthMm ||
    heightMm !== item.overallSizeMm.heightMm;

  const selectedMaterial = state.materialId
    ? materials.find((m) => m.id === state.materialId) ?? null
    : null;
  const selectedFinish = state.finishId
    ? finishes.find((f) => f.id === state.finishId) ?? null
    : null;

  const isCustomized =
    sizeChanged || Boolean(selectedMaterial) || Boolean(selectedFinish);

  if (!isCustomized) {
    return {
      item,
      tierPlan,
      bounds,
      isCustomized: false,
      selectedMaterial: null,
      selectedFinish: null,
      palette: undefined,
    };
  }

  const scaleW = widthMm / item.overallSizeMm.widthMm;
  const scaleD = depthMm / item.overallSizeMm.depthMm;
  const scaleH = heightMm / item.overallSizeMm.heightMm;

  const nextCutList = tierPlan.cutList.map((part) => {
    const scaled = sizeChanged ? scaleCutPart(part, scaleW, scaleD, scaleH) : { ...part };
    if (selectedMaterial) {
      scaled.material = selectedMaterial.nameTh;
      scaled.thicknessMm = selectedMaterial.thicknessMm;
    }
    return scaled;
  });

  const baseLayout = computeCutLayout(tierPlan.cutList);
  const nextLayout = computeCutLayout(nextCutList);
  const sheetRatio = sizeChanged
    ? Math.max(0.5, nextLayout.totalSheets / Math.max(1, baseLayout.totalSheets))
    : 1;
  const materialMultiplier = selectedMaterial?.priceMultiplier ?? 1;

  const nextShoppingList: ShoppingListItem[] = tierPlan.shoppingList.map((s) => {
    if (s.category === "wood") {
      const nextMin = Math.round(s.priceMinThb * materialMultiplier * sheetRatio);
      const nextMax = Math.max(
        nextMin,
        Math.round(s.priceMaxThb * materialMultiplier * sheetRatio)
      );
      return {
        ...s,
        name: selectedMaterial ? `${selectedMaterial.nameTh} (ปรับตามสเปก)` : s.name,
        spec: selectedMaterial
          ? `${selectedMaterial.thicknessMm}mm · ${selectedMaterial.sheetWidthMm}×${selectedMaterial.sheetHeightMm}mm`
          : s.spec,
        priceMinThb: nextMin,
        priceMaxThb: nextMax,
      };
    }
    return s;
  });

  if (
    selectedFinish &&
    (selectedFinish.extraCostMinThb > 0 || selectedFinish.extraCostMaxThb > 0)
  ) {
    nextShoppingList.push({
      id: `custom-finish-${selectedFinish.code}`,
      name: `สี/งานเคลือบเพิ่มเติม: ${selectedFinish.nameTh}`,
      category: "finish",
      spec: selectedFinish.nameEn,
      qty: 1,
      unit: "ชุด",
      priceMinThb: selectedFinish.extraCostMinThb,
      priceMaxThb: Math.max(selectedFinish.extraCostMinThb, selectedFinish.extraCostMaxThb),
    });
  }

  const nextTierPlan: TierPlan = {
    ...tierPlan,
    finishMethod: selectedFinish
      ? `${selectedFinish.nameTh} (${tierPlan.finishMethod})`
      : tierPlan.finishMethod,
    cutList: nextCutList,
    shoppingList: nextShoppingList,
  };

  const nextItem: FurnitureItem = {
    ...item,
    overallSizeMm: { widthMm, depthMm, heightMm },
  };

  return {
    item: nextItem,
    tierPlan: nextTierPlan,
    bounds,
    isCustomized: true,
    selectedMaterial,
    selectedFinish,
    palette: selectedFinish?.svgPalette,
  };
}
