import { useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Box,
  CheckCircle2,
  FileText,
  ImagePlus,
  Star,
  Trash2,
  Upload,
} from "lucide-react";
import type { AssetKind, ColorFinishOption, FurnitureAsset } from "@chang-mai/shared";
import {
  deleteFurnitureAsset,
  updateFurnitureAsset,
  uploadFurnitureAsset,
} from "../api/client";

interface AssetUploaderProps {
  furnitureId: string;
  assets: FurnitureAsset[];
  finishes?: ColorFinishOption[];
  adminToken: string;
  onAssetsChanged: () => Promise<void> | void;
}

const KIND_OPTIONS: Array<{ value: AssetKind; label: string }> = [
  { value: "cover", label: "ภาพปก (Cover)" },
  { value: "blueprint_2d", label: "แปลน 2D (Blueprint)" },
  { value: "assembly_diagram", label: "ภาพประกอบ (Assembly)" },
  { value: "photo", label: "ภาพถ่ายจริง (Photo)" },
  { value: "model_3d", label: "โมเดล 3D (.glb)" },
];

const KIND_LABELS: Record<AssetKind, string> = {
  cover: "ภาพปก",
  blueprint_2d: "แปลน 2D",
  assembly_diagram: "ภาพประกอบ",
  photo: "ภาพถ่ายจริง",
  model_3d: "โมเดล 3D (.glb)",
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function AssetUploader({
  furnitureId,
  assets,
  finishes = [],
  adminToken,
  onAssetsChanged,
}: AssetUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [kind, setKind] = useState<AssetKind>("blueprint_2d");
  const [finishId, setFinishId] = useState<string>("");
  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const sortedAssets = [...assets].sort((a, b) => a.sortOrder - b.sortOrder);

  function pickFile(file: File | undefined) {
    if (!file) return;
    setSelectedFile(file);
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^.]+$/, ""));
    }
    setError(null);
    setNotice(null);
  }

  async function handleUpload() {
    if (!selectedFile) {
      setError("กรุณาเลือกไฟล์ภาพแปลนหรือ PDF ก่อนอัปโหลด");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await uploadFurnitureAsset(adminToken, furnitureId, {
        file: selectedFile,
        kind,
        title: title.trim() || selectedFile.name,
        caption: caption.trim() || undefined,
        sortOrder: kind === "cover" ? 0 : sortedAssets.length,
        finishId: finishId || null,
      });
      setSelectedFile(null);
      setTitle("");
      setCaption("");
      setFinishId("");
      if (inputRef.current) inputRef.current.value = "";
      setNotice("อัปโหลดไฟล์แปลนเรียบร้อยแล้ว");
      await onAssetsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "อัปโหลดไฟล์ไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }

  async function handleSetCover(asset: FurnitureAsset) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await updateFurnitureAsset(adminToken, furnitureId, asset.id, {
        kind: "cover",
        sortOrder: 0,
      });
      setNotice(`ตั้ง "${asset.title}" เป็นภาพปกแล้ว`);
      await onAssetsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "อัปเดตภาพปกไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }

  async function handleSwapOrder(index: number, delta: -1 | 1) {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= sortedAssets.length) return;
    const current = sortedAssets[index];
    const target = sortedAssets[targetIdx];

    setBusy(true);
    setError(null);
    try {
      await Promise.all([
        updateFurnitureAsset(adminToken, furnitureId, current.id, {
          sortOrder: targetIdx,
        }),
        updateFurnitureAsset(adminToken, furnitureId, target.id, {
          sortOrder: index,
        }),
      ]);
      await onAssetsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "สลับลำดับไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(asset: FurnitureAsset) {
    if (!window.confirm(`ยืนยันการลบ "${asset.title}" ?`)) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await deleteFurnitureAsset(adminToken, furnitureId, asset.id);
      setNotice(`ลบ "${asset.title}" เรียบร้อยแล้ว`);
      await onAssetsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "ลบไฟล์ไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-wood-border bg-wood-bg/60 p-4">
        <h3 className="flex items-center gap-2 text-sm font-bold text-wood-text">
          <ImagePlus className="h-4 w-4 text-wood-accent" aria-hidden="true" />
          อัปโหลดภาพแปลน / 3D (JPG, PNG, WebP ≤ 10MB, PDF ≤ 20MB, GLB ≤ 25MB)
        </h3>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            pickFile(e.dataTransfer.files?.[0]);
          }}
          onClick={() => inputRef.current?.click()}
          className={`mt-3 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-6 text-center transition ${
            dragging
              ? "border-wood-accent bg-wood-soft/70"
              : "border-wood-border bg-wood-surface hover:border-wood-accent/60"
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".jpg,.jpeg,.png,.webp,.pdf,.glb"
            className="hidden"
            onChange={(e) => pickFile(e.target.files?.[0])}
          />
          <Upload className="h-6 w-6 text-wood-accent" aria-hidden="true" />
          <p className="mt-2 text-xs font-semibold text-wood-text">
            {selectedFile
              ? `${selectedFile.name} (${formatFileSize(selectedFile.size)})`
              : "ลากไฟล์มาวาง หรือคลิกเพื่อเลือกไฟล์ภาพแปลน / PDF"}
          </p>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block text-xs">
            <span className="mb-1 block font-semibold text-wood-text">ประเภทไฟล์</span>
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as AssetKind)}
              className="w-full rounded-lg border border-wood-border bg-wood-surface px-2.5 py-2 text-xs text-wood-text focus:border-wood-accent focus:outline-none"
            >
              {KIND_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs">
            <span className="mb-1 block font-semibold text-wood-text">สีที่เกี่ยวข้อง (ถ้ามี)</span>
            <select
              value={finishId}
              onChange={(e) => setFinishId(e.target.value)}
              className="w-full rounded-lg border border-wood-border bg-wood-surface px-2.5 py-2 text-xs text-wood-text focus:border-wood-accent focus:outline-none"
            >
              <option value="">ไม่ระบุสี</option>
              {finishes.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.nameTh}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs">
            <span className="mb-1 block font-semibold text-wood-text">ชื่อรูป / หัวข้อ</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="เช่น แปลนด้านหน้า 1:10"
              className="w-full rounded-lg border border-wood-border bg-wood-surface px-2.5 py-2 text-xs text-wood-text focus:border-wood-accent focus:outline-none"
            />
          </label>

          <label className="block text-xs">
            <span className="mb-1 block font-semibold text-wood-text">คำอธิบายเพิ่มเติม</span>
            <input
              type="text"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="ไม่บังคับ"
              className="w-full rounded-lg border border-wood-border bg-wood-surface px-2.5 py-2 text-xs text-wood-text focus:border-wood-accent focus:outline-none"
            />
          </label>
        </div>

        <div className="mt-3 flex justify-end">
          <button
            type="button"
            disabled={busy || !selectedFile}
            onClick={() => void handleUpload()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-wood-accent px-4 py-2 text-xs font-semibold text-white transition hover:bg-wood-accent-dark disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            {busy ? "กำลังดำเนินการ..." : "อัปโหลดไฟล์"}
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2.5 text-xs text-rose-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-900">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      {/* Existing Assets List */}
      <div className="space-y-2">
        <h4 className="text-xs font-bold text-wood-text">
          ไฟล์ที่แนบไว้ ({sortedAssets.length})
        </h4>
        {sortedAssets.length === 0 ? (
          <p className="rounded-xl border border-dashed border-wood-border bg-wood-surface p-4 text-center text-xs text-wood-muted">
            ยังไม่มีภาพแปลนหรือภาพปกสำหรับแบบนี้
          </p>
        ) : (
          <ul className="space-y-2">
            {sortedAssets.map((asset, idx) => (
              <li
                key={asset.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-wood-border bg-wood-surface p-2.5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  {asset.mimeType.startsWith("image/") ? (
                    <img
                      src={asset.url}
                      alt={asset.title}
                      className="h-12 w-16 shrink-0 rounded-lg border border-wood-border object-cover"
                    />
                  ) : asset.kind === "model_3d" || asset.mimeType === "model/gltf-binary" ? (
                    <span className="flex h-12 w-16 shrink-0 items-center justify-center rounded-lg border border-wood-border bg-amber-50 text-amber-800">
                      <Box className="h-5 w-5" aria-hidden="true" />
                    </span>
                  ) : (
                    <span className="flex h-12 w-16 shrink-0 items-center justify-center rounded-lg border border-wood-border bg-rose-50 text-rose-700">
                      <FileText className="h-5 w-5" aria-hidden="true" />
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-wood-text">
                      {asset.title}
                    </p>
                    <p className="text-[11px] text-wood-muted">
                      {KIND_LABELS[asset.kind]} · {formatFileSize(asset.sizeBytes)}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {asset.mimeType.startsWith("image/") && asset.kind !== "cover" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSetCover(asset)}
                      title="ตั้งเป็นภาพปก"
                      className="inline-flex items-center gap-1 rounded-lg border border-wood-border bg-wood-bg px-2 py-1.5 text-[11px] font-medium text-wood-text hover:bg-wood-soft disabled:opacity-50"
                    >
                      <Star className="h-3 w-3 text-amber-600" aria-hidden="true" />
                      ตั้งปก
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy || idx === 0}
                    onClick={() => void handleSwapOrder(idx, -1)}
                    aria-label="เลื่อนขึ้น"
                    className="rounded-lg border border-wood-border bg-wood-bg p-1.5 text-wood-muted hover:bg-wood-soft disabled:opacity-40"
                  >
                    <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={busy || idx === sortedAssets.length - 1}
                    onClick={() => void handleSwapOrder(idx, 1)}
                    aria-label="เลื่อนลง"
                    className="rounded-lg border border-wood-border bg-wood-bg p-1.5 text-wood-muted hover:bg-wood-soft disabled:opacity-40"
                  >
                    <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleDelete(asset)}
                    aria-label={`ลบ ${asset.title}`}
                    className="rounded-lg border border-wood-border bg-wood-bg p-1.5 text-rose-700 hover:border-rose-300 hover:bg-rose-50 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
