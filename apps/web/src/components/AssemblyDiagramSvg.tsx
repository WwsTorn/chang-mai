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

  // Shared proportional geometry for 2-view open cabinet (Front + Side section)
  const openGap = 38;
  const openAvailW = 290;
  const openAvailH = 165;
  const openScale = Math.min(
    openAvailW / Math.max(1, wMm + dMm),
    openAvailH / Math.max(1, hMm)
  );
  const openW = Math.max(52, wMm * openScale);
  const openD = Math.max(42, dMm * openScale);
  const openH = Math.max(54, hMm * openScale);
  const tPx = Math.max(5, Math.min(14, sideThickMm * openScale));
  const backTPx = Math.max(3, Math.min(8, backThickMm * openScale));
  const recessPx = Math.max(3, Math.min(10, 10 * openScale));
  const openBottomY = 224;
  const openY0 = openBottomY - openH;
  const openTotalW = openW + openGap + openD;
  const frontX = 222 - openTotalW / 2;
  const sideX = frontX + openW + openGap;
  const shelfY = openY0 + openH / 2 - tPx / 2;
  const sideBackX = sideX + recessPx;
  const sideShelfStart = sideBackX + backTPx;
  const sideShelfW = Math.max(10, sideX + openD - sideShelfStart);

  // Proportional geometry for other categories (storage, seating, desk, cabinet)
  const genAvailW = 260;
  const genAvailH = 152;
  const genScale = Math.min(
    genAvailW / Math.max(1, wMm),
    genAvailH / Math.max(1, hMm)
  );
  const genW = Math.max(64, wMm * genScale);
  const genH = Math.max(46, hMm * genScale);
  const depthDx = Math.max(10, Math.min(36, dMm * genScale * 0.25));
  const depthDy = Math.round(depthDx * 0.65);
  const genBottomY = 222;
  const genY0 = genBottomY - genH;
  const genX0 = 215 - (genW + depthDx) / 2;
  const legW = Math.max(8, Math.min(16, genW * 0.065));
  const boardT = Math.max(8, Math.min(14, genH * 0.12));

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
          {isOpenBox && (
            <g>
              {/* Ground shadows */}
              <ellipse
                cx={frontX + openW / 2}
                cy={openBottomY + 4}
                rx={openW * 0.56}
                ry="6"
                fill="#e5d8c6"
                opacity="0.7"
              />
              <ellipse
                cx={sideX + openD / 2}
                cy={openBottomY + 4}
                rx={openD * 0.58}
                ry="6"
                fill="#e5d8c6"
                opacity="0.7"
              />

              {/* FRONT VIEW */}
              <g>
                {/* Inner recessed back panel */}
                <rect
                  x={frontX + tPx}
                  y={openY0 + tPx}
                  width={Math.max(4, openW - 2 * tPx)}
                  height={Math.max(4, openH - 2 * tPx)}
                  rx="1"
                  {...partStyle(isIdActive("part_back"), "#efe3d0", strokeColor)}
                  strokeDasharray={isIdActive("part_back") ? undefined : "4 3"}
                />
                {/* Top board */}
                <rect
                  x={frontX + tPx}
                  y={openY0}
                  width={Math.max(4, openW - 2 * tPx)}
                  height={tPx}
                  rx="1"
                  {...partStyle(isIdActive("part_top_bottom"), topColor, strokeColor)}
                />
                {/* Bottom board */}
                <rect
                  x={frontX + tPx}
                  y={openBottomY - tPx}
                  width={Math.max(4, openW - 2 * tPx)}
                  height={tPx}
                  rx="1"
                  {...partStyle(isIdActive("part_top_bottom"), frontColor, strokeColor)}
                />
                {/* Middle shelf at H/2 */}
                <rect
                  x={frontX + tPx}
                  y={shelfY}
                  width={Math.max(4, openW - 2 * tPx)}
                  height={tPx}
                  rx="1"
                  {...partStyle(isIdActive("part_shelf"), frontColor, strokeColor)}
                />
                {/* Left & Right side boards */}
                <rect
                  x={frontX}
                  y={openY0}
                  width={tPx}
                  height={openH}
                  rx="1"
                  {...partStyle(isIdActive("part_side"), sideColor, strokeColor)}
                />
                <rect
                  x={frontX + openW - tPx}
                  y={openY0}
                  width={tPx}
                  height={openH}
                  rx="1"
                  {...partStyle(isIdActive("part_side"), sideColor, strokeColor)}
                />

                {/* Screw markers */}
                {[openY0 + tPx / 2, openY0 + openH / 2, openBottomY - tPx / 2].map(
                  (sy, i) => (
                    <g key={i}>
                      <circle cx={frontX - 5} cy={sy} r="2.6" fill="#d97706" />
                      <circle cx={frontX + openW + 5} cy={sy} r="2.6" fill="#d97706" />
                    </g>
                  )
                )}

                {/* H/2 guide */}
                <line
                  x1={frontX - 24}
                  y1={openY0 + openH / 2}
                  x2={frontX - 10}
                  y2={openY0 + openH / 2}
                  stroke="#6f5e4d"
                  strokeWidth="1"
                  strokeDasharray="3 2"
                />
                <text
                  x={frontX - 27}
                  y={openY0 + openH / 2 + 3.5}
                  textAnchor="end"
                  fontSize="9.5"
                  fill="#6f5e4d"
                >
                  H/2
                </text>

                {/* Top width dimension */}
                <line
                  x1={frontX}
                  y1={openY0 - 14}
                  x2={frontX + openW}
                  y2={openY0 - 14}
                  stroke="#6f5e4d"
                  strokeWidth="1.2"
                />
                <line
                  x1={frontX}
                  y1={openY0 - 19}
                  x2={frontX}
                  y2={openY0 - 9}
                  stroke="#6f5e4d"
                  strokeWidth="1.2"
                />
                <line
                  x1={frontX + openW}
                  y1={openY0 - 19}
                  x2={frontX + openW}
                  y2={openY0 - 9}
                  stroke="#6f5e4d"
                  strokeWidth="1.2"
                />
                <text
                  x={frontX + openW / 2}
                  y={openY0 - 22}
                  textAnchor="middle"
                  fontSize="10.5"
                  fontWeight="600"
                  fill="#3b2714"
                >
                  W = {wLabel}
                </text>

                <text
                  x={frontX + openW / 2}
                  y={openBottomY + 22}
                  textAnchor="middle"
                  fontSize="10.5"
                  fontWeight="600"
                  fill="#6f5e4d"
                >
                  ด้านหน้า
                </text>
              </g>

              {/* SIDE SECTION VIEW (Depth + 1 cm back recess) */}
              <g>
                {/* Outer side board outline */}
                <rect
                  x={sideX}
                  y={openY0}
                  width={openD}
                  height={openH}
                  rx="1"
                  {...partStyle(isIdActive("part_side"), "#f6ede0", strokeColor)}
                />
                {/* Top & bottom cross-sections */}
                <rect
                  x={sideX}
                  y={openY0}
                  width={openD}
                  height={tPx}
                  {...partStyle(isIdActive("part_top_bottom"), topColor, strokeColor)}
                  opacity="0.9"
                />
                <rect
                  x={sideX}
                  y={openBottomY - tPx}
                  width={openD}
                  height={tPx}
                  {...partStyle(isIdActive("part_top_bottom"), frontColor, strokeColor)}
                  opacity="0.9"
                />
                {/* Recessed 9mm back panel (inset 1 cm from rear left edge) */}
                <rect
                  x={sideBackX}
                  y={openY0 + tPx}
                  width={backTPx}
                  height={Math.max(4, openH - 2 * tPx)}
                  {...partStyle(isIdActive("part_back"), sideColor, strokeColor)}
                />
                {/* Middle shelf (front edge to recessed back panel) */}
                <rect
                  x={sideShelfStart}
                  y={shelfY}
                  width={sideShelfW}
                  height={tPx}
                  {...partStyle(isIdActive("part_shelf"), frontColor, strokeColor)}
                />

                {/* Top depth dimension */}
                <line
                  x1={sideX}
                  y1={openY0 - 14}
                  x2={sideX + openD}
                  y2={openY0 - 14}
                  stroke="#6f5e4d"
                  strokeWidth="1.2"
                />
                <line
                  x1={sideX}
                  y1={openY0 - 19}
                  x2={sideX}
                  y2={openY0 - 9}
                  stroke="#6f5e4d"
                  strokeWidth="1.2"
                />
                <line
                  x1={sideX + openD}
                  y1={openY0 - 19}
                  x2={sideX + openD}
                  y2={openY0 - 9}
                  stroke="#6f5e4d"
                  strokeWidth="1.2"
                />
                <text
                  x={sideX + openD / 2}
                  y={openY0 - 22}
                  textAnchor="middle"
                  fontSize="10.5"
                  fontWeight="600"
                  fill="#3b2714"
                >
                  D = {dLabel}
                </text>

                {/* Right height dimension */}
                <line
                  x1={sideX + openD + 14}
                  y1={openY0}
                  x2={sideX + openD + 14}
                  y2={openBottomY}
                  stroke="#6f5e4d"
                  strokeWidth="1.2"
                />
                <line
                  x1={sideX + openD + 9}
                  y1={openY0}
                  x2={sideX + openD + 19}
                  y2={openY0}
                  stroke="#6f5e4d"
                  strokeWidth="1.2"
                />
                <line
                  x1={sideX + openD + 9}
                  y1={openBottomY}
                  x2={sideX + openD + 19}
                  y2={openBottomY}
                  stroke="#6f5e4d"
                  strokeWidth="1.2"
                />
                <text
                  x={sideX + openD + 22}
                  y={openY0 + openH / 2 + 4}
                  fontSize="10.5"
                  fontWeight="600"
                  fill="#3b2714"
                >
                  H = {hLabel}
                </text>

                <text
                  x={sideX + openD / 2}
                  y={openBottomY + 22}
                  textAnchor="middle"
                  fontSize="10.5"
                  fontWeight="600"
                  fill="#6f5e4d"
                >
                  ด้านข้าง (ตัดขวาง)
                </text>
              </g>

              <text x="230" y="262" textAnchor="middle" fontSize="10" fill="#6f5e4d">
                สัดส่วนปรับตามขนาดจริง · แผ่นหลัง 9 mm เว้นถอย 1 cm จากขอบหลังตู้
              </text>
            </g>
          )}

          {!isOpenBox && (
            <g>
              <ellipse
                cx={genX0 + genW / 2 + depthDx / 2}
                cy={genBottomY + 4}
                rx={genW * 0.56}
                ry="7"
                fill="#e5d8c6"
                opacity="0.7"
              />

              {item.category === "storage" && (
                <g>
                  {/* Back mounting strip */}
                  <rect
                    x={genX0 + depthDx}
                    y={genY0}
                    width={genW}
                    height={Math.max(12, genH * 0.22)}
                    rx="2"
                    {...partStyle(isRoleActive("frame"), sideColor, strokeColor)}
                  />
                  {/* Top perspective face */}
                  <polygon
                    points={`${genX0},${genY0 + genH * 0.42} ${genX0 + genW},${genY0 + genH * 0.42} ${genX0 + genW + depthDx},${genY0 + genH * 0.42 - depthDy} ${genX0 + depthDx},${genY0 + genH * 0.42 - depthDy}`}
                    {...partStyle(isRoleActive("shelf") || isRoleActive("panel"), topColor, strokeColor)}
                  />
                  {/* Front shelf thickness */}
                  <rect
                    x={genX0}
                    y={genY0 + genH * 0.42}
                    width={genW}
                    height={boardT}
                    rx="2"
                    {...partStyle(isRoleActive("shelf") || isRoleActive("panel"), frontColor, strokeColor)}
                  />
                  {/* Brackets */}
                  <rect
                    x={genX0 + genW * 0.16}
                    y={genY0 + genH * 0.42 + boardT}
                    width={legW}
                    height={Math.max(10, genH * 0.44)}
                    rx="1"
                    {...partStyle(isRoleActive("frame") || isRoleActive("leg"), accentColor, strokeColor)}
                  />
                  <rect
                    x={genX0 + genW * 0.84 - legW}
                    y={genY0 + genH * 0.42 + boardT}
                    width={legW}
                    height={Math.max(10, genH * 0.44)}
                    rx="1"
                    {...partStyle(isRoleActive("frame") || isRoleActive("leg"), accentColor, strokeColor)}
                  />
                </g>
              )}

              {item.category === "seating" && (
                <g>
                  {/* Rear legs */}
                  <rect
                    x={genX0 + depthDx + legW * 0.5}
                    y={genY0 + boardT}
                    width={legW * 0.85}
                    height={Math.max(18, genH - boardT)}
                    rx="2"
                    {...partStyle(isRoleActive("leg"), accentColor, strokeColor)}
                  />
                  <rect
                    x={genX0 + genW + depthDx - legW * 1.35}
                    y={genY0 + boardT}
                    width={legW * 0.85}
                    height={Math.max(18, genH - boardT)}
                    rx="2"
                    {...partStyle(isRoleActive("leg"), accentColor, strokeColor)}
                  />
                  {/* Stretcher */}
                  <rect
                    x={genX0 + legW}
                    y={genBottomY - genH * 0.25}
                    width={Math.max(20, genW - legW * 2)}
                    height={Math.max(6, boardT * 0.7)}
                    rx="1"
                    {...partStyle(isRoleActive("frame"), sideColor, strokeColor)}
                  />
                  {/* Apron */}
                  <rect
                    x={genX0 + legW * 0.5}
                    y={genY0 + boardT}
                    width={Math.max(20, genW - legW)}
                    height={Math.max(8, genH * 0.16)}
                    rx="1"
                    {...partStyle(isRoleActive("frame"), sideColor, strokeColor)}
                  />
                  {/* Front legs */}
                  <rect
                    x={genX0 + legW * 0.3}
                    y={genY0 + boardT}
                    width={legW}
                    height={Math.max(18, genH - boardT)}
                    rx="2"
                    {...partStyle(isRoleActive("leg"), accentColor, strokeColor)}
                  />
                  <rect
                    x={genX0 + genW - legW * 1.3}
                    y={genY0 + boardT}
                    width={legW}
                    height={Math.max(18, genH - boardT)}
                    rx="2"
                    {...partStyle(isRoleActive("leg"), accentColor, strokeColor)}
                  />
                  {/* Seat top */}
                  <polygon
                    points={`${genX0},${genY0} ${genX0 + genW},${genY0} ${genX0 + genW + depthDx},${genY0 - depthDy} ${genX0 + depthDx},${genY0 - depthDy}`}
                    {...partStyle(isRoleActive("panel") || isRoleActive("shelf"), topColor, strokeColor)}
                  />
                  <rect
                    x={genX0}
                    y={genY0}
                    width={genW}
                    height={boardT}
                    rx="2"
                    {...partStyle(isRoleActive("panel") || isRoleActive("shelf"), frontColor, strokeColor)}
                  />
                </g>
              )}

              {item.category === "desk" && (
                <g>
                  {/* Back crossbar */}
                  <rect
                    x={genX0 + legW}
                    y={genBottomY - genH * 0.28}
                    width={Math.max(20, genW - legW * 2)}
                    height={Math.max(6, genH * 0.08)}
                    rx="1"
                    {...partStyle(isRoleActive("frame"), sideColor, strokeColor)}
                  />
                  {/* Apron + Drawer */}
                  <rect
                    x={genX0 + legW * 0.4}
                    y={genY0 + boardT}
                    width={Math.max(20, genW - legW * 0.8)}
                    height={Math.max(14, genH * 0.24)}
                    rx="2"
                    {...partStyle(isRoleActive("frame"), sideColor, strokeColor)}
                  />
                  <rect
                    x={genX0 + genW * 0.56}
                    y={genY0 + boardT + 4}
                    width={Math.max(16, genW * 0.36)}
                    height={Math.max(10, genH * 0.24 - 8)}
                    rx="2"
                    {...partStyle(isRoleActive("drawer"), topColor, strokeColor)}
                  />
                  <rect
                    x={genX0 + genW * 0.7}
                    y={genY0 + boardT + genH * 0.11}
                    width={Math.max(10, genW * 0.08)}
                    height="3.5"
                    rx="1.5"
                    fill={strokeColor}
                  />
                  {/* Left & Right legs */}
                  <rect
                    x={genX0 + legW * 0.25}
                    y={genY0 + boardT}
                    width={legW}
                    height={Math.max(20, genH - boardT)}
                    rx="2"
                    {...partStyle(isRoleActive("leg"), accentColor, strokeColor)}
                  />
                  <rect
                    x={genX0 + genW - legW * 1.25}
                    y={genY0 + boardT}
                    width={legW}
                    height={Math.max(20, genH - boardT)}
                    rx="2"
                    {...partStyle(isRoleActive("leg"), accentColor, strokeColor)}
                  />
                  {/* Tabletop */}
                  <polygon
                    points={`${genX0},${genY0} ${genX0 + genW},${genY0} ${genX0 + genW + depthDx},${genY0 - depthDy} ${genX0 + depthDx},${genY0 - depthDy}`}
                    {...partStyle(isRoleActive("panel"), topColor, strokeColor)}
                  />
                  <rect
                    x={genX0}
                    y={genY0}
                    width={genW}
                    height={boardT}
                    rx="2"
                    {...partStyle(isRoleActive("panel"), frontColor, strokeColor)}
                  />
                </g>
              )}

              {item.category === "cabinet" && (
                <g>
                  {/* Top face */}
                  <polygon
                    points={`${genX0},${genY0} ${genX0 + genW},${genY0} ${genX0 + genW + depthDx},${genY0 - depthDy} ${genX0 + depthDx},${genY0 - depthDy}`}
                    {...partStyle(isRoleActive("panel"), topColor, strokeColor)}
                  />
                  {/* Right side depth face */}
                  <polygon
                    points={`${genX0 + genW},${genY0} ${genX0 + genW + depthDx},${genY0 - depthDy} ${genX0 + genW + depthDx},${genBottomY - 10 - depthDy} ${genX0 + genW},${genBottomY - 10}`}
                    {...partStyle(isRoleActive("panel"), accentColor, strokeColor)}
                  />
                  {/* Carcass front */}
                  <rect
                    x={genX0}
                    y={genY0}
                    width={genW}
                    height={Math.max(26, genH - 10)}
                    rx="2"
                    {...partStyle(isRoleActive("panel"), sideColor, strokeColor)}
                  />
                  {/* Doors */}
                  <rect
                    x={genX0 + 6}
                    y={genY0 + 6}
                    width={Math.max(12, genW / 2 - 8)}
                    height={Math.max(14, genH - 22)}
                    rx="2"
                    {...partStyle(isRoleActive("door"), frontColor, strokeColor)}
                  />
                  <rect
                    x={genX0 + genW / 2 + 2}
                    y={genY0 + 6}
                    width={Math.max(12, genW / 2 - 8)}
                    height={Math.max(14, genH - 22)}
                    rx="2"
                    {...partStyle(isRoleActive("door"), frontColor, strokeColor)}
                  />
                  {/* Handles */}
                  <rect
                    x={genX0 + genW / 2 - 7}
                    y={genY0 + (genH - 10) * 0.44}
                    width="3.5"
                    height="16"
                    rx="1.5"
                    fill={strokeColor}
                  />
                  <rect
                    x={genX0 + genW / 2 + 3.5}
                    y={genY0 + (genH - 10) * 0.44}
                    width="3.5"
                    height="16"
                    rx="1.5"
                    fill={strokeColor}
                  />
                  {/* Feet */}
                  <rect
                    x={genX0 + 8}
                    y={genBottomY - 10}
                    width={legW}
                    height="10"
                    rx="1.5"
                    {...partStyle(isRoleActive("leg"), accentColor, strokeColor)}
                  />
                  <rect
                    x={genX0 + genW - 8 - legW}
                    y={genBottomY - 10}
                    width={legW}
                    height="10"
                    rx="1.5"
                    {...partStyle(isRoleActive("leg"), accentColor, strokeColor)}
                  />
                </g>
              )}

              {/* Shared dimension lines (W, D, H) */}
              <line
                x1={genX0}
                y1={genY0 - depthDy - 12}
                x2={genX0 + genW}
                y2={genY0 - depthDy - 12}
                stroke="#6f5e4d"
                strokeWidth="1.2"
              />
              <line
                x1={genX0}
                y1={genY0 - depthDy - 17}
                x2={genX0}
                y2={genY0 - depthDy - 7}
                stroke="#6f5e4d"
                strokeWidth="1.2"
              />
              <line
                x1={genX0 + genW}
                y1={genY0 - depthDy - 17}
                x2={genX0 + genW}
                y2={genY0 - depthDy - 7}
                stroke="#6f5e4d"
                strokeWidth="1.2"
              />
              <text
                x={genX0 + genW / 2}
                y={genY0 - depthDy - 20}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight="600"
                fill="#3b2714"
              >
                W = {wLabel}
              </text>

              <line
                x1={genX0 + genW + depthDx + 14}
                y1={genY0}
                x2={genX0 + genW + depthDx + 14}
                y2={genBottomY}
                stroke="#6f5e4d"
                strokeWidth="1.2"
              />
              <line
                x1={genX0 + genW + depthDx + 9}
                y1={genY0}
                x2={genX0 + genW + depthDx + 19}
                y2={genY0}
                stroke="#6f5e4d"
                strokeWidth="1.2"
              />
              <line
                x1={genX0 + genW + depthDx + 9}
                y1={genBottomY}
                x2={genX0 + genW + depthDx + 19}
                y2={genBottomY}
                stroke="#6f5e4d"
                strokeWidth="1.2"
              />
              <text
                x={genX0 + genW + depthDx + 22}
                y={genY0 + genH / 2 + 4}
                fontSize="10.5"
                fontWeight="600"
                fill="#3b2714"
              >
                H = {hLabel}
              </text>

              <text x="230" y="252" textAnchor="middle" fontSize="10.5" fill="#6f5e4d">
                สัดส่วนปรับตามขนาดจริง · ลึก D = {dLabel}
              </text>
            </g>
          )}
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
