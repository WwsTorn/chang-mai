import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_FINISHES,
  DEFAULT_MATERIALS,
  type FurnitureItem,
} from "@chang-mai/shared";
import { applyCustomization, getEffectiveSizeBounds } from "../src/lib/customizer";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WALL_SHELF_PATH = path.resolve(
  __dirname,
  "../src/data/furniture/wall-shelf.json"
);
const baseItem = JSON.parse(readFileSync(WALL_SHELF_PATH, "utf8")) as FurnitureItem;

describe("Furniture customizer", () => {
  it("returns base values unchanged when customization matches defaults", () => {
    const result = applyCustomization(
      baseItem,
      baseItem.tiers.beginner,
      {
        widthMm: baseItem.overallSizeMm.widthMm,
        depthMm: baseItem.overallSizeMm.depthMm,
        heightMm: baseItem.overallSizeMm.heightMm,
        materialId: null,
        finishId: null,
      },
      DEFAULT_MATERIALS,
      DEFAULT_FINISHES
    );

    expect(result.isCustomized).toBe(false);
    expect(result.palette).toBeUndefined();
    expect(result.item.overallSizeMm).toEqual(baseItem.overallSizeMm);
  });

  it("respects sizeConstraints overrides and clamps dimensions", () => {
    const bounds = getEffectiveSizeBounds(baseItem.overallSizeMm, {
      minWidthMm: 500,
      maxWidthMm: 1200,
    });
    expect(bounds.minWidthMm).toBe(500);
    expect(bounds.maxWidthMm).toBe(1200);

    const clamped = applyCustomization(
      { ...baseItem, sizeConstraints: { minWidthMm: 500, maxWidthMm: 1200 } },
      baseItem.tiers.beginner,
      {
        widthMm: 9999,
        depthMm: baseItem.overallSizeMm.depthMm,
        heightMm: baseItem.overallSizeMm.heightMm,
        materialId: null,
        finishId: null,
      },
      DEFAULT_MATERIALS,
      DEFAULT_FINISHES
    );
    expect(clamped.item.overallSizeMm.widthMm).toBe(1200);
    expect(clamped.isCustomized).toBe(true);
  });

  it("updates cutList material, thickness, and scales wood budget when switching material", () => {
    const teak = DEFAULT_MATERIALS.find((m) => m.code === "teak_20")!;
    const baseWood = baseItem.tiers.beginner.shoppingList.find((s) => s.category === "wood")!;

    const result = applyCustomization(
      baseItem,
      baseItem.tiers.beginner,
      {
        widthMm: baseItem.overallSizeMm.widthMm,
        depthMm: baseItem.overallSizeMm.depthMm,
        heightMm: baseItem.overallSizeMm.heightMm,
        materialId: teak.id,
        finishId: null,
      },
      DEFAULT_MATERIALS,
      DEFAULT_FINISHES
    );

    expect(result.tierPlan.cutList.every((c) => c.material === teak.nameTh)).toBe(true);
    expect(result.tierPlan.cutList.every((c) => c.thicknessMm === teak.thicknessMm)).toBe(true);
    const nextWood = result.tierPlan.shoppingList.find((s) => s.category === "wood")!;
    expect(nextWood.priceMinThb).toBeGreaterThan(baseWood.priceMinThb);
  });

  it("returns matching SVG palette and adds finish cost when selecting a color finish", () => {
    const walnut = DEFAULT_FINISHES.find((f) => f.code === "walnut")!;
    const result = applyCustomization(
      baseItem,
      baseItem.tiers.beginner,
      {
        widthMm: baseItem.overallSizeMm.widthMm,
        depthMm: baseItem.overallSizeMm.depthMm,
        heightMm: baseItem.overallSizeMm.heightMm,
        materialId: null,
        finishId: walnut.id,
      },
      DEFAULT_MATERIALS,
      DEFAULT_FINISHES
    );

    expect(result.palette).toEqual(walnut.svgPalette);
    expect(result.tierPlan.finishMethod).toContain(walnut.nameTh);
    expect(
      result.tierPlan.shoppingList.some((s) => s.id === `custom-finish-${walnut.code}`)
    ).toBe(true);
  });
});
