KENGAYTMANI O'RNATISH (Edge / Chrome)
====================================

1. Edge'da: edge://extensions  (Chrome'da: chrome://extensions)
2. O'ng pastdagi «Dasturchi rejimi» / «Developer mode» ni yoqing.
3. «Paketlanmagan kengaytmani yuklash» / «Load unpacked» ni bosing.
4. Shu «extension» papkasini tanlang.

FOYDALANISH
-----------
- Bus Management saytida «Qöllaş» bosilganda kengaytma ATTO ni yangi
  (fonda) tabda ochadi va login qilinganini tekshiradi.
- Login qilingan bo'lsa: token document.cookie dan olinadi, saytga
  uzatiladi va ATTO tabi yopiladi (foydalanuvchi ATTO tabiga o'tmaydi).
- Login qilinmagan bo'lsa: foydalanuvchi o'sha tabga o'tkaziladi, login,
  parol va kapchani o'zi kiritadi. Kirgach token olinadi, saytga uzatiladi
  va tab yopiladi.
- Token kelgach sayt «Qöllaş» ni avtomatik qayta bajaradi.
- Sessiya avtomatik tugagan bo'lsa (cookie qolgan, lekin API 401 qaytarsa),
  kengaytma tokenni ishlatmaydi: foydalanuvchi ATTO loginiga o'tkaziladi.

XAVFSIZLIK
----------
- Token hech qaerga yuborilmaydi: faqat brauzerdagi Bus Management
  sahifasiga uzatiladi va shu brauzerda saqlanadi.
- Kengaytma ATTO domenida faqat cookie o'qish uchun ishlaydi; login/parol
  saqlanmaydi.
