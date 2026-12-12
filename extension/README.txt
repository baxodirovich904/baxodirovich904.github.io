KENGAYTMANI O'RNATISH (Edge / Chrome)
====================================

1. Edge'da: edge://extensions  (Chrome'da: chrome://extensions)
2. O'ng pastdagi «Dasturchi rejimi» / «Developer mode» ni yoqing.
3. «Paketlanmagan kengaytmani yuklash» / «Load unpacked» ni bosing.
4. Shu «extension» papkasini tanlang.
5. Kengaytma ro'yxatda ko'rinadi va ishlaydi.

FOYDALANISH
-----------
- dashboard.atto.uz ga kirilgan bo'lsa, token avtomatik olinadi.
- Bus Management saytini ochib yangilang (F5) yoki «Qo'llash» bosing.
- ATTO ga qayta kirish kerak bo'lmasligi uchun sessiya ochiq turishi kerak.

AVTOMATIK KIRISH
----------------
- Token yo'q yoki eskirgan bo'lsa «Qo'llash» bosilganda ATTO login
  sahifasi yangi tabda ochiladi; kapchani o'zingiz kiritib kirasiz.
- Kirgach (yoki allaqachon kirilgan bo'lsa) kengaytma tokenni cookie'dan
  oladi, ATTO tabini yopadi va Bus Management sahifasida «Qo'llash» ni
  avtomatik qayta bosadi.
- Kengaytma tokenni faqat shu ikki saytga tegishli domenlarda o'qiydi
  (cookies ruxsati faqat dashboard.atto.uz va adminpanel.atto.uz uchun).

XAVFSIZLIK
----------
- Token hech qaerga yuborilmaydi, faqat brauzerdagi Bus Management
  sahifasiga uzatiladi va shu brauzerda saqlanadi.
