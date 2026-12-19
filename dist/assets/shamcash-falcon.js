/* Falcon Ofis v1.65 — Sham Cash dekontları (PDF ya da resim) → kasa hareketi (giriş / çıkış). Masaüstü + telefon aynı dosya.
 *   window.FalconShamDekont.open({ refresh })        Kasa → "Sham Cash dekontu" düğmesi (patch-ui-165.py)
 *   window.FalconShamDekont.read(bytes, mime, name)  → Promise<{ doc, source, check, ... }>
 * Okuma: 1) çevrimiçi yapay zekâ (kullanıcının KENDİ Gemini anahtarı; dosyanın kendisi gönderilir)
 *        2) çevrimdışı okuma (masaüstü: dist/assets/ocr — tesseract, dil verisi falcon://app/ocr) her zaman yanında çalışır ve
 *           yapay zekâ sonucunu TEYİT eder (işlem no, tutar, tarih, saat, hesap sonları). İkisi de yoksa alanlar elle doldurulur.
 * Kurallar (kullanıcı): Arapça adlar dekonttaki gibi yazılır (çeviri / harf düzeltmesi yok); orijinal dosya bayt bayt saklanır;
 * aynı işlem no ikinci kez kaydedilmez; kullanıcının serbest notu (gerçek sahibi vb.) ayrı alanda; yön "benim adlarım"dan bulunur
 * (gönderen bensem çıkış, alıcı bensem giriş; ikisi de değilse sorulur).
 * Masaüstü dekont kutusu: "Falcon Ofis Veri\Sham Cash Dekontları" klasörüne konan dosyalar program açıkken okunur; yanında aynı adlı
 * .json (doğrulanmış alanlar) varsa ya da yapay zekâ + çevrimdışı okuma birebir tutuyorsa kendiliğinden kaydedilir, değilse onaya gelir. */
(function () {
  'use strict';
  if (window.FalconShamDekont) return;
  var VERSION = '1.90.49';

  // ---------- dil ----------
  var TX = {
    tr: {
      editParties: "Adları ve hesapları düzelt", confirmParties: "Adları ve hesapları dekontla karşılaştırdım.", confirmMissing: "Kaydetmek için aşağıdaki onay kutusunu işaretleyin.", confirmAmount: "Dekont bilgilerini ve {a} tutarını onaylıyorum.", amountUnclear: "Tutar kesin okunamadı. Dekonttaki tutarı kontrol edip bu alana yazın.", checkAccounts: "Hesap numarasını dekonttan kontrol edin.", readElapsed: "Okuma {s} sn", saveElapsed: "Kayıt tamamlandı · {s} sn", checkNames: "Gönderen ve alıcı adlarını dekonttan kontrol edin ve eksik adları girin.",
      btn: 'Sham Cash dekontu', btnTip: 'Sham Cash dekontunu (PDF ya da resim) okuyup kasaya giriş / çıkış olarak kaydeder',
      title: 'Sham Cash dekontları', pick: '📄 Dekont seç (PDF / resim)', drop: 'Dekontları buraya sürükleyin ya da seçin. Birden fazla olabilir.',
      inbox: '📁 Dekont klasörü', inboxTip: 'Bu klasöre konan dekontlar program açıkken kendiliğinden okunur',
      reading: 'Okunuyor…', readAi: '✓ Yapay zekâ ile okundu', readOff: '⚠ Çevrimdışı okundu — alanları dekontla karşılaştırın',
      readBoth: '✓ Yapay zekâ ile okundu, çevrimdışı okumayla teyit edildi', readDiff: '⚠ İki okuma farklı: işaretli alanları kontrol edin',
      readSide: '✓ Doğrulanmış bilgilerle', readNone: '⚠ Okunamadı — alanları dekonttan doldurun', readNoAi: 'Yapay zekâ anahtarı yok / internet yok: çevrimdışı okundu',
      docInfo: 'Dekonttaki bilgiler (olduğu gibi)', docHint: 'Adlar ve hesaplar dekontta nasıl yazıyorsa öyle kaydedilir. Okuma hatası varsa yalnız hatalı harfi düzeltin.',
      kind: 'İşlem türü', ref: 'İşlem no', date: 'Tarih', time: 'Saat', dateTime: 'Tarih / saat', from_name: 'Gönderen', from_account: 'Gönderen hesap',
      to_name: 'Alıcı', to_account: 'Alıcı hesap', amount: 'Tutar', currency: 'Para birimi', amountCur: 'Tutar', docNote: 'Dekont notu', note: 'Dekont notu', inTitle: 'Sham Cash girişi', generated: 'Dekont oluşturma', extraFields: 'Diğer alanlar', readBy: 'Okuyan',
      record: 'Kayıt', dir: 'Yön', in: 'Giriş', out: 'Çıkış', account: 'Kasa', category: 'Kategori', description: 'Açıklama', descPh: 'İsteğe bağlı',
      batchProgress: "Dekont {n}/{total}", batchDone: "Sıra tamamlandı · Kaydedilen {saved} · Zaten kayıtlı {duplicate} · Sonraya bırakılan {later} · İptal {cancelled}", batchCancel: "Tamamen iptal et", batchLater: "Sonraya bırak", batchQuestion: "Bu dekont nasıl kaydedilsin?", batchFields: "Tutarı, işlem numarasını, tarihi ve para birimini doğrulayın. Ardından para girişini veya çıkışını seçin.", sharedReview: 'Paylaşılan dekontları incele', rateAgenda: "Kur ajandası", rateFetch: "Bu günün kurunu getir", rateMissing: "Bu gün için doğrulanmış kur bulunamadı.", rateLoading: "Kur alınıyor…", rateIn: "Para girişleri", rateOut: "Para çıkışları", myNote: 'Ek not', comment: 'Yorum', manual: 'Elle gir', addPerson: 'Kişi ekle', selectPerson: 'Kişi seç (isteğe bağlı)', newPerson: 'Yeni kişi', fullName: 'Ad soyad', myNotePh: 'Ör. gerçek sahibi, ne için', addToCash: 'Kasaya ekle (kapalıysa yalnız dekont kaydı)',
      meSender: 'Gönderen sizsiniz → çıkış', meRecipient: 'Alıcı sizsiniz → giriş', meUnknown: 'Hangisi sizsiniz?',
      iamSender: 'Gönderen benim', iamRecipient: 'Alıcı benim', neither: 'İkisi de değilim',
      save: 'Kaydet', skip: 'Atla', cancel: 'Vazgeç', close: 'Kapat', saved: '✓ Kaydedildi', savedAuto: '✓ Kendiliğinden kaydedildi',
      dup: 'Bu dekont zaten kayıtlı (aynı işlem no). İkinci kez yazılmadı.', curMismatch: 'Dikkat: dekontun para birimi ({a}) seçili kasanınkinden ({b}) farklı',
      noAccount: '{c} kasası yok. Kasa seçin.', needDir: 'Önce yönü seçin', needAmount: 'Tutar ve işlem no gerekli',
      me: 'Benim Sham Cash adlarım ve hesaplarım', meHint: 'Her satıra bir ad ya da hesabın son 4 hanesi. Yön bunlardan bulunur.', meSave: 'Kaydet',
      openOriginal: 'Orijinal dekontu aç', docTitle: 'dekontu', editNote: 'Notu düzenle', autoDone: 'Sham Cash: {n} dekont kendiliğinden kaydedildi',
      waiting: 'Sham Cash: {n} dekont onayınızı bekliyor', open: 'Aç', fileErr: 'Dosya okunamadı', pdfOnly: 'Yalnız PDF, JPEG ya da PNG',
      checkField: 'iki okuma farklı',
      fAttach: '📎 Sham Cash dekontu ekle (PDF / resim)', fAttachTip: 'Dekont okunur, alanlar kendiliğinden dolar; orijinal dosya kayda olduğu gibi eklenir',
      fAttached: 'Ekli dekont', fRemove: 'Kaldır', fRead: '✓ Dekont okundu, alanlar dolduruldu — kontrol edip kaydedin',
      fReadDiff: '⚠ Dekont okundu ama iki okuma farklı ({f}) — tutar ve işlem noyu dekontla karşılaştırın',
      fNone: '⚠ Dekont okunamadı — dosya eklendi, alanları elle doldurun', fDup: 'Bu dekont zaten kayıtlı (aynı işlem no). Eklenmedi.',
      fAcc: 'Kasa Sham Cash kasası olarak ayarlandı: {a}', fCur: 'Dikkat: dekontun para birimi {c}; {c} Sham Cash kasası yok', fLocked: 'Dekont bilgileri (değiştirilemez)',
      fReading: 'Dekont okunuyor…', fStepOn: '🌐 Online okunuyor (yapay zekâ)…', fStepOff: '📴 Offline okunuyor / teyit ediliyor…',
      stOn: '🌐 Online: {s} sn…', stOnOk: '🌐 Online ✓ {s} sn', stOnNo: '🌐 Online yok', stOff: '📴 Offline teyit: {s} sn…', stOffOk: '📴 Offline ✓ {s} sn', stOffNo: '📴 Offline yok',
      fSkip: '⏭ Beklemeden doldur', fSkipTip: 'Hazır olan okumayla alanları hemen doldurur; diğer okuma arkada sürer ve bitince sonuç tabloya eklenir',
      mAiWait: '🌐 Online okundu · 📴 offline teyit arkada sürüyor…', mOffWait: '📴 Offline okundu · 🌐 online okuma arkada sürüyor…', fLateDiff: '⚠ Arkadan gelen okuma bazı alanlarda farklı — dekont tablosundan doğrusunu seçin', fLateOk: '✓ Arkadan gelen okuma alanları teyit etti',
      mBoth: '🌐 Online okundu · ✓ offline okumayla teyit edildi', mDiff: '🌐 Online okundu · ⚠ offline okuma {n} alanda farklı — aşağıdan doğrusunu seçin',
      mAiOnly: '🌐 Online okundu · offline teyit yapılamadı — alanları dekontla karşılaştırın', mOffNet: '📴 İnternet yok: offline okundu — alanları kontrol edin',
      mOffKey: '📴 Yapay zekâ anahtarı yok: offline okundu — alanları kontrol edin', mOff: '📴 Offline okundu (online okuma yapılamadı) — alanları kontrol edin',
      mNone: '⚠ Dekont okunamadı — dosya eklendi, alanları elle doldurun',
      sOk: 'teyitli', sAi: 'yalnız online', sOff: 'yalnız offline', sDiff: 'farklı', pickOn: 'Online', pickOff: 'Offline',
      filled: 'Forma dolduruldu. Kontrol edip «Kaydet»e basın; «İptal» derseniz hiçbir şey kaydedilmez.',
      kindDir: '{k} → {d}', conflict: '⚠ Dekont türü {k}: Tür «{d}» yapıldı. Bu dekont sizin değilse Tür\'ü değiştirin.',
      dropHere: 'Sham Cash dekontunu buraya bırakın (PDF / JPEG / PNG)', payeeHit: 'Kayıtlı alıcı: {n}', other_in: 'Gönderen', other_out: 'Alıcı',
      other_acc_in: 'Gönderen hesap', other_acc_out: 'Alıcı hesap', ocrSham: 'Sham Cash dekontu tanındı'
    },
    en: {
      editParties: "Correct names and accounts", confirmParties: "I checked the names and accounts against the receipt.", confirmMissing: "Tick the confirmation box below to save.", confirmAmount: "I confirm the receipt details and the amount of {a}.", amountUnclear: "The amount could not be verified. Check the receipt and enter the amount here.", checkAccounts: "Check the account number against the receipt.", readElapsed: "Read in {s} s", saveElapsed: "Saved in {s} s", checkNames: "Check the sender and recipient names against the receipt and enter any missing names.",
      btn: 'Sham Cash receipt', btnTip: 'Reads a Sham Cash receipt (PDF or image) and records it as cash in / cash out',
      title: 'Sham Cash receipts', pick: '📄 Choose receipt (PDF / image)', drop: 'Drag receipts here or choose them. You can add several.',
      inbox: '📁 Receipts folder', inboxTip: 'Receipts placed in this folder are read automatically while the program is open',
      reading: 'Reading…', readAi: '✓ Read with AI', readOff: '⚠ Read offline — compare the fields with the receipt',
      readBoth: '✓ Read with AI and confirmed by the offline reading', readDiff: '⚠ The two readings differ: check the marked fields',
      readSide: '✓ From verified details', readNone: '⚠ Could not be read — fill in the fields from the receipt', readNoAi: 'No AI key / no internet: read offline',
      docInfo: 'Details on the receipt (as printed)', docHint: 'Names and accounts are saved exactly as printed. If a letter was misread, correct only that letter.',
      kind: 'Transaction type', ref: 'Transaction no', date: 'Date', time: 'Time', dateTime: 'Date / time', from_name: 'Sender', from_account: 'Sender account',
      to_name: 'Recipient', to_account: 'Recipient account', amount: 'Amount', currency: 'Currency', amountCur: 'Amount', docNote: 'Receipt note', note: 'Receipt note', inTitle: 'Sham Cash money in', generated: 'Receipt generated', extraFields: 'Other fields', readBy: 'Read by',
      record: 'Record', dir: 'Direction', in: 'Cash in', out: 'Cash out', account: 'Cash box', category: 'Category', description: 'Description', descPh: 'Optional',
      batchProgress: "Receipt {n}/{total}", batchDone: "Review complete · Saved {saved} · Already recorded {duplicate} · Deferred {later} · Cancelled {cancelled}", batchCancel: "Cancel permanently", batchLater: "Review later", batchQuestion: "How should this receipt be recorded?", batchFields: "Check the amount, transaction number, date and currency. Then choose money in or money out.", sharedReview: 'Review shared receipts', rateAgenda: "Rate calendar", rateFetch: "Fetch rates for this day", rateMissing: "No verified rates for this day.", rateLoading: "Fetching rates…", rateIn: "Money in", rateOut: "Money out", myNote: 'Extra note', comment: 'Comment', manual: 'Enter manually', addPerson: 'Add person', selectPerson: 'Select a person (optional)', newPerson: 'New person', fullName: 'Full name', myNotePh: 'e.g. actual owner, purpose', addToCash: 'Post to the cash box (unticked: record only)',
      meSender: 'You are the sender → cash out', meRecipient: 'You are the recipient → cash in', meUnknown: 'Which one are you?',
      iamSender: 'I am the sender', iamRecipient: 'I am the recipient', neither: 'Neither',
      save: 'Save', skip: 'Skip', cancel: 'Cancel', close: 'Close', saved: '✓ Saved', savedAuto: '✓ Saved automatically',
      dup: 'This receipt is already recorded (same transaction no). It was not written twice.', curMismatch: 'Note: the receipt currency ({a}) differs from the selected cash box ({b})',
      noAccount: 'There is no {c} cash box. Choose a cash box.', needDir: 'Choose the direction first', needAmount: 'Amount and transaction no are required',
      me: 'My Sham Cash names and accounts', meHint: 'One name or the last 4 digits of an account per line. The direction is found from these.', meSave: 'Save',
      openOriginal: 'Open original receipt', docTitle: 'receipt', editNote: 'Edit note', autoDone: 'Sham Cash: {n} receipt(s) saved automatically',
      waiting: 'Sham Cash: {n} receipt(s) waiting for your approval', open: 'Open', fileErr: 'The file could not be read', pdfOnly: 'PDF, JPEG or PNG only',
      checkField: 'the two readings differ',
      fAttach: '📎 Attach Sham Cash receipt (PDF / image)', fAttachTip: 'The receipt is read and the fields are filled in; the original file is attached unchanged',
      fAttached: 'Attached receipt', fRemove: 'Remove', fRead: '✓ Receipt read and fields filled in — check and save',
      fReadDiff: '⚠ Receipt read but the two readings differ ({f}) — compare the amount and transaction no with the receipt',
      fNone: '⚠ The receipt could not be read — the file is attached, fill in the fields by hand', fDup: 'This receipt is already recorded (same transaction no). Not attached.',
      fAcc: 'Cash box set to the Sham Cash box: {a}', fCur: 'Note: the receipt currency is {c}; there is no {c} Sham Cash box', fLocked: 'Receipt details (cannot be changed)',
      fReading: 'Reading receipt…', fStepOn: '🌐 Reading online (AI)…', fStepOff: '📴 Reading / confirming offline…',
      stOn: '🌐 Online: {s} s…', stOnOk: '🌐 Online ✓ {s} s', stOnNo: '🌐 Online n/a', stOff: '📴 Offline check: {s} s…', stOffOk: '📴 Offline ✓ {s} s', stOffNo: '📴 Offline n/a',
      fSkip: '⏭ Fill in without waiting', fSkipTip: 'Fills the fields now with the reading that is ready; the other reading continues in the background and is added to the table when done',
      mAiWait: '🌐 Read online · 📴 offline confirmation still running…', mOffWait: '📴 Read offline · 🌐 online reading still running…', fLateDiff: '⚠ The later reading differs in some fields — choose the correct value in the receipt table', fLateOk: '✓ The later reading confirmed the fields',
      mBoth: '🌐 Read online · ✓ confirmed by the offline reading', mDiff: '🌐 Read online · ⚠ the offline reading differs in {n} field(s) — choose the correct value below',
      mAiOnly: '🌐 Read online · offline confirmation not possible — compare the fields with the receipt', mOffNet: '📴 No internet: read offline — check the fields',
      mOffKey: '📴 No AI key: read offline — check the fields', mOff: '📴 Read offline (online reading failed) — check the fields',
      mNone: '⚠ The receipt could not be read — the file is attached, fill in the fields by hand',
      sOk: 'confirmed', sAi: 'online only', sOff: 'offline only', sDiff: 'differs', pickOn: 'Online', pickOff: 'Offline',
      filled: 'Filled into the form. Check and press «Save»; «Cancel» records nothing.',
      kindDir: '{k} → {d}', conflict: '⚠ Receipt type {k}: Type set to «{d}». If this is not your receipt, change the Type.',
      dropHere: 'Drop the Sham Cash receipt here (PDF / JPEG / PNG)', payeeHit: 'Saved recipient: {n}', other_in: 'Sender', other_out: 'Recipient',
      other_acc_in: 'Sender account', other_acc_out: 'Recipient account', ocrSham: 'Sham Cash receipt recognised'
    },
    ar: {
      editParties: "تصحيح الأسماء والحسابات", confirmParties: "قارنت الأسماء والحسابات بالإيصال.", confirmMissing: "ضع علامة في مربع التأكيد أدناه للحفظ.", confirmAmount: "أؤكد بيانات الإيصال والمبلغ {a}.", amountUnclear: "تعذّر التحقق من المبلغ. راجع الإيصال وأدخل المبلغ هنا.", checkAccounts: "تحقق من رقم الحساب في الإيصال.", readElapsed: "مدة القراءة {s} ث", saveElapsed: "تم الحفظ خلال {s} ث", checkNames: "تحقق من اسمي المرسل والمستلم في الإيصال وأدخل الأسماء الناقصة.",
      btn: 'إيصال شام كاش', btnTip: 'يقرأ إيصال شام كاش (PDF أو صورة) ويسجّله كإدخال أو إخراج في الصندوق',
      title: 'إيصالات شام كاش', pick: '📄 اختيار إيصال (PDF / صورة)', drop: 'اسحب الإيصالات إلى هنا أو اخترها. يمكن إضافة أكثر من إيصال.',
      inbox: '📁 مجلد الإيصالات', inboxTip: 'تُقرأ الإيصالات الموضوعة في هذا المجلد تلقائياً أثناء عمل البرنامج',
      reading: 'جارٍ القراءة…', readAi: '✓ قُرئ بالذكاء الاصطناعي', readOff: '⚠ قُرئ دون اتصال — قارن الحقول بالإيصال',
      readBoth: '✓ قُرئ بالذكاء الاصطناعي وتأكّد بالقراءة دون اتصال', readDiff: '⚠ القراءتان مختلفتان: تحقّق من الحقول المعلَّمة',
      readSide: '✓ من بيانات مُتحقَّق منها', readNone: '⚠ تعذّرت القراءة — املأ الحقول من الإيصال', readNoAi: 'لا يوجد مفتاح ذكاء اصطناعي / لا يوجد إنترنت: قُرئ دون اتصال',
      docInfo: 'بيانات الإيصال (كما هي)', docHint: 'تُحفظ الأسماء والحسابات كما وردت في الإيصال تماماً. إن أُخطئ في قراءة حرف فصحّح ذلك الحرف فقط.',
      kind: 'نوع العملية', ref: 'رقم العملية', date: 'التاريخ', time: 'الوقت', dateTime: 'التاريخ / الوقت', from_name: 'المرسل', from_account: 'حساب المرسل',
      to_name: 'المستلم', to_account: 'حساب المستلم', amount: 'المبلغ', currency: 'العملة', amountCur: 'المبلغ', docNote: 'ملاحظة الإيصال', inTitle: 'إيداع شام كاش', generated: 'تاريخ إنشاء الإيصال', extraFields: 'حقول أخرى', readBy: 'قُرئ بواسطة', note: 'ملاحظة الإيصال',
      record: 'القيد', dir: 'الاتجاه', in: 'إدخال', out: 'إخراج', account: 'الصندوق', category: 'التصنيف', description: 'الوصف', descPh: 'اختياري',
      batchProgress: "الإيصال {n}/{total}", batchDone: "اكتملت المراجعة · حُفظ {saved} · موجود مسبقاً {duplicate} · مؤجل {later} · ملغى {cancelled}", batchCancel: "إلغاء نهائي", batchLater: "المراجعة لاحقاً", batchQuestion: "كيف تريد تسجيل هذا الإيصال؟", batchFields: "تحقّق من المبلغ ورقم العملية والتاريخ والعملة ثم اختر الإيداع أو السحب.", sharedReview: 'مراجعة الإيصالات المشتركة', rateAgenda: "أجندة أسعار الصرف", rateFetch: "جلب سعر هذا اليوم", rateMissing: "لا يوجد سعر موثّق لهذا اليوم.", rateLoading: "جارٍ جلب السعر…", rateIn: "المبالغ الواردة", rateOut: "المبالغ الصادرة", myNote: 'ملاحظة إضافية', comment: 'تعليق', manual: 'إدخال يدوي', addPerson: 'إضافة شخص', selectPerson: 'اختر شخصاً (اختياري)', newPerson: 'شخص جديد', fullName: 'الاسم الكامل', myNotePh: 'مثلاً: المالك الفعلي، الغرض', addToCash: 'ترحيل إلى الصندوق (دون تحديد: قيد للعلم فقط)',
      meSender: 'أنت المرسل ← إخراج', meRecipient: 'أنت المستلم ← إدخال', meUnknown: 'أيّهما أنت؟',
      iamSender: 'أنا المرسل', iamRecipient: 'أنا المستلم', neither: 'لا هذا ولا ذاك',
      save: 'حفظ', skip: 'تخطٍّ', cancel: 'إلغاء', close: 'إغلاق', saved: '✓ حُفظ', savedAuto: '✓ حُفظ تلقائياً',
      dup: 'هذا الإيصال مسجَّل مسبقاً (رقم العملية نفسه). لم يُسجَّل مرة ثانية.', curMismatch: 'تنبيه: عملة الإيصال ({a}) تختلف عن عملة الصندوق المحدد ({b})',
      noAccount: 'لا يوجد صندوق {c}. اختر صندوقاً.', needDir: 'اختر الاتجاه أولاً', needAmount: 'المبلغ ورقم العملية مطلوبان',
      me: 'أسمائي وحساباتي في شام كاش', meHint: 'اسم واحد أو آخر 4 أرقام من الحساب في كل سطر. يُحدَّد الاتجاه منها.', meSave: 'حفظ',
      openOriginal: 'فتح الإيصال الأصلي', docTitle: 'إيصال', editNote: 'تعديل الملاحظة', autoDone: 'شام كاش: حُفظ {n} إيصال تلقائياً',
      waiting: 'شام كاش: {n} إيصال بانتظار موافقتك', open: 'فتح', fileErr: 'تعذّرت قراءة الملف', pdfOnly: 'PDF أو JPEG أو PNG فقط',
      checkField: 'القراءتان مختلفتان',
      fAttach: '📎 إرفاق إيصال شام كاش (PDF / صورة)', fAttachTip: 'يُقرأ الإيصال وتُملأ الحقول تلقائياً؛ ويُرفق الملف الأصلي دون تغيير',
      fAttached: 'الإيصال المرفق', fRemove: 'إزالة', fRead: '✓ قُرئ الإيصال ومُلئت الحقول — تحقّق ثم احفظ',
      fReadDiff: '⚠ قُرئ الإيصال لكن القراءتين مختلفتان ({f}) — قارن المبلغ ورقم العملية بالإيصال',
      fNone: '⚠ تعذّرت قراءة الإيصال — أُرفق الملف، املأ الحقول يدوياً', fDup: 'هذا الإيصال مسجَّل مسبقاً (رقم العملية نفسه). لم يُرفق.',
      fAcc: 'ضُبط الصندوق على صندوق شام كاش: {a}', fCur: 'تنبيه: عملة الإيصال {c}؛ ولا يوجد صندوق شام كاش بعملة {c}', fLocked: 'بيانات الإيصال (لا تُعدَّل)',
      fReading: 'جارٍ قراءة الإيصال…', fStepOn: '🌐 قراءة عبر الإنترنت (ذكاء اصطناعي)…', fStepOff: '📴 قراءة / تحقّق دون اتصال…',
      stOn: '🌐 عبر الإنترنت: {s} ث…', stOnOk: '🌐 عبر الإنترنت ✓ {s} ث', stOnNo: '🌐 عبر الإنترنت غير متاح', stOff: '📴 تحقّق دون اتصال: {s} ث…', stOffOk: '📴 دون اتصال ✓ {s} ث', stOffNo: '📴 دون اتصال غير متاح',
      fSkip: '⏭ املأ دون انتظار', fSkipTip: 'يملأ الحقول الآن بالقراءة الجاهزة؛ وتستمر القراءة الأخرى في الخلفية وتُضاف نتيجتها إلى الجدول عند انتهائها',
      mAiWait: '🌐 قُرئ عبر الإنترنت · 📴 التحقّق دون اتصال جارٍ في الخلفية…', mOffWait: '📴 قُرئ دون اتصال · 🌐 القراءة عبر الإنترنت جارية في الخلفية…', fLateDiff: '⚠ القراءة اللاحقة تختلف في بعض الحقول — اختر القيمة الصحيحة من جدول الإيصال', fLateOk: '✓ أكّدت القراءة اللاحقة الحقول',
      mBoth: '🌐 قُرئ عبر الإنترنت · ✓ وتأكّد بالقراءة دون اتصال', mDiff: '🌐 قُرئ عبر الإنترنت · ⚠ القراءة دون اتصال تختلف في {n} حقل — اختر القيمة الصحيحة أدناه',
      mAiOnly: '🌐 قُرئ عبر الإنترنت · تعذّر التحقّق دون اتصال — قارن الحقول بالإيصال', mOffNet: '📴 لا يوجد إنترنت: قُرئ دون اتصال — تحقّق من الحقول',
      mOffKey: '📴 لا يوجد مفتاح ذكاء اصطناعي: قُرئ دون اتصال — تحقّق من الحقول', mOff: '📴 قُرئ دون اتصال (تعذّرت القراءة عبر الإنترنت) — تحقّق من الحقول',
      mNone: '⚠ تعذّرت قراءة الإيصال — أُرفق الملف، املأ الحقول يدوياً',
      sOk: 'مؤكَّد', sAi: 'عبر الإنترنت فقط', sOff: 'دون اتصال فقط', sDiff: 'مختلف', pickOn: 'عبر الإنترنت', pickOff: 'دون اتصال',
      filled: 'مُلئت الحقول في النموذج. تحقّق ثم اضغط «حفظ»؛ وعند «إلغاء» لا يُسجَّل شيء.',
      kindDir: '{k} ← {d}', conflict: '⚠ نوع الإيصال {k}: ضُبط النوع على «{d}». إن لم يكن هذا إيصالك فغيّر النوع.',
      dropHere: 'أفلت إيصال شام كاش هنا (PDF / JPEG / PNG)', payeeHit: 'مستلم محفوظ: {n}', other_in: 'المرسل', other_out: 'المستلم',
      other_acc_in: 'حساب المرسل', other_acc_out: 'حساب المستلم', ocrSham: 'تم التعرّف على إيصال شام كاش'
    }
  };
  var CATS = {
    tr: { capital: 'Sermaye', sale: 'Satış', purchase: 'Alış', expense: 'Gider', salary: 'Maaş', rent: 'Kira', bill: 'Fatura', debt: 'Borç / alacak', gift: 'Örtülü ödenek', profit_share: 'Kâr payı', material: 'Malzeme', asset: 'Demirbaş', transfer: 'Aktarım', crypto_in: 'Kripto giriş', crypto_out: 'Kripto çıkış', other: 'Diğer' },
    en: { capital: 'Capital', sale: 'Sale', purchase: 'Purchase', expense: 'Expense', salary: 'Salary', rent: 'Rent', bill: 'Bill', debt: 'Debt / receivable', gift: 'Discretionary fund', profit_share: 'Profit share', material: 'Material', asset: 'Fixed asset', transfer: 'Transfer', crypto_in: 'Crypto in', crypto_out: 'Crypto out', other: 'Other' },
    ar: { capital: 'رأس المال', sale: 'مبيعات', purchase: 'مشتريات', expense: 'مصروف', salary: 'رواتب', rent: 'إيجار', bill: 'فاتورة', debt: 'دين / ذمم', gift: 'مخصص سري', profit_share: 'حصة أرباح', material: 'مواد', asset: 'أصول ثابتة', transfer: 'تحويل', crypto_in: 'إدخال عملات مشفرة', crypto_out: 'إخراج عملات مشفرة', other: 'أخرى' }
  };
  var ui = function () { var l = document.documentElement.lang; return TX[l] ? l : 'tr'; };
  var t = function (k, v) { var s = (TX[ui()] || TX.tr)[k] || TX.tr[k] || k; if (v) for (var x in v) s = s.split('{' + x + '}').join(v[x]); return s; };

  var F = function () { return window.falcon || {}; };
  var isDesk = function () { return F().platform !== 'android'; };
  var base = (function () {
    try { var s = document.currentScript && document.currentScript.src; if (s) return s.replace(/[^\/]*$/, ''); } catch (e) {}
    return './assets/';
  })();
  var unwrap = function (r) { if (r && typeof r === 'object' && 'ok' in r) { if (!r.ok) { var e = new Error(r.error || 'ERR'); e.code = r.error; throw e; } return r.data; } return r; };
  function setting(k) { try { return Promise.resolve(F().settings.get(k)).then(function (v) { return v == null ? '' : String(v); }, function () { return ''; }); } catch (e) { return Promise.resolve(''); } }
  function setSetting(k, v) { try { return Promise.resolve(F().settings.set(k, v)).catch(function () {}); } catch (e) { return Promise.resolve(); } }
  function dbAll(sql, p) { try { return Promise.resolve(F().db.all(sql, p || [])).then(function (r) { return Array.isArray(r) ? r : (r && r.data) || []; }, function () { return []; }); } catch (e) { return Promise.resolve([]); } }
  function call(name, payload) { return Promise.resolve(F().call(name, payload)).then(unwrap); }

  // ---------- yardımcılar ----------
  var clean = function (s) { return String(s == null ? '' : s).replace(/[‎‏‪-‮⁦-⁩]/g, '').replace(/\s+/g, ' ').trim(); };
  var nospace = function (s) { return clean(s).replace(/\s+/g, ''); };
  var last4 = function (s) { var d = String(s || '').replace(/\D/g, ''); return d.length >= 4 ? d.slice(-4) : ''; };
  function toIso(d) {
    var m = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/.exec(clean(d));
    if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
    m = /^(\d{4})[\/.\-](\d{1,2})[\/.\-](\d{1,2})$/.exec(clean(d));
    return m ? m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2) : '';
  }
  function validDate(d) {
    var m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(d || '');
    if (!m || +m[3] < 2015 || +m[3] > 2099) return false;
    var dt = new Date(Date.UTC(+m[3], +m[2] - 1, +m[1]));
    return dt.getUTCDate() === +m[1] && dt.getUTCMonth() === +m[2] - 1;
  }
  function latinDigits(s) {
    return String(s == null ? '' : s).replace(/[٠-٩۰-۹]/g, function (d) {
      var n = d.charCodeAt(0);
      return String(n - (n >= 0x6f0 ? 0x6f0 : 0x660));
    }).replace(/٫/g, '.').replace(/٬/g, ',');
  }
  function curOf(s) {
    s = String(s || '');
    if (/USD|\$|دولار/i.test(s)) return 'USD';
    if (/\bSYP\b|ل\.?\s*س\.?|لير[ةه]\s+سوري[ةه]|\bS\.?P\.?\b/i.test(s)) return 'SYP';
    if (/TRY|TL\b|₺/i.test(s)) return 'TRY';
    if (/EUR|€/i.test(s)) return 'EUR';
    return '';
  }
  function amountNum(s) {
    var raw = latinDigits(s).trim();
    if (/[-−–()]|\S\s+[+-]?\d/.test(raw.replace(/(?<=\d)[ \u00a0\u202f](?=\d{3}(?:[., ]|$))/g, ''))) return null;
    var x = raw.replace(/[^\d.,]/g, '');
    if (!/^\d+(?:[.,]\d+)*$/.test(x)) return null;
    var end = /[.,](\d{1,2})$/.exec(x), whole = end ? x.slice(0, end.index) : x;
    if (!/^\d+$|^\d{1,3}(?:[.,]\d{3})+$/.test(whole)) return null;
    var n = Number(whole.replace(/[.,]/g, '') + (end ? '.' + end[1] : ''));
    return isFinite(n) && n > 0 ? n : null;
  }
  // Sham Cash dosya adı: sham_cash_receipt_20261126_190349_….pdf → 26/11/2026, 19:03:49 (yalnız teyit / yedek)
  function fromFileName(n) {
    var m = /(20\d{2})(\d{2})(\d{2})[_\-](\d{2})(\d{2})(\d{2})/.exec(String(n || ''));
    return m ? { date: m[3] + '/' + m[2] + '/' + m[1], time: m[4] + ':' + m[5] + ':' + m[6] } : null;
  }
  function b64(u8) {
    var s = '', CH = 0x8000;
    for (var i = 0; i < u8.length; i += CH) s += String.fromCharCode.apply(null, u8.subarray(i, i + CH));
    return btoa(s);
  }
  function mimeOf(name, mime) {
    if (mime && /pdf|jpe?g|png|webp/.test(mime)) return mime;
    var e = String(name || '').toLowerCase().split('.').pop();
    return e === 'pdf' ? 'application/pdf' : e === 'png' ? 'image/png' : e === 'webp' ? 'image/webp' : /jpe?g/.test(e) ? 'image/jpeg' : '';
  }

  // ---------- görüntü: PDF'in 1. sayfası ya da resim → tuval ----------
  var pdfjsP = null;
  function pdfjs() {
    if (!pdfjsP) {
      pdfjsP = import(base + 'pdfjs/pdf.min.mjs').then(function (lib) {
        lib.GlobalWorkerOptions.workerSrc = base + 'pdfjs/pdf.worker.min.mjs';
        return import(base + 'pdfjs/pdf.worker.min.mjs').then(function (w) { window.pdfjsWorker = w; return lib; }, function () { return lib; });
      });
      pdfjsP.catch(function () { pdfjsP = null; });
    }
    return pdfjsP;
  }
  // Dönüş: { canvas, text } — text: PDF'te yazı katmanı varsa (satırlar), yoksa ''
  function toCanvas(u8, mime, useText) {
    if (mime === 'application/pdf') {
      return pdfjs().then(function (lib) { return lib.getDocument({ data: u8.slice(0), isEvalSupported: false, useSystemFonts: true }).promise; }).then(function (doc) {
        return doc.getPage(1).then(function (pg) {
          var vp1 = pg.getViewport({ scale: 1 });
          return pg.getTextContent().then(function (tc) {
            var rows = new Map();
            tc.items.forEach(function (it) {
              if (!it.str) return;
              var y = Math.round((vp1.height - it.transform[5]) / 4);
              if (!rows.has(y)) rows.set(y, []);
              rows.get(y).push({ x: it.transform[4], w: it.width || 0, h: it.height || 8, s: it.str });
            });
            var text = Array.from(rows.keys()).sort(function (a, b) { return a - b; }).map(function (y) {
              var items = rows.get(y).sort(function (a, b) { return a.x - b.x; });
              if (items.some(function (it) { return /[\ufb50-\ufdff\ufe70-\ufeff]/.test(it.s); })) {
                // PDF.js bazı Arapça PDF'lerde görsel soldan sağa tek tek şekiller döndürür.
                // Satırın parçalarını ters sıraya al, sayı parçalarının iç sırasını koru.
                var prev, line = '';
                items.reverse().forEach(function (it) {
                  if (prev && prev.x - (it.x + it.w) > Math.max(1.5, it.h * 0.14)) line += ' ';
                  line += it.s.normalize('NFKC');
                  prev = it;
                });
                return line;
              }
              return items.map(function (i) { return i.s; }).join(' ');
            }).join('\n');
            var exact = useText && useText(text);
            if (exact) return { text: text, exact: exact, canvas: null };
            var vp = pg.getViewport({ scale: Math.min(4, 2480 / vp1.width, 4200 / vp1.height) });
            var c = document.createElement('canvas'); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
            var cx = c.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, c.width, c.height);
            return pg.render({ canvasContext: cx, viewport: vp }).promise.then(function () { return { canvas: c, text: text }; });
          });
        }).finally(function () { return doc.destroy(); });
      });
    }
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(new Blob([u8], { type: mime || 'image/jpeg' })), im = new Image();
      im.onload = function () {
        var sc = Math.min(3, Math.max(1, 2480 / im.naturalWidth)), c = document.createElement('canvas');
        c.width = Math.round(im.naturalWidth * sc); c.height = Math.round(im.naturalHeight * sc);
        var cx = c.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, c.width, c.height); cx.drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url); res({ canvas: c, text: '' });
      };
      im.onerror = function () { URL.revokeObjectURL(url); rej(new Error('image')); };
      im.src = url;
    });
  }

  // ---------- 1) çevrimiçi yapay zekâ ----------
  var API = 'https://generativelanguage.googleapis.com/v1beta/';
  var DEFAULT_MODEL = 'gemini-4-hydrogen';
  var FALLBACK = ['gemini-flash-latest', 'gemini-pro-latest', 'gemini-3.8-flash', 'gemini-3.6-flash'];
  function http(url, body, key, ms) {
    var ai = F().ai;
    if (ai && ai.request) return Promise.resolve(ai.request({ url: url, body: body, key: key, timeout: ms })).then(function (r) { if (r && r.status === 0) { var e = new Error(r.error || 'network'); e.net = true; throw e; } return r; });
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null, tm = setTimeout(function () { if (ctrl) ctrl.abort(); }, ms);
    return fetch(url, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: body ? JSON.stringify(body) : undefined, signal: ctrl ? ctrl.signal : undefined })
      .then(function (res) { clearTimeout(tm); return res.json().catch(function () { return null; }).then(function (d) { return { status: res.status, data: d }; }); }, function (e) { clearTimeout(tm); var x = new Error(String(e && e.message || e)); x.net = true; throw x; });
  }
  var AI_REQ = 25000, AI_TOTAL = 45000;
  var modelsCache = null;
  function models(key) {
    if (modelsCache) return Promise.resolve(modelsCache);
    // v1.67.2: liste 24 saat saklanır (her açılışta model listesi beklenmesin)
    try { var mc = JSON.parse(localStorage.getItem('sc_ai_models') || 'null'); if (mc && mc.l && mc.l.length && Date.now() - mc.t < 864e5) { modelsCache = mc.l; return Promise.resolve(modelsCache); } } catch (e) {}
    return http(API + 'models?pageSize=200', null, key, 10000).then(function (r) {
      if (r.status === 401 || r.status === 403) { var e = new Error('ai-key'); e.key = true; throw e; }
      var ls = r.data && r.data.models ? r.data.models.filter(function (m) { return (m.supportedGenerationMethods || []).indexOf('generateContent') >= 0; }).map(function (m) { return String(m.name).replace(/^models\//, ''); }) : [];
      var sc = function (n) { var m = /^gemini-(\d+(?:\.\d+)?)-(pro|flash)(-lite)?(?:-(.*))?$/.exec(n); if (!m || /image|tts|audio|live|embed|thinking-exp|computer|robotics|nano/.test(n)) return null; return (m[2] === 'flash' && !m[3] ? 3 : m[2] === 'pro' ? 2 : 1) * 1000 + Number(m[1]) * 100 - (m[4] ? (/preview/.test(m[4]) ? 1 : 2) : 0); };
      var best = ls.map(function (n) { return { n: n, s: sc(n) }; }).filter(function (x) { return x.s != null; }).sort(function (a, b) { return b.s - a.s; }).map(function (x) { return x.n; });
      modelsCache = best.length ? best.slice(0, 4) : FALLBACK;
      if (best.length) try { localStorage.setItem('sc_ai_models', JSON.stringify({ t: Date.now(), l: modelsCache })); } catch (e) {}
      return modelsCache;
    }, function (e) { if (e.net) throw e; return FALLBACK; });
  }
  var PROMPT = [
    'This is a money transfer receipt from the Syrian e-wallet "Sham Cash" (ShamCash). Return ONLY JSON, no prose.',
    'Copy every value EXACTLY as printed, character by character. NEVER translate or transliterate. Keep Arabic names in Arabic letters exactly',
    '(same letters, hamza, dots, spaces and word order). Keep masked account numbers with their asterisks (e.g. "************0951").',
    'Keys: {"kind":"TRANSACTION value, e.g. SEND / RECEIVE","ref":"TRANSACTION NUMBER","date":"DD/MM/YYYY","time":"HH:MM:SS",',
    '"from_name":"SENDER NAME","from_account":"SENDER ACCOUNT","to_name":"RECIPIENT NAME","to_account":"RECIPIENT ACCOUNT",',
    '"amount":"number as printed WITH its decimals and separators, e.g. 2,145.75 or 1,500,000 (never drop the decimals)","currency":"as printed, e.g. USD or SYP","note":"NOTE value (\\"-\\" if empty)","generated":"GENERATED BY date",',
    '"extra":{"LABEL":"value"} for EVERY other labelled field printed on the receipt (fee, commission, balance, reference, status …), labels as printed; {} if none}',
    'time: copy the transaction time exactly with seconds (HH:MM:SS) from the TRANSACTION DATE line.',
    'AMOUNT is the transferred amount only. Keep fees, balance, total debit and exchange equivalents in extra. Never combine amounts or infer direction from a name.',
    'If the receipt labels are in Arabic, map them the same way. Unknown → "". Do not guess.'
  ].join('\n');
  function viaAi(u8, mime) {
    return Promise.all([setting('ai_gemini_key'), setting('ai_mode')]).then(function (r) {
      var key = r[0].trim();
      if (!key || r[1] === 'local') { var e = new Error('no-ai'); e.skip = true; throw e; }
      if (navigator.onLine === false) { var e2 = new Error('offline'); e2.net = true; throw e2; }
      var data = b64(u8), t0 = Date.now();
      // v1.67.2: hız — istek başına 25 sn, toplam 45 sn; meşgul / kota (429, 5xx) cevabında hemen sonraki model;
      // dekontu kopyalamak için «düşünme» kapalı (flash: minimal / bütçe 0, pro: low / 128). Model düşünme ayarını kabul etmezse
      // (400) aynı model bir sonraki biçimle denenir; çalışan biçim modele göre hatırlanır.
      var body = function (m, v) {
        var g = { temperature: 0, responseMimeType: 'application/json' }, pro = /-pro/.test(m);
        if (v === 0) g.thinkingConfig = { thinkingLevel: pro ? 'low' : 'minimal' };
        else if (v === 1) g.thinkingConfig = { thinkingBudget: pro ? 128 : 0 };
        return { contents: [{ role: 'user', parts: [{ inline_data: { mime_type: mime, data: data } }, { text: PROMPT }] }], generationConfig: g };
      };
      var memo = {}; try { memo = JSON.parse(localStorage.getItem('sc_ai_think') || '{}') || {}; } catch (e) { memo = {}; }
      var profile = window.FC && window.FC.aiModels && window.FC.aiModels.document;
      var primary = profile ? profile.online.preferred : DEFAULT_MODEL;
      return Promise.resolve([primary]).then(function (list) {
        var i = 0, last = null, fallback = false, partial = null;
        var next = function () {
          if (i >= list.length) {
            if (fallback) { if (partial) return partial; throw last || new Error('ai-failed'); }
            fallback = true;
            return models(key).then(function (available) {
              list = Array.from(new Set((profile ? profile.online.candidates(available) : []).concat(available, FALLBACK))).filter(function (x) { return x !== primary; });
              i = 0; return next();
            }, function (e) { if (partial) return partial; throw e; });
          }
          var left = AI_TOTAL - (Date.now() - t0);
          if (left < 8000) { if (partial) return partial; var et = new Error('timeout'); et.timeout = true; throw last || et; }
          var m = list[i++];
          var tryV = function (v) {
            if (left <= 0) return next();
            return http(API + 'models/' + encodeURIComponent(m) + ':generateContent', body(m, v), key, Math.min(AI_REQ, left)).then(function (res) {
              if (res.status === 401 || res.status === 403) { var e = new Error('ai-key'); e.key = true; throw e; }
              if (res.status === 400 && v < 2 && /thinking/i.test(JSON.stringify(res.data || ''))) { memo[m] = v + 1; try { localStorage.setItem('sc_ai_think', JSON.stringify(memo)); } catch (e) {} left = AI_TOTAL - (Date.now() - t0); return tryV(v + 1); }
              if (res.status !== 200) { last = new Error('ai-' + res.status); return next(); }
              var parts = res.data && res.data.candidates && res.data.candidates[0] && res.data.candidates[0].content && res.data.candidates[0].content.parts || [];
              var txt = parts.filter(function (p) { return !p.thought; }).map(function (p) { return p.text || ''; }).join('').trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
              var o; try { o = JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1)); } catch (e) { last = e; return next(); }
              o = normDoc(o); o._model = m;
              if (amountNum(o.amount) && o.ref && o.currency && kindDir(o.kind)) return o;
              if ((o.ref || o.amount) && (!partial || (!amountNum(partial.amount) && amountNum(o.amount)))) partial = o;
              last = new Error('ai-incomplete'); return next();
            }, function (e) { if (e && /timeout/i.test(e.message)) { last = e; return next(); } throw e; });
          };
          return tryV(m === primary ? 2 : memo[m] || 0);
        };
        return next();
      });
    });
  }
  var NAME_FIELDS = ['from_name', 'to_name'];
  function receiptName(value) {
    var name = clean(value).replace(/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '');
    if (!/^\p{L}[\p{L}\p{M} .'’\-]*$/u.test(name)) return '';
    if (/(\p{L})\1{3,}/iu.test(name) || /\b(?:sender|recipient|account|transaction)\b/i.test(name)) return '';
    return name;
  }
  function receiptAccount(value) {
    var account = latinDigits(value).replace(/\s/g, '');
    if (/^\*{4,}\d{4}$/.test(account)) return '************' + account.slice(-4);
    return /^\d{4,}$/.test(account) ? account : '';
  }
  function matchingName(a, b) {
    return a && b && clean(a).normalize('NFC') === clean(b).normalize('NFC') ? a : '';
  }

  function normDoc(o) {
    o = o || {};
    var d = {};
    ['kind', 'ref', 'date', 'time', 'from_name', 'from_account', 'to_name', 'to_account', 'amount', 'currency', 'note', 'generated'].forEach(function (k) { d[k] = clean(o[k]); });
    NAME_FIELDS.forEach(function (k) { d[k] = receiptName(d[k]); });
    ['from_account', 'to_account'].forEach(function (k) { d[k] = receiptAccount(d[k]); });
    d.ref = latinDigits(d.ref).replace(/\s/g, '');
    if (d.currency) d.currency = curOf(d.currency) || d.currency.toUpperCase();
    if (!d.currency) d.currency = curOf(o.amount);
    d.amount = readMoney(d.amount);
    d.date = dateFix(latinDigits(d.date)) || d.date;
    d.time = latinDigits(d.time);
    d.kind = d.kind.toUpperCase();
    // v1.82: dekonttaki öteki etiketli alanlar (atılmaz) ve saatin kaynağı
    var ex = {}; if (o.extra && typeof o.extra === 'object') Object.keys(o.extra).forEach(function (k) { var v = clean(o.extra[k]); if (clean(k) && v && !/^[-–—]$/.test(v)) ex[clean(k)] = v; });
    if (Object.keys(ex).length) d.extra = ex;
    if (o.time_src) d.time_src = String(o.time_src);
    return d;
  }

  // ---------- 2) çevrimdışı okuma (masaüstü) ----------
  var ocrP = null;
  // v1.83.2: telefonda da (kabuk www'yi https://appassets.androidplatform.net'ten verir → Web Worker + fetch çalışır). 1.83.1'e kadar telefonda
  // yalnız tüm sayfa OCR'ı vardı; Sham Cash'in nokta vuruşlu rakamları onunla okunamadığı için Paylaş'la gelen gerçek dekontlarda tutar boş kalıyordu.
  function ocrAvailable() { return isDesk() ? !!(F().files && F().files.read) : typeof Worker !== 'undefined' && typeof WebAssembly !== 'undefined'; }
  var absBase = function () { try { return new URL(base, location.href).href; } catch (e) { return base; } };
  function loadScript(src) { return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
  function ocrWorkers() {
    if (!ocrP) {
      ocrP = (window.Tesseract ? Promise.resolve() : loadScript(absBase() + 'ocr/tesseract.min.js')).then(function () {
        var B = absBase(), o = { workerPath: B + 'ocr/worker.min.js', corePath: B + 'ocr/tesseract-core-simd-lstm.wasm.js', langPath: isDesk() ? 'falcon://app/ocr' : B + 'ocr', workerBlobURL: false, cacheMethod: 'none', gzip: true };
        return Promise.all([window.Tesseract.createWorker('eng', 1, o), window.Tesseract.createWorker('ara', 1, o), window.Tesseract.createWorker(['tur', 'eng'], 1, o)]);
      }).then(function (w) { return { eng: w[0], ara: w[1], latin: w[2] }; });
      ocrP.catch(function () { ocrP = null; });
    }
    return ocrP;
  }
  // Etiketler (soldaki büyük harfler) her zaman iyi okunur: önce sayfa okunup satırlar bulunur, sonra her değerin bölgesi
  // ayrı okunur. Rakamlar nokta vuruşlu (dot-matrix) yazı olduğundan bölge bulanıklaştırılıp eşiklenir.
  var LABELS = [
    ['kind', /^TRANSACTION\s*$|^TRANSACTION\s+(?!NUMBER|DATE)/], ['ref', /TRANSACTION\s*NUMB/], ['date', /TRANSACTION\s*(DATE|\d)/],
    ['from_name', /SENDER\s*NAME|G[ÖO]NDEREN\s*AD[Iİ]/], ['from_account', /SENDER\s*[AR]CC|G[ÖO]NDEREN\s*HESAB/],
    ['to_name', /RECIPIENT\s*NAME|AL[Iİ]C[Iİ]\s*AD[Iİ]/], ['to_account', /RECIPIENT\s*[AR]CC|AL[Iİ]C[Iİ]\s*HESAB/],
    ['amount', /^AMOUNT/], ['note', /^NOTE/], ['generated', /GENERATED/]
  ];
  // Örnek dekonttaki satır yükseklikleri (sayfa yüksekliğine oran) — etiket bulunamazsa
  var ROWS = { kind: 0.166, ref: 0.233, date: 0.300, from_name: 0.401, from_account: 0.469, to_name: 0.537, to_account: 0.606, amount: 0.673, note: 0.740, generated: 0.950 };
  // o (v1.82.1): { blur (px @2480), thr, scale } — tutar / tarih birkaç ön işlemle okunup oylanır
  function crop(src, x, y, w, h, mode, o) {
    o = o || {};
    var c = document.createElement('canvas'), sc = o.scale || 1;
    c.width = Math.max(1, Math.round(w * sc)); c.height = Math.max(1, Math.round(h * sc));
    var cx = c.getContext('2d', { willReadFrequently: true });
    cx.fillStyle = '#fff'; cx.fillRect(0, 0, c.width, c.height);
    var bl = o.blur != null ? o.blur : mode === 'digits' ? 3 : 0;
    if (bl) cx.filter = 'blur(' + Math.max(1, Math.round(bl * src.width / 2480)) + 'px)';
    cx.drawImage(src, x, y, w, h, 0, 0, c.width, c.height);
    cx.filter = 'none';
    var img = cx.getImageData(0, 0, c.width, c.height), d = img.data, thr = o.thr || (mode === 'digits' ? 200 : 170);
    for (var i = 0; i < d.length; i += 4) { var v = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) < thr ? 0 : 255; d[i] = d[i + 1] = d[i + 2] = v; }
    cx.putImageData(img, 0, 0);
    return c;
  }
  // v1.82: kenara değen yazıyı Tesseract okumuyor — çevresine beyaz pay
  function framed(c) {
    var m = Math.round(c.height * 0.4), o = document.createElement('canvas');
    o.width = c.width + 2 * m; o.height = c.height + 2 * m;
    var x = o.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, o.width, o.height); x.drawImage(c, m, m);
    return o;
  }
  // Sham Cash tutar biçimi: 1,234 · 1,234.5 · 1,234.56 · 300 · 0.50
  var AMT_FMT = /^(?:\d+(?:[.,]\d{1,2})?|\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?)$/;
  function amtPart(t) { var m = /([\d][\d.,]*)/.exec(String(t || '').replace(/\s+(?=[\d.,])/g, '').replace(/([\d.,])\s+(?=\d)/g, '$1')); return m ? m[1].replace(/[.,]+$/, '') : ''; }
  function selectRegionName(arabic, latin) {
    var ar = receiptName(arabic.text), la = receiptName(latin.text);
    if (!/\p{Script=Arabic}{2,}/u.test(ar) || /\p{Script=Latin}/u.test(ar)) ar = '';
    if (!/\p{Script=Latin}{2,}/u.test(la) || /\p{Script=Arabic}/u.test(la)) la = '';
    // Tek satırlık OCR sonucu formda gösterilir ve kayıttan önce kullanıcı doğrular.
    if (ar && arabic.conf >= 62 && (!la || arabic.conf >= latin.conf - 8)) return ar;
    if (la && latin.conf >= 76 && (!ar || latin.conf >= arabic.conf + 12)) return la;
    return '';
  }
  function trimNameLine(canvas) {
    var w = canvas.width, h = canvas.height;
    var ctx = canvas.getContext('2d'), pixels = ctx.getImageData(0, 0, w, h).data;
    var left = w, right = -1, top = h, bottom = -1;
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        if (pixels[(y * w + x) * 4] > 0) continue;
        left = Math.min(left, x); right = Math.max(right, x);
        top = Math.min(top, y); bottom = Math.max(bottom, y);
      }
    }
    if (right < left || bottom < top) return null;
    var line = document.createElement('canvas');
    line.width = right - left + 1; line.height = bottom - top + 1;
    line.getContext('2d').drawImage(canvas, left, top, line.width, line.height, 0, 0, line.width, line.height);
    return framed(line);
  }
  function resolveAmountReads(reads) {
    var groups = new Map();
    reads.forEach(function (read) {
      var raw = readMoney(read.text), amount = amountNum(raw);
      if (!amount || !AMT_FMT.test(raw) || read.conf < 55) return;
      if (!groups.has(amount)) groups.set(amount, []);
      groups.get(amount).push(read);
    });
    // Birbiriyle çelişen anlamlı okumalar varsa rakam seçme.
    if (groups.size !== 1) return { text: '', verified: false, conflict: groups.size > 1 };
    var votes = groups.values().next().value;
    var verified = votes.some(function (r) { return r.style === 'plain'; }) && votes.some(function (r) { return r.style === 'blur'; });
    var chosen = votes.slice().sort(function (a, b) { return b.conf - a.conf; })[0];
    var currencies = new Set(votes.map(function (r) { return curOf(r.text); }).filter(Boolean));
    var conflict = currencies.size > 1;
    return { text: verified && !conflict ? readMoney(chosen.text) : '', currency: !conflict ? currencies.values().next().value : '',
      verified: verified && !conflict, conflict: conflict };

  }
  function readNameRegion(cv, box, W) {
    var line = trimNameLine(crop(cv, box.x, box.y, box.w, box.h, 'name', { thr: 155 }));
    if (!line) return Promise.resolve('');
    var scan = function (worker, arabic, mode) {
      return worker.setParameters({ tessedit_pageseg_mode: mode, tessedit_char_whitelist: '', preserve_interword_spaces: '1', user_defined_dpi: '300' })
        .then(function () { return worker.recognize(line, {}, { blocks: arabic }); })
        .then(function (r) {
          var raw = receiptName(r.data.text);
          var spaced = arabic && raw && receiptName(spacedName(r.data, line.height));
          // Sembol kutuları sadece boşluk eklemek için kullanılır. Harf sırası motorun ham metninden gelir.
          var text = spaced && spaced.replace(/\s/g, '') === raw.replace(/\s/g, '') ? spaced : raw;
          return { text: text, conf: r.data.confidence };
        }, function () { return { text: '', conf: 0 }; });
    };
    var read = function (mode) {
      return Promise.all([scan(W.ara, true, mode), scan(W.latin, false, mode)]).then(function (reads) {
        return selectRegionName(reads[0], reads[1]);
      });
    };
    return read('7').then(function (name) { return name || read('13'); });
  }
  function viaOcr(cv, onPage, partial, ro) {
    return ocrWorkers().then(function (W) {
      var H = cv.height, Wd = cv.width;
      return W.eng.setParameters({ tessedit_pageseg_mode: '3', tessedit_char_whitelist: '', user_defined_dpi: '300' }).then(function () {
        return W.eng.recognize(cv, {}, { blocks: true });
      }).then(function (r) {
        var page = onPage ? onPage(r.data.text) : null;
        if (page) Object.assign(partial, page);
        var lines = [];
        (r.data.blocks || []).forEach(function (b) { (b.paragraphs || []).forEach(function (p) { (p.lines || []).forEach(function (l) { lines.push(l); }); }); });
        var pos = {};
        LABELS.forEach(function (L) {
          for (var i = 0; i < lines.length; i++) { var tx = clean(lines[i].text).toUpperCase(); if (L[1].test(tx) && !pos[L[0]]) { pos[L[0]] = lines[i].bbox; break; } }
        });
        var y = function (k) { var b = pos[k]; if (b) return { y0: b.y0, y1: b.y1 }; var c = ROWS[k] * H; return { y0: c - 0.012 * H, y1: c + 0.012 * H }; };
        // değerler sağa yaslı: satırın sağ ucu (etiket satırının kutusu değeri de kapsar)
        var right = function (k) { var b = pos[k]; return b && b.x1 > Wd * 0.8 ? Math.min(Wd, b.x1 + Math.round(Wd * 0.01)) : Math.round(Wd * 0.985); };
        var out = {}, seq = Promise.resolve();
        var field = function (k, mode, x0) {
          seq = seq.then(function () {
            if (ro.stopped) return;
            var b = y(k), height = Math.max(b.y1 - b.y0, H * 0.014);
            var pad = Math.round(height * (mode === 'name' ? 0.9 : 0.45)), x = Math.round(Wd * x0), xr = mode === 'name' ? Wd : right(k);
            var top = Math.max(0, b.y0 - pad), h = Math.min(H, b.y1 + pad) - top;
            if (mode === 'name') {
              return readNameRegion(cv, { x: x, y: top, w: xr - x, h: h }, W).then(function (name) {
                if (name) partial[k] = name;
              });
            }
            if (mode === 'last4') x = Math.max(0, xr - Math.round(height * 8));
            var c = framed(crop(cv, x, top, xr - x, h, 'digits'));
            return W.eng.setParameters({ tessedit_pageseg_mode: '7',
              tessedit_char_whitelist: mode === 'last4' ? '0123456789*' : '0123456789/:-*. ABCDEFGHIJKLMNOPQRSTUVWXYZ',
              user_defined_dpi: '300'
            }).then(function () { return W.eng.recognize(c); }).then(function (r) {
              out[k] = { text: clean(r.data.text), conf: r.data.confidence };
              if (mode === 'last4' && r.data.confidence >= 80) {
                var masked = /^\*{4,}(\d{4})$/.exec(latinDigits(out[k].text).replace(/\s/g, ''));
                if (masked) partial[k] = '************' + masked[1];
              }
            });
          });
        };
        field('from_name', 'name', 0.38); field('to_name', 'name', 0.38);
        field('from_account', 'last4', 0.42); field('to_account', 'last4', 0.42);
        field('kind', 'digits', 0.55); field('ref', 'digits', 0.55); field('date', 'digits', 0.42);
        var rec = function (w, c, prm) { prm.user_defined_dpi = '300'; return w.setParameters(prm).then(function () { return w.recognize(c); }); };
        var box = function (k, x0) { var b = y(k), pad = Math.round((b.y1 - b.y0) * 0.35), x = Math.round(Wd * x0), xr = right(k); return { x: x, y: Math.max(0, b.y0 - pad), w: xr - x, h: Math.min(H, b.y1 + pad) - Math.max(0, b.y0 - pad) }; };
        seq = seq.then(function () {
          if (ro.stopped) return;
          var r = box('amount', 0.52), reads = [];
          var variants = [
            { style: 'plain', blur: 0, thr: 150, scale: 1 },
            { style: 'blur', blur: 2, thr: 200, scale: 1 },
            { style: 'plain', blur: 0, thr: 210, scale: 1 },
            { style: 'blur', blur: 1, thr: 180, scale: 1 }
          ];
          return variants.reduce(function (work, variant) {
            return work.then(function () {
              if (ro.stopped) return;
              var c = framed(crop(cv, r.x, r.y, r.w, r.h, 'digits', variant));
              return rec(W.eng, c, { tessedit_pageseg_mode: '7', tessedit_char_whitelist: '0123456789,. ABCDEFGHIJKLMNOPQRSTUVWXYZ' })
                .then(function (ocr) { reads.push({ text: ocr.data.text, conf: ocr.data.confidence, style: variant.style }); }, function () {});
            });
          }, Promise.resolve()).then(function () {
            var decision = resolveAmountReads(reads);
            var pageAmount = partial.amount;
            if (decision.verified && pageAmount && amountNum(pageAmount) !== amountNum(decision.text)) decision.conflict = true;
            out.amount = { text: decision.verified && !decision.conflict ? decision.text + ' ' + (decision.currency || '') : '' };
            out._amountOk = decision.verified && !decision.conflict;
            partial._amountUnclear = !out._amountOk;
            partial.amount = out._amountOk ? decision.text : '';
            if (out._amountOk) partial._amountVoted = decision.text;
            if (decision.currency) partial.currency = decision.currency;
          });
        });
        // v1.82.1: NOT yeni dekontlarda etiketin ALTINDAKİ satır(lar)da, sola yaslı (birden çok satır olabilir); eski dekontlarda etiketin sağında
        seq = seq.then(function () {
          if (ro.stopped) return;
          var nb = pos.note, gb = pos.generated, lh = nb ? nb.y1 - nb.y0 : Math.round(0.024 * H);
          var top = (nb ? nb.y1 : Math.round(ROWS.note * H + 0.012 * H)) + Math.round(lh * 0.3);
          var bot = (gb ? gb.y0 : Math.round(ROWS.generated * H - 0.012 * H)) - Math.round(lh * 1.6); // alttaki çizgi dahil değil
          var below = null;
          var tryBelow = bot - top > lh * 0.8 ? function () {
            var c = crop(cv, Math.round(Wd * 0.03), top, Math.round(Wd * 0.94), bot - top, 'digits', { blur: 2, thr: 200 });
            return rec(W.eng, c, { tessedit_pageseg_mode: '6', tessedit_char_whitelist: '' }).then(function (x) {
              var tx = String(x.data.text || '').split('\n').map(clean).filter(function (l) { return /[A-Za-z0-9\u0600-\u06FF]/.test(l) && !/^[_\-–—=~. ]+$/.test(l); }).join(' ');
              below = { text: clean(tx.replace(/[|_]{2,}/g, ' ')), conf: x.data.confidence };
              if (below.text && below.conf >= 55) return;
              // Arapça not: İngilizce okuma güvenilmezse Arapça motorla
              var c2 = crop(cv, Math.round(Wd * 0.03), top, Math.round(Wd * 0.94), bot - top, 'name');
              return rec(W.ara, c2, { tessedit_pageseg_mode: '6', tessedit_char_whitelist: '', preserve_interword_spaces: '1' }).then(function (a) {
                var at = clean(String(a.data.text || '').replace(/\n+/g, ' '));
                if ((at.match(/[\u0600-\u06FF]/g) || []).length >= 3 && a.data.confidence > (below.conf || 0)) below = { text: at, conf: a.data.confidence };
              });
            }, function () {});
          } : function () { return Promise.resolve(); };
          return tryBelow().then(function () {
            if (below && below.text && below.conf >= 40) { out.note = below; return; }
            var r = box('note', 0.30);
            var c = crop(cv, r.x, r.y, r.w, r.h, 'digits');
            return rec(W.eng, c, { tessedit_pageseg_mode: '7', tessedit_char_whitelist: '' }).then(function (x) {
              out.note = { text: clean(String(x.data.text || '').replace(/^.*?NOTE\s*/i, '')), conf: x.data.confidence };
            });
          });
        });
        // v1.82.1: GENERATED BY tarihi (29-11-2626 gibi yanlış yıl okunuyordu) — geçerli tarih çıkana kadar birkaç ön işlem
        seq = seq.then(function () {
          if (ro.stopped) return;
          var r = box('generated', 0.55), V = [[3, 200, 1], [2, 200, 1], [3, 200, 0.5], [2, 215, 0.5], [4, 220, 0.5]], first = null;
          var one = function (i) {
            if (ro.stopped || i >= V.length) { out.generated = first || { text: '', conf: 0 }; return null; }
            var c = crop(cv, r.x, r.y, r.w, r.h, 'digits', { blur: V[i][0], thr: V[i][1], scale: V[i][2] });
            return rec(W.eng, c, { tessedit_pageseg_mode: '7', tessedit_char_whitelist: '0123456789/:-*. ABCDEFGHIJKLMNOPQRSTUVWXYZ' }).then(function (x) {
              var q = { text: clean(x.data.text), conf: x.data.confidence }; if (!first) first = q;
              var m = /(\d{1,2}[\/7\-.]+\d{1,2}[\/7\-.]+\d{4})/.exec(q.text);
              if (m && dateFix(m[1])) { out.generated = q; return null; }
              return one(i + 1);
            }, function () { return one(i + 1); });
          };
          return one(0);
        });
        // v1.82: hesapların son 4 hanesi bulanıklaştırmadan da okunur; bulanık / düz / tam sayfa okumalarından en az ikisi aynıysa o
        ['from_account', 'to_account'].forEach(function (k) {
          seq = seq.then(function () {
            if (ro.stopped) return;
            var b = y(k), pad = Math.round((b.y1 - b.y0) * 0.35), xr = right(k), x = Math.max(0, xr - Math.round((b.y1 - b.y0) * 1.25 * 4.2));
            var c = framed(crop(cv, x, Math.max(0, b.y0 - pad), xr - x, Math.min(H, b.y1 + pad) - Math.max(0, b.y0 - pad), 'plain'));
            return W.eng.setParameters({ tessedit_pageseg_mode: '7', tessedit_char_whitelist: '0123456789', user_defined_dpi: '300' })
              .then(function () { return W.eng.recognize(c); }).then(function (x2) { out[k + '2'] = { text: clean(x2.data.text), conf: x2.data.confidence }; }, function () {})
              .then(function () {
                var c3 = framed(crop(cv, x, Math.max(0, b.y0 - pad), xr - x, Math.min(H, b.y1 + pad) - Math.max(0, b.y0 - pad), 'digits'));
                return W.eng.recognize(c3).then(function (x3) { out[k + '3'] = { text: clean(x3.data.text), conf: x3.data.confidence }; }, function () {});
              });
          });
        });
        return seq.then(function () {
          if (ro.stopped) return null;
          var d = parseOcr(out);
          NAME_FIELDS.forEach(function (k) { d[k] = partial[k] || ''; });
          var whole = parseText(lines.map(function (l) { return l.text; }).join('\n'));
          ['kind', 'ref', 'date', 'time', 'currency', 'note'].forEach(function (k) { if ((!d[k] || d[k] === '-') && whole[k] && whole[k] !== '-') d[k] = whole[k]; });
          d._amountUnclear = !!partial._amountUnclear;
          if (whole.extra) d.extra = whole.extra;
          ['from_account', 'to_account'].forEach(function (k) {
            var l4 = function (v) { var a = receiptAccount(v); return /^(?:\*{12})?\d{4}$/.test(a) ? a.slice(-4) : ''; };
            var c = [l4(d[k]), l4(out[k + '2'] && out[k + '2'].text), l4(out[k + '3'] && out[k + '3'].text), /\*{4,}\s*\d{4}\s*$/.test(whole[k] || '') ? l4(whole[k]) : ''].filter(Boolean), cnt = {};
            c.forEach(function (v) { cnt[v] = (cnt[v] || 0) + 1; });
            var best = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; })[0];
            d[k] = best && cnt[best] >= 2 ? '************' + best : partial[k] || '';
          });
          return d;
        });
      });
    });
  }
  // Arapça adlarda çevrimdışı okuma bazen boşluğu kaçırır ("فخر الدين" → "فخرالدين"): harf kutuları arasındaki boşluk satır
  // yüksekliğinin ~%30'undan büyükse kelime ayrılır (sağdan sola; kutular üst üste binebildiğinden kelimenin en sol ucu izlenir).
  function spacedName(data, h) {
    var words = [];
    (data.blocks || []).forEach(function (b) { (b.paragraphs || []).forEach(function (p) { (p.lines || []).forEach(function (l) { (l.words || []).forEach(function (w) { words.push(w); }); }); }); });
    if (!words.length) return '';
    var out = [], thr = h * 0.3;
    words.forEach(function (w) {
      var sy = w.symbols || [], cur = '', minX = null;
      if (!sy.length) { if (clean(w.text)) out.push(clean(w.text)); return; }
      sy.forEach(function (q) {
        if (minX != null && minX - q.bbox.x1 > thr && cur) { out.push(cur); cur = ''; minX = null; }
        cur += q.text; minX = minX == null ? q.bbox.x0 : Math.min(minX, q.bbox.x0);
      });
      if (cur) out.push(cur);
    });
    return clean(out.join(' '));
  }
  function parseOcr(o) {
    var g = function (k) { return o[k] ? o[k].text || '' : ''; };
    var digits = function (k) { return latinDigits(g(k)); };
    var d = { kind: (/SEND|RECEIVE|TRANSFER|DEPOSIT|WITHDRAW/.exec(g('kind').toUpperCase()) || [g('kind').replace(/[^A-Z ]/g, '').trim()])[0] };
    d.ref = (/\d{5,}/.exec(digits('ref').replace(/\s/g, '')) || [''])[0];
    var dt = digits('date'), tm = /(\d{2}):?(\d{2}):(\d{2})/.exec(dt);
    d.time = tm ? tm[1] + ':' + tm[2] + ':' + tm[3] : '';
    var iso = /(20\d{2})\s*[-\/.]\s*(\d{1,2})\s*[-\/.]\s*(\d{1,2})/.exec(dt);
    d.date = iso ? dateFix(('0' + iso[3]).slice(-2) + '/' + ('0' + iso[2]).slice(-2) + '/' + iso[1]) : dateFix(dt.split(/\s-\s|\s+-|-\s+/)[0]);
    var gen = /(\d{1,2}[\/7\-.]+\d{1,2}[\/7\-.]+\d{4})/.exec(g('generated'));
    d.generated = gen ? dateFix(gen[1]) : '';
    NAME_FIELDS.forEach(function (k) {
      d[k] = o[k] && o[k].conf >= 80 ? receiptName(g(k)) : '';
    });
    // Sham Cash hesapları maskeli yazılır: "************" + son 4 hane (yalnız son 4 hane okunur)
    var acc = function (s) { var a = receiptAccount(s); return /^(?:\*{12})?\d{4}$/.test(a) ? '************' + a.slice(-4) : ''; };
    d.from_account = acc(digits('from_account')); d.to_account = acc(digits('to_account'));
    var am = /([\d.,]+)\s*([A-Z]{3})?/.exec(digits('amount').replace(/\s+(?=[\d])/g, ''));
    d.amount = am ? am[1] : ''; d.currency = curOf(g('amount')) || curOf(g('amount2')) || '';
    var am2 = /([\d.,]+)/.exec(digits('amount2').replace(/\s+(?=[\d])/g, ''));
    // v1.82: iki okumadan biçimi düzgün olan (1,234.56 / 1234.56 / 1,500,000) esas; ikisi de değilse kuruşlu olan
    var good = function (a) { return /^\d{1,3}(,\d{3})+(\.\d{1,2})?$|^\d+(\.\d{1,2})?$/.test(a || ''); };
    var a2 = am2 ? am2[1] : '';
    if (o._amountOk) { d.amount = amtPart(digits('amount')); a2 = ''; d._amountVoted = d.amount; } // v1.82.1: oylanmış, biçime uyan okuma esas
    if (a2 && amountNum(a2) && (!good(d.amount) || !amountNum(d.amount)) && (good(a2) || !amountNum(d.amount))) d.amount = a2;
    else if (a2 && good(a2) && /[.,]\d{2}$/.test(a2) && !/[.,]\d{2}$/.test(d.amount) && Math.trunc(amountNum(a2)) === Math.trunc(amountNum(d.amount) || -1)) d.amount = a2;
    if (good(d.amount) === false && amountNum(d.amount)) { var nn = amountNum(d.amount); d.amount = String(Math.round(nn * 100) / 100); }
    d.note = /^[-–—~_.]*$/.test(g('note')) ? '-' : g('note');
    d._conf = {}; for (var k in o) if (o[k] && o[k].conf != null) d._conf[k] = o[k].conf;
    return d;
  }
  // "26/711/72026" gibi: bölü çizgisinden sonra fazladan okunan 7 / 1 atılır; geçerli tarih aranır
  function dateFix(s) {
    s = String(s || '').replace(/(\d)[-.](?=\d)/g, '$1/').replace(/[^\d\/]/g, '');
    if (validDate(s)) return s;
    var parts = s.split('/').filter(Boolean);
    var cands = [];
    var gen = function (i, acc) {
      if (i === parts.length) { cands.push(acc.join('/')); return; }
      var p = parts[i];
      gen(i + 1, acc.concat(p));
      if (i > 0 && /^[71]/.test(p) && p.length > 1) gen(i + 1, acc.concat(p.slice(1)));
    };
    if (parts.length === 3) gen(0, []);
    var dig = s.replace(/\D/g, '');
    if (dig.length === 8) cands.push(dig.slice(0, 2) + '/' + dig.slice(2, 4) + '/' + dig.slice(4));
    for (var i = 0; i < cands.length; i++) {
      var m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(cands[i]);
      if (m) { var v = ('0' + m[1]).slice(-2) + '/' + ('0' + m[2]).slice(-2) + '/' + m[3]; if (validDate(v)) return v; }
    }
    return '';
  }

  // ---------- birleştirme / teyit ----------
  var CHECK = ['ref', 'amount', 'date', 'time', 'from_account', 'to_account', 'currency', 'kind'];
  var FIELDS = ['kind', 'ref', 'amount', 'currency', 'date', 'time', 'from_name', 'from_account', 'to_name', 'to_account'];
  // Genel OCR metninden (telefon) ad ve hesaplar güvenilir okunmaz: teyitte kullanılmaz
  var PARTIAL_SKIP = ['from_name', 'from_account', 'to_name', 'to_account'];
  function sameAny(k, a, b) { return /_name$/.test(k) ? nospace(a) === nospace(b) : same(k, a, b); }
  function same(k, a, b) {
    if (!a || !b) return true; // biri okuyamadıysa fark sayılmaz
    if (k === 'amount') return amountNum(a) === amountNum(b);
    if (/account/.test(k)) return last4(a) === last4(b);
    if (k === 'time') return a.replace(/\D/g, '') === b.replace(/\D/g, '');
    if (k === 'kind') { var ka = kindDir(a), kb = kindDir(b); return ka && kb ? ka === kb : clean(a).toUpperCase() === clean(b).toUpperCase(); }
    return clean(a) === clean(b);
  }
  // Bilinen adlar: dekont adı bunlardan biriyle (boşluklar hariç) aynıysa bilinen yazılış kullanılır (çevrimdışı okuma boşluk kaçırabilir)
  function knownNames(me) {
    return dbAll("SELECT DISTINCT sc_name AS n FROM cash_transactions WHERE sc_name IS NOT NULL UNION SELECT name FROM shamcash_payees UNION " +
      "SELECT json_extract(sc_doc,'$.from_name') FROM cash_transactions WHERE sc_doc IS NOT NULL UNION SELECT json_extract(sc_doc,'$.to_name') FROM cash_transactions WHERE sc_doc IS NOT NULL")
      .then(function (rows) { return rows.map(function (r) { return r.n; }).concat(me.names).filter(Boolean); });
  }
  function snapName(s, known) {
    if (!s) return s;
    var k = nospace(s);
    for (var i = 0; i < known.length; i++) if (nospace(known[i]) === k) return clean(known[i]);
    return s;
  }
  function getMe() {
    return setting('shamcash_me').then(function (v) {
      var o = {}; try { o = JSON.parse(v || '{}') || {}; } catch (e) { o = {}; }
      return { names: (o.names || []).map(clean).filter(Boolean), accounts: (o.accounts || []).map(last4).filter(Boolean) };
    });
  }
  function saveMe(me) { return setSetting('shamcash_me', JSON.stringify({ names: me.names, accounts: me.accounts })); }
  function addMe(name, account) {
    return getMe().then(function (me) {
      if (name && me.names.map(nospace).indexOf(nospace(name)) < 0) me.names.push(clean(name));
      var a = last4(account); if (a && me.accounts.indexOf(a) < 0) me.accounts.push(a);
      return saveMe(me).then(function () { return me; });
    });
  }
  // Ad (boşluklar hariç birebir) ya da hesabın son 4 hanesi "benim" listesindeyse
  function isMe(me, name, account) {
    if (name && me.names.some(function (n) { return nospace(n) === nospace(name); })) return true;
    var a = last4(account);
    return !!a && me.accounts.indexOf(a) >= 0;
  }
  function directionOf(me, d) {
    var s = isMe(me, d.from_name, d.from_account), r = isMe(me, d.to_name, d.to_account);
    if (s && !r) return 'out';
    if (r && !s) return 'in';
    return '';
  }

  // Ana okuma: { doc, source: side|both|ai|offline|none, diffs: [alan], aiError }
  function read(u8, mime, name, side, onStep, ro) {
    mime = mimeOf(name, mime); ro = ro || {};
    if (side && side.ref) {
      var d0 = normDoc(side);
      ['from_name', 'to_name', 'from_account', 'to_account', 'note', 'kind'].forEach(function (k) { if (side[k] != null) d0[k] = String(side[k]); }); // doğrulanmış metin aynen
      return Promise.resolve({ doc: d0, source: 'side', diffs: [], verified: true });
    }
    var exactText = function (text) {
      if (!text || ro.offFirst === false) return null;
      var pt = parseText(text);
      pt._text = true;
      return hasReceiptCore(pt) && pt.from_name && pt.to_name && offTrusted(pt) ? pt : null;
    };
    var cvP = toCanvas(u8, mime, exactText).catch(function () { return null; });
    if (mime !== 'application/pdf') return readCompared(u8, mime, name, cvP, onStep, ro);
    if (onStep) try { onStep('offline', t('reading')); } catch (e) {}
    return cvP.then(function (cv) {
      if (ro.stopped) return null;
      if (!cv || !cv.exact) return readCompared(u8, mime, name, cvP, onStep, ro);
      var d = cv.exact;
      delete d._text;
      var checks = {};
      FIELDS.forEach(function (k) { if (d[k]) checks[k] = 'off'; });
      return { doc: d, source: 'offline', offDoc: Object.assign({}, d), checks: checks, diffs: [], verified: true, exactText: true, offFirst: true, preview: null };
    });
  }
  function readCompared(u8, mime, name, cvP, onStep, ro) {
    var st = null, step = function (k, x) { try { if (onStep) onStep(k, x || (st ? statusText(st) : '')); } catch (e) {} };
    // Önce online (yapay zekâ); internet / anahtar yoksa yalnız offline. Online okunsa bile offline okuma da yapılır ve alan alan karşılaştırılır.
    // v1.67.2: iki okuma ayrı izlenir (ekranda saniyeli durum). Online sonuç geldikten sonra offline en çok 4 sn beklenir; bitmediyse alanlar
    // online sonuçla hemen doldurulur, offline teyit arkada sürer ve bitince `late` ile tabloya eklenir. «Beklemeden doldur» (skipWait) hazır
    // olan okumayla (online ya da offline) hemen bitirir.
    var localOnly = ro.localOnly || mime === 'application/pdf';
    var now = Date.now(); st = { localOnly: localOnly, on: { t0: now }, off: { t0: now } };
    var tick = function () { step('tick'); };
    step(localOnly ? 'offline' : 'online');
    var ticker = setInterval(tick, 250);
    var cloud = localOnly ? Promise.reject(new Error('offline')) : viaAi(u8, mime);
    var aiP = cloud.then(function (d) { st.on.done = Date.now(); st.on.ok = true; tick(); return { d: d }; },
      function (e) { st.on.done = Date.now(); st.on.no = true; tick(); return { e: e }; });
    var offP = cvP.then(function (cv) {
      step('offline');
      if (!cv || ro.stopped) return null;
      if (ro.shared) ro.preview = cv.canvas;
      var pt = cv.text ? parseText(cv.text) : null;
      if (hasReceiptCore(pt) && pt.from_name && pt.to_name) { pt._text = true; return pt; }
      if (pt) delete pt._text;
      return localScan(cv.canvas, ro, mime === 'application/pdf' && isDesk()).then(function (ocr) {
        if (!pt || !(pt.ref || pt.amount)) return ocr;
        // Eksik metin ve OCR birleşince yalnız etiketinden okunan değer PDF'ye ait sayılır.
        if (!ocr) return pt;
        var merged = Object.assign({}, ocr);
        FIELDS.forEach(function (k) { if (pt[k]) merged[k] = pt[k]; });
        if (pt.amount) delete merged._amountVoted;
        NAME_FIELDS.forEach(function (k) { if (pt[k]) merged[k] = pt[k]; });
        return merged;
      });
    }).then(function (d) { return d || null; }, function () { return null; }).then(function (d) { st.off.done = Date.now(); st.off.ok = !!d; st.off.no = !d; tick(); return d; });
    var combine = function (aiR, off) {
      return Promise.resolve(getMe()).then(function (me) {
      var ai = aiR.d || null, fn = fromFileName(name);
      return knownNames(me).then(function (known) {
        var doc, source, diffs = [];
        if (ai && off) {
          source = 'both'; doc = Object.assign({}, ai);
          CHECK.forEach(function (k) { if (!same(k, ai[k], off[k])) diffs.push(k); });
          ['from_name', 'to_name'].forEach(function (k) { if (ai[k] && off[k] && nospace(ai[k]) !== nospace(off[k])) diffs.push(k); });
        } else if (ai) { source = 'ai'; doc = ai; }
        else if (off) { source = 'offline'; doc = off; doc.from_name = snapName(doc.from_name, known); doc.to_name = snapName(doc.to_name, known); }
        else { source = 'none'; doc = normDoc({}); }
        if (fn) {
          if (!validDate(doc.date) && validDate(fn.date)) doc.date = fn.date;
          if (doc.time && fn.time && doc.date === fn.date && Math.abs(secs(doc.time) - secs(fn.time)) > 600 && source === 'offline') diffs.push('time');
        }
        NAME_FIELDS.forEach(function (k) {
          if (off && off._text && off[k]) doc[k] = off[k];
          else if (ai && off && ai[k] && off[k]) doc[k] = matchingName(ai[k], off[k]);
          else if (source === 'both') doc[k] = receiptName(doc[k] || off[k]);
        });
        if (!doc.currency && off && off.currency) doc.currency = off.currency;
        // v1.82: iki okumadan biri tutarın kuruşlarını kaybetmişse (tam sayı kısmı aynı) kuruşlu olan esas
        var oth = ai ? off : ai;
        if (oth && oth._text) ['ref', 'amount', 'currency', 'date', 'time', 'kind'].forEach(function (k) { if (oth[k]) doc[k] = oth[k]; });
        if (oth && !oth._text && oth.amount && doc.amount && /[.,]\d{1,2}$/.test(oth.amount) && !/[.,]\d{1,2}$/.test(doc.amount) && Math.trunc(amountNum(oth.amount) || 0) === Math.trunc(amountNum(doc.amount) || -1)) doc.amount = oth.amount;
        if (oth && !doc.ref && oth.ref) doc.ref = oth.ref;
        if (oth && !doc.amount && oth.amount) doc.amount = oth.amount;
        if (oth && !validDate(doc.date) && validDate(oth.date)) doc.date = oth.date;
        if (!doc.time && oth && oth.time) doc.time = oth.time;
        ['note', 'generated', 'from_account', 'to_account', 'kind'].forEach(function (k) { if ((!doc[k] || doc[k] === '-') && oth && oth[k] && oth[k] !== '-' && !(oth._partial && PARTIAL_SKIP.indexOf(k) >= 0)) doc[k] = oth[k]; });
        if ((off && off._amountUnclear) || (ai && off && !off._text && diffs.indexOf('amount') >= 0 && amountNum(ai.amount) && amountNum(off.amount))) {
          doc.amount = '';
          doc._amountUnclear = true;
          if (diffs.indexOf('amount') < 0) diffs.push('amount');
        }
        if (oth && oth.extra) doc.extra = Object.assign({}, oth.extra, doc.extra || {});
        if (doc.time) doc.time_src = 'doc';
        if (fn && !doc.time && fn.time && validDate(doc.date) && doc.date === fn.date) { doc.time = fn.time; doc.time_src = 'file'; }
        // alan alan: ok (iki okuma aynı) · diff (farklı) · ai (yalnız online) · off (yalnız offline)
        var checks = {};
        FIELDS.forEach(function (k) {
          var a = ai && ai[k], o = off && !(off._partial && PARTIAL_SKIP.indexOf(k) >= 0) && off[k];
          if (k === 'amount' && doc._amountUnclear) checks[k] = 'diff';
          else if (a && o) checks[k] = diffs.indexOf(k) >= 0 || !sameAny(k, a, o) ? 'diff' : 'ok';
          else if (a) checks[k] = 'ai'; else if (o || doc[k]) checks[k] = 'off';
        });
        diffs = FIELDS.filter(function (k) { return checks[k] === 'diff'; });
        if (ai && off) offRecord(ai, off);
        var aiDoc = ai ? Object.assign({}, ai) : null, offDoc = off ? Object.assign({}, off) : null;
        if (aiDoc) { delete aiDoc._conf; delete aiDoc._model; } if (offDoc) { delete offDoc._conf; delete offDoc._partial; delete offDoc._text; }
        return { doc: doc, source: source, diffs: diffs, checks: checks, aiDoc: aiDoc, offDoc: offDoc, model: ai && ai._model || '',
          aiError: aiR.e ? (aiR.e.pending ? 'wait' : aiR.e.skip ? 'skip' : aiR.e.key ? 'key' : aiR.e.net ? 'net' : 'fail') : '', verified: source === 'both' && !diffs.length && OFFQ_KEYS.concat(['kind']).every(function (k) { return checks[k] === 'ok'; }), canvas: null };
      });
      });
    };
    var lateOf = function (res) {
      return { checks: res.checks, diffs: res.diffs, aiDoc: res.aiDoc, offDoc: res.offDoc, model: res.model, aiError: res.aiError, verified: res.verified, source: res.source };
    };
    var raced = new Promise(function (resolve) {
      var aiR = null, off, aiIn = false, offIn = false, fin = false, grace = null, offFast = false;
      var finish = function () { if (fin) return; fin = true; clearTimeout(grace); resolve({ aiR: aiIn ? aiR : null, off: offIn ? off : undefined, offFast: offFast }); };
      var check = function () {
        if (aiIn && offIn) return finish();
        if (aiIn && aiR.d && !grace) grace = setTimeout(finish, OFF_GRACE);
      };
      aiP.then(function (r) { aiR = r; aiIn = true; check(); });
      // v1.89: çevrimdışı önce — çevrimdışı okuma kendi denetiminden geçtiyse ve geçmiş kıyaslamada çevrimiçiyle aynı kalitedeyse online beklenmez
      offP.then(function (o) { off = o; offIn = true; if (!aiIn && o && ro.offFirst && kindDir(o.kind) && offTrusted(o)) { offFast = true; return finish(); } check(); });
      waiting = {
        can: function () { return !fin && ((aiIn && !!aiR.d && !offIn) || (offIn && !!off && !aiIn)); },
        skip: function () { if (this.can()) finish(); }
      };
    });
    return raced.then(function (x) {
      clearInterval(ticker); waiting = null;
      var aiR = x.aiR || { e: { pending: true } }, offPending = x.off === undefined;
      return combine(aiR, offPending ? null : x.off).then(function (res) {
        if (x.offFast) res.offFirst = true;
        if (offPending) { res.pendingOff = true; res.late = offP.then(function (o) { return o ? combine(aiR, o).then(lateOf) : { offFailed: true }; }); }
        else if (!x.aiR) { res.pendingAi = true; res.late = aiP.then(function (r) { return r.d ? combine(r, x.off).then(lateOf) : null; }); }
        return res;
      });
    }).then(function (res) { return cvP.then(function (cv) { res.preview = cv ? cv.canvas : null; return res; }); });
  }
  var OFF_GRACE = 4000, waiting = null;
  function hasReceiptCore(d) {
    return !!d && !!kindDir(d.kind) && /^[A-Z0-9-]*\d{5,}[A-Z0-9-]*$/i.test(d.ref || '') &&
      amountNum(d.amount) > 0 && /^(USD|TRY|SYP|EUR)$/.test(d.currency || '') && validDate(d.date);
  }
  function limitedOcr(task, ms) {
    var timer;
    return Promise.race([
      Promise.resolve().then(task).catch(function () { return null; }),
      new Promise(function (resolve) { timer = setTimeout(function () { resolve(null); }, ms); })
    ]).finally(function () { clearTimeout(timer); });
  }
  function localScan(canvas, ro, fastModel) {
    if (ro.stopped) return Promise.resolve(null);
    var partial = {};
    var model = limitedOcr(function () { return viaYz(canvas); }, (ro.shared || fastModel) ? 3000 : 18000);
    var regionalOptions = Object.create(ro);
    var region = ocrAvailable() ? limitedOcr(function () {
      var run = ocrRegionQueue.then(function () {
        if (regionalOptions.stopped) return null;
        return viaOcr(canvas, function (text) {
          var d = parseText(text);
          if (!d.ref && !d.amount) return null;
          // Tam sayfayı İngilizce motorla okumak Arapça adlarda Latin harfli hatalar üretir.
          NAME_FIELDS.forEach(function (k) { d[k] = ''; });
          return d;
        }, partial, regionalOptions);
      });
      ocrRegionQueue = run.catch(function () {});
      return run;
    }, ro.shared ? 22000 : 26000) : Promise.resolve(null);
    return Promise.all([model, region]).then(function (r) {
      regionalOptions.stopped = true;
      var precise = r[1] || (Object.keys(partial).length ? partial : null);
      var best = mergeOff(r[0], precise);
      if (best) {
        if (!precise || !precise._amountVoted || (r[0] && amountNum(r[0].amount) && amountNum(r[0].amount) !== amountNum(precise.amount))) {
          best.amount = '';
          best._amountUnclear = true;
          delete best._amountVoted;
        }
        NAME_FIELDS.forEach(function (k) { best[k] = precise && precise[k] || ''; });
      }
      if (ro.stopped || hasReceiptCore(best) || (best && best._amountUnclear && best.ref)) return best;
      return limitedOcr(function () { return textOcr(canvas); }, ro.shared ? 2000 : 7000).then(function (text) {
        return mergeOff(best, text);
      });
    });
  }
  var ocrRegionQueue = Promise.resolve();
  // ---------- v1.89: çevrimdışı okuma kalitesi (çevrimiçiyle sürekli kıyaslama) ----------
  // Her dekontta iki okuma da bittiğinde ana alanlar karşılaştırılır; son 30 kıyaslama `localStorage.sc_offq` (bu cihaz).
  // Çevrimdışı okuma «güvenilir» = kendi denetiminden geçti (tutar > 0 ve Sham Cash biçiminde, işlem no, geçerli tarih, para birimi;
  // görüntüde tutar oylanmış) VE en az 3 kıyaslamada ana alanların her birinde ≥ %90 çevrimiçiyle aynı (kıyaslama yoksa önce çevrimiçi beklenir).
  // PDF metin katmanından okunan dekont her zaman güvenilir (birebir metin). Güvenilmezse eskisi gibi çevrimiçi beklenir.
  var OFFQ = 'sc_offq', OFFQ_KEYS = ['amount', 'ref', 'date', 'currency'], OFFQ_MIN = 3, OFFQ_RATE = 0.9;
  function offHist() { try { var a = JSON.parse(localStorage.getItem(OFFQ) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function offRecord(ai, off) {
    if (!ai || !off || off._partial || off._text) return; // metin katmanı zaten birebir; genel OCR (telefon, kısmi) ayrı sayılmaz
    var r = { t: Date.now() };
    OFFQ_KEYS.forEach(function (k) { if (ai[k] && off[k]) r[k] = same(k, ai[k], off[k]) ? 1 : 0; else if (ai[k] && !off[k]) r[k] = 0; });
    var key = String(ai.ref || '') + '|' + String(ai.amount || '');
    var h = offHist().filter(function (x) { return x.k !== key; }); r.k = key; h.push(r);
    try { localStorage.setItem(OFFQ, JSON.stringify(h.slice(-30))); } catch (e) {}
  }
  function offQuality() {
    var h = offHist(), out = { n: h.length, rate: {}, ok: true };
    OFFQ_KEYS.forEach(function (k) {
      var a = h.filter(function (x) { return x[k] === 0 || x[k] === 1; }), good = a.filter(function (x) { return x[k] === 1; }).length;
      out.rate[k] = a.length ? good / a.length : null;
      if (a.length < OFFQ_MIN || good / a.length < OFFQ_RATE) out.ok = false; // önce kıyaslama: en az 3 örnekte ≥ %90 aynı olmalı
    });
    return out;
  }
  var AMT_SC = /^\d{1,3}(,\d{3})*(\.\d{1,2})?$|^\d+(\.\d{1,2})?$/;
  function offSelfOk(o) {
    if (!o || o._partial) return false;
    var amt = String(o.amount || '').trim();
    if (!(amountNum(amt) > 0)) return false;
    if (!o._text && !o._amountVoted && !o._yz) return false; // görüntüden okunan tutar oylanmış (ya da yerel zekâ) olmalı
    if (!o._text && !AMT_SC.test(amt)) return false;
    if (!/\d{5,}/.test(String(o.ref || ''))) return false;
    if (!validDate(o.date)) return false;
    if (!/^(USD|TRY|SYP|EUR)$/.test(o.currency || '')) return false;
    return true;
  }
  function offTrusted(o) {
    if (localStorage.getItem('sc_off_first') === '0') return false; // kapatılabilir
    if (!offSelfOk(o)) return false;
    return !!o._text || offQuality().ok;
  }
  // v1.70: çevrimdışı yapay zekâ (masaüstü, Ayarlar → Çevrimdışı yapay zekâ): PaddleOCR PP-OCRv5 nokta vuruşlu rakamları ve Arapça adları
  // Tesseract'tan çok daha doğru okur (test: sham-goruntu.pdf'te işlem no, tarih, iki ad, tutar birebir). Hızlı algılama modeli kullanılır.
  function viaYz(canvas) {
    var Y = window.FCYZ;
    if (!Y || !Y.available || !Y.available()) return Promise.resolve(null);
    return Y.ready('ocr').then(function (ok) {
      if (!ok) return null;
      var profile = window.FC && window.FC.aiModels && window.FC.aiModels.document;
      var options = profile ? profile.offline.options(isDesk() ? 'electron' : 'android') : { quality: isDesk() ? 'kaliteli' : 'hizli' };
      options.langs = ['ar', 'en'];
      return Y.ocr(canvas, options).then(function (r) {
        var txt = (r && r.text) || '';
        if (!/TRANSACTION|SENDER|RECIPIENT|AMOUNT|المرسل|المبلغ/i.test(txt)) return null;
        var d = parseText(txt);
        // hesaplar maskeli ("************" + son 4 hane); yıldızlarla karışan hane varsa güvenilmez → boş (Tesseract'ın son-4 okuması kullanılır)
        ['from_account', 'to_account'].forEach(function (k) { var v = d[k] || '', m = /^\*{8,}(\d{4})$/.exec(v); d[k] = m ? '************' + m[1] : ''; });
        var g = /GENERATED[^\d]*(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})/i.exec(txt);
        if (g) d.generated = ('0' + g[1]).slice(-2) + '/' + ('0' + g[2]).slice(-2) + '/' + g[3];
        if (!d.note || /^[-–—~_.]+$/.test(d.note)) d.note = '-';
        d._yz = true;
        return d.ref || d.amount ? d : null;
      }, function () { return null; });
    }, function () { return null; });
  }
  // İki çevrimdışı okuma: yapay zekâ okuması esas; boş kalan alanlar ve geçerli son-4 hesaplar Tesseract'tan
  function mergeOff(y, t) {
    if (!y) return t || null;
    if (!t) return y;
    var out = Object.assign({}, y);
    if (y.ref && t.ref && y.ref !== t.ref) return y;
    FIELDS.forEach(function (k) { if (!out[k] && t[k]) out[k] = t[k]; });
    NAME_FIELDS.forEach(function (k) {
      if (y[k] && t[k]) out[k] = matchingName(y[k], t[k]);
    });
    if (t.extra) out.extra = Object.assign({}, t.extra, out.extra || {});
    ['from_account', 'to_account'].forEach(function (k) { if (/^\*{12}\d{4}$/.test(t[k] || '') && !t._partial) out[k] = t[k]; });
    if (t._conf) out._conf = t._conf;
    if (t._amountVoted && !t._partial && (!y.currency || !t.currency || t.currency === y.currency)) {
      out.amount = t._amountVoted;
      if (t.currency) out.currency = t.currency;
      out._amountVoted = t._amountVoted;
    }
    delete out._partial;
    return out;
  }
  function statusText(st) {
    var now = Date.now(), sec = function (a) { return Math.max(0, Math.round(((a.done || now) - a.t0) / 1000)); };
    var on = st.on.done ? (st.on.ok ? t('stOnOk', { s: sec(st.on) }) : t('stOnNo')) : t('stOn', { s: sec(st.on) });
    var off = st.off.done ? (st.off.ok ? t('stOffOk', { s: sec(st.off) }) : t('stOffNo')) : t('stOff', { s: sec(st.off) });
    return st.localOnly ? off : on + ' · ' + off;
  }
  function canSkip() { return !!(waiting && waiting.can()); }
  function skipWait() { if (waiting) waiting.skip(); }
  // Masaüstünde OCR motorları form açılınca önceden hazırlanır (ilk dekontta ~8 MB yükleme beklenmesin)
  function warm() { if (ocrAvailable()) ocrWorkers().catch(function () {}); }
  // Arkadan gelen okuma (online ya da offline) bitince forma yazılacak bilgi (yalnız okuma özeti; alanlara dokunulmaz)
  function late(v, x) {
    var info = v && v.sc_doc_info;
    if (!info || !x || !v.sc_doc_file || v.sc_doc_file.relPath !== x.file) return null;
    if (x.offFailed) return { sc_doc_info: Object.assign({}, info, { pendingOff: false, pendingAi: false }) };
    var p = { sc_doc_info: Object.assign({}, info, { source: x.source, checks: x.checks, aiDoc: x.aiDoc, offDoc: x.offDoc, aiError: x.aiError, pendingOff: false, pendingAi: false }) };
    try { var d = JSON.parse(v.sc_doc || '{}'); d.read_by = x.source + (x.model ? ':' + x.model : ''); p.sc_doc = JSON.stringify(d); } catch (e) {}
    return p;
  }
  // Telefonda (ya da masaüstü OCR'ı başarısızsa) genel okuyucunun Tesseract'ı: sayfa metni → "ETİKET değer" satırları
  function textOcr(canvas) {
    var FD = window.FalconDekont;
    if (!FD || !FD.ocr) return null;
    return Promise.resolve(FD.ocr(canvas)).then(function (txt) {
      if (!txt || !/TRANSACTION|SENDER|RECIPIENT|AMOUNT|المرسل|المبلغ/i.test(txt)) return null;
      var d = parseText(txt);
      NAME_FIELDS.forEach(function (k) { d[k] = ''; });
      ['from_account', 'to_account'].forEach(function (k) { d[k] = /\*{4,}\d{4}$/.test(d[k]) ? d[k] : ''; });
      if (d.note && /^[-–—~_.]+$/.test(d.note)) d.note = '-';
      d._partial = true;
      return d.ref || d.amount ? d : null;
    }, function () { return null; });
  }
  function secs(s) { var m = /(\d{2}):(\d{2}):(\d{2})/.exec(s || ''); return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] : 0; }
  // PDF'in yazı katmanı varsa (bazı sürümler): "ETİKET değer" satırlarından
  function readMoney(value) {
    var x = clean(latinDigits(value)).replace(/\b(?:USD|SYP|TRY|EUR|TL|S\.?P)\b|ل\.?\s*س\.?|لير[ةه]\s+سوري[ةه]|دولار(?:\s+أمريكي)?|[$₺€]/gi, '').trim();
    if (!/^\d+(?:[., ]\d+)*$/.test(x)) return '';
    if (x.includes(' ') && !/^\d{1,3}(?: \d{3})+(?:[.,]\d{1,2})?$/.test(x)) return '';
    x = x.replace(/ /g, ',');
    return amountNum(x) == null ? '' : x;
  }
  var RECEIPT_LABELS = [
    ['ref', 'TRANSACTION\\s+(?:NUMBER|NO\\.?|ID)|İŞLEM\\s+(?:NUMARASI|NO)|رقم\\s+(?:العملية|المعاملة)'],
    ['date', 'TRANSACTION\\s+DATE|TRANSACTION(?=\\s+[\\d٠-٩۰-۹])|İŞLEM\\s+TARİHİ|تاريخ\\s+(?:العملية|المعاملة)'],
    ['time', 'TRANSACTION\\s+TIME|İŞLEM\\s+SAATİ|وقت\\s+(?:العملية|المعاملة)'],
    ['from_account', 'SENDER\\s+ACCOUNT(?:\\s+(?:NUMBER|NO\\.?))?|GÖNDEREN\\s+HESABI|(?:رقم\\s+)?حساب\\s+المرسل'],
    ['to_account', 'RECIPIENT\\s+ACCOUNT(?:\\s+(?:NUMBER|NO\\.?))?|ALICI\\s+HESABI|(?:رقم\\s+)?حساب\\s+(?:المستلم|المتلقي|المرسل\\s+إليه)'],
    ['from_name', 'SENDER(?:\\s+NAME)?|GÖNDEREN(?:\\s+ADI)?|(?:اسم\\s+)?المرسل'],
    ['to_name', 'RECIPIENT(?:\\s+NAME)?|ALICI(?:\\s+ADI)?|(?:اسم\\s+)?(?:المستلم|المتلقي|المرسل\\s+إليه)'],
    ['amount', '(?:TRANSFER\\s+)?AMOUNT(?:\\s*\\((?:USD|SYP|TRY|EUR)\\))?|(?:İŞLEM\\s+)?TUTAR[Iİ]?|(?:قيمة\\s+)?المبلغ(?:\\s+المحول)?|مبلغ\\s+التحويل'],
    ['currency', 'CURRENCY|PARA\\s+BİRİMİ|العملة'],
    ['note', 'NOTE|NOT|ملاحظة|الملاحظات'],
    ['generated', 'GENERATED(?:\\s+BY)?|تاريخ\\s+الإنشاء'],
    ['kind', 'TRANSACTION(?:\\s+TYPE)?|İŞLEM\\s+TÜRÜ|نوع\\s+(?:العملية|المعاملة)|العملية|المعاملة']
  ].map(function (entry) {
    return { key: entry[0], row: new RegExp('^(' + entry[1] + ')(?:\\s*[:：]\\s*|\\s+|$)(.*)$', 'iu'),
      rtl: new RegExp('^(.+?)\\s+(' + entry[1] + ')\\s*[:：]?$', 'iu') };
  });
  function parseText(text) {
    var d = normDoc({}), lines = String(text || '').split(/\r?\n/).map(clean), pending = '', value = {};
    lines.forEach(function (line) {
      if (!line) return;
      var label, match;
      // Fontun Arapça tarih etiketini Farsça ي kod noktasına eşlediği PDF'ler.
      var labelLine = line.replace(/\u06cc/g, '\u064a');
      for (var i = 0; i < RECEIPT_LABELS.length; i++) {
        label = RECEIPT_LABELS[i]; match = label.row.exec(labelLine);
        if (match) { match[2] = line.slice(line.length - match[2].length); break; }
        var reversed = label.rtl.exec(labelLine);
        if (reversed && /[\u0600-\u06ff]/.test(reversed[2])) { match = [line, reversed[2], line.slice(0, reversed[1].length)]; break; }
      }
      if (match) {
        if (label.key === 'amount' && !value.currency) value.currency = curOf(match[1]);
        pending = match[2] ? '' : label.key;
        if (match[2] && !value[label.key]) value[label.key] = clean(match[2]);
      } else if (pending) {
        if (!KNOWN_LBL.test(line) && !EXTRA_LBL.test(line)) value[pending] = line;
        pending = '';
      } else if (!value.kind && kindDir(line) && line.split(/\s+/).length <= 3) value.kind = line;
    });
    d.kind = kindDir(value.kind) === 'in' ? 'RECEIVE' : kindDir(value.kind) === 'out' ? 'SEND' : '';
    d.ref = latinDigits(value.ref).replace(/\s/g, '').replace(/^[#:]+/, '');
    if (!/^[\p{L}\d][\p{L}\d-]*$/u.test(d.ref)) d.ref = '';
    var stamp = latinDigits(value.date), day = stamp.match(/(?:\d{4}[.\-/]\d{1,2}[.\-/]\d{1,2}|\d{1,2}[.\-/]\d{1,2}[.\-/]\d{4})/);
    if (day) {
      var chunks = day[0].split(/[.\-/]/);
      if (chunks[0].length === 4) chunks = [chunks[2], chunks[1], chunks[0]];
      var date = chunks[0].padStart(2, '0') + '/' + chunks[1].padStart(2, '0') + '/' + chunks[2];
      if (validDate(date)) d.date = date;
    }
    var tm = (latinDigits(value.time) + ' ' + stamp).match(/\b([01]?\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?\b/);
    if (tm) d.time = tm[1].padStart(2, '0') + ':' + tm[2] + (tm[3] ? ':' + tm[3] : '');
    NAME_FIELDS.forEach(function (k) { d[k] = receiptName(value[k]); });
    ['note', 'generated'].forEach(function (k) { d[k] = value[k] || d[k]; });
    ['from_account', 'to_account'].forEach(function (k) { d[k] = receiptAccount(value[k]); });
    d.amount = readMoney(value.amount);
    d.currency = curOf(value.currency) || curOf(value.amount);
    d.note = d.note || '-';
    var ex = extrasOf(lines); if (ex) d.extra = ex;
    return d;
  }
  // v1.82: bilinen etiketler dışındaki «ETİKET değer» satırları (ücret, komisyon, bakiye, referans …) — atılmaz
  var KNOWN_LBL = /^(TRANSACTION|SENDER|RECIPIENT|AMOUNT|NOTE|GENERATED|SHAM ?CASH|RECEIPT|TRANSFER RECEIPT)\b/i;
  var EXTRA_LBL = /^((?:FEES?|COMMISSION|CHARGES?|SERVICE FEE|TOTAL(?: AMOUNT)?|NET AMOUNT|BALANCE|AVAILABLE BALANCE|REFERENCE(?: NUMBER| NO)?|REF(?:ERENCE)? ?NO|STATUS|CHANNEL|SERVICE|PURPOSE|DESCRIPTION|EXCHANGE RATE|RATE|TAX|VAT|PHONE(?: NUMBER)?|MOBILE|BRANCH|AGENT|TERMINAL|OPERATION(?: NUMBER| ID)?|ORDER(?: NUMBER| ID)?|INVOICE(?: NUMBER)?))\s*[:：]?\s+(.+)$/i;
  function extrasOf(L) {
    var ex = {}, n = 0;
    (L || []).forEach(function (l) {
      if (!l || KNOWN_LBL.test(l)) return;
      var m = EXTRA_LBL.exec(l) || /^([A-Z][A-Z ]{2,28}[A-Z])\s*:\s*(\S.*)$/.exec(l);
      if (m && !ex[m[1].toUpperCase()]) { ex[m[1].toUpperCase().replace(/\s+/g, ' ')] = clean(m[2]); n++; }
    });
    return n ? ex : null;
  }

  // ---------- kasalar / kategoriler ----------
  function accounts() { return dbAll('SELECT id, name, currency_code, COALESCE(hidden,0) AS hidden FROM cash_accounts ORDER BY id'); }
  function categories() { return dbAll('SELECT key, name FROM cash_categories WHERE COALESCE(hidden,0) = 0 ORDER BY sort_order, id'); }
  function catLabel(c) { return c.name || (CATS[ui()] || CATS.tr)[c.key] || c.key; }
  function pickAccount(list, cur) {
    return setting('shamcash_acc_' + cur).then(function (v) {
      var vis = list.filter(function (a) { return !a.hidden; });
      var byId = vis.filter(function (a) { return String(a.id) === v && a.currency_code === cur; })[0];
      if (byId) return byId.id;
      var sc = vis.filter(function (a) { return a.currency_code === cur && /sham|شام/i.test(a.name || ''); })[0];
      if (sc) return sc.id;
      var c = vis.filter(function (a) { return a.currency_code === cur; })[0];
      return c ? c.id : null;
    });
  }
  function dupOf(ref) { return ref ? dbAll('SELECT id FROM cash_transactions WHERE sc_ref = ? AND sc_doc IS NOT NULL LIMIT 1', [ref]).then(function (r) { return r[0] ? r[0].id : null; }) : Promise.resolve(null); }

  // ---------- kaydetme ----------
  function receiptNote(note, comment) { return [clean(note), clean(comment)].filter(Boolean).join(' · '); }
  function saveItem(it) {
    // dekont kutusundan gelen dosya ancak kaydederken receipts'e (bayt bayt) kopyalanır
    if (!it.file.relPath && it.inbox && F().shamcash) {
      return Promise.resolve(F().shamcash.take(it.inbox)).then(unwrap).then(function (f) { it.file.relPath = f.relPath; it.file.mime = f.mime; it.file.originalName = f.originalName; return saveItem(it); });
    }
    var d = it.doc, payload = {
      account_id: Number(it.account_id), direction: it.direction, amount: amountNum(d.amount), date: toIso(d.date) || new Date().toISOString().slice(0, 10),
      person: it.person, category: it.category || 'other', description: clean(it.description) || null, note: receiptNote(it.note, it.comment) || null, add_to_cash: it.add_to_cash !== false,
      doc: Object.assign({}, d, { file_name: it.file.originalName || '', read_by: it.source + (it.model ? ':' + it.model : '') }),
      receipt: it.file.relPath ? { relPath: it.file.relPath, originalName: it.file.originalName, mime: it.file.mime } : null
    };
    delete payload.doc._conf; delete payload.doc._model;
    return call('importShamCashReceipt', payload).then(function (r) {
      if (it.add_to_cash !== false) setSetting('shamcash_acc_' + (d.currency || ''), String(it.account_id));
      setSetting('shamcash_cat_' + it.direction, it.category || 'other');
      if (it.inbox && F().shamcash) Promise.resolve(F().shamcash.done(it.inbox)).catch(function () {});
      if (!r.duplicate) rememberMarketRates(payload.date, true).catch(function () {});
      return r;
    });
  }


  // v1.67: elle girilen bir para kaydına (Kasa giriş / çıkış, İnfak, düzenli ödeme …) Sham Cash dekontu ekleme.
  // Dosya seçilir (receipts'e bayt bayt kopyalanmış olarak gelir), okunur; forma doldurulacak alanlar döner. Kaydı form yapar
  // (saveShamCash: sc_doc + sc_doc_file). { file, doc, source, diffs, verified, direction, other: {name, account}, account_id, accountName, dup }
  function pick(opts) {
    opts = opts || {};
    return (opts.file ? Promise.resolve([opts.file]) : pickFiles()).then(function (files) {
      var f = files && files[0];
      if (!f) return null;
      if (opts.onFile) try { opts.onFile(f); } catch (e) {}
      return bytesOf(f).then(function (u8) { return read(u8, f.mime, f.originalName, null, opts.onStep); }, function () { return { doc: normDoc({}), source: 'none', diffs: [] }; }).then(function (res) {
        var d = res.doc || normDoc({});
        return Promise.all([getMe(), dupOf(d.ref), accounts()]).then(function (r) {
          var me = r[0], dup = r[1], list = r[2];
          var dir = directionOf(me, d) || '', dirFrom = dir ? 'me' : '';
          var want = opts.direction === 'in' || opts.direction === 'out' ? opts.direction : '';
          var kd = kindDir(d.kind), conflict = false;
          if (!dir && kd) {
            dir = kd; dirFrom = 'kind';
            if ((!want || want === kd) && (res.verified || !(res.diffs || []).length)) {
              addMe(dir === 'out' ? d.from_name : d.to_name, dir === 'out' ? d.from_account : d.to_account).catch(function () {});
            }
          }
          conflict = !!(want && dir && want !== dir);
          if (!dir && want && res.source !== 'none') { // yön bulunamadı: formdaki yön esas, adımı öğren (sonraki dekontlar kendiliğinden)
            dir = want; dirFrom = 'form';
            addMe(dir === 'out' ? d.from_name : d.to_name, dir === 'out' ? d.from_account : d.to_account).catch(function () {});
          }
          var useDir = dir || want || 'out';
          var cur = d.currency || '';
          return Promise.all([cur ? pickAccount(list, cur) : Promise.resolve(null), useDir === 'out' ? payeeOf(d.to_name, d.to_account) : Promise.resolve(null)]).then(function (pr) {
            var accId = pr[0], payee = pr[1];
            var acc = list.filter(function (a) { return a.id === accId; })[0];
            var doc = Object.assign({}, d, { file_name: f.originalName || '', file_path: f.relPath, read_by: res.source + (res.model ? ':' + res.model : '') });
            delete doc._conf; delete doc._model;
            return {
              file: { relPath: f.relPath, originalName: f.originalName, mime: f.mime }, doc: doc, source: res.source, diffs: res.diffs || [], verified: !!res.verified,
              direction: useDir, dirKnown: !!dir, other: useDir === 'out' ? { name: d.to_name || '', account: d.to_account || '' } : { name: d.from_name || '', account: d.from_account || '' },
              amount: amountNum(d.amount), date: toIso(d.date) || '', currency: cur, account_id: acc ? acc.id : null, accountName: acc ? acc.name : '',
              accountIsSham: !!(acc && /sham|شام/i.test(acc.name || '')), dup: dup,
              checks: res.checks || {}, aiDoc: res.aiDoc || null, offDoc: res.offDoc || null, aiError: res.aiError || '', model: res.model || '',
              dirFrom: dirFrom, kindDir: kd, conflict: conflict, time: d.time || '', note: d.note && d.note !== '-' ? d.note : '', payee: payee,
              pendingOff: !!res.pendingOff, pendingAi: !!res.pendingAi, late: res.late ? res.late.then(function (x) { return x ? Object.assign(x, { file: f.relPath }) : null; }, function () { return null; }) : null
            };
          });
        });
      });
    });
  }

  function kindDir(k) {
    k = String(k || '').toUpperCase();
    if (/^(?:SEND|SENT|TRANSFER OUT|WITHDRAW|PAY|PAYMENT)\b|^(?:GÖNDER|ÇIKIŞ|إرسال|ارسال|تحويل صادر)/u.test(k)) return 'out';
    if (/^(?:RECEIVE|RECEIVED|DEPOSIT|TRANSFER IN)\b|^(?:GELEN|GİRİŞ|استلام|استقبال|إيداع|تحويل وارد)/u.test(k)) return 'in';
    return '';
  }
  // Kayıtlı Sham Cash alıcısı: hesabın son 4 hanesi ya da ad (boşluklar hariç) aynıysa
  function payeeOf(name, account) {
    var a = last4(account), n = nospace(name);
    if (!a && !n) return Promise.resolve(null);
    return dbAll('SELECT * FROM shamcash_payees ORDER BY use_count DESC, id').then(function (rows) {
      var byAcc = a ? rows.filter(function (r) { return last4(r.account_no) === a; }) : [];
      if (byAcc.length === 1) return byAcc[0];
      var byName = n ? (byAcc.length ? byAcc : rows).filter(function (r) { return nospace(r.name) === n; }) : [];
      return byName[0] || null;
    });
  }
  // Okuma sonucundan forma yazılacak alanlar (yalnız formda olan alanlar; kayıt kendiliğinden YAPILMAZ)
  function formPatch(r, v, doc) {
    v = v || {}; doc = doc || r.doc;
    var dir = r.formDir || r.direction, p = { pay_method: 'shamcash', sc_on: true, sc_doc: JSON.stringify(doc), sc_doc_file: r.file, sc_doc_ref: doc.ref || '' };
    if (doc.ref) p.sc_ref = doc.ref;
    var oName = dir === 'out' ? doc.to_name : doc.from_name, oAcc = dir === 'out' ? doc.to_account : doc.from_account;
    if (oName) p.sc_name = oName; if (oAcc) p.sc_account = oAcc;
    var am = amountNum(doc.amount); if ('amount' in v && am) p.amount = String(am);
    var dt = toIso(doc.date); if ('date' in v && dt) p.date = dt;
    if (r.form && (r.dirKnown || r.conflict)) p.direction = dir;
    if ('account_id' in v && r.account_id) p.account_id = r.account_id;
    var note = doc.note && doc.note !== '-' ? doc.note : '';
    if (note && !String(v.sc_note || '').trim()) p.sc_note = note;
    if (Array.isArray(v.people) && oName) {
      var ls = v.people.filter(function (x) { return String(x || '').trim(); });
      if (!ls.some(function (x) { return nospace(x) === nospace(oName); })) ls.push(oName);
      p.people = ls;
    }
    if (dir === 'out' && r.payee) { p.sc_payee_id = r.payee.id; p.sc_save_payee = false; if (r.payee.phone && !String(v.sc_phone || '').trim()) p.sc_phone = r.payee.phone; if (r.payee.qr_text) p.sc_qr_text = r.payee.qr_text; }
    p.sc_doc_info = { source: r.source, checks: r.checks || {}, aiDoc: r.aiDoc, offDoc: r.offDoc, aiError: r.aiError || '', dirFrom: r.dirFrom || '', conflict: !!r.conflict,
      kind: doc.kind || '', time: doc.time || '', note: note, direction: dir, pendingOff: !!r.pendingOff, pendingAi: !!r.pendingAi, accountName: r.accountName || '', currency: doc.currency || r.currency || '', payee: r.payee ? r.payee.name : '', chosen: (r.chosen || {}) };
    return p;
  }
  // Farklı okunan alanda kullanıcının seçimi: 'ai' ya da 'off' değeri dekonta ve forma yazılır
  function choose(v, k, which) {
    var info = v.sc_doc_info; if (!info) return null;
    var src = which === 'off' ? info.offDoc : info.aiDoc; if (!src || !src[k]) return null;
    var doc = {}; try { doc = JSON.parse(v.sc_doc || '{}'); } catch (e) { doc = {}; }
    doc[k] = src[k]; if (k === 'amount' && src.currency) doc.currency = src.currency;
    var chosen = Object.assign({}, info.chosen); chosen[k] = which;
    var r = { file: v.sc_doc_file, doc: doc, source: info.source, checks: info.checks, aiDoc: info.aiDoc, offDoc: info.offDoc, aiError: info.aiError, dirFrom: info.dirFrom,
      conflict: false, direction: v.direction || info.direction, formDir: v.direction || info.direction, form: false, accountName: info.accountName, currency: info.currency,
      payee: null, chosen: chosen };
    var p = formPatch(r, v, doc);
    delete p.account_id; delete p.people; delete p.sc_payee_id;
    if (k !== 'note') delete p.sc_note;
    p.sc_doc_info = Object.assign({}, info, { chosen: chosen, kind: doc.kind || info.kind, time: doc.time || info.time });
    return p;
  }
  function message(info) {
    if (!info) return { text: '', ok: false };
    var n = Object.keys(info.checks || {}).filter(function (k) { return info.checks[k] === 'diff' && !(info.chosen || {})[k]; }).length;
    if (info.source === 'ai' && info.pendingOff) return { text: t('mAiWait'), ok: true };
    if (info.source === 'offline' && info.pendingAi) return { text: t('mOffWait'), ok: false };
    if (info.source === 'both') return n ? { text: t('mDiff', { n: n }), ok: false } : { text: t('mBoth'), ok: true };
    if (info.source === 'ai') return { text: t('mAiOnly'), ok: false };
    if (info.source === 'offline') return { text: info.aiError === 'net' ? t('mOffNet') : info.aiError === 'skip' || info.aiError === 'key' ? t('mOffKey') : t('mOff'), ok: false };
    if (info.source === 'side') return { text: t('readSide'), ok: true };
    return { text: t('mNone'), ok: false };
  }
  // Okuma özeti tablosu: [{ k, label, value, st: ok|diff|ai|off, stText, choices? }]
  function rows(v) {
    var info = v && v.sc_doc_info; if (!info) return [];
    var doc = {}; try { doc = JSON.parse(v.sc_doc || '{}'); } catch (e) { doc = {}; }
    var dir = v.direction === 'in' || v.direction === 'out' ? v.direction : info.direction, ch = info.checks || {}, chosen = info.chosen || {};
    var nm = dir === 'out' ? 'to_name' : 'from_name', ac = dir === 'out' ? 'to_account' : 'from_account';
    var fmt = function (k, d) { if (!d) return ''; if (k === 'amount') return [d.amount, d.currency].filter(Boolean).join(' '); return d[k] || ''; };
    var list = [
      ['kind', doc.kind ? t('kindDir', { k: doc.kind, d: t(dir) }) : '', t('kind')],
      ['amount', fmt('amount', doc), t('amount')],
      ['account', info.accountName ? info.accountName + (info.currency ? ' (' + info.currency + ')' : '') : '', t('account')],
      ['date', doc.date || '', t('date')], ['time', doc.time || '', t('time')],
      [nm, doc[nm] || '', t('other_' + dir)], [ac, doc[ac] || '', t('other_acc_' + dir)],
      ['ref', doc.ref || '', t('ref')], ['note', doc.note && doc.note !== '-' ? doc.note : '', t('note')]
    ];
    // v1.82.1: okuma tablosunda dekonttaki her bilgi: öbür taraf (sizin adınız / hesabınız), oluşturma tarihi, başka alanlar
    var nm2 = dir === 'out' ? 'from_name' : 'to_name', ac2 = dir === 'out' ? 'from_account' : 'to_account';
    list.splice(7, 0, [nm2, doc[nm2] || '', t(nm2)], [ac2, doc[ac2] || '', t(ac2)]);
    if (!list.some(function (x) { return x[0] === 'generated'; })) list.push(['generated', doc.generated || '', t('generated')]);
    if (doc.extra && typeof doc.extra === 'object' && !list.some(function (x) { return /^x:/.test(x[0]); })) Object.keys(doc.extra).forEach(function (k) { list.push(['x:' + k, doc.extra[k], k]); });
    var shown = list.map(function (x) { return x[0]; }).concat(['currency']);
    FIELDS.forEach(function (k) { if (ch[k] === 'diff' && shown.indexOf(k) < 0) list.push([k, doc[k] || '', t(k)]); });
    var out = [];
    list.forEach(function (x) {
      var k = x[0]; if (!x[1]) return;
      var st = k === 'amount' ? (ch.amount === 'diff' || ch.currency === 'diff' ? 'diff' : ch.amount || '') : ch[k] || '';
      var row = { k: k, label: x[2], value: x[1], st: st || 'none', stText: st === 'ok' ? '✓ ' + t('sOk') : st === 'ai' ? t('sAi') : st === 'off' ? t('sOff') : '' };
      if (k === 'account' && info.payee && dir === 'out') row.stText = t('payeeHit', { n: info.payee });
      if (st === 'diff' && info.aiDoc && info.offDoc) {
        var ck = k === 'amount' && ch.amount !== 'diff' ? 'currency' : k;
        row.choices = [{ which: 'ai', label: t('pickOn') + ': ' + fmt(k, info.aiDoc), on: chosen[ck] !== 'off' }, { which: 'off', label: t('pickOff') + ': ' + fmt(k, info.offDoc), on: chosen[ck] === 'off' }];
        row.key = ck;
        if (chosen[ck]) row.st = 'ok';
      }
      out.push(row);
    });
    return out;
  }
  // Kullanıcı dekont eklendikten sonra Tür'ü değiştirirse karşı taraf (ad / hesap / kişi) dekonttan yeniden alınır;
  // yön dekont türünden ya da formdan geldiyse kullanıcının seçimiyle «benim adım» öğrenilir.
  function redirect(v) {
    var info = v && v.sc_doc_info, dir = v && v.direction;
    if (!info || (dir !== 'in' && dir !== 'out') || dir === info.direction) return null;
    var doc = {}; try { doc = JSON.parse(v.sc_doc || '{}'); } catch (e) { return null; }
    var oldName = info.direction === 'out' ? doc.to_name : doc.from_name, nm = dir === 'out' ? doc.to_name : doc.from_name, ac = dir === 'out' ? doc.to_account : doc.from_account;
    var p = { sc_name: nm || '', sc_account: ac || '' };
    if (Array.isArray(v.people)) {
      var ls = v.people.filter(function (x) { return String(x || '').trim() && (!oldName || nospace(x) !== nospace(oldName)); });
      if (nm && !ls.some(function (x) { return nospace(x) === nospace(nm); })) ls.push(nm);
      p.people = ls.length ? ls : [''];
    }
    if (dir === 'in') { p.sc_payee_id = null; }
    if (info.dirFrom !== 'me') addMe(dir === 'out' ? doc.from_name : doc.to_name, dir === 'out' ? doc.from_account : doc.to_account).catch(function () {});
    p.sc_doc_info = Object.assign({}, info, { direction: dir, conflict: false, dirFrom: 'user', payee: dir === 'out' ? info.payee : '' });
    return p;
  }
  function conflictText(info) { return info && info.conflict ? t('conflict', { k: info.kind, d: t(info.direction) }) : ''; }
  function markForm(root, v) {
    var info = v && v.sc_doc_info; if (!root || !info) return;
    var ch = info.checks || {}, chosen = info.chosen || {}, open = function (k) { return ch[k] === 'diff' && !chosen[k]; };
    var bad = [];
    if (open('amount') || open('currency')) bad.push(v.amount);
    if (open('date')) bad.push(v.date);
    if (open('ref')) bad.push(v.sc_ref);
    var dir = v.direction === 'in' || v.direction === 'out' ? v.direction : info.direction, oth = dir === 'out' ? 'to_' : 'from_';
    if (open(oth + 'name')) bad.push(v.sc_name);
    if (open(oth + 'account')) bad.push(v.sc_account);
    var vals = [v.amount, v.date, v.sc_name, v.sc_account, v.sc_ref, info.note ? v.sc_note : '', info.accountName ? clean(info.accountName + ' (' + info.currency + ')') : '']
      .concat(Array.isArray(v.people) ? v.people : []).filter(function (x) { return bad.indexOf(x) < 0; });
    mark(root, vals, bad);
  }
  // «Fişten oku» için: dosya Sham Cash dekontu mu? (ad, PDF yazısı ya da hızlı sayfa okuması)
  function detect(file) {
    if (/sham[\s_\-]?cash/i.test(file && file.originalName || '')) return Promise.resolve(true);
    return bytesOf(file).then(function (u8) {
      return toCanvas(u8, mimeOf(file.originalName, file.mime), function (txt) {
        return /sham[\s_-]*cash|شام\s*كاش/i.test(txt || '');
      }).then(function (cv) {
        if (cv.exact) return true;
        if (cv.text) return /SHAM\s?CASH|TRANSACTION\s+NUMBER|RECIPIENT\s+ACCOUNT/i.test(cv.text);
        var small = document.createElement('canvas'), k = Math.min(1, 1100 / cv.canvas.width);
        small.width = Math.round(cv.canvas.width * k); small.height = Math.round(cv.canvas.height * k);
        small.getContext('2d').drawImage(cv.canvas, 0, 0, small.width, small.height);
        var rx = /SHAM\s?CASH|SHOM\s?CASH|TRANSACTION\s+NUMBER|RECIPIENT\s+(NAME|ACCOUNT)|SENDER\s+ACCOUNT/i;
        if (ocrAvailable()) return ocrWorkers().then(function (W) { return W.eng.setParameters({ tessedit_pageseg_mode: '3', tessedit_char_whitelist: '' }).then(function () { return W.eng.recognize(small); }); }).then(function (x) { return rx.test(x.data.text || ''); }, function () { return false; });
        var FD = window.FalconDekont;
        return FD && FD.ocr ? Promise.resolve(FD.ocr(cv.canvas)).then(function (tx) { return rx.test(tx || ''); }, function () { return false; }) : false;
      });
    }).catch(function () { return false; });
  }
  // Sürükle-bırak: dosya orijinal haliyle (bayt bayt) dekontlara kaydedilir
  function fromDrop(fileObj) {
    var fr = F().files || {};
    if (!fileObj || !/\.(pdf|jpe?g|png)$/i.test(fileObj.name || '') && !/pdf|jpeg|png/.test(fileObj.type || '')) return Promise.reject(new Error('type'));
    if (!fr.saveReceipt) return Promise.reject(new Error('save'));
    return fileObj.arrayBuffer().then(function (b) { return Promise.resolve(fr.saveReceipt(new Uint8Array(b), fileObj.name)); }).then(unwrap);
  }
  // Doldurulan alanları formda vurgula (kullanıcı değiştirince söner)
  function mark(root, vals, bad) {
    if (!root) return;
    var set = {}; (vals || []).forEach(function (x) { if (x != null && String(x).trim()) set[String(x).trim()] = 1; });
    var badSet = {}; (bad || []).forEach(function (x) { if (x != null && String(x).trim()) badSet[String(x).trim()] = 1; });
    Array.prototype.forEach.call(root.querySelectorAll('input:not([type=checkbox]):not([type=file]),select,textarea'), function (e) {
      var val = String(e.value || '').trim(), sel = e.tagName === 'SELECT' && e.selectedIndex >= 0 ? clean(e.options[e.selectedIndex].textContent) : '';
      e.classList.remove('sc-filled', 'sc-diff');
      if (!val) return;
      if (badSet[val]) e.classList.add('sc-diff'); else if (set[val] || (sel && set[sel])) e.classList.add('sc-filled');
      if (!e.__scMark) { e.__scMark = 1; e.addEventListener('input', function () { e.classList.remove('sc-filled', 'sc-diff'); }); }
    });
  }
  (function () {
    try {
      var st = document.createElement('style');
      st.textContent = '.sc-filled{outline:2px solid rgba(34,197,94,.75)!important;outline-offset:1px;background-color:rgba(34,197,94,.08)!important}' +
        '.sc-diff{outline:2px solid rgba(245,158,11,.9)!important;outline-offset:1px;background-color:rgba(245,158,11,.10)!important}' +
        '.sc-drop-on{outline:3px dashed #22c55e!important;outline-offset:-6px}' +
        '.sc-read{border:1px solid rgba(34,197,94,.35);border-radius:10px;padding:8px 10px;margin:6px 0;display:grid;gap:6px}' +
        '.sc-read .sc-msg{font-weight:600}.sc-read .sc-msg.ok{color:#22c55e}.sc-read .sc-msg.warn{color:#f59e0b}' +
        '.sc-read table{width:100%;border-collapse:collapse;font-size:12.5px}.sc-read td{padding:3px 6px;border-top:1px solid rgba(127,127,127,.18);vertical-align:middle}' +
        '.sc-read td.k{opacity:.7;white-space:nowrap}.sc-read td.s{white-space:nowrap;text-align:end}.sc-read .st-ok{color:#22c55e}.sc-read .st-diff{color:#f59e0b;font-weight:600}' +
        '.sc-read .st-ai,.sc-read .st-off{opacity:.65}.sc-read .chs{display:inline-flex;gap:4px;flex-wrap:wrap}.sc-read .chs button{font-size:11.5px;padding:2px 8px}' +
        '.sc-read .chs button.on{outline:2px solid #22c55e}.sc-read .sc-hint{opacity:.75;font-size:12px}';
      (document.head || document.documentElement).appendChild(st);
    } catch (e) {}
  })();

  // ---------- dosya alma ----------
  function bytesOf(file) {
    var fr = F().files || {};
    if (fr.read) return Promise.resolve(fr.read(file.relPath)).then(unwrap).then(function (b) { return b instanceof Uint8Array ? b : new Uint8Array(b); });
    var url = (F().fileBase || 'falcon://files/') + String(file.relPath).split('/').map(encodeURIComponent).join('/');
    return fetch(url).then(function (r) { if (!r.ok) throw new Error('read'); return r.arrayBuffer(); }).then(function (b) { return new Uint8Array(b); });
  }
  function pickFiles() {
    var fr = F().files || {};
    if (!fr.import) return Promise.resolve([]);
    return Promise.resolve(fr.import('receipt', true)).then(unwrap).then(function (a) { return a || []; });
  }

  // ---------- görünüm ----------
  function el(tag, a, kids) {
    var e = document.createElement(tag);
    for (var k in (a || {})) { var v = a[k]; if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v); else if (k === 'value') e.value = v; else e.setAttribute(k, v === true ? '' : v); }
    (kids || []).forEach(function (c) { if (c != null) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function css() {
    if (document.getElementById('shamcash-falcon-css')) return;
    var s = document.createElement('style'); s.id = 'shamcash-falcon-css';
    // v1.88: dekont kutusunda (Sham Cash ayrıntıları) uzun hesap / işlem numarası «Kopyala» düğmesinin altına girmez: değer satır kırar;
    // dar ekranda (telefon) etiket + Kopyala üstte, değer altta tam genişlikte
    s.textContent = '.sc-row .sc-val{min-width:0;overflow-wrap:anywhere;word-break:break-word}.sc-row>.btn{justify-self:end;white-space:nowrap}' +
      '@media(max-width:560px){.sc-row{grid-template-columns:minmax(0,1fr) auto!important;row-gap:4px}.sc-row>.muted{grid-column:1;grid-row:1;align-self:center}' +
      '.sc-row>.sc-val{grid-column:1/-1;grid-row:2;font-variant-numeric:tabular-nums}.sc-row>.btn{grid-column:2;grid-row:1}}' +
      '.scd-top{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px}.scd-drop{flex:1;min-width:220px;border:2px dashed var(--border,#3a4458);border-radius:12px;padding:12px;opacity:.85;font-size:13px;text-align:center}' +
      '.scd-drop.over{border-color:#0ea5e9;background:#0ea5e914}.scd-list{display:flex;flex-direction:column;gap:12px}' +
      '.scd-card{display:grid;grid-template-columns:minmax(180px,300px) 1fr;gap:14px;border:1px solid var(--border,#ffffff1f);border-radius:14px;padding:12px}' +
      '@media(max-width:720px){.scd-card{grid-template-columns:minmax(0,1fr);overflow-wrap:anywhere}}.scd-pv{background:#fff;border-radius:10px;overflow:hidden;cursor:zoom-in;align-self:start}.scd-pv img{width:100%;display:block}' +
      '.scd-st{font-weight:600;margin-bottom:6px}.scd-st.ok{color:#22c55e}.scd-st.warn{color:#f59e0b}.scd-st.err{color:#ef4444}' +
      '.scd-g{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px 10px}.scd-g label{display:flex;flex-direction:column;gap:2px;font-size:12px}.scd-g label span{opacity:.7}' +
      '.scd-g input,.scd-g textarea,.scd-g select{width:100%}.scd-g .wide{grid-column:1/-1}.scd-g .diff input{outline:2px solid #f59e0b}.scd-h{font-weight:700;margin:10px 0 4px;font-size:13px}' +
      '.scd-hint{font-size:12px;opacity:.7;margin-bottom:6px}.scd-seg{display:inline-flex;gap:4px;padding:3px;border:1px solid var(--border,#3a4458);border-radius:9px}' +
      '.scd-seg button{border:0;background:none;color:inherit;padding:5px 12px;border-radius:6px;cursor:pointer;font-weight:600}.scd-seg button.on{background:#0ea5e933;color:#38bdf8}' +
      '.scd-me{font-size:12px;margin-top:4px}.scd-ask{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:4px 0}.scd-act{display:flex;gap:8px;justify-content:flex-end;margin-top:10px;flex-wrap:wrap}' +
      '.scd-confirm{display:flex;align-items:center;gap:10px;margin-top:12px;padding:10px;border:1px solid var(--border,#ffffff1f);border-radius:10px}.scd-confirm input{width:20px;height:20px;flex:none}.scd-done{opacity:.75}.scd-meb{margin-top:12px;border-top:1px solid var(--border,#ffffff1f);padding-top:8px}.scd-meb textarea{width:100%;min-height:60px}' +
      '.scd-toast{position:fixed;inset-inline-end:18px;bottom:18px;z-index:99999;background:#0f172a;color:#fff;border:1px solid #0ea5e9;border-radius:12px;padding:10px 14px;box-shadow:0 8px 30px #0006;display:flex;gap:10px;align-items:center;font-size:14px}' +
      '.sc-doc{border:1px solid var(--border,#ffffff1f);border-radius:10px;padding:8px 10px;margin:6px 0}.sc-doc-h{display:flex;gap:8px;align-items:center;font-weight:700;margin-bottom:4px;flex-wrap:wrap}' +
      '.sc-doc-h .btn{margin-inline-start:auto}.sc-note-ed{display:flex;gap:6px;flex:1}.sc-note-ed input{flex:1}.sc-note-row{align-items:center}.sc-doc-wrap .sc-val{word-break:normal;overflow-wrap:anywhere}.sc-doc .sc-val[dir=ltr]{white-space:nowrap}';
    document.head.appendChild(s);
  }
  function toast(msg, act) {
    css();
    var old = document.querySelector('.scd-toast'); if (old) old.remove();
    var tEl = el('div', { class: 'scd-toast', dir: document.documentElement.dir || 'ltr' }, [el('span', { text: msg }), act ? el('button', { type: 'button', class: 'btn small primary', text: act.label, onclick: function () { tEl.remove(); act.fn(); } }) : null,
      el('button', { type: 'button', class: 'icon-btn', text: '✕', onclick: function () { tEl.remove(); } })]);
    document.body.appendChild(tEl);
    setTimeout(function () { if (tEl.parentNode) tEl.remove(); }, act ? 20000 : 7000);
  }

  var current = null; // açık pencere
  function validMarketSnapshot(data, date) {
    return data && data.date === date && ['TRY', 'SYP'].every(function (code) {
      var quote = data.rates && data.rates[code];
      return quote && Number.isFinite(quote.buy) && Number.isFinite(quote.sell) && quote.buy > 0 && quote.sell >= quote.buy;
    });
  }

  async function rememberMarketRates(date, allowFetch) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
    var key = 'shamcash_market_day:' + date;
    var local = await setting(key);
    try {
      var saved = JSON.parse(local);
      if (validMarketSnapshot(saved, date)) return saved;
    } catch (e) {}
    if (!allowFetch || !F().rates || !F().rates.fetchOnline) return null;
    var result = unwrap(await F().rates.fetchOnline(date));
    if (!validMarketSnapshot(result, date) || !/^(sp-today\.com|sp\.today)$/.test(result.source)) return null;
    var snapshot = { date: date, rates: { TRY: result.rates.TRY, SYP: result.rates.SYP }, source: result.source };
    await F().settings.set(key, JSON.stringify(snapshot));
    return snapshot;
  }

  function openRateAgenda() {
    var date = el('input', { type: 'date', 'aria-label': t('date') });
    date.value = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Damascus' }).format(new Date());
    var summary = el('div', { class: 'scd-st', role: 'status' });
    var days = el('div', { class: 'scd-list' });
    var fetch = el('button', { type: 'button', class: 'btn primary', text: t('rateFetch') });
    var token = 0;
    async function show(allowFetch) {
      var selected = date.value, request = ++token;
      fetch.disabled = !selected || allowFetch;
      summary.textContent = allowFetch ? t('rateLoading') : '';
      var value = await rememberMarketRates(selected, allowFetch).catch(function () { return null; });
      if (request !== token) return;
      fetch.disabled = !selected;
      summary.textContent = value ? ['TRY', 'SYP'].map(function (code) {
        var q = value.rates[code];
        return '1 USD = ' + q.buy + ' / ' + q.sell + ' ' + code;
      }).join(' · ') + (value.source ? ' · ' + value.source : '') : t('rateMissing');
    }
    date.onchange = function () { show(false); };
    fetch.onclick = function () { show(true); };
    var bd = el('div', { class: 'modal-backdrop scd-modal' });
    var close = function () { bd.remove(); document.removeEventListener('keydown', onKey, true); };
    var onKey = function (e) { if (e.key === 'Escape') { e.stopImmediatePropagation(); close(); } };
    bd.appendChild(el('div', { class: 'modal' }, [
      el('div', { class: 'modal-header' }, [el('h2', { text: t('rateAgenda') }), el('button', { type: 'button', class: 'icon-btn', text: '✕', onclick: close })]),
      el('div', { class: 'modal-body' }, [el('div', { class: 'scd-top' }, [date, fetch]), summary, days])
    ]));
    bd.addEventListener('mousedown', function (e) { if (e.target === bd) close(); });
    document.addEventListener('keydown', onKey, true);
    document.body.appendChild(bd);
    dbAll("SELECT date, SUM(CASE WHEN direction='in' THEN 1 ELSE 0 END) AS ins, SUM(CASE WHEN direction='out' THEN 1 ELSE 0 END) AS outs FROM cash_transactions GROUP BY date ORDER BY date DESC LIMIT 60").then(function (rows) {
      rows.forEach(function (row) {
        var label = row.date + ' · ' + t('rateIn') + ' ' + row.ins + ' · ' + t('rateOut') + ' ' + row.outs;
        days.appendChild(el('button', { type: 'button', class: 'btn', text: label, onclick: function () { date.value = row.date; show(false); } }));
      });
    });
    show(false);
  }

  function createReviewQueue(show, progress) {
    var pending = [], active = false;
    var counts = { total: 0, saved: 0, duplicate: 0, later: 0, cancelled: 0 };
    function next() {
      if (active) { progress(counts, true); return; }
      if (!pending.length) { progress(counts, false); return; }
      active = true;
      progress(counts, true);
      show(pending.shift(), function (outcome) {
        counts[outcome]++;
        active = false;
        next();
      });
    }
    return function (items) {
      counts.total += items.length;
      pending.push.apply(pending, items);
      next();
    };
  }

  function open(opts) {
    opts = opts || {};
    css();
    if (current) { if (opts.onClose) current.onClose = opts.onClose; if (opts.items) current.addItems(opts.items); return current; }
    var refresh = opts.refresh || window.__falconScRefresh || window.__falconLanRefresh;
    var list = el('div', { class: 'scd-list' });
    var bd = el('div', { class: 'modal-backdrop scd-modal' });
    var close = function () { if (stopActive) stopActive(); bd.remove(); document.removeEventListener('keydown', onKey, true); var afterClose = current.onClose; current = null; if (afterClose) afterClose(); if (refresh) try { refresh(); } catch (e) {} };
    var onKey = function (e) { if (e.key === 'Escape') { var all = document.querySelectorAll('.modal-backdrop'); if (all[all.length - 1] === bd) { e.stopPropagation(); close(); } } };
    document.addEventListener('keydown', onKey, true);

    var stopActive, displayed = new Set();
    var status = el('div', { class: 'scd-st', role: 'status' });
    var enqueue = createReviewQueue(function (src, complete) {
      if (!bd.isConnected) return;
      var node;
      function advance(outcome) {
        node.remove();
        if (bd.isConnected) complete(outcome);
      }
      var item = Object.assign({}, src, {
        review: true,
        onSaved: function (r) {
          if (src.onSaved) src.onSaved(r);
          advance(r.duplicate ? 'duplicate' : 'saved');
        },
        onDismiss: function () {
          if (src.onDismiss) src.onDismiss();
          advance('later');
        },
        onCancel: src.onCancel ? function () {
          if (src.onCancel() === false) return false;
          advance('cancelled');
          return true;
        } : null
      });
      node = card(item, refresh);
      stopActive = node.stopReading;
      list.appendChild(node);
    }, function (counts, active) {
      var index = counts.saved + counts.duplicate + counts.later + counts.cancelled + 1;
      status.textContent = !counts.total ? '' : active ? t('batchProgress', { n: index, total: counts.total }) : t('batchDone', counts);
    });
    function addItems(items) {
      if (!bd.isConnected) return;
      enqueue(items.filter(function (src) {
        if (!src.inbox) return true;
        if (displayed.has(src.inbox)) return false;
        displayed.add(src.inbox);
        return true;
      }));
    }
    var drop = el('div', { class: 'scd-drop', text: t('drop') });
    var onFiles = async function (files) {
      var items = [];
      for (var f of Array.from(files)) {
        var mime = mimeOf(f.name, f.type);
        if (!mime) { toast(t('pdfOnly')); continue; }
        try {
          var u8 = new Uint8Array(await f.arrayBuffer());
          var name = unwrap(await F().shamcash.put(f.name, u8));
          var item = inboxItem(name, { originalName: f.name, mime: mime }, u8);
          seen[name] = 1;
          inboxReview[name] = item;
          items.push(item);
        } catch (e) { toast(t('fileErr')); }
      }
      addItems(items);
    };
    drop.addEventListener('dragover', function (e) { e.preventDefault(); drop.classList.add('over'); });
    drop.addEventListener('dragleave', function () { drop.classList.remove('over'); });
    drop.addEventListener('drop', function (e) { e.preventDefault(); drop.classList.remove('over'); onFiles(e.dataTransfer.files); });
    var top = el('div', { class: 'scd-top' }, [
      el('button', { type: 'button', class: 'btn primary', text: t('pick'), onclick: function () { pickFiles().then(function (fs) { addItems(fs.map(function (f) { return { file: f }; })); }).catch(function () { toast(t('fileErr')); }); } }),
      F().shamcash ? el('button', { type: 'button', class: 'btn', title: t('inboxTip'), text: t('inbox'), onclick: function () { F().shamcash.openInbox(); } }) : null,
      el('button', { type: 'button', class: 'btn', text: t('rateAgenda'), onclick: openRateAgenda }),
      window.FalconPaylas ? el('button', { type: 'button', class: 'btn', text: t('sharedReview'), onclick: function () { window.FalconPaylas.openPending(); } }) : null,
      isDesk() && F().shamcash && F().shamcash.put ? drop : null
    ]);
    var meBox = el('textarea', { dir: 'auto' });
    getMe().then(function (me) { meBox.value = me.names.concat(me.accounts).join('\n'); });
    var meb = el('details', { class: 'scd-meb' }, [el('summary', { text: t('me') }), el('div', { class: 'scd-hint', text: t('meHint') }), meBox,
      el('div', { class: 'scd-act' }, [el('button', { type: 'button', class: 'btn small', text: t('meSave'), onclick: function () {
        var lines = meBox.value.split('\n').map(clean).filter(Boolean);
        saveMe({ names: lines.filter(function (l) { return !/^\**\d{4}$/.test(l.replace(/\s/g, '')); }), accounts: lines.map(function (l) { return /^\**\d{4,}$/.test(l.replace(/\s/g, '')) ? last4(l) : ''; }).filter(Boolean) }).then(function () { toast(t('saved')); });
      } })])]);
    var box = el('div', { class: 'modal xwide', dir: document.documentElement.dir || 'ltr' }, [
      el('div', { class: 'modal-header' }, [el('h2', {}, [el('span', { class: 'sc-logo', text: 'Sham Cash' }), ' ', t('title')]), el('button', { type: 'button', class: 'icon-btn', text: '✕', onclick: close })]),
      el('div', { class: 'modal-body' }, [top, status, list, meb]),
      el('div', { class: 'modal-footer' }, [el('button', { type: 'button', class: 'btn', text: t('close'), onclick: close })])
    ]);
    bd.appendChild(box);
    bd.addEventListener('mousedown', function (e) { if (e.target === bd) close(); });
    document.body.appendChild(bd);
    current = { addItems: addItems, close: close, onClose: opts.onClose };
    addItems(Object.values(inboxReview).concat(opts.items || []));
    return current;
  }

  // Tek dekont kartı. src: { file: {relPath, originalName, mime, side}, bytes?, inbox?, result? }
  function card(src, refresh) {
    var readStarted = Date.now();
    var file = src.file || {}, st = el('div', { class: 'scd-st', text: t('reading') }), pv = el('div', { class: 'scd-pv', title: t('openOriginal') });
    var body = el('div'), c = el('div', { class: 'scd-card' }, [pv, el('div', {}, [el('div', { class: 'muted', text: file.originalName || '' }), st, body])]);
    pv.addEventListener('click', function () { if (file.relPath && F().files && F().files.open) F().files.open(file.relPath); });
    var later = function () { if (stopReading) stopReading(); c.remove(); if (src.onDismiss) src.onDismiss(); };
    var cancelPermanent = function () {
      if (!src.onCancel || src.onCancel() === false) return;
      if (stopReading) stopReading();
      c.remove();
    };
    var cancelButton = function () {
      return src.onCancel ? el('button', { type: 'button', class: 'btn', text: t('batchCancel'), onclick: cancelPermanent }) : null;
    };
    var manual, stopReading, controls = el('div', { class: 'scd-act' });
    if (src.shared) {
      manual = new Promise(function (resolve) {
        c.stopReading = stopReading = resolve;
        controls.appendChild(el('button', { type: 'button', class: 'btn', text: t('manual'), onclick: function () { resolve(); } }));
      });
      controls.appendChild(el('button', { type: 'button', class: 'btn', text: t('batchLater'), onclick: later }));
      var cancelRead = cancelButton(); if (cancelRead) controls.appendChild(cancelRead);
      body.appendChild(controls);
    }
    var bytesP = src.loadBytes ? Promise.resolve().then(src.loadBytes) : src.bytes ? Promise.resolve(src.bytes) : bytesOf(file);
    var resultP = bytesP.then(function (u8) {
      if (!c.isConnected) return null;
      if (src.result) return src.result;
      if (src.readResult) return src.readResult(u8, file.mime, file.originalName, manual);
      return read(u8, file.mime, file.originalName, file.side, null, src.shared || src.inbox ? { localOnly: true } : undefined);
    });
    Promise.all([bytesP, accounts(), categories(), getMe(), resultP]).then(function (r) {
      if (!c.isConnected) return;
      var u8 = r[0], accs = r[1], cats = r[2], me = r[3], res = r[4];
      var appendPreview = function (cv) { if (cv && pv.isConnected) pv.appendChild(el('img', { src: cv.toDataURL('image/jpeg', 0.85), alt: '' })); };
      if (res.preview) appendPreview(res.preview);
      else if ((src.shared && src.result) || (res.offFirst && mimeOf(file.originalName, file.mime) === 'application/pdf')) {
        toCanvas(u8, mimeOf(file.originalName, file.mime)).then(function (cv) { appendPreview(cv.canvas); }).catch(function () {});
      }
      return dupOf(res.doc.ref).then(function (dup) { if (c.isConnected) { controls.remove(); form(res, accs, cats, me, dup, u8); } });
    }).catch(function (e) { controls.remove(); st.className = 'scd-st err'; st.textContent = t('fileErr') + (e && e.message ? ' (' + e.message + ')' : '');
      if (src.review) body.appendChild(el('button', { type: 'button', class: 'btn', text: t('batchLater'), onclick: later }));
      var cancelError = cancelButton(); if (cancelError) body.appendChild(cancelError);
    });

    function form(res, accs, cats, me, dup, u8) {
      var d = Object.assign({}, res.doc);
      var checkedParties = el('input', { type: 'checkbox' });
      var SRC = { side: ['ok', 'readSide'], both: res.diffs.length ? ['warn', 'readDiff'] : ['ok', 'readBoth'], ai: ['ok', 'readAi'], offline: ['warn', 'readOff'], none: ['err', 'readNone'] }[res.source];
      st.className = 'scd-st ' + SRC[0]; st.textContent = t(SRC[1]) + (res.source === 'offline' && res.aiError && res.aiError !== 'fail' ? ' · ' + t('readNoAi') : '');
      if (dup) { st.className = 'scd-st warn'; st.textContent = t('dup'); }
      st.textContent += ' · ' + t('readElapsed', { s: ((res.readMs ?? (Date.now() - readStarted)) / 1000).toFixed(1) });
      var inp = {};
      var fld = function (k, wide, ltr) {
        var i = el('input', { value: d[k] || '', dir: ltr ? 'ltr' : 'auto', inputmode: k === 'amount' ? 'decimal' : null });
        i.addEventListener('input', function () { d[k] = i.value; checkedParties.checked = false; confirmStatus.textContent = ''; updateConfirmation(); if (k === 'from_name' || k === 'to_name' || /account/.test(k)) updDir(); if (k === 'currency') updAcc(); });
        inp[k] = i;
        return el('label', { class: (wide ? 'wide ' : '') + (res.diffs.indexOf(k) >= 0 ? 'diff' : ''), title: res.diffs.indexOf(k) >= 0 ? t('checkField') : null }, [el('span', { text: t(k) }), i]);
      };
      var g1 = el('div', { class: 'scd-g' }, [fld('kind', false, true), fld('ref', false, true), fld('date', false, true), fld('time', false, true),
        fld('from_name', true), fld('from_account', false, true), el('span'), fld('to_name', true), fld('to_account', false, true), el('span'),
        fld('amount', false, true), fld('currency', false, true), fld('note', true)]);
      // yön
      var dir = directionOf(me, d), dirInfo = el('div', { class: 'scd-me' }), seg = el('div', { class: 'scd-seg' });
      var bIn = el('button', { type: 'button', text: t('in') }), bOut = el('button', { type: 'button', text: t('out') });
      seg.appendChild(bIn); seg.appendChild(bOut);
      var setDir = function (v) { dir = v; bIn.className = v === 'in' ? 'on' : ''; bOut.className = v === 'out' ? 'on' : ''; catSel.value = catFor(v); };
      bIn.onclick = function () { setDir('in'); }; bOut.onclick = function () { setDir('out'); };
      function updDir() {
        var v = directionOf(me, d) || (src.shared ? kindDir(d.kind) : '');
        dirInfo.innerHTML = '';
        if (v) { setDir(v); dirInfo.textContent = t(v === 'out' ? 'meSender' : 'meRecipient'); return; }
        dirInfo.appendChild(el('div', { class: 'scd-ask' }, [el('b', { text: t('meUnknown') }),
          el('button', { type: 'button', class: 'btn small', text: t('iamSender'), onclick: function () { addMe(d.from_name, d.from_account).then(function (m) { me = m; updDir(); }); } }),
          el('button', { type: 'button', class: 'btn small', text: t('iamRecipient'), onclick: function () { addMe(d.to_name, d.to_account).then(function (m) { me = m; updDir(); }); } }),
          el('button', { type: 'button', class: 'btn small ghost', text: t('neither'), onclick: function () { dirInfo.textContent = t('dir') + ': ' + t('in') + ' / ' + t('out') + ' ↑'; } })]));
      }
      // kasa / kategori
      var accSel = el('select'), catSel = el('select'), catMemo = { in: 'other', out: 'other' };
      var catFor = function (v) { return catMemo[v] || 'other'; };
      cats.forEach(function (cc) { catSel.appendChild(el('option', { value: cc.key, text: catLabel(cc) })); });
      var accWarn = el('div', { class: 'scd-hint' });
      var toCash = el('input', { type: 'checkbox' });
      toCash.checked = false;
      toCash.addEventListener('change', chkAcc);
      function updAcc() {
        var cur = curOf(d.currency) || d.currency;
        accSel.innerHTML = '';
        var vis = accs.filter(function (a) { return !a.hidden; }), mine = vis.filter(function (a) { return a.currency_code === cur; });
        mine.concat(vis.filter(function (a) { return a.currency_code !== cur; })).forEach(function (a) { accSel.appendChild(el('option', { value: a.id, text: a.name + ' (' + a.currency_code + ')' })); });
        pickAccount(accs, cur).then(function (id) { if (id) accSel.value = id; chkAcc(); });
      }
      function chkAcc() {
        var a = accs.filter(function (x) { return String(x.id) === accSel.value; })[0], cur = curOf(d.currency) || d.currency;
        accSel.disabled = !toCash.checked;
        accWarn.textContent = !toCash.checked ? '' : !accs.some(function (x) { return x.currency_code === cur && !x.hidden; }) && cur ? t('noAccount', { c: cur }) : a && cur && a.currency_code !== cur ? t('curMismatch', { a: cur, b: a.currency_code }) : '';
      }
      accSel.addEventListener('change', chkAcc);
      var desc = el('input', { placeholder: t('descPh'), dir: 'auto' }), note = el('input', { placeholder: t('myNotePh'), dir: 'auto' });
      note.value = src.note || '';
      var comment = el('textarea', { rows: 2, dir: 'auto' });
      var person = el('select', {}, [
        el('option', { value: '', text: t('selectPerson') }),
        el('option', { value: 'new', text: '+ ' + t('newPerson') })
      ]);
      var newName = el('input', { class: 'wide', dir: 'auto', placeholder: t('fullName'), 'aria-label': t('fullName') });
      newName.hidden = true;
      person.addEventListener('change', function () {
        newName.hidden = person.value !== 'new';
        if (!newName.hidden) newName.focus();
      });
      if (!dup) dbAll('SELECT id, name FROM people ORDER BY name COLLATE NOCASE').then(function (people) {
        if (!person.isConnected) return;
        var choices = document.createDocumentFragment();
        people.forEach(function (p) { choices.appendChild(el('option', { value: String(p.id), text: p.name, dir: 'auto' })); });
        person.appendChild(choices);
      });
      var g2 = el('div', { class: 'scd-g' }, [
        el('label', {}, [el('span', { text: t('dir') }), seg]), el('label', {}, [el('span', { text: t('account') }), accSel]),
        el('div', { class: 'wide' }, [dirInfo, accWarn]),
        el('label', {}, [el('span', { text: t('category') }), catSel]), el('label', {}, [el('span', { text: t('description') }), desc]),
        dup ? null : el('label', { class: 'wide' }, [el('span', { text: t('addPerson') }), person]),
        dup ? null : newName,
        el('label', { class: 'wide' }, [el('span', { text: t('myNote') }), note]),
        el('label', { class: 'wide' }, [el('span', { text: t('comment') }), comment]),
        el('label', { class: 'wide check' }, [el('span', {}, [toCash, ' ', t('addToCash')])])
      ]);
      var saveBtn = el('button', { type: 'button', class: 'btn primary', text: t('save') });
      var skipBtn = el('button', { type: 'button', class: 'btn', text: t(src.review ? 'batchLater' : 'skip'), onclick: later });
      var permanentBtn = cancelButton();
      var act = el('div', { class: 'scd-act' }, [skipBtn, permanentBtn, saveBtn]);
      body.appendChild(el('div', { class: 'scd-h', text: t('docInfo') })); body.appendChild(el('div', { class: 'scd-hint', text: t(src.review ? 'batchFields' : 'docHint') })); body.appendChild(g1);
      if (NAME_FIELDS.some(function (k) { return !d[k] || res.diffs.indexOf(k) >= 0; })) {
        body.appendChild(el('div', { class: 'scd-hint', text: t('checkNames') }));
      }
      var confirmText = el('span'), confirmStatus = el('div', { class: 'scd-st err', role: 'status' });
      function updateConfirmation() {
        var amount = amountNum(readMoney(d.amount)), currency = curOf(d.currency);
        confirmText.textContent = amount && currency
          ? t('confirmAmount', { a: new Intl.NumberFormat(ui(), { maximumFractionDigits: 2 }).format(amount) + ' ' + currency })
          : t('confirmParties');
      }
      checkedParties.addEventListener('change', function () { confirmStatus.textContent = ''; });
      updateConfirmation();
      if (d._amountUnclear || res.diffs.indexOf('amount') >= 0) {
        inp.amount.closest('label').classList.add('diff');
        inp.amount.closest('label').appendChild(el('span', { class: 'scd-st warn', text: t('amountUnclear') }));
      }
      body.appendChild(el('div', { class: 'scd-h', text: t(src.review ? 'batchQuestion' : 'record') }));
      body.appendChild(g2);
      if (!dup) {
        body.appendChild(el('label', { class: 'scd-confirm' }, [checkedParties, confirmText]));
        body.appendChild(confirmStatus);
      }
      body.appendChild(act);
      Promise.all([setting('shamcash_cat_in'), setting('shamcash_cat_out')]).then(function (v) { catMemo.in = v[0] || 'other'; catMemo.out = v[1] || 'other'; if (dir) catSel.value = catFor(dir); else catSel.value = 'other'; });
      updAcc(); updDir();
      var finish = function (r, auto) {
        saveBtn.remove(); if (permanentBtn) permanentBtn.remove(); skipBtn.textContent = t('close'); checkedParties.disabled = true;
        if (r.duplicate) { st.className = 'scd-st warn'; st.textContent = t('dup'); }
        else { st.className = 'scd-st ok'; st.textContent = auto ? t('savedAuto') : t('saved'); }
        Array.prototype.forEach.call(g1.querySelectorAll('input'), function (i) { i.disabled = true; });
        Array.prototype.forEach.call(g2.querySelectorAll('input,textarea,select,button'), function (i) { if (i !== note) i.disabled = true; });
        // kaydedildikten sonra da not yazılabilir
        if (!r.duplicate) {
          note.addEventListener('change', function () { call('setShamCashNote', { id: r.id, note: receiptNote(note.value, comment.value) }).then(function () { if (refresh) refresh(); }); });
        }
        c.classList.add('scd-done');
        if (refresh) try { refresh(); } catch (e) {}
      };
      saveBtn.onclick = function () {
        if (!dir) { toast(t('needDir')); return; }
        var invalidName = NAME_FIELDS.find(function (k) { return !receiptName(d[k]); });
        if (invalidName && src.shared) { inp[invalidName].focus(); toast(t('checkNames')); return; }
        var invalidAccount = ['from_account', 'to_account'].find(function (k) { return d[k] && !receiptAccount(d[k]); });
        if (invalidAccount) { inp[invalidAccount].focus(); toast(t('checkAccounts')); return; }
        if (!amountNum(readMoney(d.amount))) {
          inp.amount.focus(); toast(t('amountUnclear')); return;
        }
        if (!clean(d.ref)) { inp.ref.focus(); toast(t('needAmount')); return; }
        if (!validDate(dateFix(latinDigits(d.date))) || !curOf(d.currency)) { toast(t('date') + ' / ' + t('currency')); return; }
        if (toCash.checked) {
          var target = accs.find(function (a) { return String(a.id) === accSel.value; });
          if (!target || target.currency_code !== curOf(d.currency)) { toast(t('noAccount', { c: d.currency || '' })); return; }
        }
        if (!checkedParties.checked) {
          confirmStatus.textContent = t('confirmMissing');
          checkedParties.focus();
          return;
        }
        var selectedPerson = null;
        if (person.value === 'new') {
          if (!clean(newName.value)) { newName.focus(); toast(t('fullName')); return; }
          selectedPerson = { name: clean(newName.value) };
        } else if (person.value) selectedPerson = { id: Number(person.value) };
        d.amount = readMoney(d.amount);
        d.amount_confirmed = '1';
        delete d._amountUnclear;
        d.currency = curOf(d.currency) || d.currency;
        d.date = dateFix(latinDigits(d.date)) || d.date;
        var saveData = { doc: Object.assign({}, d), direction: dir, account_id: toCash.checked ? accSel.value : null,
          category: catSel.value, description: desc.value, note: note.value, comment: comment.value,
          person: selectedPerson, add_to_cash: toCash.checked, file: file, source: res.source, model: d._model, inbox: src.inbox };
        var saveStarted = Date.now();
        saveBtn.disabled = true;
        skipBtn.disabled = true;
        if (permanentBtn) permanentBtn.disabled = true;
        var saveFile = !file.relPath && src.shared
          ? Promise.resolve().then(function () { return F().files.saveReceipt(u8, file.originalName); }).then(unwrap).then(function (saved) { Object.assign(file, saved); })
          : Promise.resolve();
        saveFile.then(function () { return saveItem(saveData); }).then(function (r) {
          if (!r.duplicate) toast(t('saveElapsed', { s: ((Date.now() - saveStarted) / 1000).toFixed(1) }));
          finish(r, false);
          if (src.onSaved) src.onSaved(Object.assign({ ref: saveData.doc.ref, currency: saveData.doc.currency, amount: saveData.doc.amount, direction: saveData.direction }, r));
        }, function (e) {
          saveBtn.disabled = false; skipBtn.disabled = false; if (permanentBtn) permanentBtn.disabled = false;
          confirmStatus.textContent = t('fileErr') + ' (' + (e && (e.code || e.message)) + ')';
          toast(confirmStatus.textContent);
        });
      };
      if (dup && src.onSaved) { saveBtn.textContent = t('close'); saveBtn.onclick = function () { if (src.inbox && F().shamcash) F().shamcash.done(src.inbox); src.onSaved({ duplicate: true, id: dup, ref: d.ref }); finish({ duplicate: true }, false); }; }
      else if (dup) { saveBtn.remove(); if (src.inbox && F().shamcash) F().shamcash.done(src.inbox); }
    }
    return c;
  }

  // ---------- masaüstü dekont kutusu: kendiliğinden işleme ----------
  var busy = false, seen = Object.create(null), inboxReview = Object.create(null);
  function auto(item, res) {
    // Kendiliğinden kayıt: doğrulanmış (.json) ya da iki okuma birebir aynı + yön belli + kasa belli + kopya değil
    var sidecar = item.file.side;
    if (res.source !== 'side' || !sidecar) return Promise.resolve(null);
    var d = res.doc;
    if (!amountNum(d.amount) || !d.ref || !validDate(d.date) || NAME_FIELDS.some(function (k) { return !receiptName(d[k]); })) return Promise.resolve(null);
    return Promise.all([getMe(), accounts(), dupOf(d.ref)]).then(function (r) {
      var side = item.file.side || {};
      if (side.me_name || side.me_account) return addMe(side.me_name, side.me_account).then(function (me) { return [me, r[1], r[2]]; });
      return r;
    }).then(function (r) {
      var me = r[0], accs = r[1], dup = r[2];
      if (dup) { F().shamcash.done(item.inbox); return { id: dup, duplicate: true }; }
      var dir = (item.file.side && /^(in|out)$/.test(item.file.side.direction)) ? item.file.side.direction : directionOf(me, d);
      if (!dir) return null;
      return pickAccount(accs, d.currency).then(function (acc) {
        if (!acc && sidecar.add_to_cash !== false) return null;
        return setting('shamcash_cat_' + dir).then(function (cat) {
          var side = item.file.side || {};
          return saveItem({ doc: d, direction: dir, account_id: side.add_to_cash === false ? null : acc, add_to_cash: side.add_to_cash !== false, category: side.category || cat || 'other', description: side.description || '', note: side.note || '', file: item.file, source: res.source, model: d._model, inbox: item.inbox });
        });
      });
    });
  }
  function inboxItem(name, file, bytes, result) {
    return { file: file, bytes: bytes, inbox: name, result: result, shared: true,
      onSaved: function () { delete inboxReview[name]; }
    };
  }
  function checkInbox() {
    var sc = F().shamcash;
    if (busy || !sc || !sc.inbox || document.hidden) return;
    busy = true;
    Promise.resolve(sc.inbox()).then(unwrap).then(function (files) {
      files = (files || []).filter(function (f) { return !seen[f.name]; });
      var saved = 0, wait = [], seq = Promise.resolve();
      files.forEach(function (f) {
        seq = seq.then(function () {
          seen[f.name] = 1;
          return Promise.resolve(sc.peek(f.name)).then(unwrap).then(function (pk) {
            var file = { originalName: pk.originalName, mime: pk.mime, side: pk.side };
            return Promise.resolve(pk.bytes instanceof Uint8Array ? pk.bytes : new Uint8Array(pk.bytes)).then(function (u8) {
              var queueReview = function () {
                var item = inboxItem(f.name, file, u8);
                inboxReview[f.name] = item;
                wait.push(item);
              };
              if (!file.side || !file.side.ref) { queueReview(); return; }
              return read(u8, file.mime, file.originalName, file.side, null, { localOnly: true }).then(function (res) {
                return auto(inboxItem(f.name, file, u8, res), res).then(function (r) {
                  if (!r) queueReview();
                  else if (!r.duplicate) saved++;
                }, queueReview);
              }, queueReview);
            });
          }).catch(function () { delete seen[f.name]; });
        });
      });
      return seq.then(function () {
        var rf = window.__falconScRefresh || window.__falconLanRefresh;
        if (saved && rf) try { rf(); } catch (e) {}
        if (saved) toast(t('autoDone', { n: saved }));
        if (wait.length) {
          if (current) current.addItems(wait);
          else toast(t('waiting', { n: wait.length }), { label: t('open'), fn: function () { open({ items: wait }); } });
        }
      });
    }).catch(function () {}).then(function () { busy = false; });
  }
  if (isDesk()) {
    setTimeout(checkInbox, 8000);
    setInterval(checkInbox, 60000);
    window.addEventListener('focus', function () { setTimeout(checkInbox, 500); });
  }

  // v1.68: dışarıdan gelen dekontu (Telegram «Kayıtlı Mesajlar» …) onay beklemeden kaydeder. Orijinal dosya bayt bayt saklanır; okuma 1.67
  // okuyucusuyla (online → offline teyit). Online okuma `maxWait` sn'den uzun sürerse offline okumayla kaydedilir (offline de hazır değilse
  // ilk biten okumayla). Kayıt sonradan elle düzeltilebilir; şüpheli durumlar `review` listesinde döner.
  // opts: { name, mime, maxWait (sn, vars. 15), description, source } → { id, duplicate, direction, amount, currency, ref, source, review: [kod], doc, accountName, late }
  function autoImport(u8, opts) {
    opts = opts || {};
    var name = opts.name || ('dekont-' + Date.now() + '.pdf'), mime = mimeOf(name, opts.mime);
    if (!mime) return Promise.reject(new Error('type'));
    var fr = F().files || {};
    if (!fr.saveReceipt) return Promise.reject(new Error('save'));
    var review = [];
    return Promise.resolve(fr.saveReceipt(u8, name)).then(unwrap).then(function (file) {
      var maxWait = Math.max(3, Number(opts.maxWait) || 15) * 1000, t0 = Date.now(), my = null;
      var poke = setInterval(function () { if (Date.now() - t0 >= maxWait && waiting && waiting === my && waiting.can()) waiting.skip(); }, 500);
      var p = read(u8, mime, name, null, function () { if (!my && waiting) my = waiting; }, { offFirst: opts.offFirst !== false });
      if (!my && waiting) my = waiting;
      return p.then(function (res) { clearInterval(poke); return res; }, function (e) { clearInterval(poke); throw e; }).then(function (res) {
        // v1.83.2: tutar ilk okumada yoksa arkada süren okuma (online ya da offline) beklenir — «okunamadı» demeden önce
        if (amountNum((res.doc || {}).amount) || !res.late) return res;
        return res.late.then(function (x) {
          var nd = x && (x.aiDoc || x.offDoc);
          if (nd && !nd._amountUnclear && !(x.diffs || []).includes('amount') && amountNum(nd.amount)) { res.doc = Object.assign({}, res.doc || {}, nd); res.source = x.source || res.source; res.diffs = x.diffs || res.diffs; res.late = null; }
          return res;
        }, function () { return res; });
      }).then(function (res) {
        var d = res.doc || normDoc({});
        if (res.source === 'none') review.push('unread');
        if (res.diffs && res.diffs.length) review.push('diff');
        return Promise.all([getMe(), accounts(), dupOf(d.ref)]).then(function (r) {
          var me = r[0], list = r[1], dup = r[2];
          if (dup) return { id: dup, duplicate: true, ref: d.ref, file: file };
          var dir = directionOf(me, d), kd = kindDir(d.kind);
          if (!dir) { dir = kd; if (!dir) { dir = 'out'; review.push('dir'); } }
          var amount = amountNum(d.amount);
          if (!amount) { var ea = new Error('ERR_SC_AMOUNT'); ea.code = 'ERR_SC_AMOUNT'; ea.file = file; ea.doc = d; throw ea; }
          if (!d.ref) { d.ref = 'TG-' + (opts.refHint || Date.now()); review.push('ref'); }
          if (!validDate(d.date)) review.push('date');
          var cur = d.currency || '';
          if (!cur) review.push('currency');
          return (cur ? pickAccount(list, cur) : Promise.resolve(null)).then(function (acc) {
            if (!acc) { var vis = list.filter(function (a) { return !a.hidden; }); acc = vis[0] ? vis[0].id : null; review.push('account'); }
            if (!acc) throw new Error('ERR_NO_ACCOUNT');
            var a = list.filter(function (x) { return x.id === acc; })[0];
            return setting('shamcash_cat_' + dir).then(function (cat) {
              var doc = Object.assign({}, d); delete doc._conf; delete doc._model; delete doc._text;
              return saveItem({ doc: doc, direction: dir, account_id: acc, category: cat || 'other', description: opts.description || '', note: opts.note || '', add_to_cash: true,
                file: { relPath: file.relPath, originalName: file.originalName || name, mime: file.mime || mime }, source: res.source, model: res.model }).then(function (sv) {
                if (sv && sv.duplicate) return { id: sv.id, duplicate: true, ref: d.ref, file: file };
                var rf = window.__falconScRefresh || window.__falconLanRefresh;
                if (rf) try { rf(); } catch (e) {}
                return { id: sv && sv.id, duplicate: false, direction: dir, amount: amount, currency: cur, ref: d.ref, source: res.source, model: res.model || '', offFirst: !!res.offFirst,
                  review: review, doc: doc, accountName: a ? a.name : '', file: file, other: dir === 'out' ? d.to_name : d.from_name,
                  late: res.late ? res.late.then(function (x) {
                    // v1.82: geç gelen okuma kayda işlenir (kuruşlar, saat, adlar, hesaplar, not, diğer alanlar); kullanıcının değiştirdiği alanlara dokunulmaz
                    if (x && !x.offFailed && sv && sv.id) fill(sv.id, x.aiDoc || x.offDoc, x.aiDoc ? 'late' : 'reread', x);
                    return x || null;
                  }, function () { return null; }) : null };
              });
            });
          });
        });
      });
    });
  }

  // v1.82: kaydın dekont bilgisini sonradan gelen okumayla tamamlar (sunucu scDocFill: yalnız boş / kaybolmuş alanlar,
  // kullanıcının değiştirdiği tutar / tarih / not ezilmez)
  function fill(id, d, mode, x) {
    if (!id || !d) return Promise.resolve(null);
    var doc = Object.assign({}, d); delete doc._conf; delete doc._model; delete doc._partial; delete doc._yz; delete doc._amountVoted; delete doc._text;
    NAME_FIELDS.concat(['from_account', 'to_account']).forEach(function (k) { delete doc[k]; });
    if (x && x.source) doc.read_by = x.source + (x.model ? ':' + x.model : '');
    return call('scDocFill', { id: id, doc: doc, mode: mode }).then(function (r) {
      var rf = window.__falconScRefresh || window.__falconLanRefresh;
      if (r && r.changed && r.changed.length && rf) try { rf(); } catch (e) {}
      return r;
    }, function () { return null; });
  }
  // v1.82: eski Sham Cash dekontlu kayıtlar ekli dekonttan bir kez yeniden okunur ve eksikleri tamamlanır (masaüstü; sonuç eşitlemeyle telefona gider).
  // Okunamayan (internet / yapay zekâ yok, dosya yok) kayıt sonraki açılışta yeniden denenir.
  // v1.82.1: anahtar değişti — 1.82.0'ın hatalı çevrimdışı okumasıyla dokunulan kayıtlar düzeltilmiş okuyucuyla bir kez daha ('repair')
  var REREAD_KEY = 'sc_reread_1821';
  function rereadOld(limit) {
    var done = {}; try { done = JSON.parse(localStorage.getItem(REREAD_KEY) || '{}') || {}; } catch (e) { done = {}; }
    var mark = function (id) { done[id] = 1; try { localStorage.setItem(REREAD_KEY, JSON.stringify(done)); } catch (e) {} };
    return dbAll("SELECT t.id, t.sc_doc, json_extract(t.sc_doc,'$.file_path') AS fp, (SELECT r.file_path FROM receipts r WHERE r.transaction_id = t.id ORDER BY r.id LIMIT 1) AS rp, " +
      "(SELECT r.original_name FROM receipts r WHERE r.transaction_id = t.id ORDER BY r.id LIMIT 1) AS rn FROM cash_transactions t WHERE t.sc_doc IS NOT NULL ORDER BY t.id DESC").then(function (rows) {
      var todo = rows.filter(function (r) { return !done[r.id] && (r.fp || r.rp); }).slice(0, limit || 40), n = 0, seq = Promise.resolve();
      todo.forEach(function (r) {
        seq = seq.then(function () {
          var old = {}; try { old = JSON.parse(r.sc_doc) || {}; } catch (e) {}
          var name = old.file_name || r.rn || String(r.fp || r.rp).split('/').pop();
          return bytesOf({ relPath: r.fp || r.rp }).then(function (u8) {
            return read(u8, '', name, null).then(function (res) {
              var wait = res.late ? res.late.catch(function () { return null; }) : Promise.resolve(null);
              return wait.then(function (x) {
                var d = (x && (x.aiDoc || x.offDoc)) || (res.source !== 'none' ? res.doc : null);
                if (x && x.aiDoc && res.offDoc) d = Object.assign({}, res.offDoc, x.aiDoc);
                if (!d || !(d.ref || d.amount)) return;
                if (d.ref && old.ref && String(d.ref).replace(/\D/g, '') !== String(old.ref).replace(/\D/g, '')) { mark(r.id); return; } // başka dekont
                // v1.82.1: çevrimdışı oylama Sham Cash biçimine uyduysa (ve yapay zekâ okuması varsa onunla aynıysa) tutar güvenilir → onarım
                var off = (x && x.offDoc) || res.offDoc || null, ai = (x && x.aiDoc) || res.aiDoc || null, voted = off && off._amountVoted;
                d = Object.assign({}, d);
                if (voted && (!ai || !ai.amount || amountNum(ai.amount) === amountNum(voted))) { d.amount = voted; d._amount_ok = true; }
                if (off && off.note && off.note !== '-' && (!d.note || d.note === '-' || /^[A-Za-z]{1,3}$/.test(d.note))) d.note = off.note;
                return fill(r.id, d, 'repair', x || res).then(function (f) { if (f) { mark(r.id); if (f.changed && f.changed.length) n++; } });
              });
            });
          }).catch(function () {});
        });
      });
      return seq.then(function () { return n; });
    }).catch(function () { return 0; });
  }
  if (isDesk()) setTimeout(function () { rereadOld(40); }, 45000);

  function editParties(id, doc, onSaved) {
    css();
    var inputs = {};
    var keys = ['from_name', 'from_account', 'to_name', 'to_account'];
    var fields = keys.map(function (key) {
      var account = /account/.test(key);
      var input = inputs[key] = el('input', { type: 'text', dir: account ? 'ltr' : 'auto', value: doc[key] || '' });
      return el('label', { class: 'wide' }, [el('span', { text: t(key) }), input]);
    });
    var close = el('button', { type: 'button', class: 'btn', text: t('close') });
    var original = el('button', { type: 'button', class: 'btn', text: t('openOriginal'), onclick: function () { openOriginal(id); } });
    var save = el('button', { type: 'submit', class: 'btn primary', text: t('save') });
    var form = el('form', { class: 'modal', role: 'dialog', 'aria-label': t('editParties') }, [
      el('div', { class: 'scd-h', text: t('editParties') }),
      el('div', { class: 'scd-g' }, fields),
      el('div', { class: 'scd-act' }, [original, close, save])
    ]);
    var overlay = el('div', { class: 'modal-backdrop scd-modal' }, [form]);
    close.onclick = function () { overlay.remove(); };
    overlay.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && !save.disabled) { event.stopPropagation(); overlay.remove(); }
    });
    form.onsubmit = function (event) {
      event.preventDefault();
      var corrected = {};
      for (var key of keys) {
        var input = inputs[key], account = /account/.test(key);
        corrected[key] = account ? receiptAccount(input.value) : receiptName(input.value);
        if (!corrected[key] && (!account || clean(input.value))) {
          input.focus();
          toast(t(account ? 'checkAccounts' : 'checkNames'));
          return;
        }
      }
      save.disabled = close.disabled = true;
      var started = Date.now();
      call('scDocFill', { id: id, doc: corrected, mode: 'confirm_parties' }).then(function (r) {
        overlay.remove();
        onSaved(r.doc);
        toast(t('saveElapsed', { s: ((Date.now() - started) / 1000).toFixed(1) }));
      }, function () { save.disabled = close.disabled = false; toast(t('fileErr')); });
    };
    document.body.appendChild(overlay);
    inputs.from_name.focus();
  }

  // Kayıttaki orijinal dekontu açar (dosyaya dokunmadan)
  function openOriginal(txId) {
    // v1.67: elle girilen kayda eklenen dekontun yolu sc_doc.file_path'te (kayıtta başka belgeler de olabilir)
    return dbAll("SELECT json_extract(sc_doc,'$.file_path') AS fp FROM cash_transactions WHERE id = ?", [txId]).catch(function () { return []; }).then(function (a) {
      if (a[0] && a[0].fp) return [{ file_path: a[0].fp }];
      return dbAll('SELECT file_path FROM receipts WHERE transaction_id = ? ORDER BY id LIMIT 1', [txId]);
    }).then(function (r) {
      if (r[0] && F().files && F().files.open) F().files.open(r[0].file_path);
    });
  }

  try { css(); } catch (e) {}
  window.FalconShamDekont = { open: open, read: read, pick: pick, formPatch: formPatch, choose: choose, rows: rows, conflictText: conflictText, redirect: redirect, markForm: markForm, message: message, detect: detect, fromDrop: fromDrop, mark: mark, late: late, warm: warm, skipWait: skipWait, canSkip: canSkip, statusText: statusText, kindDir: kindDir, directionOf: directionOf, payeeOf: payeeOf, toIso: toIso, amountNum: amountNum, accounts: accounts, t: t, openOriginal: openOriginal, editParties: editParties, checkInbox: checkInbox, autoImport: autoImport, fill: fill, offQuality: offQuality, offTrusted: offTrusted, rereadOld: rereadOld, getMe: getMe, addMe: addMe, parseOcr: parseOcr, dateFix: dateFix, parseText: parseText, createReviewQueue: createReviewQueue, version: VERSION,
    _test: { resolveAmountReads: resolveAmountReads, selectRegionName: selectRegionName, normDoc: normDoc, directionOf: directionOf, amountNum: amountNum, snapName: snapName, toIso: toIso, curOf: curOf } };
})();
