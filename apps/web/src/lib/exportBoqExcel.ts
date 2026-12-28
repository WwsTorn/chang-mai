import writeXlsxFile, {
  type FileContent,
  type Row,
  type Sheet,
} from "write-excel-file/browser";
import type { DisplayUnit, FurnitureItem, TierPlan } from "@chang-mai/shared";
import { getPartCode } from "./customizer";
import {
  calculateBudget,
  formatOverallSize,
  SHOPPING_CATEGORY_LABELS,
} from "./format";

export interface BoqWorkbookData {
  fileName: string;
  boqRows: Row[];
  cutListRows: Row[];
  sheets: Sheet<FileContent>[];
  totalMinThb: number;
  totalMaxThb: number;
}

function toDisplayDim(mm: number, unit: DisplayUnit): number {
  const val = unit === "cm" ? mm / 10 : mm;
  return Number(val.toFixed(1));
}

export function buildBoqWorkbookData(
  item: FurnitureItem,
  tierPlan: TierPlan,
  unit: DisplayUnit
): BoqWorkbookData {
  const budget = calculateBudget(tierPlan.shoppingList);
  const overallLabel = formatOverallSize(
    item.overallSizeMm.widthMm,
    item.overallSizeMm.depthMm,
    item.overallSizeMm.heightMm,
    unit
  );

  const boqRows: Row[] = [
    [
      { value: `BOQ - ${item.nameTh} (${item.nameEn})`, fontWeight: "bold" },
    ],
    [
      { value: `ขนาดรวม: ${overallLabel} | ระดับงาน: ${tierPlan.label}` },
    ],
    [],
    [
      { value: "ลำดับ", fontWeight: "bold", backgroundColor: "#efe5d8" },
      { value: "รายการวัสดุ", fontWeight: "bold", backgroundColor: "#efe5d8" },
      { value: "หมวดหมู่", fontWeight: "bold", backgroundColor: "#efe5d8" },
      { value: "สเปก", fontWeight: "bold", backgroundColor: "#efe5d8" },
      { value: "จำนวน", fontWeight: "bold", backgroundColor: "#efe5d8" },
      { value: "หน่วย", fontWeight: "bold", backgroundColor: "#efe5d8" },
      { value: "ราคาต่ำสุด/หน่วย (THB)", fontWeight: "bold", backgroundColor: "#efe5d8" },
      { value: "ราคาสูงสุด/หน่วย (THB)", fontWeight: "bold", backgroundColor: "#efe5d8" },
      { value: "รวมต่ำสุด (THB)", fontWeight: "bold", backgroundColor: "#efe5d8" },
      { value: "รวมสูงสุด (THB)", fontWeight: "bold", backgroundColor: "#efe5d8" },
    ],
    ...tierPlan.shoppingList.map((s, idx): Row => [
      { type: Number, value: idx + 1 },
      { type: String, value: s.name },
      { type: String, value: SHOPPING_CATEGORY_LABELS[s.category] },
      { type: String, value: s.spec },
      { type: Number, value: s.qty },
      { type: String, value: s.unit },
      { type: Number, value: s.priceMinThb },
      { type: Number, value: s.priceMaxThb },
      { type: Number, value: Math.round(s.priceMinThb * s.qty) },
      { type: Number, value: Math.round(s.priceMaxThb * s.qty) },
    ]),
    [],
    [
      { value: "" },
      { value: "รวมงบประมาณทั้งหมด (THB)", fontWeight: "bold", backgroundColor: "#f7efe4" },
      { value: "", backgroundColor: "#f7efe4" },
      { value: "", backgroundColor: "#f7efe4" },
      { value: "", backgroundColor: "#f7efe4" },
      { value: "", backgroundColor: "#f7efe4" },
      { value: "", backgroundColor: "#f7efe4" },
      { value: "", backgroundColor: "#f7efe4" },
      {
        type: Number,
        value: Math.round(budget.minThb),
        fontWeight: "bold",
        backgroundColor: "#f7efe4",
      },
      {
        type: Number,
        value: Math.round(budget.maxThb),
        fontWeight: "bold",
        backgroundColor: "#f7efe4",
      },
    ],
    [],
    [{ value: `หมายเหตุ: ${item.reviewMeta.priceDisclaimer}` }],
  ];

  const cutListRows: Row[] = [
    [
      { value: `Cut List - ${item.nameTh} (${overallLabel})`, fontWeight: "bold" },
    ],
    [],
    [
      { value: "รหัส", fontWeight: "bold", backgroundColor: "#efe5d8" },
      { value: "ชิ้นส่วน", fontWeight: "bold", backgroundColor: "#efe5d8" },
      { value: "วัสดุ", fontWeight: "bold", backgroundColor: "#efe5d8" },
      { value: `กว้าง (${unit})`, fontWeight: "bold", backgroundColor: "#efe5d8" },
      { value: `ยาว (${unit})`, fontWeight: "bold", backgroundColor: "#efe5d8" },
      { value: "หนา (mm)", fontWeight: "bold", backgroundColor: "#efe5d8" },
      { value: "จำนวน", fontWeight: "bold", backgroundColor: "#efe5d8" },
      { value: "หมายเหตุ", fontWeight: "bold", backgroundColor: "#efe5d8" },
    ],
    ...tierPlan.cutList.map((part, idx): Row => [
      { type: String, value: getPartCode(idx), fontWeight: "bold" },
      { type: String, value: part.partName },
      { type: String, value: part.material },
      { type: Number, value: toDisplayDim(part.widthMm, unit) },
      { type: Number, value: toDisplayDim(part.lengthMm, unit) },
      { type: Number, value: part.thicknessMm },
      { type: Number, value: part.qty },
      { type: String, value: part.notes ?? "" },
    ]),
  ];

  const sheets: Sheet<FileContent>[] = [
    {
      sheet: "BOQ",
      data: boqRows,
      columns: [
        { width: 8 },
        { width: 34 },
        { width: 18 },
        { width: 30 },
        { width: 10 },
        { width: 10 },
        { width: 18 },
        { width: 18 },
        { width: 16 },
        { width: 16 },
      ],
    },
    {
      sheet: "Cut List",
      data: cutListRows,
      columns: [
        { width: 8 },
        { width: 32 },
        { width: 24 },
        { width: 12 },
        { width: 12 },
        { width: 12 },
        { width: 10 },
        { width: 34 },
      ],
    },
  ];

  const sizeTag = `${Math.round(item.overallSizeMm.widthMm)}x${Math.round(item.overallSizeMm.depthMm)}x${Math.round(item.overallSizeMm.heightMm)}mm`;
  const fileName = `${item.slug}-${sizeTag}-BOQ.xlsx`;

  return {
    fileName,
    boqRows,
    cutListRows,
    sheets,
    totalMinThb: Math.round(budget.minThb),
    totalMaxThb: Math.round(budget.maxThb),
  };
}

export async function exportBoqExcel(
  item: FurnitureItem,
  tierPlan: TierPlan,
  unit: DisplayUnit
): Promise<void> {
  const { sheets, fileName } = buildBoqWorkbookData(item, tierPlan, unit);
  await writeXlsxFile(sheets).toFile(fileName);
}
