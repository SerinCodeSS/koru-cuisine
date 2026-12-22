/**
 * Koru&Cuisine — Rezervasyon sistemi (Google Sheets + Apps Script)
 * ---------------------------------------------------------------
 * Bu dosyayı Google Sheets > Uzantılar > Apps Script içine yapıştırın.
 * Kurulum adımları için KURULUM.md dosyasına bakın.
 *
 * Sayfalar (sekme):
 *   Rezervasyonlar  – her talep bir satır; "Durum" sütunu panelden veya tablodan değiştirilebilir
 *   Ayarlar         – saatler, alanlar, kapasiteler, metinler (tablodan düzenlenir)
 *   Kapalı Günler   – tam gün kapalı tarihler (YYYY-AA-GG)
 *   Değerlendirmeler – misafirlerin ziyaret sonrası puanları ve yorumları
 *   Ciro           – günlük ciro (ödeme türüne göre), panelden girilir
 *   Kullanıcılar   – panel kullanıcıları ve rolleri (şifreler özet olarak saklanır)
 *   İşlem Geçmişi  – kim, ne zaman, neyi değiştirdi
 *   Gün Kapanışı   – müdürün kapattığı günler
 *   Etkinlikler    – maç, konser, fuar gibi yerel etkinlikler (panelde günün üstünde görünür)
 *   Misafirler     – misafir kartı: etiketler ve tercihler (telefon numarasına göre)
 */

const TZ = 'Europe/Istanbul';
const SH_RES = 'Rezervasyonlar';
const SH_SET = 'Ayarlar';
const SH_OFF = 'Kapalı Günler';
const SH_FB = 'Değerlendirmeler';
const SH_REV = 'Ciro';
const SH_USR = 'Kullanıcılar', USR_COLS = ['Ad', 'Rol', 'Şifre Özeti', 'Aktif', 'Oluşturulma', 'Son Giriş'];
const SH_LOG = 'İşlem Geçmişi', LOG_COLS = ['Zaman', 'Kullanıcı', 'Rol', 'İşlem', 'Kayıt', 'Tarih', 'Ayrıntı'];
const SH_DAY = 'Gün Kapanışı', DAY_COLS = ['Tarih', 'Durum', 'Kapatan', 'Zaman', 'Ciro', 'Kişi', 'Not'];
const SH_EVT = 'Etkinlikler', EVT_COLS = ['Tarih (YYYY-AA-GG)', 'Etkinlik', 'Not'];
const SH_GST = 'Misafirler', GST_COLS = ['Anahtar', 'Telefon', 'Ad Soyad', 'Etiketler', 'Tercihler', 'Güncelleme', 'Güncelleyen'];
const ROLES = ['Müdür', 'Personel'];
const MANAGER_ONLY = ['report', 'revenue', 'revenueSave', 'closeDay', 'reopenDay', 'users', 'userAdd', 'userSet', 'audit'];
let USER = null;   // panel isteğini yapan kişi
const REV_COLS = ['Tarih', 'Nakit', 'Kredi Kartı', 'Yemek Kartı', 'Havale / Diğer', 'Toplam', 'Adisyon', 'Misafir', 'Not', 'Güncelleme'];
const FB_COLS = ['Tarih', 'Rezervasyon', 'Ziyaret Tarihi', 'Ad Soyad', 'Telefon', 'Puan', 'Yorum', 'Kaynak', 'Dil'];

const COLS = ['ID', 'Oluşturulma', 'Tarih', 'Saat', 'Öğün', 'Alan', 'Kişi', 'Ad', 'Soyad', 'Telefon', 'E-posta',
  'Özel Gün', 'Alerji / Not', 'Sağlık Verisi Rızası', 'Fatura', 'Fatura Bilgisi', 'Durum', 'Personel Notu',
  'Güncelleme', 'Dil', 'Kaynak', 'Değerlendirme', 'Teyit'];
const C = {}; COLS.forEach((c, i) => C[c] = i);

const STATUSES = ['Yeni', 'Onaylandı', 'Geldi', 'Gelmedi', 'İptal', 'Reddedildi', 'Bekleme listesi'];
const ACTIVE = ['Yeni', 'Onaylandı', 'Geldi'];            // kapasiteden düşen durumlar
const WEEKDAYS = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];

const DEFAULTS = [
  ['restoran_adi', 'Koru&Cuisine', 'Misafirlere ve e-postalarda görünen ad'],
  ['bildirim_eposta', '', 'Yeni talepler bu adrese e-postalanır (birden fazla için virgül)'],
  ['whatsapp', '', 'Restoranın WhatsApp numarası (ülke koduyla, boşluksuz)'],
  ['ogle', '12:00-16:00', 'Öğle yemeği ilk ve son rezervasyon saati (boşsa kapalı)'],
  ['aksam', '18:00-22:00', 'Akşam yemeği ilk ve son rezervasyon saati (boşsa kapalı)'],
  ['bar', '23:00-23:00', 'Bar ilk ve son saat (boşsa kapalı)'],
  ['bar_etiket', '23:00 - 00:00', 'Bar saatinin misafire görünen yazısı'],
  ['aralik_dk', '30', 'Saat seçenekleri arası (dakika)'],
  ['oturma_dk', '120', 'Bir rezervasyonun masayı tuttuğu süre (dakika)'],
  ['alanlar', 'Ana Salon|Sigara içilmeyen alan|40;Bar|Sigara içilmeyen alan|16',
    'Alan adı | kısa açıklama | kapasite (kişi). Alanları noktalı virgülle ayırın'],
  ['alanlar_en', 'Main Dining Room|Non-smoking area;Bar|Non-smoking area', 'Alanların İngilizce adı | açıklaması (alanlar ile aynı sırada)'],
  ['alanlar_de', 'Hauptsaal|Nichtraucherbereich;Bar|Nichtraucherbereich', 'Alanların Almanca adı | açıklaması (alanlar ile aynı sırada)'],
  ['max_kisi', '8', 'Online alınabilecek en fazla kişi (üstü için telefona yönlendirilir)'],
  ['ileri_gun', '60', 'Kaç gün ilerisine kadar rezervasyon alınır'],
  ['son_dk', '60', 'Bugün için en az kaç dakika önceden rezervasyon alınır'],
  ['kapali_gunler', '', 'Haftalık kapalı günler, örn: Pzt  (Pzt,Sal,Çar,Per,Cum,Cmt,Paz)'],
  ['telefon', '', 'Restoranın telefonu (misafir e-postalarında görünür)'],
  ['adres', '', 'Restoranın adresi (misafir e-postalarında görünür)'],
  ['eposta', '', 'Sitede ve KVKK metninde görünen iletişim e-postası'],
  ['harita', '', 'Google Haritalar paylaşım linki (sitede "Yol tarifi al")'],
  ['instagram', '', 'Instagram adresi, örn: https://instagram.com/korucuisine'],
  ['saat_tr', 'Her gün 12:00 – 00:00', 'Sitede görünen çalışma saatleri (Türkçe)'],
  ['saat_en', 'Daily, 12 pm – midnight', 'Çalışma saatleri (İngilizce)'],
  ['saat_de', 'Täglich 12:00 – 24:00 Uhr', 'Çalışma saatleri (Almanca)'],
  ['sirket_unvani', '', 'KVKK metni için şirket unvanı'],
  ['mersis', '', 'KVKK metni için MERSİS no'],
  ['kep', '', 'KVKK metni için KEP adresi'],
  ['alerji_sil_gun', '2', 'Alerji/sağlık bilgisi ziyaretten kaç gün sonra silinir (KVKK)'],
  ['saklama_gun', '730', 'Kişisel bilgiler (ad, telefon, e-posta, fatura) ziyaretten kaç gün sonra anonimleştirilir'],
  ['web', 'https://serincodess.github.io/koru-cuisine/', 'Sitenin adresi (e-postalardaki bağlantılar için)'],
  ['degerlendirme', 'evet', 'Ziyaretten sonraki gün misafire değerlendirme e-postası gönderilsin mi? (evet / hayır)'],
  ['google_yorum', '', 'Google yorum bağlantısı (4-5 puan veren misafire gösterilir)'],
  ['hatirlatma', 'evet', 'Rezervasyondan bir gün önce misafire "Geliyorum / İptal" bağlantılı hatırlatma e-postası (evet / hayır)'],
  ['hatirlatma_saat', '11', 'Hatırlatma e-postalarının gönderildiği saat (0-23)'],
  ['misafir_etiketleri', 'VIP|Düzenli|Basın|Vejetaryen|Vegan|Pencere kenarı|Teras|Sessiz masa|Çocuklu|Dikkat', 'Misafir kartındaki hazır etiketler (| ile ayırın). Alerji ve sağlık bilgisi etiket olarak tutulmaz'],
  ['bildirim_ntfy', '', 'Telefona anlık bildirim için ntfy konu adı (KURULUM.md → Telefon bildirimi). Boşsa kapalı'],
  ['konum', '38.3880,27.0490', 'Hava durumu için restoranın konumu (enlem,boylam)'],
  ['grup_esik', '6', 'Bu kişi sayısı ve üzeri panelde "Büyük grup · arayarak doğrula" olarak işaretlenir'],
  ['grup_telefon', '', '9+ kişilik gruplar için telefon (boşsa genel telefon kullanılır)'],
  ['grup_eposta', '', '9+ kişilik gruplar için e-posta (boşsa genel e-posta kullanılır)'],
  ['genel_bilgi', 'Restoranımız 12:00 – 00:00 arası hizmet vermektedir. Mutfağımız 23:30’da kapanmaktadır.', 'Formdaki "Genel Bilgilendirme" (Türkçe)'],
  ['genel_bilgi_en', 'We are open 12:00 – 00:00. The kitchen closes at 23:30.', 'Genel Bilgilendirme (İngilizce)'],
  ['genel_bilgi_de', 'Wir haben von 12:00 bis 24:00 Uhr geöffnet. Die Küche schließt um 23:30 Uhr.', 'Genel Bilgilendirme (Almanca)'],
  ['kiyafet', 'Smart casual. Şort, terlik ve eşofman kabul edilmemektedir.', 'Formdaki "Kıyafet Kuralı" (boşsa gösterilmez)'],
  ['kiyafet_en', 'Smart casual. Shorts, flip-flops and tracksuits are not permitted.', 'Kıyafet Kuralı (İngilizce)'],
  ['kiyafet_de', 'Smart Casual. Shorts, Badeschlappen und Trainingsanzüge sind nicht gestattet.', 'Kıyafet Kuralı (Almanca)'],
];

/* ================= KURULUM ================= */

/** İlk kurulumda bir kez çalıştırın. Sayfaları oluşturur ve panel şifresini üretir. */
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ss.setSpreadsheetTimeZone(TZ);

  let sh = ss.getSheetByName(SH_RES) || ss.insertSheet(SH_RES);
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, COLS.length).setValues([COLS]).setFontWeight('bold').setBackground('#3F1B1D').setFontColor('#EFDAC9');
    sh.setFrozenRows(1);
  } else {
    // eski kurulumda eksik kalan yeni sütun başlıklarını sona ekle
    const head = sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), COLS.length)).getDisplayValues()[0];
    COLS.forEach((c, i) => { if (!head[i]) sh.getRange(1, i + 1).setValue(c).setFontWeight('bold').setBackground('#3F1B1D').setFontColor('#EFDAC9'); });
  }
  sh.getRange(2, 1, sh.getMaxRows() - 1, COLS.length).setNumberFormat('@');
  const statusRule = SpreadsheetApp.newDataValidation().requireValueInList(STATUSES, true).build();
  sh.getRange(2, C['Durum'] + 1, sh.getMaxRows() - 1, 1).setDataValidation(statusRule);
  const colours = { 'Yeni': '#FCE8B2', 'Onaylandı': '#D9EAD3', 'Geldi': '#B6D7A8', 'Gelmedi': '#F4CCCC', 'İptal': '#EEEEEE', 'Reddedildi': '#EEEEEE', 'Bekleme listesi': '#D9E2F3' };
  const rng = sh.getRange(2, 1, sh.getMaxRows() - 1, COLS.length);
  const L = columnLetter(C['Durum'] + 1);
  const rules = Object.keys(colours).map(s => SpreadsheetApp.newConditionalFormatRule()
    .whenFormulaSatisfied('=$' + L + '2="' + s + '"').setBackground(colours[s]).setRanges([rng]).build());
  sh.setConditionalFormatRules(rules);

  let st = ss.getSheetByName(SH_SET) || ss.insertSheet(SH_SET);
  if (st.getLastRow() === 0) {
    st.getRange(1, 1, 1, 3).setValues([['Ayar', 'Değer', 'Açıklama']]).setFontWeight('bold');
    st.getRange(2, 1, DEFAULTS.length, 3).setNumberFormat('@').setValues(DEFAULTS);
    st.setFrozenRows(1); st.autoResizeColumns(1, 3);
  } else {
    const have = st.getRange(1, 1, st.getLastRow(), 1).getDisplayValues().map(r => r[0]);
    DEFAULTS.filter(d => have.indexOf(d[0]) < 0).forEach(d => st.appendRow(d));
  }

  let off = ss.getSheetByName(SH_OFF) || ss.insertSheet(SH_OFF);
  if (off.getLastRow() === 0) {
    off.getRange(1, 1, 1, 2).setValues([['Tarih (YYYY-AA-GG)', 'Not']]).setFontWeight('bold');
    off.getRange(2, 1, off.getMaxRows() - 1, 1).setNumberFormat('@');
    off.setFrozenRows(1);
  }

  let fb = ss.getSheetByName(SH_FB) || ss.insertSheet(SH_FB);
  if (fb.getLastRow() === 0) {
    fb.getRange(1, 1, 1, FB_COLS.length).setValues([FB_COLS]).setFontWeight('bold').setBackground('#3F1B1D').setFontColor('#EFDAC9');
    fb.getRange(2, 1, fb.getMaxRows() - 1, FB_COLS.length).setNumberFormat('@');
    fb.setFrozenRows(1);
  }

  let rv = ss.getSheetByName(SH_REV) || ss.insertSheet(SH_REV);
  if (rv.getLastRow() === 0) {
    rv.getRange(1, 1, 1, REV_COLS.length).setValues([REV_COLS]).setFontWeight('bold').setBackground('#3F1B1D').setFontColor('#EFDAC9');
    rv.getRange(2, 1, rv.getMaxRows() - 1, 1).setNumberFormat('@');
    rv.getRange(2, 2, rv.getMaxRows() - 1, 5).setNumberFormat('#,##0.00 ₺');
    rv.setFrozenRows(1);
  }

  [[SH_USR, USR_COLS], [SH_LOG, LOG_COLS], [SH_DAY, DAY_COLS], [SH_EVT, EVT_COLS], [SH_GST, GST_COLS]].forEach(([n, cols]) => {
    const x = ss.getSheetByName(n) || ss.insertSheet(n);
    if (x.getLastRow() === 0) {
      x.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold').setBackground('#3F1B1D').setFontColor('#EFDAC9');
      x.getRange(2, 1, x.getMaxRows() - 1, cols.length).setNumberFormat('@');
      x.setFrozenRows(1);
    }
  });

  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('PW_SALT')) props.setProperty('PW_SALT', Utilities.getUuid());
  if (!props.getProperty('FB_SECRET')) props.setProperty('FB_SECRET', Utilities.getUuid() + Utilities.getUuid());
  if (!props.getProperty('ADMIN_KEY')) {
    const key = Utilities.getUuid().replace(/-/g, '').slice(0, 12);
    props.setProperty('ADMIN_KEY', key);
  }
  kurTemizlik();
  Logger.log('Sahip (yönetici) şifresi: ' + props.getProperty('ADMIN_KEY') + '  — panelden Yönetim → Kullanıcılar ile personele ayrı şifre verin.');
  Logger.log('Kurulum tamam. Şimdi Dağıt > Yeni dağıtım > Web uygulaması.');
}

/** Her gece 03:00–04:00 arası çalışan KVKK temizliğini kurar (setup bunu kendisi çağırır). */
function kurTemizlik() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'gunlukTemizlik').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('gunlukTemizlik').timeBased().everyDays(1).atHour(3).inTimezone(TZ).create();
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'degerlendirmeGonder').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('degerlendirmeGonder').timeBased().everyDays(1).atHour(12).inTimezone(TZ).create();
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'hatirlatmaGonder').forEach(t => ScriptApp.deleteTrigger(t));
  const hh = Math.min(22, Math.max(6, parseInt(settings().hatirlatma_saat, 10) || 11));
  ScriptApp.newTrigger('hatirlatmaGonder').timeBased().everyDays(1).atHour(hh).inTimezone(TZ).create();
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'haftalikYedek').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('haftalikYedek').timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(4).inTimezone(TZ).create();
  Logger.log('Gece temizliği, değerlendirme e-postaları ve haftalık yedek kuruldu.');
}

/** Her pazartesi tablonun bir kopyasını Drive'daki "Koru&Cuisine Yedekler" klasörüne alır; son 8 kopya tutulur. */
function haftalikYedek() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const name = 'Koru&Cuisine Yedekler';
  const it = DriveApp.getFoldersByName(name);
  const folder = it.hasNext() ? it.next() : DriveApp.createFolder(name);
  DriveApp.getFileById(ss.getId()).makeCopy(ss.getName() + ' — yedek ' + Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'), folder);
  const files = []; const fi = folder.getFiles(); while (fi.hasNext()) files.push(fi.next());
  files.sort((a, b) => b.getDateCreated() - a.getDateCreated()).slice(8).forEach(f => f.setTrashed(true));
}

/** KVKK: alerji/sağlık bilgisini ziyaretten kısa süre sonra siler, eski kayıtların kişisel bilgilerini anonimleştirir. */
function gunlukTemizlik() {
  const s = settings();
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SH_RES);
  if (!sh || sh.getLastRow() < 2) return;
  const dayStr = n => Utilities.formatDate(new Date(Date.now() - n * 864e5), TZ, 'yyyy-MM-dd');
  const allergyBefore = dayStr(Math.max(0, parseInt(s.alerji_sil_gun, 10) || 2));
  const keepBefore = dayStr(Math.max(30, parseInt(s.saklama_gun, 10) || 730));
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    const rng = sh.getRange(2, 1, sh.getLastRow() - 1, COLS.length);
    const v = rng.getDisplayValues();
    let a = 0, p = 0;
    v.forEach(r => {
      const d = r[C['Tarih']];
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return;
      if (d < allergyBefore && (r[C['Alerji / Not']] || r[C['Sağlık Verisi Rızası']])) {
        r[C['Alerji / Not']] = ''; r[C['Sağlık Verisi Rızası']] = ''; a++;
      }
      if (d < keepBefore && r[C['Telefon']] !== '—') {
        r[C['Ad']] = (r[C['Ad']] || '').charAt(0) + '.'; r[C['Soyad']] = (r[C['Soyad']] || '').charAt(0) + '.';
        r[C['Telefon']] = '—'; r[C['E-posta']] = ''; r[C['Fatura Bilgisi']] = ''; r[C['Personel Notu']] = ''; p++;
      }
    });
    if (a || p) rng.setValues(v);
    // Misafir kartları: saklama süresinde hiç rezervasyonu kalmayan misafirin kartı silinir
    let g = 0;
    const live = {}; v.forEach(r => { if (r[C['Tarih']] >= keepBefore) { const k = guestKey(r[C['Telefon']]); if (k) live[k] = 1; } });
    const gx = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SH_GST);
    if (gx && gx.getLastRow() > 1) {
      const gv = gx.getRange(2, 1, gx.getLastRow() - 1, GST_COLS.length).getDisplayValues();
      for (let i = gv.length - 1; i >= 0; i--) if (!live[gv[i][0]] && String(gv[i][5]).slice(0, 10) < keepBefore) { gx.deleteRow(i + 2); g++; }
    }
    Logger.log('Temizlik: ' + a + ' alerji kaydı silindi, ' + p + ' kayıt anonimleştirildi, ' + g + ' misafir kartı silindi.');
  } finally { lock.releaseLock(); }
}

/** Panel şifresini değiştirmek için: aşağıdaki değeri düzenleyip bir kez çalıştırın. */
function setAdminKey() {
  const NEW_KEY = 'buraya-yeni-sifre';
  if (NEW_KEY.length < 8) throw new Error('Şifre en az 8 karakter olmalı');
  PropertiesService.getScriptProperties().setProperty('ADMIN_KEY', NEW_KEY);
  Logger.log('Panel şifresi güncellendi.');
}

/** Cloudflare Turnstile gizli anahtarını kaydetmek için: değeri girip bir kez çalıştırın. */
function setTurnstileSecret() {
  const SECRET = 'buraya-turnstile-secret-key';
  PropertiesService.getScriptProperties().setProperty('TURNSTILE_SECRET', SECRET);
  Logger.log('Turnstile anahtarı kaydedildi.');
}

/* ================= WEB UÇLARI ================= */

function doGet(e) {
  try {
    const a = (e.parameter.action || 'config');
    if (a === 'config') return out({ ok: true, config: publicConfig() });
    if (a === 'avail') return out({ ok: true, date: e.parameter.date, slots: availability(e.parameter.date) });
    if (a === 'fbinfo') return out(feedbackInfo(e.parameter.ref));
    if (a === 'rezinfo') return out(rezInfo(e.parameter.ref));
    return out({ ok: false, error: 'unknown_action' });
  } catch (err) { return out({ ok: false, error: String(err.message || err) }); }
}

function doPost(e) {
  USER = null;
  try {
    const body = JSON.parse((e.postData && e.postData.contents) || '{}');
    const a = body.action;
    if (a === 'create') return out(createReservation(body.data || {}, false, body.turnstile));
    if (a === 'feedback') return out(saveFeedback(body.ref, body.rating, body.comment, body.source));
    if (a === 'rezconfirm') return out(rezConfirm(body.ref, body.answer));
    // --- panel (şifreli, kişiye özel) ---
    USER = requireAdmin(body.key);
    if (MANAGER_ONLY.indexOf(a) >= 0 && USER.role !== 'Müdür') throw new Error('forbidden');
    if (a === 'login') { touchLogin(USER); return out({ ok: true, name: settings().restoran_adi, user: { name: USER.name, role: USER.role, owner: !!USER.owner } }); }
    if (a === 'dayinfo') return out({ ok: true, closed: dayClosedInfo(body.date), events: eventsOn(body.date) });
    if (a === 'closeDay') return out(closeDay(body.date, !!body.force, body.note));
    if (a === 'reopenDay') return out(reopenDay(body.date, body.reason));
    if (a === 'history') return out({ ok: true, rows: auditRows({ id: body.id }) });
    if (a === 'audit') return out({ ok: true, rows: auditRows({ from: body.from, to: body.to }) });
    if (a === 'users') return out({ ok: true, rows: listUsers() });
    if (a === 'userAdd') return out(addUser(body.name, body.role));
    if (a === 'userSet') return out(setUser(body.name, body.active, body.role, !!body.reset));
    if (a === 'list') return out({ ok: true, rows: withHistory(listReservations(body.from, body.to)), pending: pendingCount(),
      revenue: USER.role === 'Müdür' ? (revenueRows(body.from, body.to)[0] || null) : null,
      closed: body.from === body.to ? dayClosedInfo(body.from) : null, events: body.from === body.to ? eventsOn(body.from) : [],
      mailLeft: USER.role === 'Müdür' ? mailQuota() : null, tagList: tagList(), week: body.from === body.to ? weekCounts(body.from) : null });
    if (a === 'revenueSave') return out(saveRevenue(body.data || {}));
    if (a === 'revenue') return out({ ok: true, rows: revenueRows(body.from, body.to), months: revenueMonths(body.year), covers: coversByDay(body.from, body.to) });
    if (a === 'pending') return out({ ok: true, rows: withHistory(listPending()), waitlist: withHistory(listWaitlist()) });
    if (a === 'update') return out(updateReservation(body.id, body.status, body.note));
    if (a === 'edit') return out(editReservation(body.id, body.data || {}, !!body.force));
    if (a === 'guest') return out(guestCard(body.phone));
    if (a === 'guestSave') return out(guestSave(body.phone, body.tags, body.pref, body.name));
    if (a === 'search') return out({ ok: true, rows: withHistory(searchReservations(body.q)) });
    if (a === 'report') return out({ ok: true, report: report(body.from, body.to) });
    if (a === 'adminCreate') return out(createReservation(body.data || {}, true));
    if (a === 'avail') return out({ ok: true, slots: availability(body.date) });
    return out({ ok: false, error: 'unknown_action' });
  } catch (err) {
    const m = String(err.message || err);
    // Google'ın kilit/kota hatalarını panelin anlayacağı tek koda çevir
    return out({ ok: false, error: /lock|timeout|too many|Service invoked|Bandwidth|try again/i.test(m) ? 'busy' : m });
  }
}

function out(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function requireAdmin(key) {
  const real = PropertiesService.getScriptProperties().getProperty('ADMIN_KEY');
  if (real && key && String(key) === real) return { name: 'Sahip', role: 'Müdür', owner: true };
  const u = key ? userByPassword(String(key)) : null;
  if (u) return u;
  // Hatalı denemeler yavaşlatılır ama doğru şifre hiçbir zaman kilitlenmez
  // (biri şifre denerken gerçek personelin panelden atılmaması için).
  const cache = CacheService.getScriptCache();
  const fails = parseInt(cache.get('admin_fail') || '0', 10) + 1;
  cache.put('admin_fail', String(fails), 15 * 60);
  Utilities.sleep(fails > 20 ? 4000 : 1200);
  throw new Error('unauthorized');
}

/** Kalan günlük e-posta kotası (ücretsiz Gmail ~100, Google Workspace ~1500 alıcı/gün). */
function mailQuota() { try { return MailApp.getRemainingDailyQuota(); } catch (e) { return null; } }

/* ================= KULLANICILAR ================= */
function pwHash(pw) {
  const props = PropertiesService.getScriptProperties();
  let salt = props.getProperty('PW_SALT'); if (!salt) { salt = Utilities.getUuid(); props.setProperty('PW_SALT', salt); }
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + '|' + pw, Utilities.Charset.UTF_8)
    .map(b => ('0' + ((b + 256) % 256).toString(16)).slice(-2)).join('');
}
function usrSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let x = ss.getSheetByName(SH_USR);
  if (!x) { x = ss.insertSheet(SH_USR); x.getRange(1, 1, 1, USR_COLS.length).setValues([USR_COLS]).setFontWeight('bold'); x.setFrozenRows(1); }
  return x;
}
function usrRows() { const x = usrSheet(); return x.getLastRow() < 2 ? [] : x.getRange(2, 1, x.getLastRow() - 1, USR_COLS.length).getDisplayValues(); }
function userByPassword(pw) {
  if (pw.length < 6) return null;
  const h = pwHash(pw);
  const r = usrRows().filter(r => r[2] === h && r[3] !== 'Hayır')[0];
  return r ? { name: r[0], role: ROLES.indexOf(r[1]) >= 0 ? r[1] : 'Personel' } : null;
}
function touchLogin(u) {
  if (u.owner) return;
  const x = usrSheet(), i = usrRows().map(r => r[0]).indexOf(u.name);
  if (i >= 0) x.getRange(i + 2, 6).setValue(Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'));
}
function listUsers() { return usrRows().map(r => ({ name: r[0], role: r[1], active: r[3] !== 'Hayır', created: r[4], last: r[5] })); }
function newPassword() {
  const A = 'abcdefghjkmnpqrstuvwxyz23456789';
  const taken = usrRows().map(r => r[2]);
  for (let tries = 0; tries < 20; tries++) {
    let hex = ''; while (hex.length < 24) hex += Utilities.getUuid().replace(/-/g, '');
    let p = ''; for (let i = 0; i < 10; i++) p += A[parseInt(hex.substr(i * 2, 2), 16) % A.length];
    p = p.slice(0, 5) + '-' + p.slice(5);
    if (taken.indexOf(pwHash(p)) < 0) return p;
  }
  throw new Error('try_again');
}
function addUser(name, role) {
  name = clean(name, 40).replace(/^'/, '');
  if (name.length < 2) throw new Error('bad_name');
  if (ROLES.indexOf(role) < 0) role = 'Personel';
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  let pw;
  try {
    if (usrRows().some(r => r[0].toLocaleLowerCase('tr') === name.toLocaleLowerCase('tr'))) throw new Error('name_taken');
    pw = newPassword();
    usrSheet().appendRow([name, role, pwHash(pw), 'Evet', Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'), '']);
  } finally { lock.releaseLock(); }
  logAction('Kullanıcı eklendi', name, '', role);
  return { ok: true, name: name, role: role, password: pw };
}
function setUser(name, active, role, reset) {
  const x = usrSheet(), i = usrRows().map(r => r[0]).indexOf(String(name));
  if (i < 0) throw new Error('not_found');
  const res = { ok: true };
  if (active != null) { x.getRange(i + 2, 4).setValue(active ? 'Evet' : 'Hayır'); logAction(active ? 'Kullanıcı açıldı' : 'Kullanıcı kapatıldı', name, '', ''); }
  if (role && ROLES.indexOf(role) >= 0) { x.getRange(i + 2, 2).setValue(role); logAction('Rol değişti', name, '', role); }
  if (reset) { const pw = newPassword(); x.getRange(i + 2, 3).setValue(pwHash(pw)); res.password = pw; logAction('Şifre yenilendi', name, '', ''); }
  return res;
}

/* ================= İŞLEM GEÇMİŞİ ================= */
function logAction(what, record, date, detail) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let x = ss.getSheetByName(SH_LOG);
    if (!x) { x = ss.insertSheet(SH_LOG); x.getRange(1, 1, 1, LOG_COLS.length).setValues([LOG_COLS]).setFontWeight('bold'); x.setFrozenRows(1); }
    const u = USER || { name: 'Misafir (site)', role: '' };
    x.appendRow([Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'), u.name, u.role || '', what, String(record || ''), String(date || ''), clean(detail, 500)]);
  } catch (e) { /* kayıt yazılamasa da işlem tamamlanır */ }
}
function auditRows(q) {
  const x = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SH_LOG);
  if (!x || x.getLastRow() < 2) return [];
  let v = x.getRange(2, 1, x.getLastRow() - 1, LOG_COLS.length).getDisplayValues();
  if (q.id) v = v.filter(r => r[4] === String(q.id));
  if (q.from) v = v.filter(r => r[0].slice(0, 10) >= q.from);
  if (q.to) v = v.filter(r => r[0].slice(0, 10) <= q.to);
  return v.reverse().slice(0, 600).map(r => ({ zaman: r[0], kim: r[1], rol: r[2], islem: r[3], kayit: r[4], tarih: r[5], ayrinti: r[6] }));
}

/* ================= GÜN KAPANIŞI ================= */
function daySheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let x = ss.getSheetByName(SH_DAY);
  if (!x) { x = ss.insertSheet(SH_DAY); x.getRange(1, 1, 1, DAY_COLS.length).setValues([DAY_COLS]).setFontWeight('bold'); x.setFrozenRows(1); }
  return x;
}
function dayRowIndex(date) { const x = daySheet(); if (x.getLastRow() < 2) return -1; return x.getRange(2, 1, x.getLastRow() - 1, 1).getDisplayValues().map(r => r[0]).indexOf(String(date)); }
function dayClosedInfo(date) {
  const i = dayRowIndex(date); if (i < 0) return null;
  const r = daySheet().getRange(i + 2, 1, 1, DAY_COLS.length).getDisplayValues()[0];
  return r[1] === 'Kapalı' ? { by: r[2], at: r[3], ciro: r[4], kisi: r[5], note: r[6] } : null;
}
/** Kapatılmış güne personel değişiklik yapamaz; müdürün değişikliği işlem geçmişine "kapalı gün" notuyla düşer. */
function guardDay(date) {
  if (!date || !USER || !dayClosedInfo(date)) return '';
  if (USER.role !== 'Müdür') throw new Error('day_closed');
  return ' [kapalı gün]';
}
function closeDay(date, force, note) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date || ''))) throw new Error('bad_date');
  if (date > todayStr()) throw new Error('future_day');
  if (dayClosedInfo(date)) return { ok: true, already: true, closed: dayClosedInfo(date) };
  const rows = rowsAll().filter(r => r[C['Tarih']] === date);
  const open = rows.filter(r => r[C['Durum']] === 'Onaylandı' || r[C['Durum']] === 'Yeni');
  const rev = revenueRows(date, date)[0];
  if (!force && (open.length || !rev)) return { ok: false, error: 'check', open: open.length, noRevenue: !rev };
  const kisi = rows.filter(r => r[C['Durum']] === 'Geldi').reduce((a, r) => a + (parseInt(r[C['Kişi']], 10) || 0), 0);
  const now = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm');
  const row = [date, 'Kapalı', USER.name, now, rev ? String(rev.toplam) : '', String(kisi), clean(note, 200)];
  const x = daySheet(), i = dayRowIndex(date);
  if (i >= 0) x.getRange(i + 2, 1, 1, DAY_COLS.length).setValues([row]); else x.appendRow(row);
  logAction('Gün kapatıldı', date, date, (rev ? 'Ciro ' + rev.toplam + ' ₺, ' : 'Ciro girilmeden, ') + kisi + ' kişi' + (open.length ? ', ' + open.length + ' rezervasyon işaretlenmeden' : ''));
  return { ok: true, closed: dayClosedInfo(date) };
}
function reopenDay(date, reason) {
  const i = dayRowIndex(date); if (i < 0) return { ok: true };
  daySheet().getRange(i + 2, 2).setValue('Açıldı');
  logAction('Gün yeniden açıldı', date, date, reason || '');
  return { ok: true };
}

/* ================= ETKİNLİKLER ================= */
function eventsOn(date) {
  const x = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SH_EVT);
  if (!x || x.getLastRow() < 2) return [];
  return x.getRange(2, 1, x.getLastRow() - 1, 3).getDisplayValues().filter(r => r[0] === String(date) && r[1]).map(r => ({ ad: r[1], not: r[2] }));
}

/* ================= TELEFON BİLDİRİMİ (ntfy) ================= */
function pushPhone(s, title, msg) {
  const topic = String(s.bildirim_ntfy || '').trim().replace(/[^A-Za-z0-9_\-]/g, '');
  if (!topic) return;
  try {
    const web = String(s.web || '').trim();
    UrlFetchApp.fetch('https://ntfy.sh/', { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      payload: JSON.stringify({ topic: topic, title: title, message: msg, tags: ['bell'], priority: 4, click: web ? web.replace(/\/?$/, '/') + 'panel.html' : undefined }) });
  } catch (e) { /* bildirim gitmese de talep kaydedilmiştir */ }
}

/* ================= AYARLAR ================= */

function settings() {
  const st = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SH_SET);
  const m = {};
  DEFAULTS.forEach(d => m[d[0]] = d[1]);
  if (st && st.getLastRow() > 1) {
    st.getRange(2, 1, st.getLastRow() - 1, 2).getDisplayValues().forEach(r => { if (r[0]) m[String(r[0]).trim()] = String(r[1]).trim(); });
  }
  return m;
}

function areas(s) {
  return String(s.alanlar || '').split(';').map(x => x.split('|').map(y => y.trim())).filter(x => x[0])
    .map(x => ({ name: x[0], desc: x[1] || '', cap: Math.max(0, parseInt(x[2], 10) || 0) }));
}

function toMin(hhmm) { const p = String(hhmm).split(':'); return parseInt(p[0], 10) * 60 + parseInt(p[1] || '0', 10); }
function toHHMM(m) { m = ((m % 1440) + 1440) % 1440; return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2); }

function meals(s) {
  const step = Math.max(5, parseInt(s.aralik_dk, 10) || 30);
  const out = [];
  [['ogle', 'lunch'], ['aksam', 'dinner'], ['bar', 'bar']].forEach(([k, key]) => {
    const v = String(s[k] || '').trim();
    if (!v || v.indexOf('-') < 0) return;
    const [a, b] = v.split('-').map(x => x.trim());
    let st = toMin(a), en = toMin(b);
    if (en < st) en += 1440;
    const slots = [];
    for (let t = st; t <= en; t += step) slots.push(toHHMM(t));
    out.push({ key: key, slots: slots, label: key === 'bar' ? (s.bar_etiket || '') : '' });
  });
  return out;
}

function tr8(v, i) {
  const p = String(v || '').split(';')[i];
  if (!p) return null;
  const x = p.split('|').map(y => y.trim());
  return x[0] ? [x[0], x[1] || ''] : null;
}

function closedDates() {
  const off = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SH_OFF);
  if (!off || off.getLastRow() < 2) return [];
  return off.getRange(2, 1, off.getLastRow() - 1, 1).getDisplayValues().map(r => String(r[0]).trim()).filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x));
}

function closedWeekdays(s) {
  return String(s.kapali_gunler || '').split(',').map(x => WEEKDAYS.indexOf(x.trim())).filter(i => i >= 0);
}

function publicConfig() {
  const s = settings();
  return {
    name: s.restoran_adi,
    meals: meals(s),
    areas: areas(s).map((a, i) => ({ name: a.name, desc: a.desc, en: tr8(s.alanlar_en, i), de: tr8(s.alanlar_de, i) })),
    maxGuests: parseInt(s.max_kisi, 10) || 8,
    daysAhead: parseInt(s.ileri_gun, 10) || 60,
    leadMin: parseInt(s.son_dk, 10) || 0,
    closedWeekdays: closedWeekdays(s),
    closedDates: closedDates(),
    groupPhone: s.grup_telefon, groupEmail: s.grup_eposta,
    groupCheck: parseInt(s.grup_esik, 10) || 6,
    konum: s.konum,
    site: {
      telefon: s.telefon, whatsapp: s.whatsapp, eposta: s.eposta, adres: s.adres, harita: s.harita, instagram: s.instagram,
      saat_tr: s.saat_tr, saat_en: s.saat_en, saat_de: s.saat_de, sirket_unvani: s.sirket_unvani, mersis: s.mersis, kep: s.kep
    },
    info: { tr: s.genel_bilgi, en: s.genel_bilgi_en || s.genel_bilgi, de: s.genel_bilgi_de || s.genel_bilgi },
    dress: { tr: s.kiyafet, en: s.kiyafet_en || s.kiyafet, de: s.kiyafet_de || s.kiyafet },
    whatsapp: s.whatsapp,
    today: Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'),
    now: Utilities.formatDate(new Date(), TZ, 'HH:mm')
  };
}

/* ================= KAPASİTE ================= */

function activeRowsOn(date) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SH_RES);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, COLS.length).getDisplayValues()
    .filter(r => r[C['Tarih']] === date && ACTIVE.indexOf(r[C['Durum']]) >= 0);
}

/** { "19:00": { "Ana Salon": 12, "Bar": 16 }, ... } — kalan kişi kapasitesi */
function availability(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date || ''))) throw new Error('bad_date');
  const s = settings();
  const dur = Math.max(15, parseInt(s.oturma_dk, 10) || 120);
  const step = Math.max(5, parseInt(s.aralik_dk, 10) || 30);
  const ar = areas(s);
  const rows = activeRowsOn(date);
  const result = {};
  const isClosed = isDateClosed(date, s);
  meals(s).forEach(m => m.slots.forEach(t => {
    result[t] = {};
    ar.forEach(a => {
      if (isClosed) { result[t][a.name] = 0; return; }
      result[t][a.name] = remainingFor(rows, a, toMinRel(t, m), dur, step);
    });
  }));
  return result;
}

/** Paneldeki hafta şeridi: verilen günün haftasındaki (Pzt–Paz) her gün için rezervasyon ve kişi sayısı. */
function weekCounts(date) {
  const p = String(date).split('-'), d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
  d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7);
  const W = {};
  for (let i = 0; i < 7; i++) { W[d.toISOString().slice(0, 10)] = { n: 0, kisi: 0, yeni: 0 }; d.setUTCDate(d.getUTCDate() + 1); }
  rowsAll().forEach(r => {
    const w = W[r[C['Tarih']]]; if (!w || ACTIVE.indexOf(r[C['Durum']]) < 0) return;
    w.n++; w.kisi += parseInt(r[C['Kişi']], 10) || 0; if (r[C['Durum']] === 'Yeni') w.yeni++;
  });
  return W;
}

function toMinRel(t, meal) {
  // bar gece yarısını geçebilir: öğünün ilk saatinden küçükse +1440
  const first = toMin(meal.slots[0]); let v = toMin(t); if (v < first) v += 1440; return v;
}

function startMinOfRow(r) { let v = toMin(r[C['Saat']]); if (v < 6 * 60) v += 1440; return v; }

function remainingFor(rows, area, start, dur, step) {
  let minLeft = area.cap;
  for (let x = start; x < start + dur; x += step) {
    let used = 0;
    rows.forEach(r => {
      if (r[C['Alan']] !== area.name) return;
      const s0 = startMinOfRow(r);
      if (s0 <= x && x < s0 + dur) used += parseInt(r[C['Kişi']], 10) || 0;
    });
    minLeft = Math.min(minLeft, area.cap - used);
  }
  return Math.max(0, minLeft);
}

function isDateClosed(date, s) {
  if (closedDates().indexOf(date) >= 0) return true;
  const d = new Date(date + 'T12:00:00');
  return closedWeekdays(s).indexOf(d.getDay()) >= 0;
}

/* ================= OLUŞTURMA ================= */

function clean(v, max) {
  v = String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max || 200);
  return /^[=+\-@]/.test(v) ? "'" + v : v;
}

function createReservation(d, isAdmin, turnstileToken) {
  const s = settings();
  if (!isAdmin) {
    if (d.website) return { ok: true, id: 'X' };                    // bot tuzağı: sessizce yut
    verifyTurnstile(turnstileToken);
    rateLimit(d.phone);
  }
  const date = String(d.date || ''), time = String(d.time || ''), area = String(d.area || '');
  const guests = parseInt(d.guests, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('bad_date');
  if (!/^\d{2}:\d{2}$/.test(time)) throw new Error('bad_time');
  const max = isAdmin ? 60 : (parseInt(s.max_kisi, 10) || 8);
  if (!(guests >= 1 && guests <= max)) throw new Error('bad_guests');
  const ar = areas(s).filter(a => a.name === area)[0];
  if (!ar) throw new Error('bad_area');
  const meal = meals(s).filter(m => m.slots.indexOf(time) >= 0)[0];
  if (!meal) throw new Error('bad_slot');
  if (!String(d.first || '').trim() || !String(d.last || '').trim()) throw new Error('name_required');
  const phoneDigits = String(d.phone || '').replace(/\D/g, '');
  if (phoneDigits.length < 7) throw new Error('phone_required');
  if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(d.email))) throw new Error('bad_email');

  const today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  if (!isAdmin) {
    if (date < today) throw new Error('past_date');
    const days = Math.round((new Date(date + 'T12:00:00') - new Date(today + 'T12:00:00')) / 864e5);
    if (days > (parseInt(s.ileri_gun, 10) || 60)) throw new Error('too_far');
    if (isDateClosed(date, s)) throw new Error('closed');
    if (date === today) {
      const nowMin = toMin(Utilities.formatDate(new Date(), TZ, 'HH:mm'));
      if (toMinRel(time, meal) < nowMin + (parseInt(s.son_dk, 10) || 0)) throw new Error('too_late');
    }
    if (!d.rules || !d.partyAck) throw new Error('consent_required');
    if (d.allergy && String(d.allergyText || '').trim() && !d.healthConsent) throw new Error('health_consent_required');
  }

  const cflag = isAdmin ? guardDay(date) : '';
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const dur = Math.max(15, parseInt(s.oturma_dk, 10) || 120);
    const step = Math.max(5, parseInt(s.aralik_dk, 10) || 30);
    const left = remainingFor(activeRowsOn(date), ar, toMinRel(time, meal), dur, step);
    const waitlisted = !isAdmin && !!d.waitlist && left < guests;
    if (!waitlisted && left < guests && !(isAdmin && d.force)) return { ok: false, error: 'full', left: left };   // panelden eklerken de uyarır; ikinci onayda (force) kaydeder

    const id = 'K' + Utilities.formatDate(new Date(), TZ, 'yyMMdd') + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
    const now = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm');
    const occasions = (Array.isArray(d.occasions) ? d.occasions : []).map(x => clean(x, 40)).join(', ');
    const allergyText = d.allergy ? clean(d.allergyText, 600) : '';
    const invoice = d.invoice ? 'Evet' : 'Hayır';
    const inv = d.invoice ? [d.invType, d.invName, d.invTax, d.invOffice, d.invAddress].map(x => clean(x, 200)).filter(Boolean).join(' · ') : '';
    const row = [];
    row[C['ID']] = id;
    row[C['Oluşturulma']] = now;
    row[C['Tarih']] = date;
    row[C['Saat']] = time;
    row[C['Öğün']] = ({ lunch: 'Öğle', dinner: 'Akşam', bar: 'Bar' })[meal.key];
    row[C['Alan']] = ar.name;
    row[C['Kişi']] = String(guests);
    row[C['Ad']] = clean(d.first, 60);
    row[C['Soyad']] = clean(d.last, 60);
    row[C['Telefon']] = clean((d.cc || '+90') + ' ' + String(d.phone || '').trim(), 30);
    row[C['E-posta']] = clean(d.email, 120);
    row[C['Özel Gün']] = occasions;
    row[C['Alerji / Not']] = allergyText;
    row[C['Sağlık Verisi Rızası']] = allergyText ? (d.healthConsent ? 'Var' : 'Yok') : '';
    row[C['Fatura']] = invoice;
    row[C['Fatura Bilgisi']] = inv;
    row[C['Durum']] = isAdmin ? clean(d.status || 'Onaylandı', 20) : (waitlisted ? 'Bekleme listesi' : 'Yeni');
    if (STATUSES.indexOf(row[C['Durum']]) < 0) row[C['Durum']] = 'Onaylandı';
    row[C['Personel Notu']] = isAdmin ? clean(d.note, 300) : '';
    row[C['Güncelleme']] = now;
    row[C['Dil']] = clean(d.lang || 'tr', 5);
    row[C['Kaynak']] = isAdmin ? clean(d.source || 'Panel', 20) : 'Web';
    row[C['Değerlendirme']] = ''; row[C['Teyit']] = '';
    SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SH_RES).appendRow(row);
    SpreadsheetApp.flush();
    logAction(isAdmin ? 'Panelden eklendi (' + row[C['Kaynak']] + ')' : (waitlisted ? 'Bekleme listesi talebi (site)' : 'Talep (site)'), id, date, row[C['Ad']] + ' ' + row[C['Soyad']] + ', ' + time + ', ' + guests + ' kişi, ' + ar.name + ', ' + row[C['Durum']] + cflag);

    if (!isAdmin) {
      notifyRestaurant(s, row);
      if (row[C['E-posta']]) mailGuest(s, row, waitlisted ? 'waitlisted' : 'received');
    }
    const res = { ok: true, id: id, waitlisted: waitlisted };
    if (!isAdmin) { const ask = previousVisitToRate(row); if (ask) res.askFeedback = ask; }
    return res;
  } finally { lock.releaseLock(); }
}

function verifyTurnstile(token) {
  const secret = PropertiesService.getScriptProperties().getProperty('TURNSTILE_SECRET');
  if (!secret) return;                                    // Turnstile kurulmadıysa atla
  if (!token) throw new Error('bot_check');
  const r = UrlFetchApp.fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'post', payload: { secret: secret, response: token }, muteHttpExceptions: true
  });
  const j = JSON.parse(r.getContentText() || '{}');
  if (!j.success) throw new Error('bot_check');
}

function rateLimit(phone) {
  const key = 'rl_' + String(phone || '').replace(/\D/g, '').slice(-10);
  const cache = CacheService.getScriptCache();
  const n = parseInt(cache.get(key) || '0', 10);
  if (n >= 3) throw new Error('rate_limited');
  cache.put(key, String(n + 1), 6 * 3600);
}

/* ================= PANEL ================= */

function rowsAll() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SH_RES);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, COLS.length).getDisplayValues();
}

function toObj(r) { const o = {}; COLS.forEach((c, i) => o[c] = r[i]); return o; }

function listReservations(from, to) {
  return rowsAll().filter(r => r[C['ID']] && (!from || r[C['Tarih']] >= from) && (!to || r[C['Tarih']] <= to))
    .sort((a, b) => (a[C['Tarih']] + a[C['Saat']]).localeCompare(b[C['Tarih']] + b[C['Saat']])).map(toObj);
}

function todayStr() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }

function listPending() {
  const t = todayStr();
  return rowsAll().filter(r => r[C['Durum']] === 'Yeni' && r[C['Tarih']] >= t)
    .sort((a, b) => (a[C['Tarih']] + a[C['Saat']]).localeCompare(b[C['Tarih']] + b[C['Saat']])).map(toObj);
}

function pendingCount() { const t = todayStr(); return rowsAll().filter(r => r[C['Durum']] === 'Yeni' && r[C['Tarih']] >= t).length; }

function updateReservation(id, status, note) {
  if (status && STATUSES.indexOf(status) < 0) throw new Error('bad_status');
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SH_RES);
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const ids = sh.getRange(2, C['ID'] + 1, Math.max(1, sh.getLastRow() - 1), 1).getDisplayValues().map(r => r[0]);
    const i = ids.indexOf(String(id));
    if (i < 0) throw new Error('not_found');
    const rowNum = i + 2;
    const before = sh.getRange(rowNum, 1, 1, COLS.length).getDisplayValues()[0];
    const flag = guardDay(before[C['Tarih']]);
    if (status && status !== before[C['Durum']]) logAction('Durum: ' + before[C['Durum']] + ' → ' + status, id, before[C['Tarih']], before[C['Ad']] + ' ' + before[C['Soyad']] + ', ' + before[C['Saat']] + ', ' + before[C['Kişi']] + ' kişi' + flag);
    if (note != null && String(note) !== before[C['Personel Notu']]) logAction('Personel notu', id, before[C['Tarih']], '"' + before[C['Personel Notu']] + '" → "' + note + '"' + flag);
    if (status) sh.getRange(rowNum, C['Durum'] + 1).setValue(status);
    if (status && ACTIVE.indexOf(status) >= 0 && before[C['Teyit']] === 'İptal etti') sh.getRange(rowNum, C['Teyit'] + 1).setValue('');
    if (note != null) sh.getRange(rowNum, C['Personel Notu'] + 1).setValue(clean(note, 300));
    sh.getRange(rowNum, C['Güncelleme'] + 1).setValue(Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'));
    SpreadsheetApp.flush();
    const after = sh.getRange(rowNum, 1, 1, COLS.length).getDisplayValues()[0];
    if (status && status !== before[C['Durum']] && after[C['E-posta']]) {
      if (status === 'Onaylandı') mailGuest(settings(), after, 'confirmed');
      if (status === 'İptal' || status === 'Reddedildi') mailGuest(settings(), after, before[C['Durum']] === 'Bekleme listesi' ? 'waitlistClosed' : 'declined');
    }
    if (status && ACTIVE.indexOf(before[C['Durum']]) >= 0 && ACTIVE.indexOf(status) < 0) waitlistCheck(after[C['Tarih']]);
    return { ok: true, row: toObj(after) };
  } finally { lock.releaseLock(); }
}

/* ---------- düzenleme ---------- */
function findRow(sh, id) {
  const n = Math.max(1, sh.getLastRow() - 1);
  const ids = sh.getRange(2, C['ID'] + 1, n, 1).getDisplayValues().map(r => r[0]);
  const i = ids.indexOf(String(id));
  if (i < 0) throw new Error('not_found');
  return i + 2;
}

function editReservation(id, d, force) {
  const s = settings();
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SH_RES);
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const rowNum = findRow(sh, id);
    const before = sh.getRange(rowNum, 1, 1, COLS.length).getDisplayValues()[0];
    // Panel düzenleme penceresini açtıktan sonra başka biri kaydı değiştirdiyse üzerine yazma.
    if (d.base != null && String(d.base) !== before[C['Güncelleme']]) return { ok: false, error: 'stale' };
    const r = before.slice();
    const date = d.date != null ? String(d.date) : r[C['Tarih']];
    const time = d.time != null ? String(d.time) : r[C['Saat']];
    const area = d.area != null ? String(d.area) : r[C['Alan']];
    const guests = d.guests != null ? parseInt(d.guests, 10) : parseInt(r[C['Kişi']], 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('bad_date');
    if (!/^\d{2}:\d{2}$/.test(time)) throw new Error('bad_time');
    if (!(guests >= 1 && guests <= 60)) throw new Error('bad_guests');
    const ar = areas(s).filter(a => a.name === area)[0];
    if (!ar) throw new Error('bad_area');
    const meal = meals(s).filter(m => m.slots.indexOf(time) >= 0)[0];
    if (!meal) throw new Error('bad_slot');
    const flag = guardDay(r[C['Tarih']]) || guardDay(date);
    const moved = date !== r[C['Tarih']] || time !== r[C['Saat']] || area !== r[C['Alan']] || String(guests) !== r[C['Kişi']];
    if (moved && ACTIVE.indexOf(r[C['Durum']]) >= 0 && !force) {
      const dur = Math.max(15, parseInt(s.oturma_dk, 10) || 120), step = Math.max(5, parseInt(s.aralik_dk, 10) || 30);
      const others = activeRowsOn(date).filter(x => x[C['ID']] !== r[C['ID']]);
      const left = remainingFor(others, ar, toMinRel(time, meal), dur, step);
      if (left < guests) return { ok: false, error: 'full', left: left };
    }
    if (date !== r[C['Tarih']] || time !== r[C['Saat']]) r[C['Teyit']] = '';   // yeni tarih/saat için yeniden hatırlatılır
    r[C['Tarih']] = date; r[C['Saat']] = time; r[C['Alan']] = ar.name; r[C['Kişi']] = String(guests);
    r[C['Öğün']] = ({ lunch: 'Öğle', dinner: 'Akşam', bar: 'Bar' })[meal.key];
    if (d.first != null) r[C['Ad']] = clean(d.first, 60);
    if (d.last != null) r[C['Soyad']] = clean(d.last, 60);
    if (d.phone != null && String(d.phone).replace(/\D/g, '').length >= 7) r[C['Telefon']] = clean(d.phone, 30);
    if (d.email != null) {
      if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(d.email))) throw new Error('bad_email');
      r[C['E-posta']] = clean(d.email, 120);
    }
    if (d.note != null) r[C['Personel Notu']] = clean(d.note, 300);
    r[C['Güncelleme']] = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss');
    sh.getRange(rowNum, 1, 1, COLS.length).setValues([r]);
    SpreadsheetApp.flush();
    const diff = ['Tarih', 'Saat', 'Alan', 'Kişi', 'Ad', 'Soyad', 'Telefon', 'E-posta', 'Personel Notu'].filter(k => before[C[k]] !== r[C[k]]).map(k => k + ': ' + (before[C[k]] || '—') + ' → ' + (r[C[k]] || '—'));
    if (diff.length) logAction('Düzenlendi', id, r[C['Tarih']], diff.join('; ') + flag);
    if (moved && r[C['E-posta']] && d.notify !== false && (r[C['Durum']] === 'Onaylandı' || r[C['Durum']] === 'Yeni')) mailGuest(s, r, 'changed');
    if (moved && r[C['Tarih']] !== before[C['Tarih']]) waitlistCheck(before[C['Tarih']]);
    else if (moved) waitlistCheck(date);
    return { ok: true, row: toObj(r) };
  } finally { lock.releaseLock(); }
}

/* ---------- arama ---------- */
function searchReservations(q) {
  q = String(q || '').trim().toLocaleLowerCase('tr');
  if (q.length < 2) return [];
  const digits = q.replace(/\D/g, '');
  return rowsAll().filter(r => {
    if (!r[C['ID']]) return false;
    if (r[C['ID']].toLocaleLowerCase('tr').indexOf(q) >= 0) return true;
    const name = (r[C['Ad']] + ' ' + r[C['Soyad']]).toLocaleLowerCase('tr');
    if (name.indexOf(q) >= 0) return true;
    if (r[C['E-posta']] && r[C['E-posta']].toLowerCase().indexOf(q) >= 0) return true;
    return digits.length >= 4 && String(r[C['Telefon']]).replace(/\D/g, '').indexOf(digits) >= 0;
  }).sort((a, b) => (b[C['Tarih']] + b[C['Saat']]).localeCompare(a[C['Tarih']] + a[C['Saat']])).slice(0, 60).map(toObj);
}

/* ---------- bekleme listesi ---------- */
function listWaitlist() {
  const t = todayStr(), s = settings();
  const dur = Math.max(15, parseInt(s.oturma_dk, 10) || 120), step = Math.max(5, parseInt(s.aralik_dk, 10) || 30);
  const ms = meals(s), ar = areas(s), cache = {};
  return rowsAll().filter(r => r[C['Durum']] === 'Bekleme listesi' && r[C['Tarih']] >= t)
    .sort((a, b) => (a[C['Tarih']] + a[C['Saat']]).localeCompare(b[C['Tarih']] + b[C['Saat']]))
    .map(r => {
      const o = toObj(r);
      const meal = ms.filter(m => m.slots.indexOf(r[C['Saat']]) >= 0)[0], a = ar.filter(x => x.name === r[C['Alan']])[0];
      if (meal && a) {
        const rows = cache[r[C['Tarih']]] || (cache[r[C['Tarih']]] = activeRowsOn(r[C['Tarih']]));
        o._left = remainingFor(rows, a, toMinRel(r[C['Saat']], meal), dur, step);
        o._fits = o._left >= (parseInt(r[C['Kişi']], 10) || 0);
      }
      return o;
    });
}

/** Kapasite açıldığında bekleme listesindeki uygun misafirleri restorana e-postayla bildirir. */
function waitlistCheck(date) {
  try {
    const s = settings(), to = String(s.bildirim_eposta || '').trim();
    const fits = listWaitlist().filter(o => o['Tarih'] === date && o._fits);
    const cache = CacheService.getScriptCache();
    const fresh = fits.filter(o => !cache.get('wl_' + o['ID']));
    if (!fresh.length) return;
    fresh.forEach(o => cache.put('wl_' + o['ID'], '1', 6 * 3600));
    pushPhone(s, 'Bekleme listesinde yer açıldı', fresh.map(o => o['Saat'] + ' ' + o['Ad'] + ' ' + o['Soyad'] + ' (' + o['Kişi'] + ' kişi)').join(', ') + ' — ' + date);
    if (!to) return;
    const html = '<div style="font-family:Arial,sans-serif;color:#3a2c23"><h2 style="color:#3F1B1D">Bekleme listesinde yer açıldı</h2>' +
      '<p>Bir iptal sonrası aşağıdaki misafirlere yer açıldı. Panelde <b>Yeni talepler → Bekleme listesi</b> bölümünden "Yer ver" ile onaylayabilirsiniz.</p><ul>' +
      fresh.map(o => '<li><b>' + esc(o['Saat']) + '</b> · ' + esc(o['Ad'] + ' ' + o['Soyad']) + ' · ' + esc(o['Kişi']) + ' kişi · ' + esc(o['Alan']) + ' · ' + esc(o['Telefon']) + '</li>').join('') + '</ul></div>';
    MailApp.sendEmail({ to: to, subject: 'Bekleme listesinde yer açıldı — ' + date, htmlBody: html, name: s.restoran_adi });
  } catch (e) { /* bildirim gönderilemese de işlem tamamlanır */ }
}

/* ---------- misafir geçmişi ---------- */
function guestKey(phone) { const d = String(phone || '').replace(/\D/g, ''); return d.length >= 7 ? d.slice(-10) : ''; }

function feedbackRows() {
  const fb = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SH_FB);
  if (!fb || fb.getLastRow() < 2) return [];
  return fb.getRange(2, 1, fb.getLastRow() - 1, FB_COLS.length).getDisplayValues();
}

function withHistory(list) {
  if (!list.length) return list;
  const all = rowsAll(), H = {};
  all.forEach(r => {
    const k = guestKey(r[C['Telefon']]); if (!k) return;
    const h = H[k] || (H[k] = { geldi: 0, gelmedi: 0, iptal: 0, toplam: 0, son: '', puan: '', puanlar: [] });
    h.toplam++;
    if (r[C['Durum']] === 'Geldi') { h.geldi++; if (r[C['Tarih']] > h.son) h.son = r[C['Tarih']]; }
    if (r[C['Durum']] === 'Gelmedi') h.gelmedi++;
    if (r[C['Durum']] === 'İptal') h.iptal++;
  });
  feedbackRows().forEach(f => { const h = H[guestKey(f[4])]; if (h) { h.puanlar.push(+f[5] || 0); h.puan = f[5]; } });
  const P = guestProfiles(), web = String(settings().web || '').trim();
  return list.map(o => {
    const k = guestKey(o['Telefon']), h = H[k], pr = P[k];
    if (pr) { o._tags = pr.tags; o._pref = pr.pref; }
    if (/^https?:\/\//.test(web) && (o['Durum'] === 'Onaylandı' || o['Durum'] === 'Yeni') && o['Tarih'] >= todayStr()) o._rz = rzLink(web, o['ID']);
    if (h) {
      const own = o['Durum'];
      o._g = {
        geldi: h.geldi - (own === 'Geldi' ? 1 : 0), gelmedi: h.gelmedi - (own === 'Gelmedi' ? 1 : 0),
        iptal: h.iptal - (own === 'İptal' ? 1 : 0), toplam: h.toplam - 1,
        son: h.son && h.son !== o['Tarih'] ? h.son : '', puan: h.puan,
        ort: h.puanlar.length ? Math.round(h.puanlar.reduce((a, b) => a + b, 0) / h.puanlar.length * 10) / 10 : ''
      };
    }
    return o;
  });
}

/* ================= MİSAFİR KARTI ================= */
function gstSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let x = ss.getSheetByName(SH_GST);
  if (!x) { x = ss.insertSheet(SH_GST); x.getRange(1, 1, 1, GST_COLS.length).setValues([GST_COLS]).setFontWeight('bold'); x.getRange(2, 1, x.getMaxRows() - 1, GST_COLS.length).setNumberFormat('@'); x.setFrozenRows(1); }
  return x;
}
function gstRows() { const x = gstSheet(); return x.getLastRow() < 2 ? [] : x.getRange(2, 1, x.getLastRow() - 1, GST_COLS.length).getDisplayValues(); }
function guestProfiles() {
  const P = {};
  try { gstRows().forEach(r => { if (r[0]) P[r[0]] = { tags: r[3] ? r[3].split('|').filter(Boolean) : [], pref: r[4], at: r[5], by: r[6] }; }); } catch (e) {}
  return P;
}
function tagList() { return String(settings().misafir_etiketleri || '').split('|').map(t => t.trim()).filter(Boolean); }

/** Misafir kartı: ziyaret geçmişi, puanlar, etiketler ve tercihler (telefon numarasının son 10 hanesine göre). */
function guestCard(phone) {
  const k = guestKey(phone);
  if (!k) return { ok: true, found: false, tagList: tagList() };
  const fb = {}; feedbackRows().forEach(f => { if (guestKey(f[4]) === k) fb[f[1]] = { puan: f[5], yorum: f[6] }; });
  const rows = rowsAll().filter(r => guestKey(r[C['Telefon']]) === k).sort((a, b) => (b[C['Tarih']] + b[C['Saat']]).localeCompare(a[C['Tarih']] + a[C['Saat']]));
  const pr = guestProfiles()[k] || { tags: [], pref: '' };
  if (!rows.length && !pr.at) return { ok: true, found: false, tagList: tagList() };
  const cnt = st => rows.filter(r => r[C['Durum']] === st).length;
  const pts = Object.keys(fb).map(i => +fb[i].puan || 0).filter(Boolean);
  const last = rows[0] || null, came = rows.filter(r => r[C['Durum']] === 'Geldi');
  const kisi = came.reduce((a, r) => a + (parseInt(r[C['Kişi']], 10) || 0), 0);
  return {
    ok: true, found: true, tagList: tagList(), tags: pr.tags, pref: pr.pref, prefBy: pr.by || '', prefAt: pr.at || '',
    name: last ? (last[C['Ad']] + ' ' + last[C['Soyad']]).trim() : '', first: last ? last[C['Ad']] : '', last: last ? last[C['Soyad']] : '',
    email: (rows.filter(r => r[C['E-posta']])[0] || [])[C['E-posta']] || '', phone: last ? last[C['Telefon']] : String(phone),
    stats: { geldi: came.length, gelmedi: cnt('Gelmedi'), iptal: cnt('İptal'), toplam: rows.length, kisi: kisi,
      ilk: came.length ? came[came.length - 1][C['Tarih']] : '', son: came.length ? came[0][C['Tarih']] : '',
      ort: pts.length ? Math.round(pts.reduce((a, b) => a + b, 0) / pts.length * 10) / 10 : '' },
    visits: rows.slice(0, 40).map(r => ({ id: r[C['ID']], tarih: r[C['Tarih']], saat: r[C['Saat']], kisi: r[C['Kişi']], alan: r[C['Alan']],
      durum: r[C['Durum']], ozel: r[C['Özel Gün']], not: r[C['Personel Notu']], puan: (fb[r[C['ID']]] || {}).puan || '', yorum: (fb[r[C['ID']]] || {}).yorum || '' }))
  };
}
function guestSave(phone, tags, pref, name) {
  const k = guestKey(phone);
  if (!k) throw new Error('bad_phone');
  const allowed = tagList();
  tags = (Array.isArray(tags) ? tags : []).map(t => String(t == null ? '' : t).replace(/[\u0000-\u001f\u007f|]/g, ' ').replace(/^[\s=+\-@']+/, '').trim().slice(0, 30)).filter(Boolean);
  tags = tags.filter((t, i) => tags.indexOf(t) === i && (allowed.indexOf(t) >= 0 || t.length <= 30)).slice(0, 12);
  pref = clean(pref, 400);
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const x = gstSheet(), keys = gstRows().map(r => r[0]), i = keys.indexOf(k);
    const before = i >= 0 ? gstRows()[i] : null;
    const row = [k, clean(phone, 30), clean(name || (before ? before[2] : ''), 80), clean(tags.join('|'), 400), pref, Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'), USER ? USER.name : ''];
    if (i >= 0) x.getRange(i + 2, 1, 1, GST_COLS.length).setValues([row]); else x.appendRow(row);
    const d = [];
    if (!before || before[3] !== row[3]) d.push('Etiketler: ' + (before && before[3] ? before[3].split('|').join(', ') : '—') + ' → ' + (tags.join(', ') || '—'));
    if (!before || before[4] !== row[4]) d.push('Tercihler: "' + (before ? before[4] : '') + '" → "' + pref + '"');
    if (d.length) logAction('Misafir kartı', row[2] || ('…' + k.slice(-4)), '', d.join('; '));
    return { ok: true, tags: tags, pref: pref };
  } finally { lock.releaseLock(); }
}

/* ================= HATIRLATMA VE TEYİT ================= */
function rzToken(id) { return fbToken('R:' + id); }
function rzLink(web, id) { return web + (web.indexOf('?') >= 0 ? '&' : (web.slice(-1) === '/' ? '?' : '/?')) + 'rez=' + encodeURIComponent(id + '.' + rzToken(id)); }
function parseRz(ref) {
  const m = String(ref || '').match(/^([A-Z0-9\-]{4,20})\.([A-Za-z0-9_\-]{16})$/);
  if (!m || rzToken(m[1]) !== m[2]) throw new Error('bad_ref');
  return m[1];
}
function rzState(r) {
  const st = r[C['Durum']];
  if (st === 'İptal' || st === 'Reddedildi') return 'cancelled';
  if (st !== 'Yeni' && st !== 'Onaylandı') return 'past';
  const now = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm');
  if (r[C['Tarih']] + ' ' + r[C['Saat']] < now) return 'past';
  return 'active';
}
function rezInfo(ref) {
  const id = parseRz(ref), r = rowById(id), s = settings();
  if (!r) throw new Error('bad_ref');
  const lang = ['tr', 'en', 'de'].indexOf(r[C['Dil']]) >= 0 ? r[C['Dil']] : 'tr';
  return { ok: true, id: id, date: r[C['Tarih']], time: r[C['Saat']], guests: r[C['Kişi']], area: areaLabel(s, r[C['Alan']], lang),
    name: r[C['Ad']], lang: lang, state: rzState(r), teyit: r[C['Teyit']] || '' };
}
/** Misafir hatırlatmadaki bağlantıdan "Geliyorum" ya da "İptal" der. */
function rezConfirm(ref, answer) {
  const id = parseRz(ref), s = settings();
  if (answer !== 'yes' && answer !== 'no') throw new Error('bad_answer');
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SH_RES);
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  let r;
  try {
    const rowNum = findRow(sh, id);
    r = sh.getRange(rowNum, 1, 1, COLS.length).getDisplayValues()[0];
    const state = rzState(r);
    if (state !== 'active') return { ok: true, state: state };
    const now = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss');
    const who = r[C['Ad']] + ' ' + r[C['Soyad']] + ', ' + r[C['Saat']] + ', ' + r[C['Kişi']] + ' kişi';
    if (answer === 'yes') {
      if (r[C['Teyit']] !== 'Geliyor') {
        sh.getRange(rowNum, C['Teyit'] + 1).setValue('Geliyor'); sh.getRange(rowNum, C['Güncelleme'] + 1).setValue(now);
        logAction('Misafir geleceğini teyit etti', id, r[C['Tarih']], who);
      }
      return { ok: true, state: 'confirmed' };
    }
    sh.getRange(rowNum, C['Durum'] + 1).setValue('İptal');
    sh.getRange(rowNum, C['Teyit'] + 1).setValue('İptal etti');
    sh.getRange(rowNum, C['Güncelleme'] + 1).setValue(now);
    logAction('Misafir iptal etti (hatırlatma bağlantısı)', id, r[C['Tarih']], who);
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  waitlistCheck(r[C['Tarih']]);
  pushPhone(s, 'Rezervasyon iptal edildi', r[C['Ad']] + ' ' + r[C['Soyad']] + ' · ' + r[C['Tarih']] + ' ' + r[C['Saat']] + ' · ' + r[C['Kişi']] + ' kişi');
  const to = String(s.bildirim_eposta || '').trim(), q = mailQuota();
  if (to && (q == null || q > 15)) {
    try { MailApp.sendEmail({ to: to, subject: 'İptal: ' + r[C['Ad']] + ' ' + r[C['Soyad']] + ' — ' + r[C['Tarih']] + ' ' + r[C['Saat']],
      htmlBody: '<div style="font-family:Arial,sans-serif;color:#3a2c23"><p>Misafir hatırlatma e-postasındaki bağlantıdan rezervasyonunu iptal etti.</p><p><b>' + esc(r[C['Ad']] + ' ' + r[C['Soyad']]) + '</b> · ' + esc(r[C['Tarih']]) + ' ' + esc(r[C['Saat']]) + ' · ' + esc(r[C['Kişi']]) + ' kişi · ' + esc(r[C['Alan']]) + ' · #' + esc(id) + '</p></div>', name: s.restoran_adi }); } catch (e) {}
  }
  return { ok: true, state: 'cancelled_now' };
}
const REM_MAIL = {
  tr: ['Yarınki rezervasyonunuz', 'Yarın sizi ağırlamayı dört gözle bekliyoruz. Rezervasyon bilgileriniz aşağıdadır; gelip gelemeyeceğinizi tek dokunuşla bize bildirebilirsiniz.', 'Geliyorum', 'Gelemeyeceğim, iptal et', 'Planınız değiştiyse iptal etmeniz, masayı bekleyen başka bir misafire yer açar.'],
  en: ['Your reservation tomorrow', 'We look forward to welcoming you tomorrow. Your booking details are below; let us know with one tap whether you are coming.', 'I am coming', 'I can’t make it, cancel', 'If your plans have changed, cancelling frees the table for another guest who is waiting.'],
  de: ['Ihre Reservierung morgen', 'Wir freuen uns, Sie morgen bei uns zu begrüßen. Ihre Reservierungsdaten finden Sie unten; teilen Sie uns mit einem Tippen mit, ob Sie kommen.', 'Ich komme', 'Ich kann nicht kommen, stornieren', 'Falls sich Ihre Pläne geändert haben, geben Sie mit der Stornierung den Tisch für wartende Gäste frei.']
};
/** Her gün (ayarlardaki saatte) yarın gelecek onaylı misafirlere hatırlatma gönderir. */
function hatirlatmaGonder() {
  const s = settings();
  if (String(s.hatirlatma || '').toLowerCase().indexOf('h') === 0) return;
  const web = String(s.web || '').trim(); if (!/^https?:\/\//.test(web)) return;
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SH_RES);
  if (!sh || sh.getLastRow() < 2) return;
  const tom = Utilities.formatDate(new Date(Date.now() + 864e5), TZ, 'yyyy-MM-dd');
  const fresh = Utilities.formatDate(new Date(Date.now() - 12 * 36e5), TZ, 'yyyy-MM-dd HH:mm');   // son 12 saatte yapılan rezervasyona hatırlatma gerekmez
  const v = sh.getRange(2, 1, sh.getLastRow() - 1, COLS.length).getDisplayValues();
  let sent = 0;
  v.forEach((r, i) => {
    if (r[C['Tarih']] !== tom || r[C['Durum']] !== 'Onaylandı' || !r[C['E-posta']] || r[C['Teyit']]) return;
    if (r[C['Oluşturulma']] > fresh) return;
    const q = mailQuota(); if (q != null && q < 5) return;
    const lang = REM_MAIL[r[C['Dil']]] ? r[C['Dil']] : 'tr', L = REM_MAIL[lang];
    const link = rzLink(web, r[C['ID']]);
    const T = { tr: ['Tarih', 'Saat', 'Alan', 'Kişi'], en: ['Date', 'Time', 'Area', 'Guests'], de: ['Datum', 'Uhrzeit', 'Bereich', 'Personen'] }[lang];
    const btn = (href, txt, dark) => '<a href="' + esc(href) + '" style="display:inline-block;margin:4px 8px 4px 0;padding:12px 20px;border-radius:4px;text-decoration:none;' + (dark ? 'background:#3F1B1D;color:#EFDAC9' : 'border:1px solid #947555;color:#3F1B1D') + '">' + esc(txt) + '</a>';
    const html = '<div style="font-family:Georgia,serif;color:#3a2c23;max-width:520px"><h2 style="color:#3F1B1D;font-weight:normal">' + esc(s.restoran_adi) + '</h2>' +
      '<p>' + esc(r[C['Ad']]) + ',</p><p>' + esc(L[1]) + '</p><table cellpadding="6">' +
      [[T[0], prettyDate(r[C['Tarih']], lang)], [T[1], r[C['Saat']]], [T[2], areaLabel(s, r[C['Alan']], lang)], [T[3], r[C['Kişi']]]]
        .map(x => '<tr><td style="color:#7a6650">' + esc(x[0]) + '</td><td><b>' + esc(x[1]) + '</b></td></tr>').join('') + '</table>' +
      '<p style="margin:22px 0 6px">' + btn(link + '&c=1', L[2], true) + btn(link + '&c=0', L[3], false) + '</p>' +
      '<p style="color:#7a6650;font-size:14px">' + esc(L[4]) + '</p>' + contactBlock(s, lang) + '</div>';
    const m = { to: r[C['E-posta']], subject: s.restoran_adi + ' — ' + L[0], htmlBody: html, name: s.restoran_adi };
    const reply = String(s.bildirim_eposta || '').split(',')[0].trim(); if (reply) m.replyTo = reply;
    try { MailApp.sendEmail(m); sh.getRange(i + 2, C['Teyit'] + 1).setValue('Hatırlatıldı'); sent++; } catch (e) {}
  });
  Logger.log(sent + ' hatırlatma gönderildi.');
}

/* ---------- raporlar ---------- */
function report(from, to) {
  const t = todayStr();
  from = /^\d{4}-\d{2}-\d{2}$/.test(String(from || '')) ? from : Utilities.formatDate(new Date(Date.now() - 29 * 864e5), TZ, 'yyyy-MM-dd');
  to = /^\d{4}-\d{2}-\d{2}$/.test(String(to || '')) ? to : t;
  const all = rowsAll(), rows = all.filter(r => r[C['ID']] && r[C['Tarih']] >= from && r[C['Tarih']] <= to);
  const n = r => parseInt(r[C['Kişi']], 10) || 0, by = (f, sel) => { const m = {}; sel.forEach(r => { const k = f(r); if (!k) return; m[k] = m[k] || { rez: 0, kisi: 0 }; m[k].rez++; m[k].kisi += n(r); }); return m; };
  const act = rows.filter(r => ACTIVE.indexOf(r[C['Durum']]) >= 0);
  const st = {}; STATUSES.forEach(x => st[x] = 0); rows.forEach(r => st[r[C['Durum']]] = (st[r[C['Durum']]] || 0) + 1);
  const done = st['Geldi'] + st['Gelmedi'];
  const wd = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  const lead = act.map(r => { const c = String(r[C['Oluşturulma']]).slice(0, 10); if (!/^\d{4}/.test(c)) return null; return Math.max(0, Math.round((new Date(r[C['Tarih']] + 'T12:00:00') - new Date(c + 'T12:00:00')) / 864e5)); }).filter(x => x != null);
  // tekrar gelen misafirler
  const firstSeen = {}; all.filter(r => r[C['Durum']] === 'Geldi').sort((a, b) => a[C['Tarih']].localeCompare(b[C['Tarih']])).forEach(r => { const k = guestKey(r[C['Telefon']]); if (k && !firstSeen[k]) firstSeen[k] = r[C['Tarih']]; });
  const came = rows.filter(r => r[C['Durum']] === 'Geldi'), repeat = came.filter(r => { const k = guestKey(r[C['Telefon']]); return k && firstSeen[k] < r[C['Tarih']]; }).length;
  const fbs = feedbackRows().filter(f => String(f[0]).slice(0, 10) >= from && String(f[0]).slice(0, 10) <= to);
  const dist = [0, 0, 0, 0, 0]; fbs.forEach(f => { const p = parseInt(f[5], 10); if (p >= 1 && p <= 5) dist[p - 1]++; });
  return {
    from: from, to: to,
    rez: act.length, kisi: act.reduce((a, r) => a + n(r), 0), talep: rows.length, durum: st,
    gelmeme: done ? Math.round(st['Gelmedi'] / done * 1000) / 10 : 0,
    iptal: rows.length ? Math.round((st['İptal'] + st['Reddedildi']) / rows.length * 1000) / 10 : 0,
    ortKisi: act.length ? Math.round(act.reduce((a, r) => a + n(r), 0) / act.length * 10) / 10 : 0,
    ortGun: lead.length ? Math.round(lead.reduce((a, b) => a + b, 0) / lead.length * 10) / 10 : 0,
    tekrar: came.length ? Math.round(repeat / came.length * 1000) / 10 : 0,
    gun: by(r => wd[new Date(r[C['Tarih']] + 'T12:00:00').getDay()], act),
    saat: by(r => r[C['Saat']], act),
    ogun: by(r => r[C['Öğün']], act),
    alan: by(r => r[C['Alan']], act),
    kaynak: by(r => r[C['Kaynak']] || 'Web', act),
    dil: by(r => String(r[C['Dil']] || 'tr').toUpperCase(), act),
    ozel: by(r => r[C['Özel Gün']], act),
    puan: { adet: fbs.length, ort: fbs.length ? Math.round(fbs.reduce((a, f) => a + (+f[5] || 0), 0) / fbs.length * 10) / 10 : 0, dagilim: dist,
      son: fbs.slice(-12).reverse().map(f => ({ tarih: f[0], ad: f[3], puan: f[5], yorum: f[6] })) }
  };
}

/* ---------- ciro ---------- */
function revSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let rv = ss.getSheetByName(SH_REV);
  if (!rv) { rv = ss.insertSheet(SH_REV); rv.getRange(1, 1, 1, REV_COLS.length).setValues([REV_COLS]).setFontWeight('bold'); rv.setFrozenRows(1); }
  return rv;
}
const money = v => { const n = parseFloat(String(v == null ? '' : v).replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : 0; };

function revenueRows(from, to) {
  const rv = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SH_REV);
  if (!rv || rv.getLastRow() < 2) return [];
  return rv.getRange(2, 1, rv.getLastRow() - 1, REV_COLS.length).getValues()
    .map(r => ({ tarih: r[0] instanceof Date ? Utilities.formatDate(r[0], TZ, 'yyyy-MM-dd') : String(r[0]), nakit: +r[1] || 0, kart: +r[2] || 0, yemek: +r[3] || 0, diger: +r[4] || 0, toplam: +r[5] || 0, adisyon: +r[6] || 0, misafir: +r[7] || 0, not: String(r[8] || '') }))
    .filter(o => /^\d{4}-\d{2}-\d{2}$/.test(o.tarih) && (!from || o.tarih >= from) && (!to || o.tarih <= to))
    .sort((a, b) => a.tarih.localeCompare(b.tarih));
}

function saveRevenue(d) {
  const date = String(d.date || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('bad_date');
  const nakit = money(d.nakit), kart = money(d.kart), yemek = money(d.yemek), diger = money(d.diger);
  const toplam = Math.round((nakit + kart + yemek + diger) * 100) / 100;
  const row = [date, nakit, kart, yemek, diger, toplam, Math.max(0, parseInt(d.adisyon, 10) || 0), Math.max(0, parseInt(d.misafir, 10) || 0), clean(d.not, 300),
    Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm')];
  const rflag = guardDay(date), old = revenueRows(date, date)[0];
  logAction(old ? 'Ciro değişti' : 'Ciro girildi', date, date, (old ? old.toplam + ' ₺ → ' : '') + toplam + ' ₺ (kart ' + kart + ', nakit ' + nakit + ', yemek kartı ' + yemek + ', diğer ' + diger + ')' + rflag);
  const rv = revSheet();
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const n = rv.getLastRow() - 1;
    const dates = n > 0 ? rv.getRange(2, 1, n, 1).getValues().map(r => r[0] instanceof Date ? Utilities.formatDate(r[0], TZ, 'yyyy-MM-dd') : String(r[0])) : [];
    const i = dates.indexOf(date);
    if (i >= 0) rv.getRange(i + 2, 1, 1, REV_COLS.length).setValues([row]);
    else rv.appendRow(row);
    rv.getRange(i >= 0 ? i + 2 : rv.getLastRow(), 1).setNumberFormat('@').setValue(date);
    SpreadsheetApp.flush();
    return { ok: true, revenue: revenueRows(date, date)[0] };
  } finally { lock.releaseLock(); }
}

function revenueMonths(year) {
  year = /^\d{4}$/.test(String(year || '')) ? String(year) : todayStr().slice(0, 4);
  const m = {};
  for (let i = 1; i <= 12; i++) m[year + '-' + ('0' + i).slice(-2)] = { toplam: 0, nakit: 0, kart: 0, yemek: 0, diger: 0, adisyon: 0, misafir: 0, gun: 0 };
  revenueRows(year + '-01-01', year + '-12-31').forEach(o => {
    const k = o.tarih.slice(0, 7), x = m[k]; if (!x) return;
    ['toplam', 'nakit', 'kart', 'yemek', 'diger', 'adisyon', 'misafir'].forEach(f => x[f] += o[f]); x.gun++;
  });
  return { year: year, months: m };
}

/** Rezervasyonla gelen kişi sayısı (Geldi) — ciro girilirken misafir sayısı yazılmadıysa kişi başı hesap için kullanılır */
function coversByDay(from, to) {
  const m = {};
  rowsAll().forEach(r => { if (r[C['Durum']] === 'Geldi' && (!from || r[C['Tarih']] >= from) && (!to || r[C['Tarih']] <= to)) m[r[C['Tarih']]] = (m[r[C['Tarih']]] || 0) + (parseInt(r[C['Kişi']], 10) || 0); });
  return m;
}

/* ---------- değerlendirme ---------- */
function fbToken(id) {
  const props = PropertiesService.getScriptProperties();
  let sec = props.getProperty('FB_SECRET');
  if (!sec) { sec = Utilities.getUuid() + Utilities.getUuid(); props.setProperty('FB_SECRET', sec); }
  const sig = Utilities.computeHmacSha256Signature(String(id), sec);
  return Utilities.base64EncodeWebSafe(sig).replace(/=+$/, '').slice(0, 16);
}

function parseRef(ref) {
  const m = String(ref || '').match(/^([A-Z0-9\-]{4,20})\.([A-Za-z0-9_\-]{16})$/);
  if (!m || fbToken(m[1]) !== m[2]) throw new Error('bad_ref');
  return m[1];
}

function rowById(id) { return rowsAll().filter(r => r[C['ID']] === id)[0] || null; }

function alreadyRated(id) { return feedbackRows().some(f => f[1] === id); }

function feedbackInfo(ref) {
  const id = parseRef(ref), r = rowById(id);
  if (!r) throw new Error('bad_ref');
  return { ok: true, date: r[C['Tarih']], name: r[C['Ad']], lang: r[C['Dil']] || 'tr', rated: alreadyRated(id) };
}

function saveFeedback(ref, rating, comment, source) {
  const id = parseRef(ref), r = rowById(id), s = settings();
  if (!r) throw new Error('bad_ref');
  const p = parseInt(rating, 10);
  if (!(p >= 1 && p <= 5)) throw new Error('bad_rating');
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    if (alreadyRated(id)) return { ok: true, already: true };
    const now = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm');
    SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SH_FB).appendRow([now, id, r[C['Tarih']], r[C['Ad']] + ' ' + r[C['Soyad']],
      r[C['Telefon']], String(p), clean(comment, 1000), source === 'rezervasyon' ? 'Yeni rezervasyonda' : 'E-posta', r[C['Dil']] || 'tr']);
    const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SH_RES);
    sh.getRange(findRow(sh, id), C['Değerlendirme'] + 1).setValue(p + '/5');
    if (p <= 3 && String(s.bildirim_eposta || '').trim()) {
      try {
        MailApp.sendEmail({ to: s.bildirim_eposta, subject: 'Değerlendirme: ' + p + '/5 — ' + r[C['Ad']] + ' ' + r[C['Soyad']],
          htmlBody: '<div style="font-family:Arial,sans-serif;color:#3a2c23"><h2 style="color:#3F1B1D">Düşük puanlı değerlendirme</h2><p><b>' + esc(r[C['Ad']] + ' ' + r[C['Soyad']]) + '</b> · ' + esc(r[C['Tarih']]) + ' ziyareti · ' + p + '/5</p><p>' + esc(comment || '(yorum yok)') + '</p><p>Telefon: ' + esc(r[C['Telefon']]) + '</p></div>', name: s.restoran_adi });
      } catch (e) {}
    }
    return { ok: true, google: p >= 4 && isReal(s.google_yorum) ? s.google_yorum : '' };
  } finally { lock.releaseLock(); }
}

/** Yeni rezervasyon yapan misafirin değerlendirilmemiş son ziyareti (aynı telefon + aynı e-posta veya ad). */
function previousVisitToRate(row) {
  try {
    const k = guestKey(row[C['Telefon']]); if (!k) return null;
    const mail = String(row[C['E-posta']] || '').toLowerCase(), first = String(row[C['Ad']] || '').toLocaleLowerCase('tr');
    const rated = {}; feedbackRows().forEach(f => rated[f[1]] = 1);
    const past = rowsAll().filter(r => r[C['Durum']] === 'Geldi' && r[C['ID']] !== row[C['ID']] && guestKey(r[C['Telefon']]) === k && !rated[r[C['ID']]] &&
      ((mail && String(r[C['E-posta']]).toLowerCase() === mail) || String(r[C['Ad']]).toLocaleLowerCase('tr') === first))
      .sort((a, b) => b[C['Tarih']].localeCompare(a[C['Tarih']]));
    if (!past.length) return null;
    const p = past[0];
    if (p[C['Tarih']] < Utilities.formatDate(new Date(Date.now() - 365 * 864e5), TZ, 'yyyy-MM-dd')) return null;
    return { ref: p[C['ID']] + '.' + fbToken(p[C['ID']]), date: p[C['Tarih']] };
  } catch (e) { return null; }
}

const FB_MAIL = {
  tr: ['Ziyaretiniz nasıldı?', 'Dün bizi ağırladığınız için teşekkür ederiz. Deneyiminizi bir dakikada değerlendirmek ister misiniz? Görüşleriniz bizim için çok değerli.', 'Değerlendir'],
  en: ['How was your visit?', 'Thank you for dining with us yesterday. Would you take a minute to rate your experience? Your feedback means a lot to us.', 'Rate your visit'],
  de: ['Wie war Ihr Besuch?', 'Vielen Dank für Ihren gestrigen Besuch. Möchten Sie Ihr Erlebnis in einer Minute bewerten? Ihre Meinung ist uns sehr wichtig.', 'Jetzt bewerten']
};

/** Her gün 12:00'de: dün "Geldi" olan ve e-postası olan misafirlere değerlendirme bağlantısı gönderir. */
function degerlendirmeGonder() {
  const s = settings();
  if (String(s.degerlendirme || '').toLowerCase().indexOf('h') === 0) return;
  const web = String(s.web || '').trim(); if (!/^https?:\/\//.test(web)) return;
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SH_RES);
  if (!sh || sh.getLastRow() < 2) return;
  const y = Utilities.formatDate(new Date(Date.now() - 864e5), TZ, 'yyyy-MM-dd');
  const from = Utilities.formatDate(new Date(Date.now() - 3 * 864e5), TZ, 'yyyy-MM-dd');   // kota yüzünden kalanlar 3 güne kadar telafi edilir
  const v = sh.getRange(2, 1, sh.getLastRow() - 1, COLS.length).getDisplayValues();
  v.forEach((r, i) => {
    if (r[C['Durum']] !== 'Geldi' || r[C['Tarih']] > y || r[C['Tarih']] < from || !r[C['E-posta']] || r[C['Değerlendirme']]) return;
    const q = mailQuota(); if (q != null && q < 20) return;            // onay e-postaları için kota ayrılır
    const lang = FB_MAIL[r[C['Dil']]] ? r[C['Dil']] : 'tr', L = FB_MAIL[lang];
    const link = web + (web.indexOf('?') >= 0 ? '&' : (web.slice(-1) === '/' ? '?' : '/?')) + 'degerlendirme=' + encodeURIComponent(r[C['ID']] + '.' + fbToken(r[C['ID']]));
    const html = '<div style="font-family:Georgia,serif;color:#3a2c23;max-width:520px"><h2 style="color:#3F1B1D;font-weight:normal">' + esc(s.restoran_adi) + '</h2>' +
      '<p>' + esc(r[C['Ad']]) + ',</p><p>' + esc(L[1]) + '</p><p style="margin:26px 0"><a href="' + esc(link) + '" style="background:#3F1B1D;color:#EFDAC9;padding:12px 22px;text-decoration:none;border-radius:4px">' + esc(L[2]) + '</a></p>' +
      [1, 2, 3, 4, 5].map(n => '<a href="' + esc(link + '&p=' + n) + '" style="color:#947555;font-size:26px;text-decoration:none">★</a>').join(' ') + contactBlock(s, lang) + '</div>';
    try {
      MailApp.sendEmail({ to: r[C['E-posta']], subject: s.restoran_adi + ' — ' + L[0], htmlBody: html, name: s.restoran_adi });
      sh.getRange(i + 2, C['Değerlendirme'] + 1).setValue('Gönderildi');
    } catch (e) { /* kota dolarsa ertesi gün denenmez; elle gönderilebilir */ }
  });
}

/* ================= E-POSTA ================= */

function esc(v) { return String(v || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

function prettyDate(date, lang) {
  const d = new Date(date + 'T12:00:00');
  const loc = { tr: 'tr-TR', en: 'en-GB', de: 'de-DE' }[lang] || 'tr-TR';
  try { return d.toLocaleDateString(loc, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); }
  catch (e) { return date; }
}

function areaLabel(s, name, lang) {
  if (lang === 'tr') return name;
  const i = areas(s).map(a => a.name).indexOf(name);
  const t = i >= 0 ? tr8(s['alanlar_' + lang], i) : null;
  return t ? t[0] : name;
}

function notifyRestaurant(s, row) {
  const to = String(s.bildirim_eposta || '').trim();
  const r = toObj(row);
  const lines = [
    ['Tarih', prettyDate(r['Tarih'], 'tr') + ' · ' + r['Saat']], ['Alan', r['Alan']], ['Kişi', r['Kişi']],
    ['Ad Soyad', r['Ad'] + ' ' + r['Soyad']], ['Telefon', r['Telefon']], ['E-posta', r['E-posta']],
    ['Özel gün', r['Özel Gün']], ['Alerji / not', r['Alerji / Not']], ['Fatura', r['Fatura'] + (r['Fatura Bilgisi'] ? ' — ' + r['Fatura Bilgisi'] : '')]
  ].filter(x => x[1]);
  const wl = r['Durum'] === 'Bekleme listesi';
  const html = '<div style="font-family:Arial,sans-serif;color:#3a2c23"><h2 style="color:#3F1B1D">' + (wl ? 'Bekleme listesine yeni kayıt' : 'Yeni rezervasyon talebi') + '</h2>' +
    '<table cellpadding="6" style="border-collapse:collapse">' + lines.map(x => '<tr><td style="color:#7a6650">' + esc(x[0]) + '</td><td><b>' + esc(x[1]) + '</b></td></tr>').join('') +
    '</table><p>Talep no: ' + esc(r['ID']) + '</p><p>Onaylamak için paneli açın.</p></div>';
  const m = { to: to, subject: (wl ? 'Bekleme listesi — ' : 'Yeni rezervasyon talebi — ') + r['Tarih'] + ' ' + r['Saat'] + ' · ' + r['Kişi'] + ' kişi', htmlBody: html, name: s.restoran_adi };
  if (r['E-posta']) m.replyTo = r['E-posta'];
  pushPhone(s, wl ? 'Bekleme listesi' : 'Yeni rezervasyon talebi', r['Ad'] + ' ' + r['Soyad'] + ' · ' + r['Tarih'] + ' ' + r['Saat'] + ' · ' + r['Kişi'] + ' kişi · ' + r['Alan']);
  if (!to) return;
  try { MailApp.sendEmail(m); } catch (e) { /* kota dolarsa kayıt yine de alınmış olur */ }
}

const MAIL = {
  received: {
    tr: ['Rezervasyon talebiniz alındı', 'Talebiniz bize ulaştı. Ekibimiz kısa süre içinde onaylayıp size dönüş yapacaktır.'],
    en: ['We have received your reservation request', 'Your request has reached us. Our team will confirm it shortly.'],
    de: ['Ihre Reservierungsanfrage ist eingegangen', 'Ihre Anfrage ist bei uns eingegangen. Unser Team bestätigt sie in Kürze.']
  },
  confirmed: {
    tr: ['Rezervasyonunuz onaylandı', 'Rezervasyonunuz onaylanmıştır. Sizi ağırlamayı dört gözle bekliyoruz.'],
    en: ['Your reservation is confirmed', 'Your reservation is confirmed. We look forward to welcoming you.'],
    de: ['Ihre Reservierung ist bestätigt', 'Ihre Reservierung ist bestätigt. Wir freuen uns auf Ihren Besuch.']
  },
  changed: {
    tr: ['Rezervasyonunuz güncellendi', 'Rezervasyonunuzun ayrıntıları güncellendi. Güncel bilgiler aşağıdadır.'],
    en: ['Your reservation has been updated', 'The details of your reservation have been updated. Please see the current details below.'],
    de: ['Ihre Reservierung wurde geändert', 'Die Details Ihrer Reservierung wurden aktualisiert. Die aktuellen Angaben finden Sie unten.']
  },
  waitlisted: {
    tr: ['Bekleme listesine alındınız', 'Seçtiğiniz saat şu an dolu; sizi bekleme listesine aldık. Yer açıldığında ekibimiz sizinle iletişime geçecek. Bu e-posta bir rezervasyon onayı değildir.'],
    en: ['You are on our waiting list', 'The time you chose is currently fully booked, so we have added you to our waiting list. Our team will contact you if a table becomes available. This email is not a booking confirmation.'],
    de: ['Sie stehen auf unserer Warteliste', 'Die gewünschte Zeit ist derzeit ausgebucht; wir haben Sie auf unsere Warteliste gesetzt. Sobald ein Tisch frei wird, meldet sich unser Team. Diese E-Mail ist keine Reservierungsbestätigung.']
  },
  waitlistClosed: {
    tr: ['Bekleme listesi hakkında', 'Üzgünüz, bekleme listesinde olduğunuz saat için yer açılmadı. Başka bir gün ya da saat için sizi ağırlamaktan memnuniyet duyarız.'],
    en: ['About the waiting list', 'We are sorry, no table became available for the time you were waiting for. We would be delighted to welcome you on another day or time.'],
    de: ['Zur Warteliste', 'Leider ist für die gewünschte Zeit kein Tisch frei geworden. Gern begrüßen wir Sie an einem anderen Tag oder zu einer anderen Uhrzeit.']
  },
  declined: {
    tr: ['Rezervasyon talebiniz hakkında', 'Üzgünüz, talep ettiğiniz saat için rezervasyonunuzu gerçekleştiremiyoruz. Farklı bir saat için bizimle iletişime geçebilirsiniz.'],
    en: ['About your reservation request', 'We are sorry, we are unable to accommodate your reservation at the requested time. Please contact us for another time.'],
    de: ['Zu Ihrer Reservierungsanfrage', 'Leider können wir Ihre Reservierung zur gewünschten Zeit nicht ermöglichen. Bitte kontaktieren Sie uns für einen anderen Termin.']
  }
};

function mailGuest(s, row, kind) {
  const r = Array.isArray(row) ? toObj(row) : row;
  const lang = MAIL[kind][r['Dil']] ? r['Dil'] : 'tr';
  const [subj, msg] = MAIL[kind][lang];
  const L = { tr: ['Tarih', 'Saat', 'Alan', 'Kişi', 'Talep no'], en: ['Date', 'Time', 'Area', 'Guests', 'Reference'], de: ['Datum', 'Uhrzeit', 'Bereich', 'Personen', 'Referenz'] }[lang];
  const html = '<div style="font-family:Georgia,serif;color:#3a2c23;max-width:520px"><h2 style="color:#3F1B1D;font-weight:normal">' + esc(s.restoran_adi) + '</h2>' +
    '<p>' + esc(msg) + '</p><table cellpadding="6">' +
    [[L[0], prettyDate(r['Tarih'], lang)], [L[1], r['Saat']], [L[2], areaLabel(s, r['Alan'], lang)], [L[3], r['Kişi']], [L[4], r['ID']]]
      .map(x => '<tr><td style="color:#7a6650">' + esc(x[0]) + '</td><td><b>' + esc(x[1]) + '</b></td></tr>').join('') +
    '</table>' + contactBlock(s, lang) + '</div>';
  const m = { to: r['E-posta'], subject: s.restoran_adi + ' — ' + subj, htmlBody: html, name: s.restoran_adi };
  const reply = String(s.bildirim_eposta || '').split(',')[0].trim();
  if (reply) m.replyTo = reply;
  try { MailApp.sendEmail(m); } catch (e) { /* kota dolarsa sessiz geç */ }
}

const CONTACT = {
  tr: ['Değişiklik veya iptal için bize ulaşın', 'Telefon', 'WhatsApp', 'Adres'],
  en: ['To change or cancel, please contact us', 'Phone', 'WhatsApp', 'Address'],
  de: ['Für Änderungen oder Stornierungen kontaktieren Sie uns bitte', 'Telefon', 'WhatsApp', 'Adresse']
};
const isReal = v => v && !/^\[.*\]$/.test(String(v).trim());   // [Telefon] gibi yer tutucuları gösterme

function contactBlock(s, lang) {
  const L = CONTACT[lang] || CONTACT.tr;
  const wa = String(s.whatsapp || '').replace(/\D/g, '');
  const rows = [];
  if (isReal(s.telefon)) rows.push(esc(L[1]) + ': <a href="tel:' + esc(String(s.telefon).replace(/[^\d+]/g, '')) + '" style="color:#3F1B1D">' + esc(s.telefon) + '</a>');
  if (wa && !/^90+5?0+$/.test(wa)) rows.push(esc(L[2]) + ': <a href="https://wa.me/' + wa + '" style="color:#3F1B1D">+' + wa + '</a>');
  if (isReal(s.adres)) rows.push(esc(L[3]) + ': ' + esc(s.adres));
  if (isReal(s.web)) rows.push('<a href="' + esc(s.web) + '" style="color:#3F1B1D">' + esc(String(s.web).replace(/^https?:\/\//, '')) + '</a>');
  if (!rows.length) return '';
  return '<p style="margin-top:22px;padding-top:14px;border-top:1px solid #e4d6c8;color:#7a6650;font-size:14px;line-height:1.7">' +
    esc(L[0]) + '<br>' + rows.join('<br>') + '</p>';
}

/* ================= YARDIMCI ================= */

function columnLetter(n) { let s = ''; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }
