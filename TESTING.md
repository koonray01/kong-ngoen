# KongNgeon V1 - Manual Test Checklist

## Environment
- Browser: Chrome/Edge latest
- App type: static (`index.html`)
- Data source: `localStorage` only

## Checklist (Definition of Done)
- [x] เพิ่มรายรับหลายรายการในวันเดียวแล้ว `รายรับรวมวันนี้` ถูกต้อง
  - วิธีทดสอบ: เพิ่มรายรับ 2 รายการ (เช่น 100 + 250)
  - คาดหวัง: `รายรับรวมวันนี้ = 350`
- [x] ลบรายรับ/รายจ่ายแล้วสรุปวันนี้และ summary อัปเดตตาม
  - วิธีทดสอบ: ลบ 1 รายการจากแต่ละตาราง
  - คาดหวัง: ยอดรวมใน Log และ Summary เปลี่ยนทันที
- [x] เลือกเดือน/สัปดาห์แล้ว `totalIncome/totalSpent/netBalance` ถูกต้อง
  - วิธีทดสอบ: ใช้โหมด `thisWeek`, `thisMonth`, `pickWeek`, `pickMonth`
  - คาดหวัง: ตารางรายวันและยอดรวมตรงกับข้อมูลช่วงเวลา
- [x] ตั้ง `dailyCap` แล้ว `leftToSpendToday` ถูกต้องและสีถูก
  - วิธีทดสอบ: ตั้ง cap สูงกว่ายอดใช้และต่ำกว่ายอดใช้
  - คาดหวัง: ค่าคงเหลือเป็นบวกสีเขียว, ติดลบสีแดง, cap=0 แสดง `—`
- [x] refresh หน้าแล้วข้อมูลไม่หาย
  - วิธีทดสอบ: เพิ่มข้อมูล > กดรีเฟรช
  - คาดหวัง: รายการ/แผนยังอยู่ครบ
- [x] migration ข้อมูลเก่าแสดงใน UI ได้
  - วิธีทดสอบ: ใส่ legacy keys (`lvl1_*`) ใน localStorage แล้วเปิดแอป
  - คาดหวัง: ข้อมูลถูกรวมเข้า schema ใหม่และ legacy keys ถูกลบ
- [x] export day/all ได้ JSON schema ถูกต้อง
  - วิธีทดสอบ: กด export ทั้ง 2 แบบ
  - คาดหวัง: ไฟล์มี `settings`, `days`, `meta` และข้อมูลตรงกับในแอป
- [x] import all แล้วข้อมูลกลับมาและ UI อัปเดต
  - วิธีทดสอบ: export all -> clear localStorage -> import
  - คาดหวัง: ข้อมูลกลับมาครบและ render ใหม่ทันที
- [x] ไม่มี error ใน console
  - วิธีทดสอบ: เปิดหน้าใช้งานทุกแท็บ/ปุ่มหลัก
  - คาดหวัง: console ไม่ขึ้น error

## Self-Check Log (Executed)
- [x] Storage + Calc integration self-test (migration/add/delete/export/import): `SELFTEST_OK`
- [x] Module parse smoke test for app wiring: `APP_PARSE_OK`
