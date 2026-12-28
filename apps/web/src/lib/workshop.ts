import type { SkillTier, TierPlan, WorkshopLevel } from "@chang-mai/shared";

export interface WorkshopOption {
  value: WorkshopLevel;
  label: string;
  shortLabel: string;
  description: string;
  examples: string;
  rank: number;
}

export const WORKSHOP_OPTIONS: WorkshopOption[] = [
  {
    value: "none",
    label: "ไม่มีเครื่องมือไฟฟ้า (สั่งตัดสำเร็จ)",
    shortLabel: "ไม่มีเครื่องมือไฟฟ้า",
    description: "ยังไม่มีสว่านหรือเลื่อยไฟฟ้า เหมาะกับการสั่งตัดไม้จากร้านและประกอบเองแบบง่าย",
    examples: "ไขควงมือ, ค้อนยาง, กาวไม้, กระดาษทราย",
    rank: 0,
  },
  {
    value: "drill_basic",
    label: "มีสว่านและเครื่องมือพื้นฐาน",
    shortLabel: "สว่านและเครื่องมือพื้นฐาน",
    description: "เจาะและขันสกรูเองได้ แต่ยังไม่มีเลื่อยไฟฟ้าสำหรับตัดแผ่นไม้ขนาดใหญ่",
    examples: "สว่านไร้สาย, ตลับเมตร, ฉากเหล็ก, แคลมป์, กาวไม้",
    rank: 1,
  },
  {
    value: "handheld_power",
    label: "มีเครื่องมือไฟฟ้าพกพา",
    shortLabel: "เครื่องมือไฟฟ้าพกพา",
    description: "สามารถตัด เจาะ ขัด และเข้าไม้ระดับกลางได้เองที่บ้าน",
    examples: "เลื่อยวงเดือน/จิ๊กซอว์, เราเตอร์เล็ก, เครื่องขัดกระดาษทราย, จิ๊กเจาะเอียง",
    rank: 2,
  },
  {
    value: "full_shop",
    label: "มีเครื่องมือช่างไม้ครบชุด",
    shortLabel: "เครื่องมือช่างไม้ครบชุด",
    description: "รองรับงานไม้ละเอียด การเข้าเดือย และเซาะร่องที่ต้องการความแม่นยำสูง",
    examples: "โต๊ะเลื่อย, เลื่อยองศา, เครื่องไส, โต๊ะเราเตอร์, แคลมป์ยาว",
    rank: 3,
  },
];

export const SKILL_TIER_LABELS: Record<SkillTier, { label: string; badge: string; description: string }> = {
  beginner: {
    label: "Beginner",
    badge: "มือใหม่ / เรียบง่าย",
    description: "เน้นประกอบเร็ว ใช้อุปกรณ์น้อย และเข้าไม้ตรงไปตรงมา",
  },
  intermediate: {
    label: "Intermediate",
    badge: "ระดับกลาง / แข็งแรง",
    description: "ซ่อนสกรูหรือใช้เดือยไม้ งานเรียบร้อยและทนทานขึ้น",
  },
  pro: {
    label: "Pro",
    badge: "งานช่าง / ประณีต",
    description: "เข้าไม้แบบช่างไม้ เซาะร่องหรือเดือยจริง เคลือบผิวเต็มระบบ",
  },
};

export function getWorkshopOption(level: WorkshopLevel): WorkshopOption {
  return WORKSHOP_OPTIONS.find((opt) => opt.value === level) ?? WORKSHOP_OPTIONS[0];
}

export function getWorkshopRank(level: WorkshopLevel): number {
  return getWorkshopOption(level).rank;
}

export interface WorkshopCompatibility {
  status: "ok" | "adapt" | "gap";
  title: string;
  message: string;
  adaptationNote?: string;
  alternative?: string;
  requiresCutService: boolean;
  cutServiceNote?: string;
}

export function evaluateWorkshopCompatibility(
  tierPlan: TierPlan,
  selectedWorkshop: WorkshopLevel
): WorkshopCompatibility {
  const userRank = getWorkshopRank(selectedWorkshop);
  const reqRank = getWorkshopRank(tierPlan.minRecommendedWorkshop);
  const reqOption = getWorkshopOption(tierPlan.minRecommendedWorkshop);
  const adaptation = tierPlan.workshopAdaptations[selectedWorkshop];
  const requiresCutService = userRank < 2;
  const cutServiceNote =
    selectedWorkshop === "drill_basic"
      ? "ก่อนสั่งซื้อไม้แบบเต็มแผ่น (1220×2440 mm) แนะนำให้นำรายการตัดไม้หรือส่งออกไฟล์ BOQ ให้ทางร้านไม้/ร้านวัสดุช่วยตัดซอยตามขนาดให้เรียบร้อยก่อน เพราะเครื่องมือพื้นฐานยังไม่มีเลื่อยวงเดือนหรือโต๊ะเลื่อยสำหรับตัดไม้เอง เพื่อให้นำกลับมาประกอบได้ทันทีและได้ขอบตัดที่ตรงได้ฉาก"
      : selectedWorkshop === "none"
        ? "เนื่องจากยังไม่มีเลื่อยไฟฟ้าสำหรับตัดไม้เต็มแผ่น แนะนำให้นำรายการตัดไม้หรือไฟล์ BOQ ส่งให้ร้านไม้ตัดตามขนาดให้ครบทุกชิ้นก่อนนำกลับมาประกอบ"
        : undefined;

  if (userRank >= reqRank) {
    return {
      status: "ok",
      title: requiresCutService
        ? "พร้อมสำหรับขั้นตอนประกอบ (แนะนำให้ร้านไม้ตัดชิ้นงานให้พร้อมก่อน)"
        : "เครื่องมือของคุณพร้อมสำหรับงานระดับนี้",
      message: requiresCutService
        ? "สว่านและเครื่องมือพื้นฐานครอบคลุมการเจาะ ยึดสกรู และประกอบทั้งหมดแล้ว แต่ยังไม่มีเลื่อยวงเดือน/โต๊ะเลื่อยสำหรับตัดแผ่นไม้เอง"
        : `แนะนำขั้นต่ำ: ${reqOption.shortLabel} — คุณมีเครื่องมือครอบคลุมขั้นตอนหลักแล้ว`,
      adaptationNote: adaptation?.note,
      alternative: adaptation?.alternative,
      requiresCutService,
      cutServiceNote,
    };
  }

  const gap = reqRank - userRank;
  if (gap === 1) {
    return {
      status: "adapt",
      title: "สามารถทำได้ โดยปรับขั้นตอนบางจุด",
      message: `ระดับนี้แนะนำ ${reqOption.shortLabel} ขึ้นไป สามารถทดแทนด้วยการสั่งตัดหรือปรับวิธีเข้าไม้ได้`,
      adaptationNote: adaptation?.note,
      alternative:
        adaptation?.alternative ??
        "สั่งตัดชิ้นไม้ตามรายการตัดไม้จากร้านค้าไม้ แล้วประกอบเองด้วยเครื่องมือที่มี",
      requiresCutService,
      cutServiceNote,
    };
  }

  return {
    status: "gap",
    title: "เครื่องมืออาจยังไม่เพียงพอสำหรับระดับนี้โดยตรง",
    message: `ระดับนี้แนะนำ ${reqOption.shortLabel} ขึ้นไป แนะนำให้ลดระดับเป็น Beginner หรือใช้บริการสั่งตัดและเซาะร่องจากร้านไม้`,
    adaptationNote: adaptation?.note,
    alternative:
      adaptation?.alternative ??
      "ส่งรายการตัดไม้ให้ร้านไม้ตัดหรือเซาะร่อง หรือเลือกดูแผนระดับ Beginner แทน",
    requiresCutService,
    cutServiceNote,
  };
}
