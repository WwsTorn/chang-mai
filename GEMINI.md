# Chang Mai — Agent Entry Rules (Hybrid Boris × 9arm)

เว็บแอปคลังแบบเฟอร์นิเจอร์ไม้ไทย ปรับขนาด/วัสดุ คำนวณแผนตัดแผ่น (`122×244 cm`), BOQ Excel และคู่มือประกอบ 3D (Monorepo: `packages/shared`, `apps/web`, `apps/api` — Hono + Prisma + PostgreSQL 16).

## Hybrid Workflow Rules

1. **Single-File Memory (`WIKI.md`)**
   - อ่าน `WIKI.md` ก่อนเริ่มงานที่ไม่ใช่แก้จุดเล็กน้อย (สถาปัตยกรรม, สเปกเฟอร์นิเจอร์, กติกา, pitfalls)
   - อัปเดต **Decisions & Pitfalls** และ **Active Status** ใน `WIKI.md` ก่อนเปิด PR และคอย prune บรรทัดที่ล้าสมัยออก
   - **ห้าม** เพิ่ม Indexing MCP หรือสร้างไฟล์ memory/rules ซ้อนหลายชั้น

2. **Daily Loop (Explore → Plan → Approve → Verify)**
   - ไล่อ่านโค้ดจริงและ `git log` เองโดยตรงก่อนตัดสินใจ
   - ใช้ `/plan` และขออนุมัติแผนก่อนแก้ไขฟีเจอร์ใหม่หรือจุด Core
   - รัน **`npm.cmd run verify`** วนแก้จนผ่านทั้งหมดก่อนส่งงาน (ตรวจเฉพาะข้อมูลเร็วๆ ใช้ `npm.cmd run verify:data`)

3. **Git Flow A & Parallel Worktrees**
   - ห้าม commit/push ตรงเข้า `main` (มี `.agents/hooks.json` + `scripts/safety-guard.mjs` กันไว้)
   - แตก branch `feat/` / `fix/` / `chore/` แล้วเปิด PR (squash merge)
   - ถ้าต้องการทดลองหลายไอเดียพร้อมกันให้ใช้ `git worktree add ../chang-mai-<topic> -b feat/<topic>`

4. **Context & Token Hygiene**
   - ใช้ `/compact` เมื่อบทสนทนายาว แล้วกลับมาอ่าน `WIKI.md` ต่อ
   - เลือกโมเดลตามความยากของงาน: ใช้ `Orchestrator (Neon)` (Neon วางแผน + Helium แก้โค้ด) และโยนงาน mechanical/search ซ้ำๆ ให้ `qwen-agent`

5. **Tiered Review**
   - รีวิว diff + unit test เข้มข้น 100% เฉพาะส่วน **Core**: `packages/shared`, `apps/api`, `apps/web/src/lib/customizer.ts`, `loadCapacity.ts`, `sceneBuilders3d.ts`
   - แก้โค้ดแบบ surgical ไม่เขียนดักเคสเกินจำเป็น

## Quick Project Guardrails

- **Windows PowerShell 5.1:** ใช้ `;` (ห้ามใช้ `&&`) และเรียก `npm.cmd` / `npx.cmd` เสมอ
- **Units:** ข้อความผู้ใช้และป้าย 3D ใช้ `cm` — ใช้ `mm` เฉพาะความหนาไม้, ช่องไฟเล็ก (`2/4 mm`), kerf (`3 mm`), และสเปกฮาร์ดแวร์/ดอกสว่าน (`M4×40mm`, `Ø6mm`, `Ø35mm`)
- **Naming & Branding:** ห้ามใส่วงเล็บใน `nameTh`/`nameEn` และห้ามเอ่ยชื่อแบรนด์ภายนอก (`IKEA`, `Shopee` ฯลฯ)
- **Catalog Fallback:** `apps/web/src/data/index.ts` (`CATALOG_ITEMS`) ต้องมี JSON เฟอร์นิเจอร์ครบทุกไฟล์เสมอ
- **Lazy 3D:** import `textures3d.ts` และ `sceneBuilders3d.ts` เฉพาะใน `AssemblyViewer3D.tsx`
- **DB Seed:** แก้ `tiers` JSONB ไม่ต้องทำ migration ใหม่ ให้ rebuild `@chang-mai/shared` แล้วรัน `npm.cmd run db:seed` (ถ้า `dev:api` ล็อก Prisma DLL ให้ใช้ `--skip-generate`)
