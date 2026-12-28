import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Info,
  ShieldAlert,
} from "lucide-react";
import type {
  ChecklistStep,
  DisplayUnit,
  FurnitureItem,
  SkillTier,
  WorkshopLevel,
} from "@chang-mai/shared";
import { WorkshopFilter } from "../components/WorkshopFilter";
import { CutLayoutSvg } from "../components/CutLayoutSvg";
import { AssemblyDiagramSvg } from "../components/AssemblyDiagramSvg";
import { ActionableTabs } from "../components/ActionableTabs";
import { BlueprintGallery } from "../components/BlueprintGallery";
import {
  evaluateWorkshopCompatibility,
  SKILL_TIER_LABELS,
} from "../lib/workshop";
import { calculateBudget, formatBudgetRange, formatOverallSize } from "../lib/format";

interface DetailPageProps {
  item: FurnitureItem;
  workshop: WorkshopLevel;
  onWorkshopChange: (next: WorkshopLevel) => void;
  importWarnings?: string[];
  onBack: () => void;
}

const SOURCE_BADGES: Record<NonNullable<FurnitureItem["source"]>["kind"], { label: string; className: string }> = {
  catalog: {
    label: "Catalog",
    className: "bg-wood-soft text-wood-accent-dark border-wood-border",
  },
  sketchup_demo: {
    label: "SketchUp Demo (.skp)",
    className: "bg-amber-50 text-amber-800 border-amber-200",
  },
  csv_import: {
    label: "CSV Import",
    className: "bg-sky-50 text-sky-800 border-sky-200",
  },
  json_import: {
    label: "JSON Import",
    className: "bg-indigo-50 text-indigo-800 border-indigo-200",
  },
};

const TIER_ORDER: SkillTier[] = ["beginner", "intermediate", "pro"];

export function DetailPage({
  item,
  workshop,
  onWorkshopChange,
  importWarnings = [],
  onBack,
}: DetailPageProps) {
  const [activeTier, setActiveTier] = useState<SkillTier>("beginner");
  const [unit, setUnit] = useState<DisplayUnit>(item.defaultUnit);
  const [selectedPartId, setSelectedPartId] = useState<string | null>(null);
  const [activeStepId, setActiveStepId] = useState<string | null>(
    item.tiers.beginner.checklist[0]?.id ?? null
  );

  const tierPlan = item.tiers[activeTier];
  const budget = useMemo(() => calculateBudget(tierPlan.shoppingList), [tierPlan.shoppingList]);
  const compatibility = useMemo(
    () => evaluateWorkshopCompatibility(tierPlan, workshop),
    [tierPlan, workshop]
  );

  const activeStep: ChecklistStep | undefined =
    tierPlan.checklist.find((s) => s.id === activeStepId) ?? tierPlan.checklist[0];

  const sourceKind = item.source?.kind ?? "catalog";
  const sourceBadge = SOURCE_BADGES[sourceKind];

  function handleTierChange(tier: SkillTier) {
    setActiveTier(tier);
    setSelectedPartId(null);
    setActiveStepId(item.tiers[tier].checklist[0]?.id ?? null);
  }

  return (
    <div className="space-y-6 print:space-y-4">
      <button
        type="button"
        onClick={onBack}
        className="no-print inline-flex items-center gap-1.5 text-sm font-medium text-wood-muted hover:text-wood-text"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        กลับไปหน้าแคตตาล็อก
      </button>

      {/* Import warnings */}
      {importWarnings.length > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
            <ul className="list-inside list-disc space-y-1">
              {importWarnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="print-break-inside-avoid rounded-2xl border border-wood-border bg-wood-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className={`rounded-full border px-2.5 py-0.5 font-semibold ${sourceBadge.className}`}>
            {sourceBadge.label}
          </span>
          {item.source?.originalFileName && (
            <span className="font-mono text-[11px] text-wood-muted">
              {item.source.originalFileName}
            </span>
          )}
          <span className="rounded-full border border-wood-border bg-wood-bg px-2.5 py-0.5 font-medium text-wood-muted">
            ราคา: {item.reviewMeta.status === "draft" ? "Draft / ประมาณการ" : "Reviewed"}
          </span>
        </div>

        <h1 className="mt-3 text-2xl font-bold text-wood-text sm:text-3xl">
          {item.nameTh}
        </h1>
        <p className="text-sm text-wood-muted">{item.nameEn}</p>
        <p className="mt-2.5 max-w-3xl text-sm leading-relaxed text-wood-muted">
          {item.summary}
        </p>

        <div className="mt-4 flex flex-wrap gap-2 text-xs">
          <span className="rounded-lg bg-wood-bg px-3 py-1.5 font-mono font-medium text-wood-text">
            ขนาดรวม{" "}
            {formatOverallSize(
              item.overallSizeMm.widthMm,
              item.overallSizeMm.depthMm,
              item.overallSizeMm.heightMm,
              unit
            )}
          </span>
          <span className="inline-flex items-center gap-1 rounded-lg bg-wood-bg px-3 py-1.5 text-wood-text">
            <Clock className="h-3.5 w-3.5 text-wood-accent" aria-hidden="true" />
            ~{tierPlan.estimatedHours} ชม.
          </span>
          <span className="rounded-lg bg-wood-soft/80 px-3 py-1.5 font-semibold text-wood-accent-dark">
            งบประมาณ {formatBudgetRange(budget.minThb, budget.maxThb)}
          </span>
        </div>
      </header>

      {/* Skill Tier Tabs (3 levels) */}
      <section className="rounded-2xl border border-wood-border bg-wood-surface p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-wood-text">
            เลือกระดับงาน / ความประณีต (Skill Tier)
          </h2>
          <span className="text-xs text-wood-muted">
            แยกอิสระจากเครื่องมือที่มี
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {TIER_ORDER.map((tier) => {
            const meta = SKILL_TIER_LABELS[tier];
            const active = activeTier === tier;
            const plan = item.tiers[tier];
            return (
              <button
                key={tier}
                type="button"
                onClick={() => handleTierChange(tier)}
                aria-pressed={active}
                className={`rounded-xl border px-3.5 py-3 text-left transition ${
                  active
                    ? "border-wood-accent bg-wood-accent text-white shadow-xs"
                    : "border-wood-border bg-wood-bg/60 text-wood-text hover:border-wood-accent/50 hover:bg-wood-soft/40"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold">{meta.label}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-wood-soft text-wood-accent-dark"
                    }`}
                  >
                    {plan.estimatedHours} ชม.
                  </span>
                </div>
                <p
                  className={`mt-1 text-xs ${
                    active ? "text-white/90" : "text-wood-muted"
                  }`}
                >
                  {meta.badge}
                </p>
              </button>
            );
          })}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-wood-border bg-wood-bg/60 p-3.5 text-xs sm:grid-cols-3">
          <div>
            <p className="text-wood-muted">วิธีเข้าไม้</p>
            <p className="mt-0.5 font-semibold text-wood-text">{tierPlan.joineryMethod}</p>
          </div>
          <div>
            <p className="text-wood-muted">งานสี/เคลือบผิว</p>
            <p className="mt-0.5 font-semibold text-wood-text">{tierPlan.finishMethod}</p>
          </div>
          <div>
            <p className="text-wood-muted">ภาพรวมแผนนี้</p>
            <p className="mt-0.5 text-wood-text">{tierPlan.overview}</p>
          </div>
        </div>
      </section>

      {/* Independent Workshop Filter + Compatibility Alert */}
      <div className="space-y-3">
        <WorkshopFilter value={workshop} onChange={onWorkshopChange} compact />

        <div
          className={`print-break-inside-avoid flex items-start gap-3 rounded-2xl border p-4 text-xs sm:text-sm ${
            compatibility.status === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-950"
              : compatibility.status === "adapt"
                ? "border-amber-200 bg-amber-50 text-amber-950"
                : "border-rose-200 bg-rose-50 text-rose-950"
          }`}
        >
          {compatibility.status === "ok" ? (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
          ) : compatibility.status === "adapt" ? (
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
          ) : (
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" aria-hidden="true" />
          )}
          <div className="space-y-1">
            <p className="font-bold">{compatibility.title}</p>
            <p className="text-xs opacity-90">{compatibility.message}</p>
            {compatibility.adaptationNote && (
              <p className="text-xs">
                <strong>คำแนะนำปรับใช้:</strong> {compatibility.adaptationNote}
              </p>
            )}
            {compatibility.alternative && (
              <p className="text-xs">
                <strong>ทางเลือกทดแทน:</strong> {compatibility.alternative}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Real Blueprint Images & PDFs */}
      {item.assets && item.assets.length > 0 && (
        <BlueprintGallery assets={item.assets} itemName={item.nameTh} />
      )}

      {/* Visual Diagrams */}
      <section className="rounded-2xl border border-wood-border bg-wood-surface p-4 sm:p-5">
        <AssemblyDiagramSvg
          item={item}
          tierPlan={tierPlan}
          activeStep={activeStep}
          unit={unit}
        />
      </section>

      <section className="rounded-2xl border border-wood-border bg-wood-surface p-4 sm:p-5">
        <CutLayoutSvg
          cutList={tierPlan.cutList}
          unit={unit}
          highlightPartId={selectedPartId}
          onSelectPart={(id) => setSelectedPartId((prev) => (prev === id ? null : id))}
        />
      </section>

      {/* Actionable Tabs */}
      <ActionableTabs
        item={item}
        tierPlan={tierPlan}
        unit={unit}
        onUnitChange={setUnit}
        workshop={workshop}
        selectedPartId={selectedPartId}
        onSelectPart={(id) => setSelectedPartId((prev) => (prev === id ? null : id))}
        activeStepId={activeStep?.id ?? null}
        onSelectStep={(step) => setActiveStepId(step.id)}
      />
    </div>
  );
}
