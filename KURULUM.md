# Uzun Eşek – Uygulama kurulum rehberi

Bu klasör, oyunun iOS ve Android uygulamasıdır. Oyunun kendisi `game/index.html` dosyasıdır (claude.ai'deki web sürümüyle aynı dosya). Uygulama derlenirken bu dosyaya Firebase bağlantısı, telefon özellikleri ve yerel yazı tipleri eklenir.

```
game/index.html          Oyun (web sürümüyle aynı)
www-src/firebase-config.js  Firebase ayarları  ← 1. adımda doldurulacak
src/firebase-shim.js     Puan tablosu ve oda modunu Firebase'e bağlayan köprü
src/native.js            Titreşim, ekranın uyumaması, Android geri tuşu
firebase/                Firestore ve Realtime Database güvenlik kuralları
resources/               Uygulama ikonu ve açılış ekranı
android/  ios/           Capacitor ile üretilmiş yerel projeler
codemagic.yaml           Bulutta derleme ayarları
```

---

## 1. Firebase kurulumu (yaklaşık 15 dakika)

Firebase konsolunu aç: https://console.firebase.google.com → projeni seç (yoksa **Proje ekle** ile "uzun-esek" adında oluştur; Google Analytics'i **kapalı** bırak).

### 1.1 Anonim giriş
**Build → Authentication → Başlayın → Sign-in method → Anonymous → Etkinleştir → Kaydet.**
Oyuncudan hesap istenmez; her telefona rastgele bir kimlik verilir.

### 1.2 Cloud Firestore (puan tablosu)
1. **Build → Firestore Database → Veritabanı oluştur.**
2. Konum: **eur3 (Europe)** ya da **europe-west1**. Mod: **Üretim modu**.
3. **Kurallar** sekmesine geç, içindekileri sil, `firebase/firestore.rules` dosyasının tamamını yapıştır → **Yayınla**.
4. **Dizinler → Bileşik → Dizin oluştur:**
   - Koleksiyon: `scores`
   - Alan 1: `wk` → Artan
   - Alan 2: `wScore` → Azalan
   - Sorgu kapsamı: Koleksiyon → **Oluştur** (birkaç dakika sürer). Bu dizin haftalık sıralama için gerekli.

### 1.3 Realtime Database (2 kişilik oda)
1. **Build → Realtime Database → Veritabanı oluştur.**
2. Konum: **Belçika (europe-west1)**. Mod: **Kilitli modda başlat**.
3. **Kurallar** sekmesine `firebase/database.rules.json` dosyasının tamamını yapıştır → **Yayınla**.

### 1.4 Web uygulaması ve ayarlar
1. **Proje ayarları (dişli simgesi) → Genel → Uygulamalarınız → Web (`</>`)** → takma ad: `Uzun Esek` → **Uygulamayı kaydet** (Hosting kutusunu işaretleme).
2. Çıkan `firebaseConfig` değerlerini `www-src/firebase-config.js` dosyasına yapıştır.
3. **Önemli:** `databaseURL` satırı Realtime Database oluşturulduktan sonra görünür. Eksikse Realtime Database sayfasının üstündeki adresi (`https://...firebasedatabase.app`) kopyala.

Bu değerler gizli değildir; uygulamanın içinde zaten görünürler. Güvenliği 1.2 ve 1.3'teki kurallar sağlar.

### 1.5 Bütçe uyarısı (önerilir)
Ücretsiz Spark planında kalırsan kart gerekmez ve ücret çıkmaz. Blaze planına geçersen **Kullanım ve faturalandırma → Bütçe** bölümünden 1 $'lık uyarı kur.

### 1.6 Uygunsuz ad bildirimleri
Oyuncuların ⚑ ile bildirdiği adlar **Firestore → reports** koleksiyonunda görünür. `target` alanı bildirilen oyuncunun kimliğidir. Uygunsuz adı kaldırmak için **scores** koleksiyonunda bu kimlikteki belgeyi sil. Bildirimleri 12 aydan uzun saklama (gizlilik politikasında böyle yazıyor).

---

## 2. GitHub deposu

Codemagic kodu GitHub'dan çeker.

1. GitHub'da **gizli (private)** yeni bir depo aç: `uzun-esek-app`.
2. Bu klasördeki her şeyi depoya yükle. `node_modules` ve `www` klasörleri `.gitignore` sayesinde yüklenmez.
3. `gizli/` klasöründeki anahtar dosyasını (`.jks`) ve şifreleri **asla** depoya koyma.

---

## 3. Codemagic – Android (AAB)

1. https://codemagic.io → **Add application → GitHub → uzun-esek-app** → proje tipi: **Ionic Capacitor** (ya da "Other") → `codemagic.yaml` kullan.
2. **Teams → (ekibin) → Team settings → codemagic.yaml settings → Code signing identities → Android keystores → Add keystore:**
   - Dosya: `uzun-esek-upload.jks`
   - Keystore password / Key alias / Key password: `anahtar-bilgileri.txt` dosyasındaki değerler
   - **Reference name: `uzun_esek_keystore`** (tam olarak böyle)
3. Uygulama sayfasında **Start new build → android-release** workflow'unu seç → **Start**.
4. Derleme bitince **Artifacts** bölümünden `app-release.aab` dosyasını indir. Bu dosya Play Console'a yüklenecek dosyadır.

İlk sürümü Play Console'a elle yükledikten sonra otomatik yüklemeyi açmak için:
Google Cloud'da Play Console'a bağlı bir hizmet hesabı (service account) oluştur, JSON anahtarını Codemagic'te `google_play` adlı bir değişken grubuna `GCLOUD_SERVICE_ACCOUNT_CREDENTIALS` olarak ekle ve `codemagic.yaml` içindeki `publishing` bölümünün başındaki `#` işaretlerini kaldır.

---

## 4. Codemagic – iOS (IPA ve TestFlight)

Apple Developer hesabı (yıllık 99 $) açıldıktan sonra yapılır.

1. **Bundle ID:** https://developer.apple.com/account → Certificates, Identifiers & Profiles → Identifiers → **+** → App IDs → App → Açıklama: `Uzun Esek`, Bundle ID (Explicit): `com.azaleasan.uzunesek` → Kaydet.
2. **App Store Connect'te uygulama:** https://appstoreconnect.apple.com → Uygulamalar → **+ Yeni Uygulama** → iOS, ad: `Uzun Eşek`, birincil dil: Türkçe, bundle ID: `com.azaleasan.uzunesek`, SKU: `uzunesek001`.
3. **API anahtarı:** App Store Connect → Kullanıcılar ve Erişim → **Entegrasyonlar → App Store Connect API → Takım Anahtarları → +** → ad: `Codemagic`, erişim: **App Manager** → oluştur. `.p8` dosyasını indir (yalnızca bir kez indirilebilir), **Issuer ID** ve **Key ID**'yi not al.
4. Codemagic → **Team settings → Team integrations → Developer Portal → Connect** → Issuer ID, Key ID ve `.p8` dosyasını gir. **Anahtar adı: `codemagic`** (tam olarak böyle).
5. Codemagic → **Code signing identities → iOS certificates → Generate certificate** (Apple Distribution) ve **iOS provisioning profiles → Fetch profiles** (gerekirse App Store türünde profil oluşturur).
6. **Start new build → ios-release.** Derleme bitince IPA otomatik olarak TestFlight'a yüklenir.

Mac gerekmez; derleme Codemagic'in Mac makinelerinde yapılır.

---

## 5. Oyunda değişiklik yapınca

1. claude.ai'deki web sürümünü güncelle ve yeni `index.html` dosyasını `game/index.html` olarak kaydet.
2. Değişikliği GitHub'a gönder.
3. Codemagic'te iki workflow'u yeniden çalıştır. Derleme numarası her seferinde otomatik artar.

Sürüm adını değiştirmek için (ör. 1.0.0 → 1.1.0):
- Android: `android/app/build.gradle` → `versionName`
- iOS: `ios/App/App.xcodeproj/project.pbxproj` → `MARKETING_VERSION` (iki yerde)

---

## Bilgisayarda denemek istersen (isteğe bağlı)

Node.js 24 veya üstü gerekir.

```bash
npm ci
npm run build        # www/ klasörünü üretir
npx cap sync         # android/ ve ios/ projelerine kopyalar
npx cap open android # Android Studio ile açar
```

İkon ya da açılış ekranını değiştirirsen `resources/` klasöründeki görselleri güncelleyip `npm run assets` çalıştır.
