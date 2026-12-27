import type { SkillTier, TierPlan, WorkshopLevel } from "../types/furniture";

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
    shortLabel: "ไม่มีเครื่องมือ",
    description: "ไม่มีสว่านหรือเลื่อยไฟฟ้า เหมาะกับสั่งตัดไม้จากร้านและประกอบง่ายๆ",
    examples: "ไขควงมือ, ค้อนยาง, กาวไม้, กระดาษทราย",
    rank: 0,
  },
  {
    value: "drill_basic",
    label: "มีสว่าน + เครื่องมือพื้นฐาน",
    shortLabel: "สว่านพื้นฐาน",
    description: "เจาะและขันสกรูเองได้ แต่ยังไม่มีเลื่อยไฟฟ้าสำหรับตัดแผ่นใหญ่",
    examples: "สว่านไร้สาย, ตลับเมตร, ฉากเหล็ก, แคลมป์, กาวไม้",
    rank: 1,
  },
  {
    value: "handheld_power",
    label: "มีเครื่องมือไฟฟ้าพกพา",
    shortLabel: "เครื่องมือพกพา",
    description: "ตัด เจาะ ขัด และเข้าไม้ระดับกลางได้เองที่บ้าน",
    examples: "เลื่อยวงเดือน/จิ๊กซอว์, เราเตอร์เล็ก, เครื่องขัดกระดาษทราย, จิ๊กเจาะเอียง",
    rank: 2,
  },
  {
    value: "full_shop",
    label: "มีโรงงาน/โต๊ะเลื่อยครบชุด",
    shortLabel: "Full Shop",
    description: "ทำงานไม้ละเอียดและเข้าเดือย/เซาะร่องความแม่นยำสูงได้ครบ",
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

  if (userRank >= reqRank) {
    return {
      status: "ok",
      title: "เครื่องมือของคุณพร้อมทำระดับนี้",
      message: `แนะนำขั้นต่ำ: ${reqOption.shortLabel} — คุณมีเครื่องมือครอบคลุมขั้นตอนหลักแล้ว`,
      adaptationNote: adaptation?.note,
      alternative: adaptation?.alternative,
      requiresCutService,
    };
  }

  const gap = reqRank - userRank;
  if (gap === 1) {
    return {
      status: "adapt",
      title: "ทำได้ แต่แนะนำปรับขั้นตอนบางจุด",
      message: `ระดับนี้แนะนำ ${reqOption.shortLabel} ขึ้นไป สามารถทดแทนด้วยการสั่งตัดหรือปรับวิธีเข้าไม้ได้`,
      adaptationNote: adaptation?.note,
      alternative:
        adaptation?.alternative ??
        "สั่งตัดชิ้นไม้ตาม Cut List จากร้านค้าไม้ แล้วประกอบเองด้วยเครื่องมือที่มี",
      requiresCutService,
    };
  }

  return {
    status: "gap",
    title: "เครื่องมืออาจไม่พอสำหรับระดับนี้โดยตรง",
    message: `ระดับนี้แนะนำ ${reqOption.shortLabel} ขึ้นไป แนะนำให้ลดระดับเป็น Beginner หรือจ้างร้านตัด/เซาะร่องชิ้นส่วนสำคัญ`,
    adaptationNote: adaptation?.note,
    alternative:
      adaptation?.alternative ??
      "ส่งไฟล์ Cut List ให้ร้านไม้ตัด/เซาะร่อง หรือเลือกสลับไปดูแผนระดับ Beginner แทน",
    requiresCutService,
  };
}
