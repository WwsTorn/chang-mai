import { lazy, Suspense, useMemo, useState } from "react";
import {
  Check,
  CheckSquare,
  ClipboardCheck,
  Copy,
  Download,
  FileSpreadsheet,
  Scissors,
  ShoppingCart,
} from "lucide-react";
import type {
  ChecklistStep,
  DisplayUnit,
  FurnitureAsset,
  FurnitureItem,
  SvgColorPalette,
  TierPlan,
  WorkshopLevel,
} from "@chang-mai/shared";
import {
  calculateBudget,
  cutListToCsv,
  formatBudgetRange,
  formatPartDimensions,
  getTotalCutPieces,
  PHASE_LABELS,
  planToMarkdown,
  SHOPPING_CATEGORY_LABELS,
} from "../lib/format";
import { getPartCode } from "../lib/customizer";
import { exportBoqExcel } from "../lib/exportBoqExcel";
import { getWorkshopRank } from "../lib/workshop";

interface ActionableTabsProps {
  item: FurnitureItem;
  tierPlan: TierPlan;
  unit: DisplayUnit;
  onUnitChange: (unit: DisplayUnit) => void;
  workshop: WorkshopLevel;
  selectedPartId?: string | null;
  onSelectPart?: (partId: string) => void;
  activeStepId?: string | null;
  onSelectStep?: (step: ChecklistStep) => void;
  palette?: SvgColorPalette;
  modelAsset?: FurnitureAsset;
  screwsPerEdge?: number;
}

const AssemblyViewer3D = lazy(() => import("./AssemblyViewer3D"));

type TabKey = "cutlist" | "shopping" | "checklist";

const ENABLE_EXPORT = false;

function triggerDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function ActionableTabs({
  item,
  tierPlan,
  unit,
  onUnitChange,
  workshop,
  selectedPartId,
  onSelectPart,
  activeStepId,
  onSelectStep,
  palette,
  modelAsset,
  screwsPerEdge,
}: ActionableTabsProps) {
  const [activeTab, setActiveTab] = useState<TabKey>("cutlist");
  const [copied, setCopied] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});

  const budget = useMemo(() => calculateBudget(tierPlan.shoppingList), [tierPlan.shoppingList]);
  const totalPieces = useMemo(() => getTotalCutPieces(tierPlan.cutList), [tierPlan.cutList]);
  const needsCutService = getWorkshopRank(workshop) < 2;

  const doneCount = tierPlan.checklist.filter((s) => checkedSteps[s.id]).length;
  const activeStep =
    tierPlan.checklist.find((s) => s.id === activeStepId) ?? tierPlan.checklist[0];

  async function handleCopyMarkdown() {
    const md = planToMarkdown(item, tierPlan, unit);
    try {
      await navigator.clipboard.writeText(md);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      triggerDownload(md, `${item.slug}-${tierPlan.tier}.txt`, "text/plain;charset=utf-8");
    }
  }

  function handleDownloadCsv() {
    const csv = cutListToCsv(tierPlan.cutList, unit);
    triggerDownload(
      `\uFEFF${csv}`,
      `${item.slug}-${tierPlan.tier}-cutlist-${unit}.csv`,
      "text/csv;charset=utf-8"
    );
  }

  function handleDownloadTxt() {
    const md = planToMarkdown(item, tierPlan, unit);
    triggerDownload(
      md,
      `${item.slug}-${tierPlan.tier}-plan.txt`,
      "text/plain;charset=utf-8"
    );
  }

  async function handleExportBoqExcel() {
    setExportingExcel(true);
    try {
      await exportBoqExcel(item, tierPlan, unit);
    } finally {
      setExportingExcel(false);
    }
  }

  function toggleStep(stepId: string) {
    setCheckedSteps((prev) => ({ ...prev, [stepId]: !prev[stepId] }));
  }

  return (
    <section className="rounded-2xl border border-wood-border bg-wood-surface p-4 sm:p-5">
      {/* Toolbar */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="ข้อมูลลงมือทำ">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "cutlist"}
            onClick={() => setActiveTab("cutlist")}
            className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition sm:gap-1.5 sm:px-3.5 sm:py-2 sm:text-sm ${
              activeTab === "cutlist"
                ? "bg-wood-accent text-white"
                : "bg-wood-bg text-wood-text hover:bg-wood-soft"
            }`}
          >
            <Scissors className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
            รายการตัดไม้ ({totalPieces})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "shopping"}
            onClick={() => setActiveTab("shopping")}
            className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition sm:gap-1.5 sm:px-3.5 sm:py-2 sm:text-sm ${
              activeTab === "shopping"
                ? "bg-wood-accent text-white"
                : "bg-wood-bg text-wood-text hover:bg-wood-soft"
            }`}
          >
            <ShoppingCart className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
            รายการวัสดุและราคา ({tierPlan.shoppingList.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "checklist"}
            onClick={() => setActiveTab("checklist")}
            className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition sm:gap-1.5 sm:px-3.5 sm:py-2 sm:text-sm ${
              activeTab === "checklist"
                ? "bg-wood-accent text-white"
                : "bg-wood-bg text-wood-text hover:bg-wood-soft"
            }`}
          >
            <CheckSquare className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
            ขั้นตอนประกอบ ({doneCount}/{tierPlan.checklist.length})
          </button>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          {/* Unit Toggle */}
          <div className="inline-flex rounded-lg border border-wood-border bg-wood-bg p-0.5 text-xs font-semibold">
            {(["mm", "cm"] as DisplayUnit[]).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => onUnitChange(u)}
                aria-pressed={unit === u}
                className={`rounded-md px-2.5 py-1 transition ${
                  unit === u
                    ? "bg-wood-surface text-wood-accent-dark shadow-xs"
                    : "text-wood-muted hover:text-wood-text"
                }`}
              >
                {u}
              </button>
            ))}
          </div>

          {ENABLE_EXPORT && (
            <>
              <button
                type="button"
                onClick={handleCopyMarkdown}
                className="inline-flex items-center gap-1 rounded-lg border border-wood-border bg-wood-bg px-2.5 py-1.5 text-xs font-medium text-wood-text hover:bg-wood-soft"
              >
                {copied ? (
                  <>
                    <ClipboardCheck className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                    คัดลอกแล้ว!
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    คัดลอก
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleDownloadCsv}
                className="inline-flex items-center gap-1 rounded-lg border border-wood-border bg-wood-bg px-2.5 py-1.5 text-xs font-medium text-wood-text hover:bg-wood-soft"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                .csv
              </button>
              <button
                type="button"
                onClick={handleDownloadTxt}
                className="inline-flex items-center gap-1 rounded-lg border border-wood-border bg-wood-bg px-2.5 py-1.5 text-xs font-medium text-wood-text hover:bg-wood-soft"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                .txt
              </button>
            </>
          )}
          <button
            type="button"
            disabled={exportingExcel}
            onClick={() => void handleExportBoqExcel()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 disabled:opacity-50"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
            {exportingExcel ? "กำลังสร้าง Excel..." : "ส่งออก BOQ (.xlsx)"}
          </button>
        </div>
      </div>

      {/* Cut List Tab */}
      {activeTab === "cutlist" && (
        <div className="space-y-3">
          {needsCutService && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              {ENABLE_EXPORT ? (
                <>
                  เครื่องมือของคุณยังไม่มีเลื่อยไฟฟ้า — แนะนำกดดาวน์โหลด <strong>.csv</strong> แล้วส่งให้ร้านไม้ตัดตามขนาดนี้ได้เลย
                </>
              ) : (
                <>
                  เครื่องมือของคุณยังไม่มีเลื่อยไฟฟ้า — แนะนำนำรายการขนาดในตารางนี้ส่งให้ร้านไม้ตัดตามขนาดได้เลย
                </>
              )}
            </p>
          )}
          <div className="print-overflow-visible overflow-x-auto">
            <table className="w-full min-w-[540px] border-collapse text-left text-sm print:min-w-0">
              <thead>
                <tr className="border-b border-wood-border text-xs text-wood-muted">
                  <th className="py-2 pr-2 font-semibold">รหัส</th>
                  <th className="py-2 pr-3 font-semibold">ชิ้นส่วน</th>
                  <th className="px-3 py-2 font-semibold">วัสดุ</th>
                  <th className="px-3 py-2 font-semibold">ขนาด (ก × ย × หนา)</th>
                  <th className="px-3 py-2 text-center font-semibold">จำนวน</th>
                  <th className="py-2 pl-3 font-semibold">หมายเหตุ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-wood-border/60">
                {tierPlan.cutList.map((part, idx) => {
                  const active = selectedPartId === part.id;
                  const code = getPartCode(idx);
                  return (
                    <tr
                      key={part.id}
                      onClick={() => onSelectPart?.(part.id)}
                      className={`cursor-pointer transition ${
                        active ? "bg-wood-soft/80" : "hover:bg-wood-bg/70"
                      }`}
                    >
                      <td className="py-2.5 pr-2">
                        <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-wood-soft text-[11px] font-bold text-wood-accent-dark">
                          {code}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 font-medium text-wood-text">
                        {part.partName}
                      </td>
                      <td className="px-3 py-2.5 text-wood-muted">{part.material}</td>
                      <td className="px-3 py-2.5 font-mono text-xs text-wood-text">
                        {formatPartDimensions(part.widthMm, part.lengthMm, part.thicknessMm, unit)}
                      </td>
                      <td className="px-3 py-2.5 text-center font-semibold text-wood-accent-dark">
                        {part.qty}
                      </td>
                      <td className="py-2.5 pl-3 text-xs text-wood-muted">
                        {part.notes ?? "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="no-print text-[11px] text-wood-muted">
            * คลิกแถวใดก็ได้เพื่อไฮไลต์ชิ้นนั้นบนแผนผังตัดไม้ 1220×2440 mm ด้านบน
          </p>
        </div>
      )}

      {/* Shopping List Tab */}
      {activeTab === "shopping" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-wood-border bg-wood-soft/60 px-4 py-3">
            <div>
              <p className="text-xs text-wood-muted">งบประมาณวัสดุโดยประมาณ</p>
              <p className="text-lg font-bold text-wood-accent-dark">
                {formatBudgetRange(budget.minThb, budget.maxThb)}
              </p>
            </div>
            <span className="rounded-full border border-wood-border bg-wood-surface px-3 py-1 text-[11px] text-wood-muted">
              {item.reviewMeta.status === "draft" ? "ราคาประมาณการ" : "ตรวจสอบราคาแล้ว"}
            </span>
          </div>

          <div className="print-overflow-visible overflow-x-auto">
            <table className="w-full min-w-[540px] border-collapse text-left text-sm print:min-w-0">
              <thead>
                <tr className="border-b border-wood-border text-xs text-wood-muted">
                  <th className="py-2 pr-3 font-semibold">รายการ</th>
                  <th className="px-3 py-2 font-semibold">หมวด</th>
                  <th className="px-3 py-2 font-semibold">สเปก</th>
                  <th className="px-3 py-2 text-center font-semibold">จำนวน</th>
                  <th className="py-2 pl-3 text-right font-semibold">ราคาประมาณ (THB)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-wood-border/60">
                {tierPlan.shoppingList.map((s) => (
                  <tr key={s.id} className="hover:bg-wood-bg/60">
                    <td className="py-2.5 pr-3">
                      <p className="font-medium text-wood-text">{s.name}</p>
                      {s.whereToBuy && (
                        <p className="text-[11px] text-wood-muted">แหล่งซื้อ: {s.whereToBuy}</p>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-wood-muted">
                      {SHOPPING_CATEGORY_LABELS[s.category]}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-wood-muted">{s.spec}</td>
                    <td className="px-3 py-2.5 text-center text-wood-text">
                      {s.qty} {s.unit}
                    </td>
                    <td className="py-2.5 pl-3 text-right font-medium text-wood-text">
                      {formatBudgetRange(s.priceMinThb * s.qty, s.priceMaxThb * s.qty)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-wood-muted">{item.reviewMeta.priceDisclaimer}</p>
        </div>
      )}

      {/* Checklist Tab */}
      {activeTab === "checklist" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.15fr_1fr] lg:items-start">
          <div className="no-print lg:sticky lg:top-20">
            <Suspense
              fallback={
                <div className="flex h-[340px] items-center justify-center rounded-xl border border-wood-border bg-wood-bg text-xs text-wood-muted">
                  กำลังโหลดมุมมอง 3D...
                </div>
              }
            >
              <AssemblyViewer3D
                item={item}
                tierPlan={tierPlan}
                checklist={tierPlan.checklist}
                activeStep={activeStep}
                onSelectStep={(step) => onSelectStep?.(step)}
                palette={palette}
                modelAsset={modelAsset}
                screwsPerEdge={screwsPerEdge ?? 2}
                compactStepFooter
              />
            </Suspense>
          </div>

          <div className="space-y-2.5">
            {tierPlan.checklist.map((step, idx) => {
              const done = Boolean(checkedSteps[step.id]);
              const selected = activeStep?.id === step.id;
              return (
                <div
                  key={step.id}
                  onClick={() => onSelectStep?.(step)}
                  className={`cursor-pointer rounded-xl border p-3.5 transition ${
                    selected
                      ? "border-wood-accent bg-wood-soft/60 ring-1 ring-wood-accent/30"
                      : "border-wood-border bg-wood-bg/40 hover:border-wood-accent/40"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      aria-label={done ? "ยกเลิกทำแล้ว" : "ทำเสร็จแล้ว"}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleStep(step.id);
                      }}
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition ${
                        done
                          ? "border-emerald-600 bg-emerald-600 text-white"
                          : "border-wood-muted/60 bg-wood-surface hover:border-wood-accent"
                      }`}
                    >
                      {done && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-wood-muted">
                          #{idx + 1}
                        </span>
                        <span className="rounded-full bg-wood-soft px-2 py-0.5 text-[10px] font-semibold text-wood-accent-dark">
                          {PHASE_LABELS[step.phase]}
                        </span>
                        {step.requiresCutTool && needsCutService && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                            แนะนำสั่งตัดร้านไม้
                          </span>
                        )}
                        <span
                          className={`text-sm font-semibold ${
                            done ? "text-wood-muted line-through" : "text-wood-text"
                          }`}
                        >
                          {step.title}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-wood-muted">
                        {step.detail}
                      </p>
                      {step.tip && (
                        <p className="mt-1.5 rounded-lg bg-wood-surface px-2.5 py-1.5 text-[11px] text-wood-accent-dark">
                          คำแนะนำ: {step.tip}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
