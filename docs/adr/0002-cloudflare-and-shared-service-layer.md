# ใช้ Cloudflare Workers + D1 และให้หน้าเว็บกับ MCP ใช้ service layer ร่วมกัน

ใช้ Next.js (shadcn/ui, lucide) บน Cloudflare Workers ตัวเดียว เก็บข้อมูลใน Cloudflare D1 เพราะมีแผนฟรี และ Claude ต้องเชื่อม MCP ผ่านอินเทอร์เน็ต (ใช้ localhost ไม่ได้) เวอร์ชันแรกทำแค่หน้าเว็บ ส่วน MCP server จะเพิ่มทีหลัง แต่ตอนนี้ต้องเขียนการจด แก้ ลบ และสรุป ไว้ใน service layer ที่ไม่ผูกกับหน้าเว็บ เพื่อให้ MCP เรียกใช้โค้ดชุดเดียวกันได้

## Consequences

- แอป Next.js อาจใหญ่เกินขีดจำกัดของแผนฟรี Workers ต้องเช็กขนาดก่อน deploy จริง
- ย้ายออกจาก D1 ภายหลังต้องย้ายข้อมูลและแก้ query
