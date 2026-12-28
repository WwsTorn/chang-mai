# Chang Mai — Project WIKI (Living Diary)

> **Prune Policy (9arm Single-File Memory):** ไฟล์นี้คือสมุดบันทึกกลางไฟล์เดียวของโปรเจกต์ อัปเดตหัวข้อ **Decisions & Pitfalls** และ **Active Status** ก่อนเปิด PR ทุกครั้ง และคอย **ลบข้อมูลที่ล้าสมัยหรือผิดพลาดออก** ให้กระชับเสมอ (ไม่เกิน ~200 บรรทัด) — ไม่ใช้ Indexing MCP หรือไฟล์ memory ซ้อนหลายชั้น

---

## 1. Architecture & Stack

Monorepo (`npm workspaces`: `packages/*`, `apps/*`):

| Workspace | Stack | Role |
| :--- | :--- | :--- |
| `packages/shared` (`@chang-mai/shared`) | TypeScript, Zod | Shared types & validation schemas (`furnitureItemSchema`, `Assembly3DStage`, etc.) |
| `apps/web` (`@chang-mai/web`) | React 19, Vite 6, Tailwind CSS v4, Lucide, Three.js (lazy), `write-excel-file` | Catalog, customizer, 2D SVG cut layout (`122×244 cm`), 2D Front+Side blueprint SVGs, lazy 3D assembly viewer, Excel BOQ export |
| `apps/api` (`@chang-mai/api`) | Hono, Prisma 6, PostgreSQL 16, AWS SDK S3 (Cloudflare R2) | REST API, blueprint/asset uploads (`.glb`/images), CORS on `/uploads/*`, Vitest tests |

### Database Tables (`apps/api/prisma/schema.prisma`)
- `materials`: ชนิดไม้ ความหนา แผ่นมาตรฐาน (`1220×2440 mm`) ช่วงราคา (`priceMinThb`/`priceMaxThb`) และ `priceMultiplier`
- `color_finishes`: เฉดสี/งานเคลือบผิว `swatchHex`, `svgPalette` (JSON), ค่าใช้จ่ายเพิ่ม
- `furniture_items`: แบบเฟอร์นิเจอร์ `slug`, มิติ (`widthMm`, `depthMm`, `heightMm`), `defaultUnit` (`"cm"`), `sizeConstraints` (JSON), และ **`tiers` (JSONB)** เก็บ cutList / shoppingList / steps / `assembly3d`
- `furniture_assets`: ไฟล์แนบแยกตาม `furnitureId` / `finishId` (`storageKey`, `mimeType`, `sizeBytes`)

> **หมายเหตุ Schema:** การเพิ่มฟิลด์ภายใน `tiers` (JSONB) ไม่ต้องสร้าง Prisma migration ใหม่ — แค่ rebuild `@chang-mai/shared` แล้วรัน `npm.cmd run db:seed`

---

## 2. Catalog & Furniture Specs (Easy → Hard)

Catalog เรียงลำดับจากง่าย → ยาก (`low → medium → high` และชั่วโมงทำระดับเริ่มต้น) และเก็บข้อมูล JSON ทั้งหมดที่ `apps/web/src/data/furniture/`:

| # | File / Slug | Category | Complexity | Key Spec & Assembly Notes |
| :-: | :--- | :--- | :--- | :--- |
| 1 | `wall-shelf.json` (`wall-shelf`) | `storage` | `low` | ชั้นวางของแบบเดี่ยว (2D & 3D มีชิ้นเดียว) รวมขั้นตอนเจาะผนังใส่พุก |
| 2 | `open-cabinet-40x30x54.json` (`open-cabinet-40x30x54`) | `cabinet` | `low` | ตู้เก็บของแบบเปิด 5 ด้าน (`40×30×54 cm` / ไม้ 18mm, หลัง 9mm) ไม่เซาะร่อง ใช้กาว + สกรู |
| 3 | `wood-bench.json` (`wood-bench`) | `seating` | `medium` | ม้านั่งแบบยาว ออกแบบโครงขาเสริมความแข็งแรง รวมขั้นตอนขัดกระดาษทราย + ลงน้ำมัน |
| 4 | `sample-cabinet.json` (`sample-cabinet`) | `cabinet` | `medium` | ตู้เก็บของบานคู่ บานพับถ้วย Ø35mm (Step 1 ไฮไลต์เฉพาะ `sc-b-top`, Stage 3 ยึดสกรูหลัง 12 จุดตามขอบโครงตู้) |
| 5 | `desk-with-drawer.json` (`desk-with-drawer`) | `desk` | `high` | โต๊ะ 2 ลิ้นชักเต็มหน้า (`120×60×75 cm`) รางลูกปืน 3 ตอนติดด้านข้างส่วนล่าง + animation ประกอบลิ้นชัก 6 จังหวะ |

---

## 3. Hard Rules & Conventions

- **Units (`cm` default):**
  - ข้อความคำอธิบายผู้ใช้, โน้ต และป้าย 3D ใช้ **`cm`** สำหรับความกว้าง ลึก สูง ระยะ และขนาดแผ่นไม้ (`122×244 cm`)
  - ใช้ **`mm`** เฉพาะความหนาไม้ (`6/9/15/18/20/25 mm`), ช่องไฟเล็ก (`2/4 mm`), ระยะใบเลื่อย (`kerf 3 mm`), และสเปกสกรู/ดอกสว่าน (`M4×40mm`, `M3.5×16mm`, `Ø6mm`, `Ø35mm`)
- **Naming & Branding:**
  - ห้ามใส่วงเล็บ `()` ในชื่อเฟอร์นิเจอร์ (`nameTh` / `nameEn`)
  - ห้ามเอ่ยชื่อแบรนด์ภายนอก (`IKEA`, `Shopee` ฯลฯ) ใน UI copy, JSON และคอมเมนต์โค้ด
- **Static Fallback (`CATALOG_ITEMS`):**
  - `apps/web/src/data/index.ts` ต้อง include ไฟล์ JSON เฟอร์นิเจอร์ครบทุกชิ้นใน `CATALOG_ITEMS` เสมอ (มี Vitest กันตกหล่น) เพราะหน้าเว็บโหลดค่านี้ก่อน API ตื่น
- **3D Viewer Architecture:**
  - `textures3d.ts` และ `sceneBuilders3d.ts` ถูก import ได้เฉพาะใน `AssemblyViewer3D.tsx` (lazy-loaded chunk) เพื่อไม่ให้ bundle หลักบวม
  - ชิ้นส่วนย่อย กาว และสกรูของลิ้นชักต้อง parent ไว้ใต้ `drawerGroup` เพื่อให้ `closeAtStage` เลื่อนปิดพร้อมกันเรียบร้อย
- **Workshop Filter:**
  - แสดงตัวเลือกเครื่องมือใน `DetailPage` เท่านั้น (หน้าแรกเป็น catalog-only รวมช่องค้นหา/ตัวกรอง/กริดในกล่องเดียว)
  - ทั้ง 4 ระดับ (`none`, `drill_basic`, `handheld_power`, `full_shop`) ใช้ template คำแนะนำและกรอบแจ้งเตือนสีเหลืองรูปแบบเดียวกันใน `apps/web/src/lib/workshop.ts`
- **Excel BOQ Export:**
  - 2 ชีต (`สรุปรายการวัสดุ`, `รายการตัดไม้`) ใช้ฟอนต์ไทย `Cordia New` ขนาด 14pt (`apps/web/src/lib/exportBoqExcel.ts`)

---

## 4. Commands & Verification (Windows PowerShell 5.1)

> ใช้ `;` แทน `&&` และเรียก `npm.cmd` / `npx.cmd` บน PowerShell 5.1 เสมอ

| Task | Command |
| :--- | :--- |
| Full verify loop (แนะนำก่อนเปิด PR) | `npm.cmd run verify` |
| ตรวจเฉพาะ JSON schema (`@chang-mai/shared`) | `npm.cmd run verify:data` |
| Dev frontend / backend | `npm.cmd run dev:web` / `npm.cmd run dev:api` |
| Typecheck ทั้ง 3 workspaces | `npm.cmd run typecheck` |
| Build web | `npm.cmd run build --workspace=@chang-mai/web` |
| Web / API Vitest | `Set-Location apps\web; npx.cmd vitest run` / `npm.cmd run test:api` |
| Local DB seed | `npm.cmd run db:seed` |
| DB push กรณี `dev:api` ล็อก Prisma DLL | `npx.cmd prisma db push --skip-generate` |
| Parallel experiment (Git Worktree) | `git worktree add ../chang-mai-<topic> -b feat/<topic>` |

`npm.cmd run verify` จะทำครบวงจร: build `@chang-mai/shared` → validate `apps/web/src/data/furniture/*.json` → typecheck/build/test `@chang-mai/web` → prisma validate/generate + typecheck/test `@chang-mai/api`

---

## 5. Decisions & Pitfalls Log ("What Worked / What Broke")

- **Git Flow A + Squash Merge (PR #1):** ใช้ `main` เป็น branch หลักเดียว ไม่ commit/push ตรงเข้า `main` (กันเพิ่มด้วย `.agents/hooks.json` + `scripts/safety-guard.mjs`)
- **Cloud Deploy Prep (PR #6):** เพิ่ม `Dockerfile`, `render.yaml`, `docs/DEPLOY.md`, แก้ R2 checksum และเปิด CORS บน `/uploads/*`
- **Thai UI & Excel Font (PR #7):** ลบวงเล็บในชื่อเฟอร์นิเจอร์, ใช้ 2D SVG Front+Side เป็นหน้าหลัก, ย้าย 3D Viewer ไปไว้ในแท็บขั้นตอนประกอบแบบ slide, เปลี่ยนฟอนต์ Excel BOQ เป็น `Cordia New`
- **3D Realism & Desk Redesign (PR #8):** สร้าง procedural wood texture, beveled boards, spinning helical screws, รางลูกปืน 3 ตอน, และเปลี่ยนหน่วยเริ่มต้นเป็น `cm`
  - *Pitfall:* ย้ายรางลิ้นชักจากกลางไปด้านข้างส่วนล่างเพื่อรับน้ำหนักจริง และขยาย `openPullDist` ไม่ให้ท็อปโต๊ะบังตอนประกอบลิ้นชัก 6 จังหวะ
- **Catalog Fallback & Alignment Fixes (PR #9):**
  - *Pitfall:* `sample-cabinet` เคยหายตอน API ไม่ทำงานเพราะตกหล่นจาก `CATALOG_ITEMS` → ใส่กลับและเพิ่ม Vitest ตรวจครบทุก slug
  - *Pitfall:* ตู้เก็บของบานคู่ Step 1 เคยไฮไลต์แผงข้างติดมา และ Stage 3 สกรูหลังลอยไม่ตรงขอบ → จำกัด `highlightPartIds` เป็น `["sc-b-top"]` และวางสกรูหลัง 12 จุดตรงกึ่งกลางขอบโครงตู้
  - *Pitfall:* `evaluateWorkshopCompatibility` เคยแสดงข้อความของ `drill_basic` ให้ `none` → แยก branch ครบทั้ง 4 ระดับ
- **Pending PR #10 Pitfall:** `packages/shared/src/schemas/furniture.ts` เคยเกิด TS2448/TS2454 เพราะอ้าง `nonEmptyString` ก่อนประกาศ → ใช้ `z.string().trim().min(1, ...)` ตรงๆ หรือจัดลำดับประกาศก่อน
- **Windows Prisma DLL Lock:** ถ้ารัน `dev:api` ค้างไว้ `prisma generate` จะติด `EPERM` ให้ปิด dev server หรือใช้ `--skip-generate` เฉพาะตอน push schema
- **No Indexing MCP / Extra Memory Files:** ให้อ่านโค้ดจริง + ใช้ `WIKI.md` ไฟล์เดียว (และ `GEMINI.md` แบบย่อ) เพื่อลด token และกันข้อมูลขัดแย้ง

---

## 6. Active Status & Backlog

- **`main` (`d97c24c`):** รวมงานถึง PR #9 เรียบร้อย
- **Open PR #10 (`feat/load-capacity-and-drill-guides`):** เพิ่มตัวเลือกการรับน้ำหนัก `normal` / `heavy` (`loadCapacity.ts`, ชิ้นเสริม 3D + BOQ) และระยะวัดเจาะจากฉากขอบไม้ (`drillingGuides` + ปุ่ม `ระยะเจาะ` ใน 3D)
- **Current Branch (`chore/hybrid-agent-workflow`):** ตั้งค่า Hybrid Boris × 9arm Workflow (`WIKI.md`, slim `GEMINI.md`, `.agents/hooks.json` + `scripts/safety-guard.mjs`)
- **Next / Backlog:**
  - รอรีวิว/merge PR #10 แล้ว sync `main` + รัน `db:seed` บน Neon DB หากเปิดใช้จริง
  - ทยอยปรับราคาและสเปกจริงหลังรีวิวจากช่าง (ปัจจุบัน `reviewMeta.status: "draft"`)
