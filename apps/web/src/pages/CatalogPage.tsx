import { useMemo, useState } from "react";
import {
  ArrowRight,
  Clock,
  FileUp,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import type {
  ComplexityLevel,
  FurnitureCategory,
  FurnitureItem,
  WorkshopLevel,
} from "@chang-mai/shared";
import { WorkshopFilter } from "../components/WorkshopFilter";
import { calculateBudget, formatBudgetRange, formatOverallSize } from "../lib/format";
import { evaluateWorkshopCompatibility } from "../lib/workshop";

interface CatalogPageProps {
  catalogItems: FurnitureItem[];
  importedItems: FurnitureItem[];
  workshop: WorkshopLevel;
  onWorkshopChange: (next: WorkshopLevel) => void;
  onOpenItem: (slug: string) => void;
  onOpenImport: () => void;
  onRemoveImported: (slug: string) => void;
  loading?: boolean;
  offlineFallback?: boolean;
  onRetryLoad?: () => void;
}

function getCoverImageAsset(item: FurnitureItem) {
  const assets = item.assets ?? [];
  const sorted = [...assets].sort((a, b) => a.sortOrder - b.sortOrder);
  return (
    sorted.find((a) => a.kind === "cover" && a.mimeType.startsWith("image/")) ??
    sorted.find((a) => a.mimeType.startsWith("image/"))
  );
}

const CATEGORY_OPTIONS: Array<{ value: "all" | FurnitureCategory; label: string }> = [
  { value: "all", label: "ทั้งหมด" },
  { value: "storage", label: "ชั้นวาง" },
  { value: "seating", label: "ที่นั่ง/ม้านั่ง" },
  { value: "desk", label: "โต๊ะทำงาน" },
  { value: "cabinet", label: "ตู้เก็บของ" },
];

const COMPLEXITY_LABELS: Record<ComplexityLevel, string> = {
  low: "ง่าย",
  medium: "ปานกลาง",
  high: "ซับซ้อน",
};

function CategoryThumb({ category }: { category: FurnitureCategory }) {
  return (
    <svg
      viewBox="0 0 180 110"
      className="h-28 w-full rounded-xl bg-wood-bg/80 p-2"
      aria-hidden="true"
    >
      <ellipse cx="90" cy="96" rx="62" ry="6" fill="#e5d8c6" />
      {category === "storage" && (
        <g>
          <rect x="35" y="48" width="110" height="10" rx="2" fill="#dfc097" stroke="#6c431d" strokeWidth="1.5" />
          <rect x="46" y="34" width="88" height="14" rx="2" fill="#d5b58f" stroke="#6c431d" strokeWidth="1.2" />
          <rect x="52" y="58" width="8" height="24" rx="1" fill="#c29c70" stroke="#6c431d" strokeWidth="1.2" />
          <rect x="120" y="58" width="8" height="24" rx="1" fill="#c29c70" stroke="#6c431d" strokeWidth="1.2" />
        </g>
      )}
      {category === "seating" && (
        <g>
          <rect x="30" y="44" width="120" height="10" rx="2" fill="#dfc097" stroke="#6c431d" strokeWidth="1.5" />
          <rect x="38" y="54" width="104" height="10" rx="1" fill="#cfa97e" stroke="#6c431d" strokeWidth="1.2" />
          <rect x="36" y="54" width="9" height="38" rx="1" fill="#c29c70" stroke="#6c431d" strokeWidth="1.2" />
          <rect x="135" y="54" width="9" height="38" rx="1" fill="#c29c70" stroke="#6c431d" strokeWidth="1.2" />
          <rect x="45" y="76" width="90" height="6" rx="1" fill="#cfa97e" stroke="#6c431d" strokeWidth="1" />
        </g>
      )}
      {category === "desk" && (
        <g>
          <rect x="26" y="30" width="128" height="9" rx="2" fill="#dfc097" stroke="#6c431d" strokeWidth="1.5" />
          <rect x="34" y="39" width="112" height="18" rx="1" fill="#d5b084" stroke="#6c431d" strokeWidth="1.2" />
          <rect x="96" y="42" width="44" height="12" rx="1.5" fill="#f2e1ca" stroke="#6c431d" strokeWidth="1.2" />
          <rect x="34" y="39" width="8" height="54" rx="1" fill="#c29c70" stroke="#6c431d" strokeWidth="1.2" />
          <rect x="138" y="39" width="8" height="54" rx="1" fill="#c29c70" stroke="#6c431d" strokeWidth="1.2" />
        </g>
      )}
      {category === "cabinet" && (
        <g>
          <rect x="52" y="20" width="76" height="68" rx="2" fill="#d7b68d" stroke="#6c431d" strokeWidth="1.5" />
          <rect x="56" y="25" width="32" height="58" rx="1" fill="#efe0cb" stroke="#6c431d" strokeWidth="1.2" />
          <rect x="92" y="25" width="32" height="58" rx="1" fill="#efe0cb" stroke="#6c431d" strokeWidth="1.2" />
          <rect x="83" y="49" width="2.5" height="10" rx="1" fill="#6c431d" />
          <rect x="94.5" y="49" width="2.5" height="10" rx="1" fill="#6c431d" />
          <rect x="56" y="88" width="9" height="6" rx="1" fill="#a67d50" stroke="#6c431d" strokeWidth="1" />
          <rect x="115" y="88" width="9" height="6" rx="1" fill="#a67d50" stroke="#6c431d" strokeWidth="1" />
        </g>
      )}
    </svg>
  );
}

export function CatalogPage({
  catalogItems,
  importedItems,
  workshop,
  onWorkshopChange,
  onOpenItem,
  onOpenImport,
  onRemoveImported,
  loading = false,
  offlineFallback = false,
  onRetryLoad,
}: CatalogPageProps) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"all" | FurnitureCategory>("all");
  const [complexity, setComplexity] = useState<"all" | ComplexityLevel>("all");

  const filteredCatalog = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalogItems.filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (complexity !== "all" && item.complexity !== complexity) return false;
      if (!q) return true;
      const haystack = `${item.nameTh} ${item.nameEn} ${item.summary} ${item.tags.join(" ")}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [catalogItems, query, category, complexity]);

  function renderCard(item: FurnitureItem, isImported = false) {
    const beginnerBudget = calculateBudget(item.tiers.beginner.shoppingList);
    const compat = evaluateWorkshopCompatibility(item.tiers.beginner, workshop);
    const badgeColor =
      compat.status === "ok"
        ? "bg-emerald-50 text-emerald-800 border-emerald-200"
        : compat.status === "adapt"
          ? "bg-amber-50 text-amber-800 border-amber-200"
          : "bg-rose-50 text-rose-800 border-rose-200";

    return (
      <article
        key={item.slug}
        className="group flex flex-col rounded-2xl border border-wood-border bg-wood-surface p-4 shadow-xs transition hover:-translate-y-0.5 hover:border-wood-accent/60 hover:shadow-sm"
      >
        <div className="relative">
          {(() => {
            const cover = getCoverImageAsset(item);
            if (cover) {
              return (
                <img
                  src={cover.url}
                  alt={item.nameTh}
                  loading="lazy"
                  className="h-28 w-full rounded-xl bg-wood-bg/80 object-cover"
                />
              );
            }
            return <CategoryThumb category={item.category} />;
          })()}
          <span className="absolute top-2 left-2 rounded-full border border-wood-border bg-wood-surface/90 px-2.5 py-0.5 text-[11px] font-medium text-wood-text">
            {isImported ? "นำเข้าจากไฟล์" : COMPLEXITY_LABELS[item.complexity]}
          </span>
          {(item.assets?.length ?? 0) > 0 && !isImported && (
            <span className="absolute right-2 bottom-2 rounded-full border border-wood-border bg-wood-surface/90 px-2 py-0.5 text-[10px] font-semibold text-wood-accent-dark">
              แปลนจริง {item.assets?.length}
            </span>
          )}
          {isImported && (
            <button
              type="button"
              onClick={() => onRemoveImported(item.slug)}
              aria-label={`ลบ ${item.nameTh}`}
              className="absolute top-2 right-2 rounded-full border border-wood-border bg-wood-surface/90 p-1.5 text-wood-muted hover:border-rose-300 hover:text-rose-700"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="mt-3 flex-1">
          <h3 className="text-base font-bold text-wood-text group-hover:text-wood-accent-dark">
            {item.nameTh}
          </h3>
          <p className="text-xs text-wood-muted">{item.nameEn}</p>
          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-wood-muted">
            {item.summary}
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
            <span className="rounded-md bg-wood-bg px-2 py-1 font-mono text-wood-text">
              {formatOverallSize(
                item.overallSizeMm.widthMm,
                item.overallSizeMm.depthMm,
                item.overallSizeMm.heightMm,
                item.defaultUnit
              )}
            </span>
            <span className="inline-flex items-center gap-1 rounded-md bg-wood-bg px-2 py-1 text-wood-muted">
              <Clock className="h-3 w-3" aria-hidden="true" />
              {item.tiers.beginner.estimatedHours}–{item.tiers.pro.estimatedHours} ชม.
            </span>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-wood-accent-dark">
              เริ่มต้น ~{formatBudgetRange(beginnerBudget.minThb, beginnerBudget.maxThb)}
            </span>
            <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badgeColor}`}>
              {compat.status === "ok"
                ? "พร้อมทำ"
                : compat.status === "adapt"
                  ? "ปรับเล็กน้อย"
                  : "แนะนำสั่งตัด"}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onOpenItem(item.slug)}
          className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-wood-accent px-3 py-2 text-sm font-semibold text-white transition hover:bg-wood-accent-dark"
        >
          เปิดคู่มือเตรียมงาน
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </article>
    );
  }

  return (
    <div className="space-y-6">
      {/* Hero */}
      <section className="rounded-2xl border border-wood-border bg-wood-surface p-5 sm:p-7">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-1.5 rounded-full bg-wood-soft px-3 py-1 text-xs font-semibold text-wood-accent-dark">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Woodwork Catalog &amp; Cut Prep (TH)
            </p>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-wood-text sm:text-3xl">
              แคตตาล็อกงานไม้ &amp; แผนตัดแผ่นมาตรฐานไทย
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-wood-muted">
              เลือกแบบเฟอร์นิเจอร์ที่ต้องการ หรือวางไฟล์ SketchUp (.skp demo / .csv / .json)
              เพื่อดูรายการตัดไม้, แผนผังแผ่น 1220×2440 mm, งบประมาณ THB และคู่มือประกอบทีละขั้น
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenImport}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-wood-accent px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-wood-accent-dark"
          >
            <FileUp className="h-4 w-4" aria-hidden="true" />
            วางไฟล์ SketchUp / CSV
          </button>
        </div>
      </section>

      {/* Independent Workshop Filter */}
      <WorkshopFilter value={workshop} onChange={onWorkshopChange} compact />

      {offlineFallback && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
          <span>
            ไม่สามารถเชื่อมต่อ API ได้ในขณะนี้ — กำลังแสดงข้อมูลต้นแบบในเครื่องชั่วคราว
          </span>
          {onRetryLoad && (
            <button
              type="button"
              onClick={onRetryLoad}
              className="rounded-lg border border-amber-400 bg-white px-2.5 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100"
            >
              เชื่อมต่อใหม่
            </button>
          )}
        </div>
      )}

      {/* Search & Filters */}
      <section className="flex flex-col gap-3 rounded-2xl border border-wood-border bg-wood-surface p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-xs">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-wood-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ค้นหาแบบเฟอร์นิเจอร์หรือวัสดุ..."
            className="w-full rounded-xl border border-wood-border bg-wood-bg py-2 pr-3 pl-9 text-sm text-wood-text placeholder:text-wood-muted/80 focus:border-wood-accent focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {CATEGORY_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setCategory(opt.value)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                category === opt.value
                  ? "bg-wood-accent text-white"
                  : "bg-wood-bg text-wood-text hover:bg-wood-soft"
              }`}
            >
              {opt.label}
            </button>
          ))}

          <select
            aria-label="กรองตามความซับซ้อน"
            value={complexity}
            onChange={(e) => setComplexity(e.target.value as "all" | ComplexityLevel)}
            className="rounded-lg border border-wood-border bg-wood-bg px-2.5 py-1.5 text-xs font-medium text-wood-text focus:border-wood-accent focus:outline-none"
          >
            <option value="all">ทุกระดับความยาก</option>
            <option value="low">ง่าย</option>
            <option value="medium">ปานกลาง</option>
            <option value="high">ซับซ้อน</option>
          </select>
        </div>
      </section>

      {/* Catalog Grid */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-wood-text">
            แบบเฟอร์นิเจอร์ต้นแบบ ({filteredCatalog.length})
          </h2>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-wood-border bg-wood-surface p-8 text-center text-sm text-wood-muted">
            กำลังโหลดแคตตาล็อกจากฐานข้อมูล...
          </div>
        ) : filteredCatalog.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-wood-border bg-wood-surface p-8 text-center text-sm text-wood-muted">
            ไม่พบแบบเฟอร์นิเจอร์ที่ตรงกับเงื่อนไข ลองเปลี่ยนคำค้นหรือหมวดหมู่
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredCatalog.map((item) => renderCard(item, false))}
          </div>
        )}
      </section>

      {/* Recently Imported */}
      {importedItems.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-wood-text">
            ไฟล์ที่คุณนำเข้าล่าสุด ({importedItems.length})
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {importedItems.map((item) => renderCard(item, true))}
          </div>
        </section>
      )}
    </div>
  );
}
