# การซิงก์ Upstream และจัดการชั้นภาษา (Vela Quick App)

Fork นี้แยกพจนานุกรมคำแปล EN/TH ออกจาก Logic ของ `i18n.js` และใช้สคริปต์ซิงก์โค้ดร่วมระหว่าง Band Pro (`src/common/`) กับ Xiaomi Watch S4 (`watch-round/src/common/`)

## โครงสร้างชั้นภาษาและการแชร์ไฟล์

- **ไฟล์คำแปลล้วน:** `src/common/locales/en.js` และ `src/common/locales/th.js`
- **Engine กลาง:** `src/common/i18n.js` (import จาก `./locales/en.js` และ `./locales/th.js`)
- **ซิงก์เข้า Watch S4 (`watch-round`):** หลังแก้ไฟล์ใดๆ ใน `src/common/` ให้รัน `npm run sync:common` เพื่ออัปเดต `watch-round/src/common/` ให้ตรงกัน 100%

## ขั้นตอนดึงอัปเดตจาก Upstream (`Alittlejelly/NexioSchedule-for-MiBand`)

```bash
git fetch upstream
git merge upstream/main
npm run sync:common
npm test
```

## สร้าง `.rpk` เซ็นคู่ขนาน (`com.haooz.chedule.th`)

```bash
# Watch S4 (xmws4xring)
cd watch-round && npm run release

# Mi Band Pro (ตัวเลือกสำรอง)
cd .. && npm run release
```

ตรวจสอบก่อนติดตั้ง:
- `unzip -p watch-round/dist/com.haooz.chedule.th.release.*.rpk manifest.json` ต้องแสดง `"package": "com.haooz.chedule.th"` และ `"name": "ตารางเรียน Nexio"`
- ใบรับรอง `sign/release/certificate.pem` และ `watch-round/sign/release/certificate.pem` ต้องมี SHA-256 ตรงกับฝั่ง Android (`keystore.properties`)
