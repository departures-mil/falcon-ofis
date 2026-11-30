/* Falcon Ofis — derin genel arama (1.84.0; 1.88.0: sayfa içi arama kutuları + üst çubukta sabit arama kutusu)
 * Üst çubuktaki «Ara (Ctrl K)» penceresinin arama motoru. Masaüstü + telefon.
 *  - HER YERDE: kasa hareketlerinin bütün alanları (açıklama, kişi, kategori, kasa, tutar, tarih, Sham Cash dekontunun TÜM metni
 *    sc_doc: ad, hesap, işlem no, not, diğer alanlar; Notum, ödeme yöntemi, bağlı dekont dosyalarının adları), kişiler (iletişim dahil),
 *    notlar, görevler, ürünler (+ barkod / kod), malzemeler (+ hareketler), demirbaşlar, borçlar (+ ödemeler), hediyeler, internet
 *    (+ ödemeler), düzenli ödemeler (+ ödemeler), dekont dosyaları (+ bağlı hareket), FATURALAR (no, müşteri, kalemler, not),
 *    faturaya özel dosyalar, müşteriler, alış / satış, elektrik sayaçları, kasalar, Sham Cash alıcıları, kripto cüzdanlar.
 *  - DERİN: Türkçe / Arapça / İngilizce ek ayıklama (kiraları → kira, الإيجار → ايجار, rents → rent), yumuşama (kitabı → kitap),
 *    eş anlamlılar ve üç dil karşılıkları (kira = rent = إيجار …), çevrimdışı sözlük (FalconSozluk) karşılıkları, yazım hatası
 *    toleransı (5+ harf: 1, 8+ harf: 2 harf fark), sayılar (1.500 = 1,500 = 1500 = ١٥٠٠), tarihler (29.11.2026 = 2026-11-29).
 *  - Sonuçlar puana göre sıralanır (birebir > ek / eş anlam > yazım hatası; başlıkta geçen önde); eşleşme başlıkta / alt satırda
 *    görünmüyorsa nerede bulunduğu (ör. «Dekont: …») küçük bir parça olarak gösterilir.
 * Bundle'a bağlantı: araclar/patch-ui-184.py (FX.SRC → sources, eşleşme → matcher, alt satır → sub, ipucu → info).
 */
(function (root) {
  'use strict';
  var VERSION = '1.88.0';

  // ---------- harf katlama ----------
  function fold(s) {
    return String(s == null ? '' : s).toLocaleLowerCase('tr')
      .replace(/[٠-٩]/g, function (d) { return String(d.charCodeAt(0) - 0x660); })
      .replace(/[۰-۹]/g, function (d) { return String(d.charCodeAt(0) - 0x6f0); })
      .replace(/ı/g, 'i').replace(/̇/g, '').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's').replace(/ö/g, 'o').replace(/ç/g, 'c')
      .replace(/[âàáäã]/g, 'a').replace(/[îíïì]/g, 'i').replace(/[ûúùü]/g, 'u').replace(/[ôóòõ]/g, 'o').replace(/[éèêë]/g, 'e')
      .replace(/[أإآٱ]/g, 'ا').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/ء/g, '').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
      .replace(/[ک]/g, 'ك').replace(/[ی]/g, 'ي').replace(/ـ/g, '').replace(/[ً-ْٰ]/g, '');
  }
  var SEP = /[^0-9a-z؀-ۿ]+/g;
  function words(s) { return fold(s).split(SEP).filter(Boolean); }

  // ---------- eş anlamlılar (tr / en / ar; katlanmış hâlde karşılaştırılır) ----------
  var SYN_RAW = [
    'kira|kiralama|kiralık|rent|rental|lease|إيجار|اجار|أجرة|استئجار',
    'maaş|ücret|maas|aylık|salary|wage|wages|payroll|pay|راتب|رواتب|أجر|معاش',
    'fatura|faturalar|invoice|bill|فاتورة|فواتير',
    'dekont|makbuz|fiş|fis|receipt|voucher|slip|إيصال|ايصال|وصل|سند|إشعار',
    'elektrik|cereyan|elektirik|electricity|electric|power|كهرباء|كهربا',
    'su|water|مياه|ماء',
    'doğalgaz|dogalgaz|gaz|gas|غاز',
    'internet|wifi|wi-fi|ağ|network|إنترنت|انترنت|شبكة',
    'telefon|cep|gsm|mobil|phone|mobile|هاتف|جوال|موبايل|تلفون',
    'borç|borc|alacak|debt|loan|credit|owe|دين|ديون|قرض|سلفة',
    'ödeme|odeme|payment|paid|pay|دفع|دفعة|سداد|تسديد',
    'tahsilat|tahsil|collection|collected|تحصيل|قبض',
    'giriş|gelir|giren|income|incoming|in|revenue|دخل|وارد|إيراد|ايراد',
    'çıkış|gider|harcama|masraf|expense|expenses|outgoing|spending|out|مصروف|مصاريف|صادر|نفقة|نفقات',
    'satış|satis|sale|sales|sold|sell|بيع|مبيعات',
    'alış|alis|alım|satın alma|purchase|purchases|buy|bought|شراء|مشتريات',
    'hediye|bağış|bagis|ikram|gift|donation|present|هدية|هدايا|تبرع',
    'infak|sadaka|zekat|zekât|charity|alms|zakat|صدقة|زكاة|إنفاق|انفاق',
    'aidat|dues|subscription|abonelik|membership|اشتراك|رسوم',
    'kasa|hesap|cüzdan|cash box|account|wallet|cash|صندوق|حساب|محفظة',
    'para|nakit|money|cash|مال|نقد|نقود|فلوس',
    'transfer|havale|aktarım|aktarma|virman|transfer|wire|تحويل|حوالة',
    'dolar|usd|$|amerikan doları|dollar|دولار',
    'lira|syp|suriye lirası|ل.س|syrian pound|ليرة|ليره',
    'tl|try|türk lirası|turkish lira|ليرة تركية',
    'euro|avro|eur|€|يورو',
    'usdt|tether|kripto|crypto|coin|bitcoin|btc|عملة رقمية|تيثر',
    'sham cash|shamcash|şam kaş|şam cash|شام كاش|شام',
    'kişi|kisi|insan|müşteri|people|person|contact|customer|client|شخص|أشخاص|عميل|زبون',
    'müşteri|musteri|alıcı|customer|client|buyer|عميل|زبون|مشتري',
    'tedarikçi|satıcı|firma|supplier|vendor|seller|company|مورد|بائع|شركة',
    'not|notum|açıklama|note|notes|memo|description|ملاحظة|ملاحظات|وصف',
    'görev|iş|yapılacak|task|todo|job|مهمة|مهام',
    'ürün|urun|mal|product|item|goods|منتج|منتجات|سلعة|بضاعة',
    'malzeme|materyal|sarf|material|supply|supplies|مادة|مواد|لوازم',
    'demirbaş|demirbas|envanter|asset|fixed asset|inventory|أصول|اصل|موجودات',
    'stok|depo|ambar|stock|warehouse|store|مخزون|مستودع|مخزن',
    'fiyat|tutar|bedel|price|amount|cost|سعر|مبلغ|ثمن|تكلفة',
    'indirim|iskonto|discount|خصم|تخفيض',
    'kdv|vergi|tax|vat|ضريبة|القيمة المضافة',
    'kâr|kar|kazanç|profit|gain|ربح|أرباح|مكسب',
    'zarar|ziyan|loss|خسارة',
    'ortak|ortaklık|pay|hisse|partner|share|shares|شريك|حصة|حصص',
    'sermaye|capital|رأس المال|راس مال',
    'yakıt|benzin|mazot|motorin|fuel|petrol|diesel|gasoline|وقود|بنزين|مازوت|ديزل',
    'yemek|gıda|yiyecek|market|food|meal|grocery|طعام|اكل|أكل|غذاء|بقالة',
    'ulaşım|taksi|yol|nakliye|kargo|transport|taxi|shipping|cargo|freight|نقل|مواصلات|شحن|تاكسي',
    'bakım|onarım|tamir|servis|maintenance|repair|service|صيانة|تصليح|إصلاح',
    'temizlik|cleaning|تنظيف|نظافة',
    'kırtasiye|kırtasiye|kağıt|stationery|paper|قرطاسية|ورق',
    'bilgisayar|laptop|pc|computer|حاسوب|كمبيوتر|لابتوب',
    'yazıcı|printer|طابعة',
    'jeneratör|generator|مولد|مولدة',
    'abonelik|üyelik|subscription|اشتراك',
    'banka|bank|بنك|مصرف',
    'iban|hesap no|hesap numarası|account number|account no|رقم الحساب|ايبان',
    'işlem no|referans|ref|reference|transaction id|transaction|رقم العملية|مرجع|عملية',
    'gönderen|gönderici|sender|from|payer|المرسل|مرسل|من',
    'alıcı|alan|recipient|receiver|payee|to|beneficiary|المستلم|مستلم|المستفيد|إلى',
    'tarih|gün|date|day|تاريخ|يوم',
    'ay|aylık|month|monthly|شهر|شهري',
    'yıl|sene|yıllık|year|yearly|annual|سنة|سنوي|عام',
    'hafta|haftalık|week|weekly|أسبوع|اسبوع|أسبوعي',
    'bugün|today|اليوم',
    'dün|yesterday|أمس|امس',
    'ocak|january|jan|كانون الثاني|يناير',
    'şubat|subat|february|feb|شباط|فبراير',
    'mart|march|mar|آذار|اذار|مارس',
    'nisan|april|apr|نيسان|أبريل',
    'mayıs|mayis|may|أيار|ايار|مايو',
    'haziran|june|jun|حزيران|يونيو',
    'temmuz|july|jul|تموز|يوليو',
    'ağustos|agustos|august|aug|آب|اب|أغسطس',
    'eylül|eylul|september|sep|sept|أيلول|ايلول|سبتمبر',
    'ekim|october|oct|تشرين الأول|تشرين الاول|أكتوبر',
    'kasım|kasim|november|nov|تشرين الثاني|نوفمبر',
    'aralık|aralik|december|dec|كانون الأول|كانون الاول|ديسمبر',
    'anne|annem|mother|mom|أم|والدة|امي',
    'baba|babam|father|dad|أب|والد|ابي',
    'kardeş|abi|ağabey|abla|brother|sister|sibling|أخ|اخ|أخت|اخت',
    'eş|hanım|karı|koca|wife|husband|spouse|زوجة|زوج',
    'oğul|oğlum|kız|kızım|çocuk|son|daughter|child|kid|ابن|بنت|ولد|طفل',
    'arkadaş|dost|friend|صديق|رفيق',
    'komşu|neighbor|neighbour|جار',
    'işçi|personel|çalışan|eleman|worker|employee|staff|عامل|موظف|عمال',
    'patron|müdür|yönetici|boss|manager|director|مدير|رئيس',
    'ev|konut|daire|house|home|apartment|flat|بيت|منزل|شقة',
    'dükkan|dükkân|mağaza|işyeri|ofis|büro|shop|store|office|محل|متجر|مكتب',
    'araba|araç|otomobil|car|vehicle|سيارة|مركبة',
    'ilaç|eczane|doktor|hastane|sağlık|medicine|pharmacy|doctor|hospital|health|دواء|صيدلية|طبيب|مستشفى|صحة',
    'okul|eğitim|kurs|ders|school|education|course|tuition|مدرسة|تعليم|دورة|درس',
    'giyim|elbise|kıyafet|clothes|clothing|ملابس|لباس',
    'mobilya|furniture|أثاث|اثاث',
    'kablo|cable|wire|كابل|سلك',
    'lamba|ampul|aydınlatma|lamp|bulb|light|lighting|مصباح|لمبة|إضاءة',
    'pano|panel|board|لوحة',
    'kamera|cctv|camera|كاميرا',
    'vida|cıvata|somun|screw|bolt|nut|برغي|مسمار|صامولة',
    'boya|paint|دهان|طلاء',
    'çimento|beton|cement|concrete|اسمنت|إسمنت|خرسانة',
    'demir|çelik|iron|steel|حديد|فولاذ',
    'parça|yedek parça|part|spare part|قطعة|قطع غيار',
    'sipariş|order|طلب|طلبية',
    'teklif|proforma|quote|quotation|offer|عرض سعر|عرض',
    'sözleşme|kontrat|contract|agreement|عقد|اتفاقية',
    'iade|geri ödeme|refund|return|استرداد|إرجاع|مرتجع',
    'avans|ön ödeme|advance|prepayment|سلفة|دفعة مقدمة',
    'taksit|installment|instalment|قسط|أقساط',
    'kur|döviz|exchange|rate|fx|صرف|سعر الصرف',
    'diğer|başka|other|misc|أخرى|اخرى|متفرقات',
    'arşiv|silinen|çöp|archive|deleted|trash|أرشيف|محذوف|سلة'
  ];
  var CAT_KEYS = { rent: 'kira', salary: 'maaş', bill: 'fatura', expense: 'gider', sale: 'satış', purchase: 'alış', debt: 'borç', gift: 'hediye',
    profit_share: 'kâr', material: 'malzeme', asset: 'demirbaş', transfer: 'transfer', crypto_in: 'kripto', crypto_out: 'kripto', capital: 'sermaye', other: 'diğer',
    shamcash: 'sham cash', cash: 'nakit', bank: 'banka', in: 'giriş', out: 'çıkış', pending: 'bekleyen', paid: 'ödendi', partial: 'kısmi', todo: 'yapılacak', doing: 'yapılıyor', done: 'bitti' };
  SYN_RAW.push('bekleyen|ödenmemiş|açık|pending|unpaid|open|معلق|غير مدفوع', 'ödendi|ödenmiş|kapandı|paid|settled|مدفوع|مسدد', 'kısmi|partial|جزئي',
    'bitti|tamamlandı|yapıldı|done|completed|finished|منجز|مكتمل', 'yapılıyor|sürüyor|doing|in progress|قيد التنفيذ');

  var SYN = null; // katlanmış kelime → [grup no]
  var GROUPS = [];
  var DISP = Object.create(null); // katlanmış → yazıldığı gibi (ipucunda gösterilir)
  function buildSyn() {
    if (SYN) return;
    SYN = Object.create(null);
    SYN_RAW.forEach(function (line, gi) {
      var g = [];
      line.split('|').forEach(function (x) { var f = fold(x).replace(SEP, ' ').trim(); if (f && g.indexOf(f) < 0) { g.push(f); if (!DISP[f]) DISP[f] = x; } });
      GROUPS[gi] = g;
      g.forEach(function (f) { (SYN[f] = SYN[f] || []).push(gi); });
    });
  }

  // ---------- ek ayıklama ----------
  var TR_SUF = ['larimizin', 'lerimizin', 'larindan', 'lerinden', 'larinin', 'lerinin', 'larimiz', 'lerimiz', 'lariniz', 'leriniz', 'larina', 'lerine',
    'larini', 'lerini', 'larda', 'lerde', 'lardan', 'lerden', 'lari', 'leri', 'lar', 'ler', 'imizin', 'umuzun', 'imiz', 'umuz', 'iniz', 'unuz',
    'sinin', 'sunun', 'sina', 'sine', 'sini', 'suna', 'sune', 'sunu', 'inin', 'unun', 'nin', 'nun', 'ndan', 'nden', 'nda', 'nde', 'ndaki', 'ndeki',
    'daki', 'deki', 'taki', 'teki', 'dan', 'den', 'tan', 'ten', 'da', 'de', 'ta', 'te', 'yla', 'yle', 'ya', 'ye', 'yi', 'yu', 'la', 'le',
    'lik', 'luk', 'li', 'lu', 'siz', 'suz', 'ci', 'cu', 'ca', 'ce', 'si', 'su', 'im', 'um', 'in', 'un', 'm', 'n', 'i', 'u', 'a', 'e'];
  var VOW = /[aeiou]/;
  var SOFT = { b: 'p', c: 'c', d: 't', g: 'k' };
  function trStems(w) {
    var out = [], cur = w;
    for (var pass = 0; pass < 3; pass++) {
      var hit = false;
      for (var i = 0; i < TR_SUF.length; i++) {
        var s = TR_SUF[i];
        if ((pass > 0 || w.length < 5) && s.length < 2) continue;
        if (cur.length - s.length < 3 || cur.slice(-s.length) !== s) continue;
        var rest = cur.slice(0, -s.length), endV = VOW.test(rest.slice(-1));
        if (/^(si|su|sina|sine|sini|suna|sunu|sinin|sunun|m|n|nin|nun|nda|nde|ndan|nden|ya|ye|yi|yu|yla|yle)$/.test(s) && !endV) continue;
        if (/^(i|u|a|e|im|um|in|un|inin|unun|imiz|umuz|iniz|unuz|imizin|umuzun)$/.test(s) && endV) continue;
        cur = rest; out.push(cur); hit = true; break;
      }
      if (!hit) break;
    }
    out.slice().forEach(function (st) { var l = st.slice(-1); if (SOFT[l] && SOFT[l] !== l) out.push(st.slice(0, -1) + SOFT[l]); if (l === 'g') out.push(st.slice(0, -1) + 'k'); });
    return out.filter(function (x, i, a) { return a.indexOf(x) === i; });
  }
  var AR_PRE = ['وال', 'بال', 'كال', 'فال', 'لل', 'ال', 'و', 'ب', 'ل', 'ف', 'ك'];
  var AR_SUF = ['ات', 'ون', 'ين', 'ان', 'ها', 'هم', 'كم', 'نا', 'ه', 'ي'];
  function arStems(w) {
    var out = [], cur = w;
    for (var i = 0; i < AR_PRE.length; i++) { var p = AR_PRE[i]; if (cur.indexOf(p) === 0 && cur.length - p.length >= 3) { cur = cur.slice(p.length); out.push(cur); break; } }
    for (var j = 0; j < AR_SUF.length; j++) { var s = AR_SUF[j]; if (cur.length - s.length >= 3 && cur.slice(-s.length) === s) { out.push(cur.slice(0, -s.length)); break; } }
    return out;
  }
  function enStems(w) {
    var out = [];
    if (/ies$/.test(w) && w.length > 4) out.push(w.slice(0, -3) + 'y');
    if (/(ses|xes|ches|shes)$/.test(w)) out.push(w.slice(0, -2));
    if (/s$/.test(w) && !/ss$/.test(w) && w.length > 3) out.push(w.slice(0, -1));
    if (/ing$/.test(w) && w.length > 5) out.push(w.slice(0, -3));
    if (/ed$/.test(w) && w.length > 4) out.push(w.slice(0, -2));
    return out;
  }
  function stems(w) {
    if (/[؀-ۿ]/.test(w)) return arStems(w);
    if (/^[0-9]/.test(w)) return [];
    return trStems(w).concat(enStems(w));
  }

  // ---------- sayı / tarih ----------
  function numVariants(raw) {
    var s = String(raw).replace(/[٠-٩]/g, function (d) { return String(d.charCodeAt(0) - 0x660); });
    if (!/^[0-9][0-9.,'\s]*$/.test(s) || !/[0-9]/.test(s)) return [];
    var out = [], digits = s.replace(/[^0-9.,]/g, '');
    var m = digits.match(/^(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{4})$/);
    if (m) { out.push(m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2)); return out; }
    var lastSep = Math.max(digits.lastIndexOf('.'), digits.lastIndexOf(','));
    var intPart = digits, dec = '';
    if (lastSep >= 0 && digits.length - lastSep - 1 > 0 && digits.length - lastSep - 1 <= 2) { intPart = digits.slice(0, lastSep); dec = digits.slice(lastSep + 1); }
    intPart = intPart.replace(/[.,]/g, '');
    if (!intPart) return [];
    var n = Number(intPart + (dec ? '.' + dec : ''));
    if (!isFinite(n)) return [];
    out.push(String(n));
    return out.filter(function (x, i, a) { return x && a.indexOf(x) === i && x !== s; });
  }

  // ---------- sözlük (çevrimdışı çeviri kütüphanesi) ----------
  function dictVariants(w) {
    var S = root.FalconSozluk, out = [];
    if (!S || typeof S.translate !== 'function' || w.length < 3 || /^[0-9]/.test(w) || /[؀-ۿ]/.test(w)) return out;
    ['en', 'ar'].forEach(function (lg) {
      try {
        var r = S.translate(w, lg);
        if (r && r.hit && r.text) { var f = fold(r.text).replace(SEP, ' ').trim(); if (f && f !== w && f.length >= 2) out.push(f); }
      } catch (e) { /* sözlük yoksa geç */ }
    });
    return out;
  }

  // ---------- yazım hatası ----------
  function dist(a, b, max) {
    var la = a.length, lb = b.length;
    if (Math.abs(la - lb) > max) return max + 1;
    var prev2 = null, prev = new Array(lb + 1), cur;
    for (var j = 0; j <= lb; j++) prev[j] = j;
    for (var i = 1; i <= la; i++) {
      cur = new Array(lb + 1); cur[0] = i; var best = cur[0];
      for (var k = 1; k <= lb; k++) {
        var c = a.charCodeAt(i - 1) === b.charCodeAt(k - 1) ? 0 : 1;
        var v = Math.min(prev[k] + 1, cur[k - 1] + 1, prev[k - 1] + c);
        if (prev2 && i > 1 && k > 1 && a.charCodeAt(i - 1) === b.charCodeAt(k - 2) && a.charCodeAt(i - 2) === b.charCodeAt(k - 1)) v = Math.min(v, prev2[k - 2] + 1);
        cur[k] = v; if (v < best) best = v;
      }
      if (best > max) return max + 1;
      prev2 = prev; prev = cur;
    }
    return prev[lb];
  }
  function fuzzMax(w) { return /^[0-9]/.test(w) ? 0 : w.length >= 8 ? 2 : w.length >= 5 ? 1 : 0; }

  // ---------- satır metni (her alan) ----------
  var SKIP_KEY = /^(id|.*_id|created_at|updated_at|.*_path|.*paths|sc_qr_text|sig|sha.*|hash|use_count|last_used|sort_order|hidden|info_only|paid_date|people_ids)$/;
  var LABELS = {
    sc_doc: ['Dekont', 'Receipt', 'الإيصال'], sc_note: ['Notum', 'My note', 'ملاحظتي'], sc_name: ['Sham Cash', 'Sham Cash', 'شام كاش'],
    sc_account: ['Hesap', 'Account', 'الحساب'], sc_ref: ['İşlem no', 'Transaction no', 'رقم العملية'], sc_phone: ['Telefon', 'Phone', 'الهاتف'],
    note: ['Not', 'Note', 'ملاحظة'], description: ['Açıklama', 'Description', 'الوصف'], items: ['Kalemler', 'Items', 'البنود'],
    contacts: ['İletişim', 'Contacts', 'التواصل'], rcpt: ['Dosya', 'File', 'الملف'], body: ['Not', 'Note', 'ملاحظة'], codes: ['Kod', 'Code', 'الرمز'],
    original_name: ['Dosya', 'File', 'الملف'], customer_address: ['Adres', 'Address', 'العنوان'], address: ['Adres', 'Address', 'العنوان'],
    account_no: ['Hesap no', 'Account no', 'رقم الحساب'], serial: ['Seri no', 'Serial', 'الرقم التسلسلي'], tx: ['Hareket', 'Transaction', 'الحركة'],
    pay: ['Ödemeler', 'Payments', 'الدفعات'], mov: ['Hareketler', 'Movements', 'الحركات'], extra: ['Diğer', 'Other', 'أخرى']
  };
  function lgIdx() { try { var l = (root.document && root.document.documentElement.lang) || 'tr'; return l.indexOf('ar') === 0 ? 2 : l.indexOf('en') === 0 ? 1 : 0; } catch (e) { return 0; } }
  function flat(v, out) {
    if (v == null) return;
    if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') { var s = String(v).trim(); if (s && s !== 'null') out.push(s); return; }
    if (Array.isArray(v)) { v.forEach(function (x) { flat(x, out); }); return; }
    if (typeof v === 'object') Object.keys(v).forEach(function (k) {
      if (/^(file_path|path|sha|sig|qr|image|logo|data|base64|read_by|time_src)$/i.test(k)) return;
      if (/^[A-Z_]+$/.test(k) && k.length > 1) out.push(k.replace(/_/g, ' ').toLowerCase()); // dekonttaki etiket (extra)
      flat(v[k], out);
    });
  }
  function valText(k, v) {
    if (v == null || v === '') return '';
    if (typeof v === 'number') return String(v);
    var s = String(v);
    if ((s.charAt(0) === '{' || s.charAt(0) === '[') && s.length > 1) {
      try { var o = JSON.parse(s), a = []; flat(o, a); return a.join(' · '); } catch (e) { /* düz metin */ }
    }
    if (CAT_KEYS[s]) return s + ' ' + CAT_KEYS[s];
    return s;
  }
  function fieldsOf(r) {
    var out = [];
    Object.keys(r).forEach(function (k) {
      if (SKIP_KEY.test(k) && k !== 'original_name') return;
      var t = valText(k, r[k]);
      if (!t) return;
      if (/(^|_)date$|_until$|_next$|^next_date$/.test(k) && /^\d{4}-\d{2}-\d{2}/.test(t)) { var d = t.slice(0, 10).split('-'); t = t + ' ' + d[2] + '.' + d[1] + '.' + d[0]; }
      out.push([k, t]);
    });
    return out;
  }

  // ---------- kaynaklar ----------
  var BASE = null;
  function findSrc(base, nav) { for (var i = 0; i < base.length; i++) if (base[i].nav === nav) return base[i]; return null; }
  function ext(base, nav, sql, more) {
    var o = findSrc(base, nav) || {};
    var b = {}; for (var k in o) b[k] = o[k];
    b.nav = nav; b.sql = sql; b.deep = true;
    if (more) for (var m in more) b[m] = more[m];
    return b;
  }
  function pick(r, keys) { for (var i = 0; i < keys.length; i++) { var v = r[keys[i]]; if (v != null && String(v).trim()) return String(v); } return ''; }
  function money(FX, a, c) { try { return FX.money(a, c); } catch (e) { return a + ' ' + (c || ''); } }
  function dmy(FX, d) { try { return d ? FX.dmy(d) : ''; } catch (e) { return d || ''; } }

  function sources(FX) {
    if (!BASE) BASE = FX.SRC.slice();
    var base = BASE, L = [];
    var gen = function (nav, sql, title, sub, fnd, navOf) {
      return { nav: nav, sql: sql, deep: true, text: function () { return ''; }, title: title, sub: sub || function () { return ''; }, find: fnd || title, navOf: navOf };
    };
    L.push(ext(base, 'cash', "SELECT t.*, a.currency_code AS cur, a.name AS acc, COALESCE((SELECT group_concat(px.name, ', ') FROM json_each(CASE WHEN json_valid(t.people_ids) THEN t.people_ids ELSE '[]' END) jx JOIN people px ON px.id = jx.value), p.name) AS ppl, (SELECT group_concat(COALESCE(rc.original_name, ''), ' ') FROM receipts rc WHERE rc.transaction_id = t.id) AS rcpt FROM cash_transactions t JOIN cash_accounts a ON a.id = t.account_id LEFT JOIN people p ON p.id = t.person_id ORDER BY t.date DESC, t.id DESC LIMIT 50000", {
      find: function (r) { return pick(r, ['description', 'sc_ref', 'sc_name', 'ppl', 'sc_note']) || String(r.amount); }
    }));
    L.push(ext(base, 'people', 'SELECT * FROM people'));
    L.push(ext(base, 'notes', 'SELECT * FROM notes'));
    L.push(ext(base, 'tasks', 'SELECT t.*, p.name AS person FROM tasks t LEFT JOIN people p ON p.id = t.person_id'));
    L.push(ext(base, 'products', "SELECT pr.*, (SELECT group_concat(c.code, ' ') FROM item_codes c WHERE c.item_type = 'product' AND c.item_id = pr.id) AS codes FROM products pr"));
    L.push(ext(base, 'materials', "SELECT m.*, (SELECT group_concat(COALESCE(mm.note, ''), ' ') FROM material_movements mm WHERE mm.material_id = m.id) AS mov, (SELECT group_concat(c.code, ' ') FROM item_codes c WHERE c.item_type = 'material' AND c.item_id = m.id) AS codes FROM materials m"));
    L.push(ext(base, 'assets', "SELECT f.*, (SELECT group_concat(c.code, ' ') FROM item_codes c WHERE c.item_type = 'asset' AND c.item_id = f.id) AS codes FROM fixed_assets f"));
    L.push(ext(base, 'debts', "SELECT d.*, p.name AS person, (SELECT group_concat(COALESCE(dp.note, '') || ' ' || dp.amount || ' ' || dp.date, ' · ') FROM debt_payments dp WHERE dp.debt_id = d.id) AS pay FROM debts d LEFT JOIN people p ON p.id = d.person_id"));
    L.push(ext(base, 'gifts', 'SELECT g.*, p.name AS person FROM gifts g LEFT JOIN people p ON p.id = g.person_id'));
    L.push(ext(base, 'internet', "SELECT s.*, (SELECT group_concat(COALESCE(ip.note, '') || ' ' || ip.amount || ' ' || ip.date, ' · ') FROM internet_payments ip WHERE ip.service_id = s.id) AS pay FROM internet_services s"));
    L.push(ext(base, 'recurringGifts', "SELECT r.*, (SELECT group_concat(COALESCE(rp.note, '') || ' ' || rp.amount || ' ' || rp.date, ' · ') FROM recurring_payments rp WHERE rp.plan_id = r.id) AS pay FROM recurring_plans r"));
    L.push(ext(base, 'receipts', "SELECT rc.id, rc.original_name, rc.file_path, rc.mime_type, t.description AS tx, t.amount, t.date, t.sc_name, t.sc_ref, t.sc_note, a.currency_code AS cur FROM receipts rc LEFT JOIN cash_transactions t ON t.id = rc.transaction_id LEFT JOIN cash_accounts a ON a.id = t.account_id", {
      sub: function (r) { return [r.tx, r.amount != null ? money(FX, r.amount, r.cur) : null, dmy(FX, r.date)].filter(Boolean).join(' · '); },
      find: function (r) { return r.original_name || r.tx || ''; }
    }));
    L.push(ext(base, 'settings', 'SELECT id, label, address, coin, network FROM crypto_wallets'));
    // yeni kaynaklar
    L.push(gen('invoices', 'SELECT * FROM invoices ORDER BY date DESC, id DESC',
      function (r) { return [r.number, r.customer_name].filter(Boolean).join(' · '); },
      function (r) { return [dmy(FX, r.date), money(FX, r.total, r.currency_code), r.status].filter(Boolean).join(' · '); },
      function (r) { return r.number || r.customer_name || ''; }));
    L.push(gen('invoices', 'SELECT f.*, i.number, i.customer_name FROM invoice_files f LEFT JOIN invoices i ON i.id = f.invoice_id',
      function (r) { return '🔒 ' + (r.original_name || ''); },
      function (r) { return [r.number, r.customer_name, r.note].filter(Boolean).join(' · '); },
      function (r) { return r.number || ''; }));
    L.push(gen('invoices', 'SELECT * FROM customers',
      function (r) { return r.name; },
      function (r) { return [r.phone, r.city, r.tax_no].filter(Boolean).join(' · '); }));
    L.push(gen('trade', 'SELECT s.*, pr.name AS product, p.name AS person FROM purchases s LEFT JOIN products pr ON pr.id = s.product_id LEFT JOIN people p ON p.id = s.supplier_id',
      function (r) { return (r.product || '') + ' (+' + r.quantity + ')'; },
      function (r) { return [dmy(FX, r.date), money(FX, r.unit_price, r.currency_code), r.person].filter(Boolean).join(' · '); },
      function (r) { return r.product || ''; }));
    L.push(gen('trade', 'SELECT s.*, pr.name AS product, p.name AS person FROM sales s LEFT JOIN products pr ON pr.id = s.product_id LEFT JOIN people p ON p.id = s.customer_id',
      function (r) { return (r.product || '') + ' (−' + r.quantity + ')'; },
      function (r) { return [dmy(FX, r.date), money(FX, r.unit_price, r.currency_code), r.person].filter(Boolean).join(' · '); },
      function (r) { return r.product || ''; }));
    L.push(gen('electricity', "SELECT m.*, (SELECT group_concat(COALESCE(er.note, '') || ' ' || er.reading || ' ' || er.date, ' · ') FROM electricity_readings er WHERE er.meter_id = m.id) AS mov FROM electricity_meters m",
      function (r) { return r.name || r.meter_no; }, function (r) { return [r.meter_no, r.note].filter(Boolean).join(' · '); }));
    L.push(gen('cash', 'SELECT id, name, currency_code, kind FROM cash_accounts',
      function (r) { return r.name; }, function (r) { return r.currency_code || ''; }, function () { return ''; }));
    L.push(gen('cash', 'SELECT * FROM shamcash_payees',
      function (r) { return r.name || r.account_no; }, function (r) { return ['Sham Cash', r.account_no, r.phone].filter(Boolean).join(' · '); },
      function (r) { return r.name || ''; }));
    return L;
  }

  // ---------- eşleştirici ----------
  var VOCAB = typeof WeakMap === 'function' ? new WeakMap() : null;
  function prep(h, src, ctx) {
    if (h.p != null) return;
    var base = '';
    try { base = src.text ? src.text(h.r, ctx) : ''; } catch (e) { base = ''; }
    var fl = fieldsOf(h.r), all = [base];
    try { all.push(src.title(h.r, ctx) || ''); } catch (e) { /* */ }
    for (var i = 0; i < fl.length; i++) all.push(fl[i][1]);
    var f = fold(all.join(' ⁣ '));
    h.f = f;
    var toks = f.split(SEP).filter(Boolean), extra = [];
    for (var j = 0; j < toks.length; j++) { var t = toks[j]; if (/[؀-ۿ]/.test(t)) arStems(t).forEach(function (x) { extra.push(x); }); }
    h.p = ' ' + toks.concat(extra).join(' ') + ' ';
    h.fl = fl;
    var tt = ''; try { tt = fold((src.title(h.r, ctx) || '') + ' ' + (src.sub(h.r, ctx) || '')); } catch (e) { /* */ }
    h.tt = tt;
  }
  function vocabOf(data, ctx) {
    if (VOCAB && VOCAB.has(data)) return VOCAB.get(data);
    var set = Object.create(null), list = [];
    (data || []).forEach(function (rows) { rows.forEach(function (h) { if (h.p == null && h.src) prep(h, h.src, ctx || {}); if (h.p == null) return; h.p.split(' ').forEach(function (t) { if (t.length >= 4 && !set[t] && !/^[0-9]+$/.test(t)) { set[t] = 1; list.push(t); } }); }); });
    var v = { list: list, n: list.length };
    if (VOCAB) VOCAB.set(data, v);
    return v;
  }

  function termOf(w, raw) {
    buildSyn();
    var exact = [w], vari = Object.create(null), syn = [], add = function (x, kind) { if (x && x !== w && !vari[x]) { vari[x] = kind; if (kind === 's') syn.push(x); } };
    numVariants(raw).forEach(function (x) { add(x, 'n'); });
    var st = stems(w);
    st.forEach(function (x) { add(x, 'e'); });
    var keys = [w].concat(st);
    if (w.length >= 5 && !/^[0-9]/.test(w)) for (var cut = 1; cut <= 4 && w.length - cut >= 4; cut++) keys.push(w.slice(0, -cut)); // maaşı → maas, faturasi → fatura
    keys.forEach(function (x) {
      (SYN[x] || []).forEach(function (gi) { GROUPS[gi].forEach(function (y) { add(y, 's'); }); });
    });
    dictVariants(w).forEach(function (x) { add(x, 's'); });
    if (CAT_KEYS[w]) add(fold(CAT_KEYS[w]), 's');
    return { w: w, raw: raw, exact: exact, vari: vari, syn: syn, fz: fuzzMax(w), near: null };
  }
  function phraseTerm(q) {
    buildSyn();
    var f = fold(q).replace(SEP, ' ').trim();
    if (f.indexOf(' ') < 0) return null;
    var gs = SYN[f];
    if (!gs) return null;
    var t = { w: f, raw: q, exact: [f], vari: Object.create(null), syn: [], fz: 0, near: null, phrase: true };
    gs.forEach(function (gi) { GROUPS[gi].forEach(function (y) { if (y !== f && !t.vari[y]) { t.vari[y] = 's'; t.syn.push(y); } }); });
    return t;
  }

  // q: ham sorgu; data: panelin [[{src, r, f}]] listesi (yazım hatası sözlüğü için)
  function matcher(q, FX, data) {
    var raw = String(q || '').trim();
    var rawWords = raw.split(/\s+/).filter(Boolean);
    var terms = [], ph = phraseTerm(raw);
    if (ph) terms.push(ph);
    else rawWords.forEach(function (rw) { var fr = fold(rw); if (/^[0-9][0-9.,\/\-]*[0-9]$/.test(fr) && /[.,\/\-]/.test(fr)) { terms.push(termOf(fr, rw)); return; } var w = fr.replace(SEP, ' ').trim(); if (!w) return; w.split(' ').forEach(function (x) { if (x) terms.push(termOf(x, rw)); }); });
    var ctx = null, vocabDone = false;
    var ensureNear = function () {
      if (vocabDone) return; vocabDone = true;
      var v = vocabOf(data, ctx);
      terms.forEach(function (t) {
        if (!t.fz) return;
        var near = [];
        for (var i = 0; i < v.list.length && near.length < 40; i++) {
          var tok = v.list[i];
          if (tok === t.w || t.vari[tok]) continue;
          if (tok.indexOf(t.w) === 0) continue; // önek zaten birebir eşleşir
          var d = dist(t.w, tok, t.fz);
          if (d > t.fz && tok.length > t.w.length) d = dist(t.w, tok.slice(0, t.w.length), t.fz);
          if (d <= t.fz) near.push(tok);
        }
        t.near = near;
      });
    };
    var m = function (h, src, c) {
      ctx = c;
      prep(h, src, c);
      var f = h.f, p = h.p, total = 0, at = [];
      for (var i = 0; i < terms.length; i++) {
        var t = terms[i], sc = 0, hit = null;
        if (f.indexOf(t.w) >= 0) { sc = 10; hit = t.w; if (p.indexOf(' ' + t.w) >= 0) sc += 3; if (h.tt.indexOf(t.w) >= 0) sc += 4; }
        else {
          for (var v in t.vari) {
            var kind = t.vari[v];
            var ok = kind === 'n' ? f.indexOf(v) >= 0 : (v.length <= 3 ? p.indexOf(' ' + v + ' ') >= 0 : p.indexOf(' ' + v) >= 0);
            if (ok) { var s2 = kind === 'n' ? 9 : kind === 'e' ? 8 : 6; if (h.tt.indexOf(v) >= 0) s2 += 3; if (s2 > sc) { sc = s2; hit = v; } }
          }
          if (!sc && t.fz) {
            ensureNear();
            for (var k = 0; k < (t.near || []).length; k++) if (p.indexOf(' ' + t.near[k]) >= 0) { sc = 3; hit = t.near[k]; break; }
          }
        }
        if (!sc) return 0;
        total += sc; at.push(hit);
      }
      h.at = at;
      return total;
    };
    m.terms = terms;
    m.empty = !terms.length;
    return m;
  }

  // ---------- görünüm yardımcıları ----------
  function snippetOf(h, v) {
    var fl = h.fl || [];
    for (var i = 0; i < fl.length; i++) {
      if (/^(category|direction|status|pay_method|kind|currency_code|cur)$/.test(fl[i][0])) continue; // alt satırda zaten etiketiyle görünür
      var raw = fl[i][1], f = fold(raw), at = f.indexOf(v);
      if (at < 0) continue;
      var lab = LABELS[fl[i][0]], li = lgIdx();
      var a = Math.max(0, at - 24), b = Math.min(raw.length, at + v.length + 36);
      var s = (a > 0 ? '…' : '') + raw.slice(a, b).replace(/\s+/g, ' ').trim() + (b < raw.length ? '…' : '');
      return (lab ? lab[li] + ': ' : '') + s;
    }
    return '';
  }
  function sub(base, h) {
    base = base || '';
    if (!h || !h.at || !h.at.length) return base;
    var shown = fold(base + ' ' + (h.title || ''));
    var miss = h.at.filter(function (v) { return v && shown.indexOf(v) < 0 && (h.tt || '').indexOf(v) < 0; });
    if (!miss.length) return base;
    var sn = snippetOf(h, miss[0]);
    return sn ? (base ? base + ' · ' : '') + '🔎 ' + sn : base;
  }
  var INFO = { tr: 'Eş anlamlılar da arandı: ', en: 'Also searched: ', ar: 'تم البحث أيضاً عن: ' };
  function info(m) {
    if (!m || !m.terms) return '';
    var syn = [];
    m.terms.forEach(function (t) { (t.syn || []).forEach(function (s) { var d = DISP[s] || s; if (syn.length < 8 && syn.indexOf(d) < 0 && s !== t.w && !/^[a-z]{1,2}$/.test(s)) syn.push(d); }); });
    if (!syn.length) return '';
    var lg = ['tr', 'en', 'ar'][lgIdx()];
    return INFO[lg] + syn.join(' · ');
  }
  function pathOf(FX, id) { if (id === 'invoices') return '/invoices'; if (id === 'electricity') return '/electricity'; return FX.__pathOf0 ? FX.__pathOf0(id) : '/'; }
  function install(FX) {
    if (!FX || FX.__deep) return;
    FX.__deep = 1;
    FX.__pathOf0 = FX.pathOf;
    FX.pathOf = function (id) { return pathOf(FX, id); };
  }

  // ---------- 1.88.0: sayfa içi arama kutuları (Kasa, Kişiler, Faturalar, Müşteriler, Ürünler) ----------
  // rows(liste, sorgu, tür): satırın HER alanında (JSON alanlar açılmış: dekont metni, kalemler, iletişim…) her harf aranır;
  // ek / eş anlam / sayı / tarih / yazım hatası toleransı Ctrl K ile aynı. Liste sırası korunur. Aynı liste + sorgu için önbellekli.
  var ROW_SRC = { text: function () { return ''; }, title: function (r) { return r.description || r.name || r.number || r.customer_name || ''; }, sub: function () { return ''; } };
  var ROWC = Object.create(null), RES = typeof WeakMap === 'function' ? new WeakMap() : null;
  function rows(list, q, kind) {
    q = String(q == null ? '' : q).trim();
    if (!Array.isArray(list) || !q) return list;
    kind = kind || 'x';
    var key = kind + '\u0001' + q;
    if (RES) { var c = RES.get(list); if (c && c.key === key) return c.out; }
    var cache = ROWC[kind] || (ROWC[kind] = { m: Object.create(null), n: 0 });
    if (cache.n > 20000) { cache.m = Object.create(null); cache.n = 0; }
    var hs = list.map(function (r, i) {
      var id = r && r.id != null ? String(r.id) : '#' + i, sig;
      try { sig = JSON.stringify(r); } catch (e) { sig = String(i); }
      var e = cache.m[id];
      if (!e || e.sig !== sig) { e = cache.m[id] = { sig: sig, h: { src: ROW_SRC, r: r, f: null } }; cache.n++; }
      return e.h;
    });
    var m = matcher(q, null, [hs]), out = [];
    if (m.empty) return list;
    for (var i = 0; i < hs.length; i++) if (m(hs[i], ROW_SRC, {}) > 0) out.push(list[i]);
    if (RES) RES.set(list, { key: key, out: out });
    return out;
  }
  var PH = { tr: 'Her yerde ara: kayıt, fatura, not, dekont…', en: 'Search everything: records, invoices, notes, receipts…', ar: 'ابحث في كل شيء: السجلات، الفواتير، الملاحظات، الإشعارات…' };
  function placeholder() { return PH[['tr', 'en', 'ar'][lgIdx()]]; }

  var api = { version: VERSION, rows: rows, placeholder: placeholder, fold: fold, words: words, stems: stems, numVariants: numVariants, dist: dist, sources: function (FX) { install(FX); return sources(FX); },
    matcher: matcher, sub: sub, info: info, fieldsOf: fieldsOf, valText: valText, _syn: function () { buildSyn(); return { SYN: SYN, GROUPS: GROUPS }; } };
  root.FalconDeepSearch = api;
  // 1.88.0: üst çubuktaki «Ara» düğmesi sabit bir arama kutusu gibi görünür (her sayfada; tıklayınca / yazınca Ctrl K penceresi açılır)
  try {
    if (root.document && !root.document.getElementById('arama-falcon-css')) {
      var st = root.document.createElement('style'); st.id = 'arama-falcon-css';
      st.textContent = '.top-act.fx-fixsearch{min-width:min(280px,22vw);justify-content:flex-start;gap:10px;border:1px solid var(--border-strong,#38bdf855);background:var(--panel-hover,#ffffff0a);border-radius:12px;padding:8px 12px;cursor:text}' +
        '.top-act.fx-fixsearch:hover{border-color:var(--accent,#22d3ee)}.top-act.fx-fixsearch .fx-fs-ph{display:inline!important;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:start;font-weight:400;opacity:.72}' +
        '.top-act.fx-fixsearch .fx-kbd{margin-inline-start:auto}' +
        '@media (width<=860px){.top-act.fx-fixsearch{min-width:0;flex:1 1 140px}}' +
        // telefon: simge satırının altında tam genişlikte sabit arama çubuğu
        '.is-mobile .topbar-actions:has(.fx-fixsearch){flex-wrap:wrap!important;row-gap:8px;flex:1 1 0!important;min-width:0!important;overflow:visible!important}' +
        '.is-mobile .topbar-actions .top-act.fx-fixsearch{order:99;flex:1 0 100%!important;width:100%!important;min-width:0!important;max-width:none!important;display:flex!important;align-items:center;justify-content:flex-start!important;height:40px!important;padding:0 12px!important;gap:10px;border-radius:12px}' +
        '.is-mobile .top-act.fx-fixsearch .fx-fs-ph{display:inline!important;font-size:13.5px}.is-mobile .top-act.fx-fixsearch .fx-kbd{display:none}';
      (root.document.head || root.document.documentElement).appendChild(st);
    }
  } catch (e) { /* */ }
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
