import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type {
  ColorFinishOption,
  FinishType,
  MaterialOption,
  SvgColorPalette,
} from "@chang-mai/shared";
import {
  createFinish,
  createMaterial,
  deleteFinish,
  deleteMaterial,
  updateFinish,
  updateMaterial,
} from "../api/client";
import { formatThb } from "../lib/format";

interface MaterialsAdminTabProps {
  adminToken: string;
  materials: MaterialOption[];
  onMutated: () => Promise<void>;
  onError: (msg: string | null) => void;
  onNotice: (msg: string | null) => void;
}

export function MaterialsAdminTab({
  adminToken,
  materials,
  onMutated,
  onError,
  onNotice,
}: MaterialsAdminTabProps) {
  const [code, setCode] = useState("");
  const [nameTh, setNameTh] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [thicknessMm, setThicknessMm] = useState(18);
  const [priceMinThb, setPriceMinThb] = useState(850);
  const [priceMaxThb, setPriceMaxThb] = useState(1250);
  const [priceMultiplier, setPriceMultiplier] = useState(1.0);
  const [busy, setBusy] = useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim() || !nameTh.trim() || !nameEn.trim()) return;
    setBusy(true);
    onError(null);
    onNotice(null);
    try {
      await createMaterial(adminToken, {
        code: code.trim(),
        nameTh: nameTh.trim(),
        nameEn: nameEn.trim(),
        thicknessMm: Math.max(1, Math.round(thicknessMm)),
        sheetWidthMm: 1220,
        sheetHeightMm: 2440,
        priceMinThb: Math.max(0, Math.round(priceMinThb)),
        priceMaxThb: Math.max(Math.round(priceMinThb), Math.round(priceMaxThb)),
        priceMultiplier: Number(priceMultiplier) > 0 ? Number(priceMultiplier) : 1,
        isActive: true,
        sortOrder: materials.length,
      });
      setCode("");
      setNameTh("");
      setNameEn("");
      onNotice("เพิ่มประเภทไม้เรียบร้อยแล้ว");
      await onMutated();
    } catch (err) {
      onError(err instanceof Error ? err.message : "เพิ่มประเภทไม้ไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleActive(mat: MaterialOption) {
    setBusy(true);
    onError(null);
    try {
      await updateMaterial(adminToken, mat.id, { isActive: !mat.isActive });
      await onMutated();
    } catch (err) {
      onError(err instanceof Error ? err.message : "อัปเดตสถานะไม้ไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(mat: MaterialOption) {
    if (!window.confirm(`ยืนยันลบ "${mat.nameTh}" ?`)) return;
    setBusy(true);
    onError(null);
    try {
      await deleteMaterial(adminToken, mat.id);
      onNotice(`ลบ "${mat.nameTh}" แล้ว`);
      await onMutated();
    } catch (err) {
      onError(err instanceof Error ? err.message : "ลบประเภทไม้ไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <form
        onSubmit={(e) => void handleCreate(e)}
        className="space-y-3 rounded-2xl border border-wood-border bg-wood-surface p-4 sm:p-5"
      >
        <h2 className="text-sm font-bold text-wood-text">เพิ่มประเภทไม้ / วัสดุใหม่</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input
            type="text"
            required
            placeholder="code เช่น ash_18"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="rounded-lg border border-wood-border bg-wood-bg px-3 py-2 font-mono text-xs"
          />
          <input
            type="text"
            required
            placeholder="ชื่อไทย เช่น ไม้แอชประสาน"
            value={nameTh}
            onChange={(e) => setNameTh(e.target.value)}
            className="rounded-lg border border-wood-border bg-wood-bg px-3 py-2 text-xs"
          />
          <input
            type="text"
            required
            placeholder="ชื่ออังกฤษ เช่น Ash Board"
            value={nameEn}
            onChange={(e) => setNameEn(e.target.value)}
            className="rounded-lg border border-wood-border bg-wood-bg px-3 py-2 text-xs"
          />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <label className="text-xs">
            <span className="mb-1 block text-wood-muted">หนา (mm)</span>
            <input
              type="number"
              min={1}
              value={thicknessMm}
              onChange={(e) => setThicknessMm(Number(e.target.value))}
              className="w-full rounded-lg border border-wood-border bg-wood-bg px-2.5 py-1.5 text-xs"
            />
          </label>
          <label className="text-xs">
            <span className="mb-1 block text-wood-muted">ราคาต่ำสุด (THB)</span>
            <input
              type="number"
              min={0}
              value={priceMinThb}
              onChange={(e) => setPriceMinThb(Number(e.target.value))}
              className="w-full rounded-lg border border-wood-border bg-wood-bg px-2.5 py-1.5 text-xs"
            />
          </label>
          <label className="text-xs">
            <span className="mb-1 block text-wood-muted">ราคาสูงสุด (THB)</span>
            <input
              type="number"
              min={0}
              value={priceMaxThb}
              onChange={(e) => setPriceMaxThb(Number(e.target.value))}
              className="w-full rounded-lg border border-wood-border bg-wood-bg px-2.5 py-1.5 text-xs"
            />
          </label>
          <label className="text-xs">
            <span className="mb-1 block text-wood-muted">ตัวคูณราคา (×)</span>
            <input
              type="number"
              step={0.05}
              min={0.1}
              value={priceMultiplier}
              onChange={(e) => setPriceMultiplier(Number(e.target.value))}
              className="w-full rounded-lg border border-wood-border bg-wood-bg px-2.5 py-1.5 text-xs"
            />
          </label>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-xl bg-wood-accent px-4 py-2 text-xs font-semibold text-white hover:bg-wood-accent-dark disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            เพิ่มประเภทไม้
          </button>
        </div>
      </form>

      <div className="space-y-2 rounded-2xl border border-wood-border bg-wood-surface p-4">
        <h3 className="text-xs font-bold text-wood-muted">
          รายการไม้ในฐานข้อมูล ({materials.length})
        </h3>
        <div className="divide-y divide-wood-border/60">
          {materials.map((m) => (
            <div
              key={m.id}
              className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
            >
              <div>
                <p className="font-bold text-wood-text">
                  {m.nameTh}{" "}
                  <span className="font-mono text-[10px] font-normal text-wood-muted">
                    ({m.code})
                  </span>
                </p>
                <p className="text-[11px] text-wood-muted">
                  {m.thicknessMm}mm · {formatThb(m.priceMinThb)}–{formatThb(m.priceMaxThb)} บ./แผ่น ·{" "}
                  {m.priceMultiplier.toFixed(2)}×
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleToggleActive(m)}
                  className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold ${
                    m.isActive
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-wood-border bg-wood-bg text-wood-muted"
                  }`}
                >
                  {m.isActive ? "เปิดใช้งาน" : "ปิดไว้"}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleDelete(m)}
                  aria-label={`ลบ ${m.nameTh}`}
                  className="rounded-lg border border-wood-border p-1.5 text-rose-700 hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

interface FinishesAdminTabProps {
  adminToken: string;
  finishes: ColorFinishOption[];
  onMutated: () => Promise<void>;
  onError: (msg: string | null) => void;
  onNotice: (msg: string | null) => void;
}

function buildPaletteFromHex(hex: string): SvgColorPalette {
  return {
    top: hex,
    front: hex,
    side: hex,
    accent: hex,
    stroke: "#3b2c20",
  };
}

export function FinishesAdminTab({
  adminToken,
  finishes,
  onMutated,
  onError,
  onNotice,
}: FinishesAdminTabProps) {
  const [code, setCode] = useState("");
  const [nameTh, setNameTh] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [finishType, setFinishType] = useState<FinishType>("wood_stain");
  const [swatchHex, setSwatchHex] = useState("#a67b5b");
  const [extraMin, setExtraMin] = useState(150);
  const [extraMax, setExtraMax] = useState(300);
  const [busy, setBusy] = useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim() || !nameTh.trim() || !nameEn.trim()) return;
    setBusy(true);
    onError(null);
    onNotice(null);
    try {
      await createFinish(adminToken, {
        code: code.trim(),
        nameTh: nameTh.trim(),
        nameEn: nameEn.trim(),
        finishType,
        swatchHex,
        svgPalette: buildPaletteFromHex(swatchHex),
        extraCostMinThb: Math.max(0, Math.round(extraMin)),
        extraCostMaxThb: Math.max(Math.round(extraMin), Math.round(extraMax)),
        isActive: true,
        sortOrder: finishes.length,
      });
      setCode("");
      setNameTh("");
      setNameEn("");
      onNotice("เพิ่มสี/งานเคลือบเรียบร้อยแล้ว");
      await onMutated();
    } catch (err) {
      onError(err instanceof Error ? err.message : "เพิ่มสีไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleActive(fin: ColorFinishOption) {
    setBusy(true);
    onError(null);
    try {
      await updateFinish(adminToken, fin.id, { isActive: !fin.isActive });
      await onMutated();
    } catch (err) {
      onError(err instanceof Error ? err.message : "อัปเดตสถานะสีไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(fin: ColorFinishOption) {
    if (!window.confirm(`ยืนยันลบ "${fin.nameTh}" ?`)) return;
    setBusy(true);
    onError(null);
    try {
      await deleteFinish(adminToken, fin.id);
      onNotice(`ลบ "${fin.nameTh}" แล้ว`);
      await onMutated();
    } catch (err) {
      onError(err instanceof Error ? err.message : "ลบสีไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <form
        onSubmit={(e) => void handleCreate(e)}
        className="space-y-3 rounded-2xl border border-wood-border bg-wood-surface p-4 sm:p-5"
      >
        <h2 className="text-sm font-bold text-wood-text">เพิ่มสี / งานเคลือบผิวใหม่</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input
            type="text"
            required
            placeholder="code เช่น teak_warm"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="rounded-lg border border-wood-border bg-wood-bg px-3 py-2 font-mono text-xs"
          />
          <input
            type="text"
            required
            placeholder="ชื่อไทย เช่น น้ำตาลอบอุ่น"
            value={nameTh}
            onChange={(e) => setNameTh(e.target.value)}
            className="rounded-lg border border-wood-border bg-wood-bg px-3 py-2 text-xs"
          />
          <input
            type="text"
            required
            placeholder="ชื่ออังกฤษ เช่น Warm Brown"
            value={nameEn}
            onChange={(e) => setNameEn(e.target.value)}
            className="rounded-lg border border-wood-border bg-wood-bg px-3 py-2 text-xs"
          />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <label className="text-xs">
            <span className="mb-1 block text-wood-muted">ประเภทเคลือบ</span>
            <select
              value={finishType}
              onChange={(e) => setFinishType(e.target.value as FinishType)}
              className="w-full rounded-lg border border-wood-border bg-wood-bg px-2.5 py-1.5 text-xs"
            >
              <option value="clear_coat">เคลือบใส</option>
              <option value="wood_stain">ย้อมสีไม้</option>
              <option value="opaque_paint">สีทึบด้าน</option>
              <option value="melamine">เมลามีน</option>
              <option value="laminate">ปิดลามิเนต (กาวยางก่อนประกอบ)</option>
            </select>
          </label>
          <label className="text-xs">
            <span className="mb-1 block text-wood-muted">สีตัวอย่าง</span>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={swatchHex}
                onChange={(e) => setSwatchHex(e.target.value)}
                className="h-8 w-10 cursor-pointer rounded border border-wood-border bg-transparent"
              />
              <span className="font-mono text-[11px] text-wood-muted">{swatchHex}</span>
            </div>
          </label>
          <label className="text-xs">
            <span className="mb-1 block text-wood-muted">ค่าสีเพิ่ม Min (THB)</span>
            <input
              type="number"
              min={0}
              value={extraMin}
              onChange={(e) => setExtraMin(Number(e.target.value))}
              className="w-full rounded-lg border border-wood-border bg-wood-bg px-2.5 py-1.5 text-xs"
            />
          </label>
          <label className="text-xs">
            <span className="mb-1 block text-wood-muted">ค่าสีเพิ่ม Max (THB)</span>
            <input
              type="number"
              min={0}
              value={extraMax}
              onChange={(e) => setExtraMax(Number(e.target.value))}
              className="w-full rounded-lg border border-wood-border bg-wood-bg px-2.5 py-1.5 text-xs"
            />
          </label>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-xl bg-wood-accent px-4 py-2 text-xs font-semibold text-white hover:bg-wood-accent-dark disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            เพิ่มสี
          </button>
        </div>
      </form>

      <div className="space-y-2 rounded-2xl border border-wood-border bg-wood-surface p-4">
        <h3 className="text-xs font-bold text-wood-muted">
          รายการสีในฐานข้อมูล ({finishes.length})
        </h3>
        <div className="divide-y divide-wood-border/60">
          {finishes.map((f) => (
            <div
              key={f.id}
              className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
            >
              <div className="flex items-center gap-2.5">
                <span
                  className="h-6 w-6 rounded-full border border-black/15"
                  style={{ backgroundColor: f.swatchHex }}
                />
                <div>
                  <p className="font-bold text-wood-text">
                    {f.nameTh}{" "}
                    <span className="font-mono text-[10px] font-normal text-wood-muted">
                      ({f.code})
                    </span>
                  </p>
                  <p className="text-[11px] text-wood-muted">
                    {f.finishType} · ค่าสีเพิ่ม {formatThb(f.extraCostMinThb)}–
                    {formatThb(f.extraCostMaxThb)} บ.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleToggleActive(f)}
                  className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold ${
                    f.isActive
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-wood-border bg-wood-bg text-wood-muted"
                  }`}
                >
                  {f.isActive ? "เปิดใช้งาน" : "ปิดไว้"}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleDelete(f)}
                  aria-label={`ลบ ${f.nameTh}`}
                  className="rounded-lg border border-wood-border p-1.5 text-rose-700 hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
