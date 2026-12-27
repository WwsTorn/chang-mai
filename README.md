# Chang Mai — Thai Woodwork Catalog & SketchUp Prep Guide (MVP)

เว็บแอปพลิเคชันสำหรับเลือกแบบเฟอร์นิเจอร์ไม้ หรือวางไฟล์ Cut List จาก SketchUp เพื่อสร้าง **รายการตัดไม้ (Cut List)**, **แผนผังตัดแผ่นไม้มาตรฐานไทย (`1220×2440 mm`) แบบ SVG**, **รายการซื้อวัสดุพร้อมงบประมาณประมาณการ (THB)** และ **คู่มือประกอบพร้อมภาพ SVG** ครบจบในหน้าเดียว

## ฟีเจอร์หลัก

- **Catalog & Filters (`/#/`)**
  - แบบเฟอร์นิเจอร์ต้นแบบ 3 รายการ (`wall-shelf`, `wood-bench`, `desk-with-drawer`) พร้อมรายการไฟล์ที่คุณนำเข้าล่าสุด
  - ค้นหา กรองตามหมวดหมู่ (`storage`, `seating`, `desk`, `cabinet`) และความซับซ้อน (`low`, `medium`, `high`)
- **แยก `Skill Tier` อิสระจาก `My Workshop`**
  - `Skill Tier` (3 ระดับ): `beginner`, `intermediate`, `pro`
  - `My Workshop` (4 กลุ่ม): `none`, `drill_basic`, `handheld_power`, `full_shop`
  - ประเมินความเข้ากันได้ของเครื่องมือ พร้อมคำแนะนำปรับขั้นตอนและทางเลือกทดแทน (เช่น แนะนำสั่งตัดจากร้านไม้)
- **SketchUp / Cut List Import (`/#/import`)**
  - อ่านไฟล์ **`.csv`** (รองรับหัวตารางไทย/อังกฤษ และแปลงหน่วย `cm → mm` อัตโนมัติ) และ **`.json`** บนเบราว์เซอร์โดยตรง
  - รองรับไฟล์ **`.skp`** แบบโหมดวิเคราะห์จำลอง (`sample-cabinet.json`) เนื่องจาก `.skp` เป็น binary เฉพาะของ Trimble (แนะนำ Export ผ่านปลั๊กอินเช่น *OpenCutList* เป็น `.csv` / `.json`)
  - มีปุ่มโหลดตู้ตัวอย่างและดาวน์โหลดไฟล์ CSV ตัวอย่างสำหรับทดลองใช้งานได้ทันที
- **2D Sheet Cut Layout SVG (`1220×2440 mm`)**
  - จัดวางชิ้นไม้แบบ Shelf Packing (First-Fit Decreasing Height) แยกตามชนิดและความหนาไม้
  - เผื่อระยะใบเลื่อย (`kerf`) ค่าเริ่มต้น `3 mm`, รองรับการหมุนชิ้นไม้ 90°, แสดง % ใช้พื้นที่/เศษไม้ และแจ้งเตือนชิ้นที่ใหญ่กว่าแผ่นมาตรฐาน
  - คลิก/ชี้เพื่อดูรายละเอียดและไฮไลต์ข้ามกับตาราง Cut List
- **Assembly Diagram SVG & Actionable Tabs**
  - ภาพประกอบโครงสร้าง SVG ตามหมวดเฟอร์นิเจอร์ ไฮไลต์ชิ้นส่วนตามขั้นตอน Checklist ที่เลือก
  - แท็บ **Cut List / ซื้อวัสดุ / ขั้นตอนประกอบ** พร้อมสลับหน่วย `mm` / `cm`
  - คัดลอกแผนงานเป็น Markdown, ดาวน์โหลด `.csv` / `.txt` และพิมพ์ขนาด A4 ได้สะดวก (`window.print()`)
- **Routing & Persistence**
  - ใช้ Hash Routing (`/#/`, `/#/import`, `/#/furniture/:slug`)
  - บันทึก `WorkshopLevel` และรายการไฟล์นำเข้าล่าสุด (สูงสุด 10 รายการ) ใน `localStorage`

## Tech Stack

- **Frontend:** React 19, TypeScript 5.8, Vite 6
- **Styling:** Tailwind CSS v4 (`@tailwindcss/vite`)
- **Icons:** Lucide React
- **Data:** Static JSON (Node.js LTS, รองรับ Windows / macOS / Linux)

## การติดตั้งและคำสั่งใช้งาน

```bash
npm install
```

| คำสั่ง | คำอธิบาย |
| :--- | :--- |
| `npm run dev` | เปิด Vite dev server สำหรับพัฒนาและทดสอบ |
| `npm run build` | build ไฟล์สำหรับ production (`dist/`) |
| `npm run preview` | ทดลองเปิดผลลัพธ์จาก `dist/` |
| `npm run typecheck` | ตรวจสอบ TypeScript (`tsc --noEmit`) |
| `npm run verify` | ตรวจ JSON ข้อมูลทั้งหมด + `tsc --noEmit` + `vite build` |
| `npm run verify:data` | ตรวจ schema ของ `src/data/furniture/*.json` เท่านั้น |

> **หมายเหตุสำหรับ Windows PowerShell:** หากขึ้นข้อความว่ารัน `npm.ps1` ไม่ได้เพราะ ExecutionPolicy ให้เรียกใช้ `npm.cmd` แทน (เช่น `npm.cmd run dev`, `npm.cmd run verify`)

## โครงสร้างโปรเจกต์

```text
chang-mai/
├── scripts/
│   └── verify.mjs            # ตรวจข้อมูล JSON, TypeScript และ build
├── src/
│   ├── components/
│   │   ├── ActionableTabs.tsx      # Cut List / ซื้อวัสดุ / Checklist + export/print
│   │   ├── AssemblyDiagramSvg.tsx  # ภาพประกอบโครงสร้าง SVG ตามหมวด
│   │   ├── CutLayoutSvg.tsx        # แผนผังตัดแผ่น 1220×2440 mm SVG
│   │   └── WorkshopFilter.tsx      # ตัวเลือกเครื่องมือ 4 กลุ่ม
│   ├── data/
│   │   ├── index.ts                # ตัวโหลดรายการแคตตาล็อกและ sample demo
│   │   └── furniture/              # ข้อมูล JSON ต้นแบบ (3+1 รายการ)
│   ├── lib/
│   │   ├── cutLayout.ts            # อัลกอริทึม Shelf Packing
│   │   ├── format.ts               # จัดรูปแบบหน่วย/ราคา THB และ export CSV/Markdown
│   │   ├── importer.ts             # ตัวอ่านไฟล์ .csv / .json / .skp (demo)
│   │   └── workshop.ts             # ข้อมูลและตัวประเมินความเข้ากันได้ของเครื่องมือ
│   ├── pages/
│   │   ├── CatalogPage.tsx         # หน้าแคตตาล็อก
│   │   ├── DetailPage.tsx          # หน้ารายละเอียดแบบและคู่มือ
│   │   └── ImportPage.tsx          # หน้าวางไฟล์ SketchUp / CSV / JSON
│   ├── types/
│   │   └── furniture.ts            # Shared schema สำหรับ Catalog และ Import
│   ├── App.tsx                     # Hash Routing + localStorage persistence
│   ├── index.css                   # ธีมสีไม้และสไตล์ Print A4
│   └── main.tsx
├── package.json
├── tsconfig.json
└── vite.config.ts
```

## ข้อจำกัดและหมายเหตุ (MVP)

- **ไฟล์ `.skp`:** ไม่มีการ parse binary `.skp` โดยตรงบนเบราว์เซอร์ ระบบจะเปิดผลวิเคราะห์จำลอง (`sample-cabinet.json`) แทน หากต้องการคำนวณจากขนาดจริง ให้ Export เป็น `.csv` หรือ `.json` จาก SketchUp
- **ราคาวัสดุ (THB):** ตัวเลขในรายการซื้อวัสดุเป็นค่าประมาณการเบื้องต้น (`reviewMeta.status: "draft"`) ควรตรวจสอบราคาจริงกับร้านค้าไม้ในพื้นที่ก่อนสั่งซื้อ

