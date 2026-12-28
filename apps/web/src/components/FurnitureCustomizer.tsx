import { Palette, RotateCcw, Ruler, SlidersHorizontal, Trees } from "lucide-react";
import type {
  ColorFinishOption,
  DisplayUnit,
  MaterialOption,
} from "@chang-mai/shared";
import type { CustomizationState, EffectiveSizeBounds } from "../lib/customizer";
import { formatLength, formatThb } from "../lib/format";

interface FurnitureCustomizerProps {
  value: CustomizationState;
  bounds: EffectiveSizeBounds;
  unit: DisplayUnit;
  materials: MaterialOption[];
  finishes: ColorFinishOption[];
  isCustomized: boolean;
  onChange: (next: CustomizationState) => void;
  onReset: () => void;
}

function toDisplayVal(mm: number, unit: DisplayUnit): number {
  return unit === "cm" ? Number((mm / 10).toFixed(1)) : Math.round(mm);
}

function fromDisplayVal(raw: number, unit: DisplayUnit): number {
  return unit === "cm" ? Math.round(raw * 10) : Math.round(raw);
}

export function FurnitureCustomizer({
  value,
  bounds,
  unit,
  materials,
  finishes,
  isCustomized,
  onChange,
  onReset,
}: FurnitureCustomizerProps) {
  const selectedMaterial = materials.find((m) => m.id === value.materialId);
  const selectedFinish = finishes.find((f) => f.id === value.finishId);

  const dims: Array<{
    key: "widthMm" | "depthMm" | "heightMm";
    label: string;
    min: number;
    max: number;
  }> = [
    { key: "widthMm", label: "กว้าง (W)", min: bounds.minWidthMm, max: bounds.maxWidthMm },
    { key: "depthMm", label: "ลึก (D)", min: bounds.minDepthMm, max: bounds.maxDepthMm },
    { key: "heightMm", label: "สูง (H)", min: bounds.minHeightMm, max: bounds.maxHeightMm },
  ];

  return (
    <section className="rounded-2xl border border-wood-border bg-wood-surface p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-wood-text">
            <SlidersHorizontal className="h-4.5 w-4.5 text-wood-accent" aria-hidden="true" />
            ปรับแต่งตามต้องการ (Custom Size / Wood / Color)
          </h2>
          <p className="text-xs text-wood-muted">
            ภาพประกอบ SVG, ตาราง Cut List, แผนตัดแผ่น และงบประมาณจะอัปเดตทันทีตามที่คุณเลือก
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

      {/* Print-only summary */}
      <div className="hidden rounded-lg border border-wood-border bg-wood-bg/60 p-3 text-xs print:block">
        <strong>สเปกที่เลือก:</strong>{" "}
        กว้าง {formatLength(value.widthMm, unit)} × ลึก {formatLength(value.depthMm, unit)} × สูง{" "}
        {formatLength(value.heightMm, unit)} · วัสดุ:{" "}
        {selectedMaterial ? selectedMaterial.nameTh : "ตามแบบต้นฉบับ"} · สี:{" "}
        {selectedFinish ? selectedFinish.nameTh : "ตามแบบต้นฉบับ"}
      </div>

      <div className="no-print space-y-5">
        {/* Size Controls */}
        <div className="space-y-3">
          <p className="flex items-center gap-1.5 text-xs font-bold text-wood-text">
            <Ruler className="h-3.5 w-3.5 text-wood-accent" aria-hidden="true" />
            ขนาดรวม ({unit})
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {dims.map((d) => {
              const currentMm = value[d.key];
              return (
                <div
                  key={d.key}
                  className="rounded-xl border border-wood-border bg-wood-bg/60 p-3"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-wood-text">{d.label}</span>
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        aria-label={d.label}
                        min={toDisplayVal(d.min, unit)}
                        max={toDisplayVal(d.max, unit)}
                        step={unit === "cm" ? 0.5 : 10}
                        value={toDisplayVal(currentMm, unit)}
                        onChange={(e) => {
                          const nextMm = fromDisplayVal(Number(e.target.value), unit);
                          onChange({ ...value, [d.key]: nextMm });
                        }}
                        className="w-20 rounded-md border border-wood-border bg-wood-surface px-2 py-1 text-right font-mono text-xs text-wood-text focus:border-wood-accent focus:outline-none"
                      />
                      <span className="text-[11px] text-wood-muted">{unit}</span>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={d.min}
                    max={d.max}
                    step={10}
                    value={currentMm}
                    onChange={(e) => onChange({ ...value, [d.key]: Number(e.target.value) })}
                    className="mt-2.5 w-full accent-wood-accent"
                  />
                  <div className="mt-1 flex justify-between text-[10px] text-wood-muted">
                    <span>{formatLength(d.min, unit)}</span>
                    <span>{formatLength(d.max, unit)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Wood Material */}
        <div className="space-y-2">
          <p className="flex items-center gap-1.5 text-xs font-bold text-wood-text">
            <Trees className="h-3.5 w-3.5 text-wood-accent" aria-hidden="true" />
            ประเภทไม้ / วัสดุ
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
              <p className="text-xs font-bold text-wood-text">ตามแบบต้นฉบับ</p>
              <p className="text-[11px] text-wood-muted">ใช้วัสดุและราคาตั้งต้นของแบบ</p>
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
                </button>
              );
            })}
          </div>
        </div>

        {/* Color Finish */}
        <div className="space-y-2">
          <p className="flex items-center gap-1.5 text-xs font-bold text-wood-text">
            <Palette className="h-3.5 w-3.5 text-wood-accent" aria-hidden="true" />
            สีและงานเคลือบผิว
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onChange({ ...value, finishId: null })}
              aria-pressed={value.finishId === null}
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                value.finishId === null
                  ? "border-wood-accent bg-wood-soft text-wood-accent-dark"
                  : "border-wood-border bg-wood-bg/60 text-wood-text hover:border-wood-accent/50"
              }`}
            >
              <span className="h-3.5 w-3.5 rounded-full border border-wood-border bg-gradient-to-br from-[#ebd3b3] to-[#c29c70]" />
              ตามแบบเดิม
            </button>

            {finishes.map((fin) => {
              const active = value.finishId === fin.id;
              return (
                <button
                  key={fin.id}
                  type="button"
                  onClick={() => onChange({ ...value, finishId: fin.id })}
                  aria-pressed={active}
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "border-wood-accent bg-wood-soft text-wood-accent-dark ring-1 ring-wood-accent/30"
                      : "border-wood-border bg-wood-bg/60 text-wood-text hover:border-wood-accent/50"
                  }`}
                >
                  <span
                    className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/15"
                    style={{ backgroundColor: fin.swatchHex }}
                    aria-hidden="true"
                  />
                  <span>{fin.nameTh}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
