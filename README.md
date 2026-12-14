# Reels Speed — Instagram 2x

Instagram web'de Reels videolarını (ve sayfadaki diğer videoları) **2x** hızında oynatan,
hızı 0.25x – 3x arasında değiştirebilen küçük bir Chrome/Edge eklentisi.

## Ne yapar?

- Reels açıldığı anda videoyu varsayılan **2x** hızında oynatır.
- Instagram yeni reel yüklediğinde veya hızı kendi kendine sıfırladığında tekrar uygular.
- Sağ altta duran küçük rozet ile hızı anında değiştirirsin.
- Rozeti **sürükleyerek** istediğin yere taşıyabilirsin (konum hatırlanır).
- Ayar ve konum tarayıcıda saklanır; sekmeyi kapatıp açsan da korunur.

## Kurulum (Chrome / Edge / Brave / Opera)

1. Bu klasörü bilgisayarında bir yerde bırak (`instagram-reels-speed`).
2. Tarayıcıda `chrome://extensions` (Edge'de `edge://extensions`) adresini aç.
3. Sağ üstten **Geliştirici modu**'nu aç.
4. **Paketlenmemiş öğe yükle** → `instagram-reels-speed` klasörünü seç.
5. `instagram.com/reels` sayfasını aç veya açıksa **yenile**.

> Not: Eklentiyi güncelledikten sonra Instagram sekmesini bir kez yenilemen gerekir.

## Kullanım

| İşlem | Sonuç |
| --- | --- |
| Rozete tıkla | Hız panelini aç/kapat |
| 1x · 1.25x · 1.5x · 2x · 2.5x · 3x | Hızı seç |
| − / + | 0.25'lik adımlarla ayarla |
| Rozeti sürükle | Konumunu değiştir |
| `Alt` + `↑` | Hızı artır |
| `Alt` + `↓` | Hızı azalt |
| `Alt` + `0` | 1x'e dön |
| `Alt` + `2` | 2x'e dön |
| Paneldeki **Etkin** anahtarı | Eklentiyi geçici olarak devre dışı bırak (tüm videolar 1x) |

Rozet yarı saydam durur; üzerine gelince belirginleşir. Kapalıyken kırmızımsı **Kapalı** yazar.

## Dosyalar

```
instagram-reels-speed/
├── manifest.json   # Eklenti tanımı (Manifest V3)
├── content.js      # Hız kontrolü + arayüz
├── icons/          # 16 / 48 / 128 px simgeler
└── README.md
```

## Varsayılanı değiştirmek

`content.js` içindeki en üstteki satırları düzenle:

```js
const DEFAULTS = { enabled: true, speed: 2, pos: null };
const MIN_SPEED = 0.25;
const MAX_SPEED = 3;
```

Değişiklikten sonra `chrome://extensions` sayfasında eklentinin **Yenile** simgesine bas.

## Sorun giderme

- **Reels hâlâ 1x oynuyor:** Sayfayı yenile. Instagram bazen videoyu eklenti yüklenmeden
  başlatır; rozette `2x` yazıyorsa video kısa süre içinde hızlanır.
- **Rozet görünmüyor:** Eklentinin etkin olduğundan ve sayfanın `www.instagram.com`
  olduğundan emin ol (`chrome://extensions` → ayrıntılar → site erişimi).
- **Eklenti güncellendi:** Eski içerik betiği sekmelerde kalır; sekmeyi yenile.
- **Sadece Reels'te çalışsın istiyorum:** `content.js` içindeki `scan()` fonksiyonunda
  `document.querySelectorAll('video')` yerine Reels sayfası kontrolü ekleyebilirsin.

## Notlar

- Eklenti Instagram'ın kendi oynatıcısına dokunmaz, yalnızca `<video>` elementinin
  `playbackRate` değerini ayarlar. İndirme, kaydetme gibi işlemler yapmaz.
- Hiçbir veri toplamaz; tüm ayarlar `chrome.storage.local` içinde kalır.
