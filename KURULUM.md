# Koru&Cuisine — Rezervasyon Sistemi Kurulumu

Bu paket üç parçadan oluşur:

| Dosya | Ne işe yarar |
|---|---|
| `index.html` | Restoranın sitesi. "Rezervasyon" butonu Tarih → Saat → Misafir → Tamamla akışını açar (TR / EN / DE). |
| `panel.html` | Her çalışanın kendi şifresiyle girdiği yönetim paneli (Personel / Müdür yetkisi). Talepleri görür, onaylar, reddeder, geldi/gelmedi işaretler. |
| `apps-script/Code.gs` | Arka uç. Google Sheets'e bağlı çalışır; rezervasyonlar bir Google tablosuna kaydedilir. |

Kurulum yaklaşık 15 dakika sürer. Restoranın **kendi Google hesabıyla** yapılması önerilir (tablo ve e-postalar o hesaba ait olur).

---

## 1. Google tablosunu oluşturun

1. [sheets.google.com](https://sheets.google.com) adresinde boş bir tablo açın.
2. Adını **Koru Rezervasyonlar** yapın.

## 2. Arka uç kodunu yapıştırın

1. Tabloda **Uzantılar → Apps Script** menüsünü açın.
2. Açılan `Kod.gs` dosyasındaki her şeyi silin.
3. `apps-script/Code.gs` dosyasının tamamını kopyalayıp yapıştırın.
4. Üstteki **disket simgesiyle** kaydedin.

## 3. Kurulumu çalıştırın

1. Üstteki fonksiyon listesinden **setup** seçin ve **Çalıştır**'a basın.
2. Google izin isteyecek: **İzinleri gözden geçir** → hesabınızı seçin.
3. "Google bu uygulamayı doğrulamadı" uyarısı çıkarsa: **Gelişmiş → Koru Rezervasyonlar'a git (güvenli değil)** → **İzin ver**. Bu uyarı, kodu kendiniz yazdığınız için çıkar; normaldir.
4. Alttaki **Yürütme günlüğü**'nde şu satırı göreceksiniz:
   `Panel şifresi: xxxxxxxxxxxx`
   **Bu sahip şifresini not alın.** Panele ilk bununla girip çalışanları Yönetim → Kullanıcılar bölümünden eklersiniz.

Tablonuzda artık üç sekme var: **Rezervasyonlar**, **Ayarlar**, **Kapalı Günler**.

## 4. Web uygulaması olarak yayınlayın

1. Apps Script'te sağ üstten **Dağıt → Yeni dağıtım**.
2. Tür olarak **Web uygulaması** seçin.
3. **Şu kullanıcı olarak yürüt:** Ben
4. **Erişimi olanlar:** Herkes
5. **Dağıt**'a basın ve verilen **Web uygulaması URL'sini** kopyalayın (`https://script.google.com/macros/s/…/exec`).

Bu adresi iki dosyaya yapıştırın:

- `index.html` içinde:
  ```js
  const BOOKING_API = "BURAYA_URL";
  ```
- `panel.html` içinde:
  ```js
  const API = "BURAYA_URL";
  ```

Aynı dosyada restoranın WhatsApp numarasını da güncelleyin (`index.html`):
```js
const PHONE="905xxxxxxxxx"; // ülke koduyla, boşluksuz
```

## 5. Ayarlar sekmesini doldurun

Tablodaki **Ayarlar** sekmesinde her satırın açıklaması yazılı. En önemlileri:

| Ayar | Örnek | Açıklama |
|---|---|---|
| `bildirim_eposta` | ekip@koru.com | Her yeni talep bu adrese e-postayla gelir |
| `whatsapp` | 905xxxxxxxxx | Misafirin "WhatsApp ile gönder" yedeği bu numaraya gider |
| `ogle` / `aksam` / `bar` | 12:00-16:00 | İlk ve son rezervasyon saati. Boş bırakılan öğün kapanır |
| `aralik_dk` | 30 | Saat seçenekleri arası |
| `oturma_dk` | 120 | Bir masanın dolu sayıldığı süre |
| `alanlar` | Ana Salon\|Sigara içilmeyen alan\|40;Bar\|Sigara içilmeyen alan\|16 | Alan adı \| açıklama \| **kişi kapasitesi** |
| `alanlar_en` / `alanlar_de` | Main Dining Room\|Non-smoking area;… | Alanların İngilizce/Almanca adları, **aynı sırayla** |
| `max_kisi` | 8 | Online en fazla kişi; üstü telefona yönlendirilir |
| `ileri_gun` | 60 | Kaç gün ilerisine rezervasyon alınır |
| `son_dk` | 60 | Bugün için en az kaç dakika önceden |
| `kapali_gunler` | Pzt | Haftalık kapalı gün(ler) |
| `telefon` / `adres` / `eposta` | 0232 … / … | Sitede ve misafir e-postalarında görünen iletişim bilgileri |
| `harita` / `instagram` | maps.app.goo.gl/… | Sitedeki "Yol tarifi al" ve Instagram bağlantıları |
| `saat_tr` / `saat_en` / `saat_de` | Her gün 12:00 – 00:00 | Sitede görünen çalışma saatleri |
| `sirket_unvani` / `mersis` / `kep` | | KVKK metnine otomatik yazılır |
| `web` | https://serincodess.github.io/koru-cuisine/ | Değerlendirme e-postalarındaki bağlantı bu adrese gider |
| `degerlendirme` | evet | Ziyaretten sonraki gün 12:00'de misafire değerlendirme e-postası (hayır yazarsanız kapanır) |
| `google_yorum` | https://g.page/r/…/review | 4–5 puan veren misafire "Google'da paylaşın" düğmesi gösterilir |
| `hatirlatma` | evet | Rezervasyondan bir gün önce onaylı misafire "Geliyorum / Gelemeyeceğim" bağlantılı hatırlatma e-postası (hayır yazarsanız kapanır) |
| `hatirlatma_saat` | 11 | Hatırlatmaların gönderildiği saat. Değiştirirseniz Apps Script'te `kurTemizlik` fonksiyonunu bir kez çalıştırın |
| `misafir_etiketleri` | VIP\|Düzenli\|Vejetaryen… | Misafir kartındaki hazır etiketler. Alerji ve sağlık bilgisi etiket olarak tutulmaz |
| `bildirim_ntfy` | koru-x7k2p9 | Telefon kilit ekranı bildirimi için ntfy konu adı (aşağıdaki "Telefona anlık bildirim" bölümü). Tahmin edilemez bir ad seçin |
| `konum` | 38.3880,27.0490 | Restoranın enlem,boylam değeri; panelde hava durumu bu konuma göre gösterilir |
| `grup_esik` | 6 | Bu kişi sayısı ve üzeri panelde "Büyük grup · arayarak doğrula" diye işaretlenir |
| `alerji_sil_gun` | 2 | Alerji bilgisi ziyaretten kaç gün sonra otomatik silinir |
| `saklama_gun` | 730 | Ad, telefon, e-posta ve fatura bilgisi kaç gün sonra anonimleştirilir |
| `grup_telefon` / `grup_eposta` | | 9+ kişilik gruplar için gösterilir |
| `genel_bilgi`, `kiyafet` (+ `_en`, `_de`) | | Formdaki bilgilendirme kutuları |

**Etkinlikler** sekmesine maç, konser, festival gibi o günü etkileyecek olayları yazın (Tarih, Etkinlik, Not). Panelde o günün başında etiket olarak görünür. Resmi tatiller, bayramlar, Sevgililer Günü, Anneler/Babalar Günü ve yılbaşı gecesi panelde kendiliğinden görünür.

### Telefona anlık bildirim (ntfy)

Panel kapalıyken de yeni talep ve bekleme listesinde açılan yer telefonun kilit ekranına düşsün diye ücretsiz **ntfy** uygulaması kullanılır:

1. Telefona **ntfy** uygulamasını kurun (App Store / Google Play, ücretsiz, hesap gerekmez).
2. Uygulamada **+** → konu adı olarak tahmin edilemez bir ad yazın, ör. `koru-x7k2p9` → Abone ol. Bildirimleri görmesi gereken her telefonda aynı adla abone olun.
3. Aynı adı tablodaki **Ayarlar** sekmesinde `bildirim_ntfy` satırına yazın.

Bildirime dokununca panel açılır. Konu adı bilen herkes bildirimleri görebileceği için kısa ya da tahmin edilebilir bir ad seçmeyin; bildirimde yalnızca ad, saat ve kişi sayısı bulunur, telefon ve e-posta yer almaz.

**Kapalı Günler** sekmesine tam gün kapalı olduğunuz tarihleri `2026-12-31` biçiminde yazın.

Ayarları değiştirdiğinizde site ve panel bir sonraki açılışta yeni değerleri kullanır; yeniden dağıtım gerekmez.

## 6. (Önerilir) Bot koruması — Cloudflare Turnstile

Sahte rezervasyonları engeller. Ücretsizdir.

1. [dash.cloudflare.com](https://dash.cloudflare.com) → hesap açın → **Turnstile → Add widget**.
2. Alan adı olarak sitenin adresini girin (ör. `serincodess.github.io` ya da kendi alan adınız).
3. **Site Key**'i `index.html` içine yazın:
   ```js
   const TURNSTILE_SITEKEY = "0x4AAA…";
   ```
4. **Secret Key**'i Apps Script'te `setTurnstileSecret` fonksiyonundaki `SECRET` değerine yazın, fonksiyonu seçip bir kez **Çalıştır**'a basın. (Sonra o satırı tekrar `buraya-turnstile-secret-key` yapabilirsiniz; anahtar kaydedilmiştir.)

Turnstile kurulmazsa sistem yine çalışır; telefon başına 6 saatte en fazla 3 talep sınırı ve gizli tuzak alanı yine devrededir.

## 7. Siteyi GitHub Pages'te yayınlayın

1. GitHub'da (`SerinCodeSS`) yeni bir depo açın, ör. `koru`.
2. Bu paketteki `index.html`, `panel.html`, `404.html`, `robots.txt` ile `img/`, `menu/` ve `fonts/` klasörlerini yükleyin. (`apps-script/` ve `KURULUM.md` yüklenmese de olur.)
3. **Settings → Pages → Branch: main / root → Save**.
4. Birkaç dakika sonra site `https://serincodess.github.io/koru/` adresinde açılır, panel de `…/koru/panel.html` adresinde.

Kendi alan adınızı (ör. `koru.com.tr`) bağlamak isterseniz Pages ayarındaki **Custom domain** alanını kullanın; bu durumda Turnstile'a da o alan adını ekleyin.

## 8. Paneli kullanma

### Kişisel giriş ve yetkiler

Panelde herkes kendi şifresiyle girer; ortak şifre yoktur.

- **Sahip şifresi:** 3. adımda `setup` çalıştığında çalıştırma günlüğünde gösterilen şifredir (Script Özellikleri'nde `ADMIN_KEY` olarak saklanır). Bununla girip kullanıcıları ekleyin; kimseyle paylaşmayın.
- **Yönetim → Kullanıcılar:** ad soyad ve rol (**Personel** ya da **Müdür**) girip **Kullanıcı ekle**ye basın. Şifre otomatik üretilir ve **yalnızca bir kez** gösterilir; kopyalayıp çalışana iletin. Unutulursa **Şifre yenile**, işten ayrılan için **Kapat** (erişim hemen kesilir).
- **Personel:** Gün, Talepler, Ara, + Rezervasyon. Ciroyu, raporları, işlem geçmişini ve kullanıcıları göremez; kapatılmış günde değişiklik yapamaz.
- **Müdür:** her şey. Şifreler tabloda açık yazılmaz, yalnızca şifrelenmiş hali (`Kullanıcılar` sekmesi) tutulur.

### Hatırlatma ve teyit

- Her gün `hatirlatma_saat`'te, ertesi gün gelecek ve e-postası olan **onaylı** misafirlere kendi dilinde hatırlatma gider. E-postada iki düğme vardır: **Geliyorum** ve **Gelemeyeceğim, iptal et**. Son 12 saat içinde yapılan rezervasyonlara hatırlatma gönderilmez.
- Misafir "Geliyorum" derse kartında yeşil **Geleceğini teyit etti** etiketi çıkar. İptal ederse rezervasyon "İptal" olur, yer bekleme listesine açılır, ekibe telefon bildirimi ve e-posta gider.
- E-postası olmayan ya da yanıt vermeyen misafirler için Gün ekranında (bugün ve sonraki iki gün) **Hatırlatma** kutusu çıkar: **WhatsApp ile hatırlat** listesinde her misafirin hazır mesajı tek dokunuşla açılır; mesajda aynı "Geliyorum / İptal" bağlantısı vardır.
- Rezervasyonun tarihi ya da saati değişirse teyit sıfırlanır ve yeni tarih için yeniden hatırlatılır.

### Misafir kartı

- Kartlarda misafirin adına dokununca **misafir kartı** açılır: kaç kez geldiği, toplam kaç kişiyle geldiği, ortalama puanı, gelmediği/iptal ettiği rezervasyonlar ve tüm rezervasyon geçmişi (personel notları ve yorumlarıyla).
- **Etiketler** (VIP, Düzenli, Vejetaryen, Pencere kenarı, Dikkat…) ve **Tercihler** notu buradan eklenir; misafirin her rezervasyonunda kartında, servis listesinde ve "+ Rezervasyon" ekranında görünür. Hazır etiketler `misafir_etiketleri` ayarından değiştirilir; karttan özel etiket de eklenebilir.
- Misafir telefon numarasıyla tanınır (son 10 hane). "+ Rezervasyon"da telefon yazılınca tanıdık misafir çıkar; adı ve e-postası kendiliğinden dolar.
- **KVKK:** alerji, hastalık gibi sağlık bilgileri misafir kartına yazılmaz (bunlar rezervasyonda açık rızayla alınır ve 2 gün sonra silinir). Saklama süresinde hiç rezervasyonu kalmayan misafirin kartı gece temizliğinde silinir. Bilgiler tablodaki **Misafirler** sekmesinde tutulur.

### İşlem geçmişi

Her işlem kimin yaptığı ve saatiyle **İşlem Geçmişi** sekmesine yazılır: rezervasyon ekleme, onay/ret, durum değişikliği, düzenleme (eski → yeni değer), personel notu, ciro girişi ve değişikliği, gün kapanışı, kullanıcı işlemleri. Kartlardaki **Geçmiş** düğmesi o rezervasyonun geçmişini gösterir; **Yönetim → İşlem geçmişi** tümünü tarih aralığı ve arama ile listeler.

### Gün sonu kapanışı

Müdür, geçmiş ya da bugünkü günün altında **Günü kapat**a basar. "Geldi/Gelmedi" işaretlenmemiş rezervasyon veya girilmemiş ciro varsa önce uyarı çıkar; ikinci basışta yine de kapatılır. Kapanan günde personel değişiklik yapamaz; müdür yapabilir ve bu işlem geçmişe "[kapalı gün]" diye yazılır. **Yeniden aç** ile kapanış geri alınır. Kayıtlar **Gün Kapanışı** sekmesinde tutulur.

### Hava durumu ve özel günler

Gün ekranının başında o günün hava tahmini (en yüksek/en düşük sıcaklık, yağış ihtimali, rüzgâr; 16 gün ileriye kadar) görünür. Yağış ihtimali %50 ve üzeri, rüzgâr 35 km/s ve üzeri ya da en yüksek sıcaklık 14°'nin altındaysa "Teras için uygun olmayabilir" uyarısı çıkar. Yanında resmi tatil, bayram, özel gün ve Etkinlikler sekmesine yazdığınız olaylar etiket olarak görünür. Hava verisi ücretsiz Open-Meteo servisinden gelir, anahtar gerekmez.

### Panelin düzeni

- **Bilgisayarda** solda menü vardır (sol üstteki düğmeyle daralır), **telefonda** altta sekme çubuğu; ortadaki **+** yeni rezervasyon açar.
- **Hafta şeridi:** Gün ekranında haftanın her günü için kişi sayısı görünür; güne dokununca o gün açılır. Turuncu nokta onay bekleyen talep demektir.
- **Rezervasyon satırı:** kapalıyken saat, ad, kişi, alerji/etiket ve o an gereken düğme (Onayla, Geldi…) görünür. Satıra dokununca telefon, not, WhatsApp, düzenleme ve geçmiş açılır. Saati 15 dakika geçen onaylı misafirde "gecikti" etiketi çıkar.
- **Geri al:** "Geldi/Gelmedi"den sonra altta çıkan **Geri al** ile işaret geri alınır. **Reddet** ve **İptal** önce onay sorar, çünkü misafire e-posta gider.
- **Yer kontrolü:** yeni rezervasyon eklerken seçilen saat ve alanda kaç kişilik yer kaldığı yazar. Yer yetmiyorsa ilk **Kaydet** uyarır, ikincisi yine de kaydeder.
- **Hızlı geçiş (bilgisayar):** **Ctrl+K** ile misafir adı, telefon, tarih (24.12) ya da ekran adı yazıp doğrudan gidilir. Kısayollar: **N** yeni rezervasyon, **/** arama, **← →** gün değiştirme.

### Ekranlar

- **Gün:** seçili günün rezervasyonları, servis bazında kişi sayıları, duruma göre filtre. **Servis listesi** düğmesi mutfak ve salon için yazdırılabilir günlük liste açar (alerjiler kırmızı, özel günler ve personel notları görünür).
- **Talepler:** bugün ve sonrası için onay bekleyen talepler ve **bekleme listesi**. Panel 30 saniyede bir kendini yeniler.
- **Bekleme listesi:** sitede dolu bir saat seçen misafir sıraya girebilir. Bir rezervasyon iptal edilip yer açılınca kartta **Yer var** etiketi çıkar ve restorana e-posta gider; **Yer ver** ile onaylanır, misafire onay e-postası gider. **Listeden çıkar** misafire kibar bir bilgi e-postası gönderir.
- **Misafir geçmişi:** aynı telefon numarasıyla gelen misafirin kartında kaçıncı ziyareti olduğu, son ziyareti, verdiği puan, gelmediği ve iptal ettiği rezervasyonlar görünür.
- **Düzenle:** saat, tarih, alan, kişi sayısı, ad, telefon, e-posta ve not değiştirilebilir. Kapasite aşılıyorsa panel uyarır; ikinci kez Kaydet'e basarsanız yine de kaydedilir. Saat/tarih/kişi değişirse misafire (isterseniz) güncelleme e-postası gider.
- **Ara:** isim, telefonun bir kısmı, e-posta ya da rezervasyon numarasıyla geçmiş ve gelecek tüm kayıtlarda arama.
- **Yönetim → Rezervasyon:** seçilen dönemde rezervasyon ve kişi sayısı, gelmeme ve iptal oranı, tekrar gelen misafir oranı, ortalama masa büyüklüğü, kaç gün önceden rezervasyon yapıldığı, günlere/saatlere/öğüne/alana/kanala/dile göre dağılım, özel günler ve misafir değerlendirmeleri.
- **Bildirim (zil):** açıkken yeni talep ya da bekleme listesinde yer açıldığında panel sesli uyarır ve telefon titrer; bilgisayarda tarayıcı bildirimi de gösterir. Panelin bir sekmede açık kalması gerekir. Panel kapalıyken de restoranın e-postasına bildirim gider.
- **Değerlendirmeler:** "Geldi" işaretlenen ve e-postası olan misafire ertesi gün 12:00'de kısa bir değerlendirme e-postası gider. Aynı misafir sonraki rezervasyonunu yaptığında, önceki ziyaretini değerlendirmediyse onay ekranında "Son ziyaretinizden memnun kaldınız mı?" diye sorulur. Puanlar tablodaki **Değerlendirmeler** sekmesine yazılır; 3 ve altı puanlar restorana e-postayla bildirilir.
- **Ciro (Müdür):** Gün ekranında geçmiş ve bugünkü günler için **Ciro gir** kartı çıkar. Nakit, kredi kartı, yemek kartı ve havale/diğer tutarlarını, isterseniz adisyon ve misafir sayısını girin; toplam kendiliğinden hesaplanır. Aynı gün tekrar girilirse üzerine yazılır. Tutarlar tablodaki **Ciro** sekmesine kaydedilir.
- **Ciro raporu:** Yönetim → **Ciro** sekmesinde seçilen dönemin toplam cirosu, günlük ortalama, kişi başı ve adisyon başı harcama, en yüksek gün, ödeme türü dağılımı, haftanın günlerine göre ortalama ve yılın aylık ciro tablosu (önceki aya göre değişimle) görünür. **Excel (CSV)** düğmeleri günlük ve aylık dökümü muhasebeye gönderilecek şekilde indirir (Türkçe Excel'de doğrudan açılır). Kişi başı harcamada misafir sayısı girilmediyse "Geldi" işaretlenen rezervasyonlardaki kişi sayısı kullanılır; walk-in misafirler dahil olsun istiyorsanız misafir sayısını girin.
- **Büyük gruplar:** `grup_esik` ve üzeri kişilik rezervasyonlar "arayarak doğrula" etiketiyle görünür; ön ödeme alınmaz, telefonla teyit edilir.
- **Onayla:** durum "Onaylandı" olur, misafirin e-postası varsa kendi dilinde onay e-postası gider. Ardından **WhatsApp onayı** butonuyla misafire hazır mesajı tek dokunuşla gönderebilirsiniz.
- **Reddet:** misafire (e-postası varsa) bilgi gider; **WhatsApp ile bildir** butonu da çıkar.
- **Geldi / Gelmedi / İptal**, **Geri al**, **Hatırlat** (aynı gün için WhatsApp hatırlatması).
- **Personel notu:** masa numarası, tercih vb. yazın; kutudan çıkınca kaydedilir.
- **+ Rezervasyon:** telefonla, WhatsApp'tan veya yüz yüze gelen rezervasyonları ekleyin (telefonda sağ alttaki yuvarlak + düğmesi). Bunlar kapasite sınırına takılmaz.
- **Masa ataması:** Koru'nun masa düzeni gelince eklenecek; şimdilik masa numarasını personel notuna yazın.

Tabloyu doğrudan da düzenleyebilirsiniz: **Durum** sütununda açılır liste vardır ve satırlar duruma göre renklenir.

## 9. Bakım

- **Menüyü güncellemek:** yeni PDF'i `menu/koru-menu.pdf` olarak koyun ve sayfalarını `menu/sayfa-1.jpg`, `sayfa-2.jpg` … olarak kaydedin (telefonda bu görseller gösterilir). Sayfa sayısı değişirse `index.html` içindeki `FOOD_PAGES` değerini güncelleyin. İçecek menüsü için `menu/icecek-menu.pdf` + `menu/icecek-1.jpg …` koyun, `DRINK_PAGES` sayısını ve `HAS_DRINK = true` yapın.
- **Bayram günleri:** Takvimdeki dini bayram işaretleri `index.html` içindeki `BK_HOL_Y` listesindedir (şu an 2027 Ramazan ve Kurban Bayramı). Her yıl Diyanet takvimine göre yeni yılın tarihlerini ekleyin.
- **Gece temizliği:** `setup` her gece 03:00'te çalışan `gunlukTemizlik` görevini kurar (Apps Script → Tetikleyiciler'de görünür). Alerji bilgisi ziyaretten 2 gün sonra silinir, 2 yıldan eski kayıtların kişisel bilgileri anonimleştirilir. Süreler Ayarlar'dan değiştirilebilir.
- **Hatalı şifre denemeleri:** her hatalı denemede panel yavaşlar (çok sayıda denemede 4 saniye bekletir). Doğru şifre hiçbir zaman kilitlenmez; biri şifre denese bile çalışanlar panelden atılmaz.
- **Haftalık yedek:** her pazartesi 04:00'te tablonun bir kopyası Drive'daki **Koru&Cuisine Yedekler** klasörüne alınır, son 8 kopya saklanır. Ayrıca Google E-Tablolar'da **Dosya → Sürüm geçmişi** ile istediğiniz saate geri dönebilirsiniz.
- **E-posta kotası:** ücretsiz Gmail hesabı günde yaklaşık 100, Google Workspace hesabı 1.500 alıcıya e-posta gönderebilir. Kalan hak 25'in altına inerse panelde müdüre uyarı çıkar; değerlendirme e-postaları kalan hak 20'nin altındayken ertelenir (onay e-postalarına yer kalsın diye) ve 3 gün içinde telafi edilir. Restoran yoğunlaşınca Workspace hesabına geçmeniz önerilir.
- **Aynı anda düzenleme:** iki kişi aynı rezervasyonu aynı anda düzenlerse ikinci kaydeden "başka biri değiştirdi" uyarısı alır; böylece biri diğerinin değişikliğini fark etmeden silemez.
- **Sahip şifresini değiştirmek:** Apps Script'te `setAdminKey` içindeki `NEW_KEY` değerini (en az 8 karakter) yazıp bir kez çalıştırın. Çalışan şifreleri panelden **Şifre yenile** ile değişir.
- **Kodu güncellediyseniz:** **Dağıt → Dağıtımları yönet → kalem simgesi → Sürüm: Yeni sürüm → Dağıt**. Adres aynı kalır.

## 10. KVKK

- Sitedeki KVKK Aydınlatma Metni, Açık Rıza Metni ve Çerez Politikası bu sistemin topladığı verilere göre yazılmıştır. İçlerindeki **[Şirket unvanı], [Açık adres], [e-posta], [KEP adresi], [MERSİS no]** alanlarını doldurun.
- Alerji bilgisi sağlık verisidir; sistem yalnızca misafir ayrıca açık rıza verdiğinde kaydeder (tabloda "Sağlık Verisi Rızası: Var").
- Fatura bilgisi T.C. kimlik / vergi numarası içerir. Tabloyu yalnızca yetkili personelle paylaşın.
- Metinlerin yayına almadan önce bir hukukçu tarafından gözden geçirilmesi önerilir.

## Sorun giderme

| Belirti | Çözüm |
|---|---|
| Misafir "WhatsApp ile iletin" ekranını görüyor | `BOOKING_API` boş ya da yanlış. Adresin `/exec` ile bittiğini kontrol edin. |
| Panel "Sisteme ulaşılamadı" diyor | `panel.html` içindeki `API` adresini kontrol edin. Dağıtımda erişim **Herkes** olmalı. |
| Panel "Şifre hatalı" diyor | Yürütme günlüğündeki şifreyi kullanın ya da `setAdminKey` ile yenileyin. |
| Panelde kırmızı "Bağlantı yok" şeridi | İnternet ya da Google geçici olarak yanıt vermiyor. Panel son verileri göstermeye ve kendini yeniden denemeye devam eder; işlem yaptıysanız şerit kalkınca tekrar kontrol edin. |
| Saatler hep "dolu" görünüyor | Ayarlar → `alanlar` satırında kapasiteleri (üçüncü değer) kontrol edin. |
| Claude önizlemesinde rezervasyon tabloya düşmüyor | Normal. Önizleme dış sunuculara veri gönderemez; misafir WhatsApp yedeğine yönlendirilir. Sistem GitHub Pages'te tam çalışır. |
