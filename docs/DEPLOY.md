# คู่มือการ Deploy ระบบ Chang Mai (Free Cloud Stack — $0/เดือน)

เอกสารนี้สรุปขั้นตอนการนำระบบ **Chang Mai** ขึ้นใช้งานจริงครบทั้ง 4 ส่วนด้วยบริการฟรี 100%

| ส่วนของระบบ | บริการที่ใช้ | โควต้าฟรี | หน้าที่ |
|---|---|---|---|
| **Frontend** (`apps/web`) | **GitHub Pages** | ฟรี | Static SPA (`https://wwstorn.github.io/chang-mai/`) |
| **Backend API** (`apps/api`) | **Render Free Web Service** (Docker, Singapore) | ฟรี (หลับหลัง idle 15 นาที) | REST API + Admin Auth (`https://<service>.onrender.com`) |
| **Database** (PostgreSQL 16) | **Neon** (Singapore) | ฟรี 0.5 GB | เก็บตารางเฟอร์นิเจอร์, วัสดุ, สี และ metadata ไฟล์ |
| **File Storage** (รูปแปลน / PDF / `.glb`) | **Cloudflare R2** | ฟรี 10 GB, ฟรี egress | เก็บไฟล์อัปโหลดถาวร ไม่หายตอน redeploy |

> **ข้อควรทราบเรื่อง Render Free:** หากไม่มีคนใช้งานเกิน 15 นาที เซิร์ฟเวอร์ API จะเข้าโหมด sleep และใช้เวลา ~30–50 วินาทีในการตื่นเมื่อมี request แรก ฝั่งหน้าเว็บ (`CatalogPage`) จะแสดงข้อมูลต้นแบบที่ bundle มาให้ผู้ใช้ดู/ปรับขนาดได้ทันทีระหว่างรอ API ตื่น

---

## ขั้นที่ 1: สร้างฐานข้อมูลบน Neon (PostgreSQL 16)

1. สมัครและเข้าใช้งาน [Neon Console](https://console.neon.tech)
2. กด **Create Project**
   - ตั้งชื่อ เช่น `chang-mai`
   - Region: เลือก **`Asia Pacific (Singapore) — aws-ap-southeast-1`**
3. คัดลอก **Connection string** (รูปแบบ `postgresql://user:pass@ep-xxxx.ap-southeast-1.aws.neon.tech/neondb?sslmode=require`)
4. บนเครื่องคอมพิวเตอร์ (PowerShell) ให้สร้างตารางและ seed ข้อมูลเริ่มต้นเข้า Neon **ครั้งเดียว**:

```powershell
cd C:\Users\MSI\workspace\chang-mai
$env:DATABASE_URL="postgresql://user:pass@ep-xxxx.ap-southeast-1.aws.neon.tech/neondb?sslmode=require"
npm.cmd run db:push
npm.cmd run db:seed
```

---

## ขั้นที่ 2: ตั้งค่า Cloudflare R2 (เก็บไฟล์รูป, PDF, `.glb`)

1. เข้า [Cloudflare Dashboard](https://dash.cloudflare.com) → **R2 Object Storage**
2. กด **Create bucket**
   - ตั้งชื่อ เช่น `chang-mai-assets`
   - Location: **`APAC`**
3. เปิดหน้า Bucket → แท็บ **Settings**
   - ส่วน **Public Development URL** → กด **Enable** → คัดลอก URL (เช่น `https://pub-xxxxxxxxxxxxxxxx.r2.dev`)
   - ส่วน **CORS Policy** → กด **Add CORS policy** แล้ววาง JSON ด้านล่าง (จำเป็นเพื่อให้ Three.js โหลดไฟล์ `.glb` ข้ามโดเมนได้):

```json
[
  {
    "AllowedOrigins": [
      "https://wwstorn.github.io",
      "http://localhost:5173"
    ],
    "AllowedMethods": ["GET", "HEAD"],
    "AllowedHeaders": ["*"],
    "MaxAgeSeconds": 3600
  }
]
```

4. กลับหน้า **R2 Overview** → **Manage R2 API Tokens** → **Create API token**
   - Permissions: **`Object Read & Write`**
   - Specify bucket(s): เลือก `chang-mai-assets`
   - กด Create แล้วจดค่าเก็บไว้ (แสดงครั้งเดียว):
     - `Access Key ID` → ใช้กับ `S3_ACCESS_KEY_ID`
     - `Secret Access Key` → ใช้กับ `S3_SECRET_ACCESS_KEY`
     - `S3 Endpoint` (จากหน้า Bucket Settings, รูปแบบ `https://<ACCOUNT_ID>.r2.cloudflarestorage.com`) → ใช้กับ `S3_ENDPOINT`

สรุปค่า `S3_*` ที่จะนำไปใส่บน Render:

| Env Var | ค่าตัวอย่าง |
|---|---|
| `STORAGE_DRIVER` | `s3` |
| `S3_REGION` | `auto` |
| `S3_ENDPOINT` | `https://<ACCOUNT_ID>.r2.cloudflarestorage.com` |
| `S3_BUCKET` | `chang-mai-assets` |
| `S3_ACCESS_KEY_ID` | `<จาก R2 API Token>` |
| `S3_SECRET_ACCESS_KEY` | `<จาก R2 API Token>` |
| `S3_PUBLIC_BASE_URL` | `https://pub-xxxxxxxxxxxxxxxx.r2.dev` |

---

## ขั้นที่ 3: Deploy Backend (`apps/api`) บน Render Free

โปรเจกต์นี้มีไฟล์ `render.yaml` และ `Dockerfile` พร้อมอยู่ที่ root ของ repo แล้ว

1. เข้า [Render Dashboard](https://dashboard.render.com) → กด **New +** → **Blueprint**
2. เชื่อมต่อ GitHub repo `WwsTorn/chang-mai` (branch `main`)
3. Render จะอ่าน `render.yaml` อัตโนมัติ ให้กรอกค่าตัวแปรที่ยังว่างอยู่:
   - `DATABASE_URL` = Connection string จาก **Neon** (ขั้นที่ 1)
   - `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PUBLIC_BASE_URL` = ค่าจาก **Cloudflare R2** (ขั้นที่ 2)
   - `ADMIN_TOKEN` จะถูก Render สุ่มให้อัตโนมัติ (เข้าไปดู/คัดลอกได้ที่แท็บ **Environment** หลังสร้างเสร็จ)
4. ตรวจสอบค่า `CORS_ORIGIN`:
   - ต้องเป็น **`https://wwstorn.github.io`** (**ห้าม**ใส่ `/chang-mai` ต่อท้าย เพราะ browser ส่ง Origin เฉพาะ scheme + host)
   - หากต้องการทดสอบจากเครื่องพร้อมกัน สามารถคั่นด้วย comma ได้: `https://wwstorn.github.io,http://localhost:5173`
5. กด **Apply** และรอจน deploy เสร็จ
6. ทดสอบ health check เปิด `https://<ชื่อ-service>.onrender.com/api/health` ต้องได้:

```json
{"ok":true,"db":"up"}
```

---

## ขั้นที่ 4: ตั้งค่า Frontend (`apps/web`) บน GitHub Pages

1. เปิด GitHub repo `WwsTorn/chang-mai` → **Settings** → **Pages**
   - Source: **`GitHub Actions`** (ควรเปิดไว้แล้ว)
2. ไปที่ **Settings** → **Secrets and variables** → **Actions** → แท็บ **Variables**
3. กด **New repository variable**:
   - Name: `VITE_API_BASE_URL`
   - Value: `https://<ชื่อ-service>.onrender.com` (**ไม่มี** `/` ต่อท้าย)
4. ไปที่แท็บ **Actions** → เลือก workflow **Deploy to GitHub Pages** → กด **Run workflow** (เลือก branch `main`)
5. เมื่อ deploy ผ่าน ให้เปิดเว็บที่:
   - **`https://wwstorn.github.io/chang-mai/`**

---

## ขั้นที่ 5: การตรวจสอบหลัง Deploy & แก้ปัญหาเบื้องต้น

### Checklist หลังขึ้นระบบ
- [ ] `https://<service>.onrender.com/api/health` ตอบ `{"ok":true,"db":"up"}`
- [ ] เปิด `https://wwstorn.github.io/chang-mai/` เห็นแคตตาล็อกและไม่มี CORS error ใน Browser DevTools Console
- [ ] เข้า `https://wwstorn.github.io/chang-mai/#/admin` และล็อกอินด้วย `ADMIN_TOKEN` จาก Render ได้
- [ ] ทดลองอัปโหลดรูปแปลนหรือไฟล์ `.glb` แล้วเปิดดูได้จาก URL `https://pub-xxxx.r2.dev/...`

### การอัปเดตฐานข้อมูลในอนาคต
เมื่อมีการแก้ไข `apps/api/prisma/schema.prisma` และ merge เข้า `main` แล้ว ให้รันซ้ำจากเครื่อง:

```powershell
$env:DATABASE_URL="postgresql://...neon-connection-string..."
npm.cmd run db:push
```

### หมายเหตุ: หากต้องการย้ายไป AWS หรือ Railway ในอนาคต
- `Dockerfile` ที่ root สามารถ build และ push ขึ้น **AWS ECR** (สำหรับ App Runner / ECS) หรือ deploy บน **Railway** ได้ทันทีโดยไม่ต้องแก้โค้ด
- เปลี่ยนเพียงค่า `STORAGE_DRIVER=s3` และตัวแปร `S3_*` หากต้องการย้ายจาก Cloudflare R2 ไปเป็น **AWS S3**
