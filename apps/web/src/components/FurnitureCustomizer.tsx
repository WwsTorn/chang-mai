import { useEffect, useState } from "react";
import { RotateCcw, Ruler, SlidersHorizontal, Trees } from "lucide-react";
import type { DisplayUnit, MaterialOption } from "@chang-mai/shared";
import type { CustomizationState, EffectiveSizeBounds } from "../lib/customizer";
import { formatLength, formatThb } from "../lib/format";

interface FurnitureCustomizerProps {
  value: CustomizationState;
  bounds: EffectiveSizeBounds;
  unit: DisplayUnit;
  materials: MaterialOption[];
  isCustomized: boolean;
  onChange: (next: CustomizationState) => void;
  onReset: () => void;
}

function toDisplayVal(mm: number, unit: DisplayUnit): string {
  if (unit === "cm") {
    const cm = mm / 10;
    return Number.isInteger(cm) ? String(cm) : cm.toFixed(1);
  }
  return String(Math.round(mm));
}

function fromDisplayVal(raw: number, unit: DisplayUnit): number {
  return unit === "cm" ? Math.round(raw * 10) : Math.round(raw);
}

export function FurnitureCustomizer({
  value,
  bounds,
  unit,
  materials,
  isCustomized,
  onChange,
  onReset,
}: FurnitureCustomizerProps) {
  const [drafts, setDrafts] = useState({
    widthMm: toDisplayVal(value.widthMm, unit),
    depthMm: toDisplayVal(value.depthMm, unit),
    heightMm: toDisplayVal(value.heightMm, unit),
  });

  useEffect(() => {
    setDrafts({
      widthMm: toDisplayVal(value.widthMm, unit),
      depthMm: toDisplayVal(value.depthMm, unit),
      heightMm: toDisplayVal(value.heightMm, unit),
    });
  }, [value.widthMm, value.depthMm, value.heightMm, unit]);

  const dims: Array<{
    key: "widthMm" | "depthMm" | "heightMm";
    label: string;
    min: number;
    max: number;
  }> = [
    { key: "widthMm", label: "ความกว้าง (W)", min: bounds.minWidthMm, max: bounds.maxWidthMm },
    { key: "depthMm", label: "ความลึก (D)", min: bounds.minDepthMm, max: bounds.maxDepthMm },
    { key: "heightMm", label: "ความสูง (H)", min: bounds.minHeightMm, max: bounds.maxHeightMm },
  ];

  function commitDimension(key: "widthMm" | "depthMm" | "heightMm", rawText: string) {
    const parsed = Number(rawText);
    if (!Number.isFinite(parsed) || rawText.trim() === "") {
      setDrafts((prev) => ({ ...prev, [key]: toDisplayVal(value[key], unit) }));
      return;
    }
    const mm = fromDisplayVal(parsed, unit);
    const min =
      key === "widthMm"
        ? bounds.minWidthMm
        : key === "depthMm"
          ? bounds.minDepthMm
          : bounds.minHeightMm;
    const max =
      key === "widthMm"
        ? bounds.maxWidthMm
        : key === "depthMm"
          ? bounds.maxDepthMm
          : bounds.maxHeightMm;
    const clamped = Math.min(max, Math.max(min, mm));
    onChange({ ...value, [key]: clamped });
    setDrafts((prev) => ({ ...prev, [key]: toDisplayVal(clamped, unit) }));
  }

  return (
    <section className="rounded-2xl border border-wood-border bg-wood-surface p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-wood-text">
            <SlidersHorizontal className="h-4.5 w-4.5 text-wood-accent" aria-hidden="true" />
            ปรับขนาดและเลือกวัสดุ (Custom Size &amp; Material)
          </h2>
          <p className="text-xs text-wood-muted">
            กรอกขนาดและเลือกประเภทไม้ที่ต้องการ ระบบจะอัปเดตมุมมอง 3D รายการตัดไม้ แผนผังการตัด และ BOQ ให้อัตโนมัติ
          </p>
        </div>

        {isCustomized && (
          <button
            type="button"
            onClick={onReset}
            className="no-print inline-flex items-center gap-1.5 rounded-xl border border-wood-border bg-wood-bg px-3 py-1.5 text-xs font-semibold text-wood-text hover:bg-wood-soft"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            รีเซ็ตค่ามาตรฐาน
          </button>
        )}
      </div>

      <div className="no-print space-y-5">
        {/* Numeric-only Size Inputs */}
        <div className="space-y-2.5">
          <p className="flex items-center gap-1.5 text-xs font-bold text-wood-text">
            <Ruler className="h-3.5 w-3.5 text-wood-accent" aria-hidden="true" />
            ขนาดรวม ({unit})
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {dims.map((d) => (
              <label
                key={d.key}
                className="block rounded-xl border border-wood-border bg-wood-bg/60 p-3"
              >
                <span className="block text-xs font-semibold text-wood-text">{d.label}</span>
                <div className="mt-1.5 flex items-center gap-2">
                  <input
                    type="number"
                    inputMode="decimal"
                    aria-label={d.label}
                    min={Number(toDisplayVal(d.min, unit))}
                    max={Number(toDisplayVal(d.max, unit))}
                    step={unit === "cm" ? 0.5 : 1}
                    value={drafts[d.key]}
                    onChange={(e) => {
                      const nextText = e.target.value;
                      setDrafts((prev) => ({ ...prev, [d.key]: nextText }));
                    }}
                    onBlur={(e) => commitDimension(d.key, e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.currentTarget.blur();
                      }
                    }}
                    className="w-full rounded-lg border border-wood-border bg-wood-surface px-3 py-2 font-mono text-sm font-semibold text-wood-text focus:border-wood-accent focus:outline-none"
                  />
                  <span className="shrink-0 text-xs font-semibold text-wood-muted">
                    {unit}
                  </span>
                </div>
                <span className="mt-1.5 block text-[11px] text-wood-muted">
                  ช่วงที่รองรับ: {formatLength(d.min, unit)} – {formatLength(d.max, unit)}
                </span>
              </label>
            ))}
          </div>
        </div>

        {/* Wood Material (including Laminate wrap option) */}
        <div className="space-y-2">
          <p className="flex items-center gap-1.5 text-xs font-bold text-wood-text">
            <Trees className="h-3.5 w-3.5 text-wood-accent" aria-hidden="true" />
            ประเภทไม้และวัสดุ (รวมตัวเลือกปิดลามิเนต)
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            <button
              type="button"
              onClick={() => onChange({ ...value, materialId: null })}
              aria-pressed={value.materialId === null}
              className={`rounded-xl border px-3 py-2.5 text-left transition ${
                value.materialId === null
                  ? "border-wood-accent bg-wood-soft/80 ring-1 ring-wood-accent/40"
                  : "border-wood-border bg-wood-bg/50 hover:border-wood-accent/50"
              }`}
            >
              <p className="text-xs font-bold text-wood-text">ตามแบบมาตรฐาน</p>
              <p className="mt-0.5 text-[11px] text-wood-muted">
                ใช้วัสดุและราคาตั้งต้นของแบบ
              </p>
            </button>

            {materials.map((mat) => {
              const active = value.materialId === mat.id;
              return (
                <button
                  key={mat.id}
                  type="button"
                  onClick={() => onChange({ ...value, materialId: mat.id })}
                  aria-pressed={active}
                  className={`rounded-xl border px-3 py-2.5 text-left transition ${
                    active
                      ? "border-wood-accent bg-wood-soft/80 ring-1 ring-wood-accent/40"
                      : "border-wood-border bg-wood-bg/50 hover:border-wood-accent/50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-bold text-wood-text">
                      {mat.nameTh}
                    </span>
                    <span className="shrink-0 rounded-full bg-wood-surface px-1.5 py-0.5 text-[10px] font-semibold text-wood-accent-dark">
                      {mat.thicknessMm}mm
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-wood-muted">
                    ~{formatThb(mat.priceMinThb)}–{formatThb(mat.priceMaxThb)} บ./แผ่น (
                    {mat.priceMultiplier.toFixed(2)}×)
                  </p>
                  {mat.supplierNote && (
                    <p className="mt-1 text-[10px] leading-snug text-wood-accent-dark">
                      {mat.supplierNote}
                    </p>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
