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
import { formatOverallSize, PHASE_LABELS } from "../lib/format";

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
    strokeWidth: active ? 2.8 : 1.5,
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

  const sizeLabel = formatOverallSize(
    item.overallSizeMm.widthMm,
    item.overallSizeMm.depthMm,
    item.overallSizeMm.heightMm,
    unit
  );

  const highlightedParts = hasHighlight
    ? tierPlan.cutList.filter((c) => highlightedIds.includes(c.id))
    : [];

  return (
    <div className="space-y-3 print-break-inside-avoid">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-base font-semibold text-wood-text">
          <Layers className="h-4 w-4 text-wood-accent" aria-hidden="true" />
          <span>แบบร่างโครงสร้าง 2D (SVG)</span>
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
          viewBox="0 0 420 265"
          className="mx-auto h-auto w-full max-w-[480px]"
          role="img"
          aria-label={`ภาพประกอบ ${item.nameTh}`}
        >
          {/* Ground shadow */}
          <ellipse cx="210" cy="230" rx="135" ry="10" fill="#e5d8c6" opacity="0.7" />

          {isOpenBox && (
            <g>
              {/* Inner recessed back panel (9mm, inset 1 cm from rear edge) */}
              <rect
                x="148"
                y="56"
                width="124"
                height="156"
                rx="1"
                {...partStyle(isIdActive("part_back"), "#efe3d0", strokeColor)}
                strokeDasharray={isIdActive("part_back") ? undefined : "4 3"}
              />
              {/* Top board (between left & right sides) */}
              <rect
                x="142"
                y="42"
                width="136"
                height="14"
                rx="1"
                {...partStyle(isIdActive("part_top_bottom"), topColor, strokeColor)}
              />
              {/* Bottom board (between left & right sides) */}
              <rect
                x="142"
                y="212"
                width="136"
                height="14"
                rx="1"
                {...partStyle(isIdActive("part_top_bottom"), frontColor, strokeColor)}
              />
              {/* Middle shelf at H/2 */}
              <rect
                x="142"
                y="127"
                width="136"
                height="14"
                rx="1"
                {...partStyle(isIdActive("part_shelf"), frontColor, strokeColor)}
              />
              {/* Left side full-height board (enclosing top & bottom) */}
              <rect
                x="128"
                y="42"
                width="14"
                height="184"
                rx="1"
                {...partStyle(isIdActive("part_side"), sideColor, strokeColor)}
              />
              {/* Right side full-height board (enclosing top & bottom) */}
              <rect
                x="278"
                y="42"
                width="14"
                height="184"
                rx="1"
                {...partStyle(isIdActive("part_side"), sideColor, strokeColor)}
              />

              {/* Screw markers on left/right sides (top, mid shelf, bottom) */}
              {[49, 134, 219].map((sy) => (
                <g key={sy}>
                  <circle cx="122" cy={sy} r="3" fill="#d97706" />
                  <circle cx="298" cy={sy} r="3" fill="#d97706" />
                </g>
              ))}

              {/* Mid-height guide line */}
              <line x1="90" y1="134" x2="115" y2="134" stroke="#6f5e4d" strokeWidth="1" strokeDasharray="3 2" />
              <text x="86" y="138" textAnchor="end" fontSize="10" fill="#6f5e4d">
                H/2
              </text>

              {/* Top width dimension */}
              <line x1="128" y1="26" x2="292" y2="26" stroke="#6f5e4d" strokeWidth="1.2" />
              <line x1="128" y1="21" x2="128" y2="31" stroke="#6f5e4d" strokeWidth="1.2" />
              <line x1="292" y1="21" x2="292" y2="31" stroke="#6f5e4d" strokeWidth="1.2" />
              <text x="210" y="19" textAnchor="middle" fontSize="11" fontWeight="600" fill="#3b2714">
                W = {unit === "cm" ? (item.overallSizeMm.widthMm / 10).toFixed(1).replace(/\.0$/, "") : item.overallSizeMm.widthMm} {unit}
              </text>

              {/* Right height dimension */}
              <line x1="316" y1="42" x2="316" y2="226" stroke="#6f5e4d" strokeWidth="1.2" />
              <line x1="311" y1="42" x2="321" y2="42" stroke="#6f5e4d" strokeWidth="1.2" />
              <line x1="311" y1="226" x2="321" y2="226" stroke="#6f5e4d" strokeWidth="1.2" />
              <text x="328" y="138" fontSize="11" fontWeight="600" fill="#3b2714">
                H = {unit === "cm" ? (item.overallSizeMm.heightMm / 10).toFixed(1).replace(/\.0$/, "") : item.overallSizeMm.heightMm} {unit}
              </text>

              {/* Side profile callout (depth + 1 cm recess) */}
              <text x="210" y="250" textAnchor="middle" fontSize="11" fill="#6f5e4d">
                ตู้เก็บของแบบเปิด (ด้านหน้า) — ซ้าย–ขวาครอบบน–ล่าง · ชั้นกลาง H/2 · หลัง 9mm เว้นถอย 1 cm
              </text>
            </g>
          )}

          {!isOpenBox && item.category === "storage" && (
            <g>
              <rect x="65" y="34" width="290" height="165" rx="8" fill="#efe5d8" opacity="0.55" />
              <polygon
                points="90,115 330,115 350,95 110,95"
                {...partStyle(isRoleActive("shelf") || isRoleActive("panel"), topColor, strokeColor)}
              />
              <rect
                x="90"
                y="115"
                width="240"
                height="16"
                rx="2"
                {...partStyle(isRoleActive("shelf") || isRoleActive("panel"), frontColor, strokeColor)}
              />
              <polygon
                points="125,131 140,131 140,185 125,175"
                {...partStyle(isRoleActive("frame") || isRoleActive("leg"), accentColor, strokeColor)}
              />
              <polygon
                points="280,131 295,131 295,185 280,175"
                {...partStyle(isRoleActive("frame") || isRoleActive("leg"), accentColor, strokeColor)}
              />
              <rect
                x="110"
                y="75"
                width="240"
                height="20"
                rx="2"
                {...partStyle(isRoleActive("frame"), sideColor, strokeColor)}
              />
              <text x="210" y="218" textAnchor="middle" fontSize="11" fill="#6f5e4d">
                ชั้นวางติดผนัง — ด้านหน้า/มุมเฉียง
              </text>
            </g>
          )}

          {!isOpenBox && item.category === "seating" && (
            <g>
              <rect x="92" y="138" width="16" height="72" rx="2" {...partStyle(isRoleActive("leg"), accentColor, strokeColor)} />
              <rect x="312" y="138" width="16" height="72" rx="2" {...partStyle(isRoleActive("leg"), accentColor, strokeColor)} />
              <rect x="108" y="182" width="204" height="12" rx="2" {...partStyle(isRoleActive("frame"), sideColor, strokeColor)} />
              <rect x="82" y="128" width="256" height="18" rx="2" {...partStyle(isRoleActive("frame"), sideColor, strokeColor)} />
              <rect x="74" y="134" width="18" height="82" rx="2" {...partStyle(isRoleActive("leg"), accentColor, strokeColor)} />
              <rect x="328" y="134" width="18" height="82" rx="2" {...partStyle(isRoleActive("leg"), accentColor, strokeColor)} />
              <polygon
                points="62,122 358,122 340,94 80,94"
                {...partStyle(isRoleActive("panel") || isRoleActive("shelf"), topColor, strokeColor)}
              />
              <rect
                x="62"
                y="122"
                width="296"
                height="14"
                rx="2"
                {...partStyle(isRoleActive("panel") || isRoleActive("shelf"), frontColor, strokeColor)}
              />
              <text x="210" y="242" textAnchor="middle" fontSize="11" fill="#6f5e4d">
                ม้านั่งไม้ — โครงขา + คานรับน้ำหนัก + หน้าไม้
              </text>
            </g>
          )}

          {!isOpenBox && item.category === "desk" && (
            <g>
              <rect x="86" y="96" width="14" height="114" rx="2" {...partStyle(isRoleActive("leg"), accentColor, strokeColor)} />
              <rect x="320" y="96" width="14" height="114" rx="2" {...partStyle(isRoleActive("leg"), accentColor, strokeColor)} />
              <rect x="100" y="180" width="220" height="10" rx="2" {...partStyle(isRoleActive("frame"), sideColor, strokeColor)} />
              <rect x="82" y="92" width="256" height="36" rx="2" {...partStyle(isRoleActive("frame"), sideColor, strokeColor)} />
              <rect x="220" y="98" width="106" height="26" rx="3" {...partStyle(isRoleActive("drawer"), topColor, strokeColor)} />
              <rect x="260" y="109" width="26" height="4" rx="2" fill={strokeColor} />
              <rect x="74" y="96" width="16" height="122" rx="2" {...partStyle(isRoleActive("leg"), accentColor, strokeColor)} />
              <rect x="330" y="96" width="16" height="122" rx="2" {...partStyle(isRoleActive("leg"), accentColor, strokeColor)} />
              <polygon
                points="58,82 362,82 344,58 76,58"
                {...partStyle(isRoleActive("panel"), topColor, strokeColor)}
              />
              <rect
                x="58"
                y="82"
                width="304"
                height="14"
                rx="2"
                {...partStyle(isRoleActive("panel"), frontColor, strokeColor)}
              />
              <text x="210" y="244" textAnchor="middle" fontSize="11" fill="#6f5e4d">
                โต๊ะทำงานพร้อมลิ้นชัก — หน้าโต๊ะ + โครงขา + กล่องลิ้นชัก
              </text>
            </g>
          )}

          {!isOpenBox && item.category === "cabinet" && (
            <g>
              <rect x="120" y="54" width="180" height="156" rx="3" {...partStyle(isRoleActive("panel"), sideColor, strokeColor)} />
              <polygon
                points="114,54 306,54 322,38 130,38"
                {...partStyle(isRoleActive("panel"), topColor, strokeColor)}
              />
              <line x1="132" y1="130" x2="288" y2="130" stroke={strokeColor} strokeWidth="2" strokeDasharray="5 4" />
              <rect x="130" y="64" width="76" height="136" rx="2" {...partStyle(isRoleActive("door"), frontColor, strokeColor)} />
              <rect x="214" y="64" width="76" height="136" rx="2" {...partStyle(isRoleActive("door"), frontColor, strokeColor)} />
              <rect x="196" y="120" width="4" height="22" rx="2" fill={strokeColor} />
              <rect x="220" y="120" width="4" height="22" rx="2" fill={strokeColor} />
              <rect x="128" y="210" width="18" height="10" rx="2" {...partStyle(isRoleActive("leg"), accentColor, strokeColor)} />
              <rect x="274" y="210" width="18" height="10" rx="2" {...partStyle(isRoleActive("leg"), accentColor, strokeColor)} />
              <text x="210" y="244" textAnchor="middle" fontSize="11" fill="#6f5e4d">
                ตู้เก็บของบานคู่ — โครงกล่อง + ชั้นใน + บานคู่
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
            คลิกขั้นตอนในแท็บ “ขั้นตอนประกอบ” เพื่อไฮไลต์ชิ้นส่วนในภาพนี้
          </p>
        )}
      </div>
    </div>
  );
}
