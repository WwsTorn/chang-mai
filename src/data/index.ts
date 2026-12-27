import type { FurnitureItem } from "../types/furniture";
import wallShelf from "./furniture/wall-shelf.json";
import woodBench from "./furniture/wood-bench.json";
import deskWithDrawer from "./furniture/desk-with-drawer.json";
import sampleCabinet from "./furniture/sample-cabinet.json";

export const CATALOG_ITEMS: FurnitureItem[] = [
  wallShelf as FurnitureItem,
  woodBench as FurnitureItem,
  deskWithDrawer as FurnitureItem,
];

export const SAMPLE_SKETCHUP_ITEM: FurnitureItem = sampleCabinet as FurnitureItem;

export const ALL_SEEDED_ITEMS: FurnitureItem[] = [...CATALOG_ITEMS, SAMPLE_SKETCHUP_ITEM];

export function findSeededItemBySlug(slug: string): FurnitureItem | undefined {
  return ALL_SEEDED_ITEMS.find((item) => item.slug === slug);
}
