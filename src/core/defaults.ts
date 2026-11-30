import type { Direction } from "./quick-entry";

/** หมวดตั้งต้น — ตัวแรกที่ isOther คือหมวด "อื่น ๆ" */
export const DEFAULT_CATEGORIES: { direction: Direction; name: string; isOther?: boolean; keywords: string[] }[] = [
  { direction: "expense", name: "อาหาร", keywords: ["ข้าว", "ก๋วยเตี๋ยว", "กะเพรา", "ผัด", "ส้มตำ", "ไก่", "หมู", "ต้ม", "แกง", "บะหมี่", "ราเมง", "ซูชิ", "พิซซ่า", "ชาบู", "หมูกระทะ", "สุกี้", "อาหาร", "มื้อ", "ขนม", "เบเกอรี่", "ผลไม้", "grab food", "line man", "foodpanda"] },
  { direction: "expense", name: "เครื่องดื่ม", keywords: ["กาแฟ", "ชา", "ชานม", "ชาไข่มุก", "โกโก้", "นม", "น้ำ", "น้ำเปล่า", "โซดา", "เบียร์", "starbucks", "amazon", "อเมซอน"] },
  { direction: "expense", name: "เดินทาง", keywords: ["แท็กซี่", "taxi", "grab", "bolt", "วิน", "มอเตอร์ไซค์", "bts", "mrt", "รถไฟ", "รถเมล์", "น้ำมัน", "ทางด่วน", "ที่จอด", "จอดรถ", "ตั๋ว", "เครื่องบิน"] },
  { direction: "expense", name: "ช้อปปิ้ง", keywords: ["เสื้อ", "กางเกง", "รองเท้า", "กระเป๋า", "shopee", "lazada", "ช้อป", "ของขวัญ"] },
  { direction: "expense", name: "ของใช้", keywords: ["7-11", "เซเว่น", "lotus", "โลตัส", "big c", "บิ๊กซี", "makro", "แม็คโคร", "สบู่", "ยาสีฟัน", "ทิชชู่", "ผงซักฟอก", "ซูเปอร์"] },
  { direction: "expense", name: "บ้านและที่พัก", keywords: ["ค่าเช่า", "ค่าห้อง", "ค่าหอ", "ผ่อนบ้าน", "ค่าส่วนกลาง"] },
  { direction: "expense", name: "บิลและค่าบริการ", keywords: ["ค่าน้ำ", "ค่าไฟ", "ค่าเน็ต", "เน็ต", "ค่าโทร", "มือถือ", "netflix", "spotify", "youtube", "icloud", "ประกัน"] },
  { direction: "expense", name: "สุขภาพ", keywords: ["ยา", "หมอ", "คลินิก", "โรงพยาบาล", "ทำฟัน", "ฟิตเนส", "gym"] },
  { direction: "expense", name: "บันเทิง", keywords: ["หนัง", "ดูหนัง", "คอนเสิร์ต", "เกม", "game", "steam", "เที่ยว", "คาราโอเกะ"] },
  { direction: "expense", name: "อื่น ๆ", isOther: true, keywords: [] },
  { direction: "income", name: "เงินเดือน", keywords: ["เงินเดือน", "ค่าจ้าง"] },
  { direction: "income", name: "รายได้เสริม", keywords: ["ขายได้", "ขายของ", "ฟรีแลนซ์", "โบนัส", "ค่าคอม"] },
  { direction: "income", name: "เงินคืนและดอกเบี้ย", keywords: ["คืนเงิน", "เงินคืน", "ดอกเบี้ย", "ปันผล", "cashback"] },
  { direction: "income", name: "อื่น ๆ", isOther: true, keywords: [] },
];
