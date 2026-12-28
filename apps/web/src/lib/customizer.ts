import type {
  ChecklistStep,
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
  screwsPerEdge: number;
}

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

function roundToStep(val: number, step = 5): number {
  return Math.max(30, Math.round(val / step) * step);
}

export function getPartCode(index: number): string {
  let n = index;
  let code = "";
  do {
    code = String.fromCharCode(65 + (n % 26)) + code;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return code;
}

export function isLaminateMaterial(mat: MaterialOption | null): boolean {
  if (!mat) return false;
  return /laminate/i.test(mat.code) || /ลามิเนต/i.test(mat.nameTh);
}

export function isParametricOpenCabinet(cutList: CutListItem[]): boolean {
  const ids = new Set(cutList.map((c) => c.id));
  return (
    ids.has("part_side") &&
    ids.has("part_top_bottom") &&
    ids.has("part_shelf") &&
    ids.has("part_back")
  );
}

export function getScrewsPerEdge(depthMm: number): number {
  return depthMm <= 500 ? 2 : 3;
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
  const screwsPerEdge = getScrewsPerEdge(depthMm);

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
      screwsPerEdge,
    };
  }

  const isOpenBox = isParametricOpenCabinet(tierPlan.cutList);
  const carcassThickness = selectedMaterial?.thicknessMm ?? 18;
  const backThickness = 9;
  const backRecess = 10;

  let nextCutList: CutListItem[];

  if (isOpenBox) {
    const innerWidth = Math.max(50, widthMm - 2 * carcassThickness);
    const innerHeight = Math.max(50, heightMm - 2 * carcassThickness);
    const shelfDepth = Math.max(50, depthMm - backThickness - backRecess);
    const midCm = (heightMm / 20).toFixed(1).replace(/\.0$/, "");
    const innerWCm = (innerWidth / 10).toFixed(1).replace(/\.0$/, "");
    const shelfDCm = (shelfDepth / 10).toFixed(1).replace(/\.0$/, "");

    nextCutList = tierPlan.cutList.map((part) => {
      if (part.id === "part_side") {
        return {
          ...part,
          material: selectedMaterial ? selectedMaterial.nameTh : part.material,
          widthMm: depthMm,
          lengthMm: heightMm,
          thicknessMm: carcassThickness,
          notes: `ครอบบน–ล่าง · เจาะรูยึดแผ่นบน–ล่าง และเจาะรูชั้นกลางที่ความสูง ${midCm} cm`,
        };
      }
      if (part.id === "part_top_bottom") {
        return {
          ...part,
          material: selectedMaterial ? selectedMaterial.nameTh : part.material,
          widthMm: depthMm,
          lengthMm: innerWidth,
          thicknessMm: carcassThickness,
          notes: `W - (2 × ${carcassThickness}mm) = ${innerWCm} cm`,
        };
      }
      if (part.id === "part_shelf") {
        return {
          ...part,
          material: selectedMaterial ? selectedMaterial.nameTh : part.material,
          widthMm: shelfDepth,
          lengthMm: innerWidth,
          thicknessMm: carcassThickness,
          notes: `D - ${backThickness} mm (แผ่นหลัง) - ${(backRecess / 10).toFixed(1).replace(/\.0$/, "")} cm (เว้นถอย) = ${shelfDCm} cm`,
        };
      }
      if (part.id === "part_back") {
        return {
          ...part,
          widthMm: innerWidth,
          lengthMm: innerHeight,
          thicknessMm: backThickness,
        };
      }
      return { ...part };
    });
  } else {
    const scaleW = widthMm / item.overallSizeMm.widthMm;
    const scaleD = depthMm / item.overallSizeMm.depthMm;
    const scaleH = heightMm / item.overallSizeMm.heightMm;

    nextCutList = tierPlan.cutList.map((part) => {
      const scaled = sizeChanged
        ? scaleCutPart(part, scaleW, scaleD, scaleH)
        : { ...part };
      if (selectedMaterial) {
        scaled.material = selectedMaterial.nameTh;
        scaled.thicknessMm = selectedMaterial.thicknessMm;
      }
      return scaled;
    });
  }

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
        name: selectedMaterial && s.id !== "oc-back-9"
          ? `${selectedMaterial.nameTh} (ปรับตามสเปก)`
          : s.name,
        spec: selectedMaterial && s.id !== "oc-back-9"
          ? `${selectedMaterial.thicknessMm}mm · ${selectedMaterial.sheetWidthMm}×${selectedMaterial.sheetHeightMm}mm`
          : s.spec,
        priceMinThb: nextMin,
        priceMaxThb: nextMax,
      };
    }
    return s;
  });

  const isLaminate =
    isLaminateMaterial(selectedMaterial) || selectedFinish?.finishType === "laminate";

  if (isLaminate) {
    nextShoppingList.push({
      id: "custom-laminate-wrap",
      name: "กาวยางและแผ่นลามิเนต (ปิดครบทุกด้านก่อนประกอบ)",
      category: "finish",
      spec: "ปิดลามิเนตทุกด้านของชิ้นไม้ด้วยกาวยางก่อนเริ่มประกอบ",
      qty: 1,
      unit: "ชุด",
      priceMinThb: 350,
      priceMaxThb: 650,
    });
  } else if (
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
      priceMaxThb: Math.max(
        selectedFinish.extraCostMinThb,
        selectedFinish.extraCostMaxThb
      ),
    });
  }

  let nextChecklist: ChecklistStep[] = tierPlan.checklist.map((step) => {
    if (!isOpenBox) return step;
    const midCm = (heightMm / 20).toFixed(1).replace(/\.0$/, "");
    const depthCm = (depthMm / 10).toFixed(1).replace(/\.0$/, "");
    const backW = ((widthMm - 2 * carcassThickness) / 10).toFixed(1).replace(/\.0$/, "");
    const backH = ((heightMm - 2 * carcassThickness) / 10).toFixed(1).replace(/\.0$/, "");

    if (step.assembly3d?.stage === "assemble_frame") {
      return {
        ...step,
        detail: `วางแผ่นซ้าย–ขวาครอบแผ่นบน–ล่างให้ได้มุมฉาก 90° แล้วยิงสกรูจากด้านนอกเข้าสันไม้ด้านละ ${screwsPerEdge} ตัว (ความลึก ${depthCm} cm → รวม ${screwsPerEdge * 4} ตัว)`,
        assembly3d: {
          ...step.assembly3d,
          fastenerSpec: `สกรูเกลียวปล่อย M4×45mm — ด้านละ ${screwsPerEdge} ตัว (รวม ${screwsPerEdge * 4} ตัว)`,
        },
      };
    }
    if (step.assembly3d?.stage === "install_shelf") {
      return {
        ...step,
        title: `ทากาวและยึดชั้นวางตรงกลาง (สูง ${midCm} cm)`,
        detail: `ทากาวที่สันขอบซ้าย–ขวาของชั้นกลาง วางที่ความสูงกึ่งกลางตู้ ${midCm} cm แล้วยิงสกรูจากแผ่นซ้าย–ขวาฝั่งละ ${screwsPerEdge} ตัว`,
        assembly3d: {
          ...step.assembly3d,
          fastenerSpec: `สกรูเกลียวปล่อย M4×45mm — ฝั่งละ ${screwsPerEdge} ตัว ที่ความสูง ${midCm} cm (รวม ${screwsPerEdge * 2} ตัว)`,
        },
      };
    }
    if (step.assembly3d?.stage === "install_back") {
      return {
        ...step,
        detail: `สวมแผ่นหลังไม้อัด 9 mm (${backW}×${backH} cm) เว้นถอยจากขอบหลังตู้เข้ามา 1 cm ยิงสกรู/ตะปูลมจากข้างตู้เข้าขอบแผ่นหลัง และยิงจากด้านหลังเข้าสันขอบชั้นกลาง`,
      };
    }
    return step;
  });

  if (isLaminate) {
    const laminateStep: ChecklistStep = {
      id: "step-laminate-pre",
      phase: "prep",
      title: "ปิดผิวลามิเนตทุกด้านด้วยกาวยางก่อนประกอบ",
      detail:
        "ทากาวยางทั้งบนแผ่นไม้และด้านหลังแผ่นลามิเนต รอหมาดแล้วกดรีดให้แน่น ปิดครบทุกด้านของไม้ทั้ง 6 แผ่นก่อนเริ่มทากาวประกอบโครง",
      tip: "ตัดแต่งขอบลามิเนตให้เรียบเสมอก่อนประกบ จะช่วยให้รอยต่อเข้าฉากสนิทขึ้น",
      highlightPartIds: nextCutList.map((p) => p.id),
      assembly3d: {
        stage: "laminate",
        glueInstruction:
          "ทากาวยางและปิดลามิเนตให้ครบทุกด้านของไม้ก่อนเริ่มประกอบตู้",
      },
    };
    nextChecklist = [laminateStep, ...nextChecklist];
  }

  const nextTierPlan: TierPlan = {
    ...tierPlan,
    finishMethod: selectedFinish
      ? `${selectedFinish.nameTh} (${tierPlan.finishMethod})`
      : tierPlan.finishMethod,
    cutList: nextCutList,
    shoppingList: nextShoppingList,
    checklist: nextChecklist,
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
    screwsPerEdge,
  };
}
