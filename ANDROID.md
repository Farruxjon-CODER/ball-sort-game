# 📱 O‘yinlar Markazini Play Market'ga chiqarish

Ilova PWA (veb-ilova) bo‘lgani uchun uni **TWA** (Trusted Web Activity) orqali haqiqiy Android ilovaga aylantirish mumkin. Buning uchun Google'ning **Bubblewrap** vositasi ishlatiladi.

## 0. Kerakli narsalar

- Google Play Console akkaunti (bir martalik **$25** to‘lov): https://play.google.com/console
- Kompyuterda **Node.js** (18 yoki undan yangi)
- Sayt HTTPS'da ochilishi kerak. GitHub Pages bunga mos:
  `https://farruxjon-coder.github.io/ball-sort-game/Ball%20Sort%20Game/`

> 💡 Manzildagi bo‘sh joy (`Ball Sort Game`) ba'zan muammo beradi. Iloji bo‘lsa papkani `game` kabi bo‘sh joysiz nomga o‘zgartiring.

## 1. Bubblewrap o‘rnatish

```
npm install -g @bubblewrap/cli
```

Birinchi ishga tushirishda Bubblewrap JDK va Android SDK'ni o‘zi yuklab olishni taklif qiladi: "Yes" deb javob bering.

## 2. Loyiha yaratish

Bo‘sh papka oching va unda:

```
bubblewrap init --manifest "https://farruxjon-coder.github.io/ball-sort-game/Ball%20Sort%20Game/manifest.json"
```

Savollarga javoblar:

| Savol | Tavsiya |
|-------|---------|
| Application ID | `io.github.farruxjoncoder.games` |
| App name | O‘yinlar Markazi |
| Display mode | standalone |
| Orientation | portrait |
| Signing key | yangi kalit yaratish (parolni **albatta saqlab qo‘ying**) |

## 3. Ilovani yig‘ish

```
bubblewrap build
```

Natijada ikkita fayl chiqadi:
- `app-release-signed.apk` — telefonga to‘g‘ridan-to‘g‘ri o‘rnatib sinash uchun
- `app-release-bundle.aab` — Play Market'ga yuklash uchun

## 4. Digital Asset Links (manzil satrini yashirish)

Bu qadamsiz ilova tepasida brauzer manzil satri ko‘rinib turadi.

1. Barmoq izini oling:
   ```
   bubblewrap fingerprint list
   ```
   Play Console'da "App signing" bo‘limidagi **SHA-256** barmoq izini ham qo‘shing (Google ilovani o‘z kaliti bilan qayta imzolaydi).
2. Bubblewrap yaratgan `assetlinks.json` faylini sayt **ildiziga** qo‘ying:
   `https://farruxjon-coder.github.io/.well-known/assetlinks.json`

> ⚠️ GitHub Pages'da bu fayl `ball-sort-game` reposida emas, **`farruxjon-coder.github.io`** nomli alohida reponing ichida `.well-known/assetlinks.json` bo‘lishi kerak. Bunday repo yo‘q bo‘lsa, yarating. Shuningdek, o‘sha repoga `_config.yml` faylini `include: [".well-known"]` qatori bilan qo‘shing, aks holda GitHub Pages nuqta bilan boshlanadigan papkani e'lon qilmaydi.

## 5. Play Console'ga yuklash

1. "Create app" → nom, til (o‘zbek), "Game", "Free".
2. **Internal testing** bo‘limida yangi reliz yarating va `.aab` faylni yuklang.
3. Store listing uchun kerak bo‘ladi:
   - 512×512 ikonka: `Ball Sort Game/icons/icon-512.png`
   - 1024×500 feature graphic (rasm)
   - kamida 2 ta telefon skrinshoti
   - qisqa va to‘liq tavsif
   - Privacy policy havolasi (ilova hech qanday ma'lumot yig‘maydi, buni oddiy sahifada yozib qo‘yish kifoya)
4. Content rating anketasini to‘ldiring, "Target audience" bo‘limini belgilang.
5. Yangi shaxsiy akkauntlar uchun Google talabi: ilovani **12+ testerda 14 kun** yopiq sinovdan o‘tkazish, keyin "Production"ga chiqarish mumkin bo‘ladi.

## 6. Yangilanishlar

O‘yinlarni yangilash uchun faqat GitHub'ga push qilish kifoya: TWA saytni o‘zi yuklaydi. Ilovani qayta yuklash faqat ikonka, nom yoki sozlamalar o‘zgarganda kerak:

```
bubblewrap update
bubblewrap build
```

Har safar `appVersionCode` raqami oshirilishi shart.
