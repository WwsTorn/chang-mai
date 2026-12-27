import { existsSync, readdirSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import process from "node:process";

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, "src", "data", "furniture");
const DATA_ONLY = process.argv.includes("--data-only");

const SKILL_TIERS = ["beginner", "intermediate", "pro"];
const WORKSHOP_LEVELS = ["none", "drill_basic", "handheld_power", "full_shop"];
const DISPLAY_UNITS = ["mm", "cm"];
const CATEGORIES = ["storage", "seating", "desk", "cabinet"];
const COMPLEXITIES = ["low", "medium", "high"];
const SHOPPING_CATEGORIES = [
  "wood",
  "hardware",
  "adhesive",
  "abrasive",
  "finish",
  "consumable",
];
const STEP_PHASES = ["prep", "cut", "join", "sand", "finish"];
const PART_ROLES = ["panel", "frame", "leg", "shelf", "door", "drawer"];

const errors = [];

function err(file, message) {
  errors.push(`[${file}] ${message}`);
}

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function isPositiveNumber(value) {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function isNonNegativeNumber(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function validateCutList(file, tierKey, cutList) {
  if (!Array.isArray(cutList) || cutList.length === 0) {
    err(file, `tiers.${tierKey}.cutList must be a non-empty array`);
    return new Set();
  }
  const partIds = new Set();
  cutList.forEach((item, index) => {
    const prefix = `tiers.${tierKey}.cutList[${index}]`;
    if (!item || typeof item !== "object") {
      err(file, `${prefix} must be an object`);
      return;
    }
    if (!isNonEmptyString(item.id)) {
      err(file, `${prefix}.id is required`);
    } else if (partIds.has(item.id)) {
      err(file, `${prefix}.id "${item.id}" is duplicated`);
    } else {
      partIds.add(item.id);
    }
    if (!isNonEmptyString(item.partName)) err(file, `${prefix}.partName is required`);
    if (!isNonEmptyString(item.material)) err(file, `${prefix}.material is required`);
    if (!isPositiveNumber(item.widthMm)) err(file, `${prefix}.widthMm must be > 0`);
    if (!isPositiveNumber(item.lengthMm)) err(file, `${prefix}.lengthMm must be > 0`);
    if (!isPositiveNumber(item.thicknessMm)) err(file, `${prefix}.thicknessMm must be > 0`);
    if (!isPositiveNumber(item.qty) || !Number.isInteger(item.qty) || item.qty < 1) {
      err(file, `${prefix}.qty must be an integer >= 1`);
    }
    if (item.role !== undefined && !PART_ROLES.includes(item.role)) {
      err(file, `${prefix}.role "${item.role}" is invalid`);
    }
  });
  return partIds;
}

function validateShoppingList(file, tierKey, shoppingList) {
  if (!Array.isArray(shoppingList) || shoppingList.length === 0) {
    err(file, `tiers.${tierKey}.shoppingList must be a non-empty array`);
    return;
  }
  const itemIds = new Set();
  shoppingList.forEach((item, index) => {
    const prefix = `tiers.${tierKey}.shoppingList[${index}]`;
    if (!item || typeof item !== "object") {
      err(file, `${prefix} must be an object`);
      return;
    }
    if (!isNonEmptyString(item.id)) {
      err(file, `${prefix}.id is required`);
    } else if (itemIds.has(item.id)) {
      err(file, `${prefix}.id "${item.id}" is duplicated`);
    } else {
      itemIds.add(item.id);
    }
    if (!isNonEmptyString(item.name)) err(file, `${prefix}.name is required`);
    if (!SHOPPING_CATEGORIES.includes(item.category)) {
      err(file, `${prefix}.category "${item.category}" is invalid`);
    }
    if (!isNonEmptyString(item.spec)) err(file, `${prefix}.spec is required`);
    if (!isPositiveNumber(item.qty)) err(file, `${prefix}.qty must be > 0`);
    if (!isNonEmptyString(item.unit)) err(file, `${prefix}.unit is required`);
    if (!isNonNegativeNumber(item.priceMinThb)) {
      err(file, `${prefix}.priceMinThb must be >= 0`);
    }
    if (!isNonNegativeNumber(item.priceMaxThb)) {
      err(file, `${prefix}.priceMaxThb must be >= 0`);
    } else if (
      isNonNegativeNumber(item.priceMinThb) &&
      item.priceMaxThb < item.priceMinThb
    ) {
      err(file, `${prefix}.priceMaxThb must be >= priceMinThb`);
    }
  });
}

function validateChecklist(file, tierKey, checklist, partIds) {
  if (!Array.isArray(checklist) || checklist.length === 0) {
    err(file, `tiers.${tierKey}.checklist must be a non-empty array`);
    return;
  }
  const stepIds = new Set();
  checklist.forEach((step, index) => {
    const prefix = `tiers.${tierKey}.checklist[${index}]`;
    if (!step || typeof step !== "object") {
      err(file, `${prefix} must be an object`);
      return;
    }
    if (!isNonEmptyString(step.id)) {
      err(file, `${prefix}.id is required`);
    } else if (stepIds.has(step.id)) {
      err(file, `${prefix}.id "${step.id}" is duplicated`);
    } else {
      stepIds.add(step.id);
    }
    if (!STEP_PHASES.includes(step.phase)) {
      err(file, `${prefix}.phase "${step.phase}" is invalid`);
    }
    if (!isNonEmptyString(step.title)) err(file, `${prefix}.title is required`);
    if (!isNonEmptyString(step.detail)) err(file, `${prefix}.detail is required`);
    if (Array.isArray(step.highlightPartIds)) {
      for (const pid of step.highlightPartIds) {
        if (!partIds.has(pid)) {
          err(file, `${prefix}.highlightPartIds references unknown part "${pid}"`);
        }
      }
    }
  });
}

function validateFurnitureData() {
  if (!existsSync(DATA_DIR)) {
    console.log("INFO: src/data/furniture not found yet (0 data files checked).");
    return;
  }

  const files = readdirSync(DATA_DIR)
    .filter((f) => f.endsWith(".json"))
    .sort();

  const seenIds = new Set();
  const seenSlugs = new Set();

  for (const file of files) {
    const fullPath = path.join(DATA_DIR, file);
    let data;
    try {
      data = JSON.parse(readFileSync(fullPath, "utf8"));
    } catch (e) {
      err(file, `Invalid JSON: ${e instanceof Error ? e.message : String(e)}`);
      continue;
    }

    if (!isNonEmptyString(data.id)) {
      err(file, "id is required");
    } else if (seenIds.has(data.id)) {
      err(file, `duplicate id "${data.id}" across catalog`);
    } else {
      seenIds.add(data.id);
    }

    if (!isNonEmptyString(data.slug)) {
      err(file, "slug is required");
    } else if (seenSlugs.has(data.slug)) {
      err(file, `duplicate slug "${data.slug}" across catalog`);
    } else {
      seenSlugs.add(data.slug);
    }

    if (!isNonEmptyString(data.nameTh)) err(file, "nameTh is required");
    if (!isNonEmptyString(data.nameEn)) err(file, "nameEn is required");
    if (!CATEGORIES.includes(data.category)) {
      err(file, `category "${data.category}" is invalid`);
    }
    if (!COMPLEXITIES.includes(data.complexity)) {
      err(file, `complexity "${data.complexity}" is invalid`);
    }
    if (!DISPLAY_UNITS.includes(data.defaultUnit)) {
      err(file, `defaultUnit "${data.defaultUnit}" must be "mm" or "cm"`);
    }
    if (!isNonEmptyString(data.summary)) err(file, "summary is required");
    if (!Array.isArray(data.tags)) err(file, "tags must be an array");

    if (!data.overallSizeMm || typeof data.overallSizeMm !== "object") {
      err(file, "overallSizeMm is required");
    } else {
      if (!isPositiveNumber(data.overallSizeMm.widthMm)) {
        err(file, "overallSizeMm.widthMm must be > 0");
      }
      if (!isPositiveNumber(data.overallSizeMm.depthMm)) {
        err(file, "overallSizeMm.depthMm must be > 0");
      }
      if (!isPositiveNumber(data.overallSizeMm.heightMm)) {
        err(file, "overallSizeMm.heightMm must be > 0");
      }
    }

    if (!data.reviewMeta || typeof data.reviewMeta !== "object") {
      err(file, "reviewMeta is required");
    } else {
      if (!["draft", "reviewed"].includes(data.reviewMeta.status)) {
        err(file, `reviewMeta.status "${data.reviewMeta.status}" is invalid`);
      }
      if (!isNonEmptyString(data.reviewMeta.priceDisclaimer)) {
        err(file, "reviewMeta.priceDisclaimer is required");
      }
    }

    if (!data.tiers || typeof data.tiers !== "object") {
      err(file, "tiers object is required");
      continue;
    }

    for (const tierKey of SKILL_TIERS) {
      const tier = data.tiers[tierKey];
      if (!tier || typeof tier !== "object") {
        err(file, `tiers.${tierKey} is required`);
        continue;
      }
      if (tier.tier !== tierKey) {
        err(file, `tiers.${tierKey}.tier must equal "${tierKey}"`);
      }
      if (!isNonEmptyString(tier.label)) err(file, `tiers.${tierKey}.label is required`);
      if (!isNonEmptyString(tier.joineryMethod)) {
        err(file, `tiers.${tierKey}.joineryMethod is required`);
      }
      if (!isNonEmptyString(tier.finishMethod)) {
        err(file, `tiers.${tierKey}.finishMethod is required`);
      }
      if (!WORKSHOP_LEVELS.includes(tier.minRecommendedWorkshop)) {
        err(
          file,
          `tiers.${tierKey}.minRecommendedWorkshop "${tier.minRecommendedWorkshop}" is invalid`
        );
      }
      if (!isPositiveNumber(tier.estimatedHours)) {
        err(file, `tiers.${tierKey}.estimatedHours must be > 0`);
      }
      if (!isNonEmptyString(tier.overview)) {
        err(file, `tiers.${tierKey}.overview is required`);
      }

      const partIds = validateCutList(file, tierKey, tier.cutList);
      validateShoppingList(file, tierKey, tier.shoppingList);
      validateChecklist(file, tierKey, tier.checklist, partIds);

      if (tier.workshopAdaptations && typeof tier.workshopAdaptations === "object") {
        for (const wl of Object.keys(tier.workshopAdaptations)) {
          if (!WORKSHOP_LEVELS.includes(wl)) {
            err(file, `tiers.${tierKey}.workshopAdaptations has invalid key "${wl}"`);
          }
        }
      }
    }
  }

  console.log(`Checked ${files.length} furniture data file(s).`);
}

function runNodeScript(relativeEntry, args) {
  const entryPath = path.join(ROOT, relativeEntry);
  const result = spawnSync(process.execPath, [entryPath, ...args], {
    stdio: "inherit",
  });
  if (result.error) {
    throw result.error;
  }
  return result.status ?? 1;
}

validateFurnitureData();

if (errors.length > 0) {
  console.error(`\nData verification failed with ${errors.length} error(s):`);
  for (const message of errors) {
    console.error(`  - ${message}`);
  }
  process.exit(1);
}

if (!DATA_ONLY) {
  console.log("Running tsc --noEmit...");
  if (runNodeScript(path.join("node_modules", "typescript", "bin", "tsc"), ["--noEmit"]) !== 0) {
    process.exit(1);
  }
  console.log("Running vite build...");
  if (runNodeScript(path.join("node_modules", "vite", "bin", "vite.js"), ["build"]) !== 0) {
    process.exit(1);
  }
}

console.log("Verify passed.");
