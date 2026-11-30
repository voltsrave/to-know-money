import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// ทุกหน้าเป็นข้อมูลส่วนตัวที่ต้องอ่านสดทุกครั้ง จึงไม่ใช้ incremental cache (ไม่ต้องมี R2)
export default defineCloudflareConfig({});
