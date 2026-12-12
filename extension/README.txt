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

AVTOMATIK KIRISH (kapcha paneli)
--------------------------------
- Token yo'q yoki eskirgan bo'lsa «Qo'llash» bosilganda ATTO login
  sahifasi yangi tabda ochiladi.
- Sahifaning pastki o'ng burchagida kichik panel chiqadi: kapcha
  kattalashtirilib ko'rsatiladi.
- Kapchani panelga yozib «Kirish» bosing: u ATTO maydoniga qo'yiladi va
  login bosiladi (login/parol brauzer to'ldirgan bo'lsa o'zi ketadi).
- Kirgach token Bus Management sahifasiga uzatiladi va tab yopiladi.
- Kapcha noto'g'ri bo'lsa «Kapchani yangilash» bilan qayta oling.
- Kengaytma tokenni faqat shu ikki saytga tegishli domenlarda o'qiydi
  (cookies ruxsati faqat dashboard.atto.uz va adminpanel.atto.uz uchun).

XAVFSIZLIK
----------
- Token hech qaerga yuborilmaydi, faqat brauzerdagi Bus Management
  sahifasiga uzatiladi va shu brauzerda saqlanadi.
