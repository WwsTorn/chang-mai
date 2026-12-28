import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  FileUp,
  Lock,
  LogOut,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import type {
  ColorFinishOption,
  ComplexityLevel,
  FurnitureCategory,
  FurnitureItem,
  FurnitureStatus,
  MaterialOption,
  SkillTier,
  TierPlan,
} from "@chang-mai/shared";
import {
  clearAdminToken,
  createFurniture,
  deleteFurniture,
  listFinishes,
  listFurniture,
  listMaterials,
  loadAdminToken,
  saveAdminToken,
  updateFurniture,
  uploadFurnitureAsset,
  verifyAdminToken,
} from "../api/client";
import { AssetUploader } from "../components/AssetUploader";
import { FinishesAdminTab, MaterialsAdminTab } from "../components/MasterDataTabs";
import { importDesignFile } from "../lib/importer";

interface AdminUploadPageProps {
  demoItem: FurnitureItem;
  onBack: () => void;
  onOpenItem: (slug: string) => void;
  onCatalogMutated: () => Promise<void> | void;
}

type AdminTab = "manage" | "create" | "materials" | "finishes";

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function buildStarterTiers(): Record<SkillTier, TierPlan> {
  const makeTier = (
    tier: SkillTier,
    label: string,
    joineryMethod: string,
    finishMethod: string,
    minRecommendedWorkshop: TierPlan["minRecommendedWorkshop"],
    estimatedHours: number,
    overview: string
  ): TierPlan => ({
    tier,
    label,
    joineryMethod,
    finishMethod,
    minRecommendedWorkshop,
    estimatedHours,
    overview,
    cutList: [
      {
        id: "p-main",
        partName: "แผ่นหลัก (แก้ไขขนาดภายหลังได้)",
        material: "ไม้ยางพาราประสาน",
        widthMm: 400,
        lengthMm: 800,
        thicknessMm: 18,
        qty: 1,
        role: "panel",
      },
    ],
    shoppingList: [
      {
        id: "s-wood",
        name: "แผ่นไม้มาตรฐาน 1220×2440 mm",
        category: "wood",
        spec: "หนา 18 mm",
        qty: 1,
        unit: "แผ่น",
        priceMinThb: 750,
        priceMaxThb: 1450,
      },
    ],
    checklist: [
      {
        id: `${tier}-step-1`,
        phase: "prep",
        title: "ตรวจสอบแปลนและขนาดชิ้นงาน",
        detail: "ตรวจเช็กขนาดรวมและความหนาไม้จากแปลนจริงก่อนเริ่มตัด",
        highlightPartIds: ["p-main"],
      },
    ],
    workshopAdaptations: {
      drill_basic: {
        note: "แนะนำสั่งตัดไม้ตามขนาดจากร้านแล้วประกอบเองด้วยสว่าน",
      },
    },
  });

  return {
    beginner: makeTier(
      "beginner",
      "Beginner (เรียบง่าย)",
      "Butt Joint + กาวไม้ + สกรู",
      "แลคเกอร์ทาด้วยแปรง 2 รอบ",
      "drill_basic",
      3,
      "เน้นประกอบง่ายด้วยเครื่องมือพื้นฐาน"
    ),
    intermediate: makeTier(
      "intermediate",
      "Intermediate (ซ่อนจุดยึด)",
      "Pocket Hole + กาวไม้",
      "น้ำมันเคลือบไม้ 2 รอบ",
      "handheld_power",
      5,
      "ซ่อนหัวสกรูและเพิ่มความแข็งแรง"
    ),
    pro: makeTier(
      "pro",
      "Pro (งานช่างประณีต)",
      "เดือย / เซาะร่อง Dado",
      "ยูรีเทนพ่น 3 รอบ",
      "full_shop",
      8,
      "เน้นความละเอียดและอายุการใช้งานยาวนาน"
    ),
  };
}

export function AdminUploadPage({
  demoItem,
  onBack,
  onOpenItem,
  onCatalogMutated,
}: AdminUploadPageProps) {
  const [tokenInput, setTokenInput] = useState("");
  const [adminToken, setAdminToken] = useState<string>(() => loadAdminToken());
  const [authenticated, setAuthenticated] = useState(false);
  const [authChecking, setAuthChecking] = useState<boolean>(() => Boolean(loadAdminToken()));
  const [authError, setAuthError] = useState<string | null>(null);

  const [tab, setTab] = useState<AdminTab>("manage");
  const [items, setItems] = useState<FurnitureItem[]>([]);
  const [materials, setMaterials] = useState<MaterialOption[]>([]);
  const [finishes, setFinishes] = useState<ColorFinishOption[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [loadingItems, setLoadingItems] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [pageNotice, setPageNotice] = useState<string | null>(null);

  // Edit metadata state for selected item
  const [editNameTh, setEditNameTh] = useState("");
  const [editNameEn, setEditNameEn] = useState("");
  const [editCategory, setEditCategory] = useState<FurnitureCategory>("storage");
  const [editComplexity, setEditComplexity] = useState<ComplexityLevel>("low");
  const [editStatus, setEditStatus] = useState<FurnitureStatus>("published");
  const [editSummary, setEditSummary] = useState("");
  const [savingMeta, setSavingMeta] = useState(false);

  // Create form state
  const [newNameTh, setNewNameTh] = useState("");
  const [newNameEn, setNewNameEn] = useState("");
  const [newSlug, setNewSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [newCategory, setNewCategory] = useState<FurnitureCategory>("cabinet");
  const [newComplexity, setNewComplexity] = useState<ComplexityLevel>("medium");
  const [newStatus, setNewStatus] = useState<FurnitureStatus>("published");
  const [newWidthMm, setNewWidthMm] = useState(800);
  const [newDepthMm, setNewDepthMm] = useState(400);
  const [newHeightMm, setNewHeightMm] = useState(900);
  const [newSummary, setNewSummary] = useState("");
  const [newTags, setNewTags] = useState("แปลนจริง");
  const [importedTiers, setImportedTiers] = useState<Record<SkillTier, TierPlan> | null>(null);
  const [importedFileName, setImportedFileName] = useState<string | null>(null);
  const [initialFiles, setInitialFiles] = useState<File[]>([]);
  const [creating, setCreating] = useState(false);

  const selectedItem = items.find((i) => i.id === selectedId);

  const loadAllItems = useCallback(async (preferId?: string) => {
    setLoadingItems(true);
    setPageError(null);
    try {
      const [data, mats, fins] = await Promise.all([
        listFurniture(),
        listMaterials(),
        listFinishes(),
      ]);
      setItems(data);
      setMaterials(mats);
      setFinishes(fins);
      setSelectedId((prev) => {
        const candidate = preferId ?? prev;
        if (candidate && data.some((i) => i.id === candidate)) return candidate;
        return data[0]?.id ?? "";
      });
    } catch (err) {
      setPageError(
        err instanceof Error ? err.message : "โหลดรายการจากเซิร์ฟเวอร์ไม่สำเร็จ"
      );
    } finally {
      setLoadingItems(false);
    }
  }, []);

  useEffect(() => {
    if (!adminToken) {
      setAuthChecking(false);
      setAuthenticated(false);
      return;
    }
    let cancelled = false;
    setAuthChecking(true);
    verifyAdminToken(adminToken)
      .then((ok) => {
        if (cancelled) return;
        if (ok) {
          setAuthenticated(true);
          setAuthError(null);
          void loadAllItems();
        } else {
          clearAdminToken();
          setAdminToken("");
          setAuthenticated(false);
          setAuthError("Admin Token ไม่ถูกต้องหรือหมดอายุ");
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setAuthenticated(false);
        setAuthError(
          err instanceof Error
            ? `เชื่อมต่อ API ไม่ได้: ${err.message}`
            : "เชื่อมต่อ API ไม่สำเร็จ"
        );
      })
      .finally(() => {
        if (!cancelled) setAuthChecking(false);
      });
    return () => {
      cancelled = true;
    };
  }, [adminToken, loadAllItems]);

  useEffect(() => {
    if (!selectedItem) return;
    setEditNameTh(selectedItem.nameTh);
    setEditNameEn(selectedItem.nameEn);
    setEditCategory(selectedItem.category);
    setEditComplexity(selectedItem.complexity);
    setEditStatus(selectedItem.status ?? "published");
    setEditSummary(selectedItem.summary);
  }, [selectedItem]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = tokenInput.trim();
    if (!cleaned) return;
    setAuthError(null);
    setAuthChecking(true);
    try {
      const ok = await verifyAdminToken(cleaned);
      if (!ok) {
        setAuthError("Admin Token ไม่ถูกต้อง");
        return;
      }
      saveAdminToken(cleaned);
      setAdminToken(cleaned);
      setTokenInput("");
      setAuthenticated(true);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : "ตรวจสอบสิทธิ์กับ API ไม่สำเร็จ"
      );
    } finally {
      setAuthChecking(false);
    }
  }

  function handleLogout() {
    clearAdminToken();
    setAdminToken("");
    setAuthenticated(false);
    setItems([]);
    setSelectedId("");
  }

  async function handleSaveMeta(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedItem) return;
    setSavingMeta(true);
    setPageError(null);
    setPageNotice(null);
    try {
      await updateFurniture(adminToken, selectedItem.id, {
        nameTh: editNameTh.trim(),
        nameEn: editNameEn.trim(),
        category: editCategory,
        complexity: editComplexity,
        status: editStatus,
        summary: editSummary.trim(),
      });
      await loadAllItems(selectedItem.id);
      await onCatalogMutated();
      setPageNotice("บันทึกข้อมูลแบบเฟอร์นิเจอร์แล้ว");
    } catch (err) {
      setPageError(err instanceof Error ? err.message : "บันทึกข้อมูลไม่สำเร็จ");
    } finally {
      setSavingMeta(false);
    }
  }

  async function handleDeleteItem() {
    if (!selectedItem) return;
    if (
      !window.confirm(
        `ยืนยันลบ "${selectedItem.nameTh}" พร้อมไฟล์แปลนทั้งหมด (${selectedItem.assets?.length ?? 0} ไฟล์)?`
      )
    ) {
      return;
    }
    setPageError(null);
    setPageNotice(null);
    try {
      await deleteFurniture(adminToken, selectedItem.id);
      await loadAllItems();
      await onCatalogMutated();
      setPageNotice(`ลบ "${selectedItem.nameTh}" แล้ว`);
    } catch (err) {
      setPageError(err instanceof Error ? err.message : "ลบแบบไม่สำเร็จ");
    }
  }

  async function handleImportCutListForCreate(file: File | undefined) {
    if (!file) return;
    setPageError(null);
    try {
      const res = await importDesignFile(file, demoItem);
      setImportedTiers(res.item.tiers);
      setImportedFileName(file.name);
      if (!newNameEn.trim()) {
        setNewNameEn(res.item.nameEn);
        if (!slugTouched) setNewSlug(slugify(res.item.nameEn));
      }
      if (!newNameTh.trim()) setNewNameTh(res.item.nameTh);
      setNewWidthMm(res.item.overallSizeMm.widthMm);
      setNewDepthMm(res.item.overallSizeMm.depthMm);
      setNewHeightMm(res.item.overallSizeMm.heightMm);
      setPageNotice(`นำเข้าข้อมูล Cut List จาก ${file.name} พร้อมใช้งานแล้ว`);
    } catch (err) {
      setPageError(err instanceof Error ? err.message : "อ่านไฟล์ Cut List ไม่สำเร็จ");
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const finalSlug = slugify(newSlug || newNameEn || `item-${Date.now()}`);
    if (!newNameTh.trim() || !newNameEn.trim() || !finalSlug) {
      setPageError("กรุณากรอกชื่อภาษาไทย ชื่อภาษาอังกฤษ และ Slug ให้ครบถ้วน");
      return;
    }

    setCreating(true);
    setPageError(null);
    setPageNotice(null);
    try {
      const created = await createFurniture(adminToken, {
        slug: finalSlug,
        nameTh: newNameTh.trim(),
        nameEn: newNameEn.trim(),
        category: newCategory,
        complexity: newComplexity,
        defaultUnit: "mm",
        overallSizeMm: {
          widthMm: Math.max(1, Math.round(newWidthMm)),
          depthMm: Math.max(1, Math.round(newDepthMm)),
          heightMm: Math.max(1, Math.round(newHeightMm)),
        },
        summary: newSummary.trim() || `${newNameTh.trim()} (${newNameEn.trim()})`,
        tags: newTags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        status: newStatus,
        source: {
          kind: importedFileName ? "csv_import" : "catalog",
          originalFileName: importedFileName ?? undefined,
        },
        reviewMeta: {
          status: "draft",
          priceDisclaimer:
            "ราคาเป็นค่าประมาณการเบื้องต้น โปรดตรวจสอบราคาวัสดุจริงก่อนสั่งซื้อ",
        },
        tiers: importedTiers ?? buildStarterTiers(),
      });

      for (let i = 0; i < initialFiles.length; i++) {
        const f = initialFiles[i];
        await uploadFurnitureAsset(adminToken, created.id, {
          file: f,
          kind: i === 0 && f.type.startsWith("image/") ? "cover" : "blueprint_2d",
          title: f.name.replace(/\.[^.]+$/, ""),
          sortOrder: i,
        });
      }

      setNewNameTh("");
      setNewNameEn("");
      setNewSlug("");
      setSlugTouched(false);
      setNewSummary("");
      setImportedTiers(null);
      setImportedFileName(null);
      setInitialFiles([]);

      await loadAllItems(created.id);
      await onCatalogMutated();
      setTab("manage");
      setPageNotice(`สร้างแบบ "${created.nameTh}" เรียบร้อยแล้ว`);
    } catch (err) {
      setPageError(err instanceof Error ? err.message : "สร้างแบบเฟอร์นิเจอร์ไม่สำเร็จ");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-wood-muted hover:text-wood-text"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          กลับไปคลังแบบเฟอร์นิเจอร์
        </button>

        {authenticated && (
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-xl border border-wood-border bg-wood-surface px-3 py-1.5 text-xs font-semibold text-wood-muted hover:text-wood-text"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            ออกจากโหมด Admin
          </button>
        )}
      </div>

      <header className="rounded-2xl border border-wood-border bg-wood-surface p-5 sm:p-6">
        <h1 className="text-2xl font-bold text-wood-text">
          จัดการแบบเฟอร์นิเจอร์และอัปโหลดแปลน (Admin)
        </h1>
        <p className="mt-1.5 text-sm text-wood-muted">
          เชื่อมต่อฐานข้อมูล PostgreSQL และคลังไฟล์แปลนจริง (JPG / PNG / WebP / PDF / GLB)
        </p>
      </header>

      {!authenticated ? (
        <form
          onSubmit={(e) => void handleLogin(e)}
          className="mx-auto max-w-md space-y-4 rounded-2xl border border-wood-border bg-wood-surface p-6"
        >
          <div className="flex items-center gap-2 text-wood-text">
            <Lock className="h-5 w-5 text-wood-accent" aria-hidden="true" />
            <h2 className="text-base font-bold">ยืนยันตัวตน Admin</h2>
          </div>
          <p className="text-xs leading-relaxed text-wood-muted">
            กรอกค่า <span className="font-mono">ADMIN_TOKEN</span> ที่ตั้งไว้ในไฟล์{" "}
            <span className="font-mono">apps/api/.env</span> เพื่อเปิดสิทธิ์เพิ่ม/แก้ไขและอัปโหลดไฟล์
          </p>
          <input
            type="password"
            value={tokenInput}
            onChange={(e) => setTokenInput(e.target.value)}
            placeholder="ADMIN_TOKEN"
            className="w-full rounded-xl border border-wood-border bg-wood-bg px-3.5 py-2.5 text-sm text-wood-text focus:border-wood-accent focus:outline-none"
          />
          {authError && (
            <p className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-900">
              {authError}
            </p>
          )}
          <button
            type="submit"
            disabled={authChecking}
            className="w-full rounded-xl bg-wood-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-wood-accent-dark disabled:opacity-60"
          >
            {authChecking ? "กำลังตรวจสอบ..." : "เข้าสู่โหมด Admin"}
          </button>
        </form>
      ) : (
        <div className="space-y-4">
          {/* Tabs */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setTab("manage")}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition sm:text-sm ${
                tab === "manage"
                  ? "bg-wood-accent text-white"
                  : "border border-wood-border bg-wood-surface text-wood-text hover:bg-wood-soft"
              }`}
            >
              จัดการแบบ &amp; อัปโหลดแปลน ({items.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("create")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition sm:text-sm ${
                tab === "create"
                  ? "bg-wood-accent text-white"
                  : "border border-wood-border bg-wood-surface text-wood-text hover:bg-wood-soft"
              }`}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              สร้างแบบใหม่
            </button>
            <button
              type="button"
              onClick={() => setTab("materials")}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition sm:text-sm ${
                tab === "materials"
                  ? "bg-wood-accent text-white"
                  : "border border-wood-border bg-wood-surface text-wood-text hover:bg-wood-soft"
              }`}
            >
              ประเภทไม้ ({materials.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("finishes")}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition sm:text-sm ${
                tab === "finishes"
                  ? "bg-wood-accent text-white"
                  : "border border-wood-border bg-wood-surface text-wood-text hover:bg-wood-soft"
              }`}
            >
              สี/เคลือบผิว ({finishes.length})
            </button>
          </div>

          {pageError && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
              <span>{pageError}</span>
            </div>
          )}

          {pageNotice && (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>{pageNotice}</span>
            </div>
          )}

          {tab === "manage" && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-[280px_1fr]">
              {/* Item list */}
              <aside className="rounded-2xl border border-wood-border bg-wood-surface p-3">
                <h2 className="mb-2 px-1 text-xs font-bold text-wood-muted">
                  รายการในฐานข้อมูล
                </h2>
                {loadingItems ? (
                  <p className="px-2 py-4 text-xs text-wood-muted">กำลังโหลด...</p>
                ) : (
                  <ul className="space-y-1.5">
                    {items.map((item) => {
                      const active = item.id === selectedId;
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => setSelectedId(item.id)}
                            className={`w-full rounded-xl px-3 py-2 text-left transition ${
                              active
                                ? "bg-wood-accent text-white"
                                : "bg-wood-bg/70 text-wood-text hover:bg-wood-soft"
                            }`}
                          >
                            <p className="truncate text-xs font-bold">{item.nameTh}</p>
                            <p
                              className={`mt-0.5 truncate text-[10px] ${
                                active ? "text-white/85" : "text-wood-muted"
                              }`}
                            >
                              {item.status ?? "published"} · ไฟล์แปลน {item.assets?.length ?? 0}
                            </p>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </aside>

              {/* Selected item editor + asset uploader */}
              <div className="space-y-4">
                {selectedItem ? (
                  <>
                    <form
                      onSubmit={(e) => void handleSaveMeta(e)}
                      className="space-y-3 rounded-2xl border border-wood-border bg-wood-surface p-4 sm:p-5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h2 className="text-base font-bold text-wood-text">
                            {selectedItem.nameTh}
                          </h2>
                          <p className="font-mono text-[11px] text-wood-muted">
                            slug: {selectedItem.slug}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenItem(selectedItem.slug)}
                            className="inline-flex items-center gap-1 rounded-lg border border-wood-border bg-wood-bg px-2.5 py-1.5 text-xs font-semibold text-wood-text hover:bg-wood-soft"
                          >
                            เปิดดูหน้าจริง
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteItem()}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            ลบแบบ
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <label className="text-xs">
                          <span className="mb-1 block font-semibold text-wood-text">ชื่อภาษาไทย</span>
                          <input
                            type="text"
                            value={editNameTh}
                            onChange={(e) => setEditNameTh(e.target.value)}
                            className="w-full rounded-lg border border-wood-border bg-wood-bg px-3 py-2 text-xs text-wood-text focus:border-wood-accent focus:outline-none"
                          />
                        </label>
                        <label className="text-xs">
                          <span className="mb-1 block font-semibold text-wood-text">ชื่อภาษาอังกฤษ</span>
                          <input
                            type="text"
                            value={editNameEn}
                            onChange={(e) => setEditNameEn(e.target.value)}
                            className="w-full rounded-lg border border-wood-border bg-wood-bg px-3 py-2 text-xs text-wood-text focus:border-wood-accent focus:outline-none"
                          />
                        </label>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <label className="text-xs">
                          <span className="mb-1 block font-semibold text-wood-text">หมวดหมู่</span>
                          <select
                            value={editCategory}
                            onChange={(e) => setEditCategory(e.target.value as FurnitureCategory)}
                            className="w-full rounded-lg border border-wood-border bg-wood-bg px-3 py-2 text-xs text-wood-text focus:border-wood-accent focus:outline-none"
                          >
                            <option value="storage">ชั้นวางของ</option>
                            <option value="seating">ม้านั่ง</option>
                            <option value="desk">โต๊ะทำงาน</option>
                            <option value="cabinet">ตู้เก็บของ</option>
                          </select>
                        </label>
                        <label className="text-xs">
                          <span className="mb-1 block font-semibold text-wood-text">ความซับซ้อน</span>
                          <select
                            value={editComplexity}
                            onChange={(e) => setEditComplexity(e.target.value as ComplexityLevel)}
                            className="w-full rounded-lg border border-wood-border bg-wood-bg px-3 py-2 text-xs text-wood-text focus:border-wood-accent focus:outline-none"
                          >
                            <option value="low">ง่าย (low)</option>
                            <option value="medium">ปานกลาง (medium)</option>
                            <option value="high">ซับซ้อน (high)</option>
                          </select>
                        </label>
                        <label className="text-xs">
                          <span className="mb-1 block font-semibold text-wood-text">สถานะเผยแพร่</span>
                          <select
                            value={editStatus}
                            onChange={(e) => setEditStatus(e.target.value as FurnitureStatus)}
                            className="w-full rounded-lg border border-wood-border bg-wood-bg px-3 py-2 text-xs text-wood-text focus:border-wood-accent focus:outline-none"
                          >
                            <option value="published">เผยแพร่แล้ว (published)</option>
                            <option value="draft">ฉบับร่าง (draft)</option>
                            <option value="archived">จัดเก็บแล้ว (archived)</option>
                          </select>
                        </label>
                      </div>

                      <label className="block text-xs">
                        <span className="mb-1 block font-semibold text-wood-text">คำอธิบายสรุป</span>
                        <textarea
                          rows={2}
                          value={editSummary}
                          onChange={(e) => setEditSummary(e.target.value)}
                          className="w-full rounded-lg border border-wood-border bg-wood-bg px-3 py-2 text-xs text-wood-text focus:border-wood-accent focus:outline-none"
                        />
                      </label>

                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={savingMeta}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-wood-accent px-4 py-2 text-xs font-semibold text-white hover:bg-wood-accent-dark disabled:opacity-50"
                        >
                          <Save className="h-3.5 w-3.5" aria-hidden="true" />
                          {savingMeta ? "กำลังบันทึก..." : "บันทึกข้อมูล"}
                        </button>
                      </div>
                    </form>

                    <div className="rounded-2xl border border-wood-border bg-wood-surface p-4 sm:p-5">
                      <AssetUploader
                        furnitureId={selectedItem.id}
                        assets={selectedItem.assets ?? []}
                        finishes={finishes}
                        adminToken={adminToken}
                        onAssetsChanged={async () => {
                          await loadAllItems(selectedItem.id);
                          await onCatalogMutated();
                        }}
                      />
                    </div>
                  </>
                ) : (
                  <div className="rounded-2xl border border-dashed border-wood-border bg-wood-surface p-8 text-center text-sm text-wood-muted">
                    ยังไม่มีรายการในฐานข้อมูล กดแท็บ “สร้างแบบใหม่” เพื่อเพิ่มรายการแรก
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === "create" && (
            <form
              onSubmit={(e) => void handleCreate(e)}
              className="space-y-4 rounded-2xl border border-wood-border bg-wood-surface p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-wood-text">สร้างแบบเฟอร์นิเจอร์ใหม่</h2>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-wood-border bg-wood-bg px-3 py-1.5 text-xs font-semibold text-wood-text hover:bg-wood-soft">
                  <FileUp className="h-3.5 w-3.5 text-wood-accent" aria-hidden="true" />
                  {importedFileName
                    ? `นำเข้าแล้ว: ${importedFileName}`
                    : "นำเข้า Cut List (.csv / .json)"}
                  <input
                    type="file"
                    accept=".csv,.json"
                    className="hidden"
                    onChange={(e) => {
                      void handleImportCutListForCreate(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="text-xs">
                  <span className="mb-1 block font-semibold text-wood-text">ชื่อภาษาไทย *</span>
                  <input
                    type="text"
                    required
                    value={newNameTh}
                    onChange={(e) => setNewNameTh(e.target.value)}
                    placeholder="เช่น ตู้รองเท้าไม้สัก"
                    className="w-full rounded-lg border border-wood-border bg-wood-bg px-3 py-2 text-xs text-wood-text focus:border-wood-accent focus:outline-none"
                  />
                </label>
                <label className="text-xs">
                  <span className="mb-1 block font-semibold text-wood-text">ชื่อภาษาอังกฤษ *</span>
                  <input
                    type="text"
                    required
                    value={newNameEn}
                    onChange={(e) => {
                      setNewNameEn(e.target.value);
                      if (!slugTouched) setNewSlug(slugify(e.target.value));
                    }}
                    placeholder="e.g. Teak Shoe Cabinet"
                    className="w-full rounded-lg border border-wood-border bg-wood-bg px-3 py-2 text-xs text-wood-text focus:border-wood-accent focus:outline-none"
                  />
                </label>
                <label className="text-xs">
                  <span className="mb-1 block font-semibold text-wood-text">Slug *</span>
                  <input
                    type="text"
                    required
                    value={newSlug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setNewSlug(e.target.value);
                    }}
                    placeholder="teak-shoe-cabinet"
                    className="w-full rounded-lg border border-wood-border bg-wood-bg px-3 py-2 font-mono text-xs text-wood-text focus:border-wood-accent focus:outline-none"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="text-xs">
                  <span className="mb-1 block font-semibold text-wood-text">หมวดหมู่</span>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as FurnitureCategory)}
                    className="w-full rounded-lg border border-wood-border bg-wood-bg px-3 py-2 text-xs text-wood-text"
                  >
                    <option value="storage">ชั้นวางของ</option>
                    <option value="seating">ม้านั่ง</option>
                    <option value="desk">โต๊ะทำงาน</option>
                    <option value="cabinet">ตู้เก็บของ</option>
                  </select>
                </label>
                <label className="text-xs">
                  <span className="mb-1 block font-semibold text-wood-text">ความซับซ้อน</span>
                  <select
                    value={newComplexity}
                    onChange={(e) => setNewComplexity(e.target.value as ComplexityLevel)}
                    className="w-full rounded-lg border border-wood-border bg-wood-bg px-3 py-2 text-xs text-wood-text"
                  >
                    <option value="low">ง่าย (low)</option>
                    <option value="medium">ปานกลาง (medium)</option>
                    <option value="high">ซับซ้อน (high)</option>
                  </select>
                </label>
                <label className="text-xs">
                  <span className="mb-1 block font-semibold text-wood-text">สถานะ</span>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value as FurnitureStatus)}
                    className="w-full rounded-lg border border-wood-border bg-wood-bg px-3 py-2 text-xs text-wood-text"
                  >
                    <option value="published">เผยแพร่แล้ว (published)</option>
                    <option value="draft">ฉบับร่าง (draft)</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <label className="text-xs">
                  <span className="mb-1 block font-semibold text-wood-text">กว้าง (mm)</span>
                  <input
                    type="number"
                    min={1}
                    value={newWidthMm}
                    onChange={(e) => setNewWidthMm(Number(e.target.value))}
                    className="w-full rounded-lg border border-wood-border bg-wood-bg px-3 py-2 text-xs text-wood-text"
                  />
                </label>
                <label className="text-xs">
                  <span className="mb-1 block font-semibold text-wood-text">ลึก (mm)</span>
                  <input
                    type="number"
                    min={1}
                    value={newDepthMm}
                    onChange={(e) => setNewDepthMm(Number(e.target.value))}
                    className="w-full rounded-lg border border-wood-border bg-wood-bg px-3 py-2 text-xs text-wood-text"
                  />
                </label>
                <label className="text-xs">
                  <span className="mb-1 block font-semibold text-wood-text">สูง (mm)</span>
                  <input
                    type="number"
                    min={1}
                    value={newHeightMm}
                    onChange={(e) => setNewHeightMm(Number(e.target.value))}
                    className="w-full rounded-lg border border-wood-border bg-wood-bg px-3 py-2 text-xs text-wood-text"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="text-xs">
                  <span className="mb-1 block font-semibold text-wood-text">คำอธิบายสรุป</span>
                  <textarea
                    rows={2}
                    value={newSummary}
                    onChange={(e) => setNewSummary(e.target.value)}
                    placeholder="รายละเอียดเบื้องต้นของแบบเฟอร์นิเจอร์"
                    className="w-full rounded-lg border border-wood-border bg-wood-bg px-3 py-2 text-xs text-wood-text"
                  />
                </label>
                <label className="text-xs">
                  <span className="mb-1 block font-semibold text-wood-text">แท็ก (คั่นด้วยจุลภาค)</span>
                  <input
                    type="text"
                    value={newTags}
                    onChange={(e) => setNewTags(e.target.value)}
                    placeholder="แปลนจริง, ไม้ยางพารา"
                    className="w-full rounded-lg border border-wood-border bg-wood-bg px-3 py-2 text-xs text-wood-text"
                  />
                  <span className="mt-2 block font-semibold text-wood-text">
                    แนบภาพแปลนเริ่มต้น (เลือกได้หลายไฟล์)
                  </span>
                  <input
                    type="file"
                    multiple
                    accept=".jpg,.jpeg,.png,.webp,.pdf"
                    onChange={(e) => setInitialFiles(Array.from(e.target.files ?? []))}
                    className="mt-1 block w-full text-[11px] text-wood-muted file:mr-2 file:rounded-lg file:border-0 file:bg-wood-soft file:px-2.5 file:py-1 file:text-[11px] file:font-semibold file:text-wood-accent-dark"
                  />
                </label>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-wood-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-wood-accent-dark disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  {creating ? "กำลังสร้างแบบ..." : "บันทึกแบบเฟอร์นิเจอร์"}
                </button>
              </div>
            </form>
          )}

          {tab === "materials" && (
            <MaterialsAdminTab
              adminToken={adminToken}
              materials={materials}
              onMutated={async () => {
                await loadAllItems();
                await onCatalogMutated();
              }}
              onError={setPageError}
              onNotice={setPageNotice}
            />
          )}

          {tab === "finishes" && (
            <FinishesAdminTab
              adminToken={adminToken}
              finishes={finishes}
              onMutated={async () => {
                await loadAllItems();
                await onCatalogMutated();
              }}
              onError={setPageError}
              onNotice={setPageNotice}
            />
          )}
        </div>
      )}
    </div>
  );
}
