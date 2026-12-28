import { useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  Images,
  X,
  ZoomIn,
} from "lucide-react";
import type { AssetKind, FurnitureAsset } from "@chang-mai/shared";

interface BlueprintGalleryProps {
  assets: FurnitureAsset[];
  itemName: string;
}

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

export function BlueprintGallery({ assets, itemName }: BlueprintGalleryProps) {
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const sorted = [...assets]
    .filter((a) => a.kind !== "model_3d")
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const images = sorted.filter((a) => a.mimeType.startsWith("image/"));
  const pdfs = sorted.filter((a) => a.mimeType === "application/pdf");

  useEffect(() => {
    if (lightboxIdx === null) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setLightboxIdx(null);
      } else if (e.key === "ArrowLeft") {
        setLightboxIdx((prev) =>
          prev === null ? null : (prev - 1 + images.length) % images.length
        );
      } else if (e.key === "ArrowRight") {
        setLightboxIdx((prev) =>
          prev === null ? null : (prev + 1) % images.length
        );
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxIdx, images.length]);

  if (sorted.length === 0) return null;

  const activeImage = lightboxIdx !== null ? images[lightboxIdx] : undefined;

  return (
    <section className="rounded-2xl border border-wood-border bg-wood-surface p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-wood-text">
            <Images className="h-4.5 w-4.5 text-wood-accent" aria-hidden="true" />
            ภาพแปลนและรูปอ้างอิงจริง ({sorted.length})
          </h2>
          <p className="text-xs text-wood-muted">
            คลิกที่รูปภาพเพื่อขยายดูรายละเอียดมิติ หรือเปิดไฟล์แปลน PDF ในแท็บใหม่
          </p>
        </div>
      </div>

      {images.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {images.map((asset, idx) => (
            <button
              key={asset.id}
              type="button"
              onClick={() => setLightboxIdx(idx)}
              className="group flex flex-col overflow-hidden rounded-xl border border-wood-border bg-wood-bg/60 text-left transition hover:border-wood-accent/70 hover:shadow-xs"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-wood-bg">
                <img
                  src={asset.url}
                  alt={asset.title || itemName}
                  loading="lazy"
                  className="h-full w-full object-cover transition duration-200 group-hover:scale-[1.03]"
                />
                <span className="absolute top-2 left-2 rounded-full border border-wood-border bg-wood-surface/90 px-2 py-0.5 text-[10px] font-semibold text-wood-text">
                  {KIND_LABELS[asset.kind]}
                </span>
                <span className="no-print absolute right-2 bottom-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-white opacity-0 transition group-hover:opacity-100">
                  <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </div>
              <div className="p-2.5">
                <p className="truncate text-xs font-semibold text-wood-text">
                  {asset.title}
                </p>
                {asset.caption && (
                  <p className="mt-0.5 line-clamp-2 text-[11px] text-wood-muted">
                    {asset.caption}
                  </p>
                )}
              </div>
            </button>
          ))}
        </div>
      )}

      {pdfs.length > 0 && (
        <div className={`grid grid-cols-1 gap-2.5 sm:grid-cols-2 ${images.length > 0 ? "mt-3" : ""}`}>
          {pdfs.map((asset) => (
            <a
              key={asset.id}
              href={asset.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-3 rounded-xl border border-wood-border bg-wood-bg/60 p-3 transition hover:border-wood-accent/70 hover:bg-wood-soft/40"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-700">
                  <FileText className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-wood-text">
                    {asset.title}
                  </p>
                  <p className="text-[11px] text-wood-muted">
                    {KIND_LABELS[asset.kind]} · PDF · {formatFileSize(asset.sizeBytes)}
                  </p>
                </div>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-wood-border bg-wood-surface px-2.5 py-1 text-[11px] font-semibold text-wood-text">
                เปิด PDF
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </span>
            </a>
          ))}
        </div>
      )}

      {/* Lightbox */}
      {activeImage && lightboxIdx !== null && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={activeImage.title}
          onClick={() => setLightboxIdx(null)}
        >
          <div
            className="relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-wood-surface shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-wood-border px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-wood-text">
                  {activeImage.title}
                </p>
                <p className="text-[11px] text-wood-muted">
                  {KIND_LABELS[activeImage.kind]} · รูปที่ {lightboxIdx + 1} / {images.length}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <a
                  href={activeImage.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-wood-border bg-wood-bg px-2.5 py-1.5 text-xs font-medium text-wood-text hover:bg-wood-soft"
                >
                  เปิดภาพเต็ม
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
                <button
                  type="button"
                  onClick={() => setLightboxIdx(null)}
                  aria-label="ปิดหน้าต่างรูปภาพ"
                  className="rounded-lg border border-wood-border p-1.5 text-wood-muted hover:bg-wood-bg hover:text-wood-text"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="relative flex flex-1 items-center justify-center overflow-auto bg-[#1b1611] p-4">
              <img
                src={activeImage.url}
                alt={activeImage.title}
                className="max-h-[70vh] w-auto max-w-full rounded-lg object-contain"
              />
              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="รูปก่อนหน้า"
                    onClick={() =>
                      setLightboxIdx((lightboxIdx - 1 + images.length) % images.length)
                    }
                    className="absolute top-1/2 left-3 -translate-y-1/2 rounded-full bg-black/60 p-2 text-white hover:bg-black/80"
                  >
                    <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="รูปถัดไป"
                    onClick={() => setLightboxIdx((lightboxIdx + 1) % images.length)}
                    className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full bg-black/60 p-2 text-white hover:bg-black/80"
                  >
                    <ChevronRight className="h-5 w-5" aria-hidden="true" />
                  </button>
                </>
              )}
            </div>

            {activeImage.caption && (
              <div className="border-t border-wood-border px-4 py-2.5 text-xs text-wood-muted">
                {activeImage.caption}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
