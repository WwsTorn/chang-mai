# Thai Woodwork Catalog & SketchUp Prep Guide (MVP)

## 1. Overview & Rules
- เป้าหมาย MVP: Catalog + หน้าวางไฟล์ SketchUp (`.skp` demo / `.csv` / `.json`) -> Cut List, แผนตัดแผ่นไม้ SVG (`1220×2440mm`), และคู่มือประกอบ SVG
- Stack: Vite + React 19 + TypeScript + Tailwind CSS v4 + Static JSON (Node.js LTS, รองรับ Windows/Mac/Linux)
- บริบทไทย: หน่วย `mm`/`cm`, วัสดุไทย, ราคาประมาณการ `THB` (`reviewMeta.status: "draft"`)
- กติกา: ไม่มี `.agents/rules/*.md` หรือ MCP; หลังจบ Milestone ให้ prune ไฟล์นี้และเตือน `/compact` + `/usage`
- คำสั่ง: `npm run dev` | `npm run verify` | `npm run verify:data`

## 2. Current State
- Done: MVP ครบ Phase 1–4 (Foundation, Data/Logic, UI/SVG Manuals, Mobile 390px & Print A4 Polish)
- Open: พิจารณาเพิ่ม `.agents/hooks.json` สำหรับรัน `verify:data` อัตโนมัติหลังแก้ไฟล์ข้อมูล, และข้อมูลราคา/สเปกจริงหลังรีวิวจากช่าง

## 3. Architecture & Constraints
- Schema เดียวสำหรับ Catalog และ Import (`src/types/furniture.ts`)
- แยก `WorkshopLevel` (4 กลุ่ม) อิสระจาก `SkillTier` (3 ระดับ)
- ข้อมูลต้นแบบ: `wall-shelf`, `wood-bench`, `desk-with-drawer` + `sample-cabinet`
- ไม่ parse `.skp` binary ตรงๆ ใน browser (ใช้ `.csv`/`.json` export หรือ demo analysis)
