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
 */

const TZ = 'Europe/Istanbul';
const SH_RES = 'Rezervasyonlar';
const SH_SET = 'Ayarlar';
const SH_OFF = 'Kapalı Günler';

const COLS = ['ID', 'Oluşturulma', 'Tarih', 'Saat', 'Öğün', 'Alan', 'Kişi', 'Ad', 'Soyad', 'Telefon', 'E-posta',
  'Özel Gün', 'Alerji / Not', 'Sağlık Verisi Rızası', 'Fatura', 'Fatura Bilgisi', 'Durum', 'Personel Notu',
  'Güncelleme', 'Dil', 'Kaynak'];
const C = {}; COLS.forEach((c, i) => C[c] = i);

const STATUSES = ['Yeni', 'Onaylandı', 'Geldi', 'Gelmedi', 'İptal', 'Reddedildi'];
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
  ['web', '', 'Sitenin adresi, örn: https://korucuisine.com (e-postalarda görünür)'],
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
  }
  sh.getRange(2, 1, sh.getMaxRows() - 1, COLS.length).setNumberFormat('@');
  const statusRule = SpreadsheetApp.newDataValidation().requireValueInList(STATUSES, true).build();
  sh.getRange(2, C['Durum'] + 1, sh.getMaxRows() - 1, 1).setDataValidation(statusRule);
  const colours = { 'Yeni': '#FCE8B2', 'Onaylandı': '#D9EAD3', 'Geldi': '#B6D7A8', 'Gelmedi': '#F4CCCC', 'İptal': '#EEEEEE', 'Reddedildi': '#EEEEEE' };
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

  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('ADMIN_KEY')) {
    const key = Utilities.getUuid().replace(/-/g, '').slice(0, 12);
    props.setProperty('ADMIN_KEY', key);
  }
  kurTemizlik();
  Logger.log('Panel şifresi: ' + props.getProperty('ADMIN_KEY'));
  Logger.log('Kurulum tamam. Şimdi Dağıt > Yeni dağıtım > Web uygulaması.');
}

/** Her gece 03:00–04:00 arası çalışan KVKK temizliğini kurar (setup bunu kendisi çağırır). */
function kurTemizlik() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'gunlukTemizlik').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('gunlukTemizlik').timeBased().everyDays(1).atHour(3).inTimezone(TZ).create();
  Logger.log('Gece temizliği kuruldu.');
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
    Logger.log('Temizlik: ' + a + ' alerji kaydı silindi, ' + p + ' kayıt anonimleştirildi.');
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
    return out({ ok: false, error: 'unknown_action' });
  } catch (err) { return out({ ok: false, error: String(err.message || err) }); }
}

function doPost(e) {
  try {
    const body = JSON.parse((e.postData && e.postData.contents) || '{}');
    const a = body.action;
    if (a === 'create') return out(createReservation(body.data || {}, false, body.turnstile));
    // --- panel (şifreli) ---
    requireAdmin(body.key);
    if (a === 'login') return out({ ok: true, name: settings().restoran_adi });
    if (a === 'list') return out({ ok: true, rows: listReservations(body.from, body.to), pending: pendingCount() });
    if (a === 'pending') return out({ ok: true, rows: listPending() });
    if (a === 'update') return out(updateReservation(body.id, body.status, body.note));
    if (a === 'adminCreate') return out(createReservation(body.data || {}, true));
    if (a === 'avail') return out({ ok: true, slots: availability(body.date) });
    return out({ ok: false, error: 'unknown_action' });
  } catch (err) { return out({ ok: false, error: String(err.message || err) }); }
}

function out(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function requireAdmin(key) {
  const cache = CacheService.getScriptCache();
  const fails = parseInt(cache.get('admin_fail') || '0', 10);
  if (fails >= 10) throw new Error('locked');                  // 15 dk içinde 10 hatalı deneme → kilit
  const real = PropertiesService.getScriptProperties().getProperty('ADMIN_KEY');
  if (!real || !key || String(key) !== real) {
    cache.put('admin_fail', String(fails + 1), 15 * 60);
    Utilities.sleep(800);
    throw new Error('unauthorized');
  }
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

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const dur = Math.max(15, parseInt(s.oturma_dk, 10) || 120);
    const step = Math.max(5, parseInt(s.aralik_dk, 10) || 30);
    const left = remainingFor(activeRowsOn(date), ar, toMinRel(time, meal), dur, step);
    if (!isAdmin && left < guests) return { ok: false, error: 'full', left: left };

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
    row[C['Durum']] = isAdmin ? clean(d.status || 'Onaylandı', 20) : 'Yeni';
    row[C['Personel Notu']] = isAdmin ? clean(d.note, 300) : '';
    row[C['Güncelleme']] = now;
    row[C['Dil']] = clean(d.lang || 'tr', 5);
    row[C['Kaynak']] = isAdmin ? clean(d.source || 'Panel', 20) : 'Web';
    SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SH_RES).appendRow(row);
    SpreadsheetApp.flush();

    if (!isAdmin) {
      notifyRestaurant(s, row);
      if (row[C['E-posta']]) mailGuest(s, row, 'received');
    }
    return { ok: true, id: id };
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
    if (status) sh.getRange(rowNum, C['Durum'] + 1).setValue(status);
    if (note != null) sh.getRange(rowNum, C['Personel Notu'] + 1).setValue(clean(note, 300));
    sh.getRange(rowNum, C['Güncelleme'] + 1).setValue(Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'));
    SpreadsheetApp.flush();
    const after = sh.getRange(rowNum, 1, 1, COLS.length).getDisplayValues()[0];
    if (status && status !== before[C['Durum']] && after[C['E-posta']]) {
      if (status === 'Onaylandı') mailGuest(settings(), after, 'confirmed');
      if (status === 'İptal' || status === 'Reddedildi') mailGuest(settings(), after, 'declined');
    }
    return { ok: true, row: toObj(after) };
  } finally { lock.releaseLock(); }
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
  if (!to) return;
  const r = toObj(row);
  const lines = [
    ['Tarih', prettyDate(r['Tarih'], 'tr') + ' · ' + r['Saat']], ['Alan', r['Alan']], ['Kişi', r['Kişi']],
    ['Ad Soyad', r['Ad'] + ' ' + r['Soyad']], ['Telefon', r['Telefon']], ['E-posta', r['E-posta']],
    ['Özel gün', r['Özel Gün']], ['Alerji / not', r['Alerji / Not']], ['Fatura', r['Fatura'] + (r['Fatura Bilgisi'] ? ' — ' + r['Fatura Bilgisi'] : '')]
  ].filter(x => x[1]);
  const html = '<div style="font-family:Arial,sans-serif;color:#3a2c23"><h2 style="color:#3F1B1D">Yeni rezervasyon talebi</h2>' +
    '<table cellpadding="6" style="border-collapse:collapse">' + lines.map(x => '<tr><td style="color:#7a6650">' + esc(x[0]) + '</td><td><b>' + esc(x[1]) + '</b></td></tr>').join('') +
    '</table><p>Talep no: ' + esc(r['ID']) + '</p><p>Onaylamak için paneli açın.</p></div>';
  const m = { to: to, subject: 'Yeni rezervasyon talebi — ' + r['Tarih'] + ' ' + r['Saat'] + ' · ' + r['Kişi'] + ' kişi', htmlBody: html, name: s.restoran_adi };
  if (r['E-posta']) m.replyTo = r['E-posta'];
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
