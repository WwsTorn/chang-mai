import { useCallback, useEffect, useMemo, useState } from "react";
import { FileUp, Hammer, Home, ShieldCheck } from "lucide-react";
import type { FurnitureItem, WorkshopLevel } from "@chang-mai/shared";
import {
  CATALOG_ITEMS,
  findSeededItemBySlug,
  SAMPLE_SKETCHUP_ITEM,
} from "./data";
import { getFurnitureBySlug, listFurniture } from "./api/client";
import { CatalogPage } from "./pages/CatalogPage";
import { ImportPage } from "./pages/ImportPage";
import { DetailPage } from "./pages/DetailPage";
import { AdminUploadPage } from "./pages/AdminUploadPage";

const WORKSHOP_STORAGE_KEY = "chang-mai:workshop-level";
const IMPORTS_STORAGE_KEY = "chang-mai:imported-items";

type Route =
  | { kind: "catalog" }
  | { kind: "import" }
  | { kind: "admin" }
  | { kind: "detail"; slug: string };

function parseHashRoute(): Route {
  const hash = window.location.hash.replace(/^#/, "");
  if (hash === "/import" || hash === "import") {
    return { kind: "import" };
  }
  if (hash === "/admin" || hash === "admin") {
    return { kind: "admin" };
  }
  const detailMatch = hash.match(/^\/?furniture\/([^/?#]+)/);
  if (detailMatch) {
    return { kind: "detail", slug: decodeURIComponent(detailMatch[1]) };
  }
  return { kind: "catalog" };
}

function navigate(path: string) {
  window.location.hash = path;
}

function loadStoredWorkshop(): WorkshopLevel {
  try {
    const raw = window.localStorage.getItem(WORKSHOP_STORAGE_KEY);
    if (
      raw === "none" ||
      raw === "drill_basic" ||
      raw === "handheld_power" ||
      raw === "full_shop"
    ) {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return "drill_basic";
}

function loadStoredImports(): FurnitureItem[] {
  try {
    const raw = window.localStorage.getItem(IMPORTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as FurnitureItem[]) : [];
  } catch {
    return [];
  }
}

export function App() {
  const [route, setRoute] = useState<Route>(() => parseHashRoute());
  const [workshop, setWorkshop] = useState<WorkshopLevel>(() => loadStoredWorkshop());
  const [importedItems, setImportedItems] = useState<FurnitureItem[]>(() =>
    loadStoredImports()
  );
  const [catalogItems, setCatalogItems] = useState<FurnitureItem[]>(CATALOG_ITEMS);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [offlineFallback, setOfflineFallback] = useState(false);
  const [remoteDetailItem, setRemoteDetailItem] = useState<FurnitureItem | null>(null);
  const [warningsBySlug, setWarningsBySlug] = useState<Record<string, string[]>>({});

  const refreshCatalog = useCallback(async () => {
    setCatalogLoading(true);
    try {
      const items = await listFurniture({ status: "published" });
      setCatalogItems(items);
      setOfflineFallback(false);
    } catch {
      setCatalogItems(CATALOG_ITEMS);
      setOfflineFallback(true);
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshCatalog();
  }, [refreshCatalog]);

  useEffect(() => {
    if (route.kind !== "detail") {
      setRemoteDetailItem(null);
      return;
    }
    const isLocalImport = importedItems.some((i) => i.slug === route.slug);
    if (isLocalImport) {
      setRemoteDetailItem(null);
      return;
    }
    let cancelled = false;
    getFurnitureBySlug(route.slug)
      .then((item) => {
        if (!cancelled) setRemoteDetailItem(item);
      })
      .catch(() => {
        if (!cancelled) setRemoteDetailItem(null);
      });
    return () => {
      cancelled = true;
    };
  }, [route, importedItems]);

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHashRoute());
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(WORKSHOP_STORAGE_KEY, workshop);
    } catch {
      // ignore storage errors
    }
  }, [workshop]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        IMPORTS_STORAGE_KEY,
        JSON.stringify(importedItems.slice(0, 10))
      );
    } catch {
      // ignore storage errors
    }
  }, [importedItems]);

  const activeItem = useMemo(() => {
    if (route.kind !== "detail") return undefined;
    if (remoteDetailItem && remoteDetailItem.slug === route.slug) {
      return remoteDetailItem;
    }
    return (
      importedItems.find((i) => i.slug === route.slug) ??
      catalogItems.find((i) => i.slug === route.slug) ??
      findSeededItemBySlug(route.slug)
    );
  }, [route, remoteDetailItem, importedItems, catalogItems]);

  function handleImportSuccess(item: FurnitureItem, warnings: string[]) {
    setImportedItems((prev) => {
      const rest = prev.filter((p) => p.slug !== item.slug);
      return [item, ...rest].slice(0, 10);
    });
    setWarningsBySlug((prev) => ({ ...prev, [item.slug]: warnings }));
    navigate(`/furniture/${encodeURIComponent(item.slug)}`);
  }

  function handleRemoveImported(slug: string) {
    setImportedItems((prev) => prev.filter((item) => item.slug !== slug));
    setWarningsBySlug((prev) => {
      const copy = { ...prev };
      delete copy[slug];
      return copy;
    });
  }

  return (
    <div className="min-h-screen bg-wood-bg text-wood-text">
      {/* Top Bar */}
      <header className="no-print sticky top-0 z-20 border-b border-wood-border bg-wood-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <button
            type="button"
            onClick={() => navigate("/")}
            className="flex items-center gap-2 text-left"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-wood-accent text-white">
              <Hammer className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <span className="leading-tight">
              <span className="block text-sm font-bold text-wood-text">Chang Mai</span>
              <span className="block text-[11px] text-wood-muted">
                Woodwork Prep Guide (TH)
              </span>
            </span>
          </button>

          <nav className="flex items-center gap-2" aria-label="เมนูหลัก">
            <button
              type="button"
              onClick={() => navigate("/")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition sm:text-sm ${
                route.kind === "catalog"
                  ? "bg-wood-soft text-wood-accent-dark"
                  : "text-wood-muted hover:bg-wood-bg hover:text-wood-text"
              }`}
            >
              <Home className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">แคตตาล็อก</span>
            </button>
            <button
              type="button"
              onClick={() => navigate("/import")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition sm:text-sm ${
                route.kind === "import"
                  ? "bg-wood-accent text-white"
                  : "border border-wood-border bg-wood-bg text-wood-text hover:bg-wood-soft"
              }`}
            >
              <FileUp className="h-4 w-4" aria-hidden="true" />
              <span>วางไฟล์ SketchUp</span>
            </button>
            <button
              type="button"
              onClick={() => navigate("/admin")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition sm:text-sm ${
                route.kind === "admin"
                  ? "bg-wood-soft text-wood-accent-dark"
                  : "text-wood-muted hover:bg-wood-bg hover:text-wood-text"
              }`}
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">จัดการแปลน</span>
            </button>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
        {route.kind === "catalog" && (
          <CatalogPage
            catalogItems={catalogItems}
            importedItems={importedItems}
            workshop={workshop}
            onWorkshopChange={setWorkshop}
            onOpenItem={(slug) => navigate(`/furniture/${encodeURIComponent(slug)}`)}
            onOpenImport={() => navigate("/import")}
            onRemoveImported={handleRemoveImported}
            loading={catalogLoading}
            offlineFallback={offlineFallback}
            onRetryLoad={() => void refreshCatalog()}
          />
        )}

        {route.kind === "import" && (
          <ImportPage
            demoItem={SAMPLE_SKETCHUP_ITEM}
            onBack={() => navigate("/")}
            onImportSuccess={handleImportSuccess}
          />
        )}

        {route.kind === "admin" && (
          <AdminUploadPage
            demoItem={SAMPLE_SKETCHUP_ITEM}
            onBack={() => navigate("/")}
            onOpenItem={(slug) => navigate(`/furniture/${encodeURIComponent(slug)}`)}
            onCatalogMutated={refreshCatalog}
          />
        )}

        {route.kind === "detail" && activeItem && (
          <DetailPage
            item={activeItem}
            workshop={workshop}
            onWorkshopChange={setWorkshop}
            importWarnings={warningsBySlug[activeItem.slug]}
            onBack={() => navigate("/")}
          />
        )}

        {route.kind === "detail" && !activeItem && (
          <section className="rounded-2xl border border-wood-border bg-wood-surface p-8 text-center">
            <h1 className="text-xl font-bold text-wood-text">ไม่พบแบบเฟอร์นิเจอร์ที่ต้องการ</h1>
            <p className="mt-2 text-sm text-wood-muted">
              รายการนี้อาจถูกลบออกจากประวัติการนำเข้าแล้ว
            </p>
            <button
              type="button"
              onClick={() => navigate("/")}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-wood-accent px-4 py-2 text-sm font-semibold text-white hover:bg-wood-accent-dark"
            >
              กลับหน้าแคตตาล็อก
            </button>
          </section>
        )}
      </main>

      <footer className="no-print border-t border-wood-border bg-wood-surface/70 py-5 text-center text-xs text-wood-muted">
        Chang Mai MVP · หน่วย mm/cm · แผ่นไม้มาตรฐานไทย 1220×2440 mm · ราคาวัสดุเป็นค่าประมาณการ (THB)
      </footer>
    </div>
  );
}

export default App;
