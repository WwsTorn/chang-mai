import { useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Download,
  FileCode2,
  FileSpreadsheet,
  FileUp,
  Sparkles,
} from "lucide-react";
import type { FurnitureItem } from "../types/furniture";
import { importDesignFile } from "../lib/importer";

interface ImportPageProps {
  demoItem: FurnitureItem;
  onBack: () => void;
  onImportSuccess: (item: FurnitureItem, warnings: string[]) => void;
}

const SAMPLE_CSV = `partName,material,width_mm,length_mm,thickness_mm,qty,notes
แผ่นบน (Top Panel),ไม้ยางพาราประสาน,450,900,20,1,ขัดมุมด้านหน้า
แผ่นข้าง (Side Panel),ไม้ยางพาราประสาน,450,720,20,2,ซ้าย-ขวา
แผ่นล่าง (Bottom Panel),ไม้อัดยาง,430,860,15,1,
ชั้นกลาง (Shelf),ไม้อัดยาง,410,860,15,1,ปรับระดับได้
แผ่นหลัง (Back Panel),ไม้อัดยาง,700,880,6,1,ตอกปิดด้านหลัง
`;

function downloadSampleCsv() {
  const blob = new Blob([`\uFEFF${SAMPLE_CSV}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "sketchup-cutlist-sample.csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function ImportPage({ demoItem, onBack, onImportSuccess }: ImportPageProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);

  async function processFile(file: File) {
    setError(null);
    setWarnings([]);
    setLoading(true);
    try {
      const result = await importDesignFile(file, demoItem);
      setWarnings(result.warnings);
      onImportSuccess(result.item, result.warnings);
    } catch (err) {
      setError(err instanceof Error ? err.message : "ไม่สามารถอ่านไฟล์นี้ได้");
    } finally {
      setLoading(false);
    }
  }

  function handleLoadDemo() {
    const demoWithSource: FurnitureItem = {
      ...demoItem,
      source: {
        kind: "sketchup_demo",
        originalFileName: "sample-cabinet.skp",
      },
    };
    const demoWarnings = [
      "กำลังเปิดข้อมูลวิเคราะห์จำลองสำหรับไฟล์ SketchUp (.skp) เพื่อทดลองดู Cut Layout และคู่มือประกอบครบชุด",
    ];
    setWarnings(demoWarnings);
    onImportSuccess(demoWithSource, demoWarnings);
  }

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-wood-muted hover:text-wood-text"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        กลับไปหน้าแคตตาล็อก
      </button>

      <header className="rounded-2xl border border-wood-border bg-wood-surface p-5 sm:p-7">
        <h1 className="text-2xl font-bold text-wood-text">
          วางไฟล์ SketchUp หรือ Cut List (.csv / .json)
        </h1>
        <p className="mt-2 text-sm text-wood-muted">
          ระบบจะคำนวณรายการตัดไม้, จัดเรียงแผ่นไม้มาตรฐานไทย 1220×2440 mm และสร้างคู่มือประกอบพร้อมภาพ SVG ให้อัตโนมัติบนเบราว์เซอร์
        </p>
      </header>

      {/* Drop Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const file = e.dataTransfer.files?.[0];
          if (file) void processFile(file);
        }}
        onClick={() => inputRef.current?.click()}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-12 text-center transition ${
          dragging
            ? "border-wood-accent bg-wood-soft/70"
            : "border-wood-border bg-wood-surface hover:border-wood-accent/70 hover:bg-wood-soft/30"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".skp,.csv,.json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void processFile(file);
            e.target.value = "";
          }}
        />
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-wood-soft text-wood-accent">
          <FileUp className="h-7 w-7" aria-hidden="true" />
        </div>
        <p className="mt-4 text-base font-semibold text-wood-text">
          {loading ? "กำลังวิเคราะห์ไฟล์..." : "ลากไฟล์มาวางที่นี่ หรือคลิกเพื่อเลือกไฟล์"}
        </p>
        <p className="mt-1 text-xs text-wood-muted">
          รองรับ <span className="font-mono">.skp</span> (โหมดวิเคราะห์จำลอง),{" "}
          <span className="font-mono">.csv</span> และ <span className="font-mono">.json</span>
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {warnings.length > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
          <p className="font-semibold">หมายเหตุการนำเข้า</p>
          <ul className="mt-1 list-inside list-disc space-y-1">
            {warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Quick Test Actions */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-wood-border bg-wood-surface p-5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-wood-text">
            <Sparkles className="h-4 w-4 text-wood-accent" aria-hidden="true" />
            ยังไม่มีไฟล์? ทดลองด้วยตู้เก็บของตัวอย่าง
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-wood-muted">
            เปิดผลวิเคราะห์จำลองของ <strong>{demoItem.nameTh}</strong> เพื่อลองสลับ Skill Tier,
            ฟิลเตอร์เครื่องมือ และดูแผนตัดไม้ 1220×2440 mm
          </p>
          <button
            type="button"
            onClick={handleLoadDemo}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-wood-accent px-4 py-2 text-sm font-semibold text-white hover:bg-wood-accent-dark"
          >
            ทดลองวิเคราะห์ .skp ตัวอย่าง
          </button>
        </div>

        <div className="rounded-2xl border border-wood-border bg-wood-surface p-5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-wood-text">
            <FileSpreadsheet className="h-4 w-4 text-wood-accent" aria-hidden="true" />
            ตัวอย่างไฟล์ CSV จาก SketchUp
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-wood-muted">
            รองรับหัวตารางภาษาไทยและอังกฤษ (เช่น <span className="font-mono">partName, material, width_mm, length_mm, thickness_mm, qty</span>) หากใช้หน่วย <span className="font-mono">cm</span> ระบบจะแปลงเป็น <span className="font-mono">mm</span> ให้อัตโนมัติ
          </p>
          <button
            type="button"
            onClick={downloadSampleCsv}
            className="mt-4 inline-flex items-center gap-2 rounded-xl border border-wood-border bg-wood-bg px-4 py-2 text-sm font-semibold text-wood-text hover:bg-wood-soft"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            ดาวน์โหลด CSV ตัวอย่าง
          </button>
        </div>
      </section>

      {/* SketchUp note */}
      <section className="rounded-2xl border border-wood-border bg-wood-soft/50 p-4 text-xs leading-relaxed text-wood-muted">
        <p className="flex items-center gap-1.5 font-semibold text-wood-text">
          <FileCode2 className="h-4 w-4 text-wood-accent" aria-hidden="true" />
          ทำไมไฟล์ .skp ถึงใช้โหมดจำลองในเวอร์ชัน MVP?
        </p>
        <p className="mt-1">
          ไฟล์ <strong>.skp</strong> เป็นรูปแบบ binary เฉพาะของ Trimble ที่ไม่สามารถอ่านตรงในเบราว์เซอร์ได้โดยไม่ต้องพึ่ง backend/SDK
          จึงแนะนำใช้ปลั๊กอินเช่น <em>OpenCutList</em> ใน SketchUp แล้ว Export เป็นไฟล์ <strong>.csv</strong> หรือ <strong>.json</strong> มาวางที่นี่เพื่อคำนวณขนาดจริง
        </p>
      </section>
    </div>
  );
}
