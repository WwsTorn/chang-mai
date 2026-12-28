import type {
  CutListItem,
  FurnitureItem,
  ShoppingListItem,
  TierPlan,
} from "@chang-mai/shared";
import { computeCutLayout } from "./cutLayout";

export interface ImportResult {
  item: FurnitureItem;
  warnings: string[];
  mode: "sketchup_demo" | "csv_import" | "json_import";
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function toPositiveNumber(raw: string | undefined, fallback?: number): number | undefined {
  if (raw === undefined || raw.trim() === "") return fallback;
  const cleaned = raw.replace(/[^0-9.]/g, "");
  const num = Number(cleaned);
  return Number.isFinite(num) && num > 0 ? num : fallback;
}

function guessRole(name: string): CutListItem["role"] {
  const lower = name.toLowerCase();
  if (/leg|ขา/.test(lower)) return "leg";
  if (/shelf|ชั้น/.test(lower)) return "shelf";
  if (/door|บาน|ประตู/.test(lower)) return "door";
  if (/drawer|ลิ้นชัก/.test(lower)) return "drawer";
  if (/frame|คาน|กรอบ|โครง/.test(lower)) return "frame";
  return "panel";
}

function findColumnIndex(headers: string[], candidates: string[]): number {
  const normalized = headers.map((h) => h.toLowerCase().replace(/[^a-z0-9ก-ฮ]/g, ""));
  for (const cand of candidates) {
    const idx = normalized.findIndex((h) => h.includes(cand));
    if (idx !== -1) return idx;
  }
  return -1;
}

function buildGeneratedItem(
  cutList: CutListItem[],
  sourceKind: "csv_import" | "json_import",
  fileName: string
): FurnitureItem {
  const layout = computeCutLayout(cutList);
  const sheetCount = Math.max(1, layout.totalSheets);
  const baseName = fileName.replace(/\.(csv|json|skp)$/i, "") || "Imported Furniture";
  const slug = `import-${Date.now()}`;

  const maxW = Math.max(...cutList.map((c) => c.widthMm), 400);
  const maxL = Math.max(...cutList.map((c) => c.lengthMm), 600);
  const totalThickness = cutList.reduce((sum, c) => sum + c.thicknessMm, 0);

  const shoppingList: ShoppingListItem[] = [
    {
      id: "imp-sheet",
      name: "แผ่นไม้มาตรฐาน 1220×2440mm (ประเมินจาก Cut Layout)",
      category: "wood",
      spec: `คำนวณรวม ${sheetCount} แผ่น (ใช้พื้นที่เฉลี่ย ${layout.averageUtilizationPct.toFixed(0)}%)`,
      qty: sheetCount,
      unit: "แผ่น",
      priceMinThb: 750,
      priceMaxThb: 1450,
      whereToBuy: "ร้านค้าไม้ท้องถิ่น / ไทวัสดุ / โกลบอลเฮ้าส์",
    },
    {
      id: "imp-screw",
      name: "สกรูเกลียวปล่อยยึดไม้",
      category: "hardware",
      spec: "M4×40mm กล่องเล็ก",
      qty: 1,
      unit: "กล่อง",
      priceMinThb: 90,
      priceMaxThb: 160,
    },
    {
      id: "imp-glue",
      name: "กาวลาเท็กซ์งานไม้",
      category: "adhesive",
      spec: "500g",
      qty: 1,
      unit: "ขวด",
      priceMinThb: 85,
      priceMaxThb: 140,
    },
    {
      id: "imp-sand",
      name: "กระดาษทรายน้ำ/แห้ง (คละเบอร์)",
      category: "abrasive",
      spec: "#120, #180, #240",
      qty: 1,
      unit: "ชุด",
      priceMinThb: 60,
      priceMaxThb: 110,
    },
    {
      id: "imp-finish",
      name: "แลคเกอร์/น้ำมันเคลือบผิวไม้ใส",
      category: "finish",
      spec: "1 กระป๋อง (0.9 ลิตร)",
      qty: 1,
      unit: "กระป๋อง",
      priceMinThb: 280,
      priceMaxThb: 490,
    },
  ];

  const allPartIds = cutList.map((c) => c.id);

  const makeTier = (
    tier: TierPlan["tier"],
    label: string,
    joineryMethod: string,
    finishMethod: string,
    minRecommendedWorkshop: TierPlan["minRecommendedWorkshop"],
    estimatedHours: number,
    overview: string
  ): TierPlan => ({
    tier,
    label,
    joineryMethod,
    finishMethod,
    minRecommendedWorkshop,
    estimatedHours,
    overview,
    cutList,
    shoppingList,
    checklist: [
      {
        id: `${tier}-step-1`,
        phase: "prep",
        title: "ตรวจสอบขนาดจากไฟล์นำเข้า",
        detail: `เช็กจำนวนชิ้นทั้งหมด ${cutList.reduce((s, c) => s + c.qty, 0)} ชิ้น และเทียบความหนาไม้จริงก่อนสั่งตัด`,
        highlightPartIds: allPartIds.slice(0, 2),
      },
      {
        id: `${tier}-step-2`,
        phase: "cut",
        title: "ตัดชิ้นไม้ตามแผนผังแผ่น 1220×2440mm",
        detail: `ใช้แผนตัดไม้ ${sheetCount} แผ่นเป็นแนวทาง โดยเผื่อความหนาใบเลื่อย (kerf) 3mm`,
        requiresCutTool: true,
        highlightPartIds: allPartIds,
      },
      {
        id: `${tier}-step-3`,
        phase: "join",
        title: `ประกอบโครงและเข้าไม้ (${joineryMethod})`,
        detail: "ประกอบโครงหลักก่อน เช็กมุมฉากทั้ง 4 ด้าน แล้วค่อยยึดชั้นหรือบานเพิ่ม",
        highlightPartIds: allPartIds,
      },
      {
        id: `${tier}-step-4`,
        phase: "sand",
        title: "ขัดลบเสี้ยนและเตรียมผิว",
        detail: "ขัดไล่จากเบอร์ #120 → #180 → #240 แล้วเช็ดฝุ่นให้สะอาดก่อนลงงานเคลือบ",
      },
      {
        id: `${tier}-step-5`,
        phase: "finish",
        title: `เคลือบผิวไม้ (${finishMethod})`,
        detail: "ทาหรือเช็ดเคลือบ 2 รอบ ทิ้งให้แห้งตามฉลากและขัดลูบเบาๆ ระหว่างรอบ",
      },
    ],
    workshopAdaptations: {
      none: {
        note: "ควรส่งไฟล์ CSV ให้ร้านไม้ตัดชิ้นส่วนทั้งหมดแล้วนำมาประกอบที่หน้างาน",
        alternative: "ใช้ฉากเหล็กและสกรูมือขันยึดในจุดโครงสร้างหลัก",
      },
      drill_basic: {
        note: "สั่งตัดจากร้านตาม Cut List แล้วใช้สว่านนำร่องก่อนขันสกรูทุกจุด",
      },
    },
  });

  return {
    id: slug,
    slug,
    nameTh: `ชิ้นงานนำเข้า: ${baseName}`,
    nameEn: baseName,
    category: "cabinet",
    complexity: cutList.length > 8 ? "high" : cutList.length > 4 ? "medium" : "low",
    defaultUnit: "mm",
    overallSizeMm: {
      widthMm: Math.round(maxW),
      depthMm: Math.round(Math.min(maxW, Math.max(300, totalThickness * 4))),
      heightMm: Math.round(maxL),
    },
    summary: `วิเคราะห์อัตโนมัติจากไฟล์ ${fileName} พบรายการตัดไม้ ${cutList.length} รายการ (ประมาณ ${sheetCount} แผ่นมาตรฐานไทย)`,
    tags: ["นำเข้าจากไฟล์", "SketchUp CutList", sourceKind === "csv_import" ? "CSV" : "JSON"],
    source: {
      kind: sourceKind,
      originalFileName: fileName,
    },
    reviewMeta: {
      status: "draft",
      priceDisclaimer: "ราคาเป็นค่าประมาณการเบื้องต้นจากการคำนวณจำนวนแผ่นไม้ โปรดเช็กราคาวัสดุจริงก่อนสั่งซื้อ",
    },
    tiers: {
      beginner: makeTier(
        "beginner",
        "Beginner (เรียบง่าย)",
        "Butt Joint + กาวไม้ + สกรู",
        "สี/แลคเกอร์ทาด้วยแปรง 2 รอบ",
        "drill_basic",
        4,
        "ประกอบตรงไปตรงมา เหมาะกับการสั่งตัดแล้วนำมายึดสกรูเอง"
      ),
      intermediate: makeTier(
        "intermediate",
        "Intermediate (ซ่อนจุดยึด)",
        "Pocket Hole / เดือยกลม + กาวไม้",
        "ย้อมสี/น้ำมันทาไม้ 2 รอบ",
        "handheld_power",
        6,
        "เน้นความเรียบร้อยซ่อนหัวสกรู เพิ่มความแข็งแรงสำหรับใช้งานระยะยาว"
      ),
      pro: makeTier(
        "pro",
        "Pro (งานช่างประณีต)",
        "เซาะร่อง Dado / Rabbet + เดือย",
        "ยูรีเทน/แลคเกอร์พ่น 3 รอบ",
        "full_shop",
        10,
        "เน้นโครงสร้างรับน้ำหนักสูงและผิวงานละเอียดระดับเฟอร์นิเจอร์สั่งทำ"
      ),
    },
  };
}

export function parseCutListCsv(csvText: string, fileName: string): ImportResult {
  const warnings: string[] = [];
  const rawLines = csvText
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (rawLines.length < 2) {
    throw new Error("ไฟล์ CSV ต้องมีอย่างน้อย 1 แถวหัวตาราง และ 1 แถวข้อมูลชิ้นไม้");
  }

  const headers = parseCsvLine(rawLines[0]);
  const nameIdx = findColumnIndex(headers, ["partname", "part", "name", "designation", "ชิ้น"]);
  const matIdx = findColumnIndex(headers, ["material", "mat", "วัสดุ"]);
  const widthIdx = findColumnIndex(headers, ["width", "กว้าง", "w"]);
  const lengthIdx = findColumnIndex(headers, ["length", "height", "ยาว", "l"]);
  const thickIdx = findColumnIndex(headers, ["thickness", "thick", "หนา", "t"]);
  const qtyIdx = findColumnIndex(headers, ["qty", "quantity", "count", "จำนวน"]);
  const notesIdx = findColumnIndex(headers, ["note", "remark", "หมายเหตุ"]);

  const isCmHeader = headers.some((h) => /\(cm\)|_cm\b/i.test(h));
  const unitFactor = isCmHeader ? 10 : 1;
  if (isCmHeader) {
    warnings.push("ตรวจพบหน่วย cm ในหัวตาราง ระบบแปลงเป็น mm ให้อัตโนมัติแล้ว");
  }

  const cutList: CutListItem[] = [];

  for (let i = 1; i < rawLines.length; i++) {
    const cols = parseCsvLine(rawLines[i]);
    if (cols.every((c) => c === "")) continue;

    const partName = (nameIdx >= 0 ? cols[nameIdx] : cols[0]) || `ชิ้นส่วน ${i}`;
    const material = (matIdx >= 0 ? cols[matIdx] : "ไม้อัดยาง") || "ไม้อัดยาง";
    const widthVal = toPositiveNumber(widthIdx >= 0 ? cols[widthIdx] : cols[2]);
    const lengthVal = toPositiveNumber(lengthIdx >= 0 ? cols[lengthIdx] : cols[3]);
    const thickIsCm = thickIdx >= 0 && /\(cm\)|_cm\b/i.test(headers[thickIdx]);
    const rawThickVal = toPositiveNumber(thickIdx >= 0 ? cols[thickIdx] : cols[4]);
    const qtyVal = Math.max(1, Math.round(toPositiveNumber(qtyIdx >= 0 ? cols[qtyIdx] : cols[5], 1) ?? 1));

    if (!widthVal || !lengthVal) {
      warnings.push(`ข้ามแถวที่ ${i + 1} (${partName}) เพราะขนาดกว้าง/ยาวไม่ถูกต้อง`);
      continue;
    }

    cutList.push({
      id: `csv-p${cutList.length + 1}`,
      partName,
      material,
      widthMm: Math.round(widthVal * unitFactor),
      lengthMm: Math.round(lengthVal * unitFactor),
      thicknessMm: Math.round(
        rawThickVal !== undefined ? rawThickVal * (thickIsCm ? 10 : 1) : 15
      ),
      qty: qtyVal,
      role: guessRole(partName),
      notes: notesIdx >= 0 && cols[notesIdx] ? cols[notesIdx] : undefined,
    });
  }

  if (cutList.length === 0) {
    throw new Error("ไม่พบรายการชิ้นไม้ที่อ่านขนาดได้ในไฟล์ CSV นี้");
  }

  return {
    item: buildGeneratedItem(cutList, "csv_import", fileName),
    warnings,
    mode: "csv_import",
  };
}

export function parseFurnitureJson(jsonText: string, fileName: string): ImportResult {
  const parsed: unknown = JSON.parse(jsonText);
  const warnings: string[] = [];

  if (parsed && typeof parsed === "object" && "tiers" in parsed && "overallSizeMm" in parsed) {
    const item = parsed as FurnitureItem;
    return {
      item: {
        ...item,
        source: {
          kind: "json_import",
          originalFileName: fileName,
        },
      },
      warnings,
      mode: "json_import",
    };
  }

  const list = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === "object" && "cutList" in parsed && Array.isArray((parsed as { cutList: unknown }).cutList)
      ? (parsed as { cutList: unknown[] }).cutList
      : null;

  if (!list || list.length === 0) {
    throw new Error("ไฟล์ JSON ต้องเป็น FurnitureItem เต็มรูปแบบ หรืออาเรย์ของรายการ cutList");
  }

  const cutList: CutListItem[] = [];
  list.forEach((raw, idx) => {
    if (!raw || typeof raw !== "object") return;
    const obj = raw as Record<string, unknown>;
    const partName = String(obj.partName ?? obj.name ?? `ชิ้นส่วน ${idx + 1}`);
    const material = String(obj.material ?? "ไม้อัดยาง");
    const widthMm = Number(obj.widthMm ?? obj.width ?? 0);
    const lengthMm = Number(obj.lengthMm ?? obj.length ?? 0);
    const thicknessMm = Number(obj.thicknessMm ?? obj.thickness ?? 15);
    const qty = Math.max(1, Math.round(Number(obj.qty ?? obj.quantity ?? 1)));

    if (!(widthMm > 0 && lengthMm > 0)) {
      warnings.push(`ข้ามรายการที่ ${idx + 1} (${partName}) เพราะขนาดกว้าง/ยาวไม่ถูกต้อง`);
      return;
    }

    cutList.push({
      id: typeof obj.id === "string" && obj.id ? obj.id : `json-p${cutList.length + 1}`,
      partName,
      material,
      widthMm: Math.round(widthMm),
      lengthMm: Math.round(lengthMm),
      thicknessMm: Math.round(thicknessMm > 0 ? thicknessMm : 15),
      qty,
      role: guessRole(partName),
      notes: typeof obj.notes === "string" ? obj.notes : undefined,
    });
  });

  if (cutList.length === 0) {
    throw new Error("ไม่พบรายการชิ้นไม้ที่ใช้งานได้ในไฟล์ JSON");
  }

  return {
    item: buildGeneratedItem(cutList, "json_import", fileName),
    warnings,
    mode: "json_import",
  };
}

export async function importDesignFile(
  file: File,
  demoFallback: FurnitureItem
): Promise<ImportResult> {
  const lowerName = file.name.toLowerCase();

  if (lowerName.endsWith(".skp")) {
    return {
      item: {
        ...demoFallback,
        source: {
          kind: "sketchup_demo",
          originalFileName: file.name,
        },
      },
      warnings: [
        "ไฟล์ .skp เป็นรูปแบบ binary เฉพาะของ Trimble จึงยังไม่สามารถถอดขนาดโดยตรงบนเบราว์เซอร์ได้",
        `แสดงผลวิเคราะห์จำลอง (${demoFallback.nameTh}) เพื่อทดลองใช้งานคู่มือเต็มรูปแบบ — แนะนำ Export เป็น CutList .csv หรือ .json จาก SketchUp เพื่อคำนวณขนาดจริง`,
      ],
      mode: "sketchup_demo",
    };
  }

  if (lowerName.endsWith(".csv")) {
    const text = await file.text();
    return parseCutListCsv(text, file.name);
  }

  if (lowerName.endsWith(".json")) {
    const text = await file.text();
    return parseFurnitureJson(text, file.name);
  }

  throw new Error("รองรับเฉพาะไฟล์ .skp (โหมดจำลอง), .csv และ .json เท่านั้น");
}
