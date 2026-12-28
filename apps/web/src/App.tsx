import { useCallback, useEffect, useMemo, useState } from "react";
import { Hammer, Home, ShieldCheck } from "lucide-react";
import {
  DEFAULT_FINISHES,
  DEFAULT_MATERIALS,
  type ColorFinishOption,
  type FurnitureItem,
  type MaterialOption,
  type WorkshopLevel,
} from "@chang-mai/shared";
import {
  CATALOG_ITEMS,
  findSeededItemBySlug,
  SAMPLE_SKETCHUP_ITEM,
} from "./data";
import {
  getFurnitureBySlug,
  listFinishes,
  listFurniture,
  listMaterials,
} from "./api/client";
import { CatalogPage } from "./pages/CatalogPage";
import { DetailPage } from "./pages/DetailPage";
import { AdminUploadPage } from "./pages/AdminUploadPage";

const WORKSHOP_STORAGE_KEY = "chang-mai:workshop-level";

type Route =
  | { kind: "catalog" }
  | { kind: "admin" }
  | { kind: "detail"; slug: string };

function parseHashRoute(): Route {
  const hash = window.location.hash.replace(/^#/, "");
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

export function App() {
  const [route, setRoute] = useState<Route>(() => parseHashRoute());
  const [workshop, setWorkshop] = useState<WorkshopLevel>(() => loadStoredWorkshop());
  const [catalogItems, setCatalogItems] = useState<FurnitureItem[]>(CATALOG_ITEMS);
  const [materials, setMaterials] = useState<MaterialOption[]>(DEFAULT_MATERIALS);
  const [finishes, setFinishes] = useState<ColorFinishOption[]>(DEFAULT_FINISHES);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [offlineFallback, setOfflineFallback] = useState(false);
  const [remoteDetailItem, setRemoteDetailItem] = useState<FurnitureItem | null>(null);

  const refreshAll = useCallback(async () => {
    setCatalogLoading(true);
    try {
      const [items, mats, fins] = await Promise.all([
        listFurniture({ status: "published" }),
        listMaterials(true),
        listFinishes(true),
      ]);
      setCatalogItems(items);
      setMaterials(mats.length > 0 ? mats : DEFAULT_MATERIALS);
      setFinishes(fins.length > 0 ? fins : DEFAULT_FINISHES);
      setOfflineFallback(false);
    } catch {
      setCatalogItems(CATALOG_ITEMS);
      setMaterials(DEFAULT_MATERIALS);
      setFinishes(DEFAULT_FINISHES);
      setOfflineFallback(true);
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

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
    if (route.kind !== "detail") {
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
  }, [route]);

  const activeItem = useMemo(() => {
    if (route.kind !== "detail") return undefined;
    if (remoteDetailItem && remoteDetailItem.slug === route.slug) {
      return remoteDetailItem;
    }
    return (
      catalogItems.find((i) => i.slug === route.slug) ??
      findSeededItemBySlug(route.slug)
    );
  }, [route, remoteDetailItem, catalogItems]);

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
              onClick={() => navigate("/admin")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition sm:text-sm ${
                route.kind === "admin"
                  ? "bg-wood-accent text-white"
                  : "border border-wood-border bg-wood-bg text-wood-text hover:bg-wood-soft"
              }`}
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>จัดการแปลน</span>
            </button>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
        {route.kind === "catalog" && (
          <CatalogPage
            catalogItems={catalogItems}
            workshop={workshop}
            onWorkshopChange={setWorkshop}
            onOpenItem={(slug) => navigate(`/furniture/${encodeURIComponent(slug)}`)}
            loading={catalogLoading}
            offlineFallback={offlineFallback}
            onRetryLoad={() => void refreshAll()}
          />
        )}

        {route.kind === "admin" && (
          <AdminUploadPage
            demoItem={SAMPLE_SKETCHUP_ITEM}
            onBack={() => navigate("/")}
            onOpenItem={(slug) => navigate(`/furniture/${encodeURIComponent(slug)}`)}
            onCatalogMutated={refreshAll}
          />
        )}

        {route.kind === "detail" && activeItem && (
          <DetailPage
            item={activeItem}
            materials={materials}
            finishes={finishes}
            workshop={workshop}
            onWorkshopChange={setWorkshop}
            onBack={() => navigate("/")}
          />
        )}

        {route.kind === "detail" && !activeItem && (
          <section className="rounded-2xl border border-wood-border bg-wood-surface p-8 text-center">
            <h1 className="text-xl font-bold text-wood-text">ไม่พบแบบเฟอร์นิเจอร์ที่ต้องการ</h1>
            <p className="mt-2 text-sm text-wood-muted">
              รายการนี้อาจถูกย้ายหรือปิดการเผยแพร่แล้ว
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
        Chang Mai · หน่วย mm/cm · แผ่นไม้มาตรฐานไทย 1220×2440 mm · ราคาวัสดุเป็นค่าประมาณการ (THB)
      </footer>
    </div>
  );
}

export default App;
