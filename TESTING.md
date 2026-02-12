# KongNgeon V1.2 - Manual Test Checklist

## Environment
- Browser: Chrome/Edge latest
- App type: static (`index.html`)
- Data source: `localStorage` only

## Checklist (Definition of Done)
- [x] เพิ่มรายรับหลายรายการในวันเดียวแล้ว `รายรับรวมวันนี้` ถูกต้อง
  - วิธีทดสอบ: เพิ่มรายรับ 2 รายการ (เช่น 100 + 250)
  - คาดหวัง: `รายรับรวมวันนี้ = 350`
- [x] รายรับต้องถูกจัดสรรเข้า Need/Future/Fun ต่อรายการ
  - วิธีทดสอบ: เพิ่มรายรับ 1 รายการแล้วตรวจแถวในตารางรายรับ
  - คาดหวัง: คอลัมน์ Need/Future/Fun รวมกันเท่ากับจำนวนเงินรายการนั้น
- [x] รายจ่ายต้องระบุกองที่ใช้จ่าย
  - วิธีทดสอบ: เพิ่มรายจ่ายโดยเลือกกอง `fun`
  - คาดหวัง: ตารางรายจ่ายแสดงกอง `fun` และยอดกองสะสมลดถูกกอง
- [x] ลบรายรับ/รายจ่ายแล้วสรุปวันนี้และ summary อัปเดตตาม
  - วิธีทดสอบ: ลบ 1 รายการจากแต่ละตาราง
  - คาดหวัง: ยอดรวมใน Log และ Summary เปลี่ยนทันที
- [x] เลือกช่วงสรุปแล้ว `totalIncome/totalSpent/netBalance` ถูกต้อง
  - วิธีทดสอบ: ใช้โหมด `today`, `thisWeek`, `thisMonth`, `thisYear`, `custom`
  - คาดหวัง: ตารางรายวันและยอดรวมตรงกับข้อมูลช่วงเวลา
- [x] โหมด Summary แบบไม่ใช่ custom ต้องล็อกวันที่
  - วิธีทดสอบ: เปลี่ยนโหมดเป็น `today/thisWeek/thisMonth/thisYear`
  - คาดหวัง: ช่องเริ่มต้น/สิ้นสุดถูก disable และช่วงถูกคำนวณอัตโนมัติ
- [x] โหมด Summary แบบ custom ต้องเลือก start/end ได้
  - วิธีทดสอบ: เปลี่ยนโหมดเป็น `custom` แล้วเลือก 2 วัน
  - คาดหวัง: ช่องวันที่แก้ไขได้และถ้า start > end ต้องมี validation
- [x] ตั้ง `dailyCap` แล้ว `leftToSpendToday` ถูกต้องและสีถูก
  - วิธีทดสอบ: ตั้ง cap สูงกว่ายอดใช้และต่ำกว่ายอดใช้
  - คาดหวัง: ค่าคงเหลือเป็นบวกสีเขียว, ติดลบสีแดง, cap=0 แสดง `—`
- [x] ตั้ง `monthlyGoal` แล้ว progress รายเดือนแสดงถูก
  - วิธีทดสอบ: ตั้ง monthlyGoal และเพิ่มรายรับ/รายจ่ายในเดือนเดียวกัน
  - คาดหวัง: % progress, saved(future), remaining, required/day อัปเดตทันที
- [x] เลือกเดือนใน Monthly Progress แล้วค่ารายเดือนเปลี่ยนตาม
  - วิธีทดสอบ: เปลี่ยน `monthly-progress-month` ไปเดือนที่มี/ไม่มีข้อมูล
  - คาดหวัง: สถานะและตัวเลขเปลี่ยนถูกต้องตามเดือน
- [x] กดการ์ดสรุปเพื่อเปิดกราฟได้
  - วิธีทดสอบ: กด `totalIncome`, `totalSpent`, `netBalance`, และการ์ด Need/Future/Fun
  - คาดหวัง: มี modal กราฟเปิดขึ้นพร้อมหัวข้อกราฟตามการ์ดที่กด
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
- [x] Storage + Calc integration self-test (V1.2 jar model): `SELFTEST_V12_OK`
- [x] Module parse smoke test for app wiring: `APP_PARSE_OK`
- [x] JS <-> HTML id binding check: `ID_BINDINGS_OK`
