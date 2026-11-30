# To Know Money

เว็บแอปจดรายรับรายจ่ายส่วนตัว แต่ละคนมีสมุดของตัวเอง พิมพ์ “ข้าวมันไก่ 60 กาแฟ 55” แล้วระบบแยกรายการ เดาหมวด และบันทึกทันที

- Next.js 16 + shadcn-style UI + lucide icons, deploy บน Cloudflare Workers (OpenNext)
- ฐานข้อมูล Cloudflare D1 (drizzle) เงินเก็บเป็นสตางค์ วันที่ตามเวลาไทย
- ล็อกอินด้วย Passkey (Face ID / ลายนิ้วมือ) หรืออีเมล + รหัสผ่าน (better-auth)
- บัญชีแรกที่สมัครเป็นผู้ดูแล คนต่อไปสมัครได้ด้วยลิงก์เชิญจากผู้ดูแลเท่านั้น (ตั้งค่า → สมาชิก → สร้างลิงก์เชิญ) ลิงก์ใช้ได้ครั้งเดียว ภายใน 7 วัน
- สมาชิกแต่ละคนมีสมุดของตัวเอง ผู้ดูแลก็มองไม่เห็นรายการของคนอื่น ผู้ดูแลปิดบัญชีสมาชิกได้ (ลบถาวรหลัง 30 วัน เปิดคืนได้ก่อนครบ)
- ติดตั้งลงหน้าจอโฮมมือถือได้ (PWA)

คำศัพท์ของโปรเจกต์อยู่ใน [`CONTEXT.md`](./CONTEXT.md) และเหตุผลของการตัดสินใจสำคัญอยู่ใน [`docs/adr/`](./docs/adr)

## โครงโค้ด

| ที่ | ทำอะไร |
| --- | --- |
| `src/core/` | ตรรกะล้วน ไม่แตะฐานข้อมูล: แยกข้อความจดด่วน, เงิน, วันที่, รอบสรุป |
| `src/server/services.ts` | **service layer** การจด แก้ ลบ สรุป export ทั้งหมด — หน้าเว็บ บอท LINE และ MCP ในอนาคตเรียกที่นี่ที่เดียว |
| `src/server/schema.ts` | ตารางฐานข้อมูล (migration อยู่ใน `drizzle/`) |
| `src/server/auth.ts` | ล็อกอิน + สมัครด้วยลิงก์เชิญ + บล็อกบัญชีที่ปิด |
| `src/server/members.ts` | สมุด ลิงก์เชิญ สมาชิก |
| `src/app/(app)/` | หน้า วันนี้ / สรุป / รายการ / ตั้งค่า / ถังขยะ |

## รันบนเครื่อง

```bash
npm install
cp .dev.vars.example .dev.vars      # แล้วแก้ BETTER_AUTH_SECRET
npm run db:migrate:local
npm run dev                         # http://localhost:3000
npm test                            # เทสต์ทั้งหมด
```

ถ้าจะลองแบบเดียวกับบน Cloudflare: ตั้ง `BETTER_AUTH_URL=http://localhost:8787` ใน `.dev.vars` แล้ว `npm run preview`

## Deploy ขึ้น Cloudflare ครั้งแรก

ทำครั้งเดียว ใช้เวลาราว 10 นาที

1. **สร้างฐานข้อมูล D1** — Cloudflare dashboard → *Storage & Databases* → *D1* → *Create* ตั้งชื่อ `to-know-money` แล้วคัดลอก **Database ID** มาใส่แทน `REPLACE_WITH_YOUR_D1_DATABASE_ID` ใน `wrangler.jsonc` แล้ว commit (ID นี้ไม่ใช่ความลับ)
2. **ผูก GitHub กับ Workers** — *Workers & Pages* → *Create* → *Import a repository* → เลือก `to-know-money` (ตอนติดตั้งแอป Cloudflare บน GitHub เลือก *Only select repositories*)
   - Build command: `npx opennextjs-cloudflare build`
   - Deploy command: `npm run deploy` (apply migration ของ D1 ก่อน แล้วค่อย deploy)
3. **ตั้งค่าความลับ** — ใน Worker → *Settings* → *Variables and Secrets* เพิ่มแบบ *Secret*:
   - `BETTER_AUTH_SECRET` = สตริงสุ่มยาว ๆ (เช่นจาก `openssl rand -base64 32`)
   - `BETTER_AUTH_URL` = URL ของเว็บ เช่น `https://to-know-money.<ชื่อของคุณ>.workers.dev` (ไม่มี `/` ท้าย)
4. **Deploy ใหม่** (กด *Retry deployment* หรือ push อะไรก็ได้) แล้ว **เปิด `/setup` ทันที** สร้างบัญชีผู้ดูแลและเพิ่ม Passkey — ก่อนมีผู้ดูแล ใครเปิดลิงก์ได้ก่อนจะได้เป็นผู้ดูแล

หลังจากนี้ push เข้า `main` เมื่อไรก็ deploy อัตโนมัติ

### เช็กลิสต์หลัง deploy

- [ ] `.dev.vars` ไม่ขึ้น GitHub (อยู่ใน `.gitignore`)
- [ ] repo เป็น Private
- [ ] เปิด `/api/export` ในหน้าต่างไม่ล็อกอิน ต้องได้ 401
- [ ] ลองสมัครบัญชีที่สอง ต้องถูกปฏิเสธ
- [ ] มือถือ: เปิดเว็บ → *Add to Home Screen*

### เรื่องค่าใช้จ่าย

Workers และ D1 มีแผนฟรี ตอนนี้ Worker ของแอปบีบอัดแล้วราว 2.3 MB (แผนฟรีจำกัด 3 MB) ถ้าอนาคตโค้ดโตจนเกิน หรือเจอข้อผิดพลาดเรื่อง CPU time ต้องใช้ Workers Paid ($5/เดือน) เช็กหน้าราคาของ Cloudflare ก่อนใช้จริง

## วิธีจดด่วน

| พิมพ์ | ได้ |
| --- | --- |
| `ข้าวมันไก่ 60 กาแฟ 55` | 2 รายการ |
| `กาแฟ 2 แก้ว 110` | 1 รายการ 110 บาท (ตัวเลขตัวสุดท้ายคือเงิน) |
| `เมื่อวาน แท็กซี่ 120` | ลงวันที่เมื่อวาน (`เมื่อวานซืน` ก็ได้) |
| `เงินเดือนเข้า 28,000` / `+ ขายของ 500` | รายรับ |
| `1.5k`, `2พัน`, `3 หมื่น`, `60.50` | 1,500 / 2,000 / 30,000 / 60.50 บาท |
| `60` | ลงหมวด “อื่น ๆ” |

ถ้าระบบเดาหมวดผิด แตะชิปหมวดแล้วเลือกใหม่ ครั้งต่อไประบบจะจำ

## แผนต่อไป

1. บอท LINE (จด / “ยกเลิก” / “สรุป”) — ดู ADR 0003
2. MCP server ให้ Claude จดและขอสรุปได้
