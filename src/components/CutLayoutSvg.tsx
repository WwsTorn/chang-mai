import { useMemo, useState } from "react";
import { AlertTriangle, LayoutGrid, RotateCw } from "lucide-react";
import type { CutListItem, DisplayUnit } from "../types/furniture";
import { computeCutLayout, DEFAULT_KERF_MM, type PlacedPart } from "../lib/cutLayout";
import { formatLength } from "../lib/format";

interface CutLayoutSvgProps {
  cutList: CutListItem[];
  unit: DisplayUnit;
  highlightPartId?: string | null;
  onSelectPart?: (partId: string) => void;
  kerfMm?: number;
}

const ROLE_COLORS: Record<NonNullable<CutListItem["role"]> | "default", { fill: string; stroke: string; text: string }> = {
  panel: { fill: "#f2dec4", stroke: "#8b5a2b", text: "#3b2714" },
  shelf: { fill: "#e6d2b5", stroke: "#7a4d22", text: "#3b2714" },
  frame: { fill: "#d9c3a3", stroke: "#6c431d", text: "#2f1f10" },
  leg: { fill: "#c9b393", stroke: "#5c3918", text: "#2b1b0e" },
  door: { fill: "#e8d8c5", stroke: "#7d5432", text: "#3b2714" },
  drawer: { fill: "#f4e6d2", stroke: "#9c6b3b", text: "#3b2714" },
  default: { fill: "#efe5d8", stroke: "#8b5a2b", text: "#2b2118" },
};

const ROLE_LABELS: Record<NonNullable<CutListItem["role"]>, string> = {
  panel: "แผ่นไม้",
  shelf: "ชั้น",
  frame: "โครง/คาน",
  leg: "ขา",
  door: "บานประตู",
  drawer: "ลิ้นชัก",
};

export function CutLayoutSvg({
  cutList,
  unit,
  highlightPartId,
  onSelectPart,
  kerfMm = DEFAULT_KERF_MM,
}: CutLayoutSvgProps) {
  const [hoveredPart, setHoveredPart] = useState<PlacedPart | null>(null);

  const layout = useMemo(() => computeCutLayout(cutList, { kerfMm }), [cutList, kerfMm]);

  const activeInfo = useMemo(() => {
    if (hoveredPart) return hoveredPart;
    if (!highlightPartId) return null;
    for (const sheet of layout.sheets) {
      const found = sheet.parts.find((p) => p.sourceId === highlightPartId);
      if (found) return found;
    }
    return null;
  }, [hoveredPart, highlightPartId, layout.sheets]);

  const pad = 42;

  return (
    <div className="space-y-4 print-break-inside-avoid">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-base font-semibold text-wood-text">
            <LayoutGrid className="h-4 w-4 text-wood-accent" aria-hidden="true" />
            <span>แผนตัดแผ่นไม้มาตรฐานไทย (1220×2440 mm)</span>
          </h3>
          <p className="mt-0.5 text-xs text-wood-muted">
            จัดวางอัตโนมัติแยกตามชนิด/ความหนาไม้ พร้อมเผื่อระยะใบเลื่อย (Kerf) {layout.kerfMm} mm
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full border border-wood-border bg-wood-bg px-3 py-1 font-medium text-wood-text">
            รวม {layout.totalSheets} แผ่น
          </span>
          <span className="rounded-full border border-wood-border bg-wood-soft/70 px-3 py-1 font-medium text-wood-accent-dark">
            ใช้พื้นที่เฉลี่ย {layout.averageUtilizationPct.toFixed(1)}%
          </span>
        </div>
      </div>

      {layout.oversizedParts.length > 0 && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
          <div>
            <p className="font-semibold">พบชิ้นส่วนขนาดใหญ่กว่าแผ่นไม้มาตรฐาน 1220×2440 mm</p>
            <ul className="mt-1 list-inside list-disc space-y-0.5">
              {layout.oversizedParts.map((part) => (
                <li key={part.id}>
                  {part.partName} ({formatLength(part.widthMm, unit)} × {formatLength(part.lengthMm, unit)})
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {activeInfo && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-wood-accent/40 bg-wood-soft/60 px-3.5 py-2 text-xs text-wood-text">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-wood-accent-dark">{activeInfo.partName}</span>
            <span className="text-wood-muted">
              {activeInfo.material} ({activeInfo.thicknessMm}mm)
            </span>
          </div>
          <div className="flex items-center gap-2 font-mono text-[11px]">
            <span>
              {formatLength(activeInfo.widthMm, unit)} × {formatLength(activeInfo.lengthMm, unit)}
            </span>
            {activeInfo.rotated && (
              <span className="inline-flex items-center gap-1 rounded bg-wood-surface px-1.5 py-0.5 text-wood-accent-dark">
                <RotateCw className="h-3 w-3" aria-hidden="true" />
                หมุน 90°
              </span>
            )}
          </div>
        </div>
      )}

      {layout.sheets.length === 0 ? (
        <div className="rounded-xl border border-dashed border-wood-border bg-wood-bg/50 p-8 text-center text-sm text-wood-muted">
          ไม่มีรายการชิ้นไม้ที่จัดวางบนแผ่นมาตรฐานได้
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 print:grid-cols-2">
          {layout.sheets.map((sheet) => {
            const vbW = sheet.widthMm + pad * 2;
            const vbH = sheet.heightMm + pad * 2;

            return (
              <figure
                key={`${sheet.sheetIndex}-${sheet.materialGroup}`}
                className="rounded-xl border border-wood-border bg-wood-bg/50 p-3 print-break-inside-avoid"
              >
                <figcaption className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-semibold text-wood-text">
                      แผ่นที่ {sheet.sheetIndex + 1}
                    </span>
                    <span className="ml-2 text-wood-muted">{sheet.materialGroup}</span>
                  </div>
                  <span className="text-wood-muted">
                    ใช้ไป {sheet.utilizationPct.toFixed(1)}% · เศษ {sheet.wastePct.toFixed(1)}%
                  </span>
                </figcaption>

                <div className="mx-auto max-w-[340px]">
                  <svg
                    viewBox={`0 0 ${vbW} ${vbH}`}
                    className="h-auto w-full select-none"
                    role="img"
                    aria-label={`แผนตัดไม้แผ่นที่ ${sheet.sheetIndex + 1} ${sheet.materialGroup}`}
                  >
                    {/* Dimension guides */}
                    <text
                      x={pad + sheet.widthMm / 2}
                      y={24}
                      textAnchor="middle"
                      fontSize="46"
                      fill="#6f5e4d"
                    >
                      {formatLength(sheet.widthMm, unit)}
                    </text>
                    <text
                      x={18}
                      y={pad + sheet.heightMm / 2}
                      textAnchor="middle"
                      fontSize="46"
                      fill="#6f5e4d"
                      transform={`rotate(-90 18 ${pad + sheet.heightMm / 2})`}
                    >
                      {formatLength(sheet.heightMm, unit)}
                    </text>

                    {/* Sheet background */}
                    <rect
                      x={pad}
                      y={pad}
                      width={sheet.widthMm}
                      height={sheet.heightMm}
                      fill="#fffdf9"
                      stroke="#6f5e4d"
                      strokeWidth="10"
                      rx="6"
                    />

                    {/* Subtle hatch pattern for waste */}
                    {sheet.parts.map((part, idx) => {
                      const colors = ROLE_COLORS[part.role ?? "default"];
                      const isHighlighted = highlightPartId === part.sourceId;
                      const isDimmed = Boolean(highlightPartId && !isHighlighted);
                      const px = pad + part.xMm;
                      const py = pad + part.yMm;
                      const showFullLabel = part.widthMm >= 210 && part.lengthMm >= 140;
                      const showCompactLabel = !showFullLabel && part.widthMm >= 120 && part.lengthMm >= 75;
                      const fontSize = Math.max(30, Math.min(54, Math.min(part.widthMm, part.lengthMm) * 0.22));
                      const dimSize = Math.max(26, fontSize * 0.78);

                      return (
                        <g
                          key={`${part.sourceId}-${idx}`}
                          className="cursor-pointer transition-opacity"
                          style={{ opacity: isDimmed ? 0.35 : 1 }}
                          onMouseEnter={() => setHoveredPart(part)}
                          onMouseLeave={() => setHoveredPart(null)}
                          onClick={() => onSelectPart?.(part.sourceId)}
                        >
                          <rect
                            x={px}
                            y={py}
                            width={part.widthMm}
                            height={part.lengthMm}
                            fill={isHighlighted ? "#e8b474" : colors.fill}
                            stroke={isHighlighted ? "#4a280a" : colors.stroke}
                            strokeWidth={isHighlighted ? 14 : 6}
                            rx="3"
                          />
                          {showFullLabel && (
                            <>
                              <text
                                x={px + part.widthMm / 2}
                                y={py + part.lengthMm / 2 - dimSize * 0.35}
                                textAnchor="middle"
                                fontSize={fontSize}
                                fontWeight="600"
                                fill={colors.text}
                              >
                                {part.partName.length > 16
                                  ? `${part.partName.slice(0, 15)}…`
                                  : part.partName}
                              </text>
                              <text
                                x={px + part.widthMm / 2}
                                y={py + part.lengthMm / 2 + dimSize * 0.9}
                                textAnchor="middle"
                                fontSize={dimSize}
                                fill={colors.text}
                                opacity="0.85"
                              >
                                {Math.round(unit === "cm" ? part.widthMm / 10 : part.widthMm)}×
                                {Math.round(unit === "cm" ? part.lengthMm / 10 : part.lengthMm)}
                              </text>
                            </>
                          )}
                          {showCompactLabel && (
                            <text
                              x={px + part.widthMm / 2}
                              y={py + part.lengthMm / 2 + dimSize * 0.35}
                              textAnchor="middle"
                              fontSize={Math.max(24, Math.min(40, part.lengthMm * 0.32))}
                              fontWeight="600"
                              fill={colors.text}
                            >
                              {Math.round(unit === "cm" ? part.widthMm / 10 : part.widthMm)}×
                              {Math.round(unit === "cm" ? part.lengthMm / 10 : part.lengthMm)}
                            </text>
                          )}
                          <title>
                            {part.partName} ({formatLength(part.widthMm, unit)} ×{" "}
                            {formatLength(part.lengthMm, unit)} × {part.thicknessMm}mm)
                            {part.rotated ? " [หมุน 90°]" : ""}
                          </title>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              </figure>
            );
          })}
        </div>
      )}

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-3 text-[11px] text-wood-muted">
        {(Object.keys(ROLE_LABELS) as Array<NonNullable<CutListItem["role"]>>).map((role) => (
          <span key={role} className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-3 w-3 rounded-sm border"
              style={{
                backgroundColor: ROLE_COLORS[role].fill,
                borderColor: ROLE_COLORS[role].stroke,
              }}
              aria-hidden="true"
            />
            {ROLE_LABELS[role]}
          </span>
        ))}
      </div>
    </div>
  );
}
