import { Layers } from "lucide-react";
import type {
  ChecklistStep,
  CutListItem,
  DisplayUnit,
  FurnitureItem,
  SvgColorPalette,
  TierPlan,
} from "@chang-mai/shared";
import { isParametricOpenCabinet } from "../lib/customizer";
import { formatOverallSize, formatUnitValue, PHASE_LABELS } from "../lib/format";

interface AssemblyDiagramSvgProps {
  item: FurnitureItem;
  tierPlan: TierPlan;
  activeStep?: ChecklistStep;
  unit: DisplayUnit;
  palette?: SvgColorPalette;
  customBadge?: string;
}

function getHighlightedRoles(
  cutList: CutListItem[],
  highlightIds?: string[]
): Set<NonNullable<CutListItem["role"]>> {
  const roles = new Set<NonNullable<CutListItem["role"]>>();
  if (!highlightIds || highlightIds.length === 0) return roles;
  const idSet = new Set(highlightIds);
  for (const part of cutList) {
    if (idSet.has(part.id) && part.role) {
      roles.add(part.role);
    }
  }
  return roles;
}

function partStyle(active: boolean, baseFill: string, strokeColor: string) {
  return {
    fill: active ? "#f0b463" : baseFill,
    stroke: active ? "#6c3305" : strokeColor,
    strokeWidth: active ? 2.6 : 1.4,
  };
}

export function AssemblyDiagramSvg({
  item,
  tierPlan,
  activeStep,
  unit,
  palette,
  customBadge,
}: AssemblyDiagramSvgProps) {
  const highlightedIds = activeStep?.highlightPartIds ?? [];
  const highlightedRoles = getHighlightedRoles(tierPlan.cutList, highlightedIds);
  const hasHighlight = highlightedIds.length > 0;
  const isOpenBox = isParametricOpenCabinet(tierPlan.cutList);

  const topColor = palette?.top ?? "#ebd3b3";
  const frontColor = palette?.front ?? "#dfc097";
  const sideColor = palette?.side ?? "#cfa97e";
  const accentColor = palette?.accent ?? "#c29c70";
  const strokeColor = palette?.stroke ?? "#6c431d";

  const isRoleActive = (role: NonNullable<CutListItem["role"]>) =>
    highlightedRoles.has(role);
  const isIdActive = (id: string) => highlightedIds.includes(id);

  const wMm = item.overallSizeMm.widthMm;
  const dMm = item.overallSizeMm.depthMm;
  const hMm = item.overallSizeMm.heightMm;

  const sideThickMm =
    tierPlan.cutList.find((c) => c.id === "part_side")?.thicknessMm ?? 18;
  const backThickMm =
    tierPlan.cutList.find((c) => c.id === "part_back")?.thicknessMm ?? 9;

  const wLabel = `${formatUnitValue(wMm, unit)} ${unit}`;
  const dLabel = `${formatUnitValue(dMm, unit)} ${unit}`;
  const hLabel = `${formatUnitValue(hMm, unit)} ${unit}`;
  const sizeLabel = formatOverallSize(wMm, dMm, hMm, unit);

  const highlightedParts = hasHighlight
    ? tierPlan.cutList.filter((c) => highlightedIds.includes(c.id))
    : [];

  // Shared 2-view orthographic layout (Front + Side) for ALL furniture types
  const gap = 38;
  const availW = 290;
  const availH = 165;
  const scale = Math.min(availW / Math.max(1, wMm + dMm), availH / Math.max(1, hMm));
  const drawW = Math.max(52, wMm * scale);
  const drawD = Math.max(40, dMm * scale);
  const drawH = Math.max(50, hMm * scale);
  const tPx = Math.max(5, Math.min(14, sideThickMm * scale));
  const backTPx = Math.max(3, Math.min(8, backThickMm * scale));
  const recessPx = Math.max(3, Math.min(10, 10 * scale));
  const bottomY = 224;
  const y0 = bottomY - drawH;
  const totalW = drawW + gap + drawD;
  const frontX = 222 - totalW / 2;
  const sideX = frontX + drawW + gap;

  const shelfY = y0 + drawH / 2 - tPx / 2;
  const sideBackX = sideX + recessPx;
  const sideShelfStart = sideBackX + backTPx;
  const sideShelfW = Math.max(10, sideX + drawD - sideShelfStart);

  const sideLabelText =
    isOpenBox || item.category === "cabinet" ? "ด้านข้าง (ตัดขวาง)" : "ด้านข้าง";
  const footerNote = isOpenBox
    ? "สัดส่วนปรับตามขนาดจริง · แผ่นหลัง 9 mm เว้นถอย 1 cm จากขอบหลังตู้"
    : item.category === "storage"
      ? "สัดส่วนปรับตามขนาดจริง · ติดตั้งฉากเหล็ก L-Bracket ยึดผนัง 2 ชั้น"
      : item.category === "seating"
        ? "สัดส่วนปรับตามขนาดจริง · แผงขาคู่พร้อมคานกลางเสริมแรง"
        : item.category === "desk"
          ? "สัดส่วนปรับตามขนาดจริง · แผ่นบังหลังพร้อมกล่องลิ้นชักด้านขวา"
          : "สัดส่วนปรับตามขนาดจริง · บานคู่ทับขอบพร้อมชั้นกลางภายใน";

  return (
    <div className="space-y-3 print-break-inside-avoid">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-base font-semibold text-wood-text">
          <Layers className="h-4 w-4 text-wood-accent" aria-hidden="true" />
          <span>แบบร่าง 2D</span>
        </h3>
        <div className="flex flex-wrap items-center gap-1.5">
          {customBadge && (
            <span className="rounded-full border border-wood-border bg-wood-soft px-2.5 py-1 text-[11px] font-semibold text-wood-accent-dark">
              {customBadge}
            </span>
          )}
          <span className="rounded-full border border-wood-border bg-wood-bg px-3 py-1 text-xs font-medium text-wood-muted">
            ขนาดรวม {sizeLabel}
          </span>
        </div>
      </div>

      <div className="rounded-xl border border-wood-border bg-wood-bg/60 p-3 sm:p-4">
        <svg
          viewBox="0 0 460 270"
          className="mx-auto h-auto w-full max-w-[540px]"
          role="img"
          aria-label={`แบบร่าง 2D ${item.nameTh}`}
        >
          {/* Ground shadows */}
          <ellipse cx={frontX + drawW / 2} cy={bottomY + 4} rx={drawW * 0.56} ry="6" fill="#e5d8c6" opacity="0.7" />
          <ellipse cx={sideX + drawD / 2} cy={bottomY + 4} rx={drawD * 0.58} ry="6" fill="#e5d8c6" opacity="0.7" />

          {/* === 1. OPEN STORAGE CABINET === */}
          {isOpenBox && (
            <g>
              {/* Front View */}
              <rect x={frontX + tPx} y={y0 + tPx} width={Math.max(4, drawW - 2 * tPx)} height={Math.max(4, drawH - 2 * tPx)} rx="1" {...partStyle(isIdActive("part_back"), "#efe3d0", strokeColor)} strokeDasharray={isIdActive("part_back") ? undefined : "4 3"} />
              <rect x={frontX + tPx} y={y0} width={Math.max(4, drawW - 2 * tPx)} height={tPx} rx="1" {...partStyle(isIdActive("part_top_bottom"), topColor, strokeColor)} />
              <rect x={frontX + tPx} y={bottomY - tPx} width={Math.max(4, drawW - 2 * tPx)} height={tPx} rx="1" {...partStyle(isIdActive("part_top_bottom"), frontColor, strokeColor)} />
              <rect x={frontX + tPx} y={shelfY} width={Math.max(4, drawW - 2 * tPx)} height={tPx} rx="1" {...partStyle(isIdActive("part_shelf"), frontColor, strokeColor)} />
              <rect x={frontX} y={y0} width={tPx} height={drawH} rx="1" {...partStyle(isIdActive("part_side"), sideColor, strokeColor)} />
              <rect x={frontX + drawW - tPx} y={y0} width={tPx} height={drawH} rx="1" {...partStyle(isIdActive("part_side"), sideColor, strokeColor)} />
              {[y0 + tPx / 2, y0 + drawH / 2, bottomY - tPx / 2].map((sy, i) => (
                <g key={i}>
                  <circle cx={frontX - 5} cy={sy} r="2.6" fill="#d97706" />
                  <circle cx={frontX + drawW + 5} cy={sy} r="2.6" fill="#d97706" />
                </g>
              ))}
              <line x1={frontX - 24} y1={y0 + drawH / 2} x2={frontX - 10} y2={y0 + drawH / 2} stroke="#6f5e4d" strokeWidth="1" strokeDasharray="3 2" />
              <text x={frontX - 27} y={y0 + drawH / 2 + 3.5} textAnchor="end" fontSize="9.5" fill="#6f5e4d">H/2</text>

              {/* Side Section View */}
              <rect x={sideX} y={y0} width={drawD} height={drawH} rx="1" {...partStyle(isIdActive("part_side"), "#f6ede0", strokeColor)} />
              <rect x={sideX} y={y0} width={drawD} height={tPx} {...partStyle(isIdActive("part_top_bottom"), topColor, strokeColor)} opacity="0.9" />
              <rect x={sideX} y={bottomY - tPx} width={drawD} height={tPx} {...partStyle(isIdActive("part_top_bottom"), frontColor, strokeColor)} opacity="0.9" />
              <rect x={sideBackX} y={y0 + tPx} width={backTPx} height={Math.max(4, drawH - 2 * tPx)} {...partStyle(isIdActive("part_back"), sideColor, strokeColor)} />
              <rect x={sideShelfStart} y={shelfY} width={sideShelfW} height={tPx} {...partStyle(isIdActive("part_shelf"), frontColor, strokeColor)} />
            </g>
          )}

          {/* === 2. WALL SHELF (storage) === */}
          {!isOpenBox && item.category === "storage" && (() => {
            const topY = y0;
            const botY = Math.min(bottomY - tPx - 18, y0 + drawH * 0.62);
            const arm = Math.max(12, Math.min(28, drawD * 0.62));
            const b1X = frontX + drawW * 0.16;
            const b2X = frontX + drawW * 0.84 - 6;
            return (
              <g>
                {/* Front View */}
                <rect x={frontX - 8} y={y0 - 6} width={drawW + 16} height={drawH + 12} rx="2" fill="#efe6d8" opacity="0.45" />
                {[topY, botY].map((sy, i) => (
                  <g key={i}>
                    <rect x={frontX} y={sy} width={drawW} height={tPx} rx="1" {...partStyle(isRoleActive("shelf") || isRoleActive("panel"), frontColor, strokeColor)} />
                    <rect x={b1X} y={sy + tPx} width="6" height={Math.max(10, arm * 0.85)} rx="1" fill="#4b5563" />
                    <rect x={b2X} y={sy + tPx} width="6" height={Math.max(10, arm * 0.85)} rx="1" fill="#4b5563" />
                  </g>
                ))}
                {/* Side View (wall line on left) */}
                <line x1={sideX} y1={y0 - 8} x2={sideX} y2={bottomY + 2} stroke="#8c7a66" strokeWidth="2.5" />
                {[topY, botY].map((sy, i) => (
                  <g key={i}>
                    <rect x={sideX} y={sy} width={drawD} height={tPx} rx="1" {...partStyle(isRoleActive("shelf") || isRoleActive("panel"), sideColor, strokeColor)} />
                    <polygon points={`${sideX},${sy + tPx} ${sideX + arm},${sy + tPx} ${sideX},${sy + tPx + arm}`} fill="#4b5563" opacity="0.88" />
                    <circle cx={sideX - 4} cy={sy + tPx + arm * 0.55} r="2.4" fill="#d97706" />
                  </g>
                ))}
              </g>
            );
          })()}

          {/* === 3. SOLID WOOD BENCH (seating) === */}
          {!isOpenBox && item.category === "seating" && (() => {
            const seatT = Math.max(6, Math.min(12, tPx));
            const legH = Math.max(20, drawH - seatT);
            const legInset = Math.max(10, drawW * 0.12);
            const legW = Math.max(6, Math.min(11, tPx));
            const strH = Math.max(8, Math.min(18, legH * 0.24));
            const strY = y0 + seatT + legH * 0.45 - strH / 2;
            const sideLegW = drawD * 0.88;
            const sideLegX = sideX + (drawD - sideLegW) / 2;
            return (
              <g>
                {/* Front View */}
                <rect x={frontX + legInset} y={y0 + seatT} width={legW} height={legH} rx="1" {...partStyle(isRoleActive("leg"), sideColor, strokeColor)} />
                <rect x={frontX + drawW - legInset - legW} y={y0 + seatT} width={legW} height={legH} rx="1" {...partStyle(isRoleActive("leg"), sideColor, strokeColor)} />
                <rect x={frontX + legInset + legW} y={strY} width={Math.max(12, drawW - 2 * legInset - 2 * legW)} height={strH} rx="1" {...partStyle(isRoleActive("frame"), accentColor, strokeColor)} />
                <rect x={frontX} y={y0} width={drawW} height={seatT} rx="1" {...partStyle(isRoleActive("panel"), frontColor, strokeColor)} />
                <circle cx={frontX + legInset - 4} cy={strY + strH / 2} r="2.5" fill="#d97706" />
                <circle cx={frontX + drawW - legInset + 4} cy={strY + strH / 2} r="2.5" fill="#d97706" />

                {/* Side View */}
                <rect x={sideLegX} y={y0 + seatT} width={sideLegW} height={legH} rx="1" {...partStyle(isRoleActive("leg"), sideColor, strokeColor)} />
                <rect x={sideX + drawD / 2 - legW / 2} y={strY} width={legW} height={strH} rx="1" {...partStyle(isRoleActive("frame"), "#f3e5d0", strokeColor)} strokeDasharray="3 2" />
                <rect x={sideX} y={y0} width={drawD} height={seatT} rx="1" {...partStyle(isRoleActive("panel"), topColor, strokeColor)} />
                <circle cx={sideLegX + 6} cy={y0 + seatT + 5} r="2.3" fill="#d97706" />
                <circle cx={sideLegX + sideLegW - 6} cy={y0 + seatT + 5} r="2.3" fill="#d97706" />
              </g>
            );
          })()}

          {/* === 4. WORK DESK WITH DRAWER (desk) === */}
          {!isOpenBox && item.category === "desk" && (() => {
            const topT = Math.max(6, Math.min(11, tPx));
            const legH = Math.max(28, drawH - topT);
            const legW = Math.max(5, Math.min(10, tPx * 0.85));
            const modestyH = legH * 0.44;
            const drW = Math.max(22, drawW * 0.37);
            const drH = Math.max(12, legH * 0.2);
            const drX = frontX + drawW - legW - drW - 4;
            const drY = y0 + topT + 4;
            const sideLegW = drawD * 0.93;
            const sideLegX = sideX + (drawD - sideLegW) / 2;
            const drSideW = sideLegW * 0.72;
            return (
              <g>
                {/* Front View */}
                <rect x={frontX + legW} y={y0 + topT} width={Math.max(12, drawW - 2 * legW)} height={modestyH} rx="1" {...partStyle(isRoleActive("panel"), "#efe3d0", strokeColor)} strokeDasharray={isRoleActive("panel") ? undefined : "4 3"} />
                <rect x={frontX} y={y0 + topT} width={legW} height={legH} rx="1" {...partStyle(isRoleActive("leg"), sideColor, strokeColor)} />
                <rect x={frontX + drawW - legW} y={y0 + topT} width={legW} height={legH} rx="1" {...partStyle(isRoleActive("leg"), sideColor, strokeColor)} />
                <rect x={drX} y={drY} width={drW} height={drH} rx="1.5" {...partStyle(isRoleActive("drawer"), frontColor, strokeColor)} />
                <rect x={drX + drW * 0.35} y={drY + drH / 2 - 1.5} width={drW * 0.3} height="3" rx="1.5" fill={strokeColor} />
                <rect x={frontX} y={y0} width={drawW} height={topT} rx="1" {...partStyle(isRoleActive("panel"), topColor, strokeColor)} />

                {/* Side View */}
                <rect x={sideLegX} y={y0 + topT} width={sideLegW} height={legH} rx="1" {...partStyle(isRoleActive("leg"), sideColor, strokeColor)} />
                <rect x={sideLegX + 4} y={y0 + topT} width={Math.max(4, legW * 0.75)} height={modestyH} {...partStyle(isRoleActive("panel"), "#efe3d0", strokeColor)} strokeDasharray="3 2" />
                <rect x={sideLegX + sideLegW - drSideW} y={drY} width={drSideW} height={drH} rx="1" {...partStyle(isRoleActive("drawer"), frontColor, strokeColor)} strokeDasharray={isRoleActive("drawer") ? undefined : "3 2"} />
                <line x1={sideLegX + sideLegW - drSideW + 2} y1={drY + drH * 0.55} x2={sideLegX + sideLegW - 2} y2={drY + drH * 0.55} stroke="#4b5563" strokeWidth="1.8" />
                <rect x={sideX} y={y0} width={drawD} height={topT} rx="1" {...partStyle(isRoleActive("panel"), topColor, strokeColor)} />
              </g>
            );
          })()}

          {/* === 5. TWO-DOOR STORAGE CABINET (cabinet) === */}
          {!isOpenBox && item.category === "cabinet" && (() => {
            const doorT = Math.max(4, Math.min(9, tPx * 0.85));
            const backW = Math.max(3, Math.min(6, backTPx));
            const halfW = Math.max(12, (drawW - 6) / 2);
            return (
              <g>
                {/* Front View */}
                <rect x={frontX} y={y0} width={drawW} height={drawH} rx="1.5" {...partStyle(isRoleActive("panel"), sideColor, strokeColor)} />
                <rect x={frontX + 2} y={y0 + 2} width={halfW} height={Math.max(14, drawH - 4)} rx="1" {...partStyle(isRoleActive("door"), frontColor, strokeColor)} />
                <rect x={frontX + 4 + halfW} y={y0 + 2} width={halfW} height={Math.max(14, drawH - 4)} rx="1" {...partStyle(isRoleActive("door"), frontColor, strokeColor)} />
                <line x1={frontX + 4} y1={y0 + drawH / 2} x2={frontX + drawW - 4} y2={y0 + drawH / 2} stroke={strokeColor} strokeWidth="1.5" strokeDasharray="4 3" />
                <rect x={frontX + drawW / 2 - 6} y={y0 + drawH * 0.43} width="3" height={Math.max(10, drawH * 0.14)} rx="1.5" fill={strokeColor} />
                <rect x={frontX + drawW / 2 + 3} y={y0 + drawH * 0.43} width="3" height={Math.max(10, drawH * 0.14)} rx="1.5" fill={strokeColor} />
                {[y0 + drawH * 0.16, y0 + drawH * 0.84].map((hy, i) => (
                  <g key={i}>
                    <circle cx={frontX + 5} cy={hy} r="2.2" fill="#4b5563" />
                    <circle cx={frontX + drawW - 5} cy={hy} r="2.2" fill="#4b5563" />
                  </g>
                ))}

                {/* Side Section View */}
                <rect x={sideX} y={y0} width={drawD - doorT} height={drawH} rx="1" {...partStyle(isRoleActive("panel"), "#f6ede0", strokeColor)} />
                <rect x={sideX} y={y0} width={drawD - doorT} height={doorT} {...partStyle(isRoleActive("panel"), topColor, strokeColor)} />
                <rect x={sideX} y={bottomY - doorT} width={drawD - doorT} height={doorT} {...partStyle(isRoleActive("panel"), frontColor, strokeColor)} />
                <rect x={sideX} y={y0 + doorT} width={backW} height={Math.max(6, drawH - 2 * doorT)} {...partStyle(isRoleActive("panel"), accentColor, strokeColor)} />
                <rect x={sideX + backW} y={y0 + drawH / 2 - doorT / 2} width={Math.max(8, drawD - doorT - backW - 2)} height={doorT} {...partStyle(isRoleActive("shelf"), frontColor, strokeColor)} />
                <rect x={sideX + drawD - doorT} y={y0} width={doorT} height={drawH} rx="1" {...partStyle(isRoleActive("door"), sideColor, strokeColor)} />
                <rect x={sideX + drawD} y={y0 + drawH * 0.43} width="4" height={Math.max(10, drawH * 0.14)} rx="1" fill={strokeColor} />
              </g>
            );
          })()}

          {/* === SHARED DIMENSION BARS (ALL FURNITURE) === */}
          <line x1={frontX} y1={y0 - 14} x2={frontX + drawW} y2={y0 - 14} stroke="#6f5e4d" strokeWidth="1.2" />
          <line x1={frontX} y1={y0 - 19} x2={frontX} y2={y0 - 9} stroke="#6f5e4d" strokeWidth="1.2" />
          <line x1={frontX + drawW} y1={y0 - 19} x2={frontX + drawW} y2={y0 - 9} stroke="#6f5e4d" strokeWidth="1.2" />
          <text x={frontX + drawW / 2} y={y0 - 22} textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#3b2714">
            W = {wLabel}
          </text>

          <line x1={sideX} y1={y0 - 14} x2={sideX + drawD} y2={y0 - 14} stroke="#6f5e4d" strokeWidth="1.2" />
          <line x1={sideX} y1={y0 - 19} x2={sideX} y2={y0 - 9} stroke="#6f5e4d" strokeWidth="1.2" />
          <line x1={sideX + drawD} y1={y0 - 19} x2={sideX + drawD} y2={y0 - 9} stroke="#6f5e4d" strokeWidth="1.2" />
          <text x={sideX + drawD / 2} y={y0 - 22} textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#3b2714">
            D = {dLabel}
          </text>

          <line x1={sideX + drawD + 14} y1={y0} x2={sideX + drawD + 14} y2={bottomY} stroke="#6f5e4d" strokeWidth="1.2" />
          <line x1={sideX + drawD + 9} y1={y0} x2={sideX + drawD + 19} y2={y0} stroke="#6f5e4d" strokeWidth="1.2" />
          <line x1={sideX + drawD + 9} y1={bottomY} x2={sideX + drawD + 19} y2={bottomY} stroke="#6f5e4d" strokeWidth="1.2" />
          <text x={sideX + drawD + 22} y={y0 + drawH / 2 + 4} fontSize="10.5" fontWeight="600" fill="#3b2714">
            H = {hLabel}
          </text>

          <text x={frontX + drawW / 2} y={bottomY + 22} textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#6f5e4d">
            ด้านหน้า
          </text>
          <text x={sideX + drawD / 2} y={bottomY + 22} textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#6f5e4d">
            {sideLabelText}
          </text>

          <text x="230" y="262" textAnchor="middle" fontSize="10" fill="#6f5e4d">
            {footerNote}
          </text>
        </svg>

        {activeStep ? (
          <div className="mt-3 rounded-lg border border-wood-accent/35 bg-wood-surface p-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-wood-accent px-2 py-0.5 text-[10px] font-semibold text-white">
                {PHASE_LABELS[activeStep.phase]}
              </span>
              <span className="font-semibold text-wood-text">{activeStep.title}</span>
            </div>
            <p className="mt-1.5 text-wood-muted">{activeStep.detail}</p>
            {highlightedParts.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                <span className="text-[11px] font-medium text-wood-accent-dark">ชิ้นส่วนที่เกี่ยวข้อง:</span>
                {highlightedParts.map((part) => (
                  <span
                    key={part.id}
                    className="rounded-md border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[11px] text-amber-900"
                  >
                    {part.partName}
                  </span>
                ))}
              </div>
            )}
          </div>
        ) : (
          <p className="mt-2 text-center text-xs text-wood-muted">
            เลือกขั้นตอนในแท็บ “ขั้นตอนประกอบ” เพื่อไฮไลต์ชิ้นส่วนในภาพนี้
          </p>
        )}
      </div>
    </div>
  );
}
