/* v1.59: Fatura sekmesi (masaüstü + telefon aynı dosya). v1.60: Müşteriler / Ürünler sekmeleri, modüler düzen (sütunlar, fatura bilgileri,
 * müşteri / ürün alanları), satır KDV'si, e-Fatura şablonu, karekod + barkod, PDF'den doldur (fatura-pdf.js).
 * Arayüz derlenmiş paket olduğundan sayfa burada düz JS ile çizilir; paket yalnız boş bir kutu (FalconInvoicesPage) açar ve
 * window.FalconFatura.mount(kutu, app) çağırır. Kayıtlar ana süreçte: saveInvoice, addInvoicePayment, deleteInvoicePayment,
 * setInvoiceCancelled, deleteInvoice (services.js). Ayarlar `settings` tablosunda (eşitlenir): invoice_company, invoice_defaults,
 * invoice_prefix, invoice_signature / invoice_stamp / invoice_logo (küçültülmüş resim, data: adresi — PDF'e doğrudan gömülür).
 * PDF: window.falcon.report.savePdf(html, ad) — masaüstünde gizli pencerede A4, telefonda yazdır / PDF kaydet. */
(function () {
  'use strict';
  if (window.FalconFatura) return;

  var CUR = ['USD', 'TRY', 'SYP'];
  var SYM = { USD: '$', TRY: '₺', SYP: 'ل.س' };
  var DEC = { USD: 2, TRY: 2, SYP: 2 };
  var TEMPLATES = ['falcon', 'efatura', 'classic', 'minimal'];

  // ---------- çeviriler ----------
  var TX = {
    tr: {
      intro: 'Ürün ve hizmet satışlarını faturalayın, PDF olarak verin; tahsilatı hemen ya da sonra kasaya işleyin.',
      newInv: 'Yeni fatura', settings: 'Fatura ayarları', search: 'Fatura no, müşteri, ürün…', all: 'Tümü',
      st_pending: 'Bekliyor', st_partial: 'Kısmi ödeme', st_paid: 'Ödendi', st_cancelled: 'İptal',
      allCur: 'Tüm para birimleri', from: 'Başlangıç', to: 'Bitiş',
      sumTotal: 'Faturalanan', sumPaid: 'Tahsil edilen', sumOpen: 'Bekleyen', count: 'fatura',
      empty: 'Henüz fatura yok. "Yeni fatura" ile başlayın.', noMatch: 'Filtreye uyan fatura yok.',
      no: 'No', date: 'Tarih', due: 'Vade', customer: 'Müşteri', total: 'Tutar', paid: 'Ödenen', remaining: 'Kalan', status: 'Durum',
      pdf: 'PDF', preview: 'Önizle', pay: 'Kasaya işle', payments: 'Tahsilatlar', edit: 'Düzenle', cancel: 'İptal et', uncancel: 'İptali geri al',
      del: 'Sil', close: 'Kapat', save: 'Kaydet', saveAndPdf: 'Kaydet ve PDF', saving: 'Kaydediliyor…',
      editInv: 'Faturayı düzenle', invNo: 'Fatura no', invNoHint: 'Boş bırakılırsa otomatik verilir',
      cName: 'Müşteri adı', cPhone: 'Telefon', cEmail: 'E-posta', cAddress: 'Adres', cTax: 'Vergi / kimlik no',
      currency: 'Para birimi', template: 'Şablon', lang: 'Fatura dili',
      items: 'Ürün / hizmet kalemleri', itemName: 'Ürün / hizmet', signField: 'İmza', signOn: 'İmza ekle', signOff: 'İmzasız', signFieldHint: 'Yalnız bu fatura için. İmzasızda imza alanı boş kalır (elle imzalanabilir).', itemNameHint: 'Shift+Enter: alt satır · Enter: miktara geç', itemPick: 'Kayıtlı ürünler', qty: 'Miktar', unit: 'Birim', price: 'Birim fiyat', line: 'Tutar',
      discTitle: "İndirim ekle", discRate: "İndirim oranı (%)", discFixed: "Sabit indirim ({c})", discClear: "İndirimi kaldır", discNone: "Henüz indirim yok", discApplied: "Uygulanan indirim {a}", discBadRate: "0 ile 100 arasında bir oran girin.", discBadFixed: "Sıfır veya daha büyük bir tutar girin.", discHint: "Yüzde ve sabit tutardan biri uygulanır. İndirim KDV hesaplanmadan önce ara toplamdan düşülür.", fxChain: "İki aşamalı toplu dönüşüm", fxChainHint: "Dönüşüme başlamak için faturanın para birimi ilk adımla aynı olmalı.", fxChainDone: "Tüm kalemler çevrildi · {route}",
      footTitle: "Alt bilgi", footHeading: "Bölüm başlığı", footText: "Metin", footExample: "Örn. Notlar ve Fiyatlandırma Koşulları", footPlaceholder: "Notları veya koşulları yazın. Liste için her maddenin başına tire koyun.", footAdd: "Bölüm ekle", footRemove: "Bölümü kaldır", footRead: "Belgeden alt bilgi al", footCheck: "Okunan alt bilgiyi faturaya ekle", footApply: "Alt bilgiyi ekle", footMissing: "Belgede aktarılabilecek alt bilgi bulunamadı.",
      fxInvoiceDate: "Fatura kesim tarihi", fxDate: "Kur tarihi", fxUseInvoiceDate: "Fatura tarihinin kurunu kullan", fxDateMissing: "Bu gün için doğrulanmış kur bulunamadı. Başka gün seçin veya elle kur girin.", fxDateChoose: "Geçerli bir kur tarihi seçin.", fxSameDay: "Aynı güne ait yerel kayıt", fxArchive: "Günlük kapanış", fxRatesFor: "{d} kuru", fxDateSource: "Kur kaynağı", fxReceipt: "Sham Cash dekontundan tarih öner", fxReceiptUse: "{d} tarihini onayla", fxReceiptLooking: "Dekont tarihi okunuyor…", fxReceiptMissing: "Dekontta doğrulanabilecek bir işlem tarihi bulunamadı.", fxReceiptSuggested: "Sham Cash kur tarihi önerisi", fxOtherAmounts: "Seçilen günün kuruyla karşılıkları", fxRateSaved: "Faturaya kaydedilen kur", fxDateWaitSave: "Kur bilgisini almak için bekleyin veya tarih seçimini iptal edin.", fxDateCancel: "Kur tarihi seçimini iptal et",
      addItem: '+ Kalem ekle', removeItem: 'Kalemi sil', discount: 'İndirim', taxRate: 'Vergi oranı (%)', note: 'Not',
      subtotal: 'Ara toplam', tax: 'Vergi', grand: 'Genel toplam',
      cashTitle: 'Gelir kaydı', cashYes: 'Kasaya giriş yap', cashNo: 'Kasaya giriş yapma (tahsil edilmedi)',
      cashYesHint: 'Tutar şimdi gelir olarak kasaya yazılır.', cashNoHint: 'Fatura "Bekliyor" olarak kalır; sonradan "Kasaya işle" ile gelire alınır.',
      account: 'Kasa', payAmount: 'Tahsil edilen tutar', payAmountHint: 'Kısmi ödemede yalnız alınan tutarı yazın',
      payTitle: 'Tahsilat — kasaya işle', payDate: 'Tahsilat tarihi', payNote: 'Açıklama', payDel: 'Tahsilatı sil',
      payNone: 'Henüz tahsilat yok.', payDone: 'Fatura tamamen ödendi.', noAccount: 'Bu para biriminde kasa yok — Kasa sayfasından ekleyin.',
      confirmDel: 'Bu fatura silinsin mi? Kasaya işlenmiş tahsilatları da kasadan silinir (Silinenler kutusundan geri alınabilir).',
      confirmCancel: 'Fatura iptal edilsin mi?', confirmPayDel: 'Bu tahsilat silinsin mi? Kasadaki girişi de silinir.',
      sTitle: 'Fatura ayarları', sCompany: 'Firma bilgileri', sName: 'Firma adı', sAddress: 'Adres', sPhone: 'Telefon', sEmail: 'E-posta',
      sWeb: 'Web sitesi', sTax: 'Vergi no', sTaxOffice: 'Vergi dairesi', sMersis: 'MERSİS / Ticaret sicil no', sBank: 'Banka / ödeme bilgisi', sFooter: 'Teşekkür / alt not (her faturada)', sFF: 'Alt bilgi alanları', sFFHint: 'Faturanın altında görünür. Adı boş bırakılırsa faturanın dilindeki standart ad yazılır. Kutucuk kapalıysa alan basılmaz.', sFFAdd: '+ Alan ekle', sFFLabel: 'Ad', sFFValue: 'Değer', sFFCol: 'Sütun', sFFNew: 'Yeni alan', sFFCols: 'Sütun başlıkları', sFFColsHint: 'Boş = standart başlık; başlık istemezseniz - yazın.', sFFReset: 'Standart alanlara dön', sPos: 'Firma bilgilerinin yeri', sPosTop: 'Üstte (antette)', sPosBottom: 'Altta (alt bilgide)', sPosBoth: 'Üstte ve altta', sFFUp: 'Yukarı', sFFDown: 'Aşağı',
      sDefaults: 'Varsayılanlar', sPrefix: 'Fatura no ön eki', sLogo: 'Logo', sLogoFalcon: 'Falcon (standart)', sLogoFalconCti: 'Falcon CTI (eski)', sLogoCustom: 'Kendi logom',
      sSign: 'İmza', sStamp: 'Kaşe / mühür', upload: 'Yükle', change: 'Değiştir', remove: 'Kaldır',
      signSample: 'Şu an ÖRNEK imza kullanılıyor. Orijinal imzanızı yükleyin (şeffaf PNG en iyisi; beyaz zemin otomatik şeffaflaşır).',
      signReal: 'Kendi imzanız kullanılıyor.', stampNone: 'Kaşe yok (isteğe bağlı).', imgFail: 'Resim okunamadı.',
      tplFalcon: 'Falcon System (kurumsal)', tplClassic: 'Klasik', tplMinimal: 'Sade',
      saved: 'Kaydedildi', deleted: 'Silindi', pdfSaved: 'PDF kaydedildi', product: 'Ürün listesinden seç',
      errItems: 'En az bir kalem girin (ürün / hizmet adı).', errCustomer: 'Müşteri adını yazın.',
      langTr: 'Türkçe', langEn: 'İngilizce', langAr: 'Arapça', previewTitle: 'Fatura önizleme', overdue: 'vadesi geçti', previewDraft: 'Kaydedilmemiş taslak', previewSample: 'Örnek fatura', previewSampleCust: 'Örnek Müşteri Ltd.', previewSampleItem1: 'Danışmanlık hizmeti', previewSampleItem2: 'Eğitim (saat)', zoomFit: 'Sığdır', zoomFull: '%100'
    },
    en: {
      intro: 'Invoice product and service sales, export them as PDF and post the payment to the cash box now or later.',
      newInv: 'New invoice', settings: 'Invoice settings', search: 'Invoice no, customer, item…', all: 'All',
      st_pending: 'Unpaid', st_partial: 'Partly paid', st_paid: 'Paid', st_cancelled: 'Cancelled',
      allCur: 'All currencies', from: 'From', to: 'To',
      sumTotal: 'Invoiced', sumPaid: 'Collected', sumOpen: 'Outstanding', count: 'invoices',
      empty: 'No invoices yet. Start with "New invoice".', noMatch: 'No invoice matches the filter.',
      no: 'No', date: 'Date', due: 'Due', customer: 'Customer', total: 'Amount', paid: 'Paid', remaining: 'Balance', status: 'Status',
      pdf: 'PDF', preview: 'Preview', pay: 'Post to cash', payments: 'Payments', edit: 'Edit', cancel: 'Cancel invoice', uncancel: 'Undo cancel',
      del: 'Delete', close: 'Close', save: 'Save', saveAndPdf: 'Save and PDF', saving: 'Saving…',
      editInv: 'Edit invoice', invNo: 'Invoice no', invNoHint: 'Assigned automatically if left empty',
      cName: 'Customer name', cPhone: 'Phone', cEmail: 'E-mail', cAddress: 'Address', cTax: 'Tax / ID no',
      currency: 'Currency', template: 'Template', lang: 'Invoice language',
      items: 'Products / services', itemName: 'Product / service', signField: 'Signature', signOn: 'Add signature', signOff: 'No signature', signFieldHint: 'For this invoice only. Without a signature the signature box is left blank (can be signed by hand).', itemNameHint: 'Shift+Enter: new line · Enter: go to quantity', itemPick: 'Saved products', qty: 'Qty', unit: 'Unit', price: 'Unit price', line: 'Amount',
      discTitle: "Add discount", discRate: "Discount rate (%)", discFixed: "Fixed discount ({c})", discClear: "Remove discount", discNone: "No discount yet", discApplied: "Discount applied {a}", discBadRate: "Enter a rate between 0 and 100.", discBadFixed: "Enter an amount of zero or more.", discHint: "Use either a percentage or a fixed amount. The discount is deducted from the subtotal before VAT.", fxChain: "Two-step conversion for all items", fxChainHint: "The invoice currency must match the first currency in the route.", fxChainDone: "All items converted · {route}",
      footTitle: "Invoice footer", footHeading: "Section title", footText: "Text", footExample: "E.g. Notes and pricing terms", footPlaceholder: "Enter notes or terms. Start each list item with a hyphen.", footAdd: "Add section", footRemove: "Remove section", footRead: "Get footer from document", footCheck: "Add the extracted footer to the invoice", footApply: "Add footer", footMissing: "No footer text could be read from the document.",
      fxInvoiceDate: "Invoice issue date", fxDate: "Exchange-rate date", fxUseInvoiceDate: "Use the invoice date", fxDateMissing: "No verified rate for this date. Pick another date or enter the rates manually.", fxDateChoose: "Choose a valid exchange-rate date.", fxSameDay: "Same-day local record", fxArchive: "Daily close", fxRatesFor: "Rate for {d}", fxDateSource: "Rate source", fxReceipt: "Suggest date from Sham Cash receipt", fxReceiptUse: "Confirm {d}", fxReceiptLooking: "Reading the receipt date…", fxReceiptMissing: "A valid transaction date was not found on the receipt.", fxReceiptSuggested: "Sham Cash date suggestion", fxOtherAmounts: "Equivalent amounts at the selected rate", fxRateSaved: "Rate saved with the invoice", fxDateWaitSave: "Wait for the rate or cancel the date selection.", fxDateCancel: "Cancel rate-date selection",
      addItem: '+ Add line', removeItem: 'Remove line', discount: 'Discount', taxRate: 'Tax rate (%)', note: 'Note',
      subtotal: 'Subtotal', tax: 'Tax', grand: 'Grand total',
      cashTitle: 'Income record', cashYes: 'Post to cash box', cashNo: 'Do not post to cash (not collected)',
      cashYesHint: 'The amount is recorded as income in the cash box now.', cashNoHint: 'The invoice stays "Unpaid"; post it later with "Post to cash".',
      account: 'Cash box', payAmount: 'Amount collected', payAmountHint: 'For a partial payment enter only the amount received',
      payTitle: 'Payment — post to cash', payDate: 'Payment date', payNote: 'Description', payDel: 'Delete payment',
      payNone: 'No payments yet.', payDone: 'The invoice is fully paid.', noAccount: 'No cash box in this currency — add one on the Cash page.',
      confirmDel: 'Delete this invoice? Its payments posted to the cash box are removed too (can be restored from Deleted items).',
      confirmCancel: 'Cancel this invoice?', confirmPayDel: 'Delete this payment? Its cash entry is deleted too.',
      sTitle: 'Invoice settings', sCompany: 'Company details', sName: 'Company name', sAddress: 'Address', sPhone: 'Phone', sEmail: 'E-mail',
      sWeb: 'Website', sTax: 'Tax no', sTaxOffice: 'Tax office', sMersis: 'Trade registry / MERSIS no', sBank: 'Bank / payment details', sFooter: 'Thank-you / footer note (on every invoice)', sFF: 'Footer fields', sFFHint: 'Shown at the bottom of the invoice. If the name is left empty, the standard name in the invoice language is used. Unticked fields are not printed.', sFFAdd: '+ Add field', sFFLabel: 'Name', sFFValue: 'Value', sFFCol: 'Column', sFFNew: 'New field', sFFCols: 'Column titles', sFFColsHint: 'Empty = standard title; type - for no title.', sFFReset: 'Back to standard fields', sPos: 'Position of company details', sPosTop: 'Top (letterhead)', sPosBottom: 'Bottom (footer)', sPosBoth: 'Top and bottom', sFFUp: 'Up', sFFDown: 'Down',
      sDefaults: 'Defaults', sPrefix: 'Invoice number prefix', sLogo: 'Logo', sLogoFalcon: 'Falcon (standard)', sLogoFalconCti: 'Falcon CTI (old)', sLogoCustom: 'My own logo',
      sSign: 'Signature', sStamp: 'Company stamp', upload: 'Upload', change: 'Change', remove: 'Remove',
      signSample: 'A SAMPLE signature is in use. Upload your original signature (transparent PNG is best; a white background is made transparent).',
      signReal: 'Your own signature is in use.', stampNone: 'No stamp (optional).', imgFail: 'The image could not be read.',
      tplFalcon: 'Falcon System (corporate)', tplClassic: 'Classic', tplMinimal: 'Minimal',
      saved: 'Saved', deleted: 'Deleted', pdfSaved: 'PDF saved', product: 'Pick from products',
      errItems: 'Enter at least one line (product / service name).', errCustomer: 'Enter the customer name.',
      langTr: 'Turkish', langEn: 'English', langAr: 'Arabic', previewTitle: 'Invoice preview', overdue: 'overdue', previewDraft: 'Unsaved draft', previewSample: 'Sample invoice', previewSampleCust: 'Sample Customer Ltd.', previewSampleItem1: 'Consulting service', previewSampleItem2: 'Training (hours)', zoomFit: 'Fit', zoomFull: '100%'
    },
    ar: {
      intro: 'أصدر فواتير مبيعات المنتجات والخدمات وصدّرها بصيغة PDF، وسجّل التحصيل في الصندوق فوراً أو لاحقاً.',
      newInv: 'فاتورة جديدة', settings: 'إعدادات الفواتير', search: 'رقم الفاتورة، العميل، الصنف…', all: 'الكل',
      st_pending: 'غير مدفوعة', st_partial: 'مدفوعة جزئياً', st_paid: 'مدفوعة', st_cancelled: 'ملغاة',
      allCur: 'كل العملات', from: 'من', to: 'إلى',
      sumTotal: 'إجمالي الفواتير', sumPaid: 'المحصَّل', sumOpen: 'المستحق', count: 'فاتورة',
      empty: 'لا توجد فواتير بعد. ابدأ بـ «فاتورة جديدة».', noMatch: 'لا توجد فاتورة مطابقة للتصفية.',
      no: 'الرقم', date: 'التاريخ', due: 'الاستحقاق', customer: 'العميل', total: 'المبلغ', paid: 'المدفوع', remaining: 'المتبقي', status: 'الحالة',
      pdf: 'PDF', preview: 'معاينة', pay: 'تسجيل في الصندوق', payments: 'التحصيلات', edit: 'تعديل', cancel: 'إلغاء الفاتورة', uncancel: 'التراجع عن الإلغاء',
      del: 'حذف', close: 'إغلاق', save: 'حفظ', saveAndPdf: 'حفظ و PDF', saving: 'جارٍ الحفظ…',
      editInv: 'تعديل الفاتورة', invNo: 'رقم الفاتورة', invNoHint: 'يُعطى تلقائياً إذا تُرك فارغاً',
      cName: 'اسم العميل', cPhone: 'الهاتف', cEmail: 'البريد الإلكتروني', cAddress: 'العنوان', cTax: 'الرقم الضريبي / الهوية',
      currency: 'العملة', template: 'القالب', lang: 'لغة الفاتورة',
      items: 'المنتجات / الخدمات', itemName: 'المنتج / الخدمة', signField: 'التوقيع', signOn: 'إضافة التوقيع', signOff: 'بدون توقيع', signFieldHint: 'لهذه الفاتورة فقط. عند عدم إضافة التوقيع يبقى حقل التوقيع فارغاً (يمكن التوقيع يدوياً).', itemNameHint: 'Shift+Enter: سطر جديد · Enter: الانتقال إلى الكمية', itemPick: 'المنتجات المحفوظة', qty: 'الكمية', unit: 'الوحدة', price: 'سعر الوحدة', line: 'المبلغ',
      discTitle: "إضافة خصم", discRate: "نسبة الخصم (%)", discFixed: "خصم ثابت ({c})", discClear: "إزالة الخصم", discNone: "لم يُضَف خصم بعد", discApplied: "الخصم المطبق {a}", discBadRate: "أدخل نسبة بين 0 و100.", discBadFixed: "أدخل مبلغًا يساوي الصفر أو أكثر.", discHint: "اختر نسبة أو مبلغًا ثابتًا. يُخصم المبلغ من المجموع الفرعي قبل حساب الضريبة.", fxChain: "تحويل جميع البنود على مرحلتين", fxChainHint: "يجب أن تطابق عملة الفاتورة أول عملة في المسار.", fxChainDone: "تم تحويل جميع البنود · {route}",
      footTitle: "معلومات أسفل الفاتورة", footHeading: "عنوان القسم", footText: "النص", footExample: "مثال: الملاحظات وشروط التسعير", footPlaceholder: "اكتب الملاحظات أو الشروط. ضع شرطة في بداية كل عنصر في القائمة.", footAdd: "إضافة قسم", footRemove: "إزالة القسم", footRead: "قراءة معلومات أسفل المستند", footCheck: "إضافة المعلومات المقروءة إلى الفاتورة", footApply: "إضافة المعلومات", footMissing: "تعذّرت قراءة أي معلومات لإضافتها في أسفل الفاتورة.",
      fxInvoiceDate: "تاريخ إصدار الفاتورة", fxDate: "تاريخ سعر الصرف", fxUseInvoiceDate: "استخدم سعر تاريخ الفاتورة", fxDateMissing: "لا يوجد سعر موثوق في هذا اليوم. اختر تاريخًا آخر أو أدخل السعر يدويًا.", fxDateChoose: "اختر تاريخًا صحيحًا لسعر الصرف.", fxSameDay: "سجل محلي من اليوم نفسه", fxArchive: "سعر الإغلاق اليومي", fxRatesFor: "سعر يوم {d}", fxDateSource: "مصدر السعر", fxReceipt: "اقتراح التاريخ من إيصال شام كاش", fxReceiptUse: "تأكيد {d}", fxReceiptLooking: "جارٍ قراءة تاريخ الإيصال…", fxReceiptMissing: "تعذّر العثور على تاريخ معاملة صالح في الإيصال.", fxReceiptSuggested: "التاريخ المقترح من شام كاش", fxOtherAmounts: "المبالغ المعادلة بسعر اليوم المحدد", fxRateSaved: "السعر المحفوظ مع الفاتورة", fxDateWaitSave: "انتظر سعر الصرف أو ألغِ اختيار التاريخ.", fxDateCancel: "إلغاء اختيار تاريخ السعر",
      addItem: '+ إضافة بند', removeItem: 'حذف البند', discount: 'الخصم', taxRate: 'نسبة الضريبة (%)', note: 'ملاحظة',
      subtotal: 'المجموع الفرعي', tax: 'الضريبة', grand: 'الإجمالي',
      cashTitle: 'تسجيل الإيراد', cashYes: 'تسجيل في الصندوق', cashNo: 'عدم التسجيل في الصندوق (لم تُحصَّل)',
      cashYesHint: 'يُسجَّل المبلغ الآن إيراداً في الصندوق.', cashNoHint: 'تبقى الفاتورة «غير مدفوعة»، وتُسجَّل لاحقاً بزر «تسجيل في الصندوق».',
      account: 'الصندوق', payAmount: 'المبلغ المحصَّل', payAmountHint: 'في الدفع الجزئي اكتب المبلغ المستلم فقط',
      payTitle: 'تحصيل — تسجيل في الصندوق', payDate: 'تاريخ التحصيل', payNote: 'البيان', payDel: 'حذف التحصيل',
      payNone: 'لا توجد تحصيلات بعد.', payDone: 'الفاتورة مدفوعة بالكامل.', noAccount: 'لا يوجد صندوق بهذه العملة — أضفه من صفحة الصندوق.',
      confirmDel: 'حذف هذه الفاتورة؟ تُحذف أيضاً تحصيلاتها المسجلة في الصندوق (يمكن استعادتها من المحذوفات).',
      confirmCancel: 'إلغاء هذه الفاتورة؟', confirmPayDel: 'حذف هذا التحصيل؟ يُحذف قيده في الصندوق أيضاً.',
      sTitle: 'إعدادات الفواتير', sCompany: 'بيانات الشركة', sName: 'اسم الشركة', sAddress: 'العنوان', sPhone: 'الهاتف', sEmail: 'البريد الإلكتروني',
      sWeb: 'الموقع الإلكتروني', sTax: 'الرقم الضريبي', sTaxOffice: 'دائرة الضرائب', sMersis: 'رقم السجل التجاري', sBank: 'بيانات البنك / الدفع', sFooter: 'عبارة الشكر / ملاحظة التذييل (في كل فاتورة)', sFF: 'حقول التذييل', sFFHint: 'تظهر أسفل الفاتورة. إذا تُرك الاسم فارغاً يُكتب الاسم القياسي بلغة الفاتورة. الحقل غير المحدد لا يُطبع.', sFFAdd: '+ إضافة حقل', sFFLabel: 'الاسم', sFFValue: 'القيمة', sFFCol: 'العمود', sFFNew: 'حقل جديد', sFFCols: 'عناوين الأعمدة', sFFColsHint: 'فارغ = العنوان القياسي؛ اكتب - لإخفاء العنوان.', sFFReset: 'العودة إلى الحقول القياسية', sPos: 'موضع بيانات الشركة', sPosTop: 'في الأعلى (الترويسة)', sPosBottom: 'في الأسفل (التذييل)', sPosBoth: 'في الأعلى والأسفل', sFFUp: 'أعلى', sFFDown: 'أسفل',
      sDefaults: 'الإعدادات الافتراضية', sPrefix: 'بادئة رقم الفاتورة', sLogo: 'الشعار', sLogoFalcon: 'فالكون (القياسي)', sLogoFalconCti: 'فالكون CTI (القديم)', sLogoCustom: 'شعاري الخاص',
      sSign: 'التوقيع', sStamp: 'ختم الشركة', upload: 'رفع', change: 'تغيير', remove: 'إزالة',
      signSample: 'يُستخدم الآن توقيع «نموذج». ارفع توقيعك الأصلي (PNG شفاف هو الأفضل؛ الخلفية البيضاء تُجعل شفافة تلقائياً).',
      signReal: 'يُستخدم توقيعك الخاص.', stampNone: 'لا يوجد ختم (اختياري).', imgFail: 'تعذّرت قراءة الصورة.',
      tplFalcon: 'Falcon System (مؤسسي)', tplClassic: 'كلاسيكي', tplMinimal: 'بسيط',
      saved: 'تم الحفظ', deleted: 'تم الحذف', pdfSaved: 'تم حفظ ملف PDF', product: 'اختر من المنتجات',
      errItems: 'أدخل بنداً واحداً على الأقل (اسم المنتج / الخدمة).', errCustomer: 'اكتب اسم العميل.',
      langTr: 'التركية', langEn: 'الإنجليزية', langAr: 'العربية', previewTitle: 'معاينة الفاتورة', overdue: 'متأخرة', previewDraft: 'مسودة غير محفوظة', previewSample: 'فاتورة نموذجية', previewSampleCust: 'شركة العميل النموذجي', previewSampleItem1: 'خدمة استشارية', previewSampleItem2: 'تدريب (ساعة)', zoomFit: 'ملاءمة', zoomFull: '100%'
    }
  };
  // v1.60 metinleri
  var TX2 = {
    tr: {
      tabInv: 'Faturalar', tabCust: 'Müşteriler', tabProd: 'Ürünler', tplEfatura: 'e-Fatura (GİB düzeni)', unitPcs: 'Adet', unitHour: 'Saat',
      fromPdf: 'PDF\'den doldur', fromPdfHint: 'PDF faturayı okuyup müşteri, fatura bilgileri, ürün ve fiyatları otomatik doldurur (önce yapay zeka, internet yoksa çevrimdışı)',
      secCustomer: 'Müşteri', secInfo: 'Fatura bilgileri', custLinked: 'Kayıtlı müşteri', custNew: 'Yeni müşteri — kaydedilince listeye eklenir', custFromOld: 'eski faturadan', custPick: 'Müşteriler ve kişiler', custPerson: 'Kişiler',
      ettnNew: 'Yeni ETTN üret', vatCalc: 'Hesaplanan KDV',
      pdfApplied: 'PDF bilgileri dolduruldu — kontrol edip kaydedin', pdfNoReader: 'PDF okuyucu yüklenemedi.', pdfReading: 'PDF okunuyor…', pdfAi: 'Yapay zeka okuyor…', pdfOffline: 'Çevrimdışı okunuyor…',
      pdfScanned: 'Bu PDF taranmış resim; çevrimdışı okunamadı. İnternete bağlanıp yapay zeka anahtarıyla deneyin.', pdfNothing: 'PDF\'de fatura bilgisi bulunamadı.', pdfFail: 'PDF okunamadı.',
      pdfSrcAi: 'Yapay zeka ile okundu', pdfSrcOffline: 'Çevrimdışı okundu', pdfNoNet: 'internet yok', pdfNoKey: 'yapay zeka anahtarı yok (Ayarlar → Asistan)', pdfBadKey: 'yapay zeka anahtarı geçersiz',
      pdfWhy_skip: 'yapay zeka anahtarı yok ya da kapalı (Ayarlar → Asistan)', pdfWhy_key: 'yapay zeka anahtarı geçersiz', pdfWhy_net: 'internete ulaşılamadı', pdfWhy_timeout: 'yapay zeka zamanında cevap vermedi',
      pdfWhy_quota: 'yapay zeka kullanım kotası doldu', pdfWhy_empty: 'yapay zeka boş sonuç verdi', pdfWhy_fail: 'yapay zeka okuyamadı', pdfWhy_cancel: 'yapay zeka beklenmedi',
      pdfVerify: 'Çevrimdışı okumayla karşılaştırılıyor…', pdfSkipAi: 'Beklemeden çevrimdışı oku', pdfSec: '{s} sn',
      vMatch: 'Çevrimdışı okumayla teyit edildi — rakamlar birebir aynı', vFixed: 'Çevrimdışı okumayla {n} fark bulundu — PDF\'in kendi yazısındaki rakamlar kullanıldı (toplamlar tutuyor)',
      vFixedWhole: 'Yapay zeka okuması tutarsızdı ({n} fark) — çevrimdışı okuma kullanıldı (toplamlar tutuyor)', vDiff: 'Çevrimdışı okumayla {n} fark var — işaretli satırları kontrol edin',
      vNone: 'Çevrimdışı teyit yapılamadı (PDF\'te yazı katmanı yok — taranmış belge)', vShow: 'Farkları göster', vHide: 'Farkları gizle', vLine: '{f}: yapay zeka {a} · çevrimdışı {b}',
      vCount: 'Kalem sayısı', vRow: '{i}. satır {k}', vk_qty: 'miktar', vk_price: 'birim fiyat', vk_amount: 'tutar', vk_vat: 'KDV %', vk_code: 'stok kodu',
      vt_subtotal: 'Ara toplam', vt_discount: 'Toplam iskonto', vt_vat: 'Hesaplanan KDV', vt_total: 'Vergiler dahil toplam', vt_payable: 'Ödenecek tutar',
      vm_number: 'Fatura no', vm_date: 'Fatura tarihi', vm_ettn: 'ETTN', vb_tax_no: 'Alıcı VKN', vs_tax_no: 'Satıcı VKN',
      useAi: 'Yapay zeka okumasını kullan', useOff: 'Çevrimdışı okumayı kullan', rereadAi: 'Yapay zekayla tekrar oku',
      impTitle: 'PDF\'den okunan bilgiler', impApply: 'Faturaya aktar', impSideBuyer: 'Müşteri = SAYIN (alıcı)', impSideSeller: 'Müşteri = Satıcı',
      impCustFound: 'Kayıtlı müşteri: {n} — eksik bilgileri tamamlanır', impCustNew: 'Yeni müşteri olarak kaydedilecek', impNewProduct: 'Yeni ürün', impMatch: 'Ürün kaydı',
      impCurUnknown: 'Belgenin para birimini seçin. Desteklenmeyen para birimleri çevrilmez.', impMetaHint: 'İşaretli bilgiler faturaya alınır. Fatura No ve ETTN sizde yeniden üretilir.',
      impTotals: 'Kalemlerin toplamı {a} · PDF\'deki ara toplam {b}',
      custSearch: 'Ad, VKN, telefon, il…', custImport: 'Eski faturalardan aktar', custImportHint: 'Eski faturalardaki alıcıları müşteri listesine ekler (aynı VKN / ad bir kez)', custImported: '{n} müşteri eklendi',
      custNewBtn: 'Yeni müşteri', custEmpty: 'Henüz müşteri yok. Fatura kesildiğinde ya da PDF\'den okunduğunda alıcı otomatik eklenir.', custInvoices: 'Faturalar', custInvoice: 'Fatura kes',
      custDel: 'Bu müşteri silinsin mi? (Silinenler kutusundan geri alınabilir)', custDelUsed: 'Bu müşterinin {n} faturası var. Faturalar bozulmaz (müşteri bilgisi faturada kayıtlı). Silinsin mi?',
      custHistory: 'Faturaları', custNoInv: 'Bu müşteriye henüz fatura kesilmedi.',
      prodSearch: 'Ürün adı, stok kodu, depo…', prodNewBtn: 'Yeni ürün', prodHint: 'Faturaya giren her ürün buraya otomatik kaydedilir; aynı ürün stok kodu ya da adıyla tanınır. Stok sayfasındaki ürünlerle aynı listedir.',
      prodEmpty: 'Henüz ürün yok.', prodLast: 'Son satış', prodDel: 'Bu ürün silinsin mi?', prodDelUsed: 'Bu ürün {n} faturada geçiyor. Faturalar bozulmaz. Silinsin mi?',
      prodPrices: 'Fiyat ve satış geçmişi', prodNoHist: 'Henüz fiyat kaydı yok.', prodSource: 'Kaynak', prodManual: 'Elle', prodSold: 'Toplam {q} satıldı · {n} müşteri · {i} fatura satırı', errProdName: 'Ürün adını yazın.',
      sLogo2: 'İkinci logo (marka / mağaza)', sLogo2Hint: 'Faturanın sağ üstünde fatura bilgilerinin yanında görünür (isteğe bağlı).', logo2None: 'İkinci logo yok.',
      sLayout: 'Fatura düzeni', sLayoutHint: 'Alanları açıp kapatın, adlarını değiştirin, sıralayın, yeni alan ekleyin. Ad boşsa faturanın dilindeki standart ad yazılır. 🔒 alanlar zorunludur (yalnız adı değişir).',
      layCols: 'Kalem sütunları', layColsHint: 'KDV sütunu açıksa her satırın KDV oranı ayrı girilir (e-Fatura gibi). Birim sütunu kapalıysa birim miktarın yanına yazılır (5 Adet).',
      layMeta: 'Fatura bilgileri', layCust: 'Müşteri alanları', layCustHint: 'Faturadaki müşteri bloğu ve müşteri kartı bu alanları kullanır.', layProd: 'Ürün kartı alanları',
      layQr: 'Faturaya karekod (QR) bas', layBarcode: 'Faturaya barkod bas (ETTN)', layLocked: 'Zorunlu alan', layCustom: 'özel', layReset: 'Standart düzene dön',
      dVatHint: 'Yeni kalemlerin KDV oranı (ör. 20)'
    },
    en: {
      tabInv: 'Invoices', tabCust: 'Customers', tabProd: 'Products', tplEfatura: 'e-Invoice (GİB layout)', unitPcs: 'pcs', unitHour: 'hours',
      fromPdf: 'Fill from PDF', fromPdfHint: 'Reads a PDF invoice and fills the customer, invoice details, products and prices (AI first, offline when there is no internet)',
      secCustomer: 'Customer', secInfo: 'Invoice details', custLinked: 'Saved customer', custNew: 'New customer — added to the list when saved', custFromOld: 'from an old invoice', custPick: 'Customers and contacts', custPerson: 'Contacts',
      ettnNew: 'Generate a new ETTN', vatCalc: 'Calculated VAT',
      pdfApplied: 'Filled from the PDF — check and save', pdfNoReader: 'The PDF reader could not be loaded.', pdfReading: 'Reading the PDF…', pdfAi: 'AI is reading…', pdfOffline: 'Reading offline…',
      pdfScanned: 'This PDF is a scanned image and cannot be read offline. Connect to the internet and try with an AI key.', pdfNothing: 'No invoice data found in the PDF.', pdfFail: 'The PDF could not be read.',
      pdfSrcAi: 'Read with AI', pdfSrcOffline: 'Read offline', pdfNoNet: 'no internet', pdfNoKey: 'no AI key (Settings → Assistant)', pdfBadKey: 'invalid AI key',
      pdfWhy_skip: 'no AI key or AI turned off (Settings → Assistant)', pdfWhy_key: 'invalid AI key', pdfWhy_net: 'could not reach the internet', pdfWhy_timeout: 'the AI did not answer in time',
      pdfWhy_quota: 'AI usage quota exhausted', pdfWhy_empty: 'the AI returned an empty result', pdfWhy_fail: 'the AI could not read it', pdfWhy_cancel: 'did not wait for the AI',
      pdfVerify: 'Cross-checking with the offline reading…', pdfSkipAi: 'Read offline without waiting', pdfSec: '{s} s',
      vMatch: 'Verified by the offline reading — figures match exactly', vFixed: '{n} difference(s) found by the offline reading — figures taken from the PDF\'s own text (totals reconcile)',
      vFixedWhole: 'The AI reading was inconsistent ({n} differences) — the offline reading is used (totals reconcile)', vDiff: '{n} difference(s) from the offline reading — check the highlighted lines',
      vNone: 'Offline cross-check not possible (the PDF has no text layer — scanned document)', vShow: 'Show differences', vHide: 'Hide differences', vLine: '{f}: AI {a} · offline {b}',
      vCount: 'Number of lines', vRow: 'line {i} {k}', vk_qty: 'quantity', vk_price: 'unit price', vk_amount: 'amount', vk_vat: 'VAT %', vk_code: 'stock code',
      vt_subtotal: 'Subtotal', vt_discount: 'Total discount', vt_vat: 'Calculated VAT', vt_total: 'Total incl. taxes', vt_payable: 'Amount payable',
      vm_number: 'Invoice no.', vm_date: 'Invoice date', vm_ettn: 'ETTN', vb_tax_no: 'Buyer tax no.', vs_tax_no: 'Seller tax no.',
      useAi: 'Use the AI reading', useOff: 'Use the offline reading', rereadAi: 'Read again with AI',
      impTitle: 'Data read from the PDF', impApply: 'Apply to invoice', impSideBuyer: 'Customer = bill-to (buyer)', impSideSeller: 'Customer = seller',
      impCustFound: 'Saved customer: {n} — missing details are completed', impCustNew: 'Will be saved as a new customer', impNewProduct: 'New product', impMatch: 'Product record',
      impCurUnknown: 'Select the document currency. Unsupported currencies are not converted.', impMetaHint: 'Ticked details are taken over. The invoice number and ETTN are generated here.',
      impTotals: 'Lines total {a} · subtotal on the PDF {b}',
      custSearch: 'Name, tax ID, phone, city…', custImport: 'Import from old invoices', custImportHint: 'Adds the buyers of old invoices to the customer list (same tax ID / name once)', custImported: '{n} customers added',
      custNewBtn: 'New customer', custEmpty: 'No customers yet. Buyers are added automatically when an invoice is issued or read from a PDF.', custInvoices: 'Invoices', custInvoice: 'New invoice',
      custDel: 'Delete this customer? (Can be restored from Deleted items)', custDelUsed: 'This customer has {n} invoices. The invoices stay intact (the customer details are stored on them). Delete?',
      custHistory: 'Invoices', custNoInv: 'No invoice issued to this customer yet.',
      prodSearch: 'Product name, stock code, warehouse…', prodNewBtn: 'New product', prodHint: 'Every product on an invoice is saved here automatically; the same product is recognised by its stock code or name. It is the same list as the Stock page.',
      prodEmpty: 'No products yet.', prodLast: 'Last sale', prodDel: 'Delete this product?', prodDelUsed: 'This product appears on {n} invoices. The invoices stay intact. Delete?',
      prodPrices: 'Price and sales history', prodNoHist: 'No price records yet.', prodSource: 'Source', prodManual: 'Manual', prodSold: '{q} sold in total · {n} customers · {i} invoice lines', errProdName: 'Enter the product name.',
      sLogo2: 'Second logo (brand / store)', sLogo2Hint: 'Shown at the top right next to the invoice details (optional).', logo2None: 'No second logo.',
      sLayout: 'Invoice layout', sLayoutHint: 'Turn fields on or off, rename, reorder or add new fields. If the name is empty, the standard name in the invoice language is used. 🔒 fields are required (only the name can change).',
      layCols: 'Line columns', layColsHint: 'With the VAT column on, each line has its own VAT rate (as on an e-invoice). With the Unit column off, the unit is written next to the quantity (5 pcs).',
      layMeta: 'Invoice details', layCust: 'Customer fields', layCustHint: 'The customer block on the invoice and the customer card use these fields.', layProd: 'Product card fields',
      layQr: 'Print a QR code on the invoice', layBarcode: 'Print a barcode on the invoice (ETTN)', layLocked: 'Required field', layCustom: 'custom', layReset: 'Back to the standard layout',
      dVatHint: 'VAT rate of new lines (e.g. 20)'
    },
    ar: {
      tabInv: 'الفواتير', tabCust: 'العملاء', tabProd: 'المنتجات', tplEfatura: 'فاتورة إلكترونية (نموذج GİB)', unitPcs: 'قطعة', unitHour: 'ساعة',
      fromPdf: 'التعبئة من PDF', fromPdfHint: 'يقرأ فاتورة PDF ويعبّئ بيانات العميل والفاتورة والمنتجات والأسعار تلقائياً (بالذكاء الاصطناعي أولاً، ودون اتصال عند انقطاع الإنترنت)',
      secCustomer: 'العميل', secInfo: 'بيانات الفاتورة', custLinked: 'عميل مسجَّل', custNew: 'عميل جديد — يُضاف إلى القائمة عند الحفظ', custFromOld: 'من فاتورة سابقة', custPick: 'العملاء وجهات الاتصال', custPerson: 'جهات الاتصال',
      ettnNew: 'توليد رقم ETTN جديد', vatCalc: 'ضريبة القيمة المضافة المحتسبة',
      pdfApplied: 'عُبّئت البيانات من PDF — راجعها ثم احفظ', pdfNoReader: 'تعذّر تحميل قارئ PDF.', pdfReading: 'جارٍ قراءة ملف PDF…', pdfAi: 'الذكاء الاصطناعي يقرأ…', pdfOffline: 'القراءة دون اتصال…',
      pdfScanned: 'هذا الملف صورة ممسوحة ضوئياً ولا يمكن قراءته دون اتصال. اتصل بالإنترنت وحاول بمفتاح الذكاء الاصطناعي.', pdfNothing: 'لم يُعثر على بيانات فاتورة في الملف.', pdfFail: 'تعذّرت قراءة ملف PDF.',
      pdfSrcAi: 'قُرئ بالذكاء الاصطناعي', pdfSrcOffline: 'قُرئ دون اتصال', pdfNoNet: 'لا يوجد إنترنت', pdfNoKey: 'لا يوجد مفتاح ذكاء اصطناعي (الإعدادات ← المساعد)', pdfBadKey: 'مفتاح الذكاء الاصطناعي غير صالح',
      pdfWhy_skip: 'لا يوجد مفتاح ذكاء اصطناعي أو أنه معطّل (الإعدادات ← المساعد)', pdfWhy_key: 'مفتاح الذكاء الاصطناعي غير صالح', pdfWhy_net: 'تعذّر الوصول إلى الإنترنت', pdfWhy_timeout: 'لم يستجب الذكاء الاصطناعي في الوقت المحدد',
      pdfWhy_quota: 'نفدت حصة استخدام الذكاء الاصطناعي', pdfWhy_empty: 'أعاد الذكاء الاصطناعي نتيجة فارغة', pdfWhy_fail: 'تعذّرت القراءة بالذكاء الاصطناعي', pdfWhy_cancel: 'لم يُنتظر الذكاء الاصطناعي',
      pdfVerify: 'جارٍ المطابقة مع القراءة دون اتصال…', pdfSkipAi: 'القراءة دون اتصال دون انتظار', pdfSec: '{s} ث',
      vMatch: 'تم التحقق بالقراءة دون اتصال — الأرقام متطابقة تماماً', vFixed: 'وُجد {n} اختلاف بالقراءة دون اتصال — اعتُمدت الأرقام من نص الملف نفسه (المجاميع متطابقة)',
      vFixedWhole: 'قراءة الذكاء الاصطناعي غير متّسقة ({n} اختلاف) — اعتُمدت القراءة دون اتصال (المجاميع متطابقة)', vDiff: 'يوجد {n} اختلاف عن القراءة دون اتصال — راجع البنود المميَّزة',
      vNone: 'تعذّر التحقق دون اتصال (لا توجد طبقة نصية في الملف — مستند ممسوح ضوئياً)', vShow: 'عرض الاختلافات', vHide: 'إخفاء الاختلافات', vLine: '{f}: الذكاء الاصطناعي {a} · دون اتصال {b}',
      vCount: 'عدد البنود', vRow: 'البند {i} — {k}', vk_qty: 'الكمية', vk_price: 'سعر الوحدة', vk_amount: 'المبلغ', vk_vat: 'نسبة ض.ق.م %', vk_code: 'رمز المخزون',
      vt_subtotal: 'المجموع الفرعي', vt_discount: 'إجمالي الخصم', vt_vat: 'ضريبة القيمة المضافة المحتسبة', vt_total: 'الإجمالي شاملاً الضرائب', vt_payable: 'المبلغ المستحق الدفع',
      vm_number: 'رقم الفاتورة', vm_date: 'تاريخ الفاتورة', vm_ettn: 'ETTN', vb_tax_no: 'الرقم الضريبي للمشتري', vs_tax_no: 'الرقم الضريبي للبائع',
      useAi: 'استخدام قراءة الذكاء الاصطناعي', useOff: 'استخدام القراءة دون اتصال', rereadAi: 'إعادة القراءة بالذكاء الاصطناعي',
      impTitle: 'البيانات المقروءة من PDF', impApply: 'نقل إلى الفاتورة', impSideBuyer: 'العميل = المشتري (السيد/ة)', impSideSeller: 'العميل = البائع',
      impCustFound: 'عميل مسجَّل: {n} — تُستكمل بياناته الناقصة', impCustNew: 'سيُسجَّل عميلاً جديداً', impNewProduct: 'منتج جديد', impMatch: 'سجل المنتج',
      impCurUnknown: 'اختر عملة المستند. لا تُحوّل العملات غير المدعومة.', impMetaHint: 'تُنقل البيانات المحددة إلى الفاتورة. يُولَّد رقم الفاتورة ورقم ETTN هنا من جديد.',
      impTotals: 'مجموع البنود {a} · المجموع الفرعي في الملف {b}',
      custSearch: 'الاسم، الرقم الضريبي، الهاتف، المدينة…', custImport: 'استيراد من الفواتير السابقة', custImportHint: 'يضيف مشتري الفواتير السابقة إلى قائمة العملاء (مرة واحدة لكل رقم ضريبي / اسم)', custImported: 'أُضيف {n} عميل',
      custNewBtn: 'عميل جديد', custEmpty: 'لا يوجد عملاء بعد. يُضاف المشتري تلقائياً عند إصدار فاتورة أو قراءتها من PDF.', custInvoices: 'الفواتير', custInvoice: 'إصدار فاتورة',
      custDel: 'حذف هذا العميل؟ (يمكن استعادته من المحذوفات)', custDelUsed: 'لهذا العميل {n} فاتورة. لا تتأثر الفواتير (بيانات العميل محفوظة فيها). هل تريد الحذف؟',
      custHistory: 'فواتيره', custNoInv: 'لم تُصدر لهذا العميل فاتورة بعد.',
      prodSearch: 'اسم المنتج، رمز المخزون، المستودع…', prodNewBtn: 'منتج جديد', prodHint: 'يُسجَّل هنا تلقائياً كل منتج يرد في فاتورة، ويُعرف المنتج نفسه برمز المخزون أو الاسم. وهي القائمة نفسها في صفحة المخزون.',
      prodEmpty: 'لا توجد منتجات بعد.', prodLast: 'آخر بيع', prodDel: 'حذف هذا المنتج؟', prodDelUsed: 'يرد هذا المنتج في {n} فاتورة. لا تتأثر الفواتير. هل تريد الحذف؟',
      prodPrices: 'سجل الأسعار والمبيعات', prodNoHist: 'لا توجد سجلات أسعار بعد.', prodSource: 'المصدر', prodManual: 'يدوي', prodSold: 'المباع إجمالاً {q} · {n} عميل · {i} بند فاتورة', errProdName: 'اكتب اسم المنتج.',
      sLogo2: 'الشعار الثاني (العلامة التجارية / المتجر)', sLogo2Hint: 'يظهر أعلى اليمين بجانب بيانات الفاتورة (اختياري).', logo2None: 'لا يوجد شعار ثانٍ.',
      sLayout: 'تخطيط الفاتورة', sLayoutHint: 'فعّل الحقول أو أوقفها، وغيّر أسماءها وترتيبها، وأضف حقولاً جديدة. إذا تُرك الاسم فارغاً يُكتب الاسم القياسي بلغة الفاتورة. الحقول 🔒 إلزامية (يتغير اسمها فقط).',
      layCols: 'أعمدة البنود', layColsHint: 'عند تفعيل عمود الضريبة تُدخل نسبة الضريبة لكل بند على حدة (كما في الفاتورة الإلكترونية). عند إيقاف عمود الوحدة تُكتب الوحدة بجانب الكمية (5 قطع).',
      layMeta: 'بيانات الفاتورة', layCust: 'حقول العميل', layCustHint: 'تستخدم كتلة العميل في الفاتورة وبطاقة العميل هذه الحقول.', layProd: 'حقول بطاقة المنتج',
      layQr: 'طباعة رمز QR على الفاتورة', layBarcode: 'طباعة باركود على الفاتورة (ETTN)', layLocked: 'حقل إلزامي', layCustom: 'مخصص', layReset: 'العودة إلى التخطيط القياسي',
      dVatHint: 'نسبة الضريبة للبنود الجديدة (مثلاً 20)'
    }
  };
  ['tr', 'en', 'ar'].forEach(function (l) { Object.keys(TX2[l]).forEach(function (k) { TX[l][k] = TX2[l][k]; }); });
  // v1.61: döviz çevirisi + PDF içe aktarmada toplu aktif / pasif
  var TX3 = {
    tr: {
      fxAuto: 'Suriye piyasası',
      fxHand: 'Elle gir',
      fxLive: 'Kur değişince fatura fiyatlarını güncelle',
      impConflict: 'Belge {a}, fatura {b}. Otomatik çeviri yapılmadı. Belgeyi yeni faturaya aktarın veya önce faturanın para birimini değiştirin.',
      impCheck: 'Hesaplanan {a} · Belgede {b}',
      impCheckLine: 'Satır tutarını kontrol edin',
      impReview: 'Tutarlar uyuşmuyor. Seçili satırları bu değerlerle aktarmak istiyor musunuz?',
      fxVia: 'Ara fiyat {amount}',
      fxApplied: 'Uygulanan kur',
      impGross: 'Belgedeki birim fiyat',
      fxTitle: 'Döviz kuru', fxRefresh: 'Kuru internetten güncelle', fxBusy: 'Kur alınıyor…', fxOnline: 'internet', fxStored: 'son kayıt', fxManual: 'elle girildi',
      fxWhole: "Tüm faturayı {c} para birimine çevir", fxRowFrom: "Bu kalemin fiyatı {from} cinsinden girildi. {to} para birimine çevir", fxOriginal: "Asıl fiyat {amount}", fxRowDone: "Kalemin fiyatı {c} para birimine çevrildi.",
      fxMarketError: 'Suriye piyasasından güncel kur alınamadı. Tekrar deneyin veya faturayı mevcut para biriminde kullanın.', impMixedCurrency: 'Belgelerde farklı para birimleri var. Her para biriminin belgelerini ayrı aktarın.', fxNone: 'Kayıtlı kur yok', fxMissing: 'Bu işlem için gereken kurları sıfırdan büyük girin.',
      fxHint: 'Önce USD, sonra SYP seçerek iki adımda çevirebilirsiniz. İlk para birimine dönünce asıl fiyat geri gelir.',
      fxDone: '{n} kalem {c} birimine çevrildi',
      fxFromLbl: 'Fiyatlar şu birimde girildiyse:', fxConvertTo: 'Hepsini {c} birimine çevir',
      impSrcCur: 'PDF\'teki fiyatların para birimi', impCurHint: 'Belgedeki para birimi korunur. Dönüşüm için aktardıktan sonra faturanın para birimini değiştirin.',
      statusField: 'Ödeme durumu damgası', statusOn: 'Durum damgası', statusOff: 'Damgasız', statusFieldHint: 'Yalnız bu fatura için. Damgasızda «Ödendi / Ödenmedi / Kısmi ödeme» yazısı faturada görünmez.',
      statusDefault: 'Yeni faturalarda ödeme durumu damgası (Ödendi / Ödenmedi) görünsün',
      vatField: 'KDV', vatOn: 'KDV\'li', vatOff: 'KDV\'siz', vatFieldHint: 'Yalnız bu fatura için. KDV\'sizde KDV oranı / tutarı sütunları ve toplamdaki KDV satırları faturada hiç görünmez, KDV hesaplanmaz.',
      vatDefault: 'Yeni faturalar KDV\'li olsun (kapalıysa KDV\'siz başlar)',
      codeField: 'Kodlar', codeQr: 'Karekod (QR)', codeBc: 'Barkod', codeFieldHint: 'Yalnız bu fatura için; tıklayarak açıp kapatın. Bütün faturalarda kapatmak için: Fatura ayarları → Fatura düzeni.',
      impAllOff: 'Tümünü pasif yap', impAllOn: 'Tümünü aktif yap', impActive: '{a} / {b} aktif', impOffHint: 'Pasif ürünler faturaya ve ürün kayıtlarına girmez; silinmez, tekrar aktif yapılabilir.'
    },
    en: {
      fxAuto: 'Syrian market',
      fxHand: 'Manual',
      fxLive: 'Update invoice prices when rates change',
      impConflict: 'The document is in {a} and the invoice is in {b}. No conversion was made. Import into a new invoice or change the invoice currency first.',
      impCheck: 'Calculated {a} · Document {b}',
      impCheckLine: 'Check line amount',
      impReview: 'The amounts differ. Import the selected lines with these values?',
      fxVia: 'Intermediate price {amount}',
      fxApplied: 'Applied rate',
      impGross: 'Document unit price',
      fxTitle: 'Exchange rate', fxRefresh: 'Update the rate from the internet', fxBusy: 'Fetching the rate…', fxOnline: 'internet', fxStored: 'last saved', fxManual: 'entered manually',
      fxWhole: "Convert the entire invoice to {c}", fxRowFrom: "This line price was entered in {from}. Convert it to {to}", fxOriginal: "Original price {amount}", fxRowDone: "Line price converted to {c}.",
      fxMarketError: 'Could not get the current Syrian market rate. Try again or keep the current invoice currency.', impMixedCurrency: 'The documents use different currencies. Import each currency separately.', fxNone: 'No saved rate', fxMissing: 'Enter a positive rate for each required currency.',
      fxHint: 'Select USD and then SYP for two steps. Returning to the original currency restores the original price.',
      fxDone: '{n} items converted to {c}',
      fxFromLbl: 'If the prices were entered in:', fxConvertTo: 'Convert all to {c}',
      impSrcCur: 'Currency of the prices in the PDF', impCurHint: 'Prices stay in the document currency. To convert them, change the invoice currency after import.',
      statusField: 'Payment status stamp', statusOn: 'Status stamp', statusOff: 'No stamp', statusFieldHint: 'For this invoice only. Without the stamp, «Paid / Unpaid / Partly paid» is not shown on the invoice.',
      statusDefault: 'Show the payment status stamp (Paid / Unpaid) on new invoices',
      vatField: 'VAT', vatOn: 'With VAT', vatOff: 'No VAT', vatFieldHint: 'For this invoice only. Without VAT, the VAT rate / amount columns and the VAT lines in the totals are not shown at all and no VAT is calculated.',
      vatDefault: 'New invoices include VAT (when off they start without VAT)',
      codeField: 'Codes', codeQr: 'QR code', codeBc: 'Barcode', codeFieldHint: 'For this invoice only; click to turn on or off. To turn them off on all invoices: Invoice settings → Invoice layout.',
      impAllOff: 'Deactivate all', impAllOn: 'Activate all', impActive: '{a} / {b} active', impOffHint: 'Inactive items are left out of the invoice and the product records; they are not deleted and can be activated again.'
    },
    ar: {
      fxAuto: 'السوق السورية',
      fxHand: 'إدخال يدوي',
      fxLive: 'تحديث أسعار الفاتورة عند تغيير سعر الصرف',
      impConflict: 'عملة المستند {a} وعملة الفاتورة {b}. لم يتم التحويل. استورد المستند في فاتورة جديدة أو غيّر عملة الفاتورة أولاً.',
      impCheck: 'المحسوب {a} · في المستند {b}',
      impCheckLine: 'تحقق من مبلغ البند',
      impReview: 'المبالغ غير متطابقة. هل تريد استيراد البنود المحددة بهذه القيم؟',
      fxVia: 'السعر الوسيط {amount}',
      fxApplied: 'سعر الصرف المطبّق',
      impGross: 'سعر الوحدة في المستند',
      fxTitle: 'سعر الصرف', fxRefresh: 'تحديث السعر من الإنترنت', fxBusy: 'جارٍ جلب السعر…', fxOnline: 'الإنترنت', fxStored: 'آخر سعر محفوظ', fxManual: 'أُدخل يدوياً',
      fxWhole: "تحويل الفاتورة بالكامل إلى {c}", fxRowFrom: "سعر هذا البند مدخل بـ {from}. حوّله إلى {to}", fxOriginal: "السعر الأصلي {amount}", fxRowDone: "حُوّل سعر البند إلى {c}.",
      fxMarketError: 'تعذّر جلب سعر السوق السوري الحالي. أعد المحاولة أو استخدم عملة الفاتورة الحالية.', impMixedCurrency: 'تستخدم المستندات عملات مختلفة. استورد مستندات كل عملة على حدة.', fxNone: 'لا يوجد سعر محفوظ', fxMissing: 'أدخل قيمة موجبة لكل سعر صرف مطلوب.',
      fxHint: 'اختر USD ثم SYP للتحويل على مرحلتين. عند الرجوع إلى العملة الأصلية يعود السعر الأصلي.',
      fxDone: 'تم تحويل {n} بند إلى {c}',
      fxFromLbl: 'إذا أُدخلت الأسعار بعملة:', fxConvertTo: 'تحويل الكل إلى {c}',
      impSrcCur: 'عملة الأسعار في ملف PDF', impCurHint: 'تبقى الأسعار بعملة المستند. للتحويل غيّر عملة الفاتورة بعد الاستيراد.',
      statusField: 'ختم حالة الدفع', statusOn: 'ختم الحالة', statusOff: 'بدون ختم', statusFieldHint: 'لهذه الفاتورة فقط. بدون الختم لا تظهر عبارة «مدفوعة / غير مدفوعة / مدفوعة جزئياً» على الفاتورة.',
      statusDefault: 'إظهار ختم حالة الدفع (مدفوعة / غير مدفوعة) في الفواتير الجديدة',
      vatField: 'ضريبة القيمة المضافة', vatOn: 'مع الضريبة', vatOff: 'بدون ضريبة', vatFieldHint: 'لهذه الفاتورة فقط. بدون الضريبة لا تظهر أعمدة نسبة الضريبة ومبلغها ولا أسطر الضريبة في الإجمالي، ولا تُحتسب الضريبة.',
      vatDefault: 'الفواتير الجديدة تتضمن ضريبة القيمة المضافة (عند الإيقاف تبدأ بدون ضريبة)',
      codeField: 'الرموز', codeQr: 'رمز QR', codeBc: 'الباركود', codeFieldHint: 'لهذه الفاتورة فقط؛ انقر للتشغيل أو الإيقاف. لإيقافها في جميع الفواتير: إعدادات الفاتورة ← تخطيط الفاتورة.',
      impAllOff: 'إلغاء تفعيل الكل', impAllOn: 'تفعيل الكل', impActive: '{a} / {b} مفعّل', impOffHint: 'البنود غير المفعّلة لا تدخل الفاتورة ولا سجلات المنتجات؛ لا تُحذف ويمكن تفعيلها مجدداً.'
    }
  };
  ['tr', 'en', 'ar'].forEach(function (l) { Object.keys(TX3[l]).forEach(function (k) { TX[l][k] = TX3[l][k]; }); });
  // v1.62: kâr ekleme (toplu / tekli)
  var TX4 = {
    tr: {
      mkTitle: 'Kâr ekle', mkRate: 'Kâr oranı (%)', mkAll: 'Tüm kalemlere uygula', mkClear: 'Kârı kaldır', mkClearAll: 'Tüm kârları kaldır',
      mkHint: 'Kâr her zaman kalemin ilk (kârsız) fiyatı üzerinden hesaplanır; tekrar uygulanınca üst üste binmez. Tek bir kalem için fiyatın yanındaki ％ düğmesini kullanın. Fiyatı elle değiştirirseniz o kalemin kârı sıfırlanır. Ürün kayıtlarındaki fiyatlar değişmez.',
      mkSum: '{n} kalemde kâr var · Eklenen kâr: {a}', mkNone: 'Henüz kâr eklenmedi', mkDone: '{n} kaleme %{r} kâr eklendi', mkRemoved: 'Kâr kaldırıldı, ilk fiyatlar geri geldi',
      mkLine: 'Bu kaleme kâr ekle', mkApply: 'Uygula', mkBase: 'Kârsız fiyat', mkTot: 'Dahil kâr', mkBad: 'Geçerli bir kâr oranı yazın (ör. 15)', mkEmpty: 'Fiyatı olan kalem yok'
    },
    en: {
      mkTitle: 'Add profit', mkRate: 'Profit rate (%)', mkAll: 'Apply to all lines', mkClear: 'Remove profit', mkClearAll: 'Remove all profit',
      mkHint: 'Profit is always calculated on the line\'s original (no-profit) price, so applying it again does not stack. For a single line use the ％ button next to its price. If you edit a price by hand, that line\'s profit is reset. Saved product prices are not changed.',
      mkSum: '{n} lines with profit · Profit added: {a}', mkNone: 'No profit added yet', mkDone: '{r}% profit added to {n} lines', mkRemoved: 'Profit removed, original prices restored',
      mkLine: 'Add profit to this line', mkApply: 'Apply', mkBase: 'Price without profit', mkTot: 'Profit included', mkBad: 'Enter a valid profit rate (e.g. 15)', mkEmpty: 'No lines with a price'
    },
    ar: {
      mkTitle: 'إضافة هامش ربح', mkRate: 'نسبة الربح (%)', mkAll: 'تطبيق على جميع البنود', mkClear: 'إزالة الربح', mkClearAll: 'إزالة كل الأرباح',
      mkHint: 'يُحسب الربح دائماً على السعر الأصلي للبند (دون ربح)، فلا يتراكم عند إعادة تطبيقه. لبند واحد استخدم زر ％ بجانب سعره. إذا عدّلت السعر يدوياً يُلغى ربح ذلك البند. أسعار المنتجات المحفوظة لا تتغير.',
      mkSum: '{n} بنود بها ربح · الربح المضاف: {a}', mkNone: 'لم يُضف أي ربح بعد', mkDone: 'أُضيف ربح بنسبة {r}% إلى {n} بنود', mkRemoved: 'أُزيل الربح وعادت الأسعار الأصلية',
      mkLine: 'إضافة ربح لهذا البند', mkApply: 'تطبيق', mkBase: 'السعر دون ربح', mkTot: 'الربح المتضمَّن', mkBad: 'أدخل نسبة ربح صحيحة (مثلاً 15)', mkEmpty: 'لا توجد بنود لها سعر'
    }
  };
  ['tr', 'en', 'ar'].forEach(function (l) { Object.keys(TX4[l]).forEach(function (k) { TX[l][k] = TX4[l][k]; }); });
  Object.assign(TX.tr, {"mergeInvoices":"Faturaları birleştir","mergeSelect":"{n} numaralı faturayı seç","mergeDocument":"Dışarıdan fatura ekle","mergeRate":"Dönüşüm kurunu girin","mergeReview":"Birleştirilmiş faturanın tutarlarını, indirimi ve KDV’yi kaydetmeden önce kontrol edin.","productTarget":"Ürün çeviri dili","productTranslate":"Satırı çevir","productTranslateAll":"Tüm ürünleri çevir","productRestore":"Özgün adı getir","productTranslated":"{n} ürün adı çevrildi.","productCheck":"{n} ürün adı değişti. Diğer adları ve çevirileri kontrol edin."});
  Object.assign(TX.en, {"mergeInvoices":"Merge invoices","mergeSelect":"Select invoice {n}","mergeDocument":"Add external invoice","mergeRate":"Enter exchange rates","mergeReview":"Review the merged amounts, discount and VAT before saving.","productTarget":"Product translation language","productTranslate":"Translate row","productTranslateAll":"Translate all products","productRestore":"Restore original name","productTranslated":"Translated {n} product names.","productCheck":"Changed {n} product names. Review the other names and translations."});
  Object.assign(TX.ar, {"mergeInvoices":"دمج الفواتير","mergeSelect":"تحديد الفاتورة {n}","mergeDocument":"إضافة فاتورة خارجية","mergeRate":"أدخل أسعار الصرف","mergeReview":"راجع المبالغ والخصم والضريبة قبل حفظ الفاتورة المدمجة.","productTarget":"لغة ترجمة المنتجات","productTranslate":"ترجمة السطر","productTranslateAll":"ترجمة كل المنتجات","productRestore":"استعادة الاسم الأصلي","productTranslated":"تُرجم {n} من أسماء المنتجات.","productCheck":"تغيّر {n} من أسماء المنتجات. راجع الأسماء الأخرى والترجمات."});
  Object.assign(TX.tr, { copyInvoice: 'Faturayı kopyala', copiedDraft: 'Fatura kopyası', copyHint: 'Kaydettiğinizde ayrı bir fatura oluşturulur. İlk faturanın tahsilatları ve ekleri kopyaya aktarılmaz.' });
  Object.assign(TX.en, { copyInvoice: 'Copy invoice', copiedDraft: 'Invoice copy', copyHint: 'Saving creates a separate invoice. Payments and attachments from the original stay on the original invoice.' });
  Object.assign(TX.ar, { copyInvoice: 'نسخ الفاتورة', copiedDraft: 'نسخة من الفاتورة', copyHint: 'ينشئ الحفظ فاتورة منفصلة. تبقى الدفعات والمرفقات مرتبطة بالفاتورة الأصلية.' });
  Object.assign(TX.tr, { totalTarget: 'Hedef genel toplam', totalApply: 'Toplamı ayarla', totalBad: 'Geçerli bir hedef tutar girin.', totalPaid: 'Hedef, tahsil edilen {a} tutarının altında olamaz.', totalUnavailable: 'Hedefi hesaplamak için geçerli ürün fiyatları ve kurlar gerekli.', totalDiscount: 'İndirim %{r} · {a}', totalMarkup: 'Kalem fiyatlarına %{r} artış', totalSame: 'Genel toplam zaten hedefe eşit.', totalRounding: 'Yuvarlama farkı' });
  Object.assign(TX.en, { totalTarget: 'Target grand total', totalApply: 'Set total', totalBad: 'Enter a valid target amount.', totalPaid: 'The target must cover the {a} already collected.', totalUnavailable: 'Valid line prices and rates are required to calculate the target.', totalDiscount: 'Discount {r}% · {a}', totalMarkup: 'Line prices increased by {r}%', totalSame: 'The grand total already matches the target.', totalRounding: 'Rounding adjustment' });
  Object.assign(TX.ar, { totalTarget: 'الإجمالي المستهدف', totalApply: 'ضبط الإجمالي', totalBad: 'أدخل مبلغًا مستهدفًا صالحًا.', totalPaid: 'يجب ألا يقل المبلغ المستهدف عن {a} المحصّلة.', totalUnavailable: 'يلزم توفر أسعار بنود وأسعار صرف صالحة لحساب الإجمالي المستهدف.', totalDiscount: 'خصم {r}% · {a}', totalMarkup: 'زيادة أسعار البنود بنسبة {r}%', totalSame: 'الإجمالي يساوي المبلغ المستهدف.', totalRounding: 'فرق التقريب' });

  // v1.63: çıktı akışı (dil → önizle / düzelt → PDF) ve ürün adı çevirisi
  var TX5 = {
    tr: {
      pvStepLang: 'Çıktı dili', pvStepNames: 'Ürün adları', pvStepEdit: 'Önizle ve düzelt', pvNamesKeep: 'Olduğu gibi bırak', pvNamesTr: 'Seçilen dile çevir',
      pvNamesBusy: 'Ürün adları çevriliyor…', pvNamesAi: 'Yapay zekâ ile çevrildi', pvNamesOffline: 'İnternet / yapay zekâ yok: çevrimdışı teknik sözlükle çevrildi, gerekirse düzeltin',
      pvNamesSame: 'Ürün adları zaten Türkçe', pvKeepCodes: 'Orijinal kodları koru', pvKeepCodesHint: 'Açıksa belgedeki kodlar aynen kalır (ör. MK5). Kapalıysa uluslararası karşılığı yazılır (MK5 → MT5).', pvAbbr: 'Yorumlanan kısaltmalar', pvAbbrHint: 'kontrol edin; yanlışsa «Düzelt» ile değiştirin, düzeltmeniz sonraki faturalarda kullanılır', pvEditOn: 'Düzelt', pvEditOff: 'Düzeltmeyi bitir',
      pvEditHint: 'Önizlemedeki herhangi bir yazıya tıklayıp düzeltebilirsiniz; düzeltmeler PDF\'e aynen girer. Dil ya da şablon değişirse düzeltmeler sıfırlanır.',
      pvEditLost: 'Dil / şablon değişti, önizlemedeki düzeltmeler sıfırlandı', pvPdf: 'PDF olarak kaydet'
    },
    en: {
      pvStepLang: 'Output language', pvStepNames: 'Product names', pvStepEdit: 'Preview and correct', pvNamesKeep: 'Keep as they are', pvNamesTr: 'Translate to the selected language',
      pvNamesBusy: 'Translating product names…', pvNamesAi: 'Translated with AI', pvNamesOffline: 'No internet / AI: translated with the offline technical glossary, correct if needed',
      pvNamesSame: 'Product names are already in Turkish', pvKeepCodes: 'Keep original codes', pvKeepCodesHint: 'When on, codes stay exactly as in the document (e.g. MK5). When off, the international equivalent is used (MK5 → MT5).', pvAbbr: 'Interpreted abbreviations', pvAbbrHint: 'please check; if wrong, change it with «Correct» — your correction is reused on later invoices', pvEditOn: 'Correct', pvEditOff: 'Finish correcting',
      pvEditHint: 'Click any text in the preview to correct it; corrections go into the PDF exactly as shown. Changing the language or template resets them.',
      pvEditLost: 'Language / template changed, corrections in the preview were reset', pvPdf: 'Save as PDF'
    },
    ar: {
      pvStepLang: 'لغة المستند', pvStepNames: 'أسماء المنتجات', pvStepEdit: 'المعاينة والتصحيح', pvNamesKeep: 'إبقاؤها كما هي', pvNamesTr: 'ترجمتها إلى اللغة المختارة',
      pvNamesBusy: 'جارٍ ترجمة أسماء المنتجات…', pvNamesAi: 'تُرجمت بالذكاء الاصطناعي', pvNamesOffline: 'لا يوجد إنترنت / ذكاء اصطناعي: تُرجمت بالمعجم التقني دون اتصال، صحّحها عند الحاجة',
      pvNamesSame: 'أسماء المنتجات باللغة التركية أصلاً', pvKeepCodes: 'الإبقاء على الرموز الأصلية', pvKeepCodesHint: 'عند التفعيل تبقى الرموز كما في المستند (مثل MK5). وعند الإيقاف يُكتب المقابل الدولي (MK5 → MT5).', pvAbbr: 'اختصارات مُفسَّرة', pvAbbrHint: 'يرجى التحقق؛ إن كانت خاطئة فغيّرها عبر «تصحيح» — ويُعاد استخدام تصحيحك في الفواتير اللاحقة', pvEditOn: 'تصحيح', pvEditOff: 'إنهاء التصحيح',
      pvEditHint: 'انقر على أي نص في المعاينة لتصحيحه؛ تدخل التصحيحات إلى ملف PDF كما هي. تغيير اللغة أو القالب يلغي التصحيحات.',
      pvEditLost: 'تغيّرت اللغة / القالب، فأُلغيت التصحيحات في المعاينة', pvPdf: 'حفظ بصيغة PDF'
    }
  };
  ['tr', 'en', 'ar'].forEach(function (l) { Object.keys(TX5[l]).forEach(function (k) { TX[l][k] = TX5[l][k]; }); });
  // v1.64: kalıcı düzeltmeler, döviz kuru satırı (aç / kapa), çıktı para birimi çevirisi, dil denetimi
  var TX6 = {
    tr: {
      pvEditHint: 'Önizlemedeki herhangi bir yazıya tıklayıp düzeltin. Düzeltmeler bu faturaya kaydedilir, her dil için ayrı saklanır, şablon değişince de korunur ve PDF\'e aynen girer.',
      pvShape: 'Şekli düzelt', pvShapeHint: 'Bozulmuş düzeltmeleri onarır (başka hücreye kaymış yazılar, boşalmış hücreler) ve tabloyu sayfaya sığdırır. Bütün diller için.', pvShapeDone: '{n} bozuk düzeltme onarıldı, belge sayfaya sığdırıldı', pvShapeOk: 'Şekil düzgün: bozuk düzeltme yok, belge sayfaya sığıyor',
      pvEdits: '{n} düzeltme kayıtlı', pvEditsNone: 'Kayıtlı düzeltme yok', pvRevertAll: 'Tümünü orijinale döndür', pvRevertOne: 'Orijinale döndür',
      pvRevertAllQ: 'Bu dildeki bütün düzeltmeler silinip orijinal metin geri gelsin mi?', pvReverted: 'Orijinal metne dönüldü', pvSavedEd: 'Düzeltme kaydedildi',
      pvFx: 'Döviz kuru', pvCur: 'Para birimini çevir', pvCurOrig: 'asıl', pvRates: 'Kurlar (1 USD =)', pvRatesRefresh: 'Güncel kuru al',
      pvRatesBusy: 'Kur alınıyor…', pvRatesOnline: 'Güncel kur alındı', pvRatesOffline: 'İnternet yok: son kaydedilen kur kullanılıyor', pvRatesMissing: '{c} kuru yok — kuru elle yazın',
      pvCurNote: 'Çeviri yalnız bu çıktı içindir; faturanın kaydı ve kasadaki tutar {c} olarak kalır. Kullanılan kur bu faturayla saklanır.',
      pvLangWarn: 'Seçilen dilde olmayan yazı var (Arapça harf): {x}', layFx: 'Döviz kurunu faturada göster (varsayılan)', layFxHint: 'Kapalıyken kur satırı faturada görünmez; tek bir faturada önizlemedeki «Döviz kuru» kutusuyla açabilirsiniz.'
    },
    en: {
      pvEditHint: 'Click any text in the preview to correct it. Corrections are saved with this invoice, kept separately for each language, survive template changes and go into the PDF exactly as shown.',
      pvShape: 'Fix layout', pvShapeHint: 'Repairs damaged corrections (text that slid into another cell, emptied cells) and fits the table to the page. For every language.', pvShapeDone: '{n} damaged corrections repaired, document fitted to the page', pvShapeOk: 'Layout is fine: no damaged corrections, the document fits the page',
      pvEdits: '{n} corrections saved', pvEditsNone: 'No saved corrections', pvRevertAll: 'Restore all original text', pvRevertOne: 'Restore original',
      pvRevertAllQ: 'Delete all corrections in this language and restore the original text?', pvReverted: 'Original text restored', pvSavedEd: 'Correction saved',
      pvFx: 'Exchange rate', pvCur: 'Convert currency', pvCurOrig: 'original', pvRates: 'Rates (1 USD =)', pvRatesRefresh: 'Get current rate',
      pvRatesBusy: 'Getting rate…', pvRatesOnline: 'Current rate received', pvRatesOffline: 'No internet: using the last saved rate', pvRatesMissing: 'No {c} rate — enter it manually',
      pvCurNote: 'The conversion is for this output only; the invoice record and the cash amount stay in {c}. The rate used is saved with this invoice.',
      pvLangWarn: 'Text not in the selected language (Arabic letters): {x}', layFx: 'Show the exchange rate on invoices (default)', layFxHint: 'When off, the rate line is not printed; turn it on for a single invoice with the «Exchange rate» box in the preview.'
    },
    ar: {
      pvEditHint: 'انقر على أي نص في المعاينة لتصحيحه. تُحفظ التصحيحات مع هذه الفاتورة، وتُحفظ لكل لغة على حدة، وتبقى عند تغيير القالب، وتدخل إلى ملف PDF كما هي.',
      pvShape: 'إصلاح التنسيق', pvShapeHint: 'يصلح التصحيحات المتضررة (نص انتقل إلى خلية أخرى، خلايا أفرغت) ويجعل الجدول ضمن حدود الصفحة. لجميع اللغات.', pvShapeDone: 'تم إصلاح {n} من التصحيحات المتضررة وضبط المستند ضمن الصفحة', pvShapeOk: 'التنسيق سليم: لا توجد تصحيحات متضررة والمستند ضمن الصفحة',
      pvEdits: '{n} تصحيحات محفوظة', pvEditsNone: 'لا توجد تصحيحات محفوظة', pvRevertAll: 'استعادة النص الأصلي كله', pvRevertOne: 'استعادة الأصل',
      pvRevertAllQ: 'هل تُحذف جميع التصحيحات في هذه اللغة ويُستعاد النص الأصلي؟', pvReverted: 'استُعيد النص الأصلي', pvSavedEd: 'حُفظ التصحيح',
      pvFx: 'سعر الصرف', pvCur: 'تحويل العملة', pvCurOrig: 'الأصلية', pvRates: 'الأسعار (1 USD =)', pvRatesRefresh: 'جلب السعر الحالي',
      pvRatesBusy: 'جارٍ جلب السعر…', pvRatesOnline: 'تم جلب السعر الحالي', pvRatesOffline: 'لا يوجد إنترنت: يُستخدم آخر سعر محفوظ', pvRatesMissing: 'لا يوجد سعر {c} — اكتبه يدوياً',
      pvCurNote: 'التحويل لهذا المستند فقط؛ يبقى سجل الفاتورة والمبلغ في الصندوق بعملة {c}. يُحفظ السعر المستخدم مع هذه الفاتورة.',
      pvLangWarn: 'يوجد نص بغير اللغة المختارة (حروف عربية): {x}', layFx: 'إظهار سعر الصرف على الفواتير (افتراضياً)', layFxHint: 'عند الإيقاف لا يُطبع سطر سعر الصرف؛ ويمكن تفعيله لفاتورة واحدة من مربع «سعر الصرف» في المعاينة.'
    }
  };
  ['tr', 'en', 'ar'].forEach(function (l) { Object.keys(TX6[l]).forEach(function (k) { TX[l][k] = TX6[l][k]; }); });
  // v1.65: tahsilat — dekonttan (Sham Cash, PDF / görsel) otomatik ya da elle giriş
  var TX7 = {
    tr: {
      payModeSham: 'Sham Cash (dekont)', payModeManual: 'Elle giriş',
      rcDrop: 'Dekontu buraya sürükleyin, yapıştırın (Ctrl+V) ya da seçin — PDF veya görsel', rcPick: '📄 Dekont seç', rcCamera: '📷 Fotoğraf çek',
      rcAttach: '📎 Dekont ekle (isteğe bağlı)', rcAttached: 'Ek: {n}', rcRemove: 'Eki kaldır', rcChange: 'Başka dekont',
      rcReading: 'Dekont okunuyor…', rcPrepare: 'Dosya hazırlanıyor…', rcAi: 'Yapay zeka okuyor…', rcOffline: 'Çevrimdışı okunuyor (OCR)…', rcVerify: 'Çevrimdışı okumayla teyit ediliyor…',
      rcSkipAi: 'Beklemeden çevrimdışı oku', rcSrcAi: '✦ Yapay zeka ile okundu ({m})', rcSrcOff: 'Çevrimdışı okundu', rcSrcOcr: 'Çevrimdışı okundu (OCR)',
      rcAiNo: 'Yapay zeka kullanılamadı: {w}', rcW_skip: 'anahtar yok ya da yapay zeka kapalı', rcW_key: 'anahtar geçersiz', rcW_net: 'internet yok', rcW_timeout: 'zaman aşımı',
      rcW_quota: 'kullanım kotası doldu', rcW_cancel: 'beklenmedi', rcW_fail: 'okuma hatası',
      rcMatch: '✓ Çevrimdışı okuma tutarı ve işlem numarasını teyit etti', rcDiff: '⚠ İki okuma farklı: {x} — işaretli alanları kontrol edin',
      rcNoCheck: 'Teyit edilemedi (çevrimdışı okuma sonuç vermedi) — alanları kontrol edin', rcNothing: 'Dekonttan tutar okunamadı — eksik alanları elle doldurun.',
      rcFail: 'Dekont okunamadı:', rcCurDiff: 'Dekontun para birimi {a}, faturanınki {b}: tutar doldurulmadı — karşılığını elle yazın.',
      rcOver: 'Dekont tutarı ({a}) kalan tutardan {x} fazla; yalnız kalan tutar ({b}) işlenir.', rcLess: 'Dekont tutarı kalan tutardan az: kısmi tahsilat olarak işlenir.',
      rcDup: 'Bu işlem numarası ({r}) daha önce kaydedilmiş: {d} — dekont ikinci kez işlenmez.', rcStatusBad: 'Dekontta işlem durumu: «{s}» — ödemenin tamamlandığını kontrol edin.',
      rcSender: 'Gönderen', rcRef: 'İşlem no', rcAccount: 'Hesap', rcFee: 'Ücret', rcView: 'Dekontu aç', rcSaveFail: 'Tahsilat işlendi ama dekont eklenemedi:',
      rcSet: 'Bilgiler dekonttan dolduruldu — kontrol edip «Kasaya işle»ye basın.', rcNoReader: 'Dekont okuyucu yüklenemedi.', rcTooBig: 'Dosya çok büyük (en çok 25 MB).',
      rcType: 'Yalnız PDF ya da görsel (JPG, PNG, WEBP) dekont eklenebilir.'
    },
    en: {
      payModeSham: 'Sham Cash (receipt)', payModeManual: 'Manual entry',
      rcDrop: 'Drag the receipt here, paste it (Ctrl+V) or choose it — PDF or image', rcPick: '📄 Choose receipt', rcCamera: '📷 Take photo',
      rcAttach: '📎 Attach receipt (optional)', rcAttached: 'Attached: {n}', rcRemove: 'Remove attachment', rcChange: 'Another receipt',
      rcReading: 'Reading the receipt…', rcPrepare: 'Preparing the file…', rcAi: 'AI is reading…', rcOffline: 'Reading offline (OCR)…', rcVerify: 'Verifying with the offline reading…',
      rcSkipAi: 'Read offline without waiting', rcSrcAi: '✦ Read by AI ({m})', rcSrcOff: 'Read offline', rcSrcOcr: 'Read offline (OCR)',
      rcAiNo: 'AI could not be used: {w}', rcW_skip: 'no key or AI turned off', rcW_key: 'invalid key', rcW_net: 'no internet', rcW_timeout: 'timed out',
      rcW_quota: 'usage quota reached', rcW_cancel: 'not awaited', rcW_fail: 'reading error',
      rcMatch: '✓ The offline reading confirmed the amount and the transaction number', rcDiff: '⚠ The two readings differ: {x} — check the marked fields',
      rcNoCheck: 'Could not be verified (the offline reading returned nothing) — check the fields', rcNothing: 'No amount could be read from the receipt — fill in the missing fields manually.',
      rcFail: 'The receipt could not be read:', rcCurDiff: 'The receipt currency is {a}, the invoice currency is {b}: the amount was not filled in — enter the equivalent manually.',
      rcOver: 'The receipt amount ({a}) exceeds the balance by {x}; only the balance ({b}) is posted.', rcLess: 'The receipt amount is less than the balance: it is posted as a partial payment.',
      rcDup: 'This transaction number ({r}) is already recorded: {d} — a receipt is not posted twice.', rcStatusBad: 'Transaction status on the receipt: «{s}» — make sure the payment was completed.',
      rcSender: 'Sender', rcRef: 'Transaction no', rcAccount: 'Account', rcFee: 'Fee', rcView: 'Open receipt', rcSaveFail: 'The payment was posted but the receipt could not be attached:',
      rcSet: 'Filled in from the receipt — check and press «Post to cash».', rcNoReader: 'The receipt reader could not be loaded.', rcTooBig: 'The file is too large (25 MB at most).',
      rcType: 'Only a PDF or image (JPG, PNG, WEBP) receipt can be added.'
    },
    ar: {
      payModeSham: 'شام كاش (إشعار)', payModeManual: 'إدخال يدوي',
      rcDrop: 'اسحب الإشعار إلى هنا أو الصقه (Ctrl+V) أو اختره — PDF أو صورة', rcPick: '📄 اختيار الإشعار', rcCamera: '📷 التقاط صورة',
      rcAttach: '📎 إرفاق الإشعار (اختياري)', rcAttached: 'المرفق: {n}', rcRemove: 'إزالة المرفق', rcChange: 'إشعار آخر',
      rcReading: 'جارٍ قراءة الإشعار…', rcPrepare: 'جارٍ تجهيز الملف…', rcAi: 'الذكاء الاصطناعي يقرأ…', rcOffline: 'القراءة دون اتصال (OCR)…', rcVerify: 'جارٍ التحقق بالقراءة دون اتصال…',
      rcSkipAi: 'القراءة دون اتصال دون انتظار', rcSrcAi: '✦ قُرئ بالذكاء الاصطناعي ({m})', rcSrcOff: 'قُرئ دون اتصال', rcSrcOcr: 'قُرئ دون اتصال (OCR)',
      rcAiNo: 'تعذّر استخدام الذكاء الاصطناعي: {w}', rcW_skip: 'لا يوجد مفتاح أو الذكاء الاصطناعي معطّل', rcW_key: 'المفتاح غير صالح', rcW_net: 'لا يوجد اتصال بالإنترنت', rcW_timeout: 'انتهت المهلة',
      rcW_quota: 'نفدت حصة الاستخدام', rcW_cancel: 'لم يُنتظر', rcW_fail: 'خطأ في القراءة',
      rcMatch: '✓ أكّدت القراءة دون اتصال المبلغ ورقم العملية', rcDiff: '⚠ القراءتان مختلفتان: {x} — راجع الحقول المعلَّمة',
      rcNoCheck: 'تعذّر التحقق (لم تُعطِ القراءة دون اتصال نتيجة) — راجع الحقول', rcNothing: 'تعذّرت قراءة المبلغ من الإشعار — املأ الحقول الناقصة يدوياً.',
      rcFail: 'تعذّرت قراءة الإشعار:', rcCurDiff: 'عملة الإشعار {a} وعملة الفاتورة {b}: لم يُعبَّأ المبلغ — اكتب المقابل يدوياً.',
      rcOver: 'مبلغ الإشعار ({a}) يزيد على المبلغ المتبقي بمقدار {x}؛ يُسجَّل المتبقي فقط ({b}).', rcLess: 'مبلغ الإشعار أقل من المتبقي: يُسجَّل تحصيلاً جزئياً.',
      rcDup: 'رقم العملية هذا ({r}) مسجَّل من قبل: {d} — لا يُسجَّل الإشعار مرتين.', rcStatusBad: 'حالة العملية في الإشعار: «{s}» — تأكّد من إتمام الدفع.',
      rcSender: 'المرسل', rcRef: 'رقم العملية', rcAccount: 'الحساب', rcFee: 'العمولة', rcView: 'فتح الإشعار', rcSaveFail: 'سُجِّل التحصيل لكن تعذّر إرفاق الإشعار:',
      rcSet: 'عُبّئت البيانات من الإشعار — راجعها ثم اضغط «تسجيل في الصندوق».', rcNoReader: 'تعذّر تحميل قارئ الإشعارات.', rcTooBig: 'الملف كبير جداً (25 ميغابايت كحد أقصى).',
      rcType: 'يمكن إرفاق إشعار بصيغة PDF أو صورة (JPG، PNG، WEBP) فقط.'
    }
  };
  ['tr', 'en', 'ar'].forEach(function (l) { Object.keys(TX7[l]).forEach(function (k) { TX[l][k] = TX7[l][k]; }); });
  // v1.71: belgeden okuma (PDF + fotoğraf), ürün kaydı, faturaya özel (yalnız bana) dosyalar
  var TX171 = {
    tr: {
      fromPdf: 'Belgeden doldur', fromPdfHint: 'Fatura / teklif belgesini (PDF ya da fotoğraf: JPEG, PNG) okuyup müşteri, belge bilgileri, ürün ve fiyatları doldurur — önce yapay zeka, internet yoksa çevrimdışı (OCR)',
      docMulti: 'Birden çok sayfa / ekran görüntüsü seçebilir ya da art arda yapıştırabilirsiniz (Ctrl+V): sırayla okunur, ürünler tek listede birleşir.', docList1: '1 dosya hazır', docListN: '{n} dosya — sırayla okunup tek listede birleşecek', docRead1: '▶ Oku', docReadN: '▶ Oku ve birleştir ({n})', docPage: 'Sayfa {i}/{n}', impStatus: 'Stok', impNoParty: 'Belgede müşteri / satıcı bilgisi yok — yalnız ürünler aktarılır.',
      docPickT: 'Belge seç', docDrop: 'Belgeyi buraya sürükleyin, yapıştırın (Ctrl+V) ya da seçin — PDF, JPEG, PNG (telefonla çekilmiş ekran / kâğıt fotoğrafı da olur)',
      docPick: '📄 Dosya seç', docCamera: '📷 Fotoğraf çek', docReading: 'Belge okunuyor…', docOcr: 'Görüntüden yazı okunuyor (çevrimdışı OCR)…', docOcr2: 'Çevrimdışı okuma ikinci ayarla tekrarlanıyor…',
      docUnreadable: 'Belgeden bilgi okunamadı. İnternet varsa yapay zeka anahtarıyla (Ayarlar → Asistan) daha iyi okunur.',
      impTitle: 'Belgeden okunan bilgiler', impDoc: 'Belge', impKind_quote: 'Teklif', impKind_proforma: 'Proforma', impKind_invoice: 'Fatura', impKind_other: 'Belge',
      impValid: 'Geçerlilik', impRep: 'Satış temsilcisi', impTerms: 'Ödeme şekli', impDocFx: 'Belgedeki kur', impDocTry: 'TL karşılığı', impOcr: 'OCR',
      impList: 'Liste', impDisc: 'İsk.', impModel: 'Model', impPn: 'P/N', impSn: 'S/N',
      impOpts: 'Aktarım', impSaveProd: 'Seçili kalemleri ürün kayıtlarına işle (yeni ürün eklenir, aynı ürün tekrar açılmaz)', impPriceMode: 'Fiyat',
      impPriceUpd: 'Kayıtlı ürünün fiyatını belgedeki fiyatla güncelle (fiyat geçmişine yazılır)', impPriceKeep: 'Kayıtlı ürünlerin fiyatına dokunma (yalnız yeni ürünler)',
      impTakeCust: 'Müşteri bilgilerini faturaya aktar', impItemsMode: 'Kalemler', impAppend: 'Faturadaki kalemlere ekle', impReplace: 'Faturadaki kalemlerin yerine koy',
      impAttach: 'Okunan belgeyi bu faturaya özel dosya olarak ekle (🔒 yalnız sen görürsün, çıktıda yer almaz)',
      impProdOnly: '📦 Yalnız ürünlere kaydet', impProdDone: '📦 Ürün kayıtları: {a} yeni, {b} fiyat güncellendi, {c} değişmedi', impProdSkip: '{n} ürünün fiyatı farklı para biriminde kayıtlı olduğu için değiştirilmedi', impProdErr: '{n} ürün kaydedilemedi: {s}',
      impProdNone: 'Kaydedilecek kalem seçilmedi.', impSrcDoc: 'Kaynak: {s}', prodFromDoc: '📄 Belgeden ürün ekle', prodFromDocHint: 'Fatura / teklif belgesindeki (PDF ya da fotoğraf) ürünleri ve fiyatlarını ürün kayıtlarına ekler',
      pfTitle: '🔒 Özel dosyalar', pfHint: 'Yalnız sen görürsün: fatura çıktısında, PDF\'te ve müşteriye gönderilenlerde yer almaz. Cihazların arasında eşitlenir.',
      pfAdd: '＋ Dosya ekle', pfDrop: 'Dosyaları buraya sürükleyin ya da yapıştırın (Ctrl+V) — PDF, resim, Word, Excel, metin, arşiv…', pfEmpty: 'Bu faturaya eklenmiş özel dosya yok.',
      pfOpen: 'Aç', pfSave: 'Farklı kaydet', pfDel: 'Sil', pfNote: 'Not', pfDelQ: '«{n}» dosyası silinsin mi? (Silinenler kutusundan 30 gün geri alınabilir)', pfAdded: '{n} dosya eklendi',
      pvNamesLeft: 'sözlükte olmayan (düzeltebilirsiniz)', yesDo: 'Evet', pvNamesWait: 'Çevrimdışı çevrildi — yapay zekâ çevirisi gelince kendiliğinden güncellenecek', pvNamesLate: 'Yapay zekâ çevirisi geldi, önizleme güncellendi', kvTitle: 'KDV ekle', kvRate: 'KDV oranı (%)', kvAll: 'Tüm kalemlere uygula', kvClear: 'KDV\'yi kaldır', kvBad: 'Geçerli bir KDV oranı yazın (ör. 20)', kvSum: 'KDV %{r} · Eklenen KDV: {a}', kvSumMix: 'KDV\'li · Eklenen KDV: {a}', kdvYok: 'Bu faturada KDV yok', kvDone: 'KDV %{r} uygulandı', kvRemoved: 'KDV kaldırıldı — fatura KDV\'siz', kvHint: 'KDV, ara toplama (indirimden sonra) eklenir ve genel toplamda ayrı satır olarak görünür. Kalem bazında KDV sütunu açıksa oran her kaleme yazılır; tek kalemi KDV sütunundan ayrıca değiştirebilirsiniz. Kaldırınca fatura KDV\'siz olur. Ürün kayıtlarındaki fiyatlar değişmez.', payModeNoCash: 'Tahsil edildi (kasaya eklenmez)', payNoCashHint: 'Fatura tahsil edildi olarak işaretlenir; kasaya para girişi yazılmaz, kasa bakiyesi değişmez.', payNoCashBtn: '✓ Tahsil edildi olarak işaretle', payNoCashTag: 'kasaya eklenmedi', payLinkTag: 'kasadaki ödemeye bağlı', confirmUnlink: 'Bu tahsilatın faturayla bağı kaldırılsın mı? Kasadaki ödeme olduğu gibi kalır, fatura yeniden açık olur.', rcDupLink: 'Bu dekont ({r}) kasaya zaten kayıtlı: {d}. Kasaya ikinci kez yazmadan bu faturaya tahsilat olarak bağlansın mı?', linked: 'Ödeme faturaya bağlandı.', impSrcCur: 'Belgedeki fiyatların para birimi', impTotals: 'Kalemlerin toplamı {a} · belgedeki ara toplam {b}', pdfApplied: 'Belgeden okunan bilgiler dolduruldu — kontrol edip kaydedin', pfPending: 'Fatura kaydedilince eklenecek', pfTooBig: '«{n}» çok büyük (en çok 50 MB).', pfFail: 'Dosya eklenemedi:', pfBtn: 'Özel dosyalar (yalnız sen görürsün)'
    },
    en: {
      fromPdf: 'Fill from document', fromPdfHint: 'Reads an invoice / quotation (PDF or photo: JPEG, PNG) and fills the customer, document details, products and prices — AI first, offline (OCR) without internet',
      docMulti: 'You can choose several pages / screenshots or paste them one after another (Ctrl+V): they are read in order and the products are merged into one list.', docList1: '1 file ready', docListN: '{n} files — read in order and merged into one list', docRead1: '▶ Read', docReadN: '▶ Read and merge ({n})', docPage: 'Page {i}/{n}', impStatus: 'Stock', impNoParty: 'No customer / seller details on the document — only the products are imported.',
      docPickT: 'Choose a document', docDrop: 'Drag the document here, paste it (Ctrl+V) or choose it — PDF, JPEG, PNG (a phone photo of a screen or paper works too)',
      docPick: '📄 Choose file', docCamera: '📷 Take photo', docReading: 'Reading the document…', docOcr: 'Reading text from the image (offline OCR)…', docOcr2: 'Repeating the offline reading with a second setting…',
      docUnreadable: 'No data could be read from the document. With internet, an AI key (Settings → Assistant) reads it much better.',
      impTitle: 'Data read from the document', impDoc: 'Document', impKind_quote: 'Quotation', impKind_proforma: 'Proforma', impKind_invoice: 'Invoice', impKind_other: 'Document',
      impValid: 'Valid until', impRep: 'Sales rep', impTerms: 'Payment terms', impDocFx: 'Rate on document', impDocTry: 'TRY equivalent', impOcr: 'OCR',
      impList: 'List', impDisc: 'Disc.', impModel: 'Model', impPn: 'P/N', impSn: 'S/N',
      impOpts: 'Transfer', impSaveProd: 'Save the selected lines to product records (new products are added, the same product is not duplicated)', impPriceMode: 'Price',
      impPriceUpd: 'Update the saved product\'s price with the document price (kept in price history)', impPriceKeep: 'Do not change saved products\' prices (new products only)',
      impTakeCust: 'Transfer the customer details to the invoice', impItemsMode: 'Lines', impAppend: 'Add to the invoice\'s lines', impReplace: 'Replace the invoice\'s lines',
      impAttach: 'Attach the document to this invoice as a private file (🔒 only you see it, not on the printout)',
      impProdOnly: '📦 Save to products only', impProdDone: '📦 Product records: {a} new, {b} prices updated, {c} unchanged', impProdSkip: '{n} product prices were not changed because they are kept in another currency', impProdErr: '{n} products could not be saved: {s}',
      impProdNone: 'No lines selected to save.', impSrcDoc: 'Source: {s}', prodFromDoc: '📄 Add products from document', prodFromDocHint: 'Adds the products and prices on an invoice / quotation (PDF or photo) to the product records',
      pfTitle: '🔒 Private files', pfHint: 'Only you see these: they are not on the invoice printout, the PDF or anything sent to the customer. Synced between your devices.',
      pfAdd: '＋ Add file', pfDrop: 'Drag files here or paste them (Ctrl+V) — PDF, image, Word, Excel, text, archive…', pfEmpty: 'No private files on this invoice.',
      pfOpen: 'Open', pfSave: 'Save as', pfDel: 'Delete', pfNote: 'Note', pfDelQ: 'Delete «{n}»? (It can be restored from Deleted items for 30 days)', pfAdded: '{n} file(s) added',
      pvNamesLeft: 'not in the glossary (you can correct them)', yesDo: 'Yes', pvNamesWait: 'Translated offline — will update automatically when the AI translation arrives', pvNamesLate: 'AI translation arrived, preview updated', kvTitle: 'Add VAT', kvRate: 'VAT rate (%)', kvAll: 'Apply to all lines', kvClear: 'Remove VAT', kvBad: 'Enter a valid VAT rate (e.g. 20)', kvSum: 'VAT {r}% · VAT added: {a}', kvSumMix: 'With VAT · VAT added: {a}', kdvYok: 'No VAT on this invoice', kvDone: 'VAT {r}% applied', kvRemoved: 'VAT removed — invoice without VAT', kvHint: 'VAT is added to the subtotal (after discount) and shown as a separate line in the totals. If the per-line VAT column is on, the rate is written to every line; a single line can be changed in its VAT column. Removing it makes the invoice VAT-free. Product record prices do not change.', payModeNoCash: 'Collected (not added to cash)', payNoCashHint: 'The invoice is marked as collected; no cash entry is written and the cash balance does not change.', payNoCashBtn: '✓ Mark as collected', payNoCashTag: 'not added to cash', payLinkTag: 'linked to the cash entry', confirmUnlink: 'Unlink this payment from the invoice? The cash entry stays as it is and the invoice becomes open again.', rcDupLink: 'This receipt ({r}) is already in the cash book: {d}. Link it to this invoice as a payment without posting it twice?', linked: 'Payment linked to the invoice.', impSrcCur: 'Currency of the prices on the document', impTotals: 'Lines total {a} · subtotal on the document {b}', pdfApplied: 'Filled from the document — check and save', pfPending: 'Will be attached when the invoice is saved', pfTooBig: '«{n}» is too large (max 50 MB).', pfFail: 'The file could not be added:', pfBtn: 'Private files (only you see them)'
    },
    ar: {
      fromPdf: 'التعبئة من مستند', fromPdfHint: 'يقرأ فاتورة / عرض سعر (PDF أو صورة: JPEG، PNG) ويعبّئ بيانات العميل والمستند والمنتجات والأسعار — بالذكاء الاصطناعي أولاً، ودون اتصال (OCR) عند انقطاع الإنترنت',
      docMulti: 'يمكنك اختيار عدة صفحات / لقطات شاشة أو لصقها واحدة تلو الأخرى (Ctrl+V): تُقرأ بالترتيب وتُدمج المنتجات في قائمة واحدة.', docList1: 'ملف واحد جاهز', docListN: '{n} ملفات — تُقرأ بالترتيب وتُدمج في قائمة واحدة', docRead1: '▶ قراءة', docReadN: '▶ قراءة ودمج ({n})', docPage: 'الصفحة {i}/{n}', impStatus: 'المخزون', impNoParty: 'لا توجد بيانات عميل / بائع في المستند — تُنقل المنتجات فقط.',
      docPickT: 'اختيار مستند', docDrop: 'اسحب المستند إلى هنا أو الصقه (Ctrl+V) أو اختره — PDF، JPEG، PNG (تصلح صورة الشاشة أو الورقة الملتقطة بالهاتف)',
      docPick: '📄 اختيار ملف', docCamera: '📷 التقاط صورة', docReading: 'جارٍ قراءة المستند…', docOcr: 'جارٍ قراءة النص من الصورة (OCR دون اتصال)…', docOcr2: 'إعادة القراءة دون اتصال بإعداد ثانٍ…',
      docUnreadable: 'تعذّرت قراءة بيانات من المستند. مع الإنترنت يقرؤه مفتاح الذكاء الاصطناعي (الإعدادات ← المساعد) أفضل بكثير.',
      impTitle: 'البيانات المقروءة من المستند', impDoc: 'المستند', impKind_quote: 'عرض سعر', impKind_proforma: 'فاتورة مبدئية', impKind_invoice: 'فاتورة', impKind_other: 'مستند',
      impValid: 'صالح حتى', impRep: 'مندوب المبيعات', impTerms: 'شروط الدفع', impDocFx: 'سعر الصرف في المستند', impDocTry: 'المقابل بالليرة التركية', impOcr: 'OCR',
      impList: 'سعر القائمة', impDisc: 'خصم', impModel: 'الطراز', impPn: 'رقم القطعة', impSn: 'الرقم التسلسلي',
      impOpts: 'النقل', impSaveProd: 'حفظ البنود المحددة في سجلات المنتجات (تُضاف المنتجات الجديدة ولا يتكرر المنتج نفسه)', impPriceMode: 'السعر',
      impPriceUpd: 'تحديث سعر المنتج المحفوظ بسعر المستند (يُحفظ في سجل الأسعار)', impPriceKeep: 'عدم تغيير أسعار المنتجات المحفوظة (المنتجات الجديدة فقط)',
      impTakeCust: 'نقل بيانات العميل إلى الفاتورة', impItemsMode: 'البنود', impAppend: 'إضافتها إلى بنود الفاتورة', impReplace: 'استبدال بنود الفاتورة بها',
      impAttach: 'إرفاق المستند بهذه الفاتورة كملف خاص (🔒 تراه أنت فقط، ولا يظهر في المطبوع)',
      impProdOnly: '📦 الحفظ في المنتجات فقط', impProdDone: '📦 سجلات المنتجات: {a} جديد، {b} سعر محدَّث، {c} دون تغيير', impProdSkip: 'لم تتغير أسعار {n} منتج لأنها محفوظة بعملة أخرى', impProdErr: 'تعذّر حفظ {n} منتج: {s}',
      impProdNone: 'لم تُحدَّد بنود للحفظ.', impSrcDoc: 'المصدر: {s}', prodFromDoc: '📄 إضافة منتجات من مستند', prodFromDocHint: 'يضيف المنتجات وأسعارها من فاتورة / عرض سعر (PDF أو صورة) إلى سجلات المنتجات',
      pfTitle: '🔒 ملفات خاصة', pfHint: 'تراها أنت فقط: لا تظهر في مطبوع الفاتورة ولا في ملف PDF ولا فيما يُرسل إلى العميل. تتزامن بين أجهزتك.',
      pfAdd: '＋ إضافة ملف', pfDrop: 'اسحب الملفات إلى هنا أو الصقها (Ctrl+V) — PDF، صورة، Word، Excel، نص، أرشيف…', pfEmpty: 'لا توجد ملفات خاصة لهذه الفاتورة.',
      pfOpen: 'فتح', pfSave: 'حفظ باسم', pfDel: 'حذف', pfNote: 'ملاحظة', pfDelQ: 'حذف «{n}»؟ (يمكن استعادته من المحذوفات خلال 30 يوماً)', pfAdded: 'أُضيف {n} ملف',
      pvNamesLeft: 'غير موجودة في المعجم (يمكنك تصحيحها)', yesDo: 'نعم', pvNamesWait: 'تُرجمت دون اتصال — ستُحدَّث تلقائياً عند وصول ترجمة الذكاء الاصطناعي', pvNamesLate: 'وصلت ترجمة الذكاء الاصطناعي وحُدِّثت المعاينة', kvTitle: 'إضافة ضريبة القيمة المضافة', kvRate: 'نسبة الضريبة (%)', kvAll: 'تطبيق على جميع البنود', kvClear: 'إزالة الضريبة', kvBad: 'أدخل نسبة ضريبة صحيحة (مثلاً 20)', kvSum: 'الضريبة {r}% · الضريبة المضافة: {a}', kvSumMix: 'مع الضريبة · الضريبة المضافة: {a}', kdvYok: 'لا ضريبة على هذه الفاتورة', kvDone: 'طُبّقت الضريبة {r}%', kvRemoved: 'أُزيلت الضريبة — الفاتورة بدون ضريبة', kvHint: 'تُضاف الضريبة إلى المجموع الفرعي (بعد الخصم) وتظهر سطراً مستقلاً في الإجمالي. إذا كان عمود الضريبة لكل بند مفعّلاً تُكتب النسبة في كل بند، ويمكن تغيير بند واحد من عموده. عند الإزالة تصبح الفاتورة بدون ضريبة. لا تتغير أسعار سجلات المنتجات.', payModeNoCash: 'تم التحصيل (دون إضافة إلى الصندوق)', payNoCashHint: 'تُعلَّم الفاتورة كمحصَّلة؛ لا يُسجَّل إيراد في الصندوق ولا يتغير رصيده.', payNoCashBtn: '✓ تعليمها كمحصَّلة', payNoCashTag: 'لم يُضف إلى الصندوق', payLinkTag: 'مرتبط بقيد الصندوق', confirmUnlink: 'فكّ ارتباط هذا التحصيل بالفاتورة؟ يبقى قيد الصندوق كما هو وتعود الفاتورة مفتوحة.', rcDupLink: 'هذا الإشعار ({r}) مسجَّل في الصندوق: {d}. ربطه بهذه الفاتورة كتحصيل دون تسجيله مرة ثانية؟', linked: 'تم ربط الدفعة بالفاتورة.', impSrcCur: 'عملة الأسعار في المستند', impTotals: 'مجموع البنود {a} · المجموع الفرعي في المستند {b}', pdfApplied: 'عُبّئت البيانات من المستند — راجعها ثم احفظ', pfPending: 'سيُرفق عند حفظ الفاتورة', pfTooBig: '«{n}» كبير جداً (الحد 50 ميغابايت).', pfFail: 'تعذّرت إضافة الملف:', pfBtn: 'ملفات خاصة (تراها أنت فقط)'
    }
  };
  ['tr', 'en', 'ar'].forEach(function (l) { Object.keys(TX171[l]).forEach(function (k) { TX[l][k] = TX171[l][k]; }); });
  // Faturanın kendi dilindeki resmi metinler (PDF)
  var DOC = {
    tr: { title: 'FATURA', no: 'Fatura No', date: 'Fatura Tarihi', due: 'Vade Tarihi', billTo: 'Sayın', desc: 'Açıklama', qty: 'Miktar', unit: 'Birim',
      price: 'Birim Fiyat', amount: 'Tutar', subtotal: 'Ara Toplam', discount: 'İndirim', tax: 'Vergi', grand: 'Genel Toplam', paid: 'Ödenen',
      remaining: 'Kalan', sign: 'Yetkili İmza', stamp: 'Kaşe / Mühür', note: 'Not', bank: 'Ödeme Bilgisi', currency: 'Para Birimi',
      st_paid: 'ÖDENDİ', st_partial: 'KISMİ ÖDEME', st_pending: 'ÖDENMEDİ', st_cancelled: 'İPTAL', taxNo: 'Vergi No', taxOffice: 'Vergi Dairesi', mersis: 'MERSİS / Sicil No', seller: 'Satıcı', contactH: 'İletişim', legalH: 'Vergi ve Sicil', bankH: 'Banka Bilgileri', ff: { name: 'Ünvan', address: 'Adres', phone: 'Tel', fax: 'Faks', email: 'E-posta', web: 'Web', tax_office: 'Vergi Dairesi', tax: 'Vergi No', mersis: 'MERSİS No', trade_reg: 'Ticaret Sicil No', bank_name: 'Banka', iban: 'IBAN' }, tel: 'Tel', mail: 'E-posta', web: 'Web', thanks: 'Bizi tercih ettiğiniz için teşekkür ederiz.', page: 'Sayfa' },
    en: { title: 'INVOICE', no: 'Invoice No', date: 'Invoice Date', due: 'Due Date', billTo: 'Bill To', desc: 'Description', qty: 'Qty', unit: 'Unit',
      price: 'Unit Price', amount: 'Amount', subtotal: 'Subtotal', discount: 'Discount', tax: 'Tax', grand: 'Grand Total', paid: 'Paid',
      remaining: 'Balance Due', sign: 'Authorized Signature', stamp: 'Company Stamp', note: 'Note', bank: 'Payment Details', currency: 'Currency',
      st_paid: 'PAID', st_partial: 'PARTLY PAID', st_pending: 'UNPAID', st_cancelled: 'CANCELLED', taxNo: 'Tax No', taxOffice: 'Tax Office', mersis: 'Trade Reg. No', seller: 'Seller', contactH: 'Contact', legalH: 'Tax & Registry', bankH: 'Bank Details', ff: { name: 'Company', address: 'Address', phone: 'Tel', fax: 'Fax', email: 'E-mail', web: 'Web', tax_office: 'Tax Office', tax: 'Tax No', mersis: 'MERSIS No', trade_reg: 'Trade Reg. No', bank_name: 'Bank', iban: 'IBAN' }, tel: 'Tel', mail: 'E-mail', web: 'Web', thanks: 'Thank you for your business.', page: 'Page' },
    ar: { title: 'فاتورة', no: 'رقم الفاتورة', date: 'تاريخ الفاتورة', due: 'تاريخ الاستحقاق', billTo: 'فاتورة إلى', desc: 'البيان', qty: 'الكمية', unit: 'الوحدة',
      price: 'سعر الوحدة', amount: 'المبلغ', subtotal: 'المجموع الفرعي', discount: 'الخصم', tax: 'الضريبة', grand: 'الإجمالي', paid: 'المدفوع',
      remaining: 'المبلغ المستحق', sign: 'التوقيع المعتمد', stamp: 'الختم', note: 'ملاحظة', bank: 'بيانات الدفع', currency: 'العملة',
      st_paid: 'مدفوعة', st_partial: 'مدفوعة جزئياً', st_pending: 'غير مدفوعة', st_cancelled: 'ملغاة', taxNo: 'الرقم الضريبي', taxOffice: 'دائرة الضرائب', mersis: 'رقم السجل التجاري', seller: 'البائع', contactH: 'الاتصال', legalH: 'الضريبة والسجل', bankH: 'البيانات المصرفية', ff: { name: 'الاسم التجاري', address: 'العنوان', phone: 'هاتف', fax: 'فاكس', email: 'البريد الإلكتروني', web: 'الموقع', tax_office: 'دائرة الضرائب', tax: 'الرقم الضريبي', mersis: 'رقم MERSIS', trade_reg: 'رقم السجل التجاري', bank_name: 'البنك', iban: 'IBAN' }, tel: 'هاتف', mail: 'البريد الإلكتروني', web: 'الموقع', thanks: 'شكراً لتعاملكم معنا.', page: 'صفحة' }
  };
  DOC.tr.fxRate = 'Döviz Kuru'; DOC.en.fxRate = 'Exchange Rate'; DOC.ar.fxRate = 'سعر الصرف';
  var ERR = {
    tr: { ERR_INVALID_AMOUNT: 'Geçersiz sayı: fiyat eksi olamaz, KDV oranı %0 ile %100 arasında olmalı.', ERR_INVALID_QUANTITY: 'Miktar sıfırdan büyük olmalı.', ERR_INVOICE_ITEMS: 'En az bir kalem girin.', ERR_CUSTOMER_REQUIRED: 'Müşteri adını yazın.', ERR_INVOICE_OVERPAY: 'Tahsilat kalan tutardan büyük olamaz.',
      ERR_INVOICE_NUMBER_TAKEN: 'Bu fatura numarası zaten kullanılıyor.', ERR_INVOICE_HAS_PAYMENTS: 'Tahsilatı olan faturada bu yapılamaz — önce tahsilatları silin.',
      ERR_INVOICE_BELOW_PAID: 'Yeni toplam, tahsil edilen tutardan küçük olamaz.', ERR_INVOICE_CANCELLED: 'İptal edilmiş faturaya tahsilat girilemez.', ERR_SC_DUPLICATE: 'Bu işlem numarasıyla bir dekont zaten kayıtlı — ikinci kez işlenmedi.', ERR_INVOICE_LINKED: 'Bu ödeme zaten bir faturaya bağlı.' },
    en: { ERR_INVALID_AMOUNT: 'Invalid number: the price cannot be negative and the VAT rate must be between 0% and 100%.', ERR_INVALID_QUANTITY: 'The quantity must be greater than zero.', ERR_INVOICE_ITEMS: 'Enter at least one line.', ERR_CUSTOMER_REQUIRED: 'Enter the customer name.', ERR_INVOICE_OVERPAY: 'The payment cannot exceed the balance.',
      ERR_INVOICE_NUMBER_TAKEN: 'This invoice number is already in use.', ERR_INVOICE_HAS_PAYMENTS: 'Not possible on an invoice with payments — delete the payments first.',
      ERR_INVOICE_BELOW_PAID: 'The new total cannot be lower than the amount collected.', ERR_INVOICE_CANCELLED: 'A cancelled invoice cannot take payments.', ERR_SC_DUPLICATE: 'A receipt with this transaction number is already recorded — it was not posted twice.', ERR_INVOICE_LINKED: 'This payment is already linked to an invoice.' },
    ar: { ERR_INVALID_AMOUNT: 'رقم غير صالح: لا يمكن أن يكون السعر سالباً، ويجب أن تكون نسبة ضريبة القيمة المضافة بين 0% و100%.', ERR_INVALID_QUANTITY: 'يجب أن تكون الكمية أكبر من صفر.', ERR_INVOICE_ITEMS: 'أدخل بنداً واحداً على الأقل.', ERR_CUSTOMER_REQUIRED: 'اكتب اسم العميل.', ERR_INVOICE_OVERPAY: 'لا يمكن أن يتجاوز التحصيل المبلغ المتبقي.',
      ERR_INVOICE_NUMBER_TAKEN: 'رقم الفاتورة هذا مستخدم من قبل.', ERR_INVOICE_HAS_PAYMENTS: 'غير ممكن في فاتورة لها تحصيلات — احذف التحصيلات أولاً.',
      ERR_INVOICE_BELOW_PAID: 'لا يمكن أن يكون الإجمالي الجديد أقل من المبلغ المحصّل.', ERR_INVOICE_CANCELLED: 'لا يمكن تسجيل تحصيل لفاتورة ملغاة.', ERR_SC_DUPLICATE: 'يوجد إشعار مسجَّل برقم العملية هذا — لم يُسجَّل مرة ثانية.', ERR_INVOICE_LINKED: 'هذه الدفعة مرتبطة بفاتورة بالفعل.' }
  };

  // ---------- v1.60: modüler fatura düzeni ----------
  // Kalem sütunları (cols), fatura bilgileri (meta), müşteri alanları (cust: fatura + müşteri kartı), ürün kartı alanları (prod).
  // Ayar `invoice_layout` = { cols: [{k, label, on, del, custom}], meta: […], cust: […], prod: […], qr, barcode }.
  // Standart alan: adı değiştirilebilir, kapatılabilir / çıkarılabilir (lock = zorunlu, yalnız adı değişir). Özel alan: eklenir, silinir.
  var LAY_STD = {
    cols: [['no', 1], ['depot', 1], ['code', 1], ['name', 1, 1], ['qty', 1, 1], ['unit', 0], ['price', 1, 1], ['amount', 1], ['vat', 1], ['vat_amount', 1]],
    // v1.73: ETTN yok (kullanıcı isteği: faturada ve düzenleyicide hiç çıkmasın)
    meta: [['date', 1, 1], ['number', 1, 1], ['due_date', 1], ['customization', 1], ['scenario', 1], ['inv_type', 1], ['issue_time', 1], ['order_no', 0], ['waybill_no', 0], ['campaign', 1], ['cargo', 1]],
    cust: [['tax_office', 1], ['tax_no', 1], ['address', 1], ['district', 1], ['city', 1], ['postal_code', 0], ['country', 0], ['phone', 1], ['email', 1], ['web', 0]],
    prod: [['code', 1], ['unit', 1], ['price', 1], ['vat', 1], ['depot', 1], ['description', 1]]
  };
  var LBL = {
    tr: {
      cols: { no: 'Sıra No', depot: 'Depo', code: 'Stok Kodu', name: 'Mal Hizmet', qty: 'Miktar', unit: 'Birim', price: 'Birim Fiyat', amount: 'Mal Hizmet Tutarı', vat: 'KDV Oranı', vat_amount: 'KDV Tutarı' },
      meta: { date: 'Tarih', number: 'Fatura No', due_date: 'Vade Tarihi', customization: 'Özelleştirme No', scenario: 'Senaryo', inv_type: 'Fatura Tipi', issue_time: 'Oluşma Zamanı', ettn: 'ETTN', order_no: 'Sipariş No', waybill_no: 'İrsaliye No', campaign: 'Kampanya Kodu', cargo: 'Kargo Firması' },
      cust: { tax_office: 'Vergi Dairesi', tax_no: 'VKN / TCKN', address: 'Adres', district: 'İlçe', city: 'İl', postal_code: 'Posta Kodu', country: 'Ülke', phone: 'Tel', email: 'e-Posta', web: 'Web Sitesi' },
      prod: { code: 'Stok Kodu', unit: 'Birim', price: 'Satış Fiyatı', vat: 'KDV Oranı (%)', depot: 'Depo', description: 'Açıklama' },
      gib: { subtotal: 'Mal Hizmet Toplam Tutarı', discount: 'Toplam İskonto', vat: 'Hesaplanan KDV', total: 'Vergiler Dahil Toplam Tutar', payable: 'Ödenecek Tutar', efatura: 'e-Fatura', earsiv: 'e-Arşiv Fatura' }
    },
    en: {
      cols: { no: 'No', depot: 'Warehouse', code: 'Stock Code', name: 'Goods / Services', qty: 'Quantity', unit: 'Unit', price: 'Unit Price', amount: 'Amount', vat: 'VAT Rate', vat_amount: 'VAT Amount' },
      meta: { date: 'Date', number: 'Invoice No', due_date: 'Due Date', customization: 'Customization ID', scenario: 'Scenario', inv_type: 'Invoice Type', issue_time: 'Issue Time', ettn: 'ETTN (UUID)', order_no: 'Order No', waybill_no: 'Waybill No', campaign: 'Campaign Code', cargo: 'Carrier' },
      cust: { tax_office: 'Tax Office', tax_no: 'Tax ID', address: 'Address', district: 'District', city: 'City', postal_code: 'Postal Code', country: 'Country', phone: 'Tel', email: 'E-mail', web: 'Website' },
      prod: { code: 'Stock Code', unit: 'Unit', price: 'Sale Price', vat: 'VAT Rate (%)', depot: 'Warehouse', description: 'Description' },
      gib: { subtotal: 'Goods / Services Total', discount: 'Total Discount', vat: 'Calculated VAT', total: 'Total Including Taxes', payable: 'Amount Payable', efatura: 'e-Invoice', earsiv: 'e-Archive Invoice' }
    },
    ar: {
      cols: { no: 'الرقم', depot: 'المستودع', code: 'رمز المخزون', name: 'السلع / الخدمات', qty: 'الكمية', unit: 'الوحدة', price: 'سعر الوحدة', amount: 'المبلغ', vat: 'نسبة الضريبة', vat_amount: 'قيمة الضريبة' },
      meta: { date: 'التاريخ', number: 'رقم الفاتورة', due_date: 'تاريخ الاستحقاق', customization: 'رقم التخصيص', scenario: 'السيناريو', inv_type: 'نوع الفاتورة', issue_time: 'وقت الإنشاء', ettn: 'الرقم الموحد (ETTN)', order_no: 'رقم الطلب', waybill_no: 'رقم إذن التسليم', campaign: 'رمز الحملة', cargo: 'شركة الشحن' },
      cust: { tax_office: 'دائرة الضرائب', tax_no: 'الرقم الضريبي', address: 'العنوان', district: 'المنطقة', city: 'المدينة', postal_code: 'الرمز البريدي', country: 'البلد', phone: 'الهاتف', email: 'البريد الإلكتروني', web: 'الموقع الإلكتروني' },
      prod: { code: 'رمز المخزون', unit: 'الوحدة', price: 'سعر البيع', vat: 'نسبة الضريبة (%)', depot: 'المستودع', description: 'الوصف' },
      gib: { subtotal: 'إجمالي السلع والخدمات', discount: 'إجمالي الخصم', vat: 'ضريبة القيمة المضافة المحتسبة', total: 'الإجمالي شاملاً الضرائب', payable: 'المبلغ المستحق الدفع', efatura: 'فاتورة إلكترونية', earsiv: 'فاتورة أرشيف إلكترونية' }
    }
  };
  function layStd(kind) { return LAY_STD[kind].map(function (x) { return { k: x[0], label: '', on: !!x[1], lock: !!x[2] }; }); }
  function layOf(cfg, kind) {
    var saved = cfg && cfg.layout && Array.isArray(cfg.layout[kind]) ? cfg.layout[kind] : null;
    if (!saved) return layStd(kind);
    var std = layStd(kind), out = [];
    saved.forEach(function (f) {
      if (!f || !f.k || out.some(function (x) { return x.k === f.k; })) return;
      var s = std.filter(function (x) { return x.k === f.k; })[0];
      if (s) out.push({ k: f.k, label: String(f.label || ''), on: s.lock ? true : f.on !== false, lock: s.lock, del: s.lock ? false : !!f.del });
      else if (f.custom) out.push({ k: f.k, label: String(f.label || ''), on: f.on !== false, custom: true });
    });
    std.forEach(function (s) { if (!out.some(function (x) { return x.k === s.k; })) out.push(s); }); // sonradan eklenen standart alanlar
    return out;
  }
  function layOn(cfg, kind) { return layOf(cfg, kind).filter(function (f) { return f.on && !f.del && !(kind === 'meta' && f.k === 'ettn'); }); }
  function layHas(cfg, kind, k) { return layOn(cfg, kind).some(function (f) { return f.k === k; }); }
  // Alanın adı: kullanıcı adı yazdıysa o, yoksa verilen dildeki standart ad
  function fLabel(kind, f, lg) { var L = LBL[lg] || LBL.tr; return String(f.label || '').trim() || (L[kind] && L[kind][f.k]) || (LBL.tr[kind] && LBL.tr[kind][f.k]) || f.k; }
  function perLineVat(cfg) { return layHas(cfg, 'cols', 'vat') || layHas(cfg, 'cols', 'vat_amount'); }
  function uuid() {
    var b = new Uint8Array(16);
    try { crypto.getRandomValues(b); } catch (e) { for (var i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256); }
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    var h = Array.prototype.map.call(b, function (x) { return ('0' + x.toString(16)).slice(-2); }).join('').toUpperCase();
    return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
  }
  function nowTime() { var d = new Date(); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) + ':' + ('0' + d.getSeconds()).slice(-2); }
  // Satır bazında KDV (e-Fatura gibi): her satırın vergisi ayrı yuvarlanır, indirim satırlara oranla dağılır (services.js ile aynı)
  function invoiceSubtotal(items, cur) {
    return rnd(items.reduce(function (sum, it) { return sum + num(it.qty) * num(it.price); }, 0), cur);
  }
  function calcTotals(items, discount, taxRate, cur, perLine) {
    var sub = invoiceSubtotal(items, cur);
    var disc = Math.min(sub, rnd(num(discount), cur)), k = sub > 0 ? (sub - disc) / sub : 0, byRate = {}, tax = 0;
    if (perLine) {
      items.forEach(function (it) { var v = num(it.vat), lt = rnd(num(it.qty) * num(it.price) * k * v / 100, cur); tax += lt; var key = String(v); byRate[key] = byRate[key] || { rate: v, base: 0, tax: 0 }; byRate[key].base += rnd(num(it.qty) * num(it.price) * k, cur); byRate[key].tax += lt; });
      tax = rnd(tax, cur);
    } else {
      tax = rnd((sub - disc) * num(taxRate) / 100, cur);
      if (num(taxRate)) byRate[String(num(taxRate))] = { rate: num(taxRate), base: sub - disc, tax: tax };
    }
    return { subtotal: sub, discount: disc, tax: tax, total: rnd(sub - disc + tax, cur), byRate: byRate };
  }

  function targetInvoiceTotal(items, discount, taxRate, cur, perLine, amount) {
    var scale = 10 ** (DEC[cur] ?? 2), wanted = Math.round(amount * scale);
    if (!Number.isSafeInteger(wanted) || wanted < 0 || !items.length) return null;
    var gross = calcTotals(items, 0, taxRate, cur, perLine);
    var raw = items.reduce(function (sum, it) { return sum + num(it.qty) * num(it.price); }, 0);
    var base = Math.round(gross.subtotal * scale), fixed = calcTotals(items, discount, taxRate, cur, perLine).discount;
    var markup = wanted > Math.round(gross.total * scale);
    if (!Number.isSafeInteger(base) || (markup && !(raw > 0))) return null;
    var lo = markup ? Math.floor(raw * scale) + 1 : 0, hi = markup ? wanted + Math.round(fixed * scale) + 1 : base, best = null;
    if (!Number.isSafeInteger(hi)) return null;
    while (lo <= hi) {
      var mid = lo + Math.floor((hi - lo) / 2), factor = markup ? mid / scale / raw : 1;
      var rows = markup ? items.map(function (it) {
        var initial = it.mk ? num(it.mk.b) : num(it.price), price = num(it.price) * factor;
        var r = initial > 0 ? (price / initial - 1) * 100 : 0;
        return Object.assign({}, it, { price: price, mk: r ? { b: initial, r: r } : undefined });
      }) : items;
      var disc = markup ? fixed : (base - mid) / scale;
      var tt = calcTotals(rows, disc, taxRate, cur, perLine), diff = wanted - Math.round(tt.total * scale);
      if (!best || Math.abs(diff) < Math.abs(best.diff)) best = { items: rows, tt: tt, diff: diff, factor: factor };
      if (!diff) break;
      if (diff > 0) lo = mid + 1; else hi = mid - 1;
    }
    if (!best || Math.abs(best.diff) > (perLine ? items.length : 1)) return null;
    return { items: best.items, discount: best.tt.discount, discountRate: best.tt.subtotal ? 100 * best.tt.discount / best.tt.subtotal : 0,
      markup: markup ? (best.factor - 1) * 100 : 0, rounding: best.diff / scale, baseTotal: best.tt.total };
  }

  function targetAmount(text) {
    var s = String(text || '').trim().replace(/[٠-٩۰-۹]/g, function (c) { return c.charCodeAt(0) & 15; })
      .replace(/٫/g, '.').replace(/٬/g, ',').replace(/[\u00a0\u202f ]/g, '');
    if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(s)) s = s.replace(/,/g, '');
    else s = s.replace(',', '.');
    return /^\d+(?:\.\d{1,2})?$/.test(s) && Number.isFinite(Number(s)) ? Number(s) : null;
  }

  // ---------- QR kod ve barkod (PDF'e gömülür) ----------
  function qrSvg(text, color) {
    try {
      if (typeof window.qrcode !== 'function') return '';
      var q = window.qrcode(0, 'M'); q.addData(String(text)); q.make();
      var n = q.getModuleCount(), d = '';
      for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) d += 'M' + c + ' ' + r + 'h1v1h-1z';
      return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 ' + (n + 8) + ' ' + (n + 8) + '" shape-rendering="crispEdges"><rect x="-4" y="-4" width="' + (n + 8) + '" height="' + (n + 8) + '" fill="#fff"/><path d="' + d + '" fill="' + (color || '#000') + '"/></svg>';
    } catch (e) { return ''; }
  }
  // Code 128-B (desen tablosu: JsBarcode, MIT)
  var C128 = [11011001100, 11001101100, 11001100110, 10010011000, 10010001100, 10001001100, 10011001000, 10011000100, 10001100100, 11001001000, 11001000100, 11000100100, 10110011100, 10011011100, 10011001110, 10111001100, 10011101100, 10011100110, 11001110010, 11001011100, 11001001110, 11011100100, 11001110100, 11101101110, 11101001100, 11100101100, 11100100110, 11101100100, 11100110100, 11100110010, 11011011000, 11011000110, 11000110110, 10100011000, 10001011000, 10001000110, 10110001000, 10001101000, 10001100010, 11010001000, 11000101000, 11000100010, 10110111000, 10110001110, 10001101110, 10111011000, 10111000110, 10001110110, 11101110110, 11010001110, 11000101110, 11011101000, 11011100010, 11011101110, 11101011000, 11101000110, 11100010110, 11101101000, 11101100010, 11100011010, 11101111010, 11001000010, 11110001010, 10100110000, 10100001100, 10010110000, 10010000110, 10000101100, 10000100110, 10110010000, 10110000100, 10011010000, 10011000010, 10000110100, 10000110010, 11000010010, 11001010000, 11110111010, 11000010100, 10001111010, 10100111100, 10010111100, 10010011110, 10111100100, 10011110100, 10011110010, 11110100100, 11110010100, 11110010010, 11011011110, 11011110110, 11110110110, 10101111000, 10100011110, 10001011110, 10111101000, 10111100010, 11110101000, 11110100010, 10111011110, 10111101110, 11101011110, 11110101110, 11010000100, 11010010000, 11010011100, 1100011101011];
  function barcodeSvg(text, color) {
    var s = String(text || '').replace(/[^\x20-\x7e]/g, '');
    if (!s) return '';
    var codes = [104], sum = 104;
    for (var i = 0; i < s.length; i++) { var v = s.charCodeAt(i) - 32; codes.push(v); sum += v * (i + 1); }
    codes.push(sum % 103); codes.push(106);
    var bits = codes.map(function (c) { return String(C128[c]); }).join(''), d = '', x = 10;
    for (var j = 0; j < bits.length; j++) { if (bits[j] === '1') d += 'M' + (x + j) + ' 0h1v40h-1z'; }
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + (bits.length + 20) + ' 40" preserveAspectRatio="none" shape-rendering="crispEdges"><path d="' + d + '" fill="' + (color || '#000') + '"/></svg>';
  }
  // GİB karekodundaki gibi JSON: satıcı / alıcı VKN, senaryo, tip, tarih, no, ETTN, para birimi, toplamlar
  function qrPayload(inv, cfg, tt) {
    var m = jparse(inv.meta, {}) || {};
    var o = { vkntckn: (cfg.company || {}).tax || '', avkntckn: inv.customer_tax || '', senaryo: m.scenario || '', tip: m.inv_type || '', tarih: inv.date, no: inv.number, ettn: m.ettn || '',
      parabirimi: inv.currency_code === 'TRY' ? 'TRY' : inv.currency_code, malhizmettoplam: String(tt.subtotal) };
    Object.keys(tt.byRate).forEach(function (r) { o['kdvmatrah(' + r + ')'] = String(rnd(tt.byRate[r].base, inv.currency_code)); o['hesaplanankdv(' + r + ')'] = String(rnd(tt.byRate[r].tax, inv.currency_code)); });
    o.vergidahil = String(tt.total); o.odenecek = String(rnd(tt.total - (inv.paid || 0), inv.currency_code));
    return JSON.stringify(o);
  }

  function lang() { var l = (document.documentElement.lang || 'tr').slice(0, 2); return TX[l] ? l : 'tr'; }
  function t(k, v) { var s = (TX[lang()][k] || TX.tr[k] || k); if (v) for (var x in v) s = s.split('{' + x + '}').join(v[x]); return s; }
  function low(s) { return String(s == null ? '' : s).toLocaleLowerCase('tr'); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function today() { var d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); }
  function num(v) { var n = Number(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : 0; }
  function rnd(n, cur) { var p = Math.pow(10, DEC[cur] == null ? 2 : DEC[cur]); return Math.round(n * p) / p; }
  function fmt(n, cur, lg) {
    var d = DEC[cur] == null ? 2 : DEC[cur];
    var loc = (lg || lang()) === 'ar' ? 'ar-SY-u-nu-latn' : (lg || lang()) === 'en' ? 'en-US' : 'tr-TR';
    try { return new Intl.NumberFormat(loc, { minimumFractionDigits: d, maximumFractionDigits: d }).format(n || 0); } catch (e) { return (n || 0).toFixed(d); }
  }
  function symOf(c, lg) { return c === 'SYP' && (lg || lang()) !== 'ar' ? 'SYP' : (SYM[c] || c); }
  function curLbl(c) { var y = symOf(c); return y === c ? c : c + ' · ' + y; }
  // v1.64: Suriye lirasının «ل.س» simgesi yalnız Arapçada; Türkçe / İngilizce yazıda «SYP» (karışık dil olmasın)
  function money(n, cur, lg) { var s = SYM[cur] || cur; if (cur === 'SYP' && (lg || lang()) !== 'ar') s = 'SYP'; return fmt(n, cur, lg) + ' ' + s; }
  function dmy(s) { if (!s) return ''; var p = String(s).slice(0, 10).split('-'); return p.length === 3 ? p[2] + '.' + p[1] + '.' + p[0] : s; }

  // ---------- veri ----------
  var F = function () { return window.falcon; };

  function invoiceDay(value) {
    var date = String(value || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return '';
    var day = new Date(date + 'T00:00:00Z');
    return Number.isFinite(+day) && day.toISOString().slice(0, 10) === date ? date : '';
  }
  function invoiceRateMap(values) {
    if (!values) return null;
    var rates = { USD: 1 };
    ['TRY', 'SYP'].forEach(function (c) { var n = Number(values[c]); if (Number.isFinite(n) && n > 0) rates[c] = n; });
    return rates.TRY || rates.SYP ? rates : null;
  }
  function receiptFxDate(doc, ref) {
    var S = window.FalconShamDekont;
    var raw = String(doc && doc.date || '');
    var date = invoiceDay(raw) || (S && invoiceDay(S.toIso(raw)));
    return date && date <= today() ? { date: date, ref: String(ref || doc.ref || '') } : null;
  }
  async function invoiceMarketRates(date) {
    var api = F().rates && F().rates.fetchOnline;
    if (!api) throw new Error('market');
    var timer;
    try {
      var result = await Promise.race([api(date), new Promise(function (_, reject) {
        timer = setTimeout(function () { reject(new Error('market')); }, 33000);
      })]);
      var data = result && result.ok && result.data;
      if (!data || (date && data.date !== date) || !/^(sp-today\.com|sp\.today)$/.test(data.source)) throw new Error('market');
      var rates = { USD: 1 };
      ['TRY', 'SYP'].forEach(function (c) {
        var rate = data.rates && data.rates[c];
        rates[c] = Number(rate && (rate.sell ?? rate.buy));
        if (!(Number.isFinite(rates[c]) && rates[c] > 0)) throw new Error('market');
      });
      return { rates: rates, source: data.source, date: date || today(), kind: date ? 'archive' : 'live' };
    } finally { clearTimeout(timer); }
  }
  async function findDayRates(date, refresh) {
    if (!invoiceDay(date) || date > today()) return null;
    var saved = jparse(await sget('invoice_rate_day_' + date), null);
    if (!refresh && saved?.date === date && invoiceRateMap(saved.rates)) return saved;
    if (navigator.onLine !== false) {
      try { return await invoiceMarketRates(date); } catch (e) { /* yerel aynı gün */ }
      if (date === today()) {
        try {
          var live = await invoiceMarketRates();
          if (live.date === date) return live;
        } catch (e) { /* yerel aynı gün */ }
      }
    }
    var rows = await q("SELECT currency_code AS c, rate FROM exchange_rates WHERE substr(created_at,1,10)=? AND currency_code IN ('TRY','SYP') ORDER BY id DESC", [date]).catch(function () { return []; });
    var values = {};
    rows.forEach(function (row) { if (values[row.c] == null) values[row.c] = row.rate; });
    var rates = invoiceRateMap(values);
    return rates ? { date: date, rates: rates, kind: 'local', source: '' } : saved?.date === date && invoiceRateMap(saved.rates) ? saved : null;
  }
  function fxConvert(value, from, to, rates) {
    if (from === to) return num(value);
    var a = from === 'USD' ? 1 : Number(rates?.[from]), b = to === 'USD' ? 1 : Number(rates?.[to]);
    return a > 0 && b > 0 && Number.isFinite(a) && Number.isFinite(b) ? num(value) / a * b : null;
  }
  function fxSource(snapshot) {
    if (!snapshot?.date) return '';
    return dmy(snapshot.date) + ' · ' + (snapshot.source || t(snapshot.kind === 'manual' ? 'mergeManualRate' : 'fxSameDay'));
  }
  function rateInputs(onChange) {
    var inputs = {};
    var box = el('div', { class: 'form' }, ['TRY', 'SYP'].map(function (c) {
      inputs[c] = el('input', { type: 'number', inputmode: 'decimal', step: 'any', min: '0', dir: 'ltr', oninput: onChange });
      return field('1 USD = … ' + c, inputs[c]);
    }));
    return {
      node: box,
      values: function () { return invoiceRateMap({ TRY: inputs.TRY.value, SYP: inputs.SYP.value }); },
      set: function (rates) { Object.keys(inputs).forEach(function (c) { inputs[c].value = rates?.[c] || ''; }); },
      valid: function () { return Object.values(inputs).every(function (input) { return input.validity.valid && (input.value === '' || Number(input.value) > 0); }); }
    };
  }
  function parseExchangeQuestion(text, base, range) {
    var plain = String(text || '').toLocaleLowerCase('tr').normalize('NFD').replace(/\p{M}/gu, '').replace(/ı/g, 'i')
      .replace(/[٠-٩۰-۹]/g, function (c) { return String(c.charCodeAt(0) & 15); }).replace(/٫/g, '.').replace(/٬/g, ',');
    var codes = { usd: 'USD', dolar: 'USD', dollar: 'USD', dollars: 'USD', 'دولار': 'USD', try: 'TRY', tl: 'TRY', 'turk lirasi': 'TRY', 'turkish lira': 'TRY', syp: 'SYP', 'suriye lirasi': 'SYP', 'syrian pound': 'SYP', 'ليرة سورية': 'SYP', '$': 'USD', '₺': 'TRY' };
    var words = 'suriye lirasi|turk lirasi|syrian pound|turkish lira|ليرة سورية|dollars?|dolar|دولار|usd|try|syp|tl';
    var found = new RegExp('(?:^|[^\\p{L}\\d])([+−-]?\\d[\\d., \\u00a0]*?)\\s*(' + words + '|\\$|₺)(?=$|[^\\p{L}])', 'u').exec(plain);
    if (!found) return null;
    var from = codes[found[2]], rest = plain.slice(found.index + found[0].length) + ' ' + plain.slice(0, found.index);
    var target = Array.from(rest.matchAll(new RegExp('(?:^|[^\\p{L}])(' + words + '|\\$|₺)(?=$|[^\\p{L}])', 'gu'))).find(function (m) { return codes[m[1]] !== from; });
    if (!target || !/(kac|ne kadar|yapiyor|karsilig|cevir|convert|how much|equivalent|كم|حول|=|→)/u.test(plain)) return null;
    var raw = found[1].replace(/\s/g, '').replace('−', '-');
    if (/\.\d{3}(?:\.\d{3})*(?:,\d+)?$/.test(raw) && (raw.includes(',') || (raw.match(/\./g) || []).length > 1 || !/\b(?:convert|how much|dollars?)\b/.test(plain))) raw = raw.replace(/\./g, '').replace(',', '.');
    else if (/^[-+]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(raw)) raw = raw.replace(/,/g, '');
    else raw = raw.replace(',', '.');
    var amount = Number(raw);
    if (!Number.isFinite(amount)) return null;
    var iso = /\b(\d{4}-\d{2}-\d{2})\b/.exec(plain), numeric = /\b(\d{1,2})[./](\d{1,2})[./](\d{4})\b/.exec(plain);
    var months = ['ocak', 'subat', 'mart', 'nisan', 'mayis', 'haziran', 'temmuz', 'agustos', 'eylul', 'ekim', 'kasim', 'aralik'];
    var english = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
    var wordDate = new RegExp('\\b(\\d{1,2})\\s+(' + months.concat(english).join('|') + ')(?:\\s+(\\d{4}))?\\b').exec(plain);
    var z2 = function (n) { return String(n).padStart(2, '0'); };
    var date = iso ? iso[1] : numeric ? numeric[3] + '-' + z2(numeric[2]) + '-' + z2(numeric[1]) : '';
    if (wordDate) {
      var mi = Math.max(months.indexOf(wordDate[2]), english.indexOf(wordDate[2])) + 1;
      var y = Number(wordDate[3] || base.slice(0, 4));
      var md = '-' + z2(mi) + '-' + z2(wordDate[1]);
      date = y + md;
      if (!wordDate[3] && date > base) date = (y - 1) + md;
    }
    if (!date && /\b(dun|yesterday)\b/.test(plain)) date = new Date(Date.parse(base + 'T00:00:00Z') - 86400000).toISOString().slice(0, 10);
    return { from: from, to: codes[target[1]], date: date || range?.from || range?.to || base, amount: amount };
  }
  async function answerExchangeQuestion(text, ctx, range) {
    var request = parseExchangeQuestion(text, ctx?.today || today(), range);
    if (!request) return null;
    var snapshot = await new Promise(function (resolve) {
      var timer = setTimeout(function () { resolve(null); }, 12000);
      findDayRates(request.date).then(resolve, function () { resolve(null); }).finally(function () { clearTimeout(timer); });
    });
    var converted = fxConvert(request.amount, request.from, request.to, snapshot?.rates);
    if (converted == null) return { text: (invoiceDay(request.date) ? dmy(request.date) + ' · ' + t('fxDateMissing') : t('fxDateChoose')) };
    var pair = fxConvert(1, request.from, request.to, snapshot.rates);
    var detail = '';
    if (/^(sp-today\.com|sp\.today)$/.test(snapshot.source || '') && request.from === 'SYP') {
      var unit = { tr: ['yeni SYP', 'eski SYP'], en: ['new SYP', 'old SYP'], ar: ['ليرة جديدة', 'ليرة قديمة'] }[lang()];
      var oldUnits = snapshot.rates.SYP > 2000, alt = oldUnits ? converted * 100 : converted / 100;
      detail = '\n' + unit[oldUnits ? 1 : 0] + ': ' + money(converted, request.to) +
        ' · ' + unit[oldUnits ? 0 : 1] + ': ' + money(alt, request.to);
    }
    return { text: '**' + money(request.amount, request.from) + ' ≈ ' + money(converted, request.to) + '**\n' +
      fxSource(snapshot) + '\n1 ' + request.from + ' = ' + pair.toLocaleString(lang(), { maximumSignificantDigits: 8 }) + ' ' + request.to + detail };
  }
  function mountRates(root, app) {
    style();
    var selected = null, sequence = 0, alive = true;
    var dayValue = today(), source = 'USD', amountValue = '';
    var host = el('div', { class: 'fat-rates-page' });
    root.appendChild(host);
    function render() {
      sequence++;
      host.replaceChildren();
      var date = el('input', { type: 'date', max: today(), value: dayValue, onchange: function () { dayValue = date.value; load(false); } });
      var from = el('select', { onchange: function () { source = from.value; drawResult(); } }, CUR.map(function (c) { return opt(c, curLbl(c), c === source); }));
      var amount = el('input', { type: 'number', inputmode: 'decimal', step: 'any', min: '0', value: amountValue, placeholder: '100', dir: 'ltr',
        oninput: function () { amountValue = amount.value; drawResult(); } });
      var results = el('div', { class: 'fat-rate-results', role: 'status', 'aria-atomic': 'true' });
      var status = el('div', { class: 'field-hint', role: 'status' });
      var journal = el('div', { class: 'fat-pays' });
      var fields = rateInputs(function () {
        sequence++;
        selected = { date: date.value, rates: fields.values(), kind: 'manual' };
        status.textContent = '';
        drawResult();
      });
      function drawResult() {
        var rates = fields.valid() ? fields.values() : null;
        var entered = amount.validity.valid && amount.value !== '' ? amount.valueAsNumber : NaN;
        results.replaceChildren(...CUR.filter(function (c) { return c !== source; }).map(function (c) {
          var rate = fxConvert(1, source, c, rates);
          var value = rate == null ? NaN : entered * rate;
          return el('div', { class: 'fat-rate-result' }, [
            el('span', { class: 'field-label', text: curLbl(c) }),
            el('strong', { dir: 'ltr', text: Number.isFinite(value) ? money(value, c) : '—' }),
            el('div', { class: 'muted small', dir: 'auto', text: rate == null ? t('rateUnavailable') :
              '1 ' + source + ' = ' + rate.toLocaleString(lang(), { maximumSignificantDigits: 8 }) + ' ' + c })
          ]);
        }));
      }
      async function load(refresh) {
        var day = invoiceDay(date.value), my = ++sequence;
        selected = null; fields.set(null); drawResult();
        if (!day || day > today()) { status.textContent = t('fxDateChoose'); return; }
        status.textContent = t('fxBusy');
        var quote = await findDayRates(day, refresh).catch(function () { return null; });
        if (!alive || my !== sequence) return;
        selected = quote;
        fields.set(quote?.rates);
        status.textContent = quote ? fxSource(quote) : t('fxDateMissing');
        drawResult();
      }
      async function history() {
        var rows = await Promise.all([
          q("SELECT value FROM settings WHERE key LIKE 'invoice_rate_day_%' ORDER BY key DESC LIMIT 180").catch(function () { return []; }),
          q("SELECT substr(created_at,1,10) AS day,currency_code,rate FROM exchange_rates WHERE currency_code IN ('TRY','SYP') GROUP BY substr(created_at,1,10),currency_code HAVING id=MAX(id) ORDER BY day DESC LIMIT 360").catch(function () { return []; })
        ]);
        if (!alive || !journal.isConnected) return;
        var dates = {};
        rows[1].forEach(function (r) {
          if (!invoiceDay(r.day) || !(Number(r.rate) > 0)) return;
          var item = dates[r.day] || (dates[r.day] = { date: r.day, rates: { USD: 1 }, kind: 'local' });
          item.rates[r.currency_code] = Number(r.rate);
        });
        rows[0].forEach(function (r) { var item = jparse(r.value, null); if (invoiceDay(item?.date) && invoiceRateMap(item.rates)) dates[item.date] = item; });
        journal.replaceChildren();
        Object.keys(dates).sort().reverse().slice(0, 180).forEach(function (day) {
          var quote = dates[day];
          if (!quote || !invoiceDay(quote.date) || !invoiceRateMap(quote.rates)) return;
          journal.appendChild(el('div', { class: 'row' }, [
            el('div', null, [el('b', { text: fxSource(quote) }), el('div', { class: 'muted small', dir: 'ltr', text: ['TRY', 'SYP'].filter(function (c) { return quote.rates[c]; }).map(function (c) { return '1 USD = ' + quote.rates[c] + ' ' + c; }).join(' · ') })]),
            el('button', { type: 'button', class: 'btn small', text: t('rateUse'), onclick: function () { sequence++; selected = quote; date.value = dayValue = quote.date; fields.set(quote.rates); status.textContent = fxSource(quote); drawResult(); } })
          ]));
        });
        if (!journal.childElementCount) journal.appendChild(el('div', { class: 'muted', text: t('rateEmpty') }));
      }
      var fetchBtn = el('button', { type: 'button', class: 'btn', text: t('rateLoad'), onclick: function () { load(true); } });
      var saveBtn = el('button', { type: 'button', class: 'btn primary', text: t('rateSave'), onclick: async function () {
        var day = invoiceDay(date.value), rates = fields.values();
        if (!day || day > today() || !rates || !fields.valid()) { status.textContent = t('rateUnavailable'); return; }
        var quote = Object.assign({}, selected || { kind: 'manual' }, { date: day, rates: rates });
        saveBtn.disabled = true;
        try { await sset('invoice_rate_day_' + day, JSON.stringify(quote)); if (alive) { status.textContent = t('rateSavedMsg'); history(); } }
        catch (e) { status.textContent = String(e.message || e); }
        finally { saveBtn.disabled = false; }
      } });
      host.append(
        el('section', { class: 'card fat-rate-card' }, [el('h2', { text: t('rateIntro') }), el('div', { class: 'fat-rate-fields' }, [field(t('fxDate'), date), fields.node]),
          el('div', { class: 'actions' }, [fetchBtn, saveBtn]), status]),
        el('section', { class: 'card fat-rate-card' }, [el('h2', { text: t('rateConverter') }), el('div', { class: 'fat-rate-controls' }, [
          field(t('rateAmount'), amount), field(t('rateFrom'), from)
        ]), results]),
        el('section', { class: 'card fat-rate-card' }, [el('h2', { text: t('rateJournal') }), journal])
      );
      load(false); history();
    }
    var observer = new MutationObserver(render);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    render();
    return function () { alive = false; observer.disconnect(); };
  }
  // Fiyatın ilk halini ve varsa ara adımı sakla. Geri dönüşte yeniden kur uygulanmaz.
  function invoiceFxValue(value, origin, from, to, rates, digits, allowZero) {
    if (value === '' || value == null) return { value: value, origin: null };
    origin = origin || { p: num(value), c: from };
    if (origin.c === to) return { value: origin.p, origin: null };
    if (origin.p === 0) return { value: 0, origin: null };
    var saved = { p: origin.p, c: origin.c };
    if (origin.via && origin.via.c === to) {
      if (origin.k) saved.k = origin.k;
      return { value: origin.via.p, origin: saved };
    }
    function step(point, target) {
      if (!(rates[point.c] > 0 && rates[target] > 0)) throw new Error('rate');
      point.k = rates[target] / rates[point.c];
      var factor = Math.pow(10, digits);
      var result = Math.round(point.p * point.k * factor) / factor;
      if (!Number.isFinite(result) || (!allowZero && point.p > 0 && result === 0)) throw new Error('rate');
      return result;
    }
    var start = saved;
    if (from !== to && from !== origin.c) {
      // İkinci dönüşüm, ilk işlemin gerçekleştiği tutar üzerinden ilerler.
      saved.k = origin.k || num(value) / origin.p;
      start = saved.via = { p: num(value), c: from };
    } else if (from === to && origin.via) {
      // Kur değişimini uygula seçildiyse iki adımı da asıl fiyattan hesapla.
      start = saved.via = { p: step(saved, origin.via.c), c: origin.via.c };
    }
    return { value: step(start, to), origin: saved };
  }
  function invoiceFxItem(item, from, to, rates) {
    var source = mergeSource(item);
    if (source) {
      if (from === to) return item;
      if (!source.k) throw new Error('rate');
      var rate = source.c === to ? 1 : source.k * rates[to] / rates[from];
      return priceMergedItem(item, source, to, { k: rate, kind: 'manual' });
    }
    var copy = Object.assign({}, item);
    var amount = invoiceFxValue(item.mk ? item.mk.b : item.price, item.fx, from, to, rates, 6);
    if (amount.origin) copy.fx = amount.origin; else delete copy.fx;
    if (item.mk) {
      copy.mk = { b: amount.value, r: item.mk.r };
      copy.price = Math.round(amount.value * (1 + num(item.mk.r) / 100) * 1e6) / 1e6;
    } else copy.price = amount.value;
    return copy;
  }
  function invoiceFxDraft(draft, from, to, rates, moneyDigits) {
    var digits = moneyDigits == null ? DEC[to] : moneyDigits;
    var discount = invoiceFxValue(draft.discount, draft.discFx, from, to, rates, digits, true);
    var payment = invoiceFxValue(draft.pay_amount, draft.payFx, from, to, rates, digits, true);
    return {
      items: draft.items.map(function (it) { return invoiceFxItem(it, from, to, rates); }),
      discount: discount.value, discFx: discount.origin,
      pay_amount: payment.value, payFx: payment.origin
    };
  }
  function q(sql, p) { return F().db.all(sql, p || []); }
  function sget(k) { return F().settings.get(k).then(function (v) { return v == null ? '' : String(v); }).catch(function () { return ''; }); }
  function sset(k, v) { return F().settings.set(k, v == null ? '' : String(v)); }
  function jparse(s, d) { try { var o = JSON.parse(s); return o && typeof o === 'object' ? o : d; } catch (e) { return d; } }

  var CFG = null;
  function loadCfg() {
    return Promise.all(['invoice_company', 'invoice_defaults', 'invoice_prefix', 'invoice_signature', 'invoice_stamp', 'invoice_logo', 'invoice_layout', 'invoice_logo2'].map(sget)).then(function (r) {
      CFG = {
        company: jparse(r[0], {}), defaults: jparse(r[1], {}), prefix: r[2] || 'FAL',
        signature: r[3] || '', stamp: r[4] || '', logo: r[5] || 'falcon', layout: jparse(r[6], {}), logo2: r[7] || ''
      };
      if (!CFG.company.name) CFG.company.name = 'Falcon System';
      return CFG;
    });
  }

  // ---------- logolar / örnek imza ----------
  var EAGLE = 'M251.05 92.0967C250.533 92.7811 249.926 93.5547 249.222 94.3965C246.431 97.7327 242.143 102.152 236.17 106.463C224.232 115.079 205.538 123.285 178.526 121.544L178.253 122.835L178.255 122.836C178.256 122.836 178.257 122.836 178.259 122.837C178.263 122.838 178.268 122.84 178.275 122.843C178.29 122.848 178.311 122.856 178.339 122.866C178.394 122.886 178.475 122.914 178.581 122.951C178.794 123.025 179.107 123.132 179.513 123.264C180.324 123.527 181.504 123.891 182.987 124.296C185.953 125.106 190.136 126.08 195.007 126.742C203.996 127.964 215.395 128.127 225.827 124.163C225.383 124.646 224.854 125.198 224.236 125.799C221.988 127.986 218.587 130.829 213.987 133.44C204.798 138.657 190.796 142.965 171.579 139.221L171.251 140.511L171.452 139.875L171.252 140.511L171.253 140.512C171.254 140.512 171.255 140.512 171.257 140.513C171.26 140.514 171.266 140.516 171.272 140.518C171.286 140.522 171.305 140.527 171.33 140.535C171.381 140.551 171.456 140.574 171.555 140.604C171.751 140.663 172.041 140.749 172.413 140.855C173.158 141.069 174.238 141.366 175.577 141.702C178.255 142.374 181.977 143.205 186.155 143.834C193.377 144.921 202.077 145.426 209.094 143.395C208.962 143.501 208.826 143.614 208.682 143.727C206.789 145.202 203.826 147.129 199.574 148.898C191.076 152.435 177.398 155.355 156.789 152.734C139.171 150.492 124.902 150.202 115.363 154.311C110.561 156.379 106.94 159.568 104.709 164.174C102.811 168.092 101.942 172.991 102.152 179.02C97.4753 168.611 100.111 157.963 104.968 149.688C107.613 145.181 110.901 141.41 113.974 138.812C115.51 137.513 116.98 136.518 118.276 135.87C119.507 135.255 120.519 134.983 121.259 135.003L121.403 135.011C124.668 135.285 126.988 136.6 128.394 138.065C129.099 138.801 129.567 139.567 129.816 140.252C130.07 140.949 130.077 141.504 129.953 141.86L129.506 143.139L130.791 142.714C132.058 142.295 132.95 141.573 133.523 140.591C134.085 139.629 134.31 138.47 134.356 137.22C134.448 134.753 133.843 131.62 133.4 128.39C132.96 125.169 131.437 122.935 129.835 120.9C128.337 118.997 126.821 117.313 125.837 115.103C136.082 109.714 150.197 105.732 169.452 106.085C206.128 106.757 232.573 104.865 251.05 92.0967ZM7.28711 9.03809C14.1231 30.4343 33.9153 48.0768 63.3721 69.9375C86.1395 86.8358 94.3589 104.379 96.918 117.646C98.1991 124.287 98.0647 129.874 97.6123 133.795C97.4365 135.319 97.2112 136.59 97.0039 137.573C93.7672 127.848 85.2798 121.71 75.7891 117.602C65.5294 113.161 53.9201 111.016 46.0996 109.303C29.864 105.745 20.5195 96.4424 15.2236 88.0293C12.573 83.8183 10.9362 79.8286 9.96289 76.8936C9.8445 76.5365 9.73605 76.1952 9.63672 75.8711C13.9912 81.5036 20.9254 86.2062 27.0967 89.6357C30.7903 91.6884 34.2451 93.304 36.7764 94.4062C38.0422 94.9575 39.0782 95.381 39.7988 95.667C40.159 95.8099 40.4408 95.9191 40.6328 95.9922C40.7288 96.0287 40.8026 96.0565 40.8525 96.0752C40.8775 96.0845 40.8972 96.0909 40.9102 96.0957C40.9166 96.0981 40.9214 96.1003 40.9248 96.1016C40.9264 96.1021 40.9278 96.1022 40.9287 96.1025L40.9297 96.1035C40.93 96.1036 40.9308 96.1035 41.1602 95.4775L40.9307 96.1035L41.458 94.8818C23.9496 86.1147 15.4909 74.1545 11.3984 64.4121C9.34989 59.5353 8.39237 55.2062 7.94727 52.1016C7.82506 51.2491 7.74248 50.4892 7.68555 49.8359C13.5258 59.3455 22.6539 66.1762 30.5195 70.6963C34.7819 73.1457 38.6898 74.9273 41.5332 76.0967C42.9552 76.6815 44.112 77.1139 44.915 77.4004C45.3166 77.5437 45.6301 77.6503 45.8438 77.7217C45.9503 77.7572 46.0322 77.7837 46.0879 77.8018C46.1158 77.8108 46.1378 77.8176 46.1523 77.8223C46.1596 77.8246 46.1651 77.8269 46.1689 77.8281C46.1709 77.8287 46.1727 77.8288 46.1738 77.8291L46.1748 77.8301C46.1752 77.8301 46.1784 77.822 46.375 77.1943L46.1758 77.8301L46.7471 76.6406C24.2919 61.5272 14.4964 43.6136 10.3027 29.501C8.20439 22.4395 7.5065 16.3229 7.33301 11.9766C7.28923 10.8797 7.27824 9.89568 7.28711 9.03809Z';
  var WORD = '<g><path d="M43.96 194.048V197.852H30.375V207.343H41.5176V211.093H30.375V224.388H25.667V194.048H43.96Z"/><path d="M69.4429 194.048L80.4282 224.388H75.5337L73.186 217.037L73.0376 216.573H61.4692L61.3179 217.03L58.8823 224.388H53.9653L64.9507 194.048H69.4429ZM66.5981 200.432L62.9438 211.901L62.6665 212.77H71.8384L71.5581 211.899L67.8677 200.431L67.23 198.448L66.5981 200.432Z"/><path d="M98.374 194.048V220.584H111.325V224.388H93.666V194.048H98.374Z"/><path d="M137.627 193.469C141.221 193.469 144.238 194.337 146.715 196.04L144.989 199.655C142.956 198.39 140.606 197.761 137.952 197.761C135.834 197.761 133.926 198.228 132.238 199.166C130.55 200.105 129.225 201.408 128.26 203.067C127.297 204.729 126.83 206.625 126.83 208.739C126.83 211.103 127.321 213.198 128.324 215.012C129.337 216.825 130.757 218.231 132.568 219.218C134.396 220.2 136.526 220.674 138.93 220.674C140.081 220.674 141.207 220.562 142.302 220.335C143.219 220.139 144.248 219.83 145.387 219.417L146.213 223.224C145.462 223.565 144.866 223.815 144.42 223.975C144.024 224.123 143.581 224.256 143.086 224.376L142.573 224.493C141.821 224.655 141.036 224.778 140.218 224.862C139.392 224.955 138.53 225.003 137.627 225.003C135.223 225.003 133.147 224.689 131.387 224.081C129.738 223.511 128.232 222.645 126.873 221.484L126.604 221.249C125.116 219.902 123.92 218.248 123.022 216.275L122.847 215.876C121.941 213.717 121.489 211.454 121.489 209.083C121.489 206.863 121.89 204.783 122.688 202.841C123.485 200.89 124.632 199.175 126.136 197.693C127.678 196.185 129.337 195.11 131.109 194.459C132.885 193.806 135.05 193.469 137.627 193.469Z"/><path d="M174.183 193.469C177.418 193.469 180.235 194.137 182.656 195.451C185.079 196.766 186.952 198.604 188.292 200.964C189.637 203.311 190.321 206.06 190.321 209.227C190.321 212.32 189.622 215.041 188.241 217.411C186.863 219.781 184.978 221.637 182.577 222.99C180.181 224.328 177.388 225.003 174.183 225.003C170.987 225.003 168.188 224.328 165.768 222.988C163.349 221.635 161.456 219.779 160.07 217.41C158.699 215.041 158.009 212.32 158.009 209.227C158.009 206.06 158.692 203.311 160.037 200.966C161.386 198.606 163.271 196.767 165.708 195.451C168.14 194.136 170.958 193.469 174.183 193.469ZM174.183 197.363C172.087 197.363 170.183 197.882 168.48 198.927C166.792 199.97 165.475 201.393 164.531 203.181C163.578 204.968 163.116 206.99 163.116 209.227C163.116 211.456 163.579 213.479 164.532 215.274C165.477 217.054 166.793 218.468 168.479 219.508C170.183 220.554 172.087 221.073 174.183 221.073C176.288 221.073 178.189 220.554 179.872 219.506C181.539 218.466 182.849 217.053 183.797 215.275C184.746 213.479 185.214 211.457 185.214 209.227C185.214 207.128 184.803 205.22 183.97 203.518L183.798 203.18C182.85 201.394 181.541 199.971 179.873 198.929C178.189 197.882 176.288 197.363 174.183 197.363Z"/><path d="M210.865 194.048L223.493 213.8C223.816 214.311 224.079 214.775 224.287 215.192L224.477 215.593C224.712 216.126 224.925 216.641 225.115 217.136L226.404 216.897V194.048H230.769V224.677H225.462L212.09 204.502L211.056 202.611C210.967 202.442 210.9 202.301 210.825 202.151C210.787 202.063 210.74 201.913 210.686 201.678L209.37 201.828V224.388H204.951V194.048H210.865Z"/></g>';
  var WORD_CTI = '<g><path d="M118.062 234.271C119.078 234.271 119.932 234.485 120.646 234.89L120.418 235.37C119.742 235.037 118.991 234.873 118.172 234.873C117.367 234.873 116.623 235.055 115.962 235.429C115.317 235.79 114.8 236.296 114.428 236.944C114.058 237.595 113.887 238.327 113.887 239.122C113.887 240.009 114.069 240.82 114.459 241.524C114.848 242.216 115.395 242.757 116.096 243.142C116.821 243.524 117.633 243.695 118.515 243.695C118.941 243.695 119.36 243.654 119.767 243.573C119.976 243.532 120.197 243.475 120.43 243.404L120.534 243.887C120.432 243.93 120.345 243.968 120.272 243.996C120.11 244.056 119.921 244.113 119.702 244.165C119.43 244.208 119.169 244.251 118.902 244.285C118.643 244.317 118.363 244.333 118.062 244.333C117.26 244.333 116.591 244.232 116.039 244.044C115.484 243.849 114.983 243.552 114.533 243.151C114.093 242.749 113.733 242.262 113.455 241.684L113.341 241.431C113.05 240.731 112.905 240.004 112.905 239.248C112.905 238.524 113.035 237.856 113.289 237.241C113.543 236.627 113.909 236.078 114.388 235.599C114.815 235.179 115.27 234.874 115.746 234.673L115.952 234.594C116.52 234.385 117.216 234.271 118.062 234.271Z"/><path d="M134.605 234.47V234.909H131.294V244.116H130.547V234.909H127.238V234.47H134.605Z"/><path d="M142.847 234.47V244.116H142.083V234.47H142.847Z"/></g>';
  // Logo seçenekleri: 'falcon' = standart (CTI yazısız, v1.59.3'ten beri), 'falcon-cti' = eski (CTI yazılı), başka = kendi logom (data: URL)
  function falconLogo(color, withWord, cti) {
    var vb = !withWord ? '0 0 256 186' : cti ? '0 0 256 256' : '0 0 256 234';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + vb + '"><g fill="' + color + '" stroke="' + color + '" stroke-width="1.33"><path d="' + EAGLE + '"/>' + (withWord ? WORD + (cti ? WORD_CTI : '') : '') + '</g></svg>');
  }
  function builtinLogo(v) { return !v || v === 'falcon' || v === 'falcon-cti'; }
  function logoSrcOf(v, color) { return builtinLogo(v) ? falconLogo(color, true, v === 'falcon-cti') : v; }
  var SAMPLE_SIGN = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 120"><path d="M18 86c18-34 34-62 44-58 9 4-9 52-2 56 8 5 22-44 36-42 12 2-2 36 8 38 11 2 20-26 32-24 10 2 3 22 13 22 12 0 26-30 42-28 14 2 4 26 18 24 16-2 30-24 52-22" fill="none" stroke="#1d3d8f" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<path d="M40 98c60-6 150-8 230-14" fill="none" stroke="#1d3d8f" stroke-width="2" stroke-linecap="round"/>' +
    '<g transform="rotate(-10 150 60)"><rect x="62" y="40" width="176" height="34" rx="5" fill="none" stroke="#d22" stroke-opacity=".55" stroke-width="2.5"/>' +
    '<text x="150" y="64" text-anchor="middle" font-family="Arial, sans-serif" font-size="19" font-weight="700" fill="#d22" fill-opacity=".6" letter-spacing="2">ÖRNEK · SAMPLE</text></g></svg>');

  // ---------- resim yükleme (imza / kaşe / logo) ----------
  function fileUrl(rel) { var b = (F().fileBase) || 'falcon://files/'; return b + String(rel).split('/').map(encodeURIComponent).join('/'); }
  function readAsDataUrl(rel) {
    var lan = F().lan;
    var viaLan = lan && lan.readFile ? Promise.resolve(lan.readFile(rel)).then(function (b64) {
      if (!b64) throw new Error('empty');
      var ext = String(rel).split('.').pop().toLowerCase();
      var mime = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : ext === 'gif' ? 'image/gif' : 'image/jpeg';
      return 'data:' + mime + ';base64,' + b64;
    }) : Promise.reject(new Error('nolan'));
    return viaLan.catch(function () {
      return fetch(fileUrl(rel)).then(function (r) { return r.blob(); }).then(function (b) {
        return new Promise(function (ok, no) { var fr = new FileReader(); fr.onload = function () { ok(fr.result); }; fr.onerror = no; fr.readAsDataURL(b); });
      });
    });
  }
  // En çok 900 px; transparent = true ise beyaza yakın pikseller şeffaf olur (imza, kaşe)
  function shrink(dataUrl, transparent) {
    return new Promise(function (ok, no) {
      var im = new Image();
      im.onload = function () {
        var k = Math.min(1, 900 / Math.max(im.naturalWidth || 1, im.naturalHeight || 1));
        var w = Math.max(1, Math.round(im.naturalWidth * k)), h = Math.max(1, Math.round(im.naturalHeight * k));
        var c = document.createElement('canvas'); c.width = w; c.height = h;
        var x = c.getContext('2d'); x.drawImage(im, 0, 0, w, h);
        if (transparent) {
          try {
            var d = x.getImageData(0, 0, w, h), p = d.data;
            for (var i = 0; i < p.length; i += 4) {
              var m = Math.min(p[i], p[i + 1], p[i + 2]);
              if (m > 235) p[i + 3] = 0; else if (m > 200) p[i + 3] = Math.round(p[i + 3] * (235 - m) / 35);
            }
            x.putImageData(d, 0, 0);
          } catch (e) { /* çapraz kaynak: olduğu gibi */ }
        }
        try { ok(c.toDataURL('image/png')); } catch (e) { no(e); }
      };
      im.onerror = no; im.src = dataUrl;
    });
  }
  function pickImage(transparent) {
    return Promise.resolve(F().files.import('image', false)).then(function (r) {
      var f = Array.isArray(r) ? r[0] : r;
      if (!f || !f.relPath) return null;
      return readAsDataUrl(f.relPath).then(function (du) { return shrink(du, transparent); });
    });
  }

  // ---------- alt bilgi alanları (modüler) ----------
  // company.footer_fields = [{ k: hazır anahtar | 'custom', label: '' (boş = standart ad), value: (yalnız custom), col: 1-4, on: true }]
  // hazır anahtarların değeri company[k]'dan gelir; company.footer_titles = ['', '', '', ''] ('' = standart, '-' = başlıksız)
  var FF_KEYS = ['name', 'address', 'phone', 'fax', 'email', 'web', 'tax_office', 'tax', 'mersis', 'trade_reg', 'bank_name', 'iban'];
  var FF_COL = { name: 1, address: 1, phone: 2, fax: 2, email: 2, web: 2, tax_office: 3, tax: 3, mersis: 3, trade_reg: 3, bank_name: 4, iban: 4 };
  var FF_LTR = { phone: 1, fax: 1, email: 1, web: 1, tax: 1, mersis: 1, trade_reg: 1, iban: 1 };
  function ffDefault() { return FF_KEYS.map(function (k) { return { k: k, label: '', col: FF_COL[k], on: true }; }); }
  function ffList(c) { var l = c && Array.isArray(c.footer_fields) ? c.footer_fields : null; return l ? l : ffDefault(); }

  // ---------- PDF / önizleme HTML ----------
  var PALETTE = {
    falcon: { ink: '#13213b', accent: '#c9a227', soft: '#eef2f8', line: '#d5dbe6' },
    classic: { ink: '#1f2937', accent: '#13213b', soft: '#f5f5f5', line: '#c9ced6' },
    minimal: { ink: '#111827', accent: '#2563eb', soft: '#f8fafc', line: '#e5e7eb' },
    efatura: { ink: '#1f2a37', accent: '#1f2a37', soft: '#f6f7f9', line: '#b9c0ca' }
  };
  // v1.75.1: stok kodunun arkasına yapışmış ürün adı («PMKS05.5TLIVE CENTER …» → «PMKS05.5T») — belge okumada kod ve ad hücreleri birleşebiliyor
  function codeClean(code, names) {
    var c = String(code || '').trim(); if (!c) return c;
    var K = function (x) { return String(x || '').toLocaleUpperCase('tr').replace(/[^0-9A-Za-zÇĞİÖŞÜÂÎÛ؀-ۿ]/g, ''); };
    var kc = K(c);
    for (var j = 0; j < (names || []).length; j++) {
      var kn = K(names[j]); if (kn.length < 6) continue;
      var p = kc.indexOf(kn.slice(0, Math.min(kn.length, 10)), 1);
      while (p > 0) {
        var tail = kc.slice(p);
        if (tail.length >= 6 && (kn.indexOf(tail) === 0 || tail.indexOf(kn) === 0)) {
          // normalize edilmiş konumu özgün metne çevir
          var cnt = 0, cut = -1;
          for (var i = 0; i < c.length; i++) { if (K(c[i])) { if (cnt === p) { cut = i; break; } cnt++; } }
          if (cut > 0) { var head = c.slice(0, cut).replace(/[\s\-–—_/|:;,.]+$/, '').trim(); if (head) return head; }
          break;
        }
        p = kc.indexOf(kn.slice(0, Math.min(kn.length, 10)), p + 1);
      }
    }
    return c;
  }
  // çok satırlı ürün adı: ilk satır kalın (ürün), alttakiler özellik satırları
  function itemNameHtml(n) {
    var ls = String(n || '').replace(/\r/g, '').trim().split('\n');
    return ls.length > 1 ? '<b>' + esc(ls[0]) + '</b><br>' + ls.slice(1).map(esc).join('<br>') : esc(ls[0]);
  }
  // Fatura başına imza: şablon alanında saklanır ('falcon' = imzalı, 'falcon|ns' = imzasız) — şema değişmez, eşitlemeyle birlikte gider
  function tplOf(v) { var x = String(v || '').split('|')[0]; return PALETTE[x] ? x : 'falcon'; }
  // şablon değeri: "<şablon>[|bayrak…]" — ns: imzasız, nd: durum damgası (Ödendi / Ödenmedi / Kısmi) yok (v1.61.1), nv: KDV'siz fatura (v1.61.2)
  function tplFlagList(v) { return String(v || '').split('|').slice(1).filter(Boolean); }
  function hasFlagOn(v, f) { return tplFlagList(v).indexOf(f) < 0; }
  function withFlag(v, f, on) { var fl = tplFlagList(v).filter(function (x) { return x !== f; }); if (!on) fl.push(f); fl.sort(); return [tplOf(v)].concat(fl).join('|'); }
  function hasSign(v) { return hasFlagOn(v, 'ns'); }
  function hasStatus(v) { return hasFlagOn(v, 'nd'); }
  function hasVat(v) { return hasFlagOn(v, 'nv'); }
  function withSign(v, on) { return withFlag(v, 'ns', on); }
  // v1.64: döviz kuru satırı — 'fx' = bu faturada göster, 'nf' = bu faturada gizle, ikisi de yoksa düzen varsayılanı (layout.fx_show, varsayılan kapalı)
  function hasFx(v, cfg) { var f = tplFlagList(v); return f.indexOf('fx') >= 0 ? true : f.indexOf('nf') >= 0 ? false : !!(cfg && cfg.layout && cfg.layout.fx_show === true); }
  function withFx(v, on) { var fl = tplFlagList(v).filter(function (x) { return x !== 'fx' && x !== 'nf'; }); fl.push(on ? 'fx' : 'nf'); fl.sort(); return [tplOf(v)].concat(fl).join('|'); }
  function withStatus(v, on) { return withFlag(v, 'nd', on); }
  function withVat(v, on) { return withFlag(v, 'nv', on); }
  // v1.61.2: fatura başına karekod (nq) / barkod (nb) kapatma
  function hasQr(v) { return hasFlagOn(v, 'nq'); }
  function hasBc(v) { return hasFlagOn(v, 'nb'); }
  // v1.63: PDF düzeni — yazıyla tutar (tr / en / ar), sayfa numarası, özet kartı
  var PX = {
    tr: { words: 'Yalnız', page: 'Sayfa', items: 'Kalem', qty: 'Toplam miktar', payable: 'Ödenecek tutar', due: 'Vade', summary: 'Fatura özeti' },
    en: { words: 'Amount in words', page: 'Page', items: 'Lines', qty: 'Total quantity', payable: 'Amount due', due: 'Due date', summary: 'Invoice summary' },
    ar: { words: 'المبلغ كتابةً', page: 'صفحة', items: 'البنود', qty: 'إجمالي الكمية', payable: 'المبلغ المستحق', due: 'تاريخ الاستحقاق', summary: 'ملخص الفاتورة' }
  };
  var CURW = {
    tr: { USD: ['ABD Doları', 'Sent'], TRY: ['Türk Lirası', 'Kuruş'], SYP: ['Suriye Lirası', 'Kuruş'] },
    en: { USD: ['US Dollars', 'Cents'], TRY: ['Turkish Lira', 'Kurus'], SYP: ['Syrian Pounds', 'Piastres'] },
    ar: { USD: ['دولار أمريكي', 'سنت'], TRY: ['ليرة تركية', 'قرش'], SYP: ['ليرة سورية', 'قرش'] }
  };
  function wordsTr(n) {
    var B = ['', 'Bir', 'İki', 'Üç', 'Dört', 'Beş', 'Altı', 'Yedi', 'Sekiz', 'Dokuz'], O = ['', 'On', 'Yirmi', 'Otuz', 'Kırk', 'Elli', 'Altmış', 'Yetmiş', 'Seksen', 'Doksan'];
    var u3 = function (x) { var h = Math.floor(x / 100), r = x % 100; return (h ? (h > 1 ? B[h] + ' ' : '') + 'Yüz ' : '') + (O[Math.floor(r / 10)] ? O[Math.floor(r / 10)] + ' ' : '') + (B[r % 10] ? B[r % 10] : ''); };
    if (!n) return 'Sıfır';
    var S = ['', 'Bin', 'Milyon', 'Milyar'], out = [], i = 0;
    while (n > 0) { var g = n % 1000; if (g) out.unshift(i === 1 && g === 1 ? 'Bin' : (u3(g).trim() + (S[i] ? ' ' + S[i] : ''))); n = Math.floor(n / 1000); i++; }
    return out.join(' ').replace(/\s+/g, ' ').trim();
  }
  function wordsEn(n) {
    var A = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
    var T = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
    var u2 = function (x) { return x < 20 ? A[x] : T[Math.floor(x / 10)] + (x % 10 ? '-' + A[x % 10] : ''); };
    var u3 = function (x) { var h = Math.floor(x / 100), r = x % 100; return (h ? A[h] + ' Hundred' + (r ? ' ' : '') : '') + (r ? u2(r) : ''); };
    if (!n) return 'Zero';
    var S = ['', 'Thousand', 'Million', 'Billion'], out = [], i = 0;
    while (n > 0) { var g = n % 1000; if (g) out.unshift(u3(g) + (S[i] ? ' ' + S[i] : '')); n = Math.floor(n / 1000); i++; }
    return out.join(' ');
  }
  function wordsAr(n) {
    var U = ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة', 'أحد عشر', 'اثنا عشر', 'ثلاثة عشر', 'أربعة عشر', 'خمسة عشر', 'ستة عشر', 'سبعة عشر', 'ثمانية عشر', 'تسعة عشر'];
    var T = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
    var H = ['', 'مائة', 'مائتان', 'ثلاثمائة', 'أربعمائة', 'خمسمائة', 'ستمائة', 'سبعمائة', 'ثمانمائة', 'تسعمائة'];
    var u3 = function (x) {
      var h = Math.floor(x / 100), r = x % 100, p = [];
      if (h) p.push(H[h]);
      if (r) p.push(r < 20 ? U[r] : (r % 10 ? U[r % 10] + ' و' + T[Math.floor(r / 10)] : T[Math.floor(r / 10)]));
      return p.join(' و');
    };
    if (!n) return 'صفر';
    var SC = [null, ['ألف', 'ألفان', 'آلاف'], ['مليون', 'مليونان', 'ملايين'], ['مليار', 'ملياران', 'مليارات']], out = [], i = 0;
    while (n > 0) {
      var g = n % 1000;
      if (g) {
        if (!SC[i]) out.unshift(u3(g));
        else if (g === 1) out.unshift(SC[i][0]);
        else if (g === 2) out.unshift(SC[i][1]);
        else if (g <= 10) out.unshift(u3(g) + ' ' + SC[i][2]);
        else out.unshift(u3(g) + ' ' + SC[i][0]);
      }
      n = Math.floor(n / 1000); i++;
    }
    return out.join(' و');
  }
  function amountWords(v, cur, lg) {
    var d = DEC[cur] == null ? 2 : DEC[cur], neg = v < 0; v = Math.abs(v);
    var whole = Math.floor(v + 1e-9), frac = d ? Math.round((v - whole) * Math.pow(10, d)) : 0;
    if (frac >= Math.pow(10, d) && d) { whole++; frac = 0; }
    var W = lg === 'ar' ? wordsAr : lg === 'en' ? wordsEn : wordsTr, C = (CURW[lg] || CURW.tr)[cur] || [cur, ''];
    var s = W(whole) + ' ' + C[0] + (frac ? (lg === 'ar' ? ' و' : lg === 'en' ? ' and ' : ' ') + W(frac) + ' ' + C[1] : '');
    if (lg === 'ar') return 'فقط ' + s + ' لا غير';
    return (neg ? '− ' : '') + s;
  }
  var CODEW = { SATIS: ['Sales', 'مبيعات'], IADE: ['Return', 'مرتجع'], TEVKIFAT: ['Withholding', 'استقطاع ضريبي'], ISTISNA: ['VAT Exemption', 'إعفاء ضريبي'], OZELMATRAH: ['Special Tax Base', 'وعاء ضريبي خاص'],
    IHRACKAYITLI: ['Export-Registered', 'مسجّلة للتصدير'], TEMELFATURA: ['Basic Invoice', 'فاتورة أساسية'], TICARIFATURA: ['Commercial Invoice', 'فاتورة تجارية'], EARSIVFATURA: ['e-Archive Invoice', 'فاتورة أرشيف إلكتروني'],
    IHRACAT: ['Export', 'تصدير'], KAMU: ['Public Sector', 'القطاع العام'], YOLCUBERABERFATURA: ['Passenger Invoice', 'فاتورة مسافر'] };
  // v1.64: Türkçe karşılıklar (Falcon / Klasik / Sade şablonlarda; e-Fatura şablonu GİB kodunu aynen yazar)
  var CODETR = { SATIS: 'Satış', IADE: 'İade', TEVKIFAT: 'Tevkifat', ISTISNA: 'İstisna', OZELMATRAH: 'Özel Matrah', IHRACKAYITLI: 'İhraç Kayıtlı', TEMELFATURA: 'Temel Fatura',
    TICARIFATURA: 'Ticari Fatura', EARSIVFATURA: 'e-Arşiv Fatura', IHRACAT: 'İhracat', KAMU: 'Kamu', YOLCUBERABERFATURA: 'Yolcu Beraber Fatura' };
  // «SATIŞ», «satis», «Temel Fatura» → SATIS / TEMELFATURA
  function codeKey(v) {
    var m = { 'Ş': 'S', 'İ': 'I', 'I': 'I', 'Ğ': 'G', 'Ü': 'U', 'Ö': 'O', 'Ç': 'C', 'Â': 'A' };
    return String(v || '').toLocaleUpperCase('tr').replace(/[ŞİĞÜÖÇÂ]/g, function (x) { return m[x]; }).replace(/[\s_-]+/g, '');
  }
  function codeText(v, lg, gib) {
    var k = codeKey(v);
    if (lg === 'tr') return gib || !CODETR[k] ? v : CODETR[k];
    return CODEW[k] ? CODEW[k][lg === 'ar' ? 1 : 0] : v;
  }

  function invoiceFooterParts(value) {
    var sections = Array.isArray(value) ? value : jparse(value, []);
    if (!Array.isArray(sections)) return [];
    return sections.filter(function (part) { return part && typeof part.text === 'string' && part.text.trim(); }).map(function (part) {
      return { title: typeof part.title === 'string' ? part.title.trim() : '', text: part.text.replace(/\r\n?/g, '\n').trim() };
    });
  }
  function appendInvoiceFooters(current, incoming) {
    var sections = current.slice();
    var key = function (part) { return (part.title.trim() + '\n' + part.text.trim()).normalize('NFC').replace(/\s+/g, ' '); };
    var seen = new Set(invoiceFooterParts(current).map(key));
    incoming.forEach(function (part) {
      var k = key(part);
      if (!seen.has(k)) { seen.add(k); sections.push(part); }
    });
    return sections.filter(function (part) { return part.title.trim() || part.text.trim(); });
  }
  function invoiceFooterHtml(value, lg) {
    var sections = invoiceFooterParts(value);
    return sections.map(function (part) {
      var html = '', list = '';
      function endList() { if (list) { html += '</' + list + '>'; list = ''; } }
      part.text.split('\n').forEach(function (line) {
        var bullet = /^\s*[•●▪◦‣■*–—-]\s+(.+)$/u.exec(line);
        var number = /^\s*(\d{1,3})[.)]\s+(.+)$/.exec(line);
        var kind = bullet ? 'ul' : number ? 'ol' : '';
        if (list !== kind) { endList(); if (kind) { list = kind; html += '<' + kind + '>'; } }
        if (bullet) html += '<li dir="auto">' + esc(bullet[1]) + '</li>';
        else if (number) html += '<li dir="auto" value="' + Number(number[1]) + '">' + esc(number[2]) + '</li>';
        else if (line.trim()) html += '<p dir="auto">' + esc(line) + '</p>';
        else html += '<div class="foot-gap" aria-hidden="true"></div>';
      });
      endList();
      var compact = part.text.length <= 900 && part.text.split('\n').length <= 10;
      return '<section class="doc-footer' + (compact ? ' doc-footer-compact' : '') + '" dir="auto"><h3 dir="auto">' + esc(part.title || TX[lg].footTitle) + '</h3>' + html + '</section>';
    }).join('');
  }

  var SUMMARY_ROWS = ['quantity', 'subtotal', 'tax', 'grand', 'paid', 'remaining'];
  var SUMMARY_UI = {
    tr: { title: 'Özet satırları', hint: 'Seçili satırlar önizleme ve PDF’te gösterilir. Ödeme ve vergi satırları ilgili faturalarda görünür.', reset: 'Genel ayarları kullan' },
    en: { title: 'Summary rows', hint: 'Selected rows appear in the preview and PDF when applicable.', reset: 'Use default settings' },
    ar: { title: 'سطور الملخص', hint: 'تظهر السطور المحددة في المعاينة وملف PDF عند انطباقها.', reset: 'استخدام الإعدادات العامة' }
  };

  function summaryVisible(cfg, overrides, key) {
    if (overrides && typeof overrides[key] === 'boolean') return overrides[key];
    return (cfg.layout || {}).summaryRows?.[key] !== false;
  }

  function summaryControls(cfg, overrides, changed) {
    var lg = lang(), d = DOC[lg] || DOC.tr, x = PX[lg] || PX.tr;
    var labels = { quantity: x.items + ' · ' + x.qty, subtotal: d.subtotal, tax: d.tax, grand: d.grand, paid: d.paid, remaining: d.remaining };
    var group = el('div', { class: 'fat-chks fat-summary-controls' });
    SUMMARY_ROWS.forEach(function (key) {
      var input = el('input', { type: 'checkbox', 'data-summary-row': key, onchange: function (e) { changed(key, e.target.checked); } });
      input.checked = summaryVisible(cfg, overrides, key);
      group.appendChild(el('label', { class: 'check' }, [input, el('span', { text: labels[key] })]));
    });
    return group;
  }

  function invoicePreviewKey(inv) {
    return inv.number ? 'invoice_pv_' + String(inv.number) : '';
  }

  var STANDARD_BATCH_KEY = 'invoice_output_standard_batch';
  var STANDARD_UI = {
    tr: { all: 'Bütün Faturalar', one: 'Standart ayar', allConfirm: 'Tüm kayıtlı faturalara Fatura ayarları uygulansın mı? Faturaya özel çıktı düzenlemeleri sıfırlanacak.', oneConfirm: '{n} numaralı faturaya Fatura ayarları uygulansın mı? Faturaya özel çıktı düzenlemeleri sıfırlanacak.', done: 'Standart fatura düzeni uygulandı.' },
    en: { all: 'All Invoices', one: 'Apply standard', allConfirm: 'Apply Invoice settings to all saved invoices and reset their individual output customizations?', oneConfirm: 'Apply Invoice settings to invoice {n} and reset its output customizations?', done: 'Standard invoice layout applied.' },
    ar: { all: 'جميع الفواتير', one: 'تطبيق الإعداد القياسي', allConfirm: 'هل تريد تطبيق إعدادات الفاتورة على جميع الفواتير المحفوظة وإعادة تعيين تخصيصات الإخراج؟', oneConfirm: 'هل تريد تطبيق إعدادات الفاتورة على الفاتورة {n} وإعادة تعيين تخصيصات الإخراج؟', done: 'تم تطبيق تنسيق الفاتورة القياسي.' }
  };
  function loadInvoicePreview(key) {
    if (!key) return Promise.resolve({});
    return Promise.all([sget(key), sget(STANDARD_BATCH_KEY)]).then(function (values) {
      var saved = jparse(values[0], {}), batch = jparse(values[1], null);
      if (batch?.token && Array.isArray(batch.keys) && batch.keys.includes(key) && saved.standardToken !== batch.token) {
        return { standard: true, standardToken: batch.token };
      }
      return saved;
    });
  }
  function invoiceOutput(inv, cfg, saved) {
    var defaults = cfg.defaults || {};
    var template = saved.standard ? withVat(withStatus(tplOf(defaults.template), defaults.status_stamp !== false), hasVat(inv.template)) : inv.template;
    return Object.assign({}, inv, {
      template: saved.tpl || template,
      lang: DOC[saved.lang] ? saved.lang : (saved.standard && DOC[defaults.lang] ? defaults.lang : inv.lang)
    });
  }

  var INVOICE_DATE_LABEL = { tr: 'Fatura Tarihi', en: 'Invoice Date', ar: 'تاريخ الفاتورة' };
  var PAYMENT_DATE_LABEL = { tr: 'Ödeme Tarihi', en: 'Payment Due Date', ar: 'تاريخ استحقاق الدفع' };

  var SHAPE_SECTIONS = ['parties', 'details', 'rates', 'items', 'totals', 'notes'];
  var RATE_LAYOUT = {
    tr: { name: 'Kur', section: 'Döviz kuru', placement: 'Kur yerleşimi', inline: 'Fatura bilgilerinin yanında', block: 'Ayrı, taşınabilir bölüm', lines: 'Kur satırları', one: 'Tek satır', two: 'İki satır', loading: 'Günün kuru alınıyor…', missing: 'Bugün için Suriye piyasası kuru bulunamadı.', refresh: 'Günün kurunu yenile', market: 'Suriye piyasası' },
    en: { name: 'Exchange rates', section: 'Exchange rates', placement: 'Rate placement', inline: 'Alongside invoice details', block: 'Separate, movable section', lines: 'Rate lines', one: 'One line', two: 'Two lines', loading: 'Loading today’s rates…', missing: 'No Syrian market rates available for today.', refresh: 'Refresh today’s rates', market: 'Syrian market' },
    ar: { name: 'أسعار الصرف', section: 'أسعار الصرف', placement: 'موضع أسعار الصرف', inline: 'إلى جانب بيانات الفاتورة', block: 'قسم مستقل قابل للنقل', lines: 'سطور أسعار الصرف', one: 'سطر واحد', two: 'سطران', loading: 'جارٍ تحميل أسعار اليوم…', missing: 'أسعار السوق السورية غير متاحة لليوم.', refresh: 'تحديث أسعار اليوم', market: 'السوق السورية' }
  };
  var SHAPE_UI = {
    tr: { name: 'Fatura şekillendirme', sections: 'Bölümler', hint: 'Falcon System şablonu. Bölümleri tutup sürükleyin veya okları kullanın. Seçimi kaldırınca bölüm PDF’te gizlenir.',
      parties: 'Satıcı ve alıcı', details: 'Fatura bilgileri ve kodlar', items: 'Ürün / hizmet tablosu', totals: 'Toplamlar ve imza', notes: 'Fatura alt bilgileri',
      custom: 'Metin kutusu', add: 'Metin kutusu ekle', language: 'Çıktı dili', heading: 'Bölüm başlığı', text: 'Metin', drag: 'Sürükle',
      labels: 'Belge başlıkları', preview: 'Örnek önizleme', up: 'Yukarı taşı', down: 'Aşağı taşı' },
    en: { name: 'Invoice designer', sections: 'Sections', hint: 'Falcon System template. Drag sections or use the arrow buttons. Clear a checkbox to hide the section in the PDF.',
      parties: 'Seller and buyer', details: 'Invoice details and codes', items: 'Goods / services table', totals: 'Totals and signature', notes: 'Invoice footer notes',
      custom: 'Text box', add: 'Add text box', language: 'Output language', heading: 'Section heading', text: 'Text', drag: 'Drag',
      labels: 'Document headings', preview: 'Sample preview', up: 'Move up', down: 'Move down' },
    ar: { name: 'تصميم الفاتورة', sections: 'الأقسام', hint: 'قالب Falcon System. اسحب الأقسام أو استخدم الأسهم. أزل علامة التحديد لإخفاء القسم في ملف PDF.',
      parties: 'البائع والمشتري', details: 'بيانات الفاتورة والرموز', items: 'جدول السلع والخدمات', totals: 'الإجماليات والتوقيع', notes: 'ملاحظات أسفل الفاتورة',
      custom: 'مربع نص', add: 'إضافة مربع نص', language: 'لغة الإخراج', heading: 'عنوان القسم', text: 'النص', drag: 'سحب',
      labels: 'عناوين المستند', preview: 'معاينة مثال', up: 'نقل لأعلى', down: 'نقل لأسفل' }
  };

  function shapeTranslations(values) {
    var out = {};
    ['tr', 'en', 'ar'].forEach(function (lg) {
      if (typeof values?.[lg] === 'string') out[lg] = values[lg];
    });
    return out;
  }

  function invoiceShape(value) {
    var out = { labels: {}, sections: [], ratePlacement: value?.ratePlacement === 'block' ? 'block' : 'inline',
      rateLines: value?.rateLines === 2 ? 2 : 1 }, used = new Set();
    ['document', 'seller', 'buyer', 'number', 'date', 'due_date', 'subtotal', 'tax', 'grand', 'paid', 'remaining'].forEach(function (key) {
      out.labels[key] = shapeTranslations(value?.labels?.[key]);
    });
    (Array.isArray(value?.sections) ? value.sections : []).forEach(function (part) {
      if (!part || typeof part.id !== 'string' || used.has(part.id) || (SHAPE_SECTIONS.indexOf(part.id) < 0 && !/^text-[a-zA-Z0-9-]+$/.test(part.id))) return;
      used.add(part.id);
      out.sections.push({ id: part.id, on: part.on !== false, title: shapeTranslations(part.title), text: shapeTranslations(part.text) });
    });
    SHAPE_SECTIONS.forEach(function (id) {
      if (used.has(id)) return;
      var part = { id: id, on: true, title: {}, text: {} };
      if (id === 'rates' && used.has('details')) {
        out.sections.splice(out.sections.findIndex(function (p) { return p.id === 'details'; }) + 1, 0, part);
      } else out.sections.push(part);
    });
    return out;
  }

  function shapeLabelDefaults(lg) {
    var d = DOC[lg] || DOC.tr;
    return { document: d.title, seller: d.seller, buyer: d.billTo, number: fLabel('meta', { k: 'number' }, lg),
      date: INVOICE_DATE_LABEL[lg], due_date: PAYMENT_DATE_LABEL[lg], subtotal: d.subtotal, tax: d.tax, grand: d.grand, paid: d.paid, remaining: d.remaining };
  }

  function invoiceHtml(inv, cfg, forPdf, summaryOverrides) {
    var lg = DOC[inv.lang] ? inv.lang : lang();
    var D = DOC[lg], LB = LBL[lg] || LBL.tr, rtl = lg === 'ar', cur = inv.currency_code, tpl = tplOf(inv.template), P = PALETTE[tpl], gib = tpl === 'efatura', corporate = tpl === 'falcon';
    var shape = corporate ? invoiceShape(cfg.layout?.invoiceShape) : null;
    var heading = function (key, fallback) { return shape?.labels[key]?.[lg]?.trim() || fallback; };
    var items = jparse(inv.items, []); if (!Array.isArray(items)) items = [];
    items = items.map(function (it) {
      if (!it) return it;
      var code = it.code ? codeClean(it.code, [it._n0, it.name]) : it.code;
      var unit = quantityUnit(it.unit, lg);
      return code === it.code && unit === it.unit ? it : Object.assign({}, it, { code: code, unit: unit });
    });
    var meta = jparse(inv.meta, {}) || {};
    var footer = invoiceFooterHtml(meta.invoice_footer, lg);
    var c = cfg.company || {};
    var logoSrc = logoSrcOf(cfg.logo, tpl === 'falcon' ? '#ffffff' : P.ink);
    var sign = hasSign(inv.template) ? (cfg.signature || SAMPLE_SIGN) : '';
    var remaining = rnd((inv.total || 0) - (inv.paid || 0), cur);
    var st = inv.status || 'pending';
    var M = function (n) { return '<span dir="ltr" class="m">' + esc(money(n, cur, lg)) + '</span>'; };
    var L = function (x) { return '<span dir="ltr">' + esc(x) + '</span>'; };
    var pct = function (v) { var x = fmt(num(v), 'X', lg).replace(/[.,]00$/, ''); return lg === 'tr' ? '%' + x : x + '%'; };
    var pos = c.info_pos === 'top' || c.info_pos === 'bottom' ? c.info_pos : 'both';
    // satır KDV'si: kalemlerde vat varsa (ya da düzende KDV sütunu açıksa) her satırın KDV'si; yoksa fatura geneli oran
    var noVat = !hasVat(inv.template);
    var perLine = !noVat && items.some(function (it) { return it.vat != null && it.vat !== ''; });
    var tt = calcTotals(items, inv.discount, noVat ? 0 : inv.tax_rate, cur, perLine);
    var rounding = num(jparse(inv.meta, {})?.target_rounding);
    tt.total = rnd(tt.total + rounding, cur);
    var X = PX[lg] || PX.tr, lay0 = cfg.layout || {};
    var vset = {}; items.forEach(function (it) { vset[String(num(it.vat))] = 1; });
    var oneVat = perLine && Object.keys(vset).length === 1 && lay0.vat_cols !== 'always';
    var codeInline = lay0.code_inline === true;
    var cols = layOn(cfg, 'cols').filter(function (f) { return (perLine && !oneVat) || (f.k !== 'vat' && f.k !== 'vat_amount'); })
      .filter(function (f) { return !(codeInline && f.k === 'code'); });
    var hasCodeCol = layHas(cfg, 'cols', 'code');
    // v1.75.1: bütün satırlarda boş olan depo / stok kodu / ek sütunlar çıktıda yer kaplamaz
    var STDC = { no: 1, name: 1, qty: 1, unit: 1, price: 1, amount: 1, vat: 1, vat_amount: 1 };
    if (lay0.empty_cols !== 'show') cols = cols.filter(function (f) {
      if (STDC[f.k]) return true;
      return items.some(function (it) { var v = f.k === 'depot' || f.k === 'code' ? it[f.k] : (it.x || {})[f.k]; return String(v == null ? '' : v).trim() !== ''; });
    });
    var unitCol = cols.some(function (f) { return f.k === 'unit'; });
    var taxLine = [c.tax_office ? esc(D.taxOffice) + ': ' + esc(c.tax_office) : '', c.tax ? esc(D.taxNo) + ': ' + L(c.tax) : ''].filter(Boolean).join(' · ');
    var contact = pos === 'bottom' ? [] : [c.address ? esc(c.address) : '', c.phone ? '☎ ' + L(c.phone) : '', c.email ? '✉ ' + L(c.email) : '', c.web ? L(c.web) : '', taxLine].filter(Boolean);
    var KV = function (k, v, ltr) { return v ? '<div><span class="k">' + esc(k) + ':</span> ' + (ltr ? L(v) : esc(v)) + '</div>' : ''; };
    var colHtml = ['', '', '', ''], fTitles = Array.isArray(c.footer_titles) ? c.footer_titles : [];
    ffList(c).forEach(function (f) {
      if (!f || f.on === false) return;
      var custom = f.k === 'custom' || FF_KEYS.indexOf(f.k) < 0;
      var v = String((custom ? f.value : c[f.k]) || '').trim(); if (!v) return;
      var lb = String(f.label || '').trim() || (custom ? '' : D.ff[f.k]);
      var ci2 = Math.min(4, Math.max(1, Number(f.col) || 1)) - 1, ltr = !custom && FF_LTR[f.k];
      var h;
      if (!custom && !String(f.label || '').trim() && f.k === 'name') h = '<div><b>' + esc(v) + '</b></div>';
      else if (!custom && !String(f.label || '').trim() && f.k === 'address') h = '<div class="ad">' + esc(v) + '</div>';
      else h = lb ? KV(lb, v, ltr) : '<div class="ad">' + esc(v) + '</div>';
      colHtml[ci2] += h;
    });
    var fDef = [D.seller, D.contactH, D.legalH, D.bankH];
    var fcols = colHtml.map(function (x, i) {
      if (!x) return '';
      var tt2 = String(fTitles[i] || '').trim(); tt2 = tt2 === '-' ? '' : (tt2 || fDef[i]);
      return '<div class="fc">' + (tt2 ? '<h5>' + esc(tt2) + '</h5>' : '') + x + '</div>';
    }).join('');
    // fatura bilgileri (düzendeki sırayla)
    var metaVal = function (k) {
      if (k === 'date') return dmy(inv.date); if (k === 'number') return inv.number; if (k === 'due_date') return inv.due_date ? dmy(inv.due_date) : '';
      if ((k === 'inv_type' || k === 'scenario') && meta[k]) return codeText(meta[k], lg, gib);
      return meta[k] || '';
    };
    var LTR_META = { date: 1, due_date: 1, number: 1, ettn: 1, customization: 1, issue_time: 1, order_no: 1, waybill_no: 1, campaign: 1 };
    var metaRows = layOn(cfg, 'meta').filter(function (f) { return metaVal(f.k); }).map(function (f) { return { k: f.k, label: corporate && !f.label && f.k === 'date' ? INVOICE_DATE_LABEL[lg] : corporate && !f.label && f.k === 'due_date' ? PAYMENT_DATE_LABEL[lg] : fLabel('meta', f, lg), v: metaVal(f.k), ltr: LTR_META[f.k] || f.custom }; });
    // v1.64: döviz kuru satırı varsayılan olarak GİZLİ; fatura başına (önizlemedeki «Döviz kuru») ya da Ayarlar → Fatura düzeni varsayılanıyla açılır.
    // Metin: önizlemede seçilen kurlar (inv._fx, ör. «1 USD = 51,17 TRY · 1 USD = 13.000 SYP»); yoksa düzenleyicide çeviride kullanılan kur (meta.fx_rate)
    var fxDay = jparse(meta.fx_day, null);
    var recorded = invoiceRateMap(fxDay?.rates);
    var fxTxt = inv._fx || meta.fx_rate || (recorded ? ['TRY', 'SYP'].filter(function (c) { return recorded[c]; })
      .map(function (c) { return '1 USD = ' + fmt(recorded[c], 'X', lg) + ' ' + c; }).join(' · ') : '');
    if (fxDay && invoiceDay(fxDay.date) && invoiceRateMap(fxDay.rates)) {
      var source = fxDay.kind === 'manual' ? TX[lg].fxManual : fxDay.kind === 'local' ? TX[lg].fxSameDay : fxDay.source;
      metaRows.push({ k: 'fx_day', label: TX[lg].fxDate, v: dmy(fxDay.date) + (source ? ' · ' + source : ''), ltr: true });
    }
    if (hasFx(inv.template, cfg) && fxTxt) metaRows.push({ k: 'fx_rate', label: D.fxRate, v: fxTxt, ltr: true });
    // müşteri alanları
    var custVal = function (k) {
      if (k === 'tax_no') return inv.customer_tax || ''; if (k === 'address') return inv.customer_address || ''; if (k === 'phone') return inv.customer_phone || ''; if (k === 'email') return inv.customer_email || '';
      return meta['c.' + k] || '';
    };
    var LTR_CUST = { tax_no: 1, phone: 1, email: 1, web: 1, postal_code: 1 };
    var custF = layOn(cfg, 'cust');
    var ADDR = { address: 1, district: 1, city: 1, postal_code: 1, country: 1 };
    var UP = function (x) { return String(x || '').toLocaleUpperCase('tr'); };
    var custLines = function (withLabels) {
      var a0 = UP(custVal('address'));
      // il / ilçe adresin içinde yazıyorsa ikinci kez basılmaz
      var addr = custF.filter(function (f) { var v = custVal(f.k); return ADDR[f.k] && v && (f.k === 'address' || a0.indexOf(UP(v)) < 0); }).map(function (f) { return esc(custVal(f.k)); });
      var out = [], placed = false;
      custF.forEach(function (f) {
        if (ADDR[f.k]) { if (!placed && addr.length) { out.push('<span class="ad">' + addr.join(' ') + '</span>'); placed = true; } return; }
        var v = custVal(f.k); if (!v) return;
        var lb = fLabel('cust', f, lg);
        out.push((withLabels || (f.k !== 'phone' && f.k !== 'email') ? '<span class="k">' + esc(lb) + ':</span> ' : f.k === 'phone' ? '☎ ' : '✉ ') + (LTR_CUST[f.k] ? L(v) : esc(v)));
      });
      return out;
    };
    // kalemler
    // v1.75.1: sabit tablo düzeni — sütun genişlikleri içerikten hesaplanır, toplam hiçbir zaman sayfa genişliğini (182 mm) aşmaz; ürün adı kalan yeri alır
    var many0 = cols.length > 8, FPT = many0 ? 8.4 : 8.9, PADH = many0 ? 3.2 : 4, AVAIL = 182, NAME_MIN = cols.length > 6 ? 42 : 50;
    var tw = function (x, em) { return Array.from(String(x == null ? '' : x)).length * 0.6 * FPT * (em || 1) * 0.3528; };
    var mx = function (f, em) { return items.reduce(function (a, it, i) { return Math.max(a, tw(f(it, i), em)); }, 0) + PADH; };
    var lineOf = function (it) { return rnd(num(it.qty) * num(it.price), cur); };
    var k00 = tt.subtotal > 0 ? (tt.subtotal - tt.discount) / tt.subtotal : 0;
    var CWm = {}, MINW = { no: 7, depot: 12, code: 16, unit: 11, vat: 11, qty: 13, price: 18, amount: 22, vat_amount: 18 }, MAXW = { depot: 24, code: 36 };
    cols.forEach(function (f) {
      var w;
      switch (f.k) {
        case 'name': return;
        case 'no': w = tw(items.length) + PADH; break;
        case 'depot': w = mx(function (it) { return it.depot; }, 0.84); break;
        case 'code': w = mx(function (it) { return it.code; }, 0.84); break;
        case 'unit': w = mx(function (it) { return it.unit; }); break;
        case 'qty': w = mx(function (it) { return fmt(num(it.qty), 'X', lg).replace(/[.,]00$/, '') + (!unitCol && it.unit ? ' ' + it.unit : ''); }); break;
        case 'price': w = mx(function (it) { return money(it.price, cur, lg); }); break;
        case 'amount': w = mx(function (it) { return money(lineOf(it), cur, lg); }); break;
        case 'vat': w = mx(function (it) { return it.vat != null && it.vat !== '' ? fmt(num(it.vat), 'X', lg) + '%' : ''; }); break;
        case 'vat_amount': w = mx(function (it) { return money(rnd(num(it.qty) * num(it.price) * k00 * num(it.vat) / 100, cur), cur, lg); }); break;
        default: w = mx(function (it) { return (it.x || {})[f.k]; }); MAXW[f.k] = 30; MINW[f.k] = 14;
      }
      // başlığın en uzun kelimesi bölünmesin (kalın yazı ~%10 geniş)
      var hl = f.k === 'no' && !f.label && !gib ? '#' : fLabel('cols', f, lg);
      var hw = String(hl || '').split(/\s+/).reduce(function (a, x) { return Math.max(a, tw(x, (many0 ? 7.8 : 9) / FPT * 1.12)); }, 0) + PADH;
      CWm[f.k] = Math.min(Math.max(MAXW[f.k] || 60, hw), Math.max(MINW[f.k] || 10, w, hw));
    });
    var sumW = function () { return Object.keys(CWm).reduce(function (a, k) { return a + CWm[k]; }, 0); };
    var hasName = cols.some(function (f) { return f.k === 'name'; });
    var room = AVAIL - (hasName ? NAME_MIN : 0);
    // önce metin sütunları (depo, kod, ek) en dar hâline, yine sığmazsa hepsi orantılı daralır ve yazı küçülür
    if (sumW() > room) Object.keys(CWm).forEach(function (k) { if (!STDC[k] || k === 'unit') { var ex = sumW() - room; if (ex > 0) CWm[k] = Math.max(MINW[k] || 10, CWm[k] - ex); } });
    var FK = 1;
    var s0 = sumW(); if (s0 > room) { FK = Math.max(0.72, room / s0); Object.keys(CWm).forEach(function (k) { CWm[k] = CWm[k] * room / s0; }); }
    var CW = {}; Object.keys(CWm).forEach(function (k) { CW[k] = CWm[k].toFixed(1) + 'mm'; });
    var NUMC = { qty: 1, price: 1, amount: 1, vat: 1, vat_amount: 1 };
    var thead = '<tr>' + cols.map(function (f) {
      var cls = NUMC[f.k] ? 'n' : f.k === 'no' || f.k === 'unit' ? 'c' : '';
      return '<th class="' + cls + '"' + (CW[f.k] ? ' style="width:' + CW[f.k] + '"' : '') + '>' + esc(f.k === 'no' && !f.label && !gib ? '#' : fLabel('cols', f, lg)) + '</th>';
    }).join('') + '</tr>';
    var k0 = tt.subtotal > 0 ? (tt.subtotal - tt.discount) / tt.subtotal : 0;
    var rows = items.map(function (it, i) {
      var line = rnd(num(it.qty) * num(it.price), cur), x = it.x || {};
      var qty = esc(fmt(num(it.qty), 'X', lg).replace(/[.,]00$/, '')) + (!unitCol && it.unit ? ' ' + esc(it.unit) : '');
      return '<tr>' + cols.map(function (f) {
        switch (f.k) {
          case 'no': return '<td class="c">' + (i + 1) + '</td>';
          case 'depot': return '<td class="cd">' + esc(it.depot || '') + '</td>';
          case 'code': return '<td class="cd" dir="ltr">' + esc(it.code || '') + '</td>';
          case 'name': return '<td class="nm">' + itemNameHtml(it.name) + (codeInline && hasCodeCol && it.code ? '<div class="sc" dir="ltr">' + esc(it.code) + '</div>' : '') + '</td>';
          case 'qty': return '<td class="n">' + qty + '</td>';
          case 'unit': return '<td class="c">' + esc(it.unit || '') + '</td>';
          case 'price': return '<td class="n">' + M(it.price) + '</td>';
          case 'amount': return '<td class="n">' + M(line) + '</td>';
          case 'vat': return '<td class="n">' + (it.vat != null && it.vat !== '' ? L(pct(it.vat)) : '') + '</td>';
          case 'vat_amount': return '<td class="n">' + M(rnd(num(it.qty) * num(it.price) * k0 * num(it.vat) / 100, cur)) + '</td>';
          default: return '<td>' + esc(x[f.k] || '') + '</td>';
        }
      }).join('') + '</tr>';
    }).join('');
    var units = {}; items.forEach(function (it) { units[String(it.unit || '')] = 1; });
    var uList = Object.keys(units), qSum = items.reduce(function (a, it) { return a + num(it.qty); }, 0);
    var qTxt = esc(fmt(qSum, 'X', lg).replace(/[.,]00$/, '')) + (uList.length === 1 && uList[0] ? ' ' + esc(uList[0]) : '');
    var show = function (key) { return summaryVisible(cfg, summaryOverrides, key); };
    var cntRow = show('quantity') ? '<tr class="q"><td>' + esc(X.items) + ' · ' + esc(X.qty) + '</td><td class="n"><span dir="ltr">' + items.length + ' · ' + qTxt + '</span></td></tr>' : '';
    var rates = Object.keys(tt.byRate).sort(function (a, b) { return Number(b) - Number(a); });
    var G = LB.gib;
    var vatRows = noVat || !show('tax') ? '' : perLine ? rates.map(function (r) { return '<tr><td>' + esc(heading('tax', gib || lg === 'tr' ? G.vat : D.tax)) + ' (' + pct(r) + ')</td><td class="n">' + M(tt.byRate[r].tax) + '</td></tr>'; }).join('')
      : (inv.tax_rate ? '<tr><td>' + esc(heading('tax', D.tax)) + ' (' + pct(inv.tax_rate) + ')</td><td class="n">' + M(inv.tax) + '</td></tr>' : '');
    if (rounding) vatRows += '<tr><td>' + esc((TX[lg] || TX.tr).totalRounding) + '</td><td class="n">' + M(rounding) + '</td></tr>';
    var totalRow = function (label, amount, cls) {
      return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td>' + esc(label) + '</td><td class="n">' + M(amount) + '</td></tr>';
    };
    var payable = inv.paid > 0 ? remaining : inv.total;
    var totals = cntRow +
      (show('subtotal') ? totalRow(heading('subtotal', gib ? G.subtotal : D.subtotal), inv.subtotal) : '') +
      (gib ? totalRow(G.discount, inv.discount || 0) : inv.discount ? '<tr><td>' + D.discount + '</td><td class="n">− ' + M(inv.discount) + '</td></tr>' : '') +
      vatRows +
      (show('grand') && (!gib || !noVat || !show('remaining')) ? totalRow(heading('grand', gib && !noVat ? G.total : D.grand), inv.total, gib && show('remaining') ? '' : 'g') : '') +
      (show('paid') && inv.paid > 0 ? totalRow(heading('paid', D.paid), inv.paid) : '') +
      (show('remaining') && (gib || inv.paid > 0) ? totalRow(heading('remaining', gib ? G.payable : D.remaining), payable, gib ? 'g' : 'r') : '');
    var totalTable = totals ? '<table class="tot">' + totals + '</table>' : '';
    var lay = cfg.layout || {};
    var words = lay.words !== false ? '<div class="wd"><span class="k">' + esc(X.words) + ':</span> ' + esc(amountWords(num(payable), cur, lg)) + '</div>' : '';
    var qr = lay.qr !== false && hasQr(inv.template) ? qrSvg(qrPayload(inv, cfg, tt), '#000') : '';
    var bc = lay.barcode !== false && hasBc(inv.template) ? barcodeSvg(inv.number, '#000') : '';
    var font = rtl ? "'Noto Sans Arabic','Segoe UI',Tahoma,Arial,sans-serif" : "'Segoe UI','Inter',Arial,'Noto Sans Arabic',sans-serif";
    var many = cols.length > 8;
    var css =
      '@page{size:210mm 297mm;margin:10mm 0 12mm}@page:first{margin-top:0}*{box-sizing:border-box}html,body{margin:0;padding:0}table{color:inherit;font-size:inherit;font-family:inherit}' +
      '.inv{width:210mm;min-height:285mm;padding:0 0 4mm;font-family:' + font + ';color:' + P.ink + ';font-size:10.5pt;background:#fff;position:relative;-webkit-print-color-adjust:exact;print-color-adjust:exact;display:flex;flex-direction:column}' +
      '.hd{display:flex;justify-content:space-between;align-items:center;gap:10mm;padding:9mm 14mm 7mm;' + (tpl === 'falcon' ? 'background:' + P.ink + ';color:#fff;border-bottom:3px solid ' + P.accent + ';' : tpl === 'classic' ? 'border-bottom:2px solid ' + P.ink + ';margin:0 14mm;padding:12mm 0 7mm;' : 'border-bottom:1px solid ' + P.line + ';margin:0 14mm;padding:12mm 0 7mm;') + '}' +
      '.brand{display:flex;align-items:center;gap:5mm}.brand img{height:' + (tpl === 'minimal' ? '20mm' : '25mm') + ';width:auto}' +
      '.co{font-size:9pt;line-height:1.55;opacity:.95}.co b{font-size:13pt;display:block;margin-bottom:1mm;letter-spacing:.02em}' +
      '.tt{text-align:' + (rtl ? 'left' : 'right') + '}.tt h1{margin:0;font-size:' + (rtl ? '26pt' : '24pt') + ';letter-spacing:' + (rtl ? '0' : '.14em') + ';font-weight:800;color:' + (tpl === 'falcon' ? '#fff' : P.accent) + '}' +
      '.tt .o{font-size:8.5pt;opacity:.75;margin-top:1mm}.meta{margin-top:3mm;font-size:9pt;line-height:1.55}.meta span{opacity:.75}.tt .l2{max-height:14mm;max-width:50mm;margin-bottom:2mm}' +
      '.body{padding:6mm 14mm 0;flex:1}' +
      '.falcon-hd,.falcon-parties{direction:ltr}.falcon-hd .brand{min-width:0}.falcon-hd .brand img{max-width:38mm;object-fit:contain}.falcon-hd .co{overflow-wrap:anywhere}' +
      '.falcon-doc{display:flex;align-items:center;justify-content:flex-end;gap:6mm;min-width:0}.falcon-doc .tt{text-align:right}.falcon-doc .l2{object-fit:contain}.falcon-qr{flex:none}.falcon-qr svg{display:block;width:31mm;height:31mm}' +
      '.falcon-parties{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-items:start;gap:6mm;margin-bottom:4mm;break-inside:avoid}.falcon-parties .box{min-width:0;overflow-wrap:anywhere}.falcon-parties .box>b{display:inline-block}' +
      '.falcon-facts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:2mm 3mm;margin-top:3mm;border-top:1px solid ' + P.line + ';padding-top:2mm}.falcon-facts .first{grid-column:1/-1}.falcon-fact span{display:block;color:' + P.ink + ';opacity:.72;font-size:8pt;line-height:1.26}' +
      '.falcon-fact b{font-size:9pt;font-weight:650;line-height:1.35}.falcon-extras{display:flex;flex-wrap:wrap;gap:1.5mm 5mm;margin-bottom:4mm;font-size:8.5pt;overflow-wrap:anywhere}.falcon-extras .falcon-fact span{display:inline;margin-inline-end:1mm}.falcon-doc-codes{display:flex;justify-content:space-between;align-items:center;gap:3mm;margin:0 0 4mm;flex-wrap:wrap}' +
      '.falcon-section+.falcon-section{margin-top:3mm}.falcon-section .falcon-parties,.falcon-section .falcon-extras,.falcon-section .falcon-doc-codes{margin-bottom:0}.falcon-section-title{font-size:11pt;margin:0 0 2mm;break-after:avoid}.falcon-custom-text{padding:3mm 4mm;background:' + P.soft + ';border-radius:1.5mm;overflow-wrap:anywhere;white-space:pre-wrap;orphans:2;widows:2}.falcon-section .doc-footer:first-of-type{margin-top:0}' +
      '.falcon-rate-card{padding:3mm 4mm;background:' + P.soft + ';border-radius:1.5mm;break-inside:avoid}.falcon-rate-card .falcon-fact{display:flex;flex-wrap:wrap;align-items:baseline;gap:1mm 4mm}.falcon-rate-lines{display:inline-grid;gap:1mm;text-align:start;vertical-align:top}.falcon-rate-lines span{margin:0!important}.falcon-extras .falcon-fact.rate{align-self:flex-start}' +
      '.parties{display:flex;justify-content:space-between;gap:8mm;margin-bottom:5mm}' +
      '.box{flex:1;background:' + P.soft + ';border-' + (rtl ? 'right' : 'left') + ':3px solid ' + P.accent + ';padding:4mm 5mm;border-radius:2mm;font-size:9.5pt;line-height:1.6}' +
      '.box h3{margin:0 0 1.5mm;font-size:8.5pt;text-transform:uppercase;letter-spacing:.08em;opacity:.7}.box b{font-size:11.5pt}.box .k,.gb .k{opacity:.7}' +
      '.stbox{display:flex;flex-direction:column;align-items:' + (rtl ? 'flex-start' : 'flex-end') + ';justify-content:center;gap:2.5mm;min-width:45mm}' +
      '.codes{display:flex;gap:3mm;align-items:center}.codes .qr svg{width:24mm;height:24mm;display:block}.bc svg{width:52mm;height:10mm;display:block}.bc .t{font-size:6.5pt;text-align:center;letter-spacing:.04em;margin-top:.6mm}' +
      '.st{display:inline-block;border:2px solid currentColor;border-radius:2mm;padding:1.5mm 4mm;font-weight:800;letter-spacing:.08em;font-size:11pt;transform:rotate(' + (rtl ? '4' : '-4') + 'deg)}' +
      '.st.paid{color:#15803d}.st.partial{color:#b45309}.st.pending{color:#b91c1c}.st.cancelled{color:#6b7280}' +
      'table.it{width:100%;table-layout:fixed;border-collapse:collapse;font-size:' + (FPT * FK).toFixed(2) + 'pt}table.it th{overflow-wrap:normal;word-break:keep-all}table.it td{overflow-wrap:break-word}' +
      'table.it th{background:' + (tpl === 'minimal' ? 'transparent' : gib ? '#e9ecf1' : P.ink) + ';color:' + (tpl === 'minimal' || gib ? P.ink : '#fff') + ';font-weight:700;padding:' + (many ? '2mm 1.6mm' : '2.6mm 2.5mm') + ';text-align:' + (rtl ? 'right' : 'left') + ';font-size:' + ((many ? 7.8 : 9) / FPT).toFixed(3) + 'em;vertical-align:bottom;' + (tpl === 'minimal' ? 'border-bottom:2px solid ' + P.ink + ';' : '') + '}' +
      'table.it tr{break-inside:avoid}table.it td{line-height:1.25;padding:' + (many ? '1.3mm 1.6mm' : '1.5mm 2mm') + ';border-bottom:1px solid ' + P.line + ';vertical-align:' + (gib ? 'middle' : 'top') + '}' +
      (tpl === 'classic' || gib ? 'table.it td,table.it th{border:1px solid ' + P.line + '}' : '') +
      'table.it tr:nth-child(even) td{background:' + (tpl === 'minimal' ? '#fff' : P.soft) + '}table.it td.cd{white-space:normal;overflow-wrap:anywhere;word-break:break-word;font-size:.84em;opacity:.85}table.it td.nm{overflow-wrap:anywhere}table.it.wrapall td,table.it.wrapall th{white-space:normal!important;overflow-wrap:anywhere}table.it td.nm .sc{font-size:.82em;opacity:.6;margin-top:.4mm;letter-spacing:.02em}' +
      '.n{text-align:' + (rtl ? 'left' : 'right') + ';white-space:nowrap}table.it th.n{text-align:' + (rtl ? 'left' : 'right') + ';white-space:normal}.c,table.it th.c{text-align:center}.m{unicode-bidi:isolate}' +
      '.end{break-inside:avoid;page-break-inside:avoid}.sum{display:flex;justify-content:space-between;gap:8mm;margin-top:4mm;align-items:flex-start}' +
      '.wd{margin-top:2mm;padding:2.2mm 3.5mm;background:' + P.soft + ';border-radius:1.5mm;font-size:9pt;font-weight:600}.wd .k{opacity:.65;font-weight:500}table.tot tr.q td{font-size:8.6pt;opacity:.7}' +
      '.sumc{min-width:62mm;border:1px solid ' + P.line + ';border-radius:2mm;padding:4mm 5mm;display:flex;flex-direction:column;gap:1.6mm;font-size:9pt;justify-content:center}' +
      '.sumc h3{margin:0;font-size:8.5pt;text-transform:uppercase;letter-spacing:.08em;opacity:.7}.sumc .big{font-size:17pt;font-weight:800;color:' + P.ink + ';line-height:1.2}.sumc .row{display:flex;justify-content:space-between;gap:4mm}.sumc .row span:first-child{opacity:.7}' +
      '.sumc .cd2{display:flex;gap:3mm;align-items:center;justify-content:center;margin-top:1mm}.sumc .cd2 svg{width:22mm;height:22mm}' +
      '.notes{flex:1;font-size:9pt;line-height:1.6}.notes h4{margin:0 0 1mm;font-size:8.5pt;text-transform:uppercase;letter-spacing:.06em;opacity:.7}.notes p{margin:0 0 3mm;white-space:pre-wrap}' +
      'table.tot{width:' + (gib ? '92mm' : '78mm') + ';border-collapse:collapse;font-size:10pt}table.tot td{padding:1.4mm 2.5mm}table.tot tr+tr td{border-top:1px solid ' + P.line + '}' +
      (gib ? 'table.tot td{border:1px solid ' + P.line + '}table.tot td:first-child{font-weight:700;background:#f3f5f8}' : '') +
      'table.tot tr.g td{background:' + P.ink + ';color:#fff;font-weight:800;font-size:11.5pt}table.tot tr.r td{font-weight:800;color:#b91c1c}' +
      '.sig{display:flex;justify-content:space-between;align-items:flex-end;gap:6mm;margin-top:4mm;page-break-inside:avoid}.notes{display:flex;flex-direction:column;align-self:stretch}.notes .sig{margin-top:auto}' +
      '.sg{flex:1;max-width:48mm;text-align:center;font-size:9pt}.sg .im{height:17mm;display:flex;align-items:flex-end;justify-content:center}.sg img{max-height:17mm;max-width:46mm}' +
      '.sg .ln{border-top:1px solid ' + P.ink + ';margin-top:1.5mm;padding-top:1.5mm;font-weight:700}' +
      '.doc-footer{margin:4mm 0 0;padding:3.3mm 4.2mm;border-inline-start:1mm solid ' + P.accent + ';background:' + P.soft + ';border-radius:1mm;font-size:9.4pt;line-height:1.55;overflow-wrap:anywhere;box-decoration-break:clone;-webkit-box-decoration-break:clone}.doc-footer-compact{break-inside:avoid;page-break-inside:avoid}.doc-footer h3{margin:0 0 1.5mm;font-size:11pt;line-height:1.35;break-after:avoid;page-break-after:avoid}.doc-footer p{margin:0 0 .7mm;white-space:pre-wrap;orphans:2;widows:2}.doc-footer ul,.doc-footer ol{margin:0;padding-inline-start:5mm}.doc-footer li{margin:0 0 .8mm;orphans:2;widows:2}.doc-footer .foot-gap{height:2mm}' +
      '.ft{break-inside:avoid;margin:4mm 14mm 0;padding-top:3mm;border-top:1px solid ' + P.line + ';font-size:8pt;line-height:1.5;page-break-inside:avoid}' +
      (tpl === 'falcon' ? '.ft{border-top:2px solid ' + P.accent + '}' : '') +
      '.ft{display:flex;gap:6mm;align-items:flex-start}.ft .th{flex:0 0 46mm;font-style:italic;opacity:.85;font-size:8.3pt;padding-top:.3mm}.ft .cols{flex:1}' +
      '.ft .cols{display:flex;gap:6mm;justify-content:space-between}.ft .fc{flex:1;min-width:0}.ft .fc:first-child{flex:1.25}' +
      '.ft h5{margin:0 0 .8mm;font-size:7.5pt;text-transform:uppercase;letter-spacing:.07em;color:' + P.accent + ';' + (tpl === 'falcon' ? 'filter:brightness(.8);' : '') + '}' +
      '.ft .k{opacity:.65}.ft .ad,.ad{white-space:pre-wrap}.inv [dir=ltr]{unicode-bidi:isolate;direction:ltr}' +
      '.ft .bt{display:flex;justify-content:space-between;margin-top:2.5mm;padding-top:1.5mm;border-top:1px dashed ' + P.line + ';font-size:7.5pt;opacity:.7}' +
      '.wm{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;font-size:90pt;font-weight:900;color:rgba(185,28,28,.08);transform:rotate(-24deg)}' +
      '.wmlogo{position:absolute;left:50%;top:52%;width:120mm;transform:translate(-50%,-50%);opacity:.035;pointer-events:none}' +
      // e-Fatura düzeni (GİB): üstte satıcı | e-Fatura | karekod; altında SAYIN | fatura bilgileri tablosu
      '.g-top{display:grid;grid-template-columns:1fr 46mm 46mm;gap:6mm;padding:11mm 14mm 0;align-items:start}' +
      '.g-sel{font-size:8.8pt;line-height:1.5}.g-sel img{max-height:20mm;max-width:70mm;margin-bottom:3mm;display:block}.g-sel b{font-size:10.5pt}' +
      '.g-mid{text-align:center;padding-top:4mm}.g-badge{display:inline-block;border:2px solid ' + P.ink + ';border-radius:50%;width:26mm;height:26mm;line-height:1.1;font-weight:800;font-size:10pt;display:flex;align-items:center;justify-content:center;margin:0 auto 2mm}' +
      '.g-mid .t{font-weight:700;font-size:11pt}.g-qr svg{width:40mm;height:40mm;display:block;margin-' + (rtl ? 'right' : 'left') + ':auto}' +
      '.g-row{display:grid;grid-template-columns:1fr 92mm;gap:8mm;padding:6mm 14mm 0;align-items:start}' +
      '.gb{font-size:9pt;line-height:1.55}.gb h3{margin:0 0 2mm;font-size:10pt;letter-spacing:.06em}.gb b{font-size:10pt}' +
      '.gl2{text-align:center;margin-bottom:2mm}.gl2 img{max-height:15mm;max-width:88mm}' +
      'table.gm{width:100%;border-collapse:collapse;font-size:9pt}table.gm td{border:1px solid ' + P.line + ';padding:1.4mm 2.2mm}table.gm td:first-child{font-weight:700;width:38mm;background:#f3f5f8}' +
      '.g-bc{margin-top:3mm}.g-bc svg{width:100%;height:14mm;display:block}.g-bc .t{font-size:7pt;text-align:center;letter-spacing:.05em}' +
      '.g-ettn{padding:3mm 14mm 0;font-size:9pt}.g-st{margin-top:2mm}';
    var stamp = hasStatus(inv.template) ? '<span class="st ' + st + '">' + esc(D['st_' + st] || '') + '</span>' : '';
    var custBlock = '<b dir="auto">' + esc(inv.customer_name) + '</b>' + custLines(gib).map(function (x) { return '<br>' + x; }).join('');
    var corporateParts = function () {
      var direction = rtl ? 'rtl' : 'ltr';
      var ratePart = shape.sections.find(function (part) { return part.id === 'rates'; });
      var rateRow = ratePart.on && metaRows.find(function (row) { return row.k === 'fx_rate'; });
      var otherRows = metaRows.filter(function (row) { return ['number', 'date', 'due_date', 'fx_rate'].indexOf(row.k) < 0; });
      if (rateRow && shape.ratePlacement === 'inline') otherRows.push(rateRow);
      var fact = function (row, hideLabel) {
        var label = hideLabel === true ? '' : '<span>' + esc(heading(row.k, row.label)) + '</span>';
        if (row.k === 'fx_rate' && shape.rateLines === 2) {
          var rates = String(row.v).split(/\s+·\s+/), midpoint = Math.ceil(rates.length / 2);
          var lines = [rates.slice(0, midpoint), rates.slice(midpoint)].filter(function (line) { return line.length; });
          return '<div class="falcon-fact rate">' + label + '<b dir="ltr" class="falcon-rate-lines">' +
            lines.map(function (line) { return '<span>' + esc(line.join(' · ')) + '</span>'; }).join('') + '</b></div>';
        }
        return '<div class="falcon-fact' + (row.k === 'number' ? ' first' : '') + '">' + label + '<b' + (row.ltr ? ' dir="ltr"' : '') + '>' + esc(row.v) + '</b></div>';
      };
      var dates = ['number', 'date', 'due_date'].map(function (key) { return metaRows.find(function (row) { return row.k === key; }); }).filter(Boolean);
      return {
        header: '<div class="hd falcon-hd"><div class="brand"><img src="' + logoSrc + '" alt=""><div class="co" dir="' + direction + '"><b>' + esc(c.name || '') + '</b></div></div>' +
          '<div class="falcon-doc"><div class="tt" dir="' + direction + '">' + (cfg.logo2 ? '<img class="l2" src="' + cfg.logo2 + '" alt="">' : '') + '<h1>' + esc(heading('document', D.title)) + '</h1></div>' +
          (qr ? '<div class="falcon-qr" role="img" aria-label="QR">' + qr + '</div>' : '') + '</div></div>',
        parties: '<div class="falcon-parties"><div class="box falcon-seller" dir="' + direction + '"><h3>' + esc(heading('seller', D.seller)) + '</h3><b dir="auto">' + esc(c.name || '') + '</b>' +
          (contact.length ? '<br>' + contact.join('<br>') : '') + '</div>' +
          '<div class="box falcon-buyer" dir="' + direction + '"><h3>' + esc(heading('buyer', D.billTo)) + '</h3>' + custBlock +
          (dates.length ? '<div class="falcon-facts">' + dates.map(fact).join('') + '</div>' : '') + '</div></div>',
        rates: rateRow && shape.ratePlacement === 'block' ? '<div class="falcon-rate-card">' + fact(rateRow, !!ratePart.title[lg]?.trim()) + '</div>' : '',
        details: '<div class="falcon-extras">' + otherRows.concat({ label: D.currency, v: cur, ltr: true }).map(fact).join('') + '</div>' +
          ((stamp || bc) ? '<div class="falcon-doc-codes">' + stamp + (bc ? '<div class="bc">' + bc + '<div class="t" dir="ltr">' + esc(inv.number) + '</div></div>' : '') + '</div>' : '')
      };
    };
    var lineTable = '<table class="it"><thead>' + thead + '</thead><tbody>' + rows + '</tbody></table>';
    var summary =
        '<div class="end"><div class="sum"><div class="notes">' + (inv.note ? '<h4>' + D.note + '</h4><p>' + esc(inv.note) + '</p>' : '') + (c.bank ? '<h4>' + D.bank + '</h4><p>' + esc(c.bank) + '</p>' : '') + '<div class="sig"><div class="sg"><div class="im">' + (cfg.stamp ? '<img src="' + cfg.stamp + '" alt="">' : '') + '</div><div class="ln">' + D.stamp + '</div></div>' +
        '<div class="sg"><div class="im">' + (sign ? '<img src="' + sign + '" alt="">' : '') + '</div><div class="ln">' + D.sign + '</div></div></div>' +
        '</div>' + totalTable + '</div>' + words + '</div>';
    var body;
    if (corporate) {
      var parts = corporateParts();
      var blocks = { parties: parts.parties, details: parts.details, rates: parts.rates, items: lineTable, totals: summary, notes: footer };
      var content = shape.sections.map(function (part) {
        if (!part.on) return '';
        var title = part.title[lg]?.trim(), inner = blocks[part.id], text = part.text[lg]?.trim();
        if (part.id.indexOf('text-') === 0 && text) inner = '<div class="falcon-custom-text" dir="auto">' + esc(text) + '</div>';
        if ((!inner && !title) || (part.id === 'rates' && !inner)) return '';
        return '<section class="falcon-section" data-invoice-section="' + esc(part.id) + '">' +
          (title ? '<h2 class="falcon-section-title" dir="auto">' + esc(title) + '</h2>' : '') + (inner || '') + '</section>';
      }).join('');
      body = '<div class="inv" dir="' + (rtl ? 'rtl' : 'ltr') + '" lang="' + lg + '">' +
        '<img class="wmlogo" src="' + falconLogo(P.ink, false) + '" alt="">' +
        (st === 'cancelled' ? '<div class="wm">' + esc(D.st_cancelled) + '</div>' : '') +
        parts.header + '<div class="body">' + content + '</div>' +
        '<div class="ft"><div class="th">' + esc(c.footer || D.thanks) + '</div>' + (fcols && pos !== 'top' ? '<div class="cols">' + fcols + '</div>' : '') + '</div></div>';
    } else if (gib) {
      var earsiv = /ar[sş]iv/i.test(meta.scenario || '');
      var sel = [c.address ? esc(c.address) : '', c.phone ? esc(D.tel) + ': ' + L(c.phone) : '', c.web ? esc(D.web) + ': ' + L(c.web) : '', c.email ? esc(D.mail) + ': ' + L(c.email) : '',
        c.tax_office ? esc(D.taxOffice) + ': ' + esc(c.tax_office) : '', c.tax ? esc(lg === 'tr' ? 'VKN' : D.taxNo) + ': ' + L(c.tax) : '', c.mersis ? esc(D.ff.mersis) + ': ' + L(c.mersis) : '', c.trade_reg ? esc(D.ff.trade_reg) + ': ' + L(c.trade_reg) : ''].filter(Boolean);
      var ettnRow = metaRows.filter(function (r) { return r.k === 'ettn'; });
      body = '<div class="inv" dir="' + (rtl ? 'rtl' : 'ltr') + '" lang="' + lg + '">' +
        (st === 'cancelled' ? '<div class="wm">' + esc(D.st_cancelled) + '</div>' : '') +
        '<div class="g-top"><div class="g-sel"><img src="' + logoSrcOf(cfg.logo, P.ink) + '" alt=""><b>' + esc(c.name || '') + '</b><br>' + sel.join('<br>') + '</div>' +
        '<div class="g-mid"><div class="g-badge">' + esc(earsiv ? G.earsiv : G.efatura) + '</div><div class="t">' + esc(D.title) + '</div><div class="g-st">' + stamp + '</div></div>' +
        '<div class="g-qr">' + qr + '</div></div>' +
        '<div class="g-row"><div class="gb"><h3>' + esc(D.billTo).toLocaleUpperCase(lg) + '</h3>' + custBlock + '</div>' +
        '<div>' + (cfg.logo2 ? '<div class="gl2"><img src="' + cfg.logo2 + '" alt=""></div>' : '') + '<table class="gm">' + metaRows.filter(function (r) { return ettnRow.indexOf(r) < 0; }).map(function (r) { return '<tr><td>' + esc(r.label) + ':</td><td>' + (r.ltr ? L(r.v) : esc(r.v)) + '</td></tr>'; }).join('') + '</table>' +
        (bc ? '<div class="g-bc">' + bc + '</div>' : '') + '</div></div>' +
        (ettnRow.length ? '<div class="g-ettn"><b>' + esc(ettnRow[0].label) + ':</b> ' + L(ettnRow[0].v) + '</div>' : '') +
        '<div class="body">' +
        lineTable + summary + footer + '</div>' +
        '<div class="ft"><div class="th">' + esc(c.footer || D.thanks) + '</div>' + (fcols && pos !== 'top' ? '<div class="cols">' + fcols + '</div>' : '') +
        '</div></div>';
    } else {
      body =
        '<div class="inv" dir="' + (rtl ? 'rtl' : 'ltr') + '" lang="' + lg + '">' +
        (tpl !== 'minimal' ? '<img class="wmlogo" src="' + falconLogo(P.ink, false) + '" alt="">' : '') +
        (st === 'cancelled' ? '<div class="wm">' + esc(D.st_cancelled) + '</div>' : '') +
        '<div class="hd"><div class="brand"><img src="' + logoSrc + '" alt=""><div class="co"><b>' + esc(c.name || '') + '</b>' + contact.join('<br>') + '</div></div>' +
        '<div class="tt">' + (cfg.logo2 ? '<img class="l2" src="' + cfg.logo2 + '" alt="">' : '') + '<h1>' + esc(D.title) + '</h1><div class="meta">' +
        metaRows.filter(function (r) { return r.k !== 'ettn'; }).map(function (r) { return '<span>' + esc(r.label) + ':</span> ' + (r.ltr ? '<b dir="ltr">' + esc(r.v) + '</b>' : esc(r.v)); }).join('<br>') +
        '<br><span>' + D.currency + ':</span> ' + esc(cur) + '</div></div></div>' +
        '<div class="body"><div class="parties"><div class="box"><h3>' + D.billTo + '</h3>' + custBlock + '</div>' +
        // v1.64: «Fatura özeti» kartı kaldırıldı (ödenecek tutar toplamlarda); durum damgası + karekod + barkod sağda kalır
        ((stamp || qr || bc) ? '<div class="stbox">' + stamp + ((qr || bc) ? '<div class="codes">' + (qr ? '<div class="qr">' + qr + '</div>' : '') + (bc ? '<div class="bc">' + bc + '<div class="t" dir="ltr">' + esc(inv.number) + '</div></div>' : '') + '</div>' : '') + '</div>' : '') + '</div>' +
        metaRows.filter(function (r) { return r.k === 'ettn'; }).map(function (r) { return '<div style="font-size:8.5pt;margin:-4mm 0 4mm"><span style="opacity:.7">' + esc(r.label) + ':</span> ' + L(r.v) + '</div>'; }).join('') +
        lineTable + summary + footer + '</div>' +
        '<div class="ft"><div class="th">' + esc(c.footer || D.thanks) + '</div>' + (fcols && pos !== 'top' ? '<div class="cols">' + fcols + '</div>' : '') +
        '</div></div>';
    }
    if (!forPdf) return { css: css, body: body };
    var pf = '<div dir="' + (rtl ? 'rtl' : 'ltr') + '" style="width:100%;font-size:7.5pt;font-family:' + font.replace(/'/g, '') + ';color:#64748b;padding:0 14mm;display:flex;justify-content:space-between">' +
      '<span>' + esc(c.name || '') + ' · <span dir="ltr">' + esc(inv.number) + '</span></span><span>' + esc(X.page) + ' <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>';
    return '<!doctype html><html lang="' + lg + '" dir="' + (rtl ? 'rtl' : 'ltr') + '"><head><meta charset="utf-8"><title>' + esc(inv.number) + '</title><meta name="falcon-pdf-footer" content="' + esc(pf) + '"><style>' + css + '</style></head><body>' + body + '</body></html>';
  }
  function pdfName(inv) { return (DOC[inv.lang] || DOC.tr).title.replace(/\s/g, '') + '-' + String(inv.number).replace(/[^\w.-]+/g, '_') + '.pdf'; }
  function savePdfHtml(inv, html) { return Promise.resolve(F().report.savePdf(html, pdfName(inv), { open: false })); }
  function pvNamesPref(v) {
    try { if (v) { localStorage.setItem('fat.pvNames', v); return v; } return localStorage.getItem('fat.pvNames') === 'tr' ? 'tr' : 'keep'; } catch (e) { return v || 'keep'; }
  }
  // ---------- v1.63: ürün adı çevirisi (önce yapay zekâ, yoksa çevrimdışı teknik sözlük) ----------
  var UNITS = { adet: ['pcs', 'قطعة'], kg: ['kg', 'كغ'], gr: ['g', 'غ'], metre: ['m', 'متر'], m: ['m', 'متر'], saat: ['hour', 'ساعة'], gün: ['day', 'يوم'], ay: ['month', 'شهر'],
    paket: ['pack', 'عبوة'], kutu: ['box', 'علبة'], takım: ['set', 'طقم'], set: ['set', 'طقم'], litre: ['L', 'لتر'], lt: ['L', 'لتر'], rulo: ['roll', 'لفة'], çift: ['pair', 'زوج'], ton: ['t', 'طن'], m2: ['m²', 'م²'], m3: ['m³', 'م³'] };
  function quantityUnit(unit, lg) {
    return lg === 'en' && /^(ad|adet)\.?$/i.test(String(unit || '').trim()) ? 'pcs' : unit;
  }
  function unitTr(u, lg) { if (lg === 'tr') return u; u = quantityUnit(u, lg); var k = String(u || '').trim().toLocaleLowerCase('tr'), x = UNITS[k]; return x ? x[lg === 'ar' ? 1 : 0] : u; }
  // Teknik terimler (elektrik / otomotiv / havacılık / genel). En uzun ifade önce eşleşir; model ve kodlar olduğu gibi kalır.
  // v1.73: geniş ürün sözlüğü (elektronik, ağ / fiber, sunucu, siber güvenlik, elektrik, mekanik, otomotiv, havacılık, renk / malzeme / ölçü)
  var TERMS2 = [["fiber optik patch cord", "Fiber Optic Patch Cord", "سلك توصيل ألياف ضوئية"], ["fiber optik patch panel", "Fiber Optic Patch Panel", "لوحة توصيل ألياف ضوئية"], ["fiber optik pigtail", "Fiber Optic Pigtail", "ضفيرة ألياف ضوئية"], ["fiber optik ek koruyucu", "Fiber Optic Splice Protector", "واقي لحام ألياف ضوئية"], ["ek koruyucu", "Splice Protector", "واقي لحام"], ["fiber optik", "Fiber Optic", "ألياف ضوئية"], ["patch panel", "Patch Panel", "لوحة توصيل"], ["patch cord", "Patch Cord", "سلك توصيل"], ["data patch panel", "Data Patch Panel", "لوحة توصيل بيانات"], ["keystone jack", "Keystone Jack", "مقبس Keystone"], ["rack tipi", "Rack Type", "من نوع الرف"], ["rack montajlı", "Rack Mounted", "مثبت على الرف"], ["rack kabin", "Rack Cabinet", "خزانة رف"], ["kabinet", "Cabinet", "خزانة"], ["kabin", "Cabinet", "خزانة"], ["yatay organizer", "Horizontal Cable Organizer", "منظم كابلات أفقي"], ["kablo düzenleyici", "Cable Manager", "منظم كابلات"], ["kablo organizeri", "Cable Organizer", "منظم كابلات"], ["kablo kanalı", "Cable Duct", "مجرى كابلات"], ["kablo bağı", "Cable Tie", "رباط كابلات"], ["kancalı", "Hooked", "بخطافات"], ["montajlı", "Mounted", "مثبت"], ["modüler", "Modular", "معياري"], ["modülü", "Module", "وحدة"], ["modül", "Module", "وحدة"], ["boş", "Blank", "فارغ"], ["dolu", "Loaded", "محمّل"], ["beyaz", "White", "أبيض"], ["siyah", "Black", "أسود"], ["kırmızı", "Red", "أحمر"], ["mavi", "Blue", "أزرق"], ["yeşil", "Green", "أخضر"], ["sarı", "Yellow", "أصفر"], ["turuncu", "Orange", "برتقالي"], ["mor", "Purple", "بنفسجي"], ["gri", "Grey", "رمادي"], ["kahverengi", "Brown", "بني"], ["pembe", "Pink", "وردي"], ["şeffaf", "Transparent", "شفاف"], ["gümüş", "Silver", "فضي"], ["altın", "Gold", "ذهبي"], ["lacivert", "Navy Blue", "كحلي"], ["bej", "Beige", "بيج"], ["renkli", "Coloured", "ملون"], ["switch", "Switch", "مبدّل"], ["yönlendirici", "Router", "موجّه"], ["erişim noktası", "Access Point", "نقطة وصول"], ["ağ kartı", "Network Card", "بطاقة شبكة"], ["ağ anahtarı", "Network Switch", "مبدّل شبكة"], ["ağ", "Network", "شبكة"], ["kart", "Card", "بطاقة"], ["sunucu", "Server", "خادم"], ["depolama", "Storage", "تخزين"], ["disk", "Disk", "قرص"], ["sabit disk", "Hard Disk", "قرص صلب"], ["bellek", "Memory", "ذاكرة"], ["işlemci", "Processor", "معالج"], ["anakart", "Motherboard", "لوحة أم"], ["ekran kartı", "Graphics Card", "بطاقة رسوميات"], ["ekran", "Display", "شاشة"], ["monitör", "Monitor", "شاشة"], ["klavye", "Keyboard", "لوحة مفاتيح"], ["fare", "Mouse", "فأرة"], ["yazıcı", "Printer", "طابعة"], ["tarayıcı", "Scanner", "ماسح ضوئي"], ["kamera", "Camera", "كاميرا"], ["güvenlik kamerası", "Security Camera", "كاميرا مراقبة"], ["kayıt cihazı", "Recorder", "جهاز تسجيل"], ["cihazı", "Device", "جهاز"], ["cihaz", "Device", "جهاز"], ["denetleyici", "Controller", "وحدة تحكم"], ["kontrol ünitesi", "Control Unit", "وحدة تحكم"], ["ünitesi", "Unit", "وحدة"], ["ünite", "Unit", "وحدة"], ["raid kartı", "RAID Card", "بطاقة RAID"], ["kartı", "Card", "بطاقة"], ["kaset", "Cassette", "كاسيت"], ["çekmece", "Drawer", "درج"], ["raf", "Shelf", "رف"], ["ray", "Rail", "سكة"], ["kızak", "Rail Kit", "طقم سكك"], ["braket", "Bracket", "حامل"], ["tutucu", "Holder", "حامل"], ["çap tutucu", "Diameter Holder", "حامل قطر"], ["punta", "Center", "ذنبة"], ["döner punta", "Live Center", "ذنبة دوّارة"], ["gövde", "Body", "جسم"], ["uç", "Insert", "لقمة"], ["uçlar", "Inserts", "لقم"], ["takım tutucu", "Tool Holder", "حامل عدة"], ["kater", "Cutter", "قاطعة"], ["delik", "Bore", "ثقب"], ["delik kater soketi", "Boring Cutter Socket", "مقبس قاطعة ثقب"], ["soketi", "Socket", "مقبس"], ["matkap", "Drill", "مثقاب"], ["matkap ucu", "Drill Bit", "لقمة مثقاب"], ["freze", "Milling Cutter", "قاطعة تفريز"], ["torna", "Lathe", "مخرطة"], ["pens", "Collet", "ماسكة"], ["mandren", "Chuck", "ظرف"], ["kılavuz", "Tap", "ذكر قلاووظ"], ["pafta", "Die", "لقمة قلاووظ"], ["testere", "Saw", "منشار"], ["bıçak", "Blade", "شفرة"], ["taşlama", "Grinding", "تجليخ"], ["zımpara", "Sandpaper", "ورق صنفرة"], ["anahtar takımı", "Wrench Set", "طقم مفاتيح ربط"], ["tornavida", "Screwdriver", "مفك"], ["pense", "Pliers", "كماشة"], ["çekiç", "Hammer", "مطرقة"], ["metre", "Metre", "متر"], ["cıvata", "Bolt", "مسمار ملولب"], ["civata", "Bolt", "مسمار ملولب"], ["dübel", "Wall Plug", "وتد جداري"], ["perçin", "Rivet", "برشام"], ["yay", "Spring", "نابض"], ["mil", "Shaft", "عمود"], ["dişli", "Gear", "ترس"], ["kayış", "Belt", "سير"], ["zincir", "Chain", "سلسلة"], ["kasnak", "Pulley", "بكرة"], ["burç", "Bushing", "جلبة"], ["keçe", "Seal", "مانع تسرب"], ["o-ring", "O-Ring", "حلقة O"], ["hortum", "Hose", "خرطوم"], ["boru", "Pipe", "أنبوب"], ["vana", "Valve", "صمام"], ["valf", "Valve", "صمام"], ["filtre", "Filter", "مرشح"], ["yağ", "Oil", "زيت"], ["gres", "Grease", "شحم"], ["yakıt", "Fuel", "وقود"], ["hava", "Air", "هواء"], ["su", "Water", "ماء"], ["basınç", "Pressure", "ضغط"], ["sıcaklık", "Temperature", "حرارة"], ["ölçer", "Meter", "مقياس"], ["ölçüm", "Measurement", "قياس"], ["gösterge", "Gauge", "مؤشر"], ["termometre", "Thermometer", "ميزان حرارة"], ["manometre", "Pressure Gauge", "مقياس ضغط"], ["kelepçe", "Clamp", "مشبك"], ["klemens", "Terminal Block", "كتلة أطراف توصيل"], ["pabuç", "Cable Lug", "طرف كابل"], ["makaron", "Heat Shrink Tube", "أنبوب انكماش حراري"], ["bant", "Tape", "شريط"], ["izole bant", "Insulating Tape", "شريط عازل"], ["izolasyon", "Insulation", "عزل"], ["topraklama", "Grounding", "تأريض"], ["pano", "Panel", "لوحة"], ["elektrik panosu", "Electrical Panel", "لوحة كهربائية"], ["kontaktör", "Contactor", "كونتاكتور"], ["inverter", "Inverter", "عاكس"], ["invertör", "Inverter", "عاكس"], ["regülatör", "Regulator", "منظم"], ["trafo", "Transformer", "محول"], ["transformatör", "Transformer", "محول"], ["redüktör", "Gearbox", "علبة تروس"], ["jeneratör", "Generator", "مولد"], ["kondansatör", "Capacitor", "مكثف"], ["direnç", "Resistor", "مقاومة"], ["diyot", "Diode", "ديود"], ["transistör", "Transistor", "ترانزستور"], ["devre", "Circuit", "دارة"], ["devre kartı", "Circuit Board", "لوحة دارة"], ["lehim", "Solder", "لحام قصدير"], ["havya", "Soldering Iron", "كاوية لحام"], ["tel", "Wire", "سلك"], ["iletken", "Conductor", "موصل"], ["bakır", "Copper", "نحاس"], ["alüminyum", "Aluminium", "ألمنيوم"], ["çelik", "Steel", "فولاذ"], ["paslanmaz", "Stainless", "مقاوم للصدأ"], ["paslanmaz çelik", "Stainless Steel", "فولاذ مقاوم للصدأ"], ["demir", "Iron", "حديد"], ["pirinç", "Brass", "نحاس أصفر"], ["plastik", "Plastic", "بلاستيك"], ["kauçuk", "Rubber", "مطاط"], ["cam", "Glass", "زجاج"], ["ahşap", "Wood", "خشب"], ["deri", "Leather", "جلد"], ["kumaş", "Fabric", "قماش"], ["karbon", "Carbon", "كربون"], ["seramik", "Ceramic", "سيراميك"], ["metal", "Metal", "معدني"], ["sert", "Hard", "صلب"], ["yumuşak", "Soft", "لين"], ["esnek", "Flexible", "مرن"], ["uzun", "Long", "طويل"], ["kısa", "Short", "قصير"], ["büyük", "Large", "كبير"], ["küçük", "Small", "صغير"], ["orta", "Medium", "متوسط"], ["geniş", "Wide", "عريض"], ["dar", "Narrow", "ضيق"], ["kalın", "Thick", "سميك"], ["ince", "Thin", "رفيع"], ["ağır", "Heavy", "ثقيل"], ["hafif", "Light", "خفيف"], ["yeni", "New", "جديد"], ["kullanılmış", "Used", "مستعمل"], ["orijinal", "Original", "أصلي"], ["yenilenmiş", "Refurbished", "مجدد"], ["çift", "Double", "مزدوج"], ["tek", "Single", "مفرد"], ["üçlü", "Triple", "ثلاثي"], ["dörtlü", "Quad", "رباعي"], ["iç", "Internal", "داخلي"], ["dış", "External", "خارجي"], ["ön", "Front", "أمامي"], ["arka", "Rear", "خلفي"], ["sağ", "Right", "أيمن"], ["sol", "Left", "أيسر"], ["üst", "Upper", "علوي"], ["alt", "Lower", "سفلي"], ["yatay", "Horizontal", "أفقي"], ["dikey", "Vertical", "عمودي"], ["düz", "Straight", "مستقيم"], ["açılı", "Angled", "مائل"], ["köşe", "Corner", "زاوية"], ["yuvarlak", "Round", "دائري"], ["kare", "Square", "مربع"], ["dikdörtgen", "Rectangular", "مستطيل"], ["kapak", "Cover", "غطاء"], ["kapaklı", "With Cover", "بغطاء"], ["kapağı", "Cover", "غطاء"], ["koruyucu", "Protector", "واقي"], ["kılıf", "Case", "غلاف"], ["çanta", "Bag", "حقيبة"], ["askı", "Hanger", "علاقة"], ["sabitleyici", "Fixer", "مثبت"], ["bağlantı", "Connection", "توصيل"], ["bağlantı parçası", "Fitting", "قطعة توصيل"], ["dönüştürücü", "Converter", "محوّل"], ["çevirici", "Converter", "محوّل"], ["uzatma", "Extension", "تمديد"], ["uzatma kablosu", "Extension Cable", "كابل تمديد"], ["çoklayıcı", "Splitter", "موزع"], ["dağıtıcı", "Distributor", "موزع"], ["birleştirici", "Coupler", "وصلة"], ["ara kablo", "Jumper Cable", "كابل وصل"], ["ara", "Intermediate", "وسيط"], ["giriş", "Input", "دخل"], ["çıkış", "Output", "خرج"], ["port", "Port", "منفذ"], ["portlu", "Port", "منافذ"], ["kanallı", "Channel", "قنوات"], ["yuvalı", "Slot", "فتحات"], ["yuva", "Slot", "فتحة"], ["sürücü", "Driver", "مشغل"], ["denetim", "Control", "تحكم"], ["kontrol", "Control", "تحكم"], ["uzaktan kumanda", "Remote Control", "جهاز تحكم عن بعد"], ["kumanda", "Remote Control", "جهاز تحكم"], ["sensörlü", "With Sensor", "بحساس"], ["otomatik", "Automatic", "تلقائي"], ["manuel", "Manual", "يدوي"], ["elektrikli", "Electric", "كهربائي"], ["pnömatik", "Pneumatic", "هوائي"], ["hidrolik", "Hydraulic", "هيدروليكي"], ["mekanik", "Mechanical", "ميكانيكي"], ["dijital", "Digital", "رقمي"], ["analog", "Analogue", "تناظري"], ["kablosuz", "Wireless", "لاسلكي"], ["kablolu", "Wired", "سلكي"], ["taşınabilir", "Portable", "محمول"], ["sabit", "Fixed", "ثابت"], ["endüstriyel", "Industrial", "صناعي"], ["profesyonel", "Professional", "احترافي"], ["standart", "Standard", "قياسي"], ["ekonomik", "Economy", "اقتصادي"], ["yüksek hızlı", "High Speed", "عالي السرعة"], ["hızlı", "Fast", "سريع"], ["yavaş", "Slow", "بطيء"], ["güç", "Power", "طاقة"], ["güçlü", "Powerful", "قوي"], ["enerji", "Energy", "طاقة"], ["güneş paneli", "Solar Panel", "لوح شمسي"], ["güneş", "Solar", "شمسي"], ["batarya", "Battery", "بطارية"], ["şarj cihazı", "Charger", "شاحن"], ["şarj aleti", "Charger", "شاحن"], ["kesintisiz güç kaynağı", "Uninterruptible Power Supply", "مزود طاقة غير منقطع"], ["ups", "UPS", "UPS"], ["aydınlatma", "Lighting", "إنارة"], ["projektör", "Floodlight", "كشاف"], ["led", "LED", "LED"], ["şerit", "Strip", "شريط"], ["armatür", "Light Fixture", "وحدة إنارة"], ["fan", "Fan", "مروحة"], ["fanı", "Fan", "مروحة"], ["soğutucu", "Cooler", "مبرد"], ["soğutma", "Cooling", "تبريد"], ["ısıtıcı", "Heater", "سخان"], ["ısıtma", "Heating", "تدفئة"], ["klima", "Air Conditioner", "مكيف"], ["kompresör", "Compressor", "ضاغط"], ["tekerlek", "Wheel", "عجلة"], ["lastik", "Tyre", "إطار"], ["fren", "Brake", "مكبح"], ["balata", "Brake Pad", "وسادة مكبح"], ["amortisör", "Shock Absorber", "ممتص صدمات"], ["debriyaj", "Clutch", "قابض"], ["şanzıman", "Transmission", "ناقل حركة"], ["radyatör", "Radiator", "مشع"], ["egzoz", "Exhaust", "عادم"], ["far", "Headlamp", "مصباح أمامي"], ["stop lambası", "Tail Lamp", "مصباح خلفي"], ["silecek", "Wiper", "ماسحة"], ["ayna", "Mirror", "مرآة"], ["koltuk", "Seat", "مقعد"], ["kemer", "Belt", "حزام"], ["emniyet kemeri", "Seat Belt", "حزام أمان"], ["kanat", "Wing", "جناح"], ["gövde paneli", "Fuselage Panel", "لوحة جسم الطائرة"], ["pervane", "Propeller", "مروحة دافعة"], ["türbin", "Turbine", "توربين"], ["kokpit", "Cockpit", "قمرة القيادة"], ["aviyonik", "Avionics", "إلكترونيات الطيران"], ["anten", "Antenna", "هوائي"], ["telsiz", "Radio", "جهاز لاسلكي"], ["alıcı", "Receiver", "مستقبل"], ["verici", "Transmitter", "مرسل"], ["modem", "Modem", "مودم"], ["telefon", "Telephone", "هاتف"], ["santral", "Exchange", "مقسم"], ["hoparlör", "Loudspeaker", "مكبر صوت"], ["mikrofon", "Microphone", "ميكروفون"], ["kulaklık", "Headphones", "سماعات"], ["kablo kesici", "Cable Cutter", "قاطعة كابلات"], ["sıyırıcı", "Stripper", "مقشرة"], ["pres", "Crimping Tool", "أداة كبس"], ["sıkma pensesi", "Crimping Pliers", "كماشة كبس"], ["test cihazı", "Tester", "جهاز اختبار"], ["ölçü aleti", "Measuring Instrument", "أداة قياس"], ["multimetre", "Multimeter", "مقياس متعدد"], ["lisans", "Licence", "ترخيص"], ["yazılım", "Software", "برمجيات"], ["garanti", "Warranty", "ضمان"], ["kurulum", "Installation", "تركيب"], ["yazılım lisansı", "Software Licence", "ترخيص برمجيات"], ["abonelik", "Subscription", "اشتراك"], ["yıllık", "Annual", "سنوي"], ["aylık", "Monthly", "شهري"], ["destek", "Support", "دعم"], ["teknik destek", "Technical Support", "دعم فني"], ["kargo", "Shipping", "شحن"], ["taşıma", "Transport", "نقل"], ["ambalaj", "Packaging", "تغليف"], ["kutulu", "Boxed", "في علبة"], ["paket", "Pack", "عبوة"], ["adet", "pcs", "قطعة"], ["metrelik", "Metre", "متر"], ["mt", "m", "م"], ["boy", "Length", "طول"], ["uzunluk", "Length", "طول"], ["genişlik", "Width", "عرض"], ["yükseklik", "Height", "ارتفاع"], ["çap", "Diameter", "قطر"], ["kalınlık", "Thickness", "سماكة"], ["ağırlık", "Weight", "وزن"], ["hacim", "Volume", "حجم"], ["kapasite", "Capacity", "سعة"], ["hız", "Speed", "سرعة"], ["frekans", "Frequency", "تردد"], ["tip", "Type", "نوع"], ["tipi", "Type", "نوع"], ["model", "Model", "طراز"], ["marka", "Brand", "علامة تجارية"], ["seri", "Series", "سلسلة"], ["sınıf", "Class", "فئة"], ["kalite", "Quality", "جودة"], ["uyumlu", "Compatible", "متوافق"], ["destekli", "Supported", "مدعوم"], ["hariç", "Excluded", "غير مشمول"], ["sfp modül", "SFP Module", "وحدة SFP"], ["sfp+ modül", "SFP+ Module", "وحدة SFP+"], ["sfp28 modül", "SFP28 Module", "وحدة SFP28"], ["qsfp modül", "QSFP Module", "وحدة QSFP"], ["optik modül", "Optical Module", "وحدة ضوئية"], ["optik alıcı verici", "Optical Transceiver", "مرسل مستقبل ضوئي"], ["alıcı verici", "Transceiver", "مرسل مستقبل"], ["optik", "Optical", "ضوئي"], ["hba kart", "HBA Card", "بطاقة HBA"], ["hba kartı", "HBA Card", "بطاقة HBA"], ["ethernet kartı", "Ethernet Card", "بطاقة إيثرنت"], ["ağ adaptörü", "Network Adapter", "محوّل شبكة"], ["fiber kablo", "Fiber Cable", "كابل ألياف"], ["fiber", "Fiber", "ألياف"], ["tek mod", "Single-Mode", "أحادي النمط"], ["çok mod", "Multi-Mode", "متعدد الأنماط"], ["çoklu mod", "Multi-Mode", "متعدد الأنماط"], ["ek kutusu", "Splice Box", "علبة لحام"], ["ek kaseti", "Splice Cassette", "كاسيت لحام"], ["füzyon ek makinesi", "Fusion Splicer", "جهاز لحام انصهاري"], ["ek makinesi", "Splicer", "جهاز لحام"], ["adaptör paneli", "Adapter Panel", "لوحة محولات"], ["duvar tipi", "Wall Mount", "للتثبيت على الجدار"], ["duvar", "Wall", "جدار"], ["sonlandırma kutusu", "Termination Box", "علبة إنهاء"], ["sonlandırma", "Termination", "إنهاء"], ["dağıtım kutusu", "Distribution Box", "علبة توزيع"], ["dağıtım", "Distribution", "توزيع"], ["zayıflatıcı", "Attenuator", "مخمّد"], ["kablo yönetim paneli", "Cable Management Panel", "لوحة إدارة الكابلات"], ["kablo yönetimi", "Cable Management", "إدارة الكابلات"], ["yönetim", "Management", "إدارة"], ["yönetilebilir", "Managed", "مُدار"], ["yönetilemez", "Unmanaged", "غير مُدار"], ["katmanlı", "Layer", "طبقة"], ["güvenlik duvarı", "Firewall", "جدار حماية"], ["depolama ünitesi", "Storage Unit", "وحدة تخزين"], ["disk kutusu", "Disk Enclosure", "حاوية أقراص"], ["disk yuvası", "Drive Bay", "حجرة قرص"], ["güç kablosu", "Power Cable", "كابل طاقة"], ["güç kaynağı ünitesi", "Power Supply Unit", "وحدة إمداد الطاقة"], ["yedekli", "Redundant", "احتياطي"], ["çalışır durumda", "Working", "يعمل"], ["sıfır", "New", "جديد"], ["ikinci el", "Second-Hand", "مستعمل"], ["sunucu kasası", "Server Chassis", "هيكل خادم"], ["rack sunucu", "Rack Server", "خادم رفّي"], ["kule sunucu", "Tower Server", "خادم برجي"], ["blade sunucu", "Blade Server", "خادم شفرة"], ["sanallaştırma", "Virtualization", "المحاكاة الافتراضية"], ["sanal sunucu", "Virtual Server", "خادم افتراضي"], ["veri merkezi", "Data Centre", "مركز بيانات"], ["veri kurtarma", "Data Recovery", "استعادة البيانات"], ["veri", "Data", "بيانات"], ["yedekleme", "Backup", "نسخ احتياطي"], ["yedekleme ünitesi", "Backup Unit", "وحدة نسخ احتياطي"], ["teyp sürücü", "Tape Drive", "محرك شريط"], ["teyp", "Tape", "شريط"], ["katı hal sürücüsü", "Solid State Drive", "محرك أقراص صلب"], ["bellek modülü", "Memory Module", "وحدة ذاكرة"], ["ram", "RAM", "ذاكرة RAM"], ["işlemci soğutucu", "CPU Cooler", "مبرد معالج"], ["ısı emici", "Heat Sink", "مشتت حرارة"], ["termal macun", "Thermal Paste", "معجون حراري"], ["güç dağıtım ünitesi", "Power Distribution Unit", "وحدة توزيع الطاقة"], ["konsol", "Console", "وحدة تحكم"], ["kvm anahtarı", "KVM Switch", "مبدّل KVM"], ["uzaktan yönetim", "Remote Management", "إدارة عن بعد"], ["lisanslı", "Licensed", "مرخّص"], ["siber güvenlik", "Cybersecurity", "الأمن السيبراني"], ["güvenlik", "Security", "أمن"], ["güvenlik yazılımı", "Security Software", "برنامج أمني"], ["antivirüs", "Antivirus", "مكافحة الفيروسات"], ["şifreleme", "Encryption", "تشفير"], ["şifreli", "Encrypted", "مشفّر"], ["kimlik doğrulama", "Authentication", "مصادقة"], ["erişim kontrolü", "Access Control", "التحكم في الوصول"], ["erişim", "Access", "وصول"], ["saldırı tespit sistemi", "Intrusion Detection System", "نظام كشف التسلل"], ["sızma testi", "Penetration Test", "اختبار اختراق"], ["zafiyet taraması", "Vulnerability Scan", "فحص الثغرات"], ["zafiyet", "Vulnerability", "ثغرة"], ["güvenlik açığı", "Security Vulnerability", "ثغرة أمنية"], ["olay müdahale", "Incident Response", "الاستجابة للحوادث"], ["izleme", "Monitoring", "مراقبة"], ["günlük kaydı", "Logging", "تسجيل السجلات"], ["sertifika", "Certificate", "شهادة"], ["dijital sertifika", "Digital Certificate", "شهادة رقمية"], ["vpn", "VPN", "VPN"], ["proxy", "Proxy", "وكيل"], ["yük dengeleyici", "Load Balancer", "موازن أحمال"], ["ağ geçidi", "Gateway", "بوابة"], ["bulut", "Cloud", "سحابة"], ["bulut hizmeti", "Cloud Service", "خدمة سحابية"], ["barındırma", "Hosting", "استضافة"], ["alan adı", "Domain Name", "اسم نطاق"], ["e-posta", "E-mail", "بريد إلكتروني"], ["işletim sistemi", "Operating System", "نظام تشغيل"], ["veritabanı", "Database", "قاعدة بيانات"], ["yazılım geliştirme", "Software Development", "تطوير البرمجيات"], ["uygulama", "Application", "تطبيق"], ["entegrasyon", "Integration", "تكامل"], ["proje yönetimi", "Project Management", "إدارة المشاريع"], ["bilgi işlem", "IT", "تقنية المعلومات"], ["bilişim", "Information Technology", "تقنية المعلومات"], ["bilgisayar", "Computer", "حاسوب"], ["dizüstü bilgisayar", "Laptop", "حاسوب محمول"], ["masaüstü bilgisayar", "Desktop Computer", "حاسوب مكتبي"], ["tablet", "Tablet", "جهاز لوحي"], ["iş istasyonu", "Workstation", "محطة عمل"], ["elektronik kart", "Electronic Board", "لوحة إلكترونية"], ["elektronik", "Electronic", "إلكتروني"], ["baskılı devre kartı", "Printed Circuit Board", "لوحة دارة مطبوعة"], ["entegre devre", "Integrated Circuit", "دارة متكاملة"], ["entegre", "Integrated Circuit", "دارة متكاملة"], ["mikrodenetleyici", "Microcontroller", "متحكم دقيق"], ["mikroişlemci", "Microprocessor", "معالج دقيق"], ["geliştirme kartı", "Development Board", "لوحة تطوير"], ["programlayıcı", "Programmer", "مبرمج"], ["osilatör", "Oscillator", "مذبذب"], ["kristal", "Crystal", "بلورة"], ["rezonatör", "Resonator", "رنان"], ["bobin", "Inductor", "ملف"], ["endüktans", "Inductance", "محاثة"], ["kapasitans", "Capacitance", "سعة كهربائية"], ["elektrolitik kondansatör", "Electrolytic Capacitor", "مكثف إلكتروليتي"], ["seramik kondansatör", "Ceramic Capacitor", "مكثف سيراميكي"], ["tantal kondansatör", "Tantalum Capacitor", "مكثف تنتالوم"], ["potansiyometre", "Potentiometer", "مقياس جهد"], ["trimpot", "Trimmer Potentiometer", "مقاومة متغيرة دقيقة"], ["termistör", "Thermistor", "ثرمستور"], ["varistör", "Varistor", "فاريستور"], ["sigorta yuvası", "Fuse Holder", "حامل فيوز"], ["zener diyot", "Zener Diode", "ديود زينر"], ["köprü diyot", "Bridge Rectifier", "مقوم جسري"], ["doğrultucu", "Rectifier", "مقوم"], ["mosfet", "MOSFET", "MOSFET"], ["tristör", "Thyristor", "ثايرستور"], ["triyak", "Triac", "ترياك"], ["optokuplör", "Optocoupler", "مقرن ضوئي"], ["fotodiyot", "Photodiode", "ديود ضوئي"], ["fototransistör", "Phototransistor", "ترانزستور ضوئي"], ["kızılötesi", "Infrared", "أشعة تحت الحمراء"], ["lazer", "Laser", "ليزر"], ["display", "Display", "شاشة عرض"], ["lcd ekran", "LCD Display", "شاشة LCD"], ["dokunmatik ekran", "Touchscreen", "شاشة لمس"], ["dokunmatik", "Touch", "لمسي"], ["gösterge paneli", "Indicator Panel", "لوحة مؤشرات"], ["sinyal lambası", "Indicator Lamp", "مصباح إشارة"], ["buzzer", "Buzzer", "طنان"], ["sesli ikaz", "Audible Alarm", "إنذار صوتي"], ["alarm", "Alarm", "إنذار"], ["zamanlayıcı", "Timer", "مؤقت"], ["sayıcı", "Counter", "عداد"], ["sayaç", "Meter", "عداد"], ["enkoder", "Encoder", "مرمّز"], ["step motor", "Stepper Motor", "محرك خطوي"], ["servo motor", "Servo Motor", "محرك سيرفو"], ["fırçasız motor", "Brushless Motor", "محرك بدون فرش"], ["motor sürücü", "Motor Driver", "مشغل محرك"], ["hız kontrol cihazı", "Speed Controller", "منظم سرعة"], ["frekans invertörü", "Frequency Inverter", "عاكس تردد"], ["plc", "PLC", "PLC"], ["operatör paneli", "Operator Panel", "لوحة المشغل"], ["genişleme modülü", "Expansion Module", "وحدة توسعة"], ["analog modül", "Analogue Module", "وحدة تناظرية"], ["dijital giriş", "Digital Input", "دخل رقمي"], ["dijital çıkış", "Digital Output", "خرج رقمي"], ["haberleşme modülü", "Communication Module", "وحدة اتصال"], ["haberleşme", "Communication", "اتصالات"], ["seri port", "Serial Port", "منفذ تسلسلي"], ["usb kablo", "USB Cable", "كابل USB"], ["usb", "USB", "USB"], ["hdmi kablo", "HDMI Cable", "كابل HDMI"], ["koaksiyel kablo", "Coaxial Cable", "كابل محوري"], ["blendajlı", "Shielded", "مدرّع"], ["blendajsız", "Unshielded", "غير مدرّع"], ["ekranlı", "Shielded", "مدرّع"], ["çok damarlı", "Multi-Core", "متعدد الأسلاك"], ["damarlı", "Core", "سلك"], ["kesit", "Cross-Section", "مقطع"], ["halojen free", "Halogen-Free", "خالٍ من الهالوجين"], ["alev geciktirici", "Flame Retardant", "مقاوم للهب"], ["pin header", "Pin Header", "رأس دبابيس"], ["jumper", "Jumper", "وصلة"], ["terminal", "Terminal", "طرف توصيل"], ["klemens bloğu", "Terminal Block", "كتلة أطراف توصيل"], ["ray klemens", "DIN Rail Terminal", "طرف توصيل على سكة DIN"], ["din rayı", "DIN Rail", "سكة DIN"], ["kablo pabucu", "Cable Lug", "طرف كابل"], ["kablo rakoru", "Cable Gland", "جلبة كابل"], ["rakor", "Gland", "جلبة"], ["buat", "Junction Box", "علبة توصيل"], ["anahtar priz", "Switch Socket", "مفتاح ومقبس"], ["toprak kaçak rölesi", "Residual Current Device", "قاطع التيار المتبقي"], ["kaçak akım rölesi", "Residual Current Device", "قاطع التيار المتبقي"], ["termik manyetik şalter", "Thermal Magnetic Circuit Breaker", "قاطع دارة حراري مغناطيسي"], ["otomatik sigorta", "Miniature Circuit Breaker", "قاطع دارة مصغر"], ["parafudr", "Surge Arrester", "مانعة صواعق"], ["aşırı gerilim koruyucu", "Surge Protector", "واقي من زيادة الجهد"], ["gerilim regülatörü", "Voltage Regulator", "منظم جهد"], ["akım trafosu", "Current Transformer", "محول تيار"], ["enerji analizörü", "Energy Analyser", "محلل طاقة"], ["elektrik sayacı", "Electricity Meter", "عداد كهرباء"], ["osiloskop", "Oscilloscope", "راسم إشارة"], ["sinyal jeneratörü", "Signal Generator", "مولد إشارات"], ["güç kaynağı modülü", "Power Supply Module", "وحدة إمداد طاقة"], ["smps", "SMPS", "SMPS"], ["dc-dc dönüştürücü", "DC-DC Converter", "محوّل تيار مستمر"], ["akü şarj cihazı", "Battery Charger", "شاحن بطاريات"], ["lityum pil", "Lithium Battery", "بطارية ليثيوم"], ["kuru pil", "Dry Cell Battery", "بطارية جافة"], ["şarjlı pil", "Rechargeable Battery", "بطارية قابلة للشحن"]];
  var TERMS = [
    ['mike konnektör', 'Aviation Connector', 'موصل طيران'], ['havacılık konnektörü', 'Aviation Connector', 'موصل طيران'],
    ['su geçirmez', 'Waterproof', 'مقاوم للماء'], ['toz geçirmez', 'Dustproof', 'مقاوم للغبار'],
    ['konnektör takımı', 'Connector Set', 'طقم موصلات'], ['konnektör seti', 'Connector Set', 'طقم موصلات'], ['konnektörü', 'Connector', 'موصل'], ['konnektör', 'Connector', 'موصل'], ['konektör', 'Connector', 'موصل'],
    ['panel tipi', 'Panel Mount', 'للتركيب على اللوحة'], ['ray tipi', 'DIN Rail Mount', 'للتركيب على سكة DIN'],
    ['erkek', 'Male', 'ذكر'], ['dişi', 'Female', 'أنثى'],
    ['mandal buton', 'Latching Push Button', 'زر ضغط مزلاجي'], ['acil stop butonu', 'Emergency Stop Button', 'زر إيقاف طوارئ'], ['buton', 'Push Button', 'زر ضغط'], ['anahtarlı', 'Key-Operated', 'بمفتاح'],
    ['endüktif mesafe sensörü', 'Inductive Proximity Sensor', 'حساس تقارب حثي'], ['kapasitif mesafe sensörü', 'Capacitive Proximity Sensor', 'حساس تقارب سعوي'], ['mesafe sensörü', 'Proximity Sensor', 'حساس تقارب'],
    ['sıcaklık sensörü', 'Temperature Sensor', 'حساس حرارة'], ['basınç sensörü', 'Pressure Sensor', 'حساس ضغط'], ['sensörü', 'Sensor', 'حساس'], ['sensör', 'Sensor', 'حساس'],
    ['endüktif', 'Inductive', 'حثي'], ['kapasitif', 'Capacitive', 'سعوي'],
    ['bıçak sigorta kutusu', 'Blade Fuse Box', 'علبة فيوزات شفرية'], ['röle ve sigorta kutusu', 'Relay and Fuse Box', 'علبة مرحلات وفيوزات'], ['sigorta kutusu', 'Fuse Box', 'علبة فيوزات'],
    ['bıçak sigorta', 'Blade Fuse', 'فيوز شفري'], ['sigorta', 'Fuse', 'فيوز'], ['sigortası', 'Fuse', 'فيوز'],
    ['marş rölesi', 'Starter Relay', 'مرحّل بادئ التشغيل'], ['rölesi', 'Relay', 'مرحّل'], ['röle', 'Relay', 'مرحّل'],
    ['yüksek akım', 'High Current', 'تيار عالٍ'], ['otomotiv', 'Automotive', 'للسيارات'], ['oto', 'Automotive', 'للسيارات'],
    ['kanal', 'Channel', 'قنوات'], ['yollu', 'Way', 'اتجاهات'], ['parça', 'Piece', 'قطعة'], ['dahil', 'Included', 'مشمولة'],
    ['kutusu', 'Box', 'علبة'], ['kutu', 'Box', 'علبة'], ['takımı', 'Set', 'طقم'], ['seti', 'Set', 'طقم'], ['takım', 'Set', 'طقم'],
    ['kablo demeti', 'Wiring Harness', 'حزمة أسلاك'], ['kablosu', 'Cable', 'كابل'], ['kablo', 'Cable', 'كابل'], ['soket', 'Socket', 'مقبس'], ['fiş', 'Plug', 'قابس'], ['priz', 'Power Outlet', 'مقبس كهربائي'],
    ['güç kaynağı', 'Power Supply', 'مزود طاقة'], ['adaptör', 'Adapter', 'محوّل'], ['şalter', 'Circuit Breaker', 'قاطع دارة'], ['anahtar', 'Switch', 'مفتاح'],
    ['motor', 'Motor', 'محرك'], ['pompa', 'Pump', 'مضخة'], ['vida', 'Screw', 'برغي'], ['somun', 'Nut', 'صامولة'], ['pul', 'Washer', 'حلقة'], ['conta', 'Gasket', 'حشية'], ['rulman', 'Bearing', 'محمل'],
    ['lamba', 'Lamp', 'مصباح'], ['ampul', 'Bulb', 'لمبة'], ['akü', 'Battery', 'بطارية'], ['pil', 'Battery', 'بطارية'], ['şarj', 'Charging', 'شحن'],
    ['danışmanlık hizmeti', 'Consulting Service', 'خدمة استشارية'], ['danışmanlık', 'Consulting', 'استشارات'], ['hizmeti', 'Service', 'خدمة'], ['hizmet', 'Service', 'خدمة'],
    ['eğitim', 'Training', 'تدريب'], ['bakım', 'Maintenance', 'صيانة'], ['onarım', 'Repair', 'إصلاح'], ['montaj', 'Installation', 'تركيب'], ['nakliye', 'Shipping', 'شحن'],
    ['yedek parça', 'Spare Part', 'قطعة غيار'], ['uçak', 'Aircraft', 'طائرة'], ['iniş takımı', 'Landing Gear', 'جهاز الهبوط'],
    ['yüksek', 'High', 'عالي'], ['düşük', 'Low', 'منخفض'], ['akım', 'Current', 'تيار'], ['gerilim', 'Voltage', 'جهد'],
    ['ve', 'and', 'و'], ['ile', 'with', 'مع'], ['için', 'for', 'لـ']
  ].concat(TERMS2).sort(function (a, b) { return b[0].length - a[0].length; });
  var TR_SUF = ['larının', 'lerinin', 'ları', 'leri', 'lar', 'ler', 'sının', 'sinin', 'nın', 'nin', 'ının', 'inin', 'sı', 'si', 'su', 'sü', 'yla', 'yle', 'dan', 'den', 'tan', 'ten', 'da', 'de', 'ta', 'te', 'ı', 'i', 'u', 'ü'];
  var TERM1 = null;
  function offlineName(s, lg) {
    // v1.74: çevrimdışı teknik çeviri kütüphanesi (sozluk-falcon.js, ~2500 terim + Türkçe ek çözümleme) varsa o
    if (window.FalconSozluk && window.FalconSozluk.translate) { try { var fs0 = window.FalconSozluk.translate(s, lg, { keepCodes: true }); if (fs0 && fs0.text) return fs0; } catch (e) {} }
    var src = String(s || ''), low = src.toLocaleLowerCase('tr');
    if (low.length !== src.length) low = src.toLowerCase();
    var isL = function (ch) { return !!ch && /[a-zçğıöşüâîû0-9]/i.test(ch); };
    var out = '', i = 0, hit = 0;
    while (i < src.length) {
      var m = null;
      if (!isL(low[i - 1])) for (var k = 0; k < TERMS.length; k++) { var w = TERMS[k][0]; if (low.substr(i, w.length) === w && !isL(low[i + w.length])) { m = TERMS[k]; break; } }
      if (m) { out += m[lg === 'ar' ? 2 : 1]; i += m[0].length; hit++; } else { out += src[i]; i++; }
    }
    // v1.73: sayıya bitişik birimler («1Metre», «2Mt») ve ekli kelimeler («Modülü», «Kartları»): kök sözlükte varsa çevrilir
    if (!TERM1) { TERM1 = {}; TERMS.forEach(function (x) { if (x[0].indexOf(' ') < 0) TERM1[x[0]] = x; }); }
    out = out.replace(/(\d)\s*(metre|mt)\b/gi, function (_a, d) { return d + (lg === 'ar' ? ' م' : ' m'); });
    out = out.replace(/[A-Za-zÇĞİÖŞÜçğıöşüÂÎÛâîû]{3,}/g, function (wd) {
      var lw = wd.toLocaleLowerCase('tr'), x = TERM1[lw];
      for (var j = 0; !x && j < TR_SUF.length; j++) { var sf = TR_SUF[j]; if (lw.length > sf.length + 2 && lw.slice(-sf.length) === sf) { var st = lw.slice(0, -sf.length); x = TERM1[st] || TERM1[st.replace(/ğ$/, 'k')] || TERM1[st.replace(/c$/, 'ç')]; } }
      if (x) { hit++; return x[lg === 'ar' ? 2 : 1]; }
      return wd;
    });
    return { text: out.replace(/\s+/g, ' ').trim(), hit: hit };
  }
  // v1.76: kullanıcının önizlemede düzelttiği ürün adı çevirileri (eşitlenir) — sonraki faturalarda yapay zekâ / sözlükten önce gelir
  function nameUser(v) {
    if (v) return F().settings.set('invoice_name_user', JSON.stringify(v)).catch(function () {});
    return Promise.resolve(F().settings.get('invoice_name_user')).then(function (x) { var o = jparse(x, {}); return o && typeof o === 'object' ? o : {}; }, function () { return {}; });
  }
  // v1.76: «MK5» (Mors konik) → «MT5»; ayar «Orijinal kodları koru» açıksa kodlar belgedeki gibi kalır
  function keepCodesPref(v) {
    try { if (v != null) { localStorage.setItem('fat.keepCodes', v ? '1' : '0'); return !!v; } return localStorage.getItem('fat.keepCodes') === '1'; } catch (e) { return !!v; }
  }
  function stdName(src, txt) { var S = window.FalconSozluk; try { return S && S.stdCodes ? S.stdCodes(src, txt, TECH_NAME.test(src) || keepCodesPref()) : txt; } catch (e) { return txt; } }
  function abbrOf(list) {
    var S = window.FalconSozluk, seen = {}, out = [];
    if (!S || !S.abbrs) return out;
    list.forEach(function (x) { (S.abbrs(x) || []).forEach(function (a) { if (!a.sure && !seen[a.k]) { seen[a.k] = 1; out.push(a); } }); });
    return out;
  }
  function nameCache(v) {
    if (v) return F().settings.set('invoice_name_tr', JSON.stringify(v)).catch(function () {});
    return Promise.resolve(F().settings.get('invoice_name_tr')).then(function (x) { var o = jparse(x, {}); return o && typeof o === 'object' ? o : {}; }, function () { return {}; });
  }
  // v1.73: yapay zekâ çevirisi en çok NM_FAST ms beklenir; gecikirse çevrimdışı çeviri (yerel zekâ NLLB / TranslateGemma, yoksa sözlük) hemen
  // kullanılır, yapay zekâ çevirisi geldiğinde önbelleğe yazılır ve onLate ile önizleme kendiliğinden güncellenir.
  var NM_FAST = 8000, NM_OFF = 20000;
  var reverseTerms;
  function offlineTurkishName(text) {
    if (!reverseTerms) {
      reverseTerms = new Map();
      TERMS.forEach(function (term) {
        term.slice(1).forEach(function (label) { if (label && !reverseTerms.has(label.toLowerCase())) reverseTerms.set(label.toLowerCase(), term[0]); });
      });
    }
    return text.replace(/[\p{L}\p{M}]+(?:[ -][\p{L}\p{M}]+)*/gu, function (part) {
      var words = part.split(' '), result = [];
      while (words.length) {
        var length = Math.min(6, words.length), value;
        for (; length > 0; length--) {
          value = reverseTerms.get(words.slice(0, length).join(' ').toLowerCase());
          if (value) break;
        }
        result.push(value || words[0]);
        words.splice(0, length || 1);
      }
      return result.join(' ');
    });
  }
  function offlineNames(miss, lg, mixed) {
    // v1.74: önce sözlük (anında, teknik terimlerde en tutarlısı); sözlükte bulunamayan Türkçe kelime kalan adlar yerel zekâyla (NLLB) çevrilir
    var o = Object.create(null), left = Object.create(null);
    miss.forEach(function (x) {
      var r = lg === 'tr' ? { text: offlineTurkishName(x) } : offlineName(x, lg);
      o[x] = r.text;
      if (r.left && r.left.length) left[x] = r.left;
      else if (mixed && r.text === x) left[x] = [x];
    });
    var rest = Object.keys(left), Y = window.FCYZ, all = function () { var w = []; Object.keys(left).forEach(function (k) { left[k].forEach(function (x) { if (w.indexOf(x) < 0) w.push(x); }); }); return w; };
    if (!rest.length || !Y || !Y.available || !Y.available()) return Promise.resolve({ map: o, via: 'dict', left: all() });
    var t0 = Date.now();
    return Promise.resolve(Y.ready('mt')).then(function (ok) {
      if (!ok) return { map: o, via: 'dict', left: all() };
      var i = 0;
      var step = function () {
        if (i >= rest.length || Date.now() - t0 > NM_OFF) return { map: o, via: 'dict+yz', left: all() };
        var x = rest[i++];
        return Promise.resolve(Y.translate(x, 'auto', lg)).then(function (r) { var v = r && r.text && String(r.text).trim(); if (v && (lg === 'tr' || !/[çğıöşüÇĞİÖŞÜ]/.test(v))) { o[x] = v; delete left[x]; } }, function () {}).then(step);
      };
      return step();
    }, function () { return { map: o, via: 'dict', left: all() }; });
  }
  // v1.77: yapay zekâ çevirisinin denetimi — Türkçe kelime kalmışsa (ya da Arapçaya hiç çevrilmemişse) ve sözlük tam çevirebiliyorsa sözlük sonucu kullanılır
  function aiCheck(src, v, lg) {
    if (lg === 'tr') return v;
    var trLeft = /[çğıöşüÇĞİÖŞÜ]/.test(v), noAr = lg === 'ar' && /[A-Za-z]{3,}/.test(src) && !/[\u0600-\u06FF]/.test(v);
    if (v && !trLeft && !noAr) return v;
    var o; try { o = offlineName(src, lg); } catch (e) { o = null; }
    if (o && o.text && !/[çğıöşüÇĞİÖŞÜ]/.test(o.text) && !(o.left && o.left.length) && (lg !== 'ar' || /[\u0600-\u06FF]/.test(o.text))) return o.text;
    return v;
  }
  Object.assign(TX.tr, {"mergePending":"Kur bekliyor","mergeSkipRate":"Kuru sonra gir","mergeDateApply":"Seçilen günün kurunu uygula","mergeManualApply":"Elle girilen kurları uygula","mergeLineRate":"Bu satırın kurunu ayarla","mergeAllRates":"Tüm kaynak satırların kurunu ayarla","mergeRateHint":"Dönüşüm kurları fiyatları kaynak para biriminden hesaplar.","mergePartial":"Ara toplam · Kuru girilen kalemler","mergeFinishRates":"Faturayı kaydetmeden veya önizlemeden önce bekleyen kalemlerin kurunu girin.","mergeManualRate":"Elle girilen kur"});
  Object.assign(TX.en, {"mergePending":"Rate pending","mergeSkipRate":"Enter rates later","mergeDateApply":"Apply rate for the selected date","mergeManualApply":"Apply entered rates","mergeLineRate":"Set rate for this row","mergeAllRates":"Set rates for all source rows","mergeRateHint":"Rates recalculate prices from the original currency.","mergePartial":"Subtotal · Priced items","mergeFinishRates":"Set the pending rates before saving or previewing the invoice.","mergeManualRate":"Manually entered rate"});
  Object.assign(TX.ar, {"mergePending":"بانتظار سعر الصرف","mergeSkipRate":"إدخال الأسعار لاحقًا","mergeDateApply":"تطبيق سعر التاريخ المحدد","mergeManualApply":"تطبيق الأسعار المدخلة","mergeLineRate":"ضبط سعر هذا السطر","mergeAllRates":"ضبط أسعار كل السطور الأصلية","mergeRateHint":"تُعاد حساب الأسعار من العملة الأصلية.","mergePartial":"المجموع الفرعي للسطور المسعّرة","mergeFinishRates":"أدخل أسعار الصرف المعلّقة قبل الحفظ أو المعاينة.","mergeManualRate":"سعر صرف يدوي"});
  Object.assign(TX.tr, { lineTotalUpdated: 'Hesaba işlendi' });
  Object.assign(TX.en, { lineTotalUpdated: 'Included in total' });
  Object.assign(TX.ar, { lineTotalUpdated: 'أُضيف إلى الحساب' });
  Object.assign(TX.tr, {"ratePage":"Kurlar","rateIntro":"Suriye piyasası · USD, TRY ve SYP","rateLoad":"Seçilen tarihin kurunu getir","rateSave":"Kuru ajandaya kaydet","rateJournal":"Kur ajandası","rateEmpty":"Ajandada kayıtlı kur yok.","rateConverter":"Para birimi çevirici","rateAmount":"Tutar","rateFrom":"Para birimi","rateUnavailable":"Bu hesap için kur eksik.","rateUse":"Bu kuru kullan","payCurrency":"Ödeme para birimi","payApplied":"Faturaya işlenecek","payFxMissing":"Tahsilatı kaydetmek için iki para biriminin kurunu tamamlayın.","paySnapshot":"Tahsilat kuru","invoiceUsd":"USD karşılığı","rateSavedMsg":"Kur ajandaya kaydedildi."});
  Object.assign(TX.en, {"ratePage":"Exchange rates","rateIntro":"Syrian market · USD, TRY and SYP","rateLoad":"Fetch rates for this date","rateSave":"Save to rate journal","rateJournal":"Exchange-rate journal","rateEmpty":"The journal has no saved rates.","rateConverter":"Currency converter","rateAmount":"Amount","rateFrom":"Currency","rateUnavailable":"A rate is missing for this conversion.","rateUse":"Use these rates","payCurrency":"Payment currency","payApplied":"Applied to invoice","payFxMissing":"Enter the rates for both currencies before saving payment.","paySnapshot":"Payment exchange rate","invoiceUsd":"USD equivalent","rateSavedMsg":"Rates saved to the journal."});
  Object.assign(TX.ar, {"ratePage":"أسعار الصرف","rateIntro":"السوق السورية · USD وTRY وSYP","rateLoad":"جلب أسعار التاريخ المحدد","rateSave":"حفظ السعر في السجل","rateJournal":"سجل أسعار الصرف","rateEmpty":"لا توجد أسعار محفوظة.","rateConverter":"محول العملات","rateAmount":"المبلغ","rateFrom":"العملة","rateUnavailable":"سعر الصرف المطلوب غير متوفر.","rateUse":"استخدام هذا السعر","payCurrency":"عملة الدفعة","payApplied":"المبلغ المقيّد في الفاتورة","payFxMissing":"أكمل أسعار العملتين قبل حفظ الدفعة.","paySnapshot":"سعر صرف الدفعة","invoiceUsd":"القيمة بالدولار","rateSavedMsg":"حُفظ السعر في السجل."});
  var originalNameKey = '_original_invoice_name';
  function joinInvoiceNames(names) {
    return Array.from(new Set(names.map(function (n) { return String(n || '').trim(); }).filter(Boolean))).join(' / ');
  }
  var mergeSourceKey = '_invoice_merge_source';
  function mergeSource(item) {
    return jparse(item.x && item.x[mergeSourceKey], null);
  }
  function rateFactor(value) {
    var n = Number(value);
    return n > 0 && Number.isFinite(n) ? n : 0;
  }
  function mergeRatePending(item) {
    var source = mergeSource(item);
    return !!(source && !source.k);
  }
  function setMergeSource(item, source) {
    item.x = Object.assign({}, item.x, { [mergeSourceKey]: JSON.stringify(source) });
  }
  function priceMergedItem(item, source, currency, rate) {
    var row = Object.assign({}, item), factor = rateFactor(rate.k);
    var base = source.b == null ? source.p : source.b;
    var markup = item.mk ? num(item.mk.r) : source.k ? 0 : num(source.r);
    var amount = markup === num(source.r) ? source.p : num(base) * (1 + markup / 100);
    var price = base === '' ? '' : num(amount) * factor;
    if (!factor || !Number.isFinite(Number(price))) throw new Error('mergeRate');
    row.price = price;
    if (markup && base !== '') row.mk = { b: num(base) * factor, r: markup }; else delete row.mk;
    if (source.c !== currency && base !== '') row.fx = { c: source.c, p: num(base), k: factor }; else delete row.fx;
    setMergeSource(row, Object.assign({}, source, { k: factor, date: rate.date || '', kind: rate.kind || 'manual' }));
    return row;
  }
  function applyMergedRates(draft, selected, rates) {
    var discountChange = 0;
    var selectedRows = new Set(selected);
    var items = draft.items.map(function (item) {
      if (!selectedRows.has(item)) return item;
      var source = mergeSource(item), rate = source && rates[source.c];
      if (!rate) return item;
      var updated = priceMergedItem(item, source, draft.currency, rate);
      discountChange += num(source.d) * (rate.k - num(source.k));
      return updated;
    });
    var discount = num(draft.discount) + discountChange;
    if (!Number.isFinite(discount)) throw new Error('mergeRate');
    return { items: items, discount: discountChange && !draft.discountPct ? discount : draft.discount };
  }
  function mergeInvoiceDraft(sources, currency, rates) {
    var items = [], discount = 0;
    sources.forEach(function (source) {
      var rows = source.items.filter(function (it) { return String(it.name || '').trim(); });
      var subtotal = rows.reduce(function (sum, it) { return sum + num(it.qty) * num(it.price); }, 0);
      var sameCurrency = source.currency === currency;
      if (sameCurrency) discount += num(source.discount);
      rows.forEach(function (it, index) {
        var row = Object.assign({}, it, { vat: source.vatOn === false ? 0 : it.vat != null && it.vat !== '' ? num(it.vat) : num(source.tax_rate) });
        if (!sameCurrency) {
          var share = subtotal ? num(it.qty) * num(it.price) / subtotal : index === 0 ? 1 : 0;
          setMergeSource(row, { c: source.currency, p: it.price == null || it.price === '' ? '' : num(it.price),
            b: it.mk ? num(it.mk.b) : null, r: it.mk ? num(it.mk.r) : 0, d: num(source.discount) * share, k: 0 });
          row.price = '';
          delete row.fx;
          delete row.mk;
        }
        items.push(row);
      });
    });
    var draft = { items: items, currency: currency, discount: discount, discountPct: 0, discFx: null,
      customer: joinInvoiceNames(sources.map(function (source) { return source.customer; })), tax_rate: 0 };
    var preparedRates = {};
    Object.keys(rates || {}).forEach(function (code) {
      if (rates[code] && typeof rates[code] === 'object') preparedRates[code] = rates[code];
      else if (rateFactor(rates[code])) preparedRates[code] = { k: Number(rates[code]) };
    });
    return Object.assign(draft, applyMergedRates(draft, items.filter(mergeRatePending), preparedRates));
  }
  var TECH_NAME = /\b(?:FortiGate|Fortinet|Ruijie|Cisco|Starlink|MikroTik|Ubiquiti|UniFi|Huawei|HPE|HP|Dell|Seagate|Lexar|MaxiGuard|NetApp|Samsung|Intel|Xeon|AMD|NVIDIA|RTX|Blackwell|ConnectX|Gigabyte|Lenovo|ThinkVision|RDIMM|ECC|GPU|CPU|Palo Alto|Sophos|Juniper|Avago|Firepower|SSD|NVMe|NAS|SATA|SAS|SFP|QSFP|PoE|DDR\d|RAID|UTM|NGFW|VPN|VLAN|GPON|FTTH|Wi-Fi|IPsec|MPLS|DDoS|Gbps|Mbps|Ethernet|Firewall|Workstation|Server)\b|güvenlik duvarı|siber güvenlik|internet (?:hizmeti|erişimi)|sunucu|erişim noktası/iu;
  function technicalName(source, language) {
    if (!TECH_NAME.test(source)) return null;
    var translated = language === 'tr' ? offlineTurkishName(source) : offlineName(source, language).text;
    var required = source.match(/\b(?:[A-Z]{2,}\d*[A-Z]*|[A-Z]+[a-z]*\d+[A-Za-z0-9]*|[\d.]+\s?(?:Gbps|Mbps|GHz|MHz|GB|TB)|[A-Z]+[A-Z0-9]*(?:-[A-Z0-9]+)+|[A-Z][a-z]+[A-Z][A-Za-z0-9]+)\b/g) || [];
    return translated && required.every(function (part) { return translated.includes(part); }) ? translated : source;
  }
  function aiTexts(out) {
    var metaOf = function (o) {
      var model = o.model || o.modelId || '';
      if (typeof model === 'object' && model) model = model.id || model.name || '';
      return { model: model ? String(model) : '', engine: typeof o.engine === 'string' ? o.engine : '',
        via: o.via ? String(o.via) : '', provider: o.provider ? String(o.provider) : '',
        source: o.source ? String(o.source) : '', attempts: Array.isArray(o.attempts) ? o.attempts : null, retry: !!o.retry };
    };
    if (Array.isArray(out)) { var am = metaOf(out); am.list = out; return am; }
    if (!out || typeof out !== 'object') return null;
    var list = Array.isArray(out.list) ? out.list : Array.isArray(out.items) ? out.items : Array.isArray(out.names) ? out.names : Array.isArray(out.translations) ? out.translations : Array.isArray(out.texts) ? out.texts : Array.isArray(out.result) ? out.result : Array.isArray(out.data) ? out.data : null;
    if (!list) return null;
    var m = metaOf(out); m.list = list;
    return m;
  }
  function translateNames(list, lg, onLate, mixed) {
    var uniq = list.filter(function (x, i) { return list.indexOf(x) === i; });
    if (lg === 'tr' && !mixed) { var id = {}; uniq.forEach(function (x) { id[x] = x; }); return Promise.resolve({ map: id, src: 'same' }); }
    return Promise.all([nameCache(), nameUser()]).then(function (r0) {
      var cache = r0[0], uu = r0[1][lg] || {}, user = {};
      var c = cache[lg] || {}, technical = Object.create(null);
      uniq.forEach(function (x) { if (uu[x] == null) technical[x] = technicalName(x, lg); });
      var miss = uniq.filter(function (x) { return technical[x] == null && c[x] == null && uu[x] == null; });
      uniq.forEach(function (x) { if (uu[x] != null) user[x] = 1; });
      var done = function (src, meta) { var map = {}; uniq.forEach(function (x) { map[x] = uu[x] ?? technical[x] ?? c[x] ?? x; }); return Object.assign({ map: map, src: src, user: user }, meta || {}); };
      if (!miss.length) return done(uniq.some(function (x) { return technical[x] != null; }) ? 'offline' : 'ai', { via: uniq.some(function (x) { return technical[x] != null; }) ? 'dict' : '' });
      var ai = window.FalconFaturaPdf && window.FalconFaturaPdf.translate;
      var aiP = ai ? Promise.resolve(ai(miss, lg)) : Promise.reject(new Error('no-ai'));
      var keep = function (arr) { miss.forEach(function (x, i) { var v = aiCheck(x, String(arr[i] == null ? '' : arr[i]).trim(), lg); if (v) c[x] = v; }); cache[lg] = c; nameCache(cache); };
      var offlineOk = function (ok) {
        // cihaz içi (FCYZ) çevirisi: önbelleğe yazılmaz; çevrimiçi gelince yeniden denenebilir
        var own = {};
        if (ok && ok.list) miss.forEach(function (x, i) { var v = aiCheck(x, String(ok.list[i] == null ? '' : ok.list[i]).trim(), lg); if (v) own[x] = v; });
        var map = {}; uniq.forEach(function (x) { map[x] = uu[x] ?? technical[x] ?? c[x] ?? own[x] ?? x; });
        var r = { map: map, src: 'offline', via: ok && ok.via || 'yz', engine: ok && ok.engine || '', model: ok && ok.model || '', pending: false, left: [], user: user };
        if (ok && ok.attempts) r.attempts = ok.attempts;
        return r;
      };
      var offline = function (pending, err) {
        // çevrimdışı çeviri önbelleğe yazılmaz (internet gelince yapay zekâ ile yeniden çevrilir)
        return offlineNames(miss, lg, mixed).then(function (o) {
          var map = {}; uniq.forEach(function (x) { map[x] = uu[x] ?? technical[x] ?? c[x] ?? o.map[x] ?? x; });
          var r = { map: map, src: 'offline', via: o.via, engine: o.engine || '', pending: !!pending, left: o.left || [], user: user };
          if (err) { r.error = String(err.code || err.message || 'error').slice(0, 80); r.retry = true; r.retryable = err.retryable !== false; if (Array.isArray(err.attempts)) r.attempts = err.attempts; }
          return r;
        });
      };
      var aiMeta = function (ok, extra) { return Object.assign({ model: ok.model || '', engine: ok.engine || '', via: ok.via || '', provider: ok.provider || '' }, extra || {}); };
      var timer = null;
      var fast = new Promise(function (ok) { timer = setTimeout(function () { ok('slow'); }, NM_FAST); });
      return Promise.race([aiP.then(function (out) { return { out: out }; }, function (e) { return { err: e }; }), fast]).then(function (w) {
        clearTimeout(timer);
        var ok = w && w.out !== undefined ? aiTexts(w.out) : null;
        if (ok && ok.source === 'offline') return offlineOk(ok);
        if (ok) { keep(ok.list); return done('ai', aiMeta(ok)); }
        if (w && (w.err || w.out !== undefined)) return offline(false, w.err);
        // yapay zekâ gecikti: çevrimdışıyla devam, yapay zekâ gelince güncelle
        aiP.then(function (out) {
          var late = aiTexts(out); if (!late) return;
          if (late.source === 'offline') { if (onLate) try { onLate(offlineOk(late)); } catch (e) {} return; }
          keep(late.list); if (onLate) try { onLate(done('ai', aiMeta(late))); } catch (e) {}
        }, function () {});
        return offline(true);
      });
    });
  }
  function savePdf(inv) {
    var key = inv.id && invoicePreviewKey(inv);
    return Promise.all([CFG ? Promise.resolve(CFG) : loadCfg(), loadInvoicePreview(key)]).then(function (res) {
      var cfg = res[0], preview = res[1], output = preview.standard ? invoiceOutput(inv, cfg, preview) : inv;
      return F().report.savePdf(invoiceHtml(output, cfg, true, preview.summaryRows), pdfName(output), { open: false });
    });
  }

  // ---------- küçük DOM yardımcıları ----------
  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      var v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else if (k === 'html') e.innerHTML = v;
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v); else if (k === 'value') e.value = v; else e.setAttribute(k, v === true ? '' : v);
    }
    (kids || []).forEach(function (c) { if (c != null && c !== false) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function field(label, input, opts) {
    opts = opts || {};
    return el(opts.group ? 'div' : 'label', { class: 'field span-' + (opts.span || 1) }, [el('span', { class: 'field-label', text: label }), input, opts.hint ? el('span', { class: 'field-hint', text: opts.hint }) : null]);
  }
  function modal(title, bodyKids, footerKids, size) {
    var bd = el('div', { class: 'modal-backdrop fat-modal' });
    var close = function () { if (bd.parentNode) bd.parentNode.removeChild(bd); document.removeEventListener('keydown', onKey); };
    var onKey = function (e) { if (e.key !== 'Escape') return; var all = document.querySelectorAll('.modal-backdrop'); if (all[all.length - 1] === bd) { e.stopPropagation(); close(); } };
    var box = el('div', { class: 'modal ' + (size || 'wide'), dir: document.documentElement.dir || 'ltr' }, [
      el('div', { class: 'modal-header' }, [el('h2', { text: title }), el('button', { type: 'button', class: 'icon-btn', 'aria-label': t('close'), text: '✕', onclick: function () { close(); } })]),
      el('div', { class: 'modal-body' }, bodyKids),
      footerKids && footerKids.length ? el('div', { class: 'modal-footer' }, footerKids) : null
    ]);
    box.addEventListener('mousedown', function (e) { e.stopPropagation(); });
    bd.addEventListener('mousedown', function () { close(); });
    bd.appendChild(box); document.body.appendChild(bd); document.addEventListener('keydown', onKey);
    return { close: close, box: box };
  }
  function opt(v, label, sel) { return el('option', { value: v, text: label, selected: sel ? 'selected' : null }); }

  // ---------- stil ----------
  function style() {
    if (document.getElementById('fatura-falcon-css')) return;
    var s = document.createElement('style'); s.id = 'fatura-falcon-css';
    s.textContent =
      '.fat-sum{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}' +
      '.fat-sum .card{padding:14px 16px}.fat-sum .cur{font-weight:700;margin-bottom:8px;display:flex;justify-content:space-between;opacity:.9}' +
      '.fat-sum .ln{display:flex;justify-content:space-between;gap:8px;margin:4px 0;font-size:13.5px;line-height:1.35;align-items:baseline}.fat-sum .ln b{font-variant-numeric:tabular-nums}' +
      '.fat-sum .ok{color:#22a06b}.fat-sum .wait{color:#e2a400}' +
      '.fat-st{display:inline-block;border-radius:999px;padding:3px 10px;font-size:11.5px;font-weight:700;white-space:nowrap}' +
      '.fat-st.paid{background:#22a06b26;color:#22a06b}.fat-st.partial{background:#e2a40026;color:#d69500}.fat-st.pending{background:#e5484d22;color:#e5484d}.fat-st.cancelled{background:#94a3b833;color:#94a3b8;text-decoration:line-through}' +
      '.fat-acts{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;max-width:340px;margin-inline-start:auto}.fat-acts .btn{padding:5px 10px;font-size:12.5px}' +
      '.fatura-page.stack,.fat-invoice-list.stack{gap:14px}.fat-invoice-list .fat-sum .card{padding:10px 12px}.fat-invoice-list .fat-sum .cur{margin-bottom:4px}' +
      'html:not(.is-android) .fat-invoice-grid th,html:not(.is-android) .fat-invoice-grid td{padding:6px 7px}.fat-invoice-grid td{line-height:1.35}.fat-invoice-grid .fat-fit{width:1%}.fat-invoice-grid .fat-customer{min-width:13ch;white-space:normal;overflow-wrap:anywhere}' +
      '.fat-invoice-grid .fat-row-actions{display:grid;grid-template-columns:repeat(4,36px);justify-content:end;gap:4px}.fat-row-actions .btn{justify-content:center;box-sizing:border-box;min-width:0;min-height:28px;padding:3px 2px;font-size:12px;line-height:1.2;white-space:nowrap}.fat-row-actions .fat-pf-badge{margin:0;font-size:10px}' +
      'html.is-android .fat-invoice-grid tbody tr{gap:5px 10px;padding:8px}html.is-android .fat-invoice-grid .fat-fit{width:auto}html.is-android .fat-invoice-grid .fat-customer{flex-basis:100%}html.is-android .fat-invoice-grid .fat-action-cell{flex-basis:100%}html.is-android .fat-invoice-grid .fat-row-actions{grid-template-columns:repeat(auto-fit,minmax(36px,1fr));justify-content:start}html.is-android .fat-row-actions .btn{min-height:36px}' +
      '.fat-num{font-variant-numeric:tabular-nums;white-space:nowrap}.fat-no{font-weight:700;white-space:nowrap}' +
      '.fat-seg{display:flex;gap:4px;padding:4px;border:1px solid var(--border,#3a4458);border-radius:10px}.fat-seg button{flex:1;border:0;background:none;color:inherit;padding:8px 10px;border-radius:7px;cursor:pointer;font:inherit;opacity:.75}.fat-seg button.on{background:#0ea5e926;color:#38bdf8;font-weight:700;opacity:1}.fat-pv-sg{display:inline-flex;align-items:center;gap:6px;white-space:nowrap}.fat-items{width:100%;border-collapse:collapse}.fat-items th{font-size:12px;text-align:start;opacity:.75;padding:4px 4px;font-weight:600}' +
      '.fat-items td{padding:3px 4px;vertical-align:top}.fat-items td.l{padding-top:12px}.fat-items td:last-child{padding-top:6px}.fat-items .nmc{position:relative}.fat-items textarea.nm{width:100%;min-width:0;display:block;resize:none;overflow:hidden;line-height:1.4;min-height:38px;padding-inline-end:26px;white-space:pre-wrap;font:inherit}.fat-sug-b{position:absolute;inset-inline-end:10px;top:11px;border:0;background:none;color:inherit;opacity:.6;cursor:pointer;font-size:12px;padding:2px}.fat-sug-b:hover{opacity:1}.fat-sug{position:absolute;z-index:30;inset-inline:4px;top:calc(100% - 2px);max-height:240px;overflow:auto;background:var(--surface,var(--card,#1b2333));border:1px solid var(--border,#3a4458);border-radius:8px;box-shadow:0 8px 24px #0006;padding:4px}.fat-sug[hidden]{display:none}.fat-sug .o{padding:6px 10px;border-radius:6px;cursor:pointer;white-space:pre-line;font-size:13.5px}.fat-sug .o:hover{background:#ffffff14}.fat-items input{width:100%;min-width:0}.fat-items .q{width:76px}.fat-items .u{width:80px}.fat-items .p{width:120px}.fat-items .l{width:120px;text-align:end;font-variant-numeric:tabular-nums;white-space:nowrap}' +
      '.fat-rates-page{display:grid;gap:14px;grid-template-columns:minmax(0,1fr) minmax(0,1.5fr)}.fat-rate-card{padding:16px;min-width:0}.fat-rate-card h2{font-size:16px;margin:0 0 12px}.fat-rate-card>.actions{margin-top:10px;flex-wrap:wrap}.fat-rate-card:last-child{grid-column:1/-1}.fat-rate-fields{display:grid;gap:8px}.fat-rate-fields>label{max-width:220px}' +
      '.fat-rate-controls,.fat-rate-results{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.fat-rate-controls .field{min-width:0}.fat-rate-controls input,.fat-rate-controls select{width:100%;min-width:0}.fat-rate-results{margin-top:12px}.fat-rate-result{min-width:0;padding:12px;border:1px solid var(--border,#ffffff1f);border-radius:10px}.fat-rate-result strong{display:block;margin:3px 0 5px;font-size:clamp(18px,2.4vw,26px);font-variant-numeric:tabular-nums;overflow-wrap:anywhere}.fat-rate-result .small{overflow-wrap:anywhere}' +
      '@media(max-width:780px){.fat-rates-page{grid-template-columns:minmax(0,1fr)}}@media(max-width:360px){.fat-rate-results{grid-template-columns:minmax(0,1fr)}}' +
      '.fat-usd-equivalent{display:block;margin-top:3px;color:var(--muted,#8c9bb0);font-size:11px;font-weight:400;line-height:1.2}.fat-pay-fx{grid-column:1/-1}.fat-pay-fx>.actions{margin:8px 0}' +
      '.fat-tot{display:flex;flex-direction:column;align-items:flex-end;gap:4px;font-size:14px}.fat-tot div{display:flex;gap:18px;justify-content:space-between;min-width:260px}.fat-tot .g{font-weight:800;font-size:16px;border-top:1px solid var(--border,#334);padding-top:6px}' +
      '.fat-edit-num{display:inline-flex;align-items:center;gap:4px}.fat-edit-check{color:var(--good,#22a06b);font-weight:800;min-width:0.9em;font-size:13px}.fat-edit-check[hidden]{display:none}.fat-editor-total{display:flex;flex:1 1 190px;align-items:center;gap:8px;margin-inline-end:auto;font-size:13px}.fat-editor-total strong{font-size:15px;white-space:nowrap;font-variant-numeric:tabular-nums}' +
      '.fat-target{margin-block:0 8px}.fat-target .fat-mk-r input{width:clamp(110px,30vw,180px)}.fat-target [role=status]:empty{display:none}' +
      '.fat-cash{border:1px solid var(--border,#334);border-radius:12px;padding:12px 14px}.fat-cash .segmented{margin:6px 0 8px;flex-wrap:wrap}.fat-cash .segmented button{flex:1;min-width:140px}' +
      '.fat-pv{background:#7d8595;border-radius:10px;padding:14px;overflow:auto;max-height:70vh}.fat-pv-host{transform-origin:top left;margin:0 auto}' +
      '.fat-pv-steps{display:flex;flex-direction:column;gap:8px;margin-bottom:10px;padding:10px 12px;border:1px solid var(--border,#ffffff1f);border-radius:12px}.fat-pv-st{display:flex;align-items:center;gap:10px;flex-wrap:wrap}' +
      '.fat-pv-st .n{width:22px;height:22px;border-radius:50%;background:#0ea5e9;color:#fff;display:inline-flex;align-items:center;justify-content:center;font-weight:800;font-size:12px;flex:none}.fat-pv-st>b{min-width:120px}' +
      '.fat-pv-st .fat-seg{flex:0 1 auto}.fat-pv-st .fat-seg button{padding:6px 14px;white-space:nowrap}.fat-pv-st .field-hint{flex:1;min-width:220px;margin:0}.fat-pv-nm{font-size:12.5px;opacity:.85}.fat-pv-nm.busy{color:#38bdf8}' +
      '.fat-pv-summary{margin-bottom:10px;padding:8px 12px;border:1px solid var(--border,#ffffff1f);border-radius:10px}.fat-pv-summary summary{cursor:pointer;font-weight:600}.fat-pv-summary[open] summary{margin-bottom:6px}.fat-pv-summary .fat-summary-controls{margin:6px 0}.fat-summary-controls label{white-space:nowrap}' +
      '.fat-pv-bar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px}.fat-pv-bar select{width:auto;min-width:150px}.fat-pv-bar .sp{flex:1}' +
      '.fat-pv{position:relative}.fat-pv-rev{position:absolute;z-index:5;box-shadow:0 4px 14px rgba(0,0,0,.35)}.fat-pv-fxcs{display:inline-flex;gap:8px}.fat-pv-cur .fat-seg button{padding:6px 12px;white-space:nowrap}.fat-pv-rate{display:inline-flex;align-items:center;gap:4px}.fat-pv-cur .field-hint{flex-basis:100%}' +
      '.fat-pv-tag{display:inline-block;border-radius:999px;padding:3px 10px;font-size:11.5px;font-weight:700;background:#e2a40026;color:#d69500}' +
      '.fat-img{display:flex;gap:12px;align-items:center;flex-wrap:wrap}.fat-img .pv{width:170px;height:80px;border-radius:8px;background:#fff;display:flex;align-items:center;justify-content:center;border:1px solid var(--border,#334)}.fat-img .pv img{max-width:160px;max-height:72px}' +
      '.fat-img .pv.dark{background:#13213b}' +
      '.fat-ff{display:flex;flex-direction:column;gap:6px}.fat-ff .r{display:grid;grid-template-columns:28px minmax(110px,1fr) minmax(140px,2fr) 70px auto;gap:6px;align-items:center}' +
      '.fat-ff .r.off input:not([type=checkbox]){opacity:.5}.fat-ff .r .bt{display:flex;gap:2px}.fat-ff .hd{font-size:12px;opacity:.7;font-weight:600}.fat-ff select{width:auto}' +
      '.fat-ff-t{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}' +
      '@media (max-width:720px){.fat-ff .r{grid-template-columns:26px 1fr 1fr;}.fat-ff .r select,.fat-ff .r .bt{grid-column:auto}.fat-ff-t{grid-template-columns:1fr 1fr}}' +
      '.fat-pays{display:flex;flex-direction:column;gap:6px;margin-bottom:12px}.fat-pays .row{display:flex;justify-content:space-between;align-items:center;gap:10px;border:1px solid var(--border,#334);border-radius:10px;padding:8px 10px}' +
      '.fat-overdue{color:#e5484d;font-size:11.5px;display:block}' +
      '.pm-pick{display:flex;flex-direction:column;gap:6px}.pm-seg{flex-wrap:wrap}.pm-seg button{flex:1;min-width:92px}' +
      '.pm-pill{display:inline-block;margin-inline-start:6px;border-radius:999px;padding:2px 8px;font-size:11px;font-weight:700;background:#38bdf826;color:#0ea5e9}' +
      '.pm-pill.pm-other{background:#94a3b833;color:#94a3b8}' +
      '.pm-totals{padding:10px 14px;display:flex;flex-direction:column;gap:6px}.pm-totals-h{font-size:12px;font-weight:700;opacity:.75;text-transform:uppercase;letter-spacing:.05em}' +
      '.pm-row{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;font-size:13px}.pm-chip{border:1px solid var(--border,#334);border-radius:999px;padding:3px 10px;font-variant-numeric:tabular-nums}' +
      '.pm-chip.pm-shamcash{border-color:#22a06b88}.pm-chip.pm-bank{border-color:#0ea5e988}' +
      // v1.60
      '.fat-tabs{display:flex;gap:4px;padding:4px;border:1px solid var(--border,#3a4458);border-radius:12px;width:max-content;max-width:100%;overflow-x:auto}.fat-tabs button{border:0;background:none;color:inherit;padding:8px 16px;border-radius:9px;cursor:pointer;font:inherit;font-weight:600;opacity:.72;white-space:nowrap}.fat-tabs button.on{background:#0ea5e926;color:#38bdf8;opacity:1}' +
      '.fat-sec{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.fat-sec .section-title{margin:0}.fat-sec .sp{flex:1}.fat-pdfbtn{border-color:#0ea5e988}' +
      '.fat-cust-tag{font-size:12px;border-radius:999px;padding:2px 10px;background:#e2a40022;color:#d69500}.fat-cust-tag:empty{display:none}.fat-cust-tag.ok{background:#22a06b22;color:#22a06b}' +
      '.fat-acw{position:relative}.fat-acw input{width:100%;padding-inline-end:44px}.fat-acw .fat-sug-b{inset-inline-end:0;top:0;width:44px;height:100%;font-size:15px}.fat-acw .fat-sug{inset-inline:0;top:100%}.fat-acw .fat-sug .o{display:block;width:100%;min-height:40px;text-align:start;border:0;background:none;color:inherit;font-family:inherit}.fat-acw .fat-sug .o:hover,.fat-acw .fat-sug .o[aria-selected="true"]{background:#ffffff14}.fat-sug .o b{display:block}.fat-sug .o .small{display:block}' +
      '.fat-inrow{display:flex;gap:6px;align-items:center}.fat-inrow input{flex:1;min-width:0}.fat-inrow select{width:auto}' +
      '.fat-items-wrap{overflow-x:auto;max-width:100%}.fat-items .dp{width:76px}.fat-items .cd{width:130px}.fat-items .v{width:64px}.fat-items .cx{width:110px}.fat-items td.no{padding-top:12px;opacity:.7;text-align:center;width:28px}' +
      '.fat-items td.nmc{min-width:220px}.fat-items .p{width:104px}.fat-qu{display:flex;gap:4px}.fat-qu .q{width:70px}.fat-qu .u{width:64px}.fat-items th{white-space:nowrap}' +
      '.fat-rc-seg{margin:10px 0}.fat-rc-zone{display:flex;gap:14px;align-items:center;border:2px dashed var(--border,#3a4458);border-radius:12px;padding:14px;margin-bottom:8px;transition:border-color .15s,background .15s}.fat-rc-zone.over{border-color:#38bdf8;background:#0ea5e914}.fat-rc-zone.has{border-style:solid}' +
      '.fat-rc-ic{font-size:30px;opacity:.7}.fat-rc-txt{flex:1;min-width:0;display:flex;flex-direction:column;gap:8px}.fat-rc-btns,.fat-rc-att{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.fat-rc-att{margin-top:8px}.fat-rc-name{font-weight:600;overflow-wrap:anywhere}' +
      '.fat-rc-thumb{display:block;max-width:120px;max-height:150px;border-radius:8px;border:1px solid var(--border,#3a4458);object-fit:contain;background:#fff;margin:0 auto}.fat-rc-flags .fat-imp-st{margin:4px 0;font-size:13px}' +
      '.field.fat-rc-warn input,.field.fat-rc-warn select{border-color:#d69500;box-shadow:0 0 0 2px #e2a40033}.fat-pay-act{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}' +
      '.fat-busy{display:flex;align-items:center;gap:12px;font-weight:600;padding:8px 2px}.fat-busy .spin{width:20px;height:20px;border:3px solid #38bdf855;border-top-color:#38bdf8;border-radius:50%;animation:fatspin .8s linear infinite}@keyframes fatspin{to{transform:rotate(360deg)}}' +
      '.fat-imp-src{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:6px}.fat-imp-st{border-radius:10px;padding:8px 12px;margin:6px 0 10px;font-weight:600}.fat-imp-st.ok{background:#22a06b1f;color:#22a06b}.fat-imp-st.new{background:#0ea5e91f;color:#38bdf8}.fat-imp-st.warn{background:#e2a4001f;color:#d69500}' +
      '.fat-imp-v{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:center}.fat-imp-v .btn.link{padding:0 4px;min-height:0;background:none;border:0;color:inherit;text-decoration:underline;cursor:pointer;font-weight:600}' +
      '.fat-imp-dl{flex-basis:100%;margin:4px 0 0;padding-inline-start:18px;font-weight:500;font-size:12.5px;line-height:1.55}.fat-imp-t tr.fat-imp-diff td{background:#e2a40018}.fat-imp-t tr.fat-imp-diff td:first-child{box-shadow:inset 3px 0 #d69500}' +
      // v1.71: belge seçimi, aktarım seçenekleri, özel dosyalar
      '.fat-drop{border:2px dashed var(--border,#cbd5e1);border-radius:12px;padding:26px 16px;text-align:center;cursor:pointer;color:var(--muted,#64748b);line-height:1.5}.fat-drop.on,.fat-drop:hover{border-color:#38bdf8;background:#38bdf812}' +
      '.fat-nocash{display:inline-block;margin-top:4px;font-size:11px}' +
      '.fat-drop-acts{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:12px}' +
      '.fat-pick-list{display:flex;flex-direction:column;gap:4px;margin-top:8px;max-height:220px;overflow:auto}.fat-pick-it{display:flex;align-items:center;gap:8px;padding:4px 8px;border:1px solid var(--border,#ddd);border-radius:6px}.fat-pick-it>span:nth-child(2){flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
      '.fat-imp-opts{display:flex;flex-direction:column;gap:8px}.fat-imp-o{display:flex;gap:8px;align-items:flex-start}.fat-imp-o2{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding-inline-start:26px}.fat-imp-o2 select{max-width:100%}' +
      '.fat-imp-sub{margin-top:2px;line-height:1.35;overflow-wrap:anywhere}.fat-imp-doc{margin:2px 0 8px;overflow-wrap:anywhere}' +
      '.fat-pf{display:flex;flex-direction:column;gap:8px}.fat-pf-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:8px 10px;border:1px solid var(--border,#e2e8f0);border-radius:10px}' +
      '.fat-pf-row .nm{flex:1 1 220px;min-width:0;overflow-wrap:anywhere;font-weight:600}.fat-pf-row .nt{flex:1 1 100%}.fat-pf-row .nt input{width:100%}.fat-pf-drop{padding:14px 12px;font-size:13px}.fat-pf-badge{font-size:11px;font-weight:700;margin-inline-start:2px}' +
      '.fat-imp-ms{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:6px 14px}.fat-imp-m{display:flex;gap:6px;align-items:center;font-size:13px}.fat-imp-m b{overflow-wrap:anywhere}' +
      '.fat-fx{border:1px solid var(--border,#ffffff1f);border-radius:12px;padding:10px 12px}.fat-fx-h{display:flex;align-items:center;gap:8px;margin-bottom:6px}.fat-fx-h .sp{flex:1}' +
      '.fat-fx-r{display:flex;flex-wrap:wrap;gap:10px 18px}.fat-fx-i{display:flex;align-items:center;gap:6px;font-weight:600;white-space:nowrap}.fat-fx-i input{width:130px}.fat-fx-i input.bad{border-color:#e5484d}' +
      '.fat-fx-cv{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:8px}.fat-fx-cv select{width:auto;min-width:120px}' +
      '.fat-fx-line{display:flex;flex-wrap:wrap;gap:4px;margin-top:3px}.fat-fx-line:empty{display:none}.fat-fx-line .btn{font-size:11px;padding:3px 6px;min-height:26px}' +
      '.fat-footer-edit{display:grid;gap:8px;min-width:0}.fat-footer-edit[hidden]{display:none}.fat-footer-edit article{display:grid;gap:8px;min-width:0;border:1px solid var(--border,#ffffff1f);border-radius:10px;padding:10px 12px}.fat-footer-edit article .field{min-width:0}.fat-footer-edit input,.fat-footer-edit textarea{width:100%}.fat-footer-edit textarea{resize:vertical;min-height:84px;white-space:pre-wrap;overflow-wrap:anywhere}.fat-footer-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:8px}.fat-footer-edit article .btn{justify-self:end}' +
      '.fat-mk{border:1px solid var(--border,#ffffff1f);border-radius:12px;padding:10px 12px;margin-top:8px}.fat-mk-r{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:6px 0}.fat-mk-r input{width:96px}' +
      '.fat-mk-c{padding:3px 10px;border-radius:999px;border:1px solid var(--border,#ffffff2a);background:none;color:inherit;cursor:pointer;font-weight:600}.fat-mk-c.on{background:#22a06b2a;border-color:#22a06b;color:#22a06b}' +
      '.fat-mk-s{font-weight:600;color:#22a06b}.fat-mk-s.z{color:inherit;opacity:.65;font-weight:500}' +
      '.fat-pw{display:flex;gap:4px;align-items:center;position:relative}.fat-mk-b{min-width:30px;height:30px;padding:0 6px;border-radius:8px;border:1px solid var(--border,#ffffff2a);background:none;color:inherit;cursor:pointer;font-size:12px;font-weight:700;white-space:nowrap}' +
      '.fat-mk-b.on{background:#22a06b2a;border-color:#22a06b;color:#22a06b}.fat-mk-p{position:fixed;z-index:100000;background:var(--surface,#0f1a2b);border:1px solid var(--border,#ffffff2a);border-radius:10px;padding:8px;box-shadow:0 8px 24px #0006;display:flex;flex-direction:column;gap:6px;min-width:210px}' +
      '.fat-mk-p .fat-mk-r{margin:0}.fat-mk-p input{width:80px}.fat-mk-p .b{font-size:12px;opacity:.75}.fat-tot .mk span,.fat-tot .mk b{color:#22a06b;font-weight:600}' +
      '.fat-imp-bulk{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:4px 0 8px}.fat-imp-bulk .sp{flex:1}.fat-imp-t tr.off td{opacity:.45}.fat-imp-t tr.off td:first-child{opacity:1}' +
      '.fat-imp-t .fat-imp-name{min-width:min(240px,65vw)}.fat-imp-t textarea.nm2{display:block;box-sizing:border-box;width:100%;min-width:0;min-height:36px;font:inherit;line-height:1.4;white-space:pre-wrap;overflow-wrap:anywhere;resize:none;overflow:hidden}.fat-imp-t .cd{width:140px}.fat-imp-t .q{width:70px}.fat-imp-t .u{width:64px}.fat-imp-t .p{width:100px}.fat-imp-t .v{width:56px}.fat-imp-sel{max-width:260px}' +
      '.fat-click{cursor:pointer}.fat-hist{margin-top:14px}.fat-chips{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px}.fat-chks{display:flex;gap:18px;flex-wrap:wrap}' +
      '.fat-lay .r{grid-template-columns:28px minmax(160px,1fr) 44px 96px}.fat-lay .r .bt{justify-content:flex-end}' +
      '.fat-shape{display:grid;gap:12px}.fat-shape-list{display:grid;gap:6px}.fat-shape-row{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:8px;padding:8px;border:1px solid var(--border,#344153);border-radius:8px}.fat-shape-row.off{opacity:.7}.fat-shape-row.before{box-shadow:0 -2px #0ea5e9}.fat-shape-row.after{box-shadow:0 2px #0ea5e9}.fat-shape-row.moving{opacity:.65}' +
      '.fat-shape-grip{touch-action:none;cursor:grab}.fat-shape-grip:active{cursor:grabbing}.fat-shape-name,.fat-shape-actions{display:flex;align-items:center;gap:6px}.fat-shape-row input:not([type=checkbox]),.fat-shape-row textarea{grid-column:2/-1;min-width:0;width:100%;box-sizing:border-box}.fat-shape-row textarea{resize:vertical}.fat-shape-headings{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(150px,100%),1fr));gap:8px;margin-top:8px}.fat-shape-headings input{width:100%;min-width:0}' +
      '@media (max-width:720px){.fat-items .u{display:none}.fat-items th.uh{display:none}.fat-items .p,.fat-items .l{width:92px}.fat-tbl .hide-m{display:none}.fat-acts{flex-wrap:wrap}.fat-acts .btn{padding:4px 8px}}' +
      '@media (max-width:720px){.fat-items .fat-qu .u{display:block}.fat-tabs button{padding:8px 10px}}';
    document.head.appendChild(s);
  }

  // ---------- sayfa ----------
  function saveAnyFile(bytes, name) {
    var Fl = F().files || {};
    if (bytes.length > 50 * 1024 * 1024) { var e = new Error(t('pfTooBig', { n: name })); e.code = 'ERR_TOO_BIG'; return Promise.reject(e); }
    // masaüstü IPC { ok, data } döner, telefon doğrudan sonucu
    var un = function (r) { if (r && typeof r.ok === 'boolean') { if (!r.ok) { var e2 = new Error(r.error || 'ERR'); e2.code = r.error; throw e2; } return r.data; } return r; };
    if (Fl.saveFile) return Promise.resolve(Fl.saveFile(bytes, name || '')).then(un);
    if (Fl.saveReceipt) return Promise.resolve(Fl.saveReceipt(bytes, name || '')).then(un);
    return Promise.reject(new Error('files'));
  }
  function receiptKey(v) {
    return String(v || '').toLocaleLowerCase('tr').normalize('NFD').replace(/\p{M}/gu, '')
      .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/[^\p{L}\p{N}]/gu, '');
  }
  function receiptRank(rows, party, memo, payment, currency, rates) {
    var sender = receiptKey(party), note = receiptKey(memo);
    return rows.map(function (row) {
      var name = receiptKey(row.customer_name), number = receiptKey(row.number);
      var value = fxConvert(payment, currency, row.currency_code, rates);
      var balance = rnd(num(row.total) - num(row.paid), row.currency_code);
      var posted = value == null ? null : rnd(value, row.currency_code);
      var score = (number && note.includes(number) ? 100 : 0) + (sender && name === sender ? 40 :
        sender.length >= 5 && name.length >= 5 && (sender.includes(name) || name.includes(sender)) ? 20 : 0);
      return { row: row, score: score, balance: balance, posted: posted, fits: posted > 0 && posted <= balance };
    }).sort(function (a, b) { return Number(b.fits) - Number(a.fits) || b.score - a.score; });
  }
  function pickAssistantReceipt() {
    var input = el('input', { type: 'file', accept: 'application/pdf,.pdf,image/*' });
    input.addEventListener('change', function () { if (input.files?.[0]) assistantReceipt(input.files[0]); }, { once: true });
    input.click();
  }
  async function assistantReceipt(file, onSaved, preRead) {
    style();
    var copy = {
      tr: ['Sham Cash · Fatura tahsilatı','Dekont okunuyor…','Faturayı seçin','Önerilen','Ödemeden sonra kalan','Ödemeyi aldığımı ve bilgilerin doğru olduğunu onaylıyorum.','Yalnız faturaya kaydet','Mevcut kasa hareketini bağla','Bu dekont işlendi.','İşlem numarası mevcut bir kasa hareketine ait. Tarih, tutar ve dövizi kontrol edin.','Açık fatura bulunamadı.','Faturaya kaydedildi','Fatura no veya müşteri','Dekont bilgilerini kontrol edin.','Dekont türü'],
      en: ['Sham Cash · Invoice payment','Reading receipt…','Choose invoice','Suggested','Remaining after payment','I confirm receipt of this payment and the details above.','Record on invoice only','Link existing cash entry','This receipt is already recorded.','This reference matches a cash entry. Check its date, amount and currency.','No open invoice found.','Recorded on invoice','Invoice number or customer','Review the receipt details.','Receipt type'],
      ar: ['شام كاش · تحصيل فاتورة','جارٍ قراءة الإيصال…','اختر الفاتورة','مقترحة','المتبقي بعد الدفع','أؤكد استلام الدفعة وصحة البيانات.','سجل في الفاتورة فقط','اربط الحركة النقدية الموجودة','سُجّل هذا الإيصال سابقًا.','يرتبط رقم العملية بحركة موجودة. تحقق من التاريخ والمبلغ والعملة.','لا توجد فاتورة مفتوحة.','سُجّلت الدفعة','رقم الفاتورة أو العميل','راجع بيانات الإيصال.','نوع الإيصال']
    }[lang()];
    var [title, reading, choose, suggestion, after, approve, invoiceOnly, linkCash, already, mismatch, empty, savedText, searchLabel, reviewText, kindLabel] = copy;
    var status = el('div', { role: 'status', text: reading }), form = el('div'), S = window.FalconShamDekont;
    var control = { localOnly: true, offFirst: true, shared: true };
    var dialog = modal(title, [el('div', { class: 'muted', text: file.name }), status, form], [
      el('button', { type: 'button', class: 'btn', text: t('close'), onclick: function () { control.stopped = true; dialog.close(); } })
    ], 'wide');
    var active = function () { return dialog.box.isConnected; };
    try {
      if (!S || file.size > 25 * 1024 * 1024 || !/pdf|image\//i.test(file.type) && !/\.(pdf|png|jpe?g|webp)$/i.test(file.name)) throw new Error(t('rcType'));
      var bytes = new Uint8Array(await file.arrayBuffer());
      var parsed = preRead?.doc?.ref ? preRead : await S.read(bytes, file.type, file.name, null, function (_, info) {
        if (active()) status.textContent = info || reading; else control.stopped = true;
      }, control);
      if (!active()) return;
      var doc = parsed?.doc || {};
      var [rows, accounts, identities] = await Promise.all([
        q("SELECT id,number,customer_name,currency_code,total,paid FROM invoices WHERE status IN ('pending','partial') AND total>paid ORDER BY date DESC,id DESC"),
        q("SELECT id,name,currency_code FROM cash_accounts WHERE COALESCE(hidden,0)=0 ORDER BY id"),
        S.getMe()
      ]);
      if (!active()) return;
      if (S.directionOf(identities, doc) === 'out') {
        status.textContent = { tr: 'Bu dekont hesabınızdan yapılan bir çıkışı gösteriyor.', en: 'This receipt shows a transfer out of your account.', ar: 'يُظهر هذا الإيصال تحويلًا صادرًا من حسابك.' }[lang()];
        return;
      }
      if (!rows.length) status.textContent = empty;
      var amount = el('input', { type: 'number', min: '0', step: 'any', value: S.amountNum(doc.amount) || '' });
      var currency = el('select', null, [opt('', '—', true)].concat(CUR.map(function (c) { return opt(c, c, false); })));
      currency.value = CUR.includes(doc.currency) ? doc.currency : '';
      var date = el('input', { type: 'date', max: today(), value: S.toIso(doc.date) || '' });
      var ref = el('input', { value: doc.ref || '', maxlength: '200', dir: 'ltr' });
      var party = el('input', { value: doc.from_name || '', dir: 'auto' });
      var receiver = el('input', { value: doc.to_name || '', dir: 'auto' });
      var originalParties = el('p', { class: 'field-hint', dir: 'auto',
        text: [doc.from_name, doc.to_name].filter(Boolean).join(' → ') });
      var search = el('input', { type: 'search', placeholder: searchLabel, 'aria-label': searchLabel });
      var invoices = el('select'), cash = el('select'), consent = el('input', { type: 'checkbox' });
      var totals = el('div', { class: 'fat-tot', role: 'status' }), quoteText = el('div', { class: 'field-hint', role: 'status' });
      var snap, match, duplicate, tx, busy = false, loading = false, checking = true, sequence = 0, referenceSequence = 0;
      var book = el('button', { type: 'button', class: 'btn primary', onclick: function () { save(false); } });
      var only = el('button', { type: 'button', class: 'btn', text: invoiceOnly, onclick: function () { save(true); } });
      var rates = rateInputs(function () {
        sequence++; loading = false;
        snap = { date: date.value, rates: rates.values(), kind: 'manual' };
        render(true);
      });
      async function lookup() {
        var token = ++sequence;
        snap = null; loading = true; rates.set(null); render(true);
        var found = await findDayRates(date.value).catch(function () { return null; });
        if (token !== sequence || !active()) return;
        loading = false; snap = found; rates.set(found?.rates); render(true);
      }
      async function lookupReference() {
        var token = ++referenceSequence, value = ref.value.trim();
        duplicate = tx = null; checking = !!value; render(true);
        if (!value) return;
        try {
          var found = await Promise.all([
            q("SELECT i.number FROM invoice_payments p JOIN invoices i ON i.id=p.invoice_id LEFT JOIN cash_transactions c ON c.id=p.cash_transaction_id WHERE p.sc_ref=? OR c.sc_ref=? LIMIT 1", [value, value]),
            q("SELECT t.id,t.amount,t.date,t.direction,t.related_type,t.info_only,a.currency_code AS currency FROM cash_transactions t JOIN cash_accounts a ON a.id=t.account_id WHERE t.sc_ref=? LIMIT 1", [value])
          ]);
          if (token !== referenceSequence || !active()) return;
          duplicate = found[0][0]; tx = found[1][0]; checking = false; render(true);
        } catch (e) {
          if (token === referenceSequence) quoteText.textContent = String(e.message || e);
        }
      }
      function render(reset) {
        if (reset) consent.checked = false;
        var query = receiptKey(search.value), current = invoices.value, currentCash = cash.value;
        var options = receiptRank(rows, party.value, doc.note, num(amount.value), currency.value, rates.values()).filter(function (x) {
          return !query || receiptKey(x.row.number + ' ' + x.row.customer_name).includes(query);
        });
        var best = options[0];
        var suggested = best?.fits && best.score >= 20 && (!options[1]?.fits || options[1].score < best.score);
        if (!options.some(function (x) { return String(x.row.id) === current; })) current = suggested ? String(best.row.id) : '';
        invoices.replaceChildren(opt('', choose, !current));
        options.forEach(function (x, i) {
          var row = x.row, label = row.number + ' · ' + row.customer_name + ' · ' + money(x.balance, row.currency_code);
          invoices.appendChild(opt(row.id, (i === 0 && suggested ? suggestion + ' · ' : '') + label, String(row.id) === current));
        });
        match = options.find(function (x) { return String(x.row.id) === invoices.value; });
        var choices = accounts.filter(function (a) { return a.currency_code === currency.value; });
        if (!choices.some(function (a) { return String(a.id) === currentCash; })) currentCash = String(choices.find(function (a) {
          return /sham|شام/i.test(a.name);
        })?.id || '');
        cash.replaceChildren(opt('', '—', !currentCash));
        choices.forEach(function (a) { cash.appendChild(opt(a.id, a.name, String(a.id) === currentCash)); });
        totals.replaceChildren();
        if (match) {
          var c = match.row.currency_code;
          [[t('remaining'), match.balance], [t('payApplied'), match.posted], [after, match.posted == null ? null : rnd(match.balance - match.posted, c)]].forEach(function (line) {
            totals.appendChild(el('div', null, [el('span', { text: line[0] }), el('b', { dir: 'ltr', text: line[1] == null ? '—' : money(line[1], c) })]));
          });
          var pair = fxConvert(1, currency.value, c, rates.values());
          if (pair && c !== currency.value) totals.appendChild(el('small', { dir: 'ltr', text: '1 ' + currency.value + ' = ' + pair.toLocaleString(lang(), { maximumSignificantDigits: 9 }) + ' ' + c }));
        }
        var sameTx = tx && tx.direction === 'in' && !tx.related_type && !tx.info_only && tx.date === date.value &&
          tx.currency === currency.value && Number(tx.amount) === rnd(num(amount.value), currency.value);
        var valid = !busy && !checking && !loading && consent.checked && match?.fits && currency.value && invoiceDay(date.value) &&
          date.value <= today() && amount.validity.valid && ref.value.trim() && rates.valid() &&
          (currency.value === match.row.currency_code || !!rates.values());
        quoteText.textContent = duplicate ? already + ' ' + duplicate.number : tx && !sameTx ? mismatch :
          loading ? t('fxBusy') : match && match.posted == null ? t('fxDateMissing') :
          match && match.posted > match.balance ? (ERR[lang()] || ERR.tr).ERR_INVOICE_OVERPAY : snap ? fxSource(snap) : '';
        book.textContent = sameTx ? linkCash : t('pay');
        book.disabled = !valid || !!duplicate || (tx ? !sameTx : !cash.value);
        only.disabled = !valid || !!duplicate || !!tx;
      }
      async function save(noCash) {
        if (noCash ? only.disabled : book.disabled) return;
        busy = true;
        var row = match.row, linked = tx, cashId = Number(cash.value);
        var checked = { amount: num(amount.value), date: date.value, currency: currency.value, ref: ref.value.trim() };
        var sender = party.value.trim(), rate = rates.values();
        var fx = rate ? Object.assign({}, snap || { kind: 'manual' }, { date: checked.date, rates: rate }) : null;
        var note = 'Sham Cash #' + checked.ref + (sender ? ' · ' + sender : '');
        book.disabled = only.disabled = true;
        var frozen = Array.from(form.querySelectorAll('input,select'));
        frozen.forEach(function (input) { input.disabled = true; });
        try {
          var receipt = await saveAnyFile(bytes, file.name);
          if (!receipt?.relPath) throw new Error(t('pfFail'));
          receipt.note = note;
          var args = linked ? { tx_id: linked.id, expected: checked } : {
            amount: checked.amount, payment_currency: checked.currency, date: checked.date, account_id: noCash ? null : cashId,
            no_cash: noCash, note: note, sc: { ref: checked.ref, name: sender, account: doc.from_account,
              doc: Object.assign({}, doc, checked, { from_name: sender, to_name: receiver.value.trim(), file_name: file.name }) }
          };
          var done = await F().call(linked ? 'linkInvoicePayment' : 'addInvoicePayment', Object.assign(args, { invoice_id: row.id, fx: fx, receipt: receipt }));
          if (done?.ok === false) throw new Error(done.error?.code || done.error || t('pfFail'));
          window.dispatchEvent(new CustomEvent('falcon-invoices-changed'));
          var fresh = await q('SELECT total,paid FROM invoices WHERE id=?', [row.id]).catch(function () { return []; });
          if(onSaved)onSaved();
          status.textContent = savedText + ' · ' + row.number;
          form.replaceChildren(el('div', { text: fresh[0] ? after + ' · ' + money(num(fresh[0].total) - num(fresh[0].paid), row.currency_code) : '' }));
        } catch (e) {
          busy = false; frozen.forEach(function (input) { input.disabled = false; }); render(true);
          quoteText.textContent = (ERR[lang()] || ERR.tr)[e.message] || e.message || t('pfFail');
        }
      }
      [amount, currency, party, receiver, search, invoices, cash].forEach(function (input) {
        input.addEventListener(input.tagName === 'SELECT' ? 'change' : 'input', function () { render(true); });
      });
      consent.addEventListener('change', function () { render(false); });
      ref.addEventListener('input', lookupReference);
      date.addEventListener('change', lookup);
      form.append(originalParties, el('div', { class: 'form' }, [
        field(kindLabel, el('span', { text: doc.kind || '—' }), { group: true }), field(t('rcSender'), party), field(({tr:'Alıcı',en:'Recipient',ar:'المستلم'})[lang()], receiver),
        field(t('payAmount'), amount), field(t('payCurrency'), currency), field(t('payDate'), date), field(t('rcRef'), ref),
        field(searchLabel, search), field(choose, invoices), field(t('account'), cash),
        el('div', { class: 'span-2' }, [rates.node, quoteText])
      ]), totals, el('label', { class: 'check' }, [consent, approve]), el('div', { class: 'actions' }, [only, book]));
      status.textContent = reviewText + (parsed?.model ? ' · ' + parsed.model : '');
      render(true); await Promise.all([lookup(), lookupReference()]);
    } catch (e) {
      if (active()) status.textContent = t('rcFail') + ' ' + (e.message || '');
    }
  }

  function mount(root, app) {
    style();
    var alive = true, flt = { q: '', st: '', cur: '', from: '', to: '' };
    var ctx = app || {};
    var toast = function (m, ty) { try { if (ctx.toast) return ctx.toast(m, ty); } catch (e) {} };
    var errText = function (e) { var c = e && (e.code || e.message); return (ERR[lang()] || ERR.tr)[c] || (ERR.tr[c]) || null; };
    var run = function (name, payload, okMsg) {
      if (ctx.run) {
        // app.run bilinen hataları kendisi gösterir; faturaya özgü kodları biz çeviririz
        // app.run hatayı kendisi gösterir (fatura hata metinleri pakete eklendi)
        return ctx.run(name, payload, { silent: true }).then(function (r) { if (okMsg) toast(okMsg); return r; });
      }
      return F().call(name, payload).then(function (r) { if (!r.ok) { var e = new Error(r.error); e.code = r.error; toast(errText(e) || r.error, 'error'); throw e; } if (okMsg) toast(okMsg); return r.data; });
    };
    // v1.71: fatura penceresi (fat-modal) açıkken programın onay kutusu onun ARKASINDA kalıyordu (tıklanamıyordu): o durumda kendi onay penceremiz
    var confirmBox = function (m) {
      if (!document.querySelector('.fat-modal') && ctx.confirm) return ctx.confirm(m);
      if (!document.querySelector('.fat-modal') && !ctx.confirm) return Promise.resolve(window.confirm(m));
      return new Promise(function (ok) {
        var done = false, fin = function (v) { if (done) return; done = true; cm.close(); ok(v); };
        var cm = modal('⚠', [el('p', { text: m, dir: 'auto', style: 'margin:0;line-height:1.5' })], [
          el('button', { type: 'button', class: 'btn', text: t('close'), onclick: function () { fin(false); } }),
          el('button', { type: 'button', class: 'btn danger fat-confirm-yes', text: '✓ ' + t('yesDo'), onclick: function () { fin(true); } })
        ], 'fat-confirm');
        var obs = setInterval(function () { if (!cm.box.isConnected) { clearInterval(obs); if (!done) { done = true; ok(false); } } }, 400);
      });
    };

    var head = el('div', { class: 'toolbar' });
    var sumBox = el('div', { class: 'fat-sum' });
    var listBox = el('div', { class: 'card table-card' });
    // v1.60: Faturalar | Müşteriler | Ürünler
    var tab = 'inv';
    var tabsBar = el('div', { class: 'fat-tabs', role: 'tablist' });
    var invBox = el('div', { class: 'stack fat-invoice-list' }, [head, sumBox, listBox]);
    var custBox = el('div', { class: 'stack', style: 'display:none' });
    var prodBox = el('div', { class: 'stack', style: 'display:none' });
    var wrap = el('div', { class: 'stack fatura-page' }, [tabsBar, invBox, custBox, prodBox]);
    root.innerHTML = ''; root.appendChild(wrap);
    function drawTabs() {
      tabsBar.innerHTML = '';
      [['inv', '🧾 ' + t('tabInv')], ['cust', '👥 ' + t('tabCust')], ['prod', '📦 ' + t('tabProd')]].forEach(function (x) {
        tabsBar.appendChild(el('button', { type: 'button', role: 'tab', class: tab === x[0] ? 'on' : '', 'aria-selected': tab === x[0] ? 'true' : 'false', text: x[1], onclick: function () { showTab(x[0]); } }));
      });
    }
    function showTab(k) {
      tab = k; drawTabs();
      invBox.style.display = k === 'inv' ? '' : 'none'; custBox.style.display = k === 'cust' ? '' : 'none'; prodBox.style.display = k === 'prod' ? '' : 'none';
      if (k === 'inv') load(); else if (k === 'cust') loadCust(); else loadProd();
    }
    function reload() { if (tab === 'cust') return loadCust(); if (tab === 'prod') return loadProd(); return load(); }

    var mergeSelected = new Map(), mergeButton;
    function updateMergeButton() {
      mergeButton.disabled = mergeSelected.size < 2;
      mergeButton.textContent = t('mergeInvoices') + (mergeSelected.size ? ' (' + mergeSelected.size + ')' : '');
    }
    function openMergeRates(codes, currency, done, allowLater, initialDate) {
      var dateInput = el('input', { type: 'date', max: today(), value: initialDate || '' });
      var status = el('div', { class: 'field-hint', role: 'status', text: t('mergeRateHint') });
      var inputs = codes.map(function (code) {
        var input = el('input', { type: 'number', step: 'any', min: '0', dir: 'ltr' });
        return { code: code, input: input, field: field('1 ' + code + ' = … ' + currency, input) };
      });
      function apply(rates) {
        try { done(rates); } catch (e) { status.textContent = t('mergeRate'); return; }
        dialog.close();
      }
      var manual = el('button', { type: 'button', class: 'btn', text: t('mergeManualApply'), onclick: function () {
        var rates = {};
        for (var row of inputs) {
          if (row.input.validity.badInput || (row.input.value !== '' && !rateFactor(row.input.value))) {
            row.input.focus(); status.textContent = t('mergeRate'); return;
          }
          if (row.input.value !== '') rates[row.code] = { k: Number(row.input.value), kind: 'manual' };
        }
        if (Object.keys(rates).length) apply(rates);
        else { status.textContent = t('mergeRate'); inputs[0].input.focus(); }
      } });
      var dated = el('button', { type: 'button', class: 'btn primary', text: t('mergeDateApply'), onclick: async function () {
        var date = invoiceDay(dateInput.value);
        if (!date || date > today()) { status.textContent = t('fxDateChoose'); dateInput.focus(); return; }
        dated.disabled = manual.disabled = dateInput.disabled = true;
        status.textContent = t('fxBusy');
        try {
          var snapshot = await findDayRates(date);
          if (!dialog.box.isConnected) return;
          var rates = {};
          codes.forEach(function (code) {
            var k = snapshot && rateFactor(snapshot.rates[currency] / snapshot.rates[code]);
            if (k) rates[code] = { k: k, date: snapshot.date, kind: snapshot.kind };
          });
          if (Object.keys(rates).length === codes.length) apply(rates);
          else status.textContent = t('fxDateMissing');
        } catch (e) { status.textContent = t('fxDateMissing'); }
        finally { dated.disabled = manual.disabled = dateInput.disabled = false; }
      } });
      var dialog = modal(t('mergeRate'), [field(t('fxDate'), dateInput), status].concat(inputs.map(function (row) { return row.field; })), [
        el('button', { type: 'button', class: 'btn', text: t('close'), onclick: function () { dialog.close(); } }),
        allowLater ? el('button', { type: 'button', class: 'btn', text: t('mergeSkipRate'), onclick: function () { apply({}); } }) : null,
        manual, dated
      ]);
    }
    function withMergeRates(sources, currency, done) {
      var codes = Array.from(new Set(sources.map(function (source) { return source.currency; }))).filter(function (code) { return code !== currency; });
      function finish(rates) { done(mergeInvoiceDraft(sources, currency, rates)); }
      if (codes.length) openMergeRates(codes, currency, finish, true);
      else finish({});
    }
    function mergePicked() {
      var rows = Array.from(mergeSelected.values());
      if (rows.length < 2) return;
      var sources = rows.map(function (row) {
        return { currency: row.currency_code, customer: row.customer_name, items: jparse(row.items, []) || [],
          discount: row.discount, tax_rate: row.tax_rate, vatOn: hasVat(row.template || 'falcon') };
      });
      withMergeRates(sources, sources[0].currency, function (draft) {
        draft._merged = true;
        draft.footer = rows.reduce(function (out, row) { return appendInvoiceFooters(out, invoiceFooterParts((jparse(row.meta, {}) || {}).invoice_footer)); }, []);
        openEditor(null, draft);
      });
    }

    var applyingStandard = false;
    async function applyInvoiceStandard(inv) {
      if (applyingStandard) return;
      applyingStandard = true;
      var ui = STANDARD_UI[lang()];
      try {
        if (!await confirmBox(inv ? ui.oneConfirm.replace('{n}', inv.number) : ui.allConfirm)) return;
        if (inv) {
          var batch = jparse(await F().settings.get(STANDARD_BATCH_KEY), null);
          await sset(invoicePreviewKey(inv), JSON.stringify({ standard: true, standardToken: batch?.token || '' }));
        } else {
          var rows = await q('SELECT DISTINCT number FROM invoices WHERE number IS NOT NULL');
          await sset(STANDARD_BATCH_KEY, JSON.stringify({ token: uuid(), keys: rows.map(invoicePreviewKey).filter(Boolean) }));
        }
        toast(ui.done);
      } catch (e) {
        toast(String(e && e.message || e), 'error');
      } finally { applyingStandard = false; }
    }

    function drawHead() {
      head.innerHTML = '';
      var qIn = el('input', { type: 'search', placeholder: t('search'), value: flt.q, oninput: function (e) { flt.q = e.target.value; load(); } });
      var stSel = el('select', { onchange: function (e) { flt.st = e.target.value; load(); } }, [opt('', t('all'), !flt.st)].concat(['pending', 'partial', 'paid', 'cancelled'].map(function (s) { return opt(s, t('st_' + s), flt.st === s); })));
      var cuSel = el('select', { onchange: function (e) { flt.cur = e.target.value; load(); } }, [opt('', t('allCur'), !flt.cur)].concat(CUR.map(function (c) { return opt(c, curLbl(c), flt.cur === c); })));
      var fr = el('input', { type: 'date', value: flt.from, title: t('from'), onchange: function (e) { flt.from = e.target.value; load(); } });
      var to = el('input', { type: 'date', value: flt.to, title: t('to'), onchange: function (e) { flt.to = e.target.value; load(); } });
      head.appendChild(el('div', { class: 'filters' }, [el('div', { class: 'search' }, [qIn]), stSel, cuSel, fr, to]));
      mergeButton = el('button', { type: 'button', class: 'btn', onclick: mergePicked });
      updateMergeButton();
      head.appendChild(el('div', { class: 'actions' }, [mergeButton,
        el('button', { type: 'button', class: 'btn', text: '⚙ ' + t('settings'), onclick: function () { openSettings(); } }),
        el('button', { type: 'button', class: 'btn', text: '▤ ' + STANDARD_UI[lang()].all, onclick: function () { applyInvoiceStandard(null); } }),
        el('button', { type: 'button', class: 'btn', title: t('fromPdfHint'), text: '📄 ' + t('fromPdf'), onclick: function () { pickPdf(function (data) { openEditor(null, data); }); } }),
        el('button', { type: 'button', class: 'btn primary', text: '+ ' + t('newInv'), onclick: function () { openEditor(null); } })
      ]));
    }

    var seq = 0;
    function load() {
      var my = ++seq;
      var w = [], p = [];
      if (flt.st) { w.push('status = ?'); p.push(flt.st); }
      if (flt.cur) { w.push('currency_code = ?'); p.push(flt.cur); }
      if (flt.from) { w.push('date >= ?'); p.push(flt.from); }
      if (flt.to) { w.push('date <= ?'); p.push(flt.to); }
      var DS = window.FalconDeepSearch, dq = flt.q.trim() && DS && DS.rows ? flt.q.trim() : '';
      if (flt.q.trim() && !dq) { w.push("lower(number || ' ' || customer_name || ' ' || COALESCE(customer_phone,'') || ' ' || COALESCE(note,'') || ' ' || items) LIKE '%' || lower(?) || '%'"); p.push(flt.q.trim()); }
      // v1.88: derin arama — her harf, her alan (not, kalemler, alıcı bilgileri, özel dosyalar ve notları, tahsilat notları)
      var extra = dq ? ", (SELECT group_concat(COALESCE(f.original_name,'') || ' ' || COALESCE(f.note,''), ' ') FROM invoice_files f WHERE f.invoice_id = invoices.id) AS files_text, (SELECT group_concat(COALESCE(ip.note,''), ' ') FROM invoice_payments ip WHERE ip.invoice_id = invoices.id) AS pay_notes" : '';
      return Promise.all([
        q('SELECT *' + extra + ' FROM invoices' + (w.length ? ' WHERE ' + w.join(' AND ') : '') + ' ORDER BY date DESC, id DESC' + (dq ? '' : ' LIMIT 1000'), p)
          .catch(function () { return q('SELECT * FROM invoices' + (w.length ? ' WHERE ' + w.join(' AND ') : '') + ' ORDER BY date DESC, id DESC' + (dq ? '' : ' LIMIT 1000'), p); })
          .then(function (rows) { return dq ? DS.rows(rows, dq, 'invoices').slice(0, 1000) : rows; }),
        q('SELECT COUNT(*) AS n FROM invoices'),
        q('SELECT invoice_id AS id, COUNT(*) AS n FROM invoice_files GROUP BY invoice_id').catch(function () { return []; }),
        loadUsdQuotes()
      ]).then(function (r) {
        if (!alive || my !== seq) return;
        usdQuotes = r[3];
        var pf = {}; r[2].forEach(function (x) { pf[x.id] = x.n; });
        function draw() { drawSum(r[0]); drawList(r[0], r[1][0] ? r[1][0].n : 0, pf); }
        draw();
        if (!usdQuotes.latest && r[0].some(function (row) { return row.currency_code === 'SYP' && !invoiceUsdQuote(row); })) {
          invoiceMarketRates().then(function (quote) { if (alive && my === seq) { usdQuotes.latest = quote; draw(); } }, function () {});
        }
      })
        .catch(function (e) { listBox.textContent = String(e && e.message || e); });
    }
    var usdQuotes = {};
    function usdSub(amount, quote) {
      var n = fxConvert(amount, 'SYP', 'USD', quote?.rates);
      return n == null ? null : el('small', { class: 'fat-usd-equivalent', dir: 'ltr', title: t('invoiceUsd') + ' · ' + fxSource(quote), text: '≈ ' + money(n, 'USD') });
    }
    function invoiceUsdQuote(row) {
      var pinned = jparse((jparse(row.meta, {}) || {}).fx_day, null);
      return pinned?.rates?.SYP ? pinned : usdQuotes[row.date] || usdQuotes.latest;
    }
    async function loadUsdQuotes() {
      var quotes = {};
      var found = await Promise.all([
        q("SELECT substr(created_at,1,10) AS day, rate FROM exchange_rates WHERE currency_code='SYP' GROUP BY substr(created_at,1,10) HAVING id=MAX(id) ORDER BY day DESC LIMIT 1000").catch(function () { return []; }),
        q("SELECT value FROM settings WHERE key LIKE 'invoice_rate_day_%'").catch(function () { return []; })
      ]);
      found[0].forEach(function (r) { if (Number(r.rate) > 0) quotes[r.day] = { date: r.day, rates: { USD: 1, SYP: Number(r.rate) }, kind: 'local' }; });
      found[1].forEach(function (r) { var q0 = jparse(r.value, null); if (q0?.rates?.SYP && invoiceDay(q0.date)) quotes[q0.date] = q0; });
      quotes.latest = quotes[Object.keys(quotes).sort().at(-1)];
      return quotes;
    }
    function drawSum(rows) {
      sumBox.innerHTML = '';
      var by = {};
      rows.forEach(function (r) { if (r.status === 'cancelled') return; var b = by[r.currency_code] || (by[r.currency_code] = { n: 0, total: 0, paid: 0 }); b.n++; b.total += r.total; b.paid += r.paid; });
      Object.keys(by).sort(function (a, b) { return CUR.indexOf(a) - CUR.indexOf(b); }).forEach(function (c) {
        var b = by[c];
        sumBox.appendChild(el('div', { class: 'card' }, [
          el('div', { class: 'cur' }, [el('span', { text: curLbl(c) }), el('span', { class: 'muted', text: b.n + ' ' + t('count') })]),
          el('div', { class: 'ln' }, [el('span', { text: t('sumTotal') }), el('b', { dir: 'ltr', text: money(b.total, c) })]),
          el('div', { class: 'ln ok' }, [el('span', { text: t('sumPaid') }), el('b', { dir: 'ltr', text: money(b.paid, c) })]),
          el('div', { class: 'ln wait' }, [el('span', { text: t('sumOpen') }), el('b', { dir: 'ltr', text: money(rnd(b.total - b.paid, c), c) })])
        ]));
      });
    }
    function drawList(rows, all, pfc) {
      pfc = pfc || {};
      listBox.innerHTML = '';
      if (!rows.length) { listBox.appendChild(el('div', { class: 'empty-state', style: 'padding:28px;text-align:center', text: all ? t('noMatch') : t('empty') })); return; }
      var td = today();
      function action(label, icon, click, tone, children) {
        return el('button', { type: 'button', class: 'btn' + (tone ? ' ' + tone : ''), title: label, 'aria-label': label, text: icon, onclick: click }, children);
      }
      var tb = el('tbody', null, rows.map(function (r) {
        var rem = rnd(r.total - r.paid, r.currency_code);
        var quote = r.currency_code === 'SYP' ? invoiceUsdQuote(r) : null;
        var over = r.due_date && r.due_date < td && (r.status === 'pending' || r.status === 'partial');
        var acts = [
          action(t('preview'), '👁', function () { openPreview(r); }),
          action(t('pdf'), 'PDF', function () { openPreview(r); }),
          r.status !== 'cancelled' ? action(t(rem > 0 ? 'pay' : 'payments'), rem > 0 ? '+' : '≡', function () { openPay(r); }, rem > 0 ? 'success' : '') : null,
          action(t('pfBtn'), null, function () { openFiles(r); }, '', [el('span', { text: '📎' }), pfc[r.id] ? el('span', { class: 'fat-pf-badge', text: String(pfc[r.id]) }) : null]),
          action(t('edit'), '✎', function () { openEditor(r); }),
          action(t('copyInvoice'), '⧉', function () { openEditor(r, null, true); }),
          action(STANDARD_UI[lang()].one, '⚙', function () { applyInvoiceStandard(r); }),
          action(t(r.status === 'cancelled' ? 'uncancel' : 'cancel'), r.status === 'cancelled' ? '↺' : '⊘', function () { toggleCancel(r); }),
          action(t('del'), '🗑', function () { del(r); }, 'danger-soft')
        ];
        var selectInvoice = el('input', { type: 'checkbox', 'aria-label': t('mergeSelect', { n: r.number }), onchange: function () {
          if (selectInvoice.checked) mergeSelected.set(r.id, r); else mergeSelected.delete(r.id);
          updateMergeButton();
        } });
        selectInvoice.checked = mergeSelected.has(r.id);
        if (selectInvoice.checked) mergeSelected.set(r.id, r);
        return el('tr', { oncontextmenu: function (event) {
          if (event.target.closest('input, textarea, select')) return;
          event.preventDefault(); openEditor(r);
        } }, [
          el('td', { class: 'fat-fit' }, [selectInvoice]),
          el('td', { class: 'fat-no fat-fit', dir: 'ltr', text: r.number }),
          el('td', { class: 'nowrap fat-fit', text: dmy(r.date) }, [over ? el('span', { class: 'fat-overdue', text: '⚠ ' + t('overdue') + ' · ' + dmy(r.due_date) }) : null, (function () {
            var d = jparse((jparse(r.meta, {}) || {}).fx_day, null);
            return d && invoiceDay(d.date) ? el('small', { class: 'muted', style: 'display:block', text: t('fxDate') + ' · ' + dmy(d.date) }) : null;
          })()]),
          el('td', { class: 'fat-customer' }, [el('span', { dir: 'auto', text: r.customer_name })]),
          el('td', { class: 'num fat-num fat-fit', dir: 'ltr', 'data-label': t('total'), text: money(r.total, r.currency_code) }, [quote ? usdSub(r.total, quote) : null]),
          el('td', { class: 'num fat-num fat-fit hide-m', dir: 'ltr', 'data-label': t('paid'), text: money(r.paid, r.currency_code) }, [quote ? usdSub(r.paid, quote) : null]),
          el('td', { class: 'num fat-num fat-fit', dir: 'ltr', 'data-label': t('remaining'), text: r.status === 'cancelled' ? '—' : money(rem, r.currency_code) }, [quote && r.status !== 'cancelled' ? usdSub(rem, quote) : null]),
          el('td', { class: 'fat-fit' }, [el('span', { class: 'fat-st ' + r.status, text: t('st_' + r.status) })]),
          el('td', { class: 'fat-fit fat-action-cell' }, [el('div', { class: 'fat-row-actions' }, acts)])
        ]);
      }));
      listBox.appendChild(el('table', { class: 'table fat-tbl fat-invoice-grid' }, [
        el('thead', null, [el('tr', null, ['', t('no'), t('date'), t('customer'), t('total'), t('paid'), t('remaining'), t('status'), ''].map(function (h, i) { return el('th', { class: (i >= 4 && i <= 6 ? 'num' : '') + (i === 5 ? ' hide-m' : ''), text: h }); }))]),
        tb
      ]));
    }

    function del(r) {
      confirmBox(t('confirmDel')).then(function (ok) { if (ok) run('deleteInvoice', { id: r.id }, t('deleted')).then(load, function () {}); });
    }
    function toggleCancel(r) {
      var c = r.status !== 'cancelled';
      (c ? confirmBox(t('confirmCancel')) : Promise.resolve(true)).then(function (ok) { if (ok) run('setInvoiceCancelled', { id: r.id, cancelled: c }, t('saved')).then(load, function () {}); });
    }

    // ----- önizleme -----
    // opts: { tag: rozet metni, onChange(template, lang): düzenleyiciye geri yazar, extra: ek alt düğmeler (function(m) → [düğme]), cfg: ayarlar yerine kullanılacak }
    // v1.63: çıktı akışı — 1) dil  2) önizle ve düzelt (ürün adları olduğu gibi / çevrilmiş)  3) PDF
    function openPreview(inv, opts) {
      opts = opts || {};
      var pvKey = (inv.id || opts.onChange) ? invoicePreviewKey(inv) : '';
      (opts.cfg ? Promise.resolve(opts.cfg) : CFG ? Promise.resolve(CFG) : loadCfg()).then(function (cfg) {
        // v1.64: önizleme durumu fatura başına kalıcı (settings `invoice_pv_<no>`, eşitlenir):
        //   ed {tr|en|ar: [{o: orijinal metin, i: aynı metnin kaçıncısı, n: yeni metin}]}, cur (çıktı para birimi), rates {TRY, SYP} (kullanılan kur, 1 USD =),
        //   fxc (kur satırında gösterilecek birimler), lang / tpl (yalnız kayıtlı faturanın listeden önizlemesinde)
        return Promise.all([loadInvoicePreview(pvKey), opts.sampleCurrentRates ? Promise.resolve({ USD: 1 }) : loadRates()]).then(function (r0) {
          if (alive) start(cfg, r0[0], r0[1]);
        });
      }).catch(function (error) { if (alive) toast(errText(error) || String(error.message || error), 'error'); });
      function start(cfg, pvs, dbRates) {
        if (!pvs.ed || typeof pvs.ed !== 'object') pvs.ed = {};
        var cur = Object.assign({}, inv);
        if (!opts.onChange && inv.id) cur = invoiceOutput(inv, cfg, pvs);
        if (!DOC[cur.lang]) cur.lang = lang();
        var orig = inv.currency_code;
        var invoiceFxDay = jparse((jparse(inv.meta, {}) || {}).fx_day, null);
        var pinnedRates = invoiceFxDay && invoiceDay(invoiceFxDay.date) && invoiceRateMap(invoiceFxDay.rates);
        var host = el('div', { class: 'fat-pv-host', style: 'width:210mm' });
        var sr = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
        var revBtn = el('button', { type: 'button', class: 'btn small fat-pv-rev', style: 'display:none', text: '↺ ' + t('pvRevertOne') });
        var pv = el('div', { class: 'fat-pv' }, [host, revBtn]);
        var zoom = 'fit', editing = false;
        var names = pvNamesPref(), tr = { lg: '', map: null, src: '', busy: false };
        var savePv = function () {
          if (!pvKey) return Promise.resolve();
          return sset(pvKey, JSON.stringify(pvs)).catch(function (e) { toast(String(e && e.message || e), 'error'); });
        };
        // ---- kurlar / para birimi çevirisi ----
        var rateOf = function (c) {
          if (c === 'USD') return 1;
          if (pinnedRates) return num(pinnedRates[c]);
          var m = pvs.rates && num(pvs.rates[c]) > 0 ? num(pvs.rates[c]) : num(dbRates[c]);
          return m > 0 ? m : 0;
        };
        var outCur = function () { return pvs.cur && CUR.indexOf(pvs.cur) >= 0 && pvs.cur !== orig && rateOf(pvs.cur) > 0 && rateOf(orig) > 0 ? pvs.cur : orig; };
        var fxList = function () { return Array.isArray(pvs.fxc) ? pvs.fxc : ['TRY', 'SYP']; };
        var fxLine = function (lg) {
          var a = fxList().filter(function (c) { return c !== 'USD' && rateOf(c) > 0; });
          return a.length ? a.map(function (c) { return '1 USD = ' + fmt(rateOf(c), c === 'SYP' ? 'SYP' : 'X', lg) + ' ' + c; }).join(' · ') : null;
        };
        var snap = function () { if (!pvs.rates) pvs.rates = { TRY: num(dbRates.TRY) || 0, SYP: num(dbRates.SYP) || 0 }; };
        var view = function () {
          var its = jparse(cur.items, []); if (!Array.isArray(its)) its = [];
          var o = Object.assign({}, cur);
          if (names === 'tr' && tr.map && tr.lg === cur.lang) {
            its = its.map(function (it) {
              var x = Object.assign({}, it); x._n0 = it.name;
              var sn = String(it.name || '');
              if (tr.map[sn] != null) x.name = tr.user && tr.user[sn] ? tr.map[sn] : stdName(sn, tr.map[sn]);
              if (it.unit) x.unit = unitTr(it.unit, cur.lang);
              return x;
            });
          }
          var oc = outCur();
          if (oc !== orig) {
            var k = rateOf(oc) / rateOf(orig), p4 = function (n) { return Math.round(n * 1e4) / 1e4; };
            its = its.map(function (it) { var x = Object.assign({}, it); x.price = p4(num(it.price) * k); return x; });
            var noVat = !hasVat(cur.template), perLine = !noVat && its.some(function (it) { return it.vat != null && it.vat !== ''; });
            var tt = calcTotals(its, num(cur.discount) * k, noVat ? 0 : cur.tax_rate, oc, perLine);
            var convertedMeta = jparse(cur.meta, {}) || {};
            var rounding = rnd(num(convertedMeta.target_rounding) * k, oc);
            if (convertedMeta.target_rounding) { convertedMeta.target_rounding = String(rounding); o.meta = JSON.stringify(convertedMeta); }
            o.currency_code = oc; o.subtotal = tt.subtotal; o.discount = tt.discount; o.tax = tt.tax; o.total = rnd(tt.total + rounding, oc);
            o.paid = Math.min(o.total, rnd(num(cur.paid) * k, oc));
          }
          o.items = JSON.stringify(its);
          var fl = fxLine(cur.lang);
          if (fl) o._fx = fl;
          return o;
        };
        // ---- kalıcı düzeltmeler ----
        var ED = { lg: '', recs: [], seen: {} };
        var ekey = function (o, i) { return o + '\u0001' + i; };
        var invEl = function () { return sr.querySelector && sr.querySelector('.inv'); };
        var textNodes = function (root) {
          var w = document.createTreeWalker(root, 4, null), a = [], n;
          while ((n = w.nextNode())) { var p = n.parentNode; if (p && /^(STYLE|SCRIPT|svg|SVG)$/.test(p.nodeName)) continue; if (p && p.closest && p.closest('svg')) continue; if (!String(n.nodeValue).trim()) continue; a.push(n); }
          return a;
        };
        var edList = function () { return Array.isArray(pvs.ed[ED.lg]) ? pvs.ed[ED.lg] : []; };
        var markOf = function (n) { var p = n.parentNode; return p && p.nodeType === 1 ? p : null; };
        var EMPTY = '\u0002';
        var cellOf = function (el, root) { while (el && el !== root) { if (/^(TD|TH)$/.test(el.nodeName) || (el.classList && (el.classList.contains('box') || el.classList.contains('wd') || el.classList.contains('sg')))) return el; el = el.parentNode; } return null; };
        // yeni metin düğümünün sahibi: aynı hücredeki (yoksa aynı öğedeki) kayıt; önce silinmiş düğümün kaydı, sonra öndeki, sonra ilk
        var ownerRec = function (n, root) {
          var p = markOf(n); if (!p) return null;
          var c = cellOf(p, root);
          var cand = ED.recs.filter(function (r) { return c ? r.c === c : r.p === p; });
          if (!cand.length) return null;
          var gone = cand.filter(function (r) { return !r.n.isConnected; });
          if (gone.length) return gone[0];
          var prev = cand.filter(function (r) { return r.n.compareDocumentPosition(n) & 4; });
          return prev.length ? prev[prev.length - 1] : cand[0];
        };
        // eski düzeltme kayıtlarındaki «yapışma» bozulması: {o:'1', n:'1Fiber …'} + {o:'Fiber …', n:''} → yalnız {o:'Fiber …', n:'Fiber …'(düzeltilmiş)}
        var repairEd = function (list, texts, force) {
          if (!Array.isArray(list) || !list.length) return null;
          var K = function (v) { return String(v || '').toLocaleUpperCase('tr').replace(/[^0-9A-Za-zÇĞİÖŞÜÂÎÛ؀-ۿ]/g, ''); };
          var its = jparse(cur.items, []); if (!Array.isArray(its)) its = [];
          var known = (texts || []).concat(its.map(function (it) { return String(it && it.name || ''); })).concat(tr.map ? Object.keys(tr.map).map(function (k) { return tr.map[k]; }) : [])
            .map(K).filter(function (v) { return v.length >= 4; });
          var out = list.slice(), changed = false;
          for (var a = 0; a < out.length; a++) {
            var e = out[a]; if (!e || e.o === EMPTY) continue;
            var o = String(e.o == null ? '' : e.o), nv = String(e.n == null ? '' : e.n);
            if (!o.trim() || nv.length <= o.length || nv.indexOf(o) !== 0) continue;
            var rest = nv.slice(o.length), kr = K(rest); if (kr.length < 4) continue;
            var j = -1; for (var b = a + 1; b < out.length; b++) if (out[b] && out[b].o !== EMPTY && !String(out[b].n || '').trim() && String(out[b].o || '').trim()) { j = b; break; }
            var isText = known.some(function (k2) { return k2 === kr; });
            // «Şekli düzelt»: sıra no hücresine yapışmış yazı her durumda geri alınır
            if (j < 0 && !isText && !(force && /^\d{1,3}$/.test(o.trim()))) continue;
            if (j >= 0) { var r0 = rest.replace(/^\s+/, ''); out[j] = { o: out[j].o, i: out[j].i, n: r0 }; if (r0 === out[j].o) out.splice(j, 1); }
            out.splice(a, 1); a--; changed = true;
          }
          return changed ? out : null;
        };
        // ekrandaki metinleri kayıtla karşılaştırır → pvs.ed[dil] (bu şablonda görünmeyen eski düzeltmeler korunur)
        var collect = function () {
          var x = invEl(); if (!x || !ED.lg || !x.isConnected) return false;
          var map = new Map(); ED.recs.forEach(function (r) { r.extra = ''; map.set(r.n, r); });
          // v1.75.1: düzenleyicinin yeni yarattığı metin düğümü yalnız KENDİ hücresindeki kayda eklenir (eskiden bir önceki hücreye — «#» ya da
          // «Stok kodu» — yapışıyor, ürün adı hücresi boşalıyordu)
          textNodes(x).forEach(function (n) { if (map.has(n)) return; var r = ownerRec(n, x); if (r) r.extra += n.nodeValue; });
          var out = [];
          ED.recs.forEach(function (r) {
            var v = (r.n.isConnected ? r.n.nodeValue : '') + r.extra, m = markOf(r.n) || r.p, o0 = r.o === EMPTY ? '' : r.o;
            if (v !== o0) { out.push({ o: r.o, i: r.i, n: v }); if (m) m.setAttribute('data-fe', '1'); }
            else if (m && m.getAttribute('data-fe')) { var still = ED.recs.some(function (q2) { return q2 !== r && markOf(q2.n) === m && (q2.n.nodeValue + (q2.extra || '')) !== (q2.o === EMPTY ? '' : q2.o); }); if (!still) m.removeAttribute('data-fe'); }
          });
          var keep = edList().filter(function (e) { return !ED.seen[ekey(e.o, e.i)]; });
          var before = JSON.stringify(edList());
          pvs.ed[ED.lg] = keep.concat(out);
          drawEd();
          return before !== JSON.stringify(pvs.ed[ED.lg]);
        };
        var applyEdits = function () {
          var x = invEl(); ED.recs = []; ED.seen = {}; ED.lg = cur.lang;
          if (!x) return;
          var occ = {}, ed = {}, nodes = textNodes(x);
          // v1.75.1: eski sürümün bozduğu düzeltmeler onarılır (ad bir önceki hücreye yapışmış, kendi hücresi boşalmış)
          var fixed = repairEd(edList(), nodes.map(function (n) { return n.nodeValue; }));
          if (fixed) { pvs.ed[cur.lang] = fixed; setTimeout(savePv, 0); }
          edList().forEach(function (e) { ed[ekey(e.o, e.i)] = e.n; });
          nodes.forEach(function (n) {
            var o = n.nodeValue, i = occ[o] = (occ[o] || 0) + 1, k = ekey(o, i), p = markOf(n);
            ED.recs.push({ n: n, o: o, i: i, extra: '', p: p, c: cellOf(p, x) }); ED.seen[k] = 1;
            if (ed[k] != null) { n.nodeValue = ed[k]; if (p) p.setAttribute('data-fe', '1'); }
          });
          // boş tablo hücreleri de düzeltilebilir: içlerine boş metin düğümü konur, anahtar EMPTY + sıra
          Array.prototype.forEach.call(x.querySelectorAll('table td, table th'), function (td) {
            if (String(td.textContent || '').trim() || td.querySelector('img,svg')) return;
            var n = document.createTextNode(''); td.appendChild(n);
            var i = occ[EMPTY] = (occ[EMPTY] || 0) + 1, k = ekey(EMPTY, i);
            ED.recs.push({ n: n, o: EMPTY, i: i, extra: '', p: td, c: td }); ED.seen[k] = 1;
            if (ed[k] != null) { n.nodeValue = ed[k]; td.setAttribute('data-fe', '1'); }
          });
          drawEd();
        };
        // her değişiklikte hemen toplanır (pencere kapanınca düğümler kopar), kayıt 600 ms sonra
        var learn = function () {
          if (names !== 'tr' || !tr.map || tr.lg !== ED.lg || !ED.lg) return;
          var rev = {};
          Object.keys(tr.map).forEach(function (src) { var shown = tr.user && tr.user[src] ? tr.map[src] : stdName(src, tr.map[src]); rev[String(shown).trim()] = src; });
          var add = {};
          edList().forEach(function (e) { var src = rev[String(e.o).trim()], v = String(e.n || '').replace(/\s+/g, ' ').trim(); if (src != null && v && v !== String(e.o).trim()) add[src] = v; });
          if (!Object.keys(add).length) return;
          var lg = ED.lg;
          nameUser().then(function (u) { u[lg] = Object.assign(u[lg] || {}, add); return nameUser(u); });
        };
        var saveTimer = 0, dirty = false;
        var queueSave = function () {
          if (collect()) dirty = true;
          clearTimeout(saveTimer);
          saveTimer = setTimeout(function () { if (dirty) { dirty = false; savePv(); learn(); } }, 600);
        };
        var flush = function () { clearTimeout(saveTimer); if (collect()) dirty = true; if (dirty) { dirty = false; learn(); return savePv(); } return Promise.resolve(); };
        var edInfo = el('span', { class: 'fat-pv-nm' });
        var edAll = el('button', { type: 'button', class: 'btn small', text: '↺ ' + t('pvRevertAll'), onclick: function () {
          confirmBox(t('pvRevertAllQ')).then(function (ok) {
            if (!ok) return;
            clearTimeout(saveTimer); pvs.ed[cur.lang] = []; ED.recs = []; savePv(); render(); toast(t('pvReverted'));
          });
        } });
        var shapeBtn = el('button', { type: 'button', class: 'btn small', text: '📐 ' + t('pvShape'), title: t('pvShapeHint'), onclick: function () {
          clearTimeout(saveTimer); if (ED.recs.length) collect();
          var n0 = 0, texts = ED.recs.map(function (r) { return r.o; });
          Object.keys(pvs.ed || {}).forEach(function (lg) {
            var l = pvs.ed[lg]; if (!Array.isArray(l)) return;
            var f = repairEd(l, lg === cur.lang ? texts : [], true);
            if (f) { n0 += Math.max(1, l.length - f.length); pvs.ed[lg] = f; }
          });
          var p0 = n0 ? savePv() : Promise.resolve();
          render();
          Promise.resolve(p0).then(function () { toast(n0 ? t('pvShapeDone', { n: n0 }) : t('pvShapeOk')); });
        } });
        function drawEd() {
          var n = Array.isArray(pvs.ed[cur.lang]) ? pvs.ed[cur.lang].length : 0;
          edInfo.textContent = n ? '✎ ' + t('pvEdits', { n: n }) : '';
          edAll.style.display = n ? '' : 'none';
        }
        // tek alanı geri al: işaretli öğeye tıklayınca ↺ düğmesi çıkar
        var revTarget = null;
        var hideRev = function () { revBtn.style.display = 'none'; revTarget = null; };
        sr.addEventListener && sr.addEventListener('click', function (e) {
          var tg = e.target && e.target.closest ? e.target.closest('[data-fe]') : null;
          if (!tg) { hideRev(); return; }
          revTarget = tg;
          var a = tg.getBoundingClientRect(), b = pv.getBoundingClientRect();
          revBtn.style.display = '';
          revBtn.style.top = Math.max(0, a.top - b.top + pv.scrollTop - 30) + 'px';
          revBtn.style.left = Math.max(0, a.left - b.left + pv.scrollLeft) + 'px';
        });
        revBtn.onmousedown = function (e) { e.preventDefault(); };
        revBtn.onclick = function () {
          var tg = revTarget; if (!tg) return;
          ED.recs.forEach(function (r) { if (tg.contains(r.n) || markOf(r.n) === tg) { if (!r.n.isConnected) tg.appendChild(r.n); r.n.nodeValue = r.o === EMPTY ? '' : r.o; } });
          var tracked = new Set(ED.recs.map(function (r) { return r.n; }));
          textNodes(tg).forEach(function (n) { if (!tracked.has(n)) n.parentNode.removeChild(n); });
          tg.removeAttribute('data-fe'); hideRev();
          clearTimeout(saveTimer); collect(); savePv(); toast(t('pvReverted'));
        };
        var render = function () {
          if (ED.recs.length) collect();
          var h = invoiceHtml(view(), cfg, false, pvs.summaryRows);
          sr.innerHTML = '<style>' + h.css.replace(/@page[^{]*\{[^}]*\}/g, '') + '.inv{box-shadow:0 6px 30px rgba(0,0,0,.35)}.inv[contenteditable] *:hover{outline:1px dashed #38bdf8aa}.inv[contenteditable]:focus{outline:none}' +
            '[data-fe]{cursor:pointer}</style>' + h.body;
          hideRev();
          applyEdits();
          setEdit(editing);
          fitTable();
          setTimeout(fit, 0);
        };
        // v1.75.1: düzeltmeden sonra da tablo sayfadan taşmaz — taşan hücre varsa yazı kademeli küçülür (en çok %30), yine sığmazsa her hücre satır kırar.
        // Satır içi stil önizleme gövdesiyle birlikte PDF'e aynen girer.
        var fitTable = function () {
          var x = invEl(); if (!x) return;
          Array.prototype.forEach.call(x.querySelectorAll('table.it'), function (tb) {
            tb.style.fontSize = ''; tb.classList.remove('wrapall');
            var bad = function () {
              if (tb.scrollWidth > tb.clientWidth + 1) return true;
              var r = tb.getBoundingClientRect(), b = x.getBoundingClientRect();
              if (r.right > b.right + 1 || r.left < b.left - 1) return true;
              var cs = tb.querySelectorAll('td,th');
              for (var i = 0; i < cs.length; i++) if (cs[i].scrollWidth > cs[i].clientWidth + 1) return true;
              return false;
            };
            if (!bad()) return;
            var base = parseFloat(getComputedStyle(tb).fontSize) || 12, size = base;
            while (bad() && size > base * 0.7) { size -= base * 0.04; tb.style.fontSize = size.toFixed(2) + 'px'; }
            if (bad()) tb.classList.add('wrapall');
          });
        };
        var fitTimer = 0;
        var fit = function () {
          var full = host.offsetWidth || 794, hh = Math.max(1123, (invEl() ? invEl().offsetHeight : 1123));
          var k = zoom === 'fit' ? Math.min(1, (pv.clientWidth - 28) / full) : 1;
          host.style.transform = 'scale(' + k + ')'; host.style.height = (hh * k) + 'px'; host.style.marginBottom = '0';
        };
        var keepState = function () { if (!opts.onChange && inv.id) { pvs.lang = cur.lang; pvs.tpl = cur.template; savePv(); } };
        var changed = function () { if (opts.onChange) opts.onChange(cur.template, cur.lang); keepState(); };
        // 1) dil
        var lgBox = el('div', { class: 'fat-seg fat-pv-lg' });
        var drawLg = function () {
          lgBox.innerHTML = '';
          [['tr', 'Türkçe'], ['en', 'English'], ['ar', 'العربية']].forEach(function (x) {
            lgBox.appendChild(el('button', { type: 'button', class: cur.lang === x[0] ? 'on' : '', dir: x[0] === 'ar' ? 'rtl' : 'ltr', text: x[1], onclick: function () {
              if (cur.lang === x[0]) return; if (ED.recs.length) collect(); ED.recs = []; cur.lang = x[0]; drawLg(); changed(); ensureNames().then(render); render();
            } }));
          });
        };
        // ürün adları
        var nmBox = el('div', { class: 'fat-seg' });
        var nmInfo = el('span', { class: 'fat-pv-nm' });
        var drawNm = function () {
          nmBox.innerHTML = '';
          [['keep', t('pvNamesKeep')], ['tr', t('pvNamesTr')]].forEach(function (x) {
            nmBox.appendChild(el('button', { type: 'button', class: names === x[0] ? 'on' : '', text: x[1], onclick: function () {
              if (names === x[0]) return; names = x[0]; pvNamesPref(names); drawNm(); ensureNames().then(render); render();
            } }));
          });
          if (names === 'tr') {
            var kc = el('label', { class: 'fat-pv-kc', title: t('pvKeepCodesHint'), style: 'display:inline-flex;align-items:center;gap:4px;margin-inline-start:8px;font-size:12px;cursor:pointer' });
            var cb = el('input', { type: 'checkbox' }); cb.checked = keepCodesPref();
            cb.onchange = function () { keepCodesPref(cb.checked); render(); };
            kc.appendChild(cb); kc.appendChild(document.createTextNode(t('pvKeepCodes'))); nmBox.appendChild(kc);
          }
          nmInfo.className = 'fat-pv-nm' + (tr.busy ? ' busy' : '');
          nmInfo.textContent = names !== 'tr' ? '' : tr.busy ? '⏳ ' + t('pvNamesBusy') : tr.lg === cur.lang && tr.src ? (tr.src === 'ai' ? '✓ ' + t('pvNamesAi') : tr.src === 'same' ? t('pvNamesSame') : (tr.pending ? '⌁ ' + t('pvNamesWait') : '⚠ ' + t('pvNamesOffline')) + (tr.left && tr.left.length ? ' — ' + t('pvNamesLeft') + ': ' + tr.left.slice(0, 12).join(', ') : '')) : '';
          if (names === 'tr' && !tr.busy && tr.lg === cur.lang && tr.abbr && tr.abbr.length)
            nmInfo.textContent += (nmInfo.textContent ? ' · ' : '') + '⚠ ' + t('pvAbbr') + ': ' + tr.abbr.map(function (a) { return a.k + ' = ' + a.tr; }).join(', ') + ' — ' + t('pvAbbrHint');
        };
        var ensureNames = function () {
          if (names !== 'tr' || (tr.lg === cur.lang && tr.map)) { drawNm(); return Promise.resolve(); }
          var its = jparse(cur.items, []); if (!Array.isArray(its)) its = [];
          var list = its.map(function (it) { return String(it.name || ''); }).filter(Boolean);
          var lg = cur.lang;
          tr.busy = true; drawNm();
          return translateNames(list, lg, function (r2) {
            // geç gelen yapay zekâ çevirisi: dil ve seçim aynıysa önizleme güncellenir
            if (cur.lang !== lg || names !== 'tr') return;
            tr = { lg: lg, map: r2.map, src: r2.src, busy: false, user: r2.user || {}, abbr: abbrOf(list) }; drawNm(); render(); toast(t('pvNamesLate'));
          }).then(function (r) {
            if (cur.lang !== lg) return;
            tr = { lg: lg, map: r.map, src: r.src, busy: false, pending: r.pending, left: r.left || [], user: r.user || {}, abbr: abbrOf(list) }; drawNm();
          }, function () { tr.busy = false; drawNm(); });
        };
        // 3) düzelt
        var edBtn = el('button', { type: 'button', class: 'btn small' });
        var setEdit = function (on) {
          editing = on;
          var x = invEl();
          if (x) { if (on) { x.setAttribute('contenteditable', 'true'); x.setAttribute('spellcheck', 'false'); } else x.removeAttribute('contenteditable'); }
          edBtn.className = 'btn small' + (on ? ' primary' : '');
          edBtn.textContent = on ? '✓ ' + t('pvEditOff') : '✎ ' + t('pvEditOn');
        };
        edBtn.onclick = function () { setEdit(!editing); if (editing) { var x = invEl(); if (x) try { x.focus(); } catch (e) {} } else flush().then(function () { if ((pvs.ed[cur.lang] || []).length) toast(t('pvSavedEd')); }); };
        if (sr.addEventListener) {
          sr.addEventListener('input', queueSave);
          sr.addEventListener('input', function () { clearTimeout(fitTimer); fitTimer = setTimeout(fitTable, 120); });
          // satır sonu eklenmez (alanlar tek satır; kayıt metin düğümleriyle eşleşir), yapıştırma düz metin
          sr.addEventListener('keydown', function (e) { if (editing && e.key === 'Enter') e.preventDefault(); });
          sr.addEventListener('paste', function (e) {
            if (!editing) return; e.preventDefault();
            var tx = (e.clipboardData && e.clipboardData.getData('text/plain') || '').replace(/\s*\n\s*/g, ' ');
            try { document.execCommand('insertText', false, tx); } catch (er) {}
          });
        }
        var tplSel = el('select', { onchange: function (e) { cur.template = [e.target.value].concat(tplFlagList(cur.template)).join('|'); render(); changed(); } },
          TEMPLATES.map(function (x) { return opt(x, t('tpl' + x.charAt(0).toUpperCase() + x.slice(1)), tplOf(cur.template) === x); }));
        var sgCb = el('input', { type: 'checkbox', onchange: function (e) { cur.template = withSign(cur.template, e.target.checked); render(); changed(); } });
        sgCb.checked = hasSign(cur.template);
        var sdCb = el('input', { type: 'checkbox', onchange: function (e) { cur.template = withStatus(cur.template, e.target.checked); render(); changed(); } });
        sdCb.checked = hasStatus(cur.template);
        var pvFlag = function (f) { var x = el('input', { type: 'checkbox', onchange: function (e) { cur.template = withFlag(cur.template, f, e.target.checked); render(); changed(); } }); x.checked = hasFlagOn(cur.template, f); return x; };
        var pvLay = cfg.layout || {};
        // döviz kuru satırı (varsayılan kapalı) + hangi birimler
        var fxCs = el('span', { class: 'fat-pv-fxcs' });
        var fxCb = el('input', { type: 'checkbox', onchange: function (e) { cur.template = withFx(cur.template, e.target.checked); if (e.target.checked) { snap(); savePv(); } drawFxCs(); render(); changed(); } });
        fxCb.checked = hasFx(cur.template, cfg);
        function drawFxCs() {
          fxCs.innerHTML = ''; fxCs.style.display = hasFx(cur.template, cfg) ? '' : 'none';
          ['TRY', 'SYP'].forEach(function (c) {
            var x = el('input', { type: 'checkbox', onchange: function (e) {
              var l = fxList().filter(function (z) { return z !== c; }); if (e.target.checked) l.push(c);
              pvs.fxc = ['TRY', 'SYP'].filter(function (z) { return l.indexOf(z) >= 0; }); savePv(); render();
            } });
            x.checked = fxList().indexOf(c) >= 0;
            fxCs.appendChild(el('label', { class: 'check' }, [x, el('span', { text: c })]));
          });
        }
        // para birimini çevir (yalnız çıktı)
        var curBox = el('div', { class: 'fat-seg' });
        var rateIn = {}, rateMsg = el('span', { class: 'fat-pv-nm' });
        var curNote = el('div', { class: 'field-hint', style: 'margin:0' });
        function drawCur() {
          curBox.innerHTML = '';
          var oc = outCur();
          CUR.forEach(function (c) {
            curBox.appendChild(el('button', { type: 'button', class: oc === c ? 'on' : '', text: c + (c === orig ? ' (' + t('pvCurOrig') + ')' : ''), onclick: function () {
              if (c !== orig && rateOf(c) <= 0) { rateMsg.textContent = '⚠ ' + t('pvRatesMissing', { c: c }); return; }
              if (c !== orig && rateOf(orig) <= 0) { rateMsg.textContent = '⚠ ' + t('pvRatesMissing', { c: orig }); return; }
              if (ED.recs.length) collect();
              snap(); pvs.cur = c === orig ? '' : c; savePv(); drawCur(); render();
            } }));
          });
          ['TRY', 'SYP'].forEach(function (c) { if (rateIn[c] && document.activeElement !== rateIn[c]) rateIn[c].value = rateOf(c) > 0 ? String(rateOf(c)) : ''; });
          curNote.textContent = oc !== orig ? t('pvCurNote', { c: orig }) : '';
        }
        ['TRY', 'SYP'].forEach(function (c) {
          rateIn[c] = el('input', { type: 'text', inputmode: 'decimal', dir: 'ltr', style: 'width:96px', readOnly: !!pinnedRates, onchange: function (e) {
            var v = num(e.target.value); if (!(v > 0)) { drawCur(); return; }
            snap(); pvs.rates[c] = v; savePv(); drawCur(); render();
          } });
        });
        var rateBtn = el('button', { type: 'button', class: 'btn small', text: '↻ ' + t('pvRatesRefresh'), onclick: function () {
          var api = F().rates && F().rates.fetchOnline;
          rateBtn.disabled = true; rateMsg.textContent = '⏳ ' + t('pvRatesBusy');
          (api ? Promise.race([Promise.resolve().then(api), new Promise(function (res) { setTimeout(function () { res(null); }, 9000); })]) : Promise.resolve(null))
            .then(function (r) { return !!(r && r.ok); }, function () { return false; })
            .then(function (online) {
              return loadRates().then(function (m) {
                dbRates = m; pvs.rates = { TRY: num(m.TRY) || 0, SYP: num(m.SYP) || 0 };
                rateBtn.disabled = false; rateMsg.textContent = online ? '✓ ' + t('pvRatesOnline') : '⚠ ' + t('pvRatesOffline');
                savePv(); drawCur(); render();
              });
            });
        } });
        var zb = el('button', { type: 'button', class: 'btn small', text: t('zoomFull'), onclick: function () { zoom = zoom === 'fit' ? 'full' : 'fit'; zb.textContent = zoom === 'fit' ? t('zoomFull') : t('zoomFit'); fit(); } });
        var steps = el('div', { class: 'fat-pv-steps' }, [
          el('div', { class: 'fat-pv-st' }, [el('span', { class: 'n', text: '1' }), el('b', { text: t('pvStepLang') }), lgBox]),
          el('div', { class: 'fat-pv-st' }, [el('span', { class: 'n', text: '2' }), el('b', { text: t('pvStepNames') }), nmBox, nmInfo]),
          el('div', { class: 'fat-pv-st' }, [el('span', { class: 'n', text: '3' }), el('b', { text: t('pvStepEdit') }), edBtn, shapeBtn, edInfo, edAll, el('span', { class: 'field-hint', text: t('pvEditHint') })])
        ]);
        var bar = el('div', { class: 'fat-pv-bar' }, [
          el('span', { class: 'field-label', text: t('template') }), tplSel,
          el('label', { class: 'check fat-pv-sg' }, [sgCb, el('span', { text: t('signOn') })]),
          el('label', { class: 'check fat-pv-sg' }, [sdCb, el('span', { text: t('statusOn') })]),
          pvLay.qr !== false ? el('label', { class: 'check fat-pv-sg' }, [pvFlag('nq'), el('span', { text: t('codeQr') })]) : null,
          pvLay.barcode !== false ? el('label', { class: 'check fat-pv-sg' }, [pvFlag('nb'), el('span', { text: t('codeBc') })]) : null,
          el('label', { class: 'check fat-pv-sg' }, [fxCb, el('span', { text: t('pvFx') })]), fxCs,
          el('span', { class: 'sp' }), opts.tag ? el('span', { class: 'fat-pv-tag', text: opts.tag }) : null, zb
        ]);
        var curBar = el('div', { class: 'fat-pv-bar fat-pv-cur' }, [
          el('span', { class: 'field-label', text: t('pvCur') }), curBox,
          el('span', { class: 'field-label', text: t('pvRates') }),
          el('label', { class: 'fat-pv-rate' }, [el('span', { text: 'TRY' }), rateIn.TRY]), el('label', { class: 'fat-pv-rate' }, [el('span', { text: 'SYP' }), rateIn.SYP]),
          pinnedRates ? el('span', { class: 'muted small', text: t('fxRatesFor', { d: dmy(invoiceFxDay.date) }) }) : rateBtn, rateMsg, curNote
        ]);
        var sumUI = SUMMARY_UI[lang()] || SUMMARY_UI.tr;
        var sumOptions = el('div', { class: 'fat-chks' });
        var sumReset = el('button', { type: 'button', class: 'btn small', text: sumUI.reset, onclick: function () {
          delete pvs.summaryRows;
          drawSummary();
          render();
          savePv();
        } });
        function drawSummary() {
          sumOptions.replaceChildren(summaryControls(cfg, pvs.summaryRows, function (key, checked) {
            pvs.summaryRows = Object.assign({}, pvs.summaryRows, { [key]: checked });
            sumReset.hidden = false;
            render();
            savePv();
          }));
          sumReset.hidden = !pvs.summaryRows;
        }
        var sumPanel = el('details', { class: 'fat-pv-summary' }, [
          el('summary', { text: sumUI.title }),
          el('div', { class: 'field-hint', text: sumUI.hint }), sumOptions, sumReset
        ]);
        drawSummary();
        // PDF: önizlemedeki (düzeltilmiş) gövde aynen PDF'e girer
        var pdfHtml = function () {
          var full = invoiceHtml(view(), cfg, true, pvs.summaryRows);
          var x = invEl();
          if (!x) return full;
          var c2 = x.cloneNode(true); c2.removeAttribute('contenteditable'); c2.removeAttribute('spellcheck');
          Array.prototype.forEach.call(c2.querySelectorAll('[data-fe]'), function (z) { z.removeAttribute('data-fe'); });
          return full.replace(/<body>[\s\S]*<\/body>/, function () { return '<body>' + c2.outerHTML + '</body>'; });
        };
        // dil denetimi: Türkçe / İngilizce çıktıda Arapça harf kalmışsa uyarır (müşteri adı gibi girilen yazılara dokunulmaz)
        var langCheck = function () {
          var x = invEl(); if (!x || cur.lang === 'ar') return;
          var m = String(x.textContent || '').match(/[؀-ۿ][؀-ۿ\s]{0,30}/);
          if (m) toast(t('pvLangWarn', { x: m[0].trim() }), 'error');
        };
        var foot = [el('button', { type: 'button', class: 'btn', text: t('close'), onclick: function () { flush(); m.close(); } })];
        var m;
        if (inv.id && !opts.extra && inv.status !== 'cancelled') foot.push(el('button', { type: 'button', class: 'btn', text: t('payments'), onclick: function () { flush(); m.close(); openPay(inv); } }));
        if (opts.extra) foot = foot.concat(opts.extra(function () { flush(); return m; }, cur));
        else foot.push(el('button', { type: 'button', class: 'btn primary', text: '⬇ ' + t('pvPdf'), onclick: function (e) {
          var b = e.target; b.disabled = true;
          flush(); langCheck();
          savePdfHtml(cur, pdfHtml()).then(function (x) { b.disabled = false; if (x !== null && x !== undefined && x !== false) toast(t('pdfSaved') + (typeof x === 'string' ? ': ' + x.split(/[\\/]/).pop() : '')); }, function (er) { b.disabled = false; toast(String(er && er.message || er), 'error'); });
        } }));
        m = modal(t('previewTitle') + (cur.number ? ' · ' + cur.number : ''), [steps, bar, curBar, sumPanel, pv], foot, 'xwide');
        var onRs = function () { if (!pv.isConnected) { window.removeEventListener('resize', onRs); flush(); return; } fit(); };
        window.addEventListener('resize', onRs);
        // pencere ✕ / Esc ile kapanırsa da bekleyen düzeltme kaydedilir
        var mo = new MutationObserver(function () { if (!pv.isConnected) { mo.disconnect(); flush(); } });
        mo.observe(document.body, { childList: true });
        drawLg(); drawNm(); drawFxCs(); drawCur(); render();
        ensureNames().then(function () { if (names === 'tr') render(); });
        window.__falconPv = { collect: collect, flush: flush, state: pvs, key: pvKey };
      }
    }
    // son kayıtlı kurlar (1 USD = rate birim)
    function loadRates() {
      return q('SELECT currency_code AS c, rate FROM exchange_rates r WHERE id = (SELECT MAX(id) FROM exchange_rates WHERE currency_code = r.currency_code)').then(function (rows) {
        var m = { USD: 1 }; rows.forEach(function (x) { if (CUR.indexOf(x.c) >= 0 && x.c !== 'USD' && x.rate > 0) m[x.c] = x.rate; }); return m;
      }).catch(function () { return { USD: 1 }; });
    }
    // Ayarlardaki şirket bilgileriyle örnek fatura
    function sampleInv(cfg, d) {
      var c = CUR.indexOf(d.currency) >= 0 ? d.currency : 'USD', pl = perLineVat(cfg), tr = num(d.tax_rate);
      var items = [{ name: t('previewSampleItem1'), code: 'HZM.001', depot: 'D1', qty: 1, unit: t('unitPcs'), price: c === 'SYP' ? 1500000 : c === 'TRY' ? 25000 : 750 },
        { name: t('previewSampleItem2'), code: 'EGT.002', depot: 'D1', qty: 4, unit: t('unitHour'), price: c === 'SYP' ? 200000 : c === 'TRY' ? 3000 : 90 }];
      if (pl) items.forEach(function (it) { it.vat = tr; });
      var tt = calcTotals(items, 0, tr, c, pl);
      return { number: (cfg.prefix || 'FAL') + '-' + today().slice(0, 4) + '-0001', date: today(), due_date: today(), customer_name: t('previewSampleCust'),
        customer_phone: '+90 555 000 00 00', customer_address: 'Örnek Mah. 1. Cad. No: 5', customer_tax: '1234567890', currency_code: c, items: JSON.stringify(items), subtotal: tt.subtotal, discount: 0, tax_rate: pl ? 0 : tr, tax: tt.tax,
        total: tt.total, paid: rnd(tt.total / 2, c), status: 'partial', template: d.template || 'falcon', lang: d.lang || lang(), note: '',
        meta: JSON.stringify({ scenario: d.scenario || 'TEMELFATURA', inv_type: d.inv_type || 'SATIS', customization: d.customization || 'TR1.2', issue_time: nowTime(), 'c.tax_office': 'Örnek V.D.', 'c.city': 'İSTANBUL' }) };
    }

    // ----- tahsilat -----
    // v1.65: iki giriş yolu — «Sham Cash (dekont)»: PDF / görsel dekont okunur (önce yapay zeka, çevrimdışı OCR teyidi), alanlar dolar;
    // «Elle giriş»: alanlar elle, dekont isteğe bağlı eklenir. İki yolda da kayıt kasaya, faturanın ödeme durumuna işlenir ve dekont
    // kasa hareketine ek olarak (receipts) saklanır. Aynı işlem numarası ikinci kez işlenmek istenirse uyarılır.
    function accountsFor(cur) { return q('SELECT id, name FROM cash_accounts WHERE currency_code = ? AND COALESCE(hidden,0) = 0 ORDER BY id', [cur]); }
    var SHAM_RE = /sham|شام/i;
    function payMode(v) { try { if (v) localStorage.setItem('fat_pay_mode', v); return localStorage.getItem('fat_pay_mode') || 'sham'; } catch (e) { return v || 'sham'; } }
    // Dekont dosyası saklanır: PDF / resim olduğu gibi (masaüstü), olmazsa JPEG kopyası (telefon)
    function storeReceipt(rc) {
      var Fl = F().files || {};
      var asBytes = function (u8) { return u8 instanceof Uint8Array ? u8 : new Uint8Array(u8); };
      // köprü yanıtı { ok, data } ya da doğrudan veri olabilir
      var un = function (r) { if (r && typeof r.ok === 'boolean') { if (!r.ok) throw new Error(r.error || 'ERR'); return r.data; } return r; };
      var orig = rc.pdf ? asBytes(rc.pdf) : rc.raw ? asBytes(rc.raw) : null;
      var jpg = function () {
        if (!Fl.saveImage || !rc.jpeg) return Promise.reject(new Error('no-store'));
        return Promise.resolve(Fl.saveImage(rc.jpeg)).then(un).then(function (r) { r = Object.assign({}, r); r.originalName = String(rc.name || 'dekont').replace(/\.[^.]+$/, '') + '.jpg'; return r; });
      };
      if (Fl.saveReceipt && orig) return Promise.resolve(Fl.saveReceipt(orig, rc.name || '')).then(un).catch(jpg);
      return jpg();
    }
    async function chooseMovement(inv, finish) {
      const remaining = rnd(inv.total-inv.paid, inv.currency_code);
      const rows = await q(`SELECT t.*,a.currency_code AS cur,a.name AS account FROM cash_transactions t
        JOIN cash_accounts a ON a.id=t.account_id WHERE COALESCE(t.related_type,'')=''
        AND NOT EXISTS(SELECT 1 FROM invoice_payments p WHERE p.cash_transaction_id=t.id)
        ORDER BY t.date DESC,t.id DESC`);
      const tr=(a,b,c)=>({tr:a,en:b,ar:c}[lang()]||a);
      const search=el('input',{placeholder:t('search'),oninput:filter}), select=el('select',{onchange:choose});
      const amount=el('input',{type:'number',step:'any',min:'0',oninput:draw}), rates=rateInputs(draw);
      const status=el('p',{}), apply=el('button',{class:'btn primary',text:tr('Ödemeyi onayla','Confirm payment','تأكيد الدفعة'),onclick:save});
      let selected=null, busy=false, session=0, quote=null;
      function label(x){return [x.date,x.direction==='out'?tr('Çıkış','Outgoing','صادر'):tr('Giriş','Incoming','وارد'),money(x.amount,x.cur),x.account,x.sc_name,x.description,x.sc_ref,'#'+x.id].filter(Boolean).join(' · ')}
      function filter(){select.replaceChildren(opt('','—'));rows.filter(x=>label(x).toLocaleLowerCase().includes(search.value.trim().toLocaleLowerCase())).forEach(x=>select.appendChild(opt(x.id,label(x))));choose()}
      async function choose(){const seq=++session;selected=rows.find(x=>x.id===Number(select.value));quote=null;rates.set(null);amount.value=selected?selected.amount:'';draw();if(selected){const day=await findDayRates(selected.date,false).catch(()=>null);if(seq===session&&day&&!rates.values()){quote=day;rates.set(day.rates);draw()}}}
      function draw(){const value=selected?fxConvert(num(amount.value),selected.cur,inv.currency_code,rates.values()):null;
        const applied=value==null?null:rnd(value,inv.currency_code);
        status.textContent=[money(inv.total,inv.currency_code),t('payApplied')+' '+(applied==null?'—':money(applied,inv.currency_code)),t('remaining')+' '+money(remaining-(applied||0),inv.currency_code)].join(' · ');
        apply.disabled=busy||!selected||!(num(amount.value)>0)||num(amount.value)>selected.amount||!(applied>0)||applied>remaining||!rates.valid()}
      const dialog=modal(tr('Mevcut hareketi bağla','Link existing transaction','ربط حركة مسجلة'),[search,select,field(t('payAmount'),amount),rates.node,status], [apply], 'wide');
      filter();
      async function save(){if(apply.disabled)return;const x=selected, allocation=num(amount.value), rate=rates.values();
        if(!await confirmBox(label(x)+'\n'+status.textContent+'\n'+tr('Bu tutar faturaya ödeme olarak işlensin mi?','Apply this amount as payment?','هل تريد تسجيل المبلغ كدفعة؟')))return;
        if(busy)return;busy=true;draw();
        try{const files=await q('SELECT file_path,original_name FROM receipts WHERE transaction_id=?',[x.id]);
          const sc=jparse(x.sc_doc,null);
          if(sc?.file_path&&!files.some(f=>f.file_path===sc.file_path))files.push({file_path:sc.file_path,original_name:sc.file_name});
          const copies=[];
          for(const f of files){const url=await readAsDataUrl(f.file_path);const bytes=Uint8Array.from(atob(url.split(',')[1]),c=>c.charCodeAt(0));
            const copy=await saveAnyFile(bytes,f.original_name||f.file_path.split('/').pop());copies.push({...copy,note:x.date+' · #'+x.id+' · '+money(allocation,x.cur)})}
          await run('linkInvoicePayment',{invoice_id:inv.id,tx_id:x.id,allocation,confirmed_direction:x.direction,expected:{amount:x.amount,date:x.date,currency:x.cur,ref:x.sc_ref},copies,
            fx:rate?{date:x.date,rates:rate,kind:quote&&JSON.stringify(rate)===JSON.stringify(quote.rates)?quote.kind:'manual'}:null},t('linked'));
          dialog.close();finish()
        }catch(e){toast(String(e.message||e),'error')}finally{busy=false;draw()}}
    }

    function openPay(inv) {
      Promise.all([q("SELECT id, name, currency_code FROM cash_accounts WHERE COALESCE(hidden,0)=0 ORDER BY id"),
        q('SELECT p.*, a.name AS account_name, (SELECT r.file_path FROM receipts r WHERE r.transaction_id = p.cash_transaction_id ORDER BY r.id LIMIT 1) AS receipt, (SELECT c.related_type FROM cash_transactions c WHERE c.id = p.cash_transaction_id) AS tx_rt FROM invoice_payments p LEFT JOIN cash_accounts a ON a.id = p.account_id WHERE p.invoice_id = ? ORDER BY p.date, p.id', [inv.id])
          .catch(function () { return q('SELECT p.*, a.name AS account_name FROM invoice_payments p LEFT JOIN cash_accounts a ON a.id = p.account_id WHERE p.invoice_id = ? ORDER BY p.date, p.id', [inv.id]); }),
        q('SELECT * FROM invoices WHERE id = ?', [inv.id])]).then(function (r) {
        var accs = r[0], pays = r[1], cur = r[2][0] || inv, C = cur.currency_code;
        var rem = rnd(cur.total - cur.paid, C);
        var openFile = function (rel) { try { F().files.open(rel); } catch (e) { toast(String(e && e.message || e), 'error'); } };

        var list = el('div', { class: 'fat-pays' }, pays.length ? pays.map(function (p) {
          var fx = jparse(p.fx, null), usd = fxConvert(fx?.amount ?? p.amount, fx?.currency || C, 'USD', fx?.rates);
          var caption = fx ? t('paySnapshot') + ' · ' + fxSource(fx) +
            (fx.currency !== C ? ' · ' + money(fx.amount, fx.currency) + ' → ' + money(p.amount, C) : '') +
            (fx.rates?.SYP && (fx.currency === 'SYP' || C === 'SYP') ? ' · 1 USD = ' + fmt(fx.rates.SYP, 'SYP') + ' SYP' : '') +
            (usd != null && fx.currency !== 'USD' && C !== 'USD' ? ' · ≈ ' + money(usd, 'USD') : '') : '';
          function editPayment(event) {
            event.preventDefault();
            function refresh() { load(); openPay(inv); }
            if (p.cash_transaction_id) {
              const detail = {kind:'cash', id:p.cash_transaction_id, after:refresh};
              if (!window.dispatchEvent(new CustomEvent('falcon-open-movement', {cancelable:true,detail}))) m.close();
              return;
            }
            const input=el('input',{type:'number',step:'any',min:0,value:fx?.amount??p.amount,required:true});
            const day=el('input',{type:'date',value:p.date,required:true});
            const save=el('button',{type:'button',class:'btn primary',text:t('save'),onclick:async function(){
              if (!invoiceDay(day.value) || !input.validity.valid || !(input.valueAsNumber>0)) {toast(t('payAmount'),'error');return;}
              save.disabled=true;
              try {
                await run('editInvoiceOnlyPayment',{id:p.id,invoice_id:inv.id,amount:input.valueAsNumber,date:day.value});
                editor.close();m.close();refresh();
              } finally {save.disabled=false;}
            }});
            const editor=modal(t('edit')+' · '+cur.number,[
              field(t('payAmount')+' ('+(fx?.currency||C)+')',input,{hint:caption}),
              field(t('payDate'),day),el('div',{class:'muted',text:t('payNoCashTag')})
            ],[el('button',{type:'button',class:'btn',text:t('close'),onclick:function(){editor.close();}}),save],'');
          }
          return el('div', { class: 'row', oncontextmenu:editPayment }, [
            el('div', null, [el('b', { dir: 'ltr', text: money(p.amount, C) }), el('div', { class: 'muted small', text: dmy(p.date) + (p.account_name ? ' · ' + p.account_name : '') + (p.note ? ' · ' + p.note : '') }),
              caption ? el('div', { class: 'muted small', dir: 'auto', text: caption }) : null,
              !p.cash_transaction_id ? el('span', { class: 'fat-st paid fat-nocash', text: '✓ ' + t('payNoCashTag') }) : null,
              p.cash_transaction_id && p.tx_rt !== undefined && p.tx_rt !== 'invoice' ? el('span', { class: 'fat-st paid fat-nocash', text: '🔗 ' + t('payLinkTag') }) : null]),
            el('div', { class: 'fat-pay-act' }, [
              el('button',{type:'button',class:'btn',title:t('edit'),text:'✎ '+t('edit'),onclick:editPayment}),
              p.receipt ? el('button', { type: 'button', class: 'btn', title: t('rcView'), text: '📎 ' + t('rcView'), onclick: function () { openFile(p.receipt); } }) : null,
              el('button', { type: 'button', class: 'btn danger-soft', text: '🗑 ' + t('payDel'), onclick: function () {
                confirmBox(t(p.cash_transaction_id && p.tx_rt !== undefined && p.tx_rt !== 'invoice' ? 'confirmUnlink' : 'confirmPayDel')).then(function (ok) { if (ok) run('deleteInvoicePayment', { id: p.id }, t('deleted')).then(function () { m.close(); load(); openPay(inv); }, function () {}); });
              } })
            ])
          ]);
        }) : [el('div', { class: 'muted', text: t('payNone') })]);
        var kids = [list];
        if(rem>0) kids.unshift(el('button',{class:'btn',text:({tr:'Mevcut para hareketini bağla',en:'Link existing transaction',ar:'ربط حركة مالية مسجلة'})[lang()],onclick:()=>chooseMovement(cur,()=>{m.close();load();openPay(inv)}).catch(e=>toast(String(e),'error'))}));
        var foot = [el('button', { type: 'button', class: 'btn', text: t('close'), onclick: function () { m.close(); } })];
        var m, initRate;
        if (rem <= 0) kids.push(el('div', { class: 'notice', text: '✓ ' + t('payDone') }));
        else {
          // v1.72: «Tahsil edildi (kasaya eklenmez)» — kasa yoksa yalnız bu yol
          var paymentCurrency = C;
          var pm0 = payMode(), mode = !accs.some(function (a) { return a.currency_code === C; }) ? 'nocash' : pm0 === 'manual' ? 'manual' : 'sham';
          if (!accs.length) kids.push(el('div', { class: 'notice error', text: t('noAccount') }));
          var rc = null; // okunan / eklenen dekont
          var amt = el('input', { type: 'number', step: 'any', min: '0', value: String(rem), dir: 'ltr' });
          var dt = el('input', { type: 'date', value: today() });
          var shamAcc;
          var ac = el('select');
          var currencies = Array.from(new Set([C].concat(CUR)));
          var payCur = el('select', null, currencies.map(function (c) { return opt(c, curLbl(c), c === C); }));
          var rateDate = el('input', { type: 'date', max: today(), value: dt.value });
          var fxStatus = el('div', { class: 'field-hint', role: 'status' });
          var applied = el('b', { dir: 'ltr' });
          var fxSeq = 0, quote = null;
          var fxFields = rateInputs(function () {
            fxSeq++;
            quote = { date: rateDate.value, rates: fxFields.values(), kind: 'manual' };
            drawQuote();
          });
          function drawAccounts() {
            var choices = accs.filter(function (a) { return a.currency_code === paymentCurrency; });
            shamAcc = choices.find(function (a) { return SHAM_RE.test(a.name); });
            var keep = ac.value;
            ac.replaceChildren.apply(ac, choices.map(function (a) { return opt(a.id, a.name, String(a.id) === keep); }));
            if (!choices.some(function (a) { return String(a.id) === keep; }) && mode === 'sham' && shamAcc) ac.value = String(shamAcc.id);
            if (!choices.length) mode = 'nocash';
          }
          function drawQuote() {
            var value = fxConvert(amt.value, paymentCurrency, C, fxFields.valid() ? fxFields.values() : null);
            var usable = value != null && (paymentCurrency === C || fxFields.valid());
            applied.textContent = usable ? money(rnd(value, C), C) + ' / ' + money(rem, C) : '—';
            fxStatus.textContent = quote ? fxSource(quote) : paymentCurrency === C ? '' : t('rateUnavailable');
          }
          async function lookupRate(refresh) {
            var day = invoiceDay(rateDate.value), my = ++fxSeq;
            quote = null; fxFields.set(null); drawQuote();
            if (!day || day > today()) { fxStatus.textContent = t('fxDateChoose'); return; }
            fxStatus.textContent = t('fxBusy');
            var found = await findDayRates(day, refresh).catch(function () { return null; });
            if (my !== fxSeq || !m?.box.isConnected) return;
            quote = found; fxFields.set(found?.rates); drawQuote();
            if (!found) fxStatus.textContent = t('fxDateMissing');
          }
          function setPaymentCurrency(currency, reset) {
            paymentCurrency = currency;
            payCur.value = currency;
            if (reset) amt.value = '';
            drawAccounts(); drawSeg(); drawZone(); drawQuote();
          }
          payCur.addEventListener('change', function () { setPaymentCurrency(payCur.value, true); });
          rateDate.addEventListener('change', function () { lookupRate(false); });
          dt.addEventListener('change', function () { rateDate.value = dt.value; lookupRate(false); });
          amt.addEventListener('input', drawQuote);
          drawAccounts();
          var snd = el('input', { value: '' });
          var ref = el('input', { value: '', dir: 'ltr' });
          var nt = el('input', { value: '' });
          var flags = el('div', { class: 'fat-rc-flags' });
          var flag = function (cls, txt) { flags.appendChild(el('div', { class: 'fat-imp-st ' + cls, text: txt })); };
          var mark = function (inp, on) { var f = inp.closest('.field'); if (f) f.classList.toggle('fat-rc-warn', !!on); };
          var seg = el('div', { class: 'fat-seg fat-rc-seg' });
          var zone = el('div', { class: 'fat-rc-zone' });
          var attachRow = el('div', { class: 'fat-rc-att' });
          var drawSeg = function () {
            seg.innerHTML = '';
            [['sham', '💳 ' + t('payModeSham')], ['manual', '✍ ' + t('payModeManual')], ['nocash', '✓ ' + t('payModeNoCash')]].forEach(function (x) {
              seg.appendChild(el('button', { type: 'button', class: mode === x[0] ? 'on' : '', disabled: !ac.options.length && x[0] !== 'nocash' ? 'disabled' : null, text: x[1], onclick: function () {
                if (mode === x[0]) return; mode = x[0]; if (mode !== 'nocash') payMode(mode); drawSeg(); drawZone();
                if (mode === 'sham' && shamAcc && !rc) ac.value = String(shamAcc.id);
              } }));
            });
          };
          var pickFile = function (camera, cb) {
            var inp = el('input', { type: 'file', accept: camera ? 'image/*' : 'application/pdf,.pdf,image/*', capture: camera ? 'environment' : null, style: 'display:none' });
            document.body.appendChild(inp);
            var fin = false, end = function () { if (fin) return; fin = true; if (inp.parentNode) inp.parentNode.removeChild(inp); };
            inp.addEventListener('change', function () { var f = inp.files && inp.files[0]; end(); if (f) cb(f); });
            inp.addEventListener('cancel', end);
            inp.click();
          };
          var okFile = function (f) {
            if (!f) return false;
            if (f.size > 25 * 1024 * 1024) { toast(t('rcTooBig'), 'error'); return false; }
            if (!/pdf|image\//i.test(f.type || '') && !/\.(pdf|jpe?g|png|webp|gif|bmp)$/i.test(f.name || '')) { toast(t('rcType'), 'error'); return false; }
            return true;
          };
          var thumb = function () {
            if (!rc || !rc.jpeg) return null;
            var url = URL.createObjectURL(new Blob([rc.jpeg], { type: 'image/jpeg' }));
            return el('img', { class: 'fat-rc-thumb', src: url, alt: '', onload: function () { setTimeout(function () { URL.revokeObjectURL(url); }, 60000); } });
          };
          // Elle girişte dekont yalnız eklenir (okunmaz); yine de resim / JPEG hazırlanır
          var attachOnly = function (f) {
            if (!okFile(f)) return;
            var D = window.FalconDekont;
            var done = function (x) { rc = x; drawZone(); };
            if (!D) return f.arrayBuffer().then(function (b) { done({ raw: b, name: f.name, kind: /pdf/i.test(f.type) ? 'pdf' : 'image', pdf: /pdf/i.test(f.type) ? b : null }); });
            D.prepare(f).then(function (P) { done({ jpeg: P.jpeg, pdf: P.kind === 'pdf' ? P.buf : null, raw: P.kind === 'image' ? P.buf : null, name: f.name, kind: P.kind, manual: true }); },
              function (e) { toast(t('rcFail') + ' ' + String(e && e.message || e), 'error'); });
          };
          var applyRead = function (x, f) {
            rc = x; rc.name = f.name || x.name;
            flags.innerHTML = '';
            [amt, dt, ref, snd].forEach(function (i) { mark(i, false); });
            if (x.source === 'ai') flag('ok', t('rcSrcAi', { m: x.model || 'Gemini' }));
            else flag('new', (x.via === 'ocr' ? t('rcSrcOcr') : t('rcSrcOff')) + (x.aiError ? ' · ' + t('rcAiNo', { w: t('rcW_' + x.aiError) }) : ''));
            var ck = x.check || {};
            if (x.source === 'ai') {
              if (ck.status === 'match') flag('ok', t('rcMatch'));
              else if (ck.status === 'diff') {
                var L = { amount: t('payAmount'), ref: t('rcRef'), date: t('payDate'), from_name: t('rcSender') };
                var lbl = function (k) { return L[k] || (window.FalconShamDekont && window.FalconShamDekont.t ? window.FalconShamDekont.t(k) : k); };
                flag('warn', t('rcDiff', { x: ck.diffs.map(function (d) { return lbl(d.k) + ': ' + (d.a == null ? '—' : d.a) + ('b' in d ? ' ↔ ' + (d.b == null ? '—' : d.b) : ''); }).join(' · ') }));
                ck.diffs.forEach(function (d) { var i = { amount: amt, ref: ref, date: dt, from_name: snd }[d.k]; if (i) mark(i, true); });
              } else flag('warn', t('rcNoCheck'));
            }
            if (x.amount != null) {
              if (x.currency && currencies.includes(x.currency)) setPaymentCurrency(x.currency, false);
              var a = rnd(x.amount, paymentCurrency);
              if (paymentCurrency === C && a > rem + 0.004) {
                flag('warn', t('rcOver', { a: money(a, C), x: money(rnd(a - rem, C), C), b: money(rem, C) }));
                amt.value = String(rem); mark(amt, true);
              } else {
                amt.value = String(a);
                if (paymentCurrency === C && a < rem - 0.004) flag('new', t('rcLess'));
              }
            } else { flag('warn', t('rcNothing')); mark(amt, true); }
            if (invoiceDay(x.date)) { dt.value = x.date; rateDate.value = x.date; lookupRate(false); }
            else drawQuote();
            if (x.ref) ref.value = x.ref;
            if (x.sender) snd.value = x.sender;
            if (x.status && /fail|reject|cancel|pending|فشل|مرفوض|ملغ|معلق|قيد|başarısız|iptal|bekl/i.test(x.status)) flag('warn', t('rcStatusBad', { s: x.status }));
            var extra = [x.time ? x.time : '', x.sender_account ? t('rcAccount') + ': ' + x.sender_account : '', x.fee ? t('rcFee') + ': ' + x.fee : '', x.note || ''].filter(Boolean).join(' · ');
            if (extra && !nt.value) nt.value = extra;
            if (x.provider === 'shamcash' && shamAcc) ac.value = String(shamAcc.id);
            drawZone();
            toast(t('rcSet'));
          };
          // FalconShamDekont.read sonucu → tahsilat alanları. doc dekonttaki gibi saklanır (Arapça adlar aynen).
          var fromSham = function (res, P) {
            var S = window.FalconShamDekont, d = res && res.doc || {}, T = S._test || {};
            var amount = T.amountNum ? T.amountNum(d.amount) : window.FalconDekont.num(d.amount);
            if (amount == null || !d.ref) return null; // eksik okuma: genel okuyucu (çevrimdışı) dener
            var src = res.source, diffs = res.diffs || [];
            return { provider: 'shamcash', amount: amount, currency: d.currency || '', date: (T.toIso ? T.toIso(d.date) : window.FalconDekont.isoDate(d.date)) || '',
              time: String(d.time || '').slice(0, 5), sender: d.from_name || '', sender_account: d.from_account || '', receiver: d.to_name || '', receiver_account: d.to_account || '',
              ref: d.ref || '', note: d.note && d.note !== '-' ? d.note : '', status: '', source: src === 'offline' ? 'offline' : 'ai', model: src === 'side' ? '✓' : 'Gemini',
              via: src === 'offline' ? 'ocr' : '', aiError: res.aiError || '', scDoc: d,
              check: src === 'both' ? { status: diffs.length ? 'diff' : 'match', diffs: diffs.map(function (k) { return { k: k, a: d[k] }; }) } : { status: src === 'side' ? 'match' : 'none', diffs: [] },
              kind: P.kind, jpeg: P.jpeg, pdf: P.kind === 'pdf' ? P.buf : null, raw: P.kind === 'image' ? P.buf : null, name: P.name };
          };
          var readReceipt = function (f) {
            if (!okFile(f)) return;
            if (!window.FalconDekont) { toast(t('rcNoReader'), 'error'); return; }
            flags.innerHTML = '';
            var msg = el('div', { class: 'fat-busy' }, [el('span', { class: 'spin' }), el('span', { text: t('rcPrepare') })]);
            var sub = el('div', { class: 'muted small', style: 'margin-top:6px', text: f.name || '' });
            var clock = el('span', { class: 'muted small', dir: 'ltr', style: 'margin-inline-start:auto' });
            var ctl = {}, t0 = Date.now(), aiOn = false;
            var skipB = el('button', { type: 'button', class: 'btn', style: 'display:none', text: '⌁ ' + t('rcSkipAi'), onclick: function () { if (ctl.skipAi) ctl.skipAi(); skipB.disabled = true; } });
            var bm = modal('💳 ' + t('rcReading'), [msg, sub], [clock, skipB], '');
            var tick = setInterval(function () { var s = Math.round((Date.now() - t0) / 1000); clock.textContent = s >= 3 ? t('pdfSec', { s: s }) : ''; if (aiOn && s >= 6) skipB.style.display = ''; }, 1000);
            var stop = function () { clearInterval(tick); bm.close(); };
            var generic = function (aiToo) {
              return window.FalconDekont.read(f, { ai: aiToo, ctl: ctl, onStep: function (st, model) {
                aiOn = st === 'ai';
                msg.lastChild.textContent = st === 'ai' ? t('rcAi') : st === 'verify' ? t('rcVerify') : st === 'offline' ? t('rcOffline') : t('rcPrepare');
                if (st === 'ai' && model) sub.textContent = '✦ ' + model;
                if (!aiOn) skipB.style.display = 'none';
              } });
            };
            // Sham Cash düzenini bilen okuyucu (Kasa → Sham Cash dekontu ile aynı; v1.65) önce; okuyamazsa genel dekont okuyucusu (çevrimdışı)
            var S = window.FalconShamDekont;
            var p = S && S.read && mode === 'sham'
              ? window.FalconDekont.prepare(f).then(function (P) {
                msg.lastChild.textContent = t('rcAi');
                var u8 = new Uint8Array(P.buf.slice(0));
                return S.read(u8, f.type || '', f.name || '').then(function (res) {
                  var x = fromSham(res, P);
                  if (x) return x;
                  return generic(false).then(function (g) { if (res && res.aiError) g.aiError = res.aiError; return g; });
                }, function () { return generic(true); });
              })
              : generic(true);
            p.then(function (x) { stop(); applyRead(x, f); }, function (e) { stop(); toast(t('rcFail') + ' ' + String(e && e.message || e), 'error'); });
          };
          var take = function (f) { if (mode === 'sham') readReceipt(f); else attachOnly(f); };
          var drawZone = function () {
            zone.innerHTML = ''; attachRow.innerHTML = '';
            // kasaya eklenmeyen tahsilatta dekont / kasa / gönderen alanları gizlenir
            [fAcc, fSnd, fRef].forEach(function (f) { if (f) f.style.display = mode === 'nocash' ? 'none' : ''; });
            if (ncHint) ncHint.style.display = mode === 'nocash' ? '' : 'none';
            if (payBtn) payBtn.textContent = mode === 'nocash' ? t('payNoCashBtn') : t('pay');
            if (mode === 'nocash') { zone.style.display = 'none'; flags.innerHTML = ''; return; }
            var cam = el('button', { type: 'button', class: 'btn', text: t('rcCamera'), onclick: function () { pickFile(true, take); } });
            if (mode === 'sham') {
              zone.className = 'fat-rc-zone' + (rc ? ' has' : '');
              zone.appendChild(rc ? thumb() : el('div', { class: 'fat-rc-ic', text: '💳' }));
              zone.appendChild(el('div', { class: 'fat-rc-txt' }, [
                el('div', { class: rc ? 'fat-rc-name' : 'muted', text: rc ? t('rcAttached', { n: rc.name || '' }) : t('rcDrop') }),
                el('div', { class: 'fat-rc-btns' }, [el('button', { type: 'button', class: 'btn primary', text: rc ? '↻ ' + t('rcChange') : t('rcPick'), onclick: function () { pickFile(false, take); } }), cam,
                  rc ? el('button', { type: 'button', class: 'btn danger-soft', text: '✕ ' + t('rcRemove'), onclick: function () { rc = null; flags.innerHTML = ''; drawZone(); } }) : null])
              ]));
              zone.style.display = '';
            } else {
              zone.style.display = 'none';
              if (rc) attachRow.appendChild(el('span', { class: 'fat-rc-name', text: '📎 ' + t('rcAttached', { n: rc.name || '' }) }));
              attachRow.appendChild(el('button', { type: 'button', class: 'btn', text: rc ? '↻ ' + t('rcChange') : t('rcAttach'), onclick: function () { pickFile(false, take); } }));
              attachRow.appendChild(cam);
              if (rc) attachRow.appendChild(el('button', { type: 'button', class: 'btn danger-soft', text: '✕ ' + t('rcRemove'), onclick: function () { rc = null; drawZone(); } }));
            }
          };
          // sürükle-bırak ve yapıştırma (pencere açıkken)
          zone.addEventListener('dragover', function (e) { e.preventDefault(); zone.classList.add('over'); });
          zone.addEventListener('dragleave', function () { zone.classList.remove('over'); });
          zone.addEventListener('drop', function (e) { e.preventDefault(); zone.classList.remove('over'); var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (f) take(f); });
          var onPaste = function (e) {
            if (!m || !document.body.contains(m.box)) { document.removeEventListener('paste', onPaste); return; }
            var items = e.clipboardData && e.clipboardData.items || [];
            for (var i = 0; i < items.length; i++) {
              if (items[i].kind === 'file') { var f = items[i].getAsFile(); if (f && (/image\/|pdf/.test(f.type))) { e.preventDefault(); if (!f.name || f.name === 'image.png') f = new File([f], 'dekont-' + today() + (/pdf/.test(f.type) ? '.pdf' : '.png'), { type: f.type }); take(f); return; } }
            }
          };
          document.addEventListener('paste', onPaste);
          var fAcc = field(t('account'), ac), fSnd = field(t('rcSender'), snd), fRef = field(t('rcRef'), ref), payBtn = null;
          var ncHint = el('div', { class: 'notice', text: 'ⓘ ' + t('payNoCashHint') });
          drawSeg(); drawZone();
          kids.push(seg, ncHint, zone, flags, el('div', { class: 'form' }, [
            field(t('payAmount'), amt, { hint: t('payAmountHint') }), field(t('payDate'), dt),
            field(t('payCurrency'), payCur), fAcc, fSnd, fRef, field(t('payNote'), nt),
            el('div', { class: 'fat-pay-fx' }, [
              el('div', { class: 'form' }, [field(t('fxDate'), rateDate), field(t('payApplied'), applied, { group: true })]),
              fxFields.node,
              el('div', { class: 'actions' }, [el('button', { class: 'btn small', type: 'button', text: t('rateLoad'), onclick: function () { lookupRate(true); } }), fxStatus])
            ])
          ]), attachRow);
          function finishPayment() { m.close(); load(); openPay(inv); }
          var save = function (btn) {
            var values = fxFields.values(), fxDay = invoiceDay(rateDate.value);
            var appliedAmount = fxConvert(amt.value, paymentCurrency, C, values);
            if (!invoiceDay(dt.value) || !amt.validity.valid || !(num(amt.value) > 0)) { toast(t('payAmount'), 'error'); return; }
            if (!fxFields.valid() || (paymentCurrency !== C && (appliedAmount == null || !fxDay || fxDay > today()))) { toast(t('payFxMissing'), 'error'); return; }
            if (rnd(appliedAmount, C) > rem + 0.004) { toast(t('rcOver', { a: money(rnd(appliedAmount, C), C), x: money(rnd(appliedAmount - rem, C), C), b: money(rem, C) }), 'error'); return; }
            if (mode !== 'nocash' && !ac.value) { toast(t('noAccount'), 'error'); return; }
            var fx = values && fxDay && fxDay <= today() ? Object.assign({}, quote || { kind: 'manual' }, { date: fxDay, rates: values }) : null;
            if (mode === 'nocash') {
              var a0 = num(amt.value);
              if (!(a0 > 0)) { toast(t('payAmount'), 'error'); mark(amt, true); return; }
              btn.disabled = true;
              return run('addInvoicePayment', { invoice_id: inv.id, amount: a0, date: dt.value, note: String(nt.value || '').trim(), no_cash: true, payment_currency: paymentCurrency, fx: fx }, t('saved'))
                .then(finishPayment, function () { btn.disabled = false; });
            }
            var refV = String(ref.value || '').trim(), sndV = String(snd.value || '').trim(), accName = (accs.filter(function (a) { return String(a.id) === String(ac.value); })[0] || {}).name || '';
            var parts = [];
            if ((mode === 'sham' && rc) || (rc && rc.provider === 'shamcash') || SHAM_RE.test(accName) && (refV || sndV)) parts.push('Sham Cash');
            if (sndV) parts.push(t('rcSender') + ': ' + sndV);
            if (refV) parts.push(t('rcRef') + ': ' + refV);
            if (String(nt.value || '').trim()) parts.push(String(nt.value).trim());
            var note = parts.join(' · ');
            var dupP = refV.length >= 4 ? q("SELECT t.id, t.direction, t.related_type, t.info_only, (SELECT COUNT(*) FROM invoice_payments ip WHERE ip.cash_transaction_id = t.id) AS linked, t.date, t.amount, t.description, a.currency_code AS c FROM cash_transactions t LEFT JOIN cash_accounts a ON a.id = t.account_id WHERE t.description LIKE ? OR COALESCE(t.sc_ref, '') = ? ORDER BY t.id DESC LIMIT 1", ['%' + refV + '%', refV])
              .catch(function () { return q('SELECT date, amount, description FROM cash_transactions WHERE description LIKE ? ORDER BY id DESC LIMIT 1', ['%' + refV + '%']); }).catch(function () { return []; })
              : Promise.resolve([]);
            btn.disabled = true;
            dupP.then(function (d) {
              if (d.length) {
                var x = d[0];
                // v1.88: dekont kasada zaten varsa (Paylaş / Telegram / elle) kasaya ikinci kez yazılmaz — bu faturaya bağlanabilir
                if (x.id && x.direction === 'in' && !x.related_type && !x.info_only && !x.linked && (!x.c || x.c === paymentCurrency)) {
                  return confirmBox(t('rcDupLink', { r: refV, d: dmy(x.date) + ' · ' + fmt(x.amount, x.c || C) + (x.c ? ' ' + x.c : '') })).then(function (ok) {
                    if (!ok) { mark(ref, true); btn.disabled = false; return; }
                    return run('linkInvoicePayment', { invoice_id: inv.id, tx_id: x.id, fx: fx }, t('linked')).then(finishPayment, function () { btn.disabled = false; });
                  });
                }
                toast(t('rcDup', { r: refV, d: dmy(x.date) + ' · ' + fmt(x.amount, x.c || C) + (x.c ? ' ' + x.c : '') + (x.description ? ' · ' + x.description : '') }), 'error');
                mark(ref, true); btn.disabled = false; return;
              }
              // Sham Cash dekontu: kasa hareketine dekonttaki bilgiler (sc_ref / sc_doc) de yazılır — Kasa'daki Sham Cash kayıtlarıyla aynı düzen
              var sc = null;
              if (rc && refV && (mode === 'sham' || rc.provider === 'shamcash')) {
                var doc = rc.scDoc ? Object.assign({}, rc.scDoc) : { ref: rc.ref, date: rc.date, time: rc.time, from_name: rc.sender, from_account: rc.sender_account,
                  to_name: rc.receiver, to_account: rc.receiver_account, amount: rc.amount == null ? '' : String(rc.amount), currency: rc.currency, note: rc.note };
                doc.ref = refV; doc.file_name = rc.name || ''; doc.read_by = rc.source === 'ai' ? 'ai' : 'offline';
                sc = { ref: refV, name: sndV || doc.from_name || '', account: rc.sender_account || doc.from_account || '', doc: doc };
              }
              return run('addInvoicePayment', { invoice_id: inv.id, amount: num(amt.value), date: dt.value, account_id: Number(ac.value), note: note, sc: sc, payment_currency: paymentCurrency, fx: fx }, t('saved')).then(function (res) {
                var fin = finishPayment;
                if (!rc) return fin();
                var payId = res && res.id;
                return q('SELECT cash_transaction_id AS tx FROM invoice_payments WHERE id = ?', [payId]).then(function (rr) {
                  var tx = rr[0] && rr[0].tx;
                  if (!tx) throw new Error('tx');
                  return storeReceipt(rc).then(function (file) { return run('addReceipts', { transaction_id: tx, files: [file] }); });
                }).then(fin, function (e) { toast(t('rcSaveFail') + ' ' + String(e && e.message || e), 'error'); fin(); });
              }, function () { btn.disabled = false; });
            });
          };
          payBtn = el('button', { type: 'button', class: 'btn primary', text: mode === 'nocash' ? t('payNoCashBtn') : t('pay'), onclick: function (e) { save(e.currentTarget); } });
          foot.push(payBtn);
          initRate = function () { lookupRate(false); };
        }
        m = modal(t('payTitle') + ' · ' + cur.number, kids, foot, '');
        if (initRate) initRate();
      });
    }


    function footerFields(initial) {
      var sections = initial.slice();
      var list = el('div', { class: 'fat-footer-edit' });
      function draw() {
        list.replaceChildren();
        if (!sections.length) sections.push({ title: '', text: '' });
        sections.forEach(function (part, i) {
          var title = el('input', { dir: 'auto', placeholder: t('footExample'), value: part.title, oninput: function () { part.title = title.value; } });
          var text = el('textarea', { dir: 'auto', rows: '4', placeholder: t('footPlaceholder'), oninput: function () { part.text = text.value; } });
          text.value = part.text;
          var remove = el('button', { type: 'button', class: 'btn small', text: t('footRemove'), onclick: function () {
            sections.splice(i, 1); draw();
            var node = list.children[Math.min(i, list.children.length - 1)];
            if (node) node.querySelector('input').focus();
          } });
          list.appendChild(el('article', null, [field(t('footHeading'), title), field(t('footText'), text), remove]));
        });
      }
      draw();
      return { node: list, parts: function () { return sections; }, append: function (extra) {
        sections = appendInvoiceFooters(sections, extra); draw();
      }, add: function () {
        sections.push({ title: '', text: '' }); draw(); list.lastElementChild.querySelector('input').focus();
      } };
    }

    // ----- fatura düzeneyici -----
    // pre: PDF'den / müşteri kartından gelen taslak (st alanlarının üzerine yazılır)
    window.FalconInvoiceDraft = draft => { if(alive){openEditor(null,draft);return true;} return false; };
    function openEditor(inv, pre, copy) {
      var source = inv;
      if (copy) inv = null;
      Promise.all([CFG ? Promise.resolve(CFG) : loadCfg(),
        q('SELECT id, name, code, unit, sale_price, cost_currency, vat_rate, depot FROM products ORDER BY name COLLATE NOCASE').catch(function () { return []; }),
        q('SELECT * FROM customers ORDER BY name COLLATE NOCASE').catch(function () { return []; }),
        q('SELECT customer_name, customer_phone, customer_email, customer_address, customer_tax FROM invoices ORDER BY id DESC LIMIT 400'),
        sget('invoice_last'),
        q('SELECT id, name, phone FROM people ORDER BY name COLLATE NOCASE').catch(function () { return []; })]).then(function (r) {
        var cfg = r[0], products = r[1], customers = r[2], past = r[3], people = r[5];
        // v1.73: son faturada yapılan seçimler yeni faturanın varsayılanı (senaryo, fatura tipi, özelleştirme no, para birimi, şablon, dil, KDV) — ayar eşitlenir
        var LAST = jparse(r[4], {}) || {};
        var dft = cfg.defaults || {};
        var isNew = !inv;
        var M0 = source ? jparse(source.meta, {}) || {} : {};
        var perLine = perLineVat(cfg);
        var dVat = dft.tax_rate != null && dft.tax_rate !== '' ? num(dft.tax_rate) : 0;
        if (!source && LAST.vat != null && LAST.vat !== '') dVat = num(LAST.vat);
        var newItem = function () { var o = { name: '', qty: 1, unit: '', price: '' }; if (perLine) o.vat = dVat; return o; };
        var st = {
          number: inv ? inv.number : '', date: source ? source.date : today(), due_date: source ? source.due_date || '' : '',
          customer: source ? source.customer_name : '', person_id: source?.person_id || null, customer_id: source?.customer_id || null, phone: source?.customer_phone || '', email: source?.customer_email || '',
          address: source?.customer_address || '', tax_no: source?.customer_tax || '',
          currency: source ? source.currency_code : (CUR.indexOf(dft.currency) >= 0 ? dft.currency : 'USD'),
          template: source ? source.template || 'falcon' : withVat(withStatus(dft.template || 'falcon', dft.status_stamp !== false), dft.vat_on !== false), lang: source ? source.lang || lang() : (dft.lang || lang()),
          items: source ? jparse(source.items, []) : [newItem()],
          discount: source ? source.discount ?? '' : '', discountPct: 0, tax_rate: source ? source.tax_rate || '' : (dft.tax_rate != null && dft.tax_rate !== '' ? dft.tax_rate : 0),
          note: source?.note || '', footer: invoiceFooterParts(M0.invoice_footer), cash: false, account_id: '', pay_amount: '',
          discFx: jparse(M0.fx_discount, null), meta: {}, cx: {},
          rounding: num(M0.target_rounding), roundingCurrency: source?.currency_code,
          roundingBase: source ? rnd(num(source.total) - num(M0.target_rounding), source.currency_code) : null
        };
        // başlık bilgileri ve müşterinin ek alanları (meta: 'c.<alan>')
        Object.keys(M0).forEach(function (k) { if (k === 'fx_discount' || k === 'discount_percent' || k === 'invoice_footer' || k === 'target_rounding') return; if (k.slice(0, 2) === 'c.') st.cx[k.slice(2)] = M0[k]; else st.meta[k] = M0[k]; });
        var savedDiscountPct = num(M0.discount_percent);
        if (savedDiscountPct > 0 && savedDiscountPct <= 100) st.discountPct = savedDiscountPct;
        if (copy) {
          st._copyFrom = source.number;
          if (M0.ettn || layHas(cfg, 'meta', 'ettn')) st.meta.ettn = uuid();
          if (M0.issue_time || layHas(cfg, 'meta', 'issue_time')) st.meta.issue_time = nowTime();
          var copiedRate = jparse(M0.fx_day, null);
          if (copiedRate?.receipt) { delete copiedRate.receipt; st.meta.fx_day = JSON.stringify(copiedRate); }
        } else if (isNew) {
          if (layHas(cfg, 'meta', 'ettn')) st.meta.ettn = uuid();
          if (layHas(cfg, 'meta', 'issue_time') && (LAST.meta || {}).issue_time !== '') st.meta.issue_time = nowTime();
          // v1.77: senaryo / fatura tipi / özelleştirme no / kampanya / kargo: en son nasıl bırakıldıysa öyle (boş bırakıldıysa boş);
          // hiç fatura kaydedilmemişse yalnız Ayarlar'da elle girilmiş varsayılan, o da yoksa boş (TEMELFATURA / SATIS / TR1.2 kendiliğinden gelmez)
          var LM = LAST.meta || {};
          ['scenario', 'inv_type', 'customization', 'campaign', 'cargo'].forEach(function (k) {
            if (!layHas(cfg, 'meta', k)) return;
            if (Object.prototype.hasOwnProperty.call(LM, k)) { if (LM[k]) st.meta[k] = LM[k]; else delete st.meta[k]; }
            else if (dft[k] && dft.meta_set) st.meta[k] = dft[k];
          });
          if (LAST.currency && CUR.indexOf(LAST.currency) >= 0) st.currency = LAST.currency;
          if (LAST.template) st.template = LAST.template;
          if (LAST.lang) st.lang = LAST.lang;
          if (LAST.tax_rate != null && LAST.tax_rate !== '') st.tax_rate = LAST.tax_rate;
        }
        if (pre) {
          Object.keys(pre).forEach(function (k) { if (k !== '_priorMoney' && k !== 'meta' && k !== 'cx' && pre[k] !== undefined) st[k] = pre[k]; });
          if (pre.meta) Object.keys(pre.meta).forEach(function (k) { if (pre.meta[k]) st.meta[k] = pre.meta[k]; });
          if (pre.cx) Object.keys(pre.cx).forEach(function (k) { if (pre.cx[k]) st.cx[k] = pre.cx[k]; });
        }
        if (st.discountPct) { st.discount = ''; st.discFx = null; }
        if (!Array.isArray(st.items) || !st.items.length) st.items = [newItem()];
        // satır KDV'si: eski (fatura geneli oranlı) faturada KDV sütunu açıksa kalemlere eski oran yazılır
        if (st._copyFrom && !st._fromPdf && !st._merged) perLine = st.items.some(function (it) { return it.vat != null && it.vat !== ''; });
        else if (perLine) st.items.forEach(function (it) { if (it.vat == null || it.vat === '') it.vat = st._fromPdf ? num(st.tax_rate) : inv && !inv.meta && num(inv.tax_rate) ? num(inv.tax_rate) : dVat; });
        else if (st.items.some(function (it) { return it.vat != null && it.vat !== ''; })) perLine = true;
        if ((st._fromPdf || st._merged) && (num(st.tax_rate) > 0 || st.items.some(function (it) { return num(it.vat) > 0; }))) st.template = withVat(st.template, true);
        var perLine0 = perLine, vatOn = hasVat(st.template);
        if (!vatOn) perLine = false;
        var calcCols = function () { return layOn(cfg, 'cols').filter(function (f) { return perLine || (f.k !== 'vat' && f.k !== 'vat_amount'); }); };
        var cols = calcCols();
        var unitCol = cols.some(function (f) { return f.k === 'unit'; });

        // ---- müşteri ----
        var custF = layOn(cfg, 'cust');
        var CMAP = { tax_no: 'tax_no', address: 'address', phone: 'phone', email: 'email' }; // faturanın kendi sütunları; diğerleri st.cx
        var cget = function (k) { return CMAP[k] ? st[CMAP[k]] : st.cx[k] || ''; };
        var cset = function (k, v) { if (CMAP[k]) st[CMAP[k]] = v; else st.cx[k] = v; };
        var cIn = {};
        var custLbl = el('span', { class: 'fat-cust-tag' });
        var personByName = new Map(), customerCounts = new Map();
        var exactName = function (name) { return low(name).normalize('NFC').trim().replace(/\s+/g, ' '); };
        var searchName = function (name) { return exactName(name).normalize('NFD').replace(/\p{M}/gu, '').replace(/ı/g, 'i'); };
        var phoneDigits = function (phone) { return String(phone || '').replace(/\D/g, ''); };
        people.forEach(function (p) {
          var key = exactName(p.name);
          personByName.set(key, personByName.has(key) ? null : p);
        });
        customers.forEach(function (c) { var key = exactName(c.name); customerCounts.set(key, (customerCounts.get(key) || 0) + 1); });
        var joinedPeople = new Set();
        var savedChoices = customers.map(function (c) {
          var key = exactName(c.name), p = customerCounts.get(key) === 1 ? personByName.get(key) : null;
          if (p && phoneDigits(p.phone) && phoneDigits(c.phone) && phoneDigits(p.phone) !== phoneDigits(c.phone)) p = null;
          if (p) joinedPeople.add(p.id);
          return { name: c.name, customer: c, person: p };
        }).concat(people.filter(function (p) { return !joinedPeople.has(p.id); }).map(function (p) { return { name: p.name, person: p }; }));
        savedChoices.sort(function (a, b) { return a.name.localeCompare(b.name, lang()); });
        var seenPast = new Set(savedChoices.map(function (choice) { return exactName(choice.name); }));
        var pastChoices = [];
        past.forEach(function (p) {
          var key = exactName(p.customer_name);
          if (key && !seenPast.has(key)) { seenPast.add(key); pastChoices.push({ name: p.customer_name, past: p }); }
        });
        var showCustTag = function () {
          var tag = customers.some(function (c) { return c.id === st.customer_id; }) ? 'custLinked' : people.some(function (p) { return p.id === st.person_id; }) ? 'custPerson' : '';
          custLbl.textContent = tag ? '✓ ' + t(tag) : String(st.customer || '').trim() ? '＋ ' + t('custNew') : '';
          custLbl.className = 'fat-cust-tag' + (tag ? ' ok' : '');
        };
        var fillCustomer = function (choice) {
          var c = choice.customer, p = choice.person, old = choice.past;
          const preferred = !source && window.FalconDesk?.template(choice.name);
          if(preferred){st.template=preferred.template;st.lang=preferred.lang;}
          st.customer = choice.name; st.customer_id = c ? c.id : null; st.person_id = p ? p.id : null;
          custIn.value = choice.name;
          var ex = c ? jparse(c.extra, {}) || {} : {};
          var keys = new Map(Object.keys(CMAP).map(function (key) { return [key, { k: key }]; }));
          custF.forEach(function (f) { keys.set(f.k, f); });
          keys.forEach(function (f) {
            var v = c ? (f.custom ? ex[f.k] : c[f.k]) : '';
            if (!v && p && f.k === 'phone') v = p.phone;
            if (old) {
              v = old[{ phone: 'customer_phone', email: 'customer_email', address: 'customer_address', tax_no: 'customer_tax' }[f.k]];
              if (!v) return;
            }
            cset(f.k, v || '');
            if (cIn[f.k]) cIn[f.k].value = v || '';
          });
          showCustTag();
        };

        var custListId = 'fat-customer-list-' + uuid();
        var cSug = el('div', { id: custListId, class: 'fat-sug', role: 'listbox', 'aria-label': t('custPick'), hidden: true });
        var visibleChoices = [], activeChoice = -1;
        var showList = function (open) {
          cSug.hidden = !open;
          custIn.setAttribute('aria-expanded', String(open));
          if (custButton) custButton.setAttribute('aria-expanded', String(open));
          custIn.removeAttribute('aria-activedescendant');
          activeChoice = -1;
        };
        var pick = function (choice) { showList(false); fillCustomer(choice); };
        var showCSug = function (all) {
          var qq = searchName(st.customer);
          var matches = function (choice) {
            return all || !qq || searchName(choice.name).includes(qq) ||
              String(choice.customer && choice.customer.tax_no || '').includes(qq);
          };
          visibleChoices = savedChoices.filter(matches);
          if (qq || !savedChoices.length) visibleChoices = visibleChoices.concat(pastChoices.filter(matches).slice(0, 6));
          cSug.replaceChildren();
          visibleChoices.forEach(function (choice, i) {
            var c = choice.customer, p = choice.person;
            var phone = c && c.phone || p && p.phone;
            var details = [p ? t('custPerson') : '', c && c.tax_no ? 'VKN ' + c.tax_no : '', c && c.city, phone, choice.past ? t('custFromOld') : ''].filter(Boolean).join(' · ');
            var option = el('button', { type: 'button', class: 'o', id: custListId + '-' + i, role: 'option', tabindex: '-1', 'aria-selected': 'false',
              onmousedown: function (e) { e.preventDefault(); }, onclick: function () { pick(choice); } },
              [el('b', { text: choice.name }), details ? el('span', { class: 'muted small', text: details }) : null]);
            cSug.appendChild(option);
          });
          cSug.scrollTop = 0;
          showList(visibleChoices.length > 0);
        };
        var custIn = el('input', { value: st.customer, autocomplete: 'off', required: true, role: 'combobox', 'aria-label': t('cName'),
          'aria-autocomplete': 'list', 'aria-controls': custListId, 'aria-expanded': 'false',
          oninput: function (e) { st.customer = e.target.value; st.customer_id = null; st.person_id = null; showCustTag(); showCSug(false); },
          onkeydown: function (e) {
            if (e.isComposing) return;
            if (e.key === 'Escape' && !cSug.hidden) { e.stopPropagation(); showList(false); }
            if (e.key === 'Enter' && !cSug.hidden && activeChoice >= 0) { e.preventDefault(); pick(visibleChoices[activeChoice]); }
            if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
            if (cSug.hidden) showCSug(true);
            if (cSug.hidden) return;
            e.preventDefault();
            if (activeChoice >= 0) cSug.children[activeChoice].setAttribute('aria-selected', 'false');
            var n = visibleChoices.length;
            activeChoice = activeChoice < 0 ? (e.key === 'ArrowDown' ? 0 : n - 1) : (activeChoice + (e.key === 'ArrowDown' ? 1 : n - 1)) % n;
            var option = cSug.children[activeChoice];
            option.setAttribute('aria-selected', 'true');
            custIn.setAttribute('aria-activedescendant', option.id);
            option.scrollIntoView({ block: 'nearest' });
          } });
        var custButton = savedChoices.length || pastChoices.length ? el('button', { type: 'button', class: 'fat-sug-b', title: t('custPick'),
          'aria-label': t('custPick'), 'aria-controls': custListId, 'aria-expanded': 'false', text: '▾',
          onmousedown: function (e) { e.preventDefault(); }, onclick: function () {
            if (!cSug.hidden) { showList(false); return; }
            custIn.focus();
            showCSug(true);
          } }) : null;
        var custWrap = el('div', { class: 'fat-acw', onfocusout: function (e) {
          if (!custWrap.contains(e.relatedTarget)) showList(false);
        } }, [custIn, custButton, cSug]);
        var custFields = custF.map(function (f) {
          var ltr = { tax_no: 1, phone: 1, email: 1, web: 1, postal_code: 1 }[f.k];
          var x = el(f.k === 'address' ? 'textarea' : 'input', { rows: f.k === 'address' ? '2' : null, dir: ltr ? 'ltr' : null, value: cget(f.k), inputmode: f.k === 'phone' ? 'tel' : null,
            oninput: function (e) { cset(f.k, e.target.value); } });
          if (f.k === 'address') x.value = cget(f.k);
          cIn[f.k] = x;
          return field(fLabel('cust', f, lang()), x, { span: f.k === 'address' ? 2 : 1 });
        });
        showCustTag();

        // ---- fatura bilgileri ----
        var metaF = layOn(cfg, 'meta').filter(function (f) { return f.k !== 'date'; });
        var DL = { scenario: ['TEMELFATURA', 'TICARIFATURA', 'EARSIVFATURA', 'IHRACAT', 'KAMU', 'YOLCUBERABERFATURA'], inv_type: ['SATIS', 'IADE', 'TEVKIFAT', 'ISTISNA', 'OZELMATRAH', 'IHRACKAYITLI'], customization: ['TR1.2', 'TR1.2.1'] };
        var dlId = 'fat-dl-' + Date.now();
        var dls = [];
        var metaFields = metaF.map(function (f) {
          var x;
          if (f.k === 'date' || f.k === 'due_date') x = el('input', { type: 'date', value: st[f.k] || '', oninput: function (e) { st[f.k] = e.target.value; } });
          else if (f.k === 'number') x = el('input', { dir: 'ltr', value: st.number, placeholder: (cfg.prefix || 'FAL') + '-…', oninput: function (e) { st.number = e.target.value; } });
          else {
            var list = DL[f.k] ? dlId + f.k : null;
            if (list) dls.push(el('datalist', { id: list }, DL[f.k].map(function (v) { return el('option', { value: v }); })));
            x = el('input', { value: st.meta[f.k] || '', list: list, dir: { ettn: 1, issue_time: 1, customization: 1, campaign: 1, order_no: 1, waybill_no: 1 }[f.k] ? 'ltr' : null, oninput: function (e) { st.meta[f.k] = e.target.value; } });
            if (f.k === 'ettn') {
              var w = el('div', { class: 'fat-inrow' }, [x, el('button', { type: 'button', class: 'btn small', title: t('ettnNew'), text: '↻', onclick: function () { st.meta.ettn = uuid(); x.value = st.meta.ettn; } })]);
              return field(fLabel('meta', f, lang()), w, { span: 2, group: true });
            }
          }
          return field(f.k === 'due_date' && !f.label ? PAYMENT_DATE_LABEL[lang()] : fLabel('meta', f, lang()), x, f.k === 'number' ? { hint: t('invNoHint') } : null);
        });
        var lockedCurrency = !!(inv && num(inv.paid) > 0);
        var fxChoices = el('div', { class: 'fat-seg fat-fx-choices', role: 'group', 'aria-label': t('currency') });
        function pendingMergeRates() { return st.items.some(mergeRatePending); }
        function drawFxChoices() {
          fxChoices.replaceChildren();
          CUR.forEach(function (c) {
            var active = c === st.currency;
            var label = t('fxWhole', { c: c });
            fxChoices.appendChild(el('button', { type: 'button', text: c, class: active ? 'on' : '', title: label, 'aria-label': label,
              'aria-pressed': String(active), disabled: lockedCurrency || FX.busy || active || pendingMergeRates() || null, onclick: function () { switchCurrency(c); } }));
          });
        }
        var tplSel = el('select', { onchange: function (e) { st.template = [e.target.value].concat(tplFlagList(st.template)).join('|'); } }, TEMPLATES.map(function (x) { return opt(x, t('tpl' + x.charAt(0).toUpperCase() + x.slice(1)), tplOf(st.template) === x); }));
        var sgBox = el('div', { class: 'fat-seg' });
        var drawSg = function () {
          var on = hasSign(st.template);
          sgBox.innerHTML = '';
          [[true, '✍ ' + t('signOn')], [false, '⊘ ' + t('signOff')]].forEach(function (x) {
            sgBox.appendChild(el('button', { type: 'button', class: x[0] === on ? 'on' : '', text: x[1], onclick: function () { st.template = withSign(st.template, x[0]); drawSg(); } }));
          });
        };
        drawSg();
        var sdBox = el('div', { class: 'fat-seg' });
        var drawSd = function () {
          var on = hasStatus(st.template);
          sdBox.innerHTML = '';
          [[true, '▣ ' + t('statusOn')], [false, '⊘ ' + t('statusOff')]].forEach(function (x) {
            sdBox.appendChild(el('button', { type: 'button', class: x[0] === on ? 'on' : '', text: x[1], onclick: function () { st.template = withStatus(st.template, x[0]); drawSd(); } }));
          });
        };
        drawSd();
        var cdBox = el('div', { class: 'fat-seg' });
        var drawCd = function () {
          cdBox.innerHTML = '';
          [['nq', '▦ ' + t('codeQr'), (cfg.layout || {}).qr !== false], ['nb', '▮▯▮ ' + t('codeBc'), (cfg.layout || {}).barcode !== false]].forEach(function (x) {
            if (!x[2]) return;
            var on = hasFlagOn(st.template, x[0]);
            cdBox.appendChild(el('button', { type: 'button', class: on ? 'on' : '', text: (on ? '✓ ' : '⊘ ') + x[1], onclick: function () { st.template = withFlag(st.template, x[0], !on); drawCd(); } }));
          });
        };
        drawCd();
        var lgSel = el('select', { onchange: function (e) { st.lang = e.target.value; } }, [['tr', 'langTr'], ['en', 'langEn'], ['ar', 'langAr']].map(function (x) { return opt(x[0], t(x[1]), st.lang === x[0]); }));

        // ---- v1.61: döviz çevirisi ----
        // Seçilen kur ile fiyatı hesaplarken kullanılan kur ayrı tutulur.
        var pref = jparse(st.meta.fx_options, null) || {};
        var savedFxDay = jparse(st.meta.fx_day, null);
        if (!savedFxDay || !invoiceDay(savedFxDay.date) || !invoiceRateMap(savedFxDay.rates)) savedFxDay = null;
        var FX = { date: savedFxDay ? savedFxDay.date : st.date, snapshot: savedFxDay, selected: false,
          man: Object.assign({ USD: 1 }, savedFxDay && savedFxDay.kind === 'manual' ? savedFxDay.rates : pref.man || {}),
          manual: !!pref.manual, live: !!pref.live, missing: false, busy: false, receipts: [], readingReceipt: false,
          receipt: savedFxDay && savedFxDay.receipt || null };
        var issueDate = el('input', { type: 'date', required: true, 'aria-label': t('fxInvoiceDate'), value: st.date, oninput: function () {
          st.date = issueDate.value;
          if (!FX.selected && !FX.snapshot) { FX.date = st.date; drawFx(); }
        } });
        var fxBox = el('div', { class: 'field span-2 fat-fx' });
        var fxRate = function (c) {
          if (c === 'USD') return 1;
          if (FX.manual) return num(FX.man[c]);
          return FX.snapshot && FX.snapshot.date === FX.date ? num(FX.snapshot.rates[c]) : 0;
        };
        var fxPrice = function (n, c) { var p = Math.pow(10, DEC[c] === 0 ? 0 : 4); return Math.round(n * p) / p; };
        // v1.62 kâr: kalemin kârsız fiyatı ve oranı it.mk = {b, r}; fiyat = b × (1 + r/100). Kâr hep b'den hesaplanır (üst üste binmez).
        var mkBase = function (it) { return it.mk ? num(it.mk.b) : num(it.price); };
        var setBase = function (it, b) { if (it.mk) { it.mk.b = b; it.price = fxPrice(b * (1 + num(it.mk.r) / 100), st.currency); } else it.price = b; };
        var mkSet = function (it, r) {
          r = num(r);
          if (!r) { if (it.mk) { it.price = num(it.mk.b); delete it.mk; } return; }
          var b = mkBase(it); it.mk = { b: b, r: r }; it.price = fxPrice(b * (1 + r / 100), st.currency);
        };
        var hasPrice = function (it) { return String(it.name || '').trim() && (it.mk ? num(it.mk.b) > 0 : num(it.price) > 0); };
        var fxUsed = function () {
          var u = {}; st.items.forEach(function (it) { if (it.fx && it.fx.c !== st.currency) u[it.fx.c] = 1; });
          if (st.discFx && st.discFx.c !== st.currency) u[st.discFx.c] = 1;
          if (st.payFx && st.payFx.c !== st.currency) u[st.payFx.c] = 1;
          return Object.keys(u);
        };
        var fxText = function () {
          var steps = new Set();
          function add(pt, to) {
            if (!(pt.k > 0)) return;
            var base = to === 'USD' ? to : pt.c, code = to === 'USD' ? pt.c : to;
            var rate = to === 'USD' ? 1 / pt.k : pt.k;
            var exact = rate.toLocaleString(st.lang === 'tr' ? 'tr-TR' : 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: 8 });
            steps.add('1 ' + base + ' = ' + exact + ' ' + code);
          }
          function record(fx) {
            if (!fx) return;
            add(fx, fx.via ? fx.via.c : st.currency);
            if (fx.via) add(fx.via, st.currency);
          }
          st.items.forEach(function (it) { record(it.fx); });
          record(st.discFx); record(st.payFx);
          return Array.from(steps).join(' · ');
        };

        function applyInvoiceFx(converted, to) {
          Object.assign(st, converted, { currency: to });
          if (discountAmountIn && discountAmountIn.validity.valid) discountAmountIn.value = st.discount == null ? '' : String(st.discount);
          if (payIn && payTouched) payIn.value = st.pay_amount == null ? '' : String(st.pay_amount);
          drawItems();
        }
        function reprice(rates, force) {
          if (lockedCurrency || (!force && !FX.live) || !fxUsed().length) return;
          applyInvoiceFx(invoiceFxDraft(st, st.currency, st.currency, rates), st.currency);
          drawCash();
        }
        function attachSnapshot(snapshot, applyDate) {
          var different = FX.snapshot?.date !== snapshot.date;
          if (applyDate || different && fxUsed().length) reprice(snapshot.rates, true);
          FX.snapshot = Object.assign({}, snapshot, { receipt: FX.receipt });
          FX.missing = false;
          drawDayValue();
        }
        async function withMarket(action, refresh, applyDate) {
          if (FX.busy) return;
          var date = invoiceDay(FX.date);
          if (!date || date > today()) { toast(t('fxDateChoose'), 'error'); return; }
          FX.busy = true; FX.missing = false; drawFx();
          if (tbody) tbody.setAttribute('aria-busy', 'true');
          try {
            var snapshot;
            if (FX.manual) {
              var man = invoiceRateMap(FX.man);
              if (man) snapshot = { date: date, rates: man, kind: 'manual', source: '' };
            } else if (FX.snapshot?.date === date && !refresh && FX.snapshot.kind !== 'manual') {
              snapshot = FX.snapshot;
            } else snapshot = await findDayRates(date);
            if (!fxChoices.isConnected) return;
            if (!snapshot) { FX.missing = true; return; }
            attachSnapshot(snapshot, applyDate);
            action(snapshot.rates);
          } catch (e) {
            if (fxChoices.isConnected) { FX.missing = true; toast(t(e.message === 'rate' ? 'fxMissing' : 'fxMarketError'), 'error'); }
          } finally {
            FX.busy = false;
            if (tbody) tbody.removeAttribute('aria-busy');
            drawFx();
          }
        }
        function chooseFxDate(value, receipt) {
          var date = invoiceDay(value);
          if (!date || date > today()) { toast(t('fxDateChoose'), 'error'); drawFx(); return; }
          if (FX.date !== date && FX.manual) FX.man = { USD: 1 };
          FX.date = date;
          FX.selected = true;
          FX.receipt = receipt || (FX.snapshot?.date === date ? FX.snapshot.receipt : null);
          FX.missing = false;
          withMarket(function () {}, false, true);
        }
        function addReceiptDate(proposal) {
          if (!proposal || FX.receipts.some(function (saved) { return saved.date === proposal.date && saved.ref === proposal.ref; })) return;
          FX.receipts.push(proposal);
          FX.receipts.sort(function (a, b) { return a.date.localeCompare(b.date); });
        }
        async function readFxReceipt(bytes, type, name) {
          var S = window.FalconShamDekont;
          if (!S || FX.readingReceipt) return;
          FX.readingReceipt = true; drawFx();
          try {
            var receipt = await S.read(new Uint8Array(await bytes), type || '', name || '', null, null, { offFirst: true, localOnly: true });
            var doc = receipt && receipt.doc, proposal = doc && doc.ref && receiptFxDate(doc);
            if (!proposal) toast(t('fxReceiptMissing'), 'error');
            else addReceiptDate(proposal);
          } catch (e) { toast(t('fxReceiptMissing'), 'error'); }
          finally { FX.readingReceipt = false; drawFx(); }
        }
        function rememberReceiptDates() {
          if (!inv) return;
          q("SELECT t.sc_doc, t.sc_ref FROM invoice_payments p JOIN cash_transactions t ON t.id=p.cash_transaction_id WHERE p.invoice_id=? AND t.sc_doc IS NOT NULL", [inv.id]).then(function (rows) {
            rows.forEach(function (row) { addReceiptDate(receiptFxDate(jparse(row.sc_doc, {}), row.sc_ref)); });
            if (!fxChoices.isConnected) return;
            drawFx();
            if (FX.receipts.length || FX.receipt || !F().files?.read) return;
            return q('SELECT file_path, original_name FROM invoice_files WHERE invoice_id=? ORDER BY id DESC', [inv.id]).then(function (files) {
              if (!fxChoices.isConnected) return;
              var file = files.find(function (item) { return /sham[ _-]*cash|شام[ _-]*كاش/i.test(item.original_name || '') && /\.(pdf|png|jpe?g|webp)$/i.test(item.original_name || ''); });
              if (!file) return;
              return readFxReceipt(Promise.resolve(F().files.read(file.file_path)).then(function (r) {
                if (!r || r.ok === false) throw new Error('receipt');
                return r.ok ? r.data : r;
              }), '', file.original_name);
            });
          }).catch(function () {});
        }
        function useMarket(from, to) {
          if (pendingMergeRates()) { toast(t('mergeFinishRates'), 'error'); return; }
          function apply(draft) {
            applyInvoiceFx(draft, to); drawCash();
            toast(t('fxDone', { n: st.items.filter(function (it) { return it.name; }).length, c: to }));
          }
          // Yanlış para biriminde girilmiş kalemleri düzeltirken zaten çevrilmiş fiyatlara dokunma.
          if (from !== st.currency && (fxUsed().length || st.items.some(mergeSource))) {
            return withMarket(function (rates) {
              var onlyNew = function (it) { return it.fx || mergeSource(it) ? it : invoiceFxItem(it, from, to, rates); };
              apply({ items: st.items.map(onlyNew), discount: st.discount, discFx: st.discFx, pay_amount: st.pay_amount, payFx: st.payFx });
            });
          }
          if (from !== to && from === st.currency && (!FX.selected || FX.snapshot?.date === FX.date)) {
            // Asıl veya ara para birimine dönüş çevrimdışı da çalışır.
            try {
              var restored = invoiceFxDraft(st, from, to, {});
              apply(restored); drawFx(); return;
            } catch (err) { if (err.message !== 'rate') throw err; }
          }
          return withMarket(function (rates) { apply(invoiceFxDraft(st, from, to, rates)); });
        }
        function convertLinePrice(it, from, refs, productPrice) {
          if (from === st.currency || FX.busy || lockedCurrency) return;
          var before = it.price, markup = it.mk, to = st.currency;
          if (productPrice == null && (!(num(before) > 0) || it.fx)) return;
          return withMarket(function (rates) {
            if (!st.items.includes(it) || it.price !== before || it.mk !== markup) return;
            var entry = it;
            if (productPrice != null) {
              entry = Object.assign({}, it, { price: productPrice, fx: null });
              if (markup) entry.mk = { b: productPrice, r: markup.r };
            }
            Object.assign(it, invoiceFxItem(entry, from, to, rates));
            if (refs.price) refs.price.value = it.price;
            if (refs.mk) refs.mk();
            if (refs.fx) refs.fx();
            recalc();
            if (productPrice == null) toast(t('fxRowDone', { c: to }));
          });
        }
        function rowCurrency(it, refs, priceInput) {
          var actions = el('div', { class: 'fat-fx-line', role: 'group', 'aria-label': t('currency') });
          refs.fx = function () {
            actions.replaceChildren();
            var source = mergeSource(it);
            if (source && source.c !== st.currency) {
              var hint = t('fxOriginal', { amount: source.p === '' ? source.c : money(source.p, source.c) });
              hint += ' · ' + (source.k ? (source.date ? t('fxRatesFor', { d: dmy(source.date) }) : t('mergeManualRate')) : t('mergePending'));
              actions.appendChild(el('span', { class: 'muted small', text: hint }));
              actions.appendChild(el('button', { type: 'button', class: 'btn small', text: t('mergeLineRate'),
                onclick: function () { editMergeRates([it], source.date); } }));
            } else if (it.fx) {
              actions.appendChild(el('span', { class: 'muted small', text: t('fxOriginal', { amount: money(it.fx.p, it.fx.c) }) }));
              if (it.fx.via) actions.appendChild(el('span', { class: 'muted small', text: t('fxVia', { amount: money(it.fx.via.p, it.fx.via.c) }) }));
            } else if (!lockedCurrency && num(it.price) > 0) {
              CUR.filter(function (c) { return c !== st.currency; }).forEach(function (c) {
                var label = t('fxRowFrom', { from: c, to: st.currency });
                actions.appendChild(el('button', { type: 'button', 'aria-label': label, title: label, class: 'btn small',
                  text: c + ' → ' + st.currency, onclick: function (e) {
                    var btn = e.currentTarget;
                    if (FX.busy) return;
                    btn.disabled = true;
                    Promise.resolve(convertLinePrice(it, c, refs)).finally(function () { btn.disabled = false; });
                  } }));
              });
            }
          };
          refs.fx();
          return el('div', null, [mergeRatePending(it) ? null : mkCell(it, refs, priceInput), actions]);
        }
        function switchCurrency(to) {
          if (to === st.currency || lockedCurrency || FX.busy || pendingMergeRates()) return;
          if (!st.items.some(function (it) { return num(it.price) || it.fx || mergeSource(it); }) && !num(st.discount) && !num(st.pay_amount)) {
            st.currency = to; drawItems(); drawFx(); drawCash();
          } else useMarket(st.currency, to);
        }
        function switchCurrencyChain(from, to) {
          if (st.currency !== from || lockedCurrency || FX.busy || pendingMergeRates()) return;
          var route = [from, 'USD', to].join(' → ');
          function convert(rates) {
            var intermediate = invoiceFxDraft(st, from, 'USD', rates, 6);
            return invoiceFxDraft(intermediate, 'USD', to, rates);
          }
          function apply(draft) {
            applyInvoiceFx(draft, to); drawCash();
            toast(t('fxChainDone', { route: route }));
          }
          // İlk fiyat ve ara fiyat kayıtlıysa aynı kurla geriye dönülebilir.
          if (FX.selected && FX.snapshot?.date !== FX.date) return withMarket(function (rates) { apply(convert(rates)); });
          var restored;
          try { restored = convert({}); }
          catch (err) {
            if (err.message !== 'rate') throw err;
            return withMarket(function (rates) { apply(convert(rates)); });
          }
          apply(restored); drawFx();
        }
        var fxFrom = st.currency === 'TRY' ? 'USD' : 'TRY';

        var appliedInfo, dayValue, lastTotal;
        function drawDayValue() {
          if (!dayValue) return;
          var rates = FX.snapshot && FX.snapshot.date === FX.date && invoiceRateMap(FX.snapshot.rates);
          dayValue.replaceChildren();
          if (!rates || !rates[st.currency] || !Number.isFinite(lastTotal)) return;
          dayValue.appendChild(el('span', { text: t('fxOtherAmounts') }));
          CUR.filter(function (c) { return c !== st.currency && rates[c]; }).forEach(function (c) {
            dayValue.appendChild(el('b', { dir: 'ltr', text: money(rnd(lastTotal * rates[c] / rates[st.currency], c), c) }));
          });
        }
        function showApplied() {
          if (!appliedInfo) return;
          var text = fxUsed().length && (fxText() || st.meta.fx_rate);
          appliedInfo.textContent = text ? t('fxApplied') + ' · ' + text : '';
          appliedInfo.hidden = !text;
        }
        function drawFx() {
          drawFxChoices();
          fxBox.innerHTML = '';

          var picker = el('input', { type: 'date', class: 'fat-rate-date', max: today(), value: FX.date, disabled: FX.busy, 'aria-label': t('fxDate'),
            onchange: function () { chooseFxDate(picker.value); } });
          fxBox.appendChild(el('div', { class: 'fat-fx-cv' }, [el('label', { class: 'fat-fx-i' }, [el('span', { text: t('fxDate') }), picker]),
            el('button', { type: 'button', class: 'btn small', disabled: FX.busy, text: t('fxUseInvoiceDate'), onclick: function () { chooseFxDate(st.date); } })]));
          var receiptInput = el('input', { type: 'file', hidden: true, accept: '.pdf,image/jpeg,image/png,image/webp',
            onchange: function () {
              var file = receiptInput.files[0]; if (!file) return;
              readFxReceipt(file.arrayBuffer(), file.type, file.name);
            } });
          fxBox.appendChild(el('div', { class: 'fat-fx-cv', role: 'group', 'aria-label': t('fxReceiptSuggested') }, [
            receiptInput,
            el('button', { type: 'button', class: 'btn small', disabled: FX.busy || FX.readingReceipt, text: t(FX.readingReceipt ? 'fxReceiptLooking' : 'fxReceipt'), onclick: function () { receiptInput.click(); } })
          ].concat(FX.receipts.map(function (p) {
            return el('button', { type: 'button', class: 'btn small', disabled: FX.busy || (FX.snapshot?.date === p.date && FX.snapshot?.receipt?.ref === p.ref),
              text: t('fxReceiptUse', { d: dmy(p.date) }) + (p.ref ? ' · ' + p.ref : ''), onclick: function () { chooseFxDate(p.date, p); } });
          }))));
          var mode = el('div', { class: 'fat-seg fat-fx-mode', role: 'group', 'aria-label': t('fxTitle') });
          [false, true].forEach(function (manual) {
            var active = FX.manual === manual;
            mode.appendChild(el('button', { type: 'button', text: t(manual ? 'fxHand' : 'fxAuto'), class: active ? 'on' : '',
              'aria-pressed': String(active), disabled: FX.busy || active, onclick: function () {
                FX.manual = manual;
                if (manual) {
                  FX.man = Object.assign({ USD: 1 }, FX.snapshot?.date === FX.date ? FX.snapshot.rates : {});
                  drawFx();
                } else withMarket(function () {}, true, true);
              } }));
          });
          fxBox.appendChild(el('div', { class: 'fat-fx-h', style: 'flex-wrap:wrap' }, [
            el('span', { class: 'field-label', text: t('fxTitle') }), mode, el('span', { class: 'sp' }),
            FX.manual ? null : el('button', { type: 'button', class: 'btn small', disabled: FX.busy, title: t('fxRefresh'),
              text: FX.busy ? '⏳ ' + t('fxBusy') : '↻ ' + t('fxRefresh'), onclick: function () { chooseFxDate(FX.date); } })
          ]));
          var row = el('div', { class: 'fat-fx-r', dir: 'ltr' });
          CUR.filter(function (c) { return c !== 'USD'; }).forEach(function (c) {
            var x = el('input', { type: 'number', step: 'any', min: '0', dir: 'ltr', inputmode: 'decimal', 'aria-label': '1 USD → ' + c,
              value: fxRate(c) > 0 ? String(fxRate(c)) : '', readOnly: !FX.manual, disabled: FX.busy,
              oninput: function () { if (FX.manual) FX.man[c] = num(x.value); },
              onchange: function () {
                if (!FX.manual || FX.busy) return;
                FX.man[c] = num(x.value);
                x.classList.toggle('bad', !(FX.man[c] > 0));
                var rates = invoiceRateMap(FX.man);
                if (rates && invoiceDay(FX.date) && FX.date <= today()) {
                  try { attachSnapshot({ date: FX.date, rates: rates, kind: 'manual', source: '' }, true); drawRateStatus(); }
                  catch (e) { toast(t('fxMissing'), 'error'); }
                }
              } });
            row.appendChild(el('label', { class: 'fat-fx-i' }, [el('span', { text: '1 USD =' }), x, el('span', { text: curLbl(c) })]));
          });
          fxBox.appendChild(row);
          appliedInfo = el('div', { class: 'field-hint', dir: 'auto' });
          fxBox.appendChild(appliedInfo); showApplied();
          var srcSel = el('select', { onchange: function (e) { fxFrom = e.target.value; } }, CUR.filter(function (c) { return c !== st.currency; }).map(function (c) { return opt(c, curLbl(c), fxFrom === c); }));
          if (fxFrom === st.currency) fxFrom = srcSel.value;
          fxBox.appendChild(el('div', { class: 'fat-fx-cv' }, [el('span', { text: t('fxFromLbl') }), srcSel,
            el('button', { type: 'button', class: 'btn small primary', text: '⇄ ' + t('fxConvertTo', { c: st.currency }), disabled: FX.busy || lockedCurrency, onclick: function () { useMarket(srcSel.value, st.currency); } })]));
          var chain = el('div', { class: 'fat-fx-cv', role: 'group', 'aria-label': t('fxChain') }, [el('span', { text: t('fxChain') })]);
          [['TRY', 'SYP'], ['SYP', 'TRY']].forEach(function (route) {
            var from = route[0], to = route[1], available = st.currency === from && !lockedCurrency;
            chain.appendChild(el('button', { type: 'button', class: 'btn small fat-fx-chain' + (available ? ' primary' : ''), dir: 'ltr',
              'data-from': from, disabled: FX.busy || !available, text: from + ' → USD → ' + to, onclick: function () { switchCurrencyChain(from, to); } }));
          });
          fxBox.appendChild(chain);
          if (st.currency === 'USD' && !lockedCurrency) fxBox.appendChild(el('div', { class: 'field-hint', text: t('fxChainHint') }));

          dayValue = el('div', { class: 'fat-fx-cv', 'aria-live': 'polite' });
          fxBox.appendChild(dayValue); drawDayValue();
          statusBox = el('div', { class: 'field-hint', role: 'status' });
          fxBox.appendChild(statusBox); drawRateStatus();
          if (FX.selected && FX.snapshot?.date !== FX.date && !FX.busy) fxBox.appendChild(el('button', { class: 'btn small', type: 'button',
            text: t('fxDateCancel'), onclick: function () {
              FX.date = FX.snapshot?.date || st.date; FX.receipt = FX.snapshot?.receipt || null;
              FX.selected = false; FX.missing = false; drawFx();
            } }));
        }
        var statusBox;
        function drawRateStatus() {
          if (!statusBox) return;
          var active = FX.snapshot && FX.snapshot.date === FX.date;
          var kind = active && FX.snapshot.kind;
          var source = !active ? '' : kind === 'manual' ? t('fxManual') : kind === 'local' ? t('fxSameDay') : [FX.snapshot.source, kind === 'archive' ? t('fxArchive') : ''].filter(Boolean).join(' · ');
          statusBox.textContent = FX.busy ? t('fxBusy') : FX.missing ? t('fxDateMissing') :
            active ? t('fxRateSaved') + ' · ' + t('fxRatesFor', { d: dmy(FX.date) }) + ' · ' + source : t('fxHint');
        }
        drawFx();

        // ---- kalemler ----
        var tbody = el('tbody');
        var totBox = el('div', { class: 'fat-tot' });
        var targetLabel = el('span', { class: 'field-label' });
        var targetStatus = el('div', { class: 'field-hint', role: 'status' });
        var targetInput = el('input', { type: 'text', inputmode: 'decimal', dir: 'ltr', oninput: function () { targetStatus.textContent = ''; },
          onkeydown: function (e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); e.stopPropagation(); applyTarget(); } } });
        var targetBox = el('div', { class: 'fat-mk fat-target' }, [
          el('div', { class: 'fat-mk-r' }, [el('label', { class: 'fat-mk-r', style: 'margin:0' }, [targetLabel, targetInput]),
            el('button', { type: 'button', class: 'btn small primary', text: t('totalApply'), onclick: applyTarget })]), targetStatus
        ]);
        var liveTotal = el('strong', { dir: 'ltr' });
        var liveTotalBox = el('div', { class: 'fat-editor-total', role: 'status', 'aria-atomic': 'true' }, [
          el('span', { text: t('grand') }), liveTotal
        ]);
        var editedNumbers = new WeakMap();
        function markNumber(it, key, mark) {
          if (!editedNumbers.has(it)) editedNumbers.set(it, new Set());
          editedNumbers.get(it).add(key);
          mark.hidden = false;
        }
        function numberField(input, mark) {
          return el('span', { class: 'fat-edit-num' }, [input, mark]);
        }
        function validItemNumbers() {
          var invalid = tbody.querySelector('input[type="number"]:invalid');
          if (!invalid) return true;
          invalid.reportValidity();
          return false;
        }
        var mergeRatesBox = el('div', { class: 'actions' });
        function editMergeRates(rows, date) {
          var codes = Array.from(new Set(rows.map(function (it) { return mergeSource(it).c; })));
          openMergeRates(codes, st.currency, function (rates) {
            Object.assign(st, applyMergedRates(st, rows, rates));
            if (discountAmountIn && discountAmountIn.validity.valid && !st.discountPct) discountAmountIn.value = st.discount == null ? '' : String(rnd(num(st.discount), st.currency));
            drawItems(); drawCash();
          }, false, date);
        }
        function drawMergeRates() {
          mergeRatesBox.replaceChildren();
          var rows = st.items.filter(function (it) {
            var source = mergeSource(it);
            return !!(source && source.c !== st.currency);
          });
          if (!rows.length) return;
          mergeRatesBox.appendChild(el('button', { type: 'button', class: 'btn small', text: t('mergeAllRates'),
            onclick: function () { editMergeRates(rows); } }));
          if (pendingMergeRates()) mergeRatesBox.appendChild(el('span', { class: 'field-hint', text: t('mergeFinishRates') }));
        }
        function billableItems() { return st.items.filter(function (it) { return String(it.name || '').trim(); }); }
        function discountFor(items) {
          return st.discountPct ? rnd(invoiceSubtotal(items, st.currency) * st.discountPct / 100, st.currency) : num(st.discount);
        }
        function editorTotals(items) {
          var tt = calcTotals(items, discountFor(items), vatOn ? st.tax_rate : 0, st.currency, perLine);
          tt.rounding = st.currency === st.roundingCurrency && tt.total === st.roundingBase ? st.rounding : 0;
          tt.total = rnd(tt.total + tt.rounding, st.currency);
          return tt;
        }
        function applyTarget() {
          var target = targetAmount(targetInput.value), c = st.currency, items = billableItems();
          if (target == null) { targetStatus.textContent = t('totalBad'); return; }
          if (inv && target < num(inv.paid)) { targetStatus.textContent = t('totalPaid', { a: money(inv.paid, c) }); return; }
          if (FX.busy || pendingMergeRates() || !validItemNumbers() || !validDiscount()) { targetStatus.textContent = t('totalUnavailable'); return; }
          if (target === editorTotals(items).total) { targetStatus.textContent = t('totalSame'); return; }
          var plan = targetInvoiceTotal(items, discountFor(items), vatOn ? st.tax_rate : 0, c, perLine, target);
          if (!plan) { targetStatus.textContent = t('totalUnavailable'); return; }
          if (plan.markup) {
            items.forEach(function (it, i) {
              it.price = plan.items[i].price;
              if (plan.items[i].mk) it.mk = plan.items[i].mk; else delete it.mk;
            });
          }
          st.rounding = plan.rounding; st.roundingBase = plan.baseTotal; st.roundingCurrency = c;
          setDiscount(plan.discount, false);
          if (plan.markup) drawItems();
          targetStatus.textContent = t(plan.markup ? 'totalMarkup' : 'totalDiscount', { r: pctTxt(plan.markup || plan.discountRate), a: money(plan.discount, c) });
        }
        function recalc() {
          showApplied();
          var c = st.currency, pending = pendingMergeRates(), tt = editorTotals(billableItems().filter(function (it) { return !mergeRatePending(it); }));
          targetLabel.textContent = t('totalTarget') + ' (' + c + ')';
          if (targetStatus.dataset.applied !== String(tt.total)) targetStatus.textContent = '';
          targetStatus.dataset.applied = String(tt.total);
          st.rounding = tt.rounding;
          if (kvSum) drawKvSum(tt);
          drawDiscount(tt);
          var k = tt.subtotal > 0 ? (tt.subtotal - tt.discount) / tt.subtotal : 0;
          st.items.forEach(function (it, i) {
            var amount = num(it.qty) * num(it.price), l = rnd(amount, c);
            var cell = tbody.querySelector('[data-l="' + i + '"]'); if (cell) cell.textContent = mergeRatePending(it) ? t('mergePending') : fmt(l, c);
            var vc = tbody.querySelector('[data-v="' + i + '"]'); if (vc) vc.textContent = mergeRatePending(it) ? '—' : fmt(rnd(amount * k * num(it.vat) / 100, c), c);
          });
          totBox.innerHTML = '';
          totBox.appendChild(el('div', null, [el('span', { text: t(pending ? 'mergePartial' : 'subtotal') }), el('b', { dir: 'ltr', text: money(tt.subtotal, c) })]));
          if (tt.discount) totBox.appendChild(el('div', null, [el('span', { text: t('discount') }), el('b', { dir: 'ltr', text: '− ' + money(tt.discount, c) })]));
          Object.keys(tt.byRate).sort(function (a, b) { return b - a; }).forEach(function (rt) {
            if (!tt.byRate[rt].tax && !num(rt)) return;
            totBox.appendChild(el('div', null, [el('span', { text: (perLine ? t('vatCalc') : t('tax')) + ' (%' + num(rt) + ')' }), el('b', { dir: 'ltr', text: money(tt.byRate[rt].tax, c) })]));
          });
          if (tt.rounding) totBox.appendChild(el('div', null, [el('span', { text: t('totalRounding') }), el('b', { dir: 'ltr', text: money(tt.rounding, c) })]));
          var grand = pending ? '—' : money(tt.total, c);
          if (liveTotal.textContent !== grand) liveTotal.textContent = grand;
          totBox.appendChild(el('div', { class: 'g' }, [el('span', { text: t('grand') }), el('b', { dir: 'ltr', text: grand })]));
          var mp = mkProfit(); if (mp.n) totBox.appendChild(el('div', { class: 'mk' }, [el('span', { text: t('mkTot') + ' (' + mp.n + ')' }), el('b', { dir: 'ltr', text: '+ ' + money(mp.a, c) })]));
          drawMkSum();
          st._total = tt.total; lastTotal = tt.total; drawDayValue();
          if (payIn && !payTouched) payIn.value = tt.total ? String(tt.total) : '';
        }
        var prodLabel = function (p) { return (p.code ? p.code + ' · ' : '') + p.name + (p.sale_price != null ? ' · ' + money(p.sale_price, p.cost_currency || st.currency) : ''); };
        function applyProduct(it, p, refs, force) {
          it.product_id = p.id;
          if ((force || !it.code) && p.code) { it.code = p.code; if (refs.code) refs.code.value = p.code; }
          if ((force || !it.unit) && p.unit && p.unit !== 'pcs') { it.unit = p.unit; if (refs.unit) refs.unit.value = p.unit; }
          if ((force || !it.depot) && p.depot) { it.depot = p.depot; if (refs.depot) refs.depot.value = p.depot; }
          if (perLine && p.vat_rate != null && (force || it.vat == null || it.vat === '' || num(it.vat) === dVat)) { it.vat = p.vat_rate; if (refs.vat) refs.vat.value = p.vat_rate; }
          if (!mergeSource(it) && (force || it.price === '' || it.price == null || num(it.price) === 0) && p.sale_price != null) {
            if (!p.cost_currency || p.cost_currency === st.currency) { setBase(it, num(p.sale_price)); delete it.fx; if (refs.price) refs.price.value = it.price; }
            else if (CUR.indexOf(p.cost_currency) >= 0) convertLinePrice(it, p.cost_currency, refs, num(p.sale_price));
            if (refs.mk) refs.mk();
            if (refs.fx) refs.fx();
          }
          recalc();
        }
        // v1.62: satır başına kâr (fiyatın yanındaki ％ düğmesi)
        var mkPop = null;
        var mkClose = function () { if (mkPop) { mkPop.remove(); mkPop = null; document.removeEventListener('mousedown', mkOut, true); document.removeEventListener('keydown', mkKey, true); window.removeEventListener('scroll', mkClose, true); } };
        var mkKey = function (e) { if (e.key === 'Escape' && mkPop) { e.stopPropagation(); e.preventDefault(); mkClose(); } };
        var mkOut = function (e) { if (mkPop && !mkPop.contains(e.target) && !(mkPop._b && mkPop._b.contains(e.target))) mkClose(); };
        var pctTxt = function (r) { return String(Math.round(num(r) * 100) / 100).replace('.', lang() === 'tr' ? ',' : '.'); };
        function mkCell(it, refs, pIn) {
          var btn = el('button', { type: 'button', class: 'fat-mk-b', tabindex: '-1' });
          var wrap = el('div', { class: 'fat-pw' }, [numberField(pIn, refs.priceMark), btn]);
          refs.mk = function () {
            btn.className = 'fat-mk-b' + (it.mk ? ' on' : '');
            btn.textContent = it.mk ? '+%' + pctTxt(it.mk.r) : '％';
            btn.title = it.mk ? t('mkBase') + ': ' + money(num(it.mk.b), st.currency) + ' · +%' + pctTxt(it.mk.r) : t('mkLine');
          };
          refs.mk();
          var done = function (r) {
            mkSet(it, r); pIn.value = it.price === '' || it.price == null ? '' : String(it.price); markNumber(it, 'price', refs.priceMark); refs.mk(); mkClose(); recalc();
          };
          btn.onclick = function () {
            if (mkPop && mkPop._b === btn) { mkClose(); return; }
            mkClose();
            var x = el('input', { type: 'number', step: 'any', dir: 'ltr', value: it.mk ? String(it.mk.r) : (st._mkR || ''), placeholder: '15',
              onkeydown: function (e) { if (e.key === 'Enter') { e.preventDefault(); ok(); } else if (e.key === 'Escape') { e.stopPropagation(); mkClose(); } } });
            var ok = function () { var r = num(x.value); if (!(r > -100) || !String(x.value).trim()) { toast(t('mkBad'), 'error'); x.focus(); return; } done(r); };
            mkPop = el('div', { class: 'fat-mk-p' }, [
              el('b', { text: t('mkLine') }),
              el('div', { class: 'fat-mk-r' }, [el('span', { text: '%' }), x, el('button', { type: 'button', class: 'btn small primary', text: t('mkApply'), onclick: ok })]),
              el('div', { class: 'fat-mk-r' }, [5, 10, 15, 20, 25].map(function (v) { return el('button', { type: 'button', class: 'fat-mk-c', text: '%' + v, onclick: function () { done(v); } }); })),
              it.mk ? el('div', { class: 'b', text: t('mkBase') + ': ' + money(num(it.mk.b), st.currency) }) : null,
              it.mk ? el('button', { type: 'button', class: 'btn small', text: '⊘ ' + t('mkClear'), onclick: function () { done(0); } }) : null
            ]);
            mkPop._b = btn;
            document.body.appendChild(mkPop);
            var rc = btn.getBoundingClientRect(), pw = mkPop.offsetWidth, ph = mkPop.offsetHeight, rtl = getComputedStyle(btn).direction === 'rtl';
            var lx = rtl ? rc.left : rc.right - pw; lx = Math.max(8, Math.min(lx, window.innerWidth - pw - 8));
            var ty = rc.bottom + 4; if (ty + ph > window.innerHeight - 8) ty = Math.max(8, rc.top - ph - 4);
            mkPop.style.left = lx + 'px'; mkPop.style.top = ty + 'px';
            if (document.documentElement.dir === 'rtl' || lang() === 'ar') mkPop.dir = 'rtl';
            window.addEventListener('scroll', mkClose, true);
            document.addEventListener('keydown', mkKey, true);
            document.addEventListener('mousedown', mkOut, true);
            setTimeout(function () { try { x.focus(); x.select(); } catch (e) {} }, 0);
          };
          return wrap;
        }
        // v1.62: toplu kâr paneli
        var mkBox = el('div', { class: 'fat-mk' });
        var mkSum = el('span', { class: 'fat-mk-s' });
        var mkProfit = function () {
          var n = 0, a = 0;
          st.items.forEach(function (it) { if (it.mk && String(it.name || '').trim()) { n++; a += num(it.qty) * (num(it.price) - num(it.mk.b)); } });
          return { n: n, a: rnd(a, st.currency) };
        };
        function drawMkSum() {
          var p = mkProfit();
          mkSum.className = 'fat-mk-s' + (p.n ? '' : ' z');
          mkSum.textContent = p.n ? t('mkSum', { n: p.n, a: money(p.a, st.currency) }) : t('mkNone');
        }
        function drawMk() {
          mkBox.innerHTML = '';
          var rIn = el('input', { type: 'number', step: 'any', dir: 'ltr', placeholder: '15', value: st._mkR || '', oninput: function (e) { st._mkR = e.target.value; chips(); } });
          var chipBox = el('span', { class: 'fat-mk-r', style: 'margin:0' });
          var chips = function () {
            chipBox.innerHTML = '';
            [5, 10, 15, 20, 25, 30].forEach(function (v) {
              chipBox.appendChild(el('button', { type: 'button', class: 'fat-mk-c' + (num(st._mkR) === v ? ' on' : ''), text: '%' + v, onclick: function () { st._mkR = String(v); rIn.value = st._mkR; chips(); } }));
            });
          };
          chips();
          var applyAll = function () {
            var r = num(rIn.value);
            if (!String(rIn.value).trim() || !(r > -100) || !r) { toast(t('mkBad'), 'error'); rIn.focus(); return; }
            var n = 0;
            st.items.forEach(function (it) { if (hasPrice(it)) { mkSet(it, r); n++; } });
            if (!n) { toast(t('mkEmpty'), 'error'); return; }
            mkClose(); drawItems(); toast(t('mkDone', { n: n, r: pctTxt(r) }));
          };
          var clearAll = function () {
            var n = 0; st.items.forEach(function (it) { if (it.mk) { mkSet(it, 0); n++; } });
            mkClose(); drawItems(); if (n) toast(t('mkRemoved'));
          };
          mkBox.appendChild(el('span', { class: 'field-label', text: '📈 ' + t('mkTitle') }));
          mkBox.appendChild(el('div', { class: 'fat-mk-r' }, [el('span', { text: t('mkRate') }), rIn, chipBox]));
          mkBox.appendChild(el('div', { class: 'fat-mk-r' }, [
            el('button', { type: 'button', class: 'btn small primary', text: '＋ ' + t('mkAll'), onclick: applyAll }),
            el('button', { type: 'button', class: 'btn small', text: '⊘ ' + t('mkClearAll'), onclick: clearAll }),
            mkSum
          ]));
          mkBox.appendChild(el('div', { class: 'field-hint', text: t('mkHint') }));
          drawMkSum();
        }
        drawMk();
        var discountBox = el('section', { class: 'fat-mk fat-discount', 'aria-label': t('discTitle') });
        var discountAmountLabel = el('span');
        var discountSummary = el('span', { class: 'fat-mk-s', 'aria-live': 'polite' });
        var discountError = el('div', { class: 'field-hint', role: 'status', hidden: true });
        function readDiscount(inpt, percentage) {
          var raw = inpt.value.trim(), value = Number(raw.replace(',', '.'));
          var valid = !raw || (/^(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(raw) && Number.isFinite(value) && (!percentage || value <= 100));
          if (!valid) {
            var message = t(percentage ? 'discBadRate' : 'discBadFixed');
            inpt.setCustomValidity(message); inpt.setAttribute('aria-invalid', 'true');
            discountError.textContent = message; discountError.hidden = false;
            return;
          }
          setDiscount(value, percentage, inpt);
        }
        function setDiscount(value, percentage, edited) {
          st.discountPct = percentage ? value : 0;
          st.discount = !percentage && value > 0 ? value : '';
          st.discFx = null;
          if (edited !== discountRateIn) discountRateIn.value = st.discountPct ? String(st.discountPct) : '';
          if (edited !== discountAmountIn) discountAmountIn.value = st.discount === '' ? '' : String(st.discount);
          [discountRateIn, discountAmountIn].forEach(function (inpt) { inpt.setCustomValidity(''); inpt.removeAttribute('aria-invalid'); });
          discountError.hidden = true;
          recalc();
        }
        var discountRateIn = el('input', { type: 'text', inputmode: 'decimal', dir: 'ltr', placeholder: '0',
          value: st.discountPct || '', oninput: function () { readDiscount(discountRateIn, true); } });
        var discountAmountIn = el('input', { type: 'text', inputmode: 'decimal', dir: 'ltr', placeholder: '0',
          value: st.discount || '', oninput: function () { readDiscount(discountAmountIn, false); } });
        var discountPresets = [5, 10, 15, 20, 25, 30].map(function (rate) {
          return el('button', { type: 'button', class: 'fat-mk-c', text: '%' + rate, 'data-rate': rate,
            onclick: function () { setDiscount(rate, true); } });
        });
        var removeDiscount = el('button', { type: 'button', class: 'btn small', text: '⊘ ' + t('discClear'),
          onclick: function () { setDiscount(0, false); } });
        discountBox.append(
          el('span', { class: 'field-label', text: t('discTitle') }),
          el('div', { class: 'fat-mk-r' }, [el('label', { class: 'fat-mk-r', style: 'margin:0' }, [el('span', { text: t('discRate') }), discountRateIn])].concat(discountPresets)),
          el('div', { class: 'fat-mk-r' }, [el('label', { class: 'fat-mk-r', style: 'margin:0' }, [discountAmountLabel, discountAmountIn]), removeDiscount, discountSummary]),
          discountError, el('div', { class: 'field-hint', text: t('discHint') })
        );
        function drawDiscount(tt) {
          discountAmountLabel.textContent = t('discFixed', { c: st.currency });
          discountPresets.forEach(function (button) {
            var active = st.discountPct === Number(button.dataset.rate);
            button.classList.toggle('on', active); button.setAttribute('aria-pressed', String(active));
          });
          var rate = st.discountPct ? '%' + pctTxt(st.discountPct) + ' · ' : '';
          discountSummary.textContent = tt.discount ? t('discApplied', { a: rate + money(tt.discount, st.currency) }) : t('discNone');
          discountSummary.className = 'fat-mk-s' + (tt.discount ? '' : ' z');
        }
        function validDiscount() {
          var invalid = [discountRateIn, discountAmountIn].find(function (inpt) { return !inpt.validity.valid; });
          if (!invalid) return true;
          invalid.focus();
          return false;
        }
        // v1.72: «KDV ekle» (Kâr ekle gibi): oran + hazır oranlar → tüm kalemler (kalem bazında KDV açıksa her kaleme, değilse faturanın KDV oranına); kaldır = KDV'siz
        var kvBox = el('div', { class: 'fat-mk fat-kv' }), kvSum = el('span', { class: 'fat-mk-s' });
        function drawKvSum(tt) {
          var c = st.currency;
          tt = tt || editorTotals(billableItems());
          var rates = {}; if (vatOn) { if (perLine) st.items.forEach(function (it) { if (String(it.name || '').trim()) rates[num(it.vat)] = 1; }); else rates[num(st.tax_rate)] = 1; }
          var rs = Object.keys(rates);
          var on = vatOn && tt.tax > 0;
          kvSum.className = 'fat-mk-s' + (on ? '' : ' z');
          kvSum.textContent = !on ? t('kdvYok') : rs.length === 1 ? t('kvSum', { r: pctTxt(num(rs[0])).replace(/^%/, ''), a: money(tt.tax, c) }) : t('kvSumMix', { a: money(tt.tax, c) });
        }
        function drawKv() {
          kvBox.innerHTML = '';
          if (st._kvR == null) st._kvR = vatOn ? String(perLine ? (st.items[0] && st.items[0].vat != null ? st.items[0].vat : dVat) : num(st.tax_rate) || '') : '';
          var rIn = el('input', { type: 'number', step: 'any', min: '0', max: '100', dir: 'ltr', placeholder: '20', value: st._kvR || '', oninput: function (e) { st._kvR = e.target.value; chips(); } });
          var chipBox = el('span', { class: 'fat-mk-r', style: 'margin:0' });
          var chips = function () {
            chipBox.innerHTML = '';
            [1, 8, 10, 18, 20].forEach(function (v) {
              chipBox.appendChild(el('button', { type: 'button', class: 'fat-mk-c' + (String(st._kvR).trim() !== '' && num(st._kvR) === v ? ' on' : ''), text: '%' + v, onclick: function () { st._kvR = String(v); rIn.value = st._kvR; chips(); } }));
            });
          };
          chips();
          var applyAll = function () {
            var r = num(rIn.value);
            if (!String(rIn.value).trim() || !(r > 0) || r > 100) { toast(t('kvBad'), 'error'); rIn.focus(); return; }
            if (!vatOn) setVat(true);
            if (perLine) st.items.forEach(function (it) { it.vat = r; });
            else { st.tax_rate = r; var ti = taxField && taxField.querySelector('input'); if (ti) ti.value = String(r); }
            drawItems(); recalc(); toast(t('kvDone', { r: pctTxt(r).replace(/^%/, '') }));
          };
          var clearAll = function () { if (vatOn) setVat(false); recalc(); toast(t('kvRemoved')); };
          kvBox.appendChild(el('span', { class: 'field-label', text: '🧾 ' + t('kvTitle') }));
          kvBox.appendChild(el('div', { class: 'fat-mk-r' }, [el('span', { text: t('kvRate') }), rIn, chipBox]));
          kvBox.appendChild(el('div', { class: 'fat-mk-r' }, [
            el('button', { type: 'button', class: 'btn small primary', text: '＋ ' + t('kvAll'), onclick: applyAll }),
            el('button', { type: 'button', class: 'btn small', text: '⊘ ' + t('kvClear'), onclick: clearAll }),
            kvSum
          ]));
          kvBox.appendChild(el('div', { class: 'field-hint', text: t('kvHint') }));
          drawKvSum();
        }
        var translatingItems = false;
        var targetLang = el('select', { 'aria-label': t('productTarget') }, [['tr', 'langTr'], ['en', 'langEn'], ['ar', 'langAr']].map(function (l) { return opt(l[0], t(l[1]), l[0] === st.lang); }));
        var translateStatus = el('span', { class: 'muted small', role: 'status' });
        function translateItems(items) {
          if (translatingItems) return;
          var rows = items.filter(function (it) { return String(it.name || '').trim(); }).map(function (it) {
            return { row: it, current: it.name, original: it.x && it.x[originalNameKey] || it.name };
          });
          if (!rows.length) return;
          translatingItems = true;
          var language = targetLang.value;
          translateStatus.textContent = t('pvNamesBusy');
          Promise.resolve().then(function () {
            return translateNames(rows.map(function (x) { return x.original; }), language, null, true);
          }).then(function (result) {
            if (!targetLang.isConnected) return;
            if (targetLang.value !== language) { translateStatus.textContent = ''; return; }
            var changed = 0;
            rows.forEach(function (x) {
              if (!st.items.includes(x.row) || x.row.name !== x.current) return;
              var value = Object.hasOwn(result.map, x.original) && result.map[x.original];
              if (!value || value === x.original || value === x.current) return;
              x.row.x = Object.assign({}, x.row.x, { [originalNameKey]: x.original });
              x.row.name = value;
              changed++;
            });
            if (changed) drawItems();
            translateStatus.textContent = t(changed === rows.length ? 'productTranslated' : 'productCheck', { n: changed });
          }).catch(function () { translateStatus.textContent = t('productCheck', { n: 0 }); })
            .finally(function () { translatingItems = false; });
        }
        function restoreItem(it) {
          it.name = it.x[originalNameKey]; delete it.x[originalNameKey]; drawItems();
        }
        function drawItems() {
          mkClose();
          drawMergeRates();
          drawFxChoices();
          tbody.innerHTML = '';
          st.items.forEach(function (it, i) {
            var refs = {};
            var sug = el('div', { class: 'fat-sug', hidden: true });
            var fit = function () { nm.style.height = 'auto'; nm.style.height = (nm.scrollHeight + 2) + 'px'; };
            var first = function () { return String(it.name || '').split('\n')[0].trim(); };
            var matchProduct = function () {
              var p = null, n = low(first());
              for (var j = 0; j < products.length; j++) if (low(products[j].name) === n) { p = products[j]; break; }
              if (p) applyProduct(it, p, refs, false); else it.product_id = null;
            };
            var showSug = function (all) {
              sug.innerHTML = '';
              var qq = low(first());
              if (!all && !qq) { sug.hidden = true; return; }
              var list = products.filter(function (p) { var n = low(p.name); return n && (all || n.indexOf(qq) >= 0 || low(p.code).indexOf(qq) >= 0) && p.name !== it.name; }).slice(0, 12);
              if (!list.length) { sug.hidden = true; return; }
              list.forEach(function (p) {
                sug.appendChild(el('div', { class: 'o', text: prodLabel(p), onmousedown: function (e) {
                  e.preventDefault(); if (it.x) delete it.x[originalNameKey]; it.name = p.name; nm.value = p.name; sug.hidden = true; fit(); applyProduct(it, p, refs, true); recalc();
                } }));
              });
              sug.hidden = false;
            };
            var nm = el('textarea', { class: 'nm', rows: '1', value: it.name || '', autocomplete: 'off', placeholder: t('itemName'), title: t('itemNameHint'),
              oninput: function (e) { it.name = e.target.value; fit(); matchProduct(); showSug(false); recalc(); },
              onkeydown: function (e) {
                if (e.key === 'Escape' && !sug.hidden) { e.stopPropagation(); sug.hidden = true; return; }
                if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.isComposing) { e.preventDefault(); sug.hidden = true; refs.qty.focus(); try { refs.qty.select(); } catch (x) {} }
              },
              onblur: function () { setTimeout(function () { sug.hidden = true; }, 150); } });
            var sugBtn = products.length ? el('button', { type: 'button', class: 'fat-sug-b', tabindex: '-1', title: t('itemPick'), text: '▾', onmousedown: function (e) {
              e.preventDefault(); if (sug.hidden) { nm.focus(); showSug(true); } else sug.hidden = true;
            } }) : null;
            requestAnimationFrame(fit);
            var numIn = function (key, cls) {
              var mark = el('span', { class: 'fat-edit-check', text: '✓', title: t('lineTotalUpdated'),
                'aria-label': t('lineTotalUpdated'), 'data-edit-confirm': key, hidden: !editedNumbers.get(it)?.has(key) });
              var x = el('input', { class: cls, type: 'number', step: 'any', min: '0', max: key === 'vat' ? '100' : null,
                dir: 'ltr', value: it[key] == null ? '' : String(it[key]),
                oninput: function () {
                  if (!x.validity.valid) {
                    mark.hidden = true;
                    x.setAttribute('aria-invalid', 'true');
                    return;
                  }
                  x.removeAttribute('aria-invalid');
                  if (num(it[key]) !== num(x.value)) markNumber(it, key, mark);
                  else if (editedNumbers.get(it)?.has(key)) mark.hidden = false;
                  var changed = String(it[key] ?? '') !== x.value;
                  it[key] = x.value;
                  if (key === 'price' && changed) {
                    delete it.fx;
                    if (it.mk) { delete it.mk; if (refs.mk) refs.mk(); }
                    if (refs.fx) refs.fx();
                  }
                  recalc();
                },
                onkeydown: function (e) {
                  if (e.key !== 'Enter' || e.isComposing) return;
                  e.preventDefault();
                  if (x.reportValidity()) x.blur();
                }
              });
              refs[key] = x;
              refs[key + 'Mark'] = mark;
              return key === 'price' ? x : numberField(x, mark);
            };
            var txtIn = function (key, cls, ltr) {
              var x = el('input', { class: cls, dir: ltr ? 'ltr' : null, value: it[key] || '', oninput: function (e) {
                it[key] = e.target.value;
                // stok kodu yazılınca kayıtlı ürün bulunursa bilgileri gelir
                if (key === 'code') { var v = String(e.target.value).trim(); var p = v && products.filter(function (x2) { return x2.code === v; })[0]; if (p) { if (!String(it.name || '').trim()) { it.name = p.name; nm.value = p.name; fit(); } applyProduct(it, p, refs, false); recalc(); } }
              } });
              refs[key] = x; return x;
            };
            var cells = cols.map(function (f) {
              switch (f.k) {
                case 'no': return el('td', { class: 'no', text: String(i + 1) });
                case 'depot': return el('td', null, [txtIn('depot', 'dp')]);
                case 'code': return el('td', null, [txtIn('code', 'cd', true)]);
                case 'name': return el('td', { class: 'nmc' }, [nm, sugBtn, sug, el('div', { class: 'actions' }, [
                  el('button', { type: 'button', class: 'btn small', text: t('productTranslate'), onclick: function () { translateItems([it]); } }),
                  it.x && it.x[originalNameKey] ? el('button', { type: 'button', class: 'btn small', text: t('productRestore'), title: it.x[originalNameKey], onclick: function () { restoreItem(it); } }) : null
                ])]);
                case 'qty': return el('td', null, unitCol ? [numIn('qty', 'q')] : [el('div', { class: 'fat-qu' }, [numIn('qty', 'q'), txtIn('unit', 'u')])]);
                case 'unit': return el('td', null, [txtIn('unit', 'u')]);
                case 'price': return el('td', null, [rowCurrency(it, refs, numIn('price', 'p'))]);
                case 'amount': return el('td', { class: 'l', 'data-l': String(i), dir: 'ltr' });
                case 'vat': return el('td', null, [numIn('vat', 'v')]);
                case 'vat_amount': return el('td', { class: 'l', 'data-v': String(i), dir: 'ltr' });
                default: it.x = it.x || {}; return el('td', null, [el('input', { class: 'cx', value: it.x[f.k] || '', oninput: function (e) { it.x = it.x || {}; it.x[f.k] = e.target.value; } })]);
              }
            });
            cells.push(el('td', null, [el('button', { type: 'button', class: 'icon-btn tiny danger', title: t('removeItem'), text: '✕', onclick: function () { st.items.splice(i, 1); if (!st.items.length) st.items.push(newItem()); drawItems(); } })]));
            tbody.appendChild(el('tr', null, cells));
          });
          recalc();
        }
        var headTr = function () { return el('tr', null, cols.map(function (f) {
          return el('th', { class: 'h-' + f.k, style: f.k === 'amount' || f.k === 'vat_amount' ? 'text-align:end' : null, text: fLabel('cols', f, lang()) + (f.k === 'qty' && !unitCol ? ' / ' + fLabel('cols', { k: 'unit' }, lang()) : '') });
        }).concat([el('th')])); };
        var itemsHead = el('thead', null, [headTr()]);
        var itemsTable = el('table', { class: 'fat-items' }, [itemsHead, tbody]);
        // v1.61.2: KDV'li / KDV'siz (yalnız bu fatura; KDV sütunları ve toplamdaki KDV satırları kalkar)
        var taxField = null;
        var vtBox = el('div', { class: 'fat-seg' });
        function setVat(on) {
          vatOn = on; st.template = withVat(st.template, on); perLine = on && perLine0;
          if (perLine) st.items.forEach(function (it) { if (it.vat == null || it.vat === '') it.vat = dVat; });
          cols = calcCols(); itemsHead.innerHTML = ''; itemsHead.appendChild(headTr());
          if (taxField) taxField.style.display = perLine || !vatOn ? 'none' : '';
          drawVt(); drawItems(); if (kvSum) drawKvSum();
        }
        function drawVt() {
          vtBox.innerHTML = '';
          [[true, '％ ' + t('vatOn')], [false, '⊘ ' + t('vatOff')]].forEach(function (x) {
            vtBox.appendChild(el('button', { type: 'button', class: x[0] === vatOn ? 'on' : '', text: x[1], onclick: function () { if (x[0] !== vatOn) setVat(x[0]); } }));
          });
        }
        drawVt();
        drawKv();

        // gelir kaydı (yalnız yeni faturada; sonra "Kasaya işle")
        var cashBox = el('div', { class: 'fat-cash span-2' });
        var payIn = null, payTouched = st.pay_amount !== '';
        function drawCash() {
          cashBox.innerHTML = '';
          if (!isNew) return;
          accountsFor(st.currency).then(function (accs) {
            cashBox.innerHTML = '';
            cashBox.appendChild(el('div', { class: 'field-label', text: t('cashTitle') }));
            var seg = el('div', { class: 'segmented' }, [
              el('button', { type: 'button', class: st.cash ? 'active' : '', text: '✓ ' + t('cashYes'), onclick: function () { st.cash = true; drawCash(); } }),
              el('button', { type: 'button', class: st.cash ? '' : 'active', text: '⏳ ' + t('cashNo'), onclick: function () { st.cash = false; drawCash(); } })
            ]);
            cashBox.appendChild(seg);
            cashBox.appendChild(el('div', { class: 'field-hint', text: st.cash ? t('cashYesHint') : t('cashNoHint') }));
            if (st.cash) {
              if (!accs.length) { cashBox.appendChild(el('div', { class: 'notice error', text: t('noAccount') })); return; }
              if (!st.account_id || !accs.some(function (a) { return String(a.id) === String(st.account_id); })) st.account_id = accs[0].id;
              payIn = el('input', { type: 'number', step: 'any', min: '0', dir: 'ltr', value: payTouched ? st.pay_amount : (st._total ? String(st._total) : ''), oninput: function (e) { payTouched = true; st.pay_amount = e.target.value; st.payFx = null; } });
              cashBox.appendChild(el('div', { class: 'form', style: 'margin-top:8px' }, [
                field(t('account'), el('select', { onchange: function (e) { st.account_id = e.target.value; } }, accs.map(function (a) { return opt(a.id, a.name, String(a.id) === String(st.account_id)); }))),
                field(t('payAmount'), payIn, { hint: t('payAmountHint') })
              ]));
            } else payIn = null;
          });
        }
        var inpS = function (k, attrs) {
          var a = Object.assign({ value: st[k] == null ? '' : String(st[k]), oninput: function (e) { st[k] = e.target.value; if (attrs && attrs.after) attrs.after(); } }, attrs || {});
          delete a.after; var tag = a.tag || 'input'; delete a.tag; var x = el(tag, a); if (tag === 'textarea') x.value = st[k] || ''; return x;
        };

        var invoiceFooter = footerFields(st.footer);
        var footerBox = el('section', { class: 'field span-2 fat-invoice-footer', 'aria-label': t('footTitle') }, [
          el('h3', { class: 'section-title', text: t('footTitle') }),
          invoiceFooter.node,
          el('div', { class: 'fat-footer-actions' }, [
            el('button', { type: 'button', class: 'btn small', text: '+ ' + t('footAdd'), onclick: function () { invoiceFooter.add(); } }),
            el('button', { type: 'button', class: 'btn small', text: t('footRead'), onclick: function () {
              pickPdf(function (data) { invoiceFooter.append(data.footer); }, { footerOnly: true });
            } })
          ])
        ]);
        var pdfBtn = el('button', { type: 'button', class: 'btn fat-pdfbtn', text: '📄 ' + t('fromPdf'), title: t('fromPdfHint'), onclick: function () {
          var hasItems = st.items.some(function (x) { return String(x.name || '').trim(); });
          pickPdf(function (data) {
            m.close();
            // v1.71: kalemler eklenebilir (yerine konmaz), müşteri istenirse aktarılır, okunan belge özel dosya olur
            var prior = data._priorMoney; delete data._priorMoney;
            if (data._append) data.items = prior.items.filter(function (x) { return String(x.name || '').trim(); }).concat(data.items || []);
            data.pay_amount = prior.pay_amount; data.payFx = prior.payFx;
            if (data.discount == null) { data.discount = prior.discount; data.discFx = prior.discFx; if (!data._append) data.discountPct = 0; }
            else data.discountPct = 0;
            data._files = (st._files || []).concat(data._files || []);
            data.footer = appendInvoiceFooters(invoiceFooter.parts(), data.footer || []);
            data.meta.fx_options = JSON.stringify({ manual: FX.manual, live: FX.live, man: FX.man });
            if (FX.snapshot) data.meta.fx_day = JSON.stringify(FX.snapshot);
            openEditor(inv, Object.assign({}, st, data, { meta: Object.assign({}, st.meta, data.meta || {}), cx: Object.assign({}, st.cx, data.cx || {}) }));
          }, { hasItems: hasItems, hasCust: !!String(st.customer || '').trim(), draft: Object.assign({}, st, { discount: discountFor(billableItems()) }), lockedCurrency: lockedCurrency });
        } });
        var mergeDocButton = el('button', { type: 'button', class: 'btn', text: t('mergeDocument'), onclick: function () {
          pickPdf(function (data) {
            var target = { currency: st.currency, customer: st.customer, items: st.items, discount: discountFor(billableItems()), tax_rate: st.tax_rate, vatOn: vatOn };
            var imported = { currency: data.currency, customer: data.customer, items: data.items, discount: data.discount, tax_rate: data.tax_rate };
            withMergeRates([target, imported], st.currency, function (draft) {
              if (draft.customer !== String(st.customer).trim()) Object.assign(draft, { person_id: null, customer_id: null, phone: '', email: '', address: '', tax_no: '', cx: {} });
              var meta = Object.assign({}, st.meta);
              if (FX.snapshot) meta.fx_day = JSON.stringify(FX.snapshot);
              meta.fx_options = JSON.stringify({ manual: FX.manual, live: FX.live, man: FX.man });
              var next = Object.assign({}, st, draft, { _merged: true, meta: meta,
                _files: (st._files || []).concat(data._files || []), footer: appendInvoiceFooters(invoiceFooter.parts(), data.footer || []) });
              m.close(); openEditor(inv, next);
            });
          }, { mergeDocument: true });
        } });
        var form = el('div', { class: 'form' }, [
          el('div', { class: 'span-2 fat-sec' }, [el('h3', { class: 'section-title', text: t('secCustomer') }), custLbl, el('span', { class: 'sp' }), pdfBtn, mergeDocButton]),
          st._merged ? el('div', { class: 'field-hint span-2', text: t('mergeReview') }) : null,
          st._copyFrom ? el('div', { class: 'field-hint span-2', text: t('copyHint') }) : null,
          field(t('cName'), custWrap, { span: 2, group: true })
        ].concat(custFields).concat([
          el('h3', { class: 'section-title span-2', text: t('secInfo') })
        ]).concat(metaFields).concat([
          field(t('fxInvoiceDate'), issueDate), field(t('currency'), fxChoices), field(t('template'), tplSel), field(t('lang'), lgSel), fxBox,
          field(t('signField'), sgBox, { span: 2, group: true, hint: t('signFieldHint') }),
          field(t('statusField'), sdBox, { span: 2, group: true, hint: t('statusFieldHint') }),
          field(t('vatField'), vtBox, { span: 2, group: true, hint: t('vatFieldHint') }),
          (cfg.layout || {}).qr !== false || (cfg.layout || {}).barcode !== false ? field(t('codeField'), cdBox, { span: 2, group: true, hint: t('codeFieldHint') }) : null,
          el('div', { class: 'field span-2' }, [el('span', { class: 'field-label', text: t('items') }), el('div', { class: 'actions' }, [el('label', null, [t('productTarget'), targetLang]), el('button', { type: 'button', class: 'btn small', text: t('productTranslateAll'), onclick: function () { translateItems(st.items); } }), translateStatus]), mergeRatesBox, el('div', { class: 'fat-items-wrap' }, [itemsTable]),
            el('div', null, [el('button', { type: 'button', class: 'btn small', text: t('addItem'), onclick: function () { st.items.push(newItem()); drawItems(); var ins = tbody.querySelectorAll('tr:last-child textarea'); if (ins[0]) ins[0].focus(); } })]), mkBox, discountBox, kvBox]),
          (taxField = field(t('taxRate'), inpS('tax_rate', { type: 'number', step: 'any', min: '0', max: '100', dir: 'ltr', after: recalc }))),
          el('div', { class: 'span-2' }, [targetBox, totBox]),
          field(t('note'), inpS('note', { tag: 'textarea', rows: 2 }), { span: 2 }),
          footerBox,
          inv && inv.status !== 'cancelled' ? el('div', { class: 'span-2 actions' }, [el('button', { type: 'button', class: 'btn', text: t('payments'), onclick: function () { openPay(inv); } })]) : null,
          cashBox
        ]).concat(dls));
        var itemsOut = function () {
          return billableItems().map(function (it) {
            var o = { name: it.name, qty: num(it.qty), unit: it.unit || '', price: num(it.price), product_id: it.product_id || null };
            if (it.code) o.code = it.code; if (it.depot) o.depot = it.depot;
            if (perLine) o.vat = num(it.vat);
            if (it.fx && it.fx.c !== st.currency) o.fx = it.fx;
            if (it.mk && num(it.mk.r)) o.mk = { b: num(it.mk.b), r: num(it.mk.r) };
            if (it.x) { var x = {}; Object.keys(it.x).forEach(function (k) { if (String(it.x[k] || '').trim()) x[k] = it.x[k]; }); if (Object.keys(x).length) o.x = x; }
            return o;
          });
        };
        var metaOut = function () {
          var o = {};
          Object.keys(st.meta).forEach(function (k) { if (k !== 'fx_rate' && k !== 'fx_options' && k !== 'fx_day' && String(st.meta[k] || '').trim()) o[k] = String(st.meta[k]).trim(); });
          if (st.discFx) o.fx_discount = JSON.stringify(st.discFx);
          if (st.discountPct) o.discount_percent = String(st.discountPct);
          var rounding = editorTotals(billableItems()).rounding;
          if (rounding) o.target_rounding = String(rounding);
          var footer = invoiceFooterParts(invoiceFooter.parts());
          if (footer.length) o.invoice_footer = JSON.stringify(footer);
          if (FX.manual || FX.live || FX.man.TRY || FX.man.SYP) o.fx_options = JSON.stringify({ manual: FX.manual, live: FX.live, man: FX.man });
          if (FX.snapshot) o.fx_day = JSON.stringify(FX.snapshot);
          if (FX.snapshot && !fxUsed().length) o.fx_rate = ['TRY', 'SYP'].filter(function (c) { return FX.snapshot.rates[c]; }).map(function (c) { return '1 USD = ' + FX.snapshot.rates[c] + ' ' + c; }).join(' · ');
          if (fxUsed().length) { var fxs = fxText() || st.meta.fx_rate; if (fxs) o.fx_rate = fxs; }
          Object.keys(st.cx).forEach(function (k) { if (String(st.cx[k] || '').trim()) o['c.' + k] = String(st.cx[k]).trim(); });
          return o;
        };
        var custExtra = function () {
          var o = { extra: {} };
          custF.forEach(function (f) { if (CMAP[f.k]) return; var v = String(st.cx[f.k] || '').trim(); if (f.custom) { if (v) o.extra[f.k] = v; } else if (v) o[f.k] = v; });
          if (!Object.keys(o.extra).length) delete o.extra;
          return o;
        };
        var saving = false;
        var submit = function (withPdf, btn) {
          if (saving) return;
          if (translatingItems) { toast(t('pvNamesBusy')); return; }
          if (pendingMergeRates()) { toast(t('mergeFinishRates'), 'error'); return; }
          if (FX.busy || !validItemNumbers() || !validDiscount()) return;
          if (!invoiceDay(st.date)) { issueDate.focus(); return; }
          if (FX.selected && FX.snapshot?.date !== FX.date) { toast(t('fxDateWaitSave'), 'error'); return; }
          if (!String(st.customer).trim()) { toast(t('errCustomer'), 'error'); custIn.focus(); return; }
          var items = itemsOut();
          if (!items.length) { toast(t('errItems'), 'error'); return; }
          saving = btn.disabled = true;
          var payload = {
            id: inv ? inv.id : undefined, number: st.number, date: st.date, due_date: st.due_date, customer: { name: String(st.customer).trim(), id: st.person_id || undefined }, customer_id: st.customer_id || null,
            customer_phone: st.phone, customer_email: st.email, customer_address: st.address, customer_tax: st.tax_no, customer_extra: custExtra(), currency: st.currency, items: items,
            discount: discountFor(items), tax_rate: perLine || !vatOn ? 0 : num(st.tax_rate), note: st.note, template: st.template, lang: st.lang, meta: metaOut(),
            save_customer: st._merged && !st.customer_id ? false : undefined, save_products: st._merged ? false : undefined,
            record_cash: isNew && st.cash, account_id: st.account_id ? Number(st.account_id) : null, pay_amount: payTouched ? num(st.pay_amount) : ''
          };
          run('saveInvoice', payload, t('saved')).then(function (res) {
            if(res && pre?._orderKey) window.FalconDesk?.converted(pre._orderKey,res.id);
            // v1.73: son seçimler sonraki yeni faturanın varsayılanı olur
            try {
              var lm = {}; ['scenario', 'inv_type', 'customization', 'campaign', 'cargo'].forEach(function (k) { lm[k] = String(st.meta[k] || '').trim(); });
              lm.issue_time = String(st.meta.issue_time || '').trim() ? 'auto' : ''; // v1.77: oluşma zamanı silindiyse sonraki faturada da boş
              var fv = st.items.filter(function (x) { return String(x.name || '').trim() && x.vat != null && x.vat !== ''; })[0];
              Promise.resolve(sset('invoice_last', JSON.stringify({ meta: lm, currency: st.currency, template: st.template, lang: st.lang, tax_rate: st.tax_rate, vat: fv ? num(fv.vat) : (LAST.vat != null ? LAST.vat : null) }))).catch(function () {});
            } catch (e) {}
            // v1.71: bekleyen özel dosyalar (belgeden okunan belge / yeni faturaya eklenenler)
            if (res && res.id && st._files.length) run('addInvoiceFiles', { invoice_id: res.id, files: st._files.slice() }).then(function () { load(); }, function () {});
            if (isNew && st._merged) { mergeSelected.clear(); updateMergeButton(); }
            m.close(); load();
            if (withPdf && res && res.id) q('SELECT * FROM invoices WHERE id = ?', [res.id]).then(function (x) { if (x[0]) openPreview(x[0]); });
          }, function () { saving = btn.disabled = false; });
        };
        // kaydetmeden önizleme: düzenleyicideki bilgilerden taslak fatura
        var nextNo = function () {
          if (String(st.number).trim()) return Promise.resolve(String(st.number).trim());
          if (!isNew) return Promise.resolve(inv.number);
          var pfx = (cfg.prefix || 'FAL') + '-' + String(st.date || today()).slice(0, 4) + '-';
          return q('SELECT number FROM invoices WHERE number LIKE ?', [pfx + '%']).then(function (rs) {
            var mx = 0; rs.forEach(function (x) { var n = parseInt(String(x.number).slice(pfx.length), 10); if (n > mx) mx = n; });
            return pfx + String(mx + 1).padStart(4, '0');
          }).catch(function () { return pfx + '0001'; });
        };
        var draftInv = function (no) {
          var c = st.currency, items = itemsOut();
          var tt = editorTotals(items);
          var paid = inv ? inv.paid || 0 : (st.cash ? Math.min(tt.total, payTouched ? rnd(num(st.pay_amount), c) : tt.total) : 0);
          var status = inv && inv.status === 'cancelled' ? 'cancelled' : paid >= tt.total && tt.total > 0 ? 'paid' : paid > 0 ? 'partial' : 'pending';
          return { number: no, date: st.date, due_date: st.due_date, customer_name: String(st.customer).trim() || '—', customer_phone: st.phone, customer_email: st.email,
            customer_address: st.address, customer_tax: st.tax_no, currency_code: c, items: JSON.stringify(items), subtotal: tt.subtotal, discount: tt.discount, tax_rate: perLine || !vatOn ? 0 : num(st.tax_rate),
            tax: tt.tax, total: tt.total, paid: paid, status: status, template: st.template, lang: st.lang, note: st.note, meta: JSON.stringify(metaOut()) };
        };
        var showPreview = function () {
          if (pendingMergeRates()) { toast(t('mergeFinishRates'), 'error'); return; }
          if (!validItemNumbers() || !validDiscount()) return;
          nextNo().then(function (no) {
            openPreview(draftInv(no), {
              tag: '✎ ' + t('previewDraft'),
              onChange: function (tp, lg) { st.template = tp; st.lang = lg; tplSel.value = tplOf(tp); lgSel.value = lg; drawSg(); drawSd(); drawCd(); },
              extra: function (getM) {
                return [
                  el('button', { type: 'button', class: 'btn', text: t('save'), onclick: function () { getM().close(); submit(false, b1); } }),
                  el('button', { type: 'button', class: 'btn primary', text: '⬇ ' + t('saveAndPdf'), onclick: function () { getM().close(); submit(true, b2); } })
                ];
              }
            });
          });
        };
        var b0 = el('button', { type: 'button', class: 'btn', text: '👁 ' + t('preview'), onclick: function () { showPreview(); } });
        var b1 = el('button', { type: 'button', class: 'btn', text: t('save'), onclick: function (e) { submit(false, e.target); } });
        var b2 = el('button', { type: 'button', class: 'btn primary', text: '⬇ ' + t('saveAndPdf'), onclick: function (e) { submit(true, e.target); } });
        if (!Array.isArray(st._files)) st._files = [];
        var pfSec = el('div', { class: 'fat-pf-sec' }, [el('h3', { class: 'section-title', text: t('pfTitle') }), pfBox(inv ? inv.id : null, st._files, function () { if (inv) load(); })]);
        var title = st._copyFrom ? t('copiedDraft') + ' · ' + st._copyFrom : isNew ? t('newInv') : t('editInv') + ' · ' + inv.number;
        var m = modal(title, [form, pfSec], [liveTotalBox, el('button', { type: 'button', class: 'btn', text: t('close'), onclick: function () { m.close(); } }), b0, b1, b2], 'xwide');
        // v1.77: düzenleyicide bir alanda Enter = Kaydet (çok satırlı alanlar, ürün satırları ve açık seçim listeleri hariç)
        form.addEventListener('keydown', function (e) {
          if (e.key !== 'Enter' || e.defaultPrevented || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return;
          var tg = e.target, tn = tg && tg.tagName;
          if (tn !== 'INPUT' || /^(checkbox|radio|button|submit|file|color|range)$/i.test(tg.type || '')) return;
          if (tg.closest && tg.closest('.fat-items, .fat-sug, .fat-cash, .fat-mk, .fat-kv, .fat-pf-sec, .fat-invoice-footer')) return;
          var acw = tg.closest && tg.closest('.fat-acw'), sg = acw && acw.querySelector('.fat-sug'); if (sg && !sg.hidden) return;
          e.preventDefault(); try { tg.blur(); } catch (x) {}
          if (!b1.disabled) submit(false, b1);
        });
        drawItems(); drawCash(); rememberReceiptDates();
        if (pre && pre._fromPdf) toast(t('pdfApplied'));
        setTimeout(function () { try { if (!st.customer) custIn.focus(); } catch (e) {} }, 30);
      });
    }

    // ----- v1.71: faturaya özel dosyalar (yalnız programda görünür; fatura çıktısına / PDF'e / müşteriye giden hiçbir şeye girmez) -----

    var pfIcon = function (n) { return /\.pdf$/i.test(n) ? '📕' : /\.(jpe?g|png|webp|gif|heic|bmp)$/i.test(n) ? '🖼' : /\.(xlsx?|csv|ods)$/i.test(n) ? '📊' : /\.(docx?|odt|rtf|txt)$/i.test(n) ? '📄' : /\.(zip|rar|7z)$/i.test(n) ? '🗜' : '📎'; };
    // invId: kayıtlı fatura (dosya hemen eklenir) · pending: henüz eklenmemiş dosyalar (fatura kaydedilince eklenir)
    function purchaseComparison(invId,file,redraw) {
      const L=(a,b,c)=>({tr:a,en:b,ar:c}[lang()]||a);
      q('SELECT items FROM invoices WHERE id=?',[invId]).then(function(rs){
        const items=jparse(rs[0].items,[]), saved=purchaseData(file.note);
        const supplier=el('input',{value:saved.supplier||''}), content=el('div',{class:'form'}), editors=[];
        const keys=new Map();
        items.forEach(item=>{const key=JSON.stringify([item.name,item.unit||'']);keys.set(key,(keys.get(key)||0)+num(item.qty))});
        (saved.lines||[]).forEach(l=>{if(!keys.has(l.key))keys.set(l.key,0)});
        function row(key,sold){
          const old=(saved.lines||[]).find(l=>l.key===key)||{}, item=JSON.parse(key);
          const title=el('input',{value:old.name||item[0]}), qty=el('input',{type:'number',step:'any',min:0,value:old.qty??'',oninput:draw});
          const diff=el('span',{});function draw(){diff.textContent=L('Alınan − satılan','Purchased − sold','المشتراة − المباعة')+' '+(qty.value===''?'—':num(qty.value)-sold)}
          draw();content.appendChild(el('div',{class:'card'},[el('b',{text:item[0]+' · '+L('Satılan','Sold','المباعة')+' '+sold+' '+item[1]}),field(L('Alış belgesindeki ürün','Item on purchase document','الصنف في مستند الشراء'),title),field(L('Alınan miktar','Purchased quantity','الكمية المشتراة'),qty),diff]));
          editors.push({key,title,qty})
        }
        keys.forEach((v,k)=>row(k,v));
        const add=el('button',{class:'btn',text:L('Başka alış kalemi ekle','Add another purchase item','إضافة صنف شراء آخر'),onclick:()=>row(JSON.stringify(['','',editors.length]),0)});
        const ok=el('button',{class:'btn primary',text:t('save'),onclick:async()=>{
          if(editors.some(e=>!e.qty.validity.valid)){toast(t('payAmount'),'error');return}
          const lines=editors.filter(e=>e.qty.value!=='').map(e=>({key:e.key,name:e.title.value,qty:num(e.qty.value)}));
          ok.disabled=true;try{await run('setInvoiceFileNote',{id:file.id,note:JSON.stringify({kind:'purchaseComparison',note:saved.note||'',supplier:supplier.value,lines})});m.close();redraw()}finally{ok.disabled=false}
        }});
        const m=modal(file.original_name,[field(L('Tedarikçi','Supplier','المورد'),supplier),content,add],[ok],'wide')
      }).catch(e=>toast(String(e),'error'))
    }
    function purchaseData(note){const data=jparse(note,null);return data?.kind==='purchaseComparison'?data:{note:note||'',lines:[]}}

    function pfBox(invId, pending, onChange) {
      var box = el('div', { class: 'fat-pf' }), listEl = el('div', { class: 'fat-pf' });
      var inp = el('input', { type: 'file', multiple: 'multiple', style: 'display:none' });
      var addFiles = function (files) {
        files = Array.prototype.slice.call(files || []);
        if (!files.length) return;
        var out = [], i = 0;
        var next = function () {
          if (i >= files.length) return Promise.resolve();
          var f = files[i++];
          if (f.size > 50 * 1024 * 1024) { toast(t('pfTooBig', { n: f.name }), 'error'); return next(); }
          return f.arrayBuffer().then(function (b) { return saveAnyFile(new Uint8Array(b), f.name || 'dosya'); }).then(function (x) { out.push(x); }, function (e) { toast(t('pfFail') + ' ' + (f.name || '') + ' — ' + String(e && (e.code || e.message) || e), 'error'); }).then(next);
        };
        next().then(function () {
          if (!out.length) return;
          if (invId) return run('addInvoiceFiles', { invoice_id: invId, files: out }).then(function () { toast(t('pfAdded', { n: out.length })); draw(); if (onChange) onChange(); }, function () {});
          out.forEach(function (x) { pending.push(x); });
          toast(t('pfAdded', { n: out.length })); draw(); if (onChange) onChange();
        });
      };
      inp.addEventListener('change', function () { addFiles(inp.files); inp.value = ''; });
      var zone = el('div', { class: 'fat-drop fat-pf-drop', tabindex: '0', text: t('pfDrop'), onclick: function () { inp.click(); } });
      zone.addEventListener('dragover', function (e) { e.preventDefault(); zone.classList.add('on'); });
      zone.addEventListener('dragleave', function () { zone.classList.remove('on'); });
      zone.addEventListener('drop', function (e) { e.preventDefault(); zone.classList.remove('on'); addFiles(e.dataTransfer && e.dataTransfer.files); });
      zone.addEventListener('paste', function (e) { var fs = Array.prototype.slice.call(e.clipboardData && e.clipboardData.items || []).filter(function (x) { return x.kind === 'file'; }).map(function (x) { return x.getAsFile(); }); if (fs.length) { e.preventDefault(); addFiles(fs); } });
      var openF = function (rel) { try { Promise.resolve(F().files.open(rel)).catch(function (e) { toast(String(e && e.message || e), 'error'); }); } catch (e) { toast(String(e && e.message || e), 'error'); } };
      var saveF = function (rel, nm) { try { Promise.resolve(F().files.saveAs(rel, nm)).catch(function () {}); } catch (e) {} };
      function draw() {
        var rowsP = invId ? q('SELECT * FROM invoice_files WHERE invoice_id = ? ORDER BY id', [invId]).catch(function () { return []; }) : Promise.resolve([]);
        rowsP.then(function (rs) {
          listEl.innerHTML = '';
          var all = rs.map(function (x) { return { row: x }; }).concat(pending.map(function (x) { return { pend: x }; }));
          if (!all.length) { listEl.appendChild(el('div', { class: 'muted small', text: t('pfEmpty') })); return; }
          all.forEach(function (o) {
            var rel = o.row ? o.row.file_path : o.pend.relPath, nm = (o.row ? o.row.original_name : o.pend.originalName) || String(rel).split('/').pop();
            var note = el('input', { value: (o.row ? purchaseData(o.row.note).note : o.pend.note) || '', placeholder: t('pfNote'), dir: 'auto', onchange: function (e) {
              if (o.row) run('setInvoiceFileNote', { id: o.row.id, note: (o.row.note = purchaseData(o.row.note).kind ? JSON.stringify({...purchaseData(o.row.note),note:e.target.value}) : e.target.value) }).catch(function () {}); else o.pend.note = e.target.value;
            } });
            listEl.appendChild(el('div', { class: 'fat-pf-row' }, [
              el('span', { text: pfIcon(nm) }), el('span', { class: 'nm', dir: 'auto', text: nm }),
              el('span', { class: 'muted small', text: o.pend ? t('pfPending') : dmy(o.row.created_at) }),
              el('button', { type: 'button', class: 'btn small', text: t('pfOpen'), onclick: function () { openF(rel); } }),
              el('button', { type: 'button', class: 'btn small', text: t('pfSave'), onclick: function () { saveF(rel, nm); } }),
              el('button', { type: 'button', class: 'btn small danger-soft', text: '🗑', title: t('pfDel'), onclick: function () {
                confirmBox(t('pfDelQ', { n: nm })).then(function (ok) {
                  if (!ok) return;
                  if (o.row) run('deleteInvoiceFile', { id: o.row.id }, t('deleted')).then(function () { draw(); if (onChange) onChange(); }, function () {});
                  else { pending.splice(pending.indexOf(o.pend), 1); draw(); }
                });
              } }),
              o.row ? el('button',{class:'btn small',text:({tr:'Alış / satış karşılaştır',en:'Compare purchases and sales',ar:'مقارنة المشتريات والمبيعات'})[lang()],onclick:()=>purchaseComparison(invId,o.row,draw)}) : null, el('div', { class: 'nt' }, [note])
            ]));
          });
        });
      }
      box.appendChild(el('div', { class: 'field-hint', text: t('pfHint') }));
      box.appendChild(listEl);
      box.appendChild(zone);
      box.appendChild(el('div', { class: 'fat-drop-acts' }, [el('button', { type: 'button', class: 'btn', text: t('pfAdd'), onclick: function () { inp.click(); } }), inp]));
      draw();
      return box;
    }
    function openFiles(inv) {
      var m = modal(t('pfTitle') + ' · ' + inv.number, [pfBox(inv.id, [], function () { load(); })], [el('button', { type: 'button', class: 'btn', text: t('close'), onclick: function () { m.close(); } })], '');
    }

    // ----- Belgeden doldur (v1.71: PDF + fotoğraf; sürükle-bırak, yapıştır, kamera) -----
    // opts: { hasItems, hasCust, productsOnly } → importPreview seçenekleri
    // v1.74: birden çok dosya / sayfa seçilebilir (ör. 3 sayfalık teklifin ekran görüntüleri): sırayla okunup tek listede birleşir.
    // Dosya penceresinden tek dosya seçilirse hemen okunur; yapıştırılan / sürüklenen dosyalar listeye eklenir, «Oku» ile başlar.
    function pickPdf(done, opts) {
      opts = opts || {};
      var fin = false, m = null, list = [];
      var go = function (fs) { if (fin || !fs || !fs.length) return; fin = true; cleanup(); if (m) m.close(); readPdf(fs.length === 1 ? fs[0] : fs, done, opts); };
      var ok = function (f) { return f && (/^(application\/pdf|image\/(jpeg|png|webp))$/.test(f.type) || /\.(pdf|jpe?g|png|webp)$/i.test(f.name || '')); };
      var listBox = el('div', { class: 'fat-pick-list' }), readB = el('button', { type: 'button', class: 'btn primary', style: 'display:none', onclick: function () { go(list.slice()); } });
      var draw = function () {
        listBox.innerHTML = '';
        list.forEach(function (f, k) {
          listBox.appendChild(el('div', { class: 'fat-pick-it' }, [
            el('span', { class: 'muted small', dir: 'ltr', text: (k + 1) + '.' }), el('span', { text: (f.name || 'görüntü') + (f.size ? ' · ' + Math.max(1, Math.round(f.size / 1024)) + ' KB' : '') }),
            k > 0 ? el('button', { type: 'button', class: 'btn sm', title: '↑', text: '↑', onclick: function () { var x = list[k - 1]; list[k - 1] = list[k]; list[k] = x; draw(); } }) : null,
            el('button', { type: 'button', class: 'btn sm', title: t('close'), text: '✕', onclick: function () { list.splice(k, 1); draw(); } })
          ]));
        });
        if (list.length) listBox.appendChild(el('div', { class: 'muted small', text: t(list.length > 1 ? 'docListN' : 'docList1', { n: list.length }) }));
        readB.textContent = list.length > 1 ? t('docReadN', { n: list.length }) : t('docRead1');
        readB.style.display = list.length ? '' : 'none';
      };
      var add = function (fs, auto) {
        fs = Array.prototype.slice.call(fs || []).filter(ok); if (!fs.length) return;
        // dosya penceresinden doğrudan seçim ve liste boşken: hemen oku
        if (auto && !list.length) return go(fs);
        Array.prototype.push.apply(list, fs); draw();
      };
      var mkInp = function (cap) {
        var inp = el('input', { type: 'file', accept: 'application/pdf,.pdf,image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp', style: 'display:none' });
        if (cap) inp.setAttribute('capture', 'environment'); else inp.setAttribute('multiple', 'multiple');
        inp.addEventListener('change', function () { add(inp.files, true); inp.value = ''; });
        return inp;
      };
      var i1 = mkInp(false), i2 = mkInp(true);
      var onPaste = function (e) { var fs = e.clipboardData && Array.prototype.slice.call(e.clipboardData.items || []).filter(function (x) { return x.kind === 'file'; }).map(function (x) { var f = x.getAsFile(); if (f && !f.name) try { f = new File([f], 'ekran-' + (list.length + 1) + '.png', { type: f.type || 'image/png' }); } catch (er) {} return f; }); if (fs && fs.length) { e.preventDefault(); add(fs, false); } };
      var cleanup = function () { document.removeEventListener('paste', onPaste, true); };
      document.addEventListener('paste', onPaste, true);
      var zone = el('div', { class: 'fat-drop', tabindex: '0', text: t('docDrop'), onclick: function () { i1.click(); } });
      zone.addEventListener('dragover', function (e) { e.preventDefault(); zone.classList.add('on'); });
      zone.addEventListener('dragleave', function () { zone.classList.remove('on'); });
      zone.addEventListener('drop', function (e) { e.preventDefault(); zone.classList.remove('on'); var fs = e.dataTransfer && e.dataTransfer.files; if (fs && fs.length) add(fs, fs.length > 1); });
      m = modal('📄 ' + t(opts.footerOnly ? 'footRead' : 'docPickT'), [zone, el('div', { class: 'muted small', style: 'margin:6px 0', text: t('docMulti') }), listBox, el('div', { class: 'fat-drop-acts' }, [
        el('button', { type: 'button', class: 'btn', text: t('docPick'), onclick: function () { i1.click(); } }),
        el('button', { type: 'button', class: 'btn', text: t('docCamera'), onclick: function () { i2.click(); } }), readB, i1, i2
      ])], [el('button', { type: 'button', class: 'btn', text: t('close'), onclick: function () { fin = true; cleanup(); m.close(); } })], '');
    }
    // v1.61.2: yapay zeka okurken çevrimdışı okuma da yapılır ve sonucu teyit eder; beklemek istemeyen "Beklemeden çevrimdışı oku"ya basar
    function readPdf(file, done, opts) {
      if (!window.FalconFaturaPdf) { toast(t('pdfNoReader'), 'error'); return; }
      var msg = el('div', { class: 'fat-busy' }, [el('span', { class: 'spin' }), el('span', { text: t('docReading') })]);
      var sub = el('div', { class: 'muted small', style: 'margin-top:6px' });
      var clock = el('span', { class: 'muted small', dir: 'ltr', style: 'margin-inline-start:auto' });
      var ctl = {}, t0 = Date.now(), aiOn = false;
      var skipB = el('button', { type: 'button', class: 'btn', style: 'display:none', text: '⌁ ' + t('pdfSkipAi'), onclick: function () { if (ctl.skipAi) ctl.skipAi(); skipB.disabled = true; } });
      var bm = modal('📄 ' + t('fromPdf'), [msg, sub], [clock, skipB], '');
      var tick = setInterval(function () { var s = Math.round((Date.now() - t0) / 1000); clock.textContent = s >= 3 ? t('pdfSec', { s: s }) : ''; if (aiOn && s >= 8) skipB.style.display = ''; }, 1000);
      var stop = function () { clearInterval(tick); bm.close(); };
      var ocrMsg = '';
      var many = Array.isArray(file) && file.length > 1, P = window.FalconFaturaPdf;
      (many && P.readMany ? P.readMany : function (f, o) { return P.read(Array.isArray(f) ? f[0] : f, o); })(file, { ctl: ctl, forceAi: !!(opts && opts.forceAi), footerOnly: !!(opts && opts.footerOnly), onStep: function (step, model, pg) {
        if (pg && pg.n > 1) clock.title = ''; var pgT = pg && pg.n > 1 ? t('docPage', { i: pg.i + 1, n: pg.n }) + ' · ' : '';
        if (step === 'ocr' || step === 'ocr2') { ocrMsg = pgT + t(step === 'ocr' ? 'docOcr' : 'docOcr2') + (pg && pg.pages > 1 ? ' · ' + pg.page + ' / ' + pg.pages : ''); if (!aiOn) msg.lastChild.textContent = ocrMsg; else sub.textContent = '✦ ' + (model || '') + ' · ' + ocrMsg; return; }
        aiOn = step === 'ai';
        msg.lastChild.textContent = pgT + (step === 'ai' ? t('pdfAi') : step === 'verify' ? t('pdfVerify') : ocrMsg || t('pdfOffline'));
        sub.textContent = step === 'ai' && model ? '✦ ' + model : (Array.isArray(file) ? (file[pg ? pg.i : 0] || {}).name : file.name) || '';
        if (!aiOn) skipB.style.display = 'none';
      } }).then(function (r) {
        stop();

        r._files = Array.isArray(file) ? file : [file]; r._file = r._files[0];
        if (opts && opts.footerOnly) {
          var parts = invoiceFooterParts(r.footer);
          if (!parts.length) { toast(t('footMissing'), 'error'); return; }
          var edit = footerFields(parts);
          var review = modal(t('footTitle'), [edit.node], [
            el('button', { type: 'button', class: 'btn', text: t('close'), onclick: function () { review.close(); } }),
            el('button', { type: 'button', class: 'btn primary', text: t('footApply'), onclick: function () {
              done({ footer: invoiceFooterParts(edit.parts()) }); review.close();
            } })
          ], 'wide');
          return;
        }
        if (!r.items.length && !r.buyer.name && !r.seller.name) { toast(r.warnings.indexOf('scanned') >= 0 && r.kind === 'pdf' && !r.ocr ? t('pdfScanned') : t('docUnreadable'), 'error'); return; }
        return Promise.all([q('SELECT * FROM customers').catch(function () { return []; }), q('SELECT id, name, code, unit, sale_price, cost_currency, vat_rate, depot FROM products').catch(function () { return []; })])
          .then(function (x) { importPreview(r, x[0], x[1], done, opts || {}); });
      }, function (e) { stop(); toast(t('pdfFail') + ' ' + String(e && e.message || e), 'error'); });
    }
    // v1.71: okunan kalemleri ürün kayıtlarına işler (saveProductCard: yeni ürün + fiyat geçmişi; aynı ürün kod > seçilen eşleşme > ad ile tanınır)
    // rows: [{ it, pick }] (yalnız seçili olanlar), cur: belgenin para birimi, upd: kayıtlı ürünün fiyatı güncellensin mi, src: açıklamaya yazılacak kaynak
    function saveProducts(rows, cur, upd, src) {
      var call = function (name, payload) { return Promise.resolve(F().call(name, payload)).then(function (r) { if (!r || !r.ok) { var e = new Error(r && r.error || 'ERR'); e.code = r && r.error; throw e; } return r.data; }); };
      var stat = { a: 0, b: 0, c: 0, skip: 0, err: [] }, seen = {};
      // v1.75: okunan değer kayıt kurallarına uymuyorsa (KDV %0–100, fiyat ≥ 0) o alan boş bırakılır; bir satırın hatası aktarımı durdurmaz
      var okVat = function (v) { if (v == null || v === '') return ''; var n = Number(v); return isFinite(n) && n >= 0 && n <= 100 ? n : ''; };
      var nkey = function (x) { return low(x).replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); };
      var i = 0;
      var next = function () {
        if (i >= rows.length) return stat;
        var o = rows[i++], it = o.it, name = String(it.name || '').trim();
        if (!name) return next();
        var price = it.price == null || it.price === '' ? '' : Number(it.price);
        if (price !== '' && !(isFinite(price) && price >= 0)) price = '';
        var k = it.code ? 'c:' + String(it.code).trim() : 'n:' + nkey(name);
        if (seen[k]) { o.pick = String(seen[k]); return next(); }
        var extra = [];
        if (it.model) extra.push(t('impModel') + ': ' + it.model);
        if (it.part_no) extra.push(t('impPn') + ': ' + it.part_no);
        if (it.serial) extra.push(t('impSn') + ': ' + it.serial);
        if (src) extra.push(t('impSrcDoc', { s: src }));
        var p0 = o.pick ? q('SELECT * FROM products WHERE id = ?', [Number(o.pick)]).then(function (x) { return x[0] || null; }).catch(function () { return null; }) : Promise.resolve(null);
        return p0.then(function (ex) {
          if (ex) {
            seen[k] = ex.id;
            var same = ex.sale_price != null && price !== '' && Math.abs(Number(ex.sale_price) - price) < 0.00001 && (ex.cost_currency || cur) === cur;
            if (!upd || price === '' || same) { stat.c++; return next(); }
            return call('saveProductCard', { id: ex.id, name: ex.name, code: ex.code || '', unit: ex.unit || '', sale_price: price, currency: cur, vat_rate: okVat(ex.vat_rate), depot: ex.depot || '', description: ex.description || '' })
              .then(function () { stat.b++; }, function (e) { if (e.code === 'ERR_INVALID_CURRENCY') stat.skip++; else stat.c++; }).then(next);
          }
          var payload = { name: name, code: it.code || '', unit: it.unit || '', sale_price: price, currency: cur, vat_rate: okVat(it.vat), depot: it.depot || '', description: extra.join('\n') };
          var add = function (pl) { return call('saveProductCard', pl).then(function (r) { stat.a++; seen[k] = r.id; o.pick = String(r.id); }); };
          return add(payload).catch(function (e) {
            if (e.code === 'ERR_DUPLICATE_CODE') {
              // aynı stok kodlu ürün var: o ürün kullanılır
              return q('SELECT id FROM products WHERE code = ?', [payload.code]).then(function (x) { if (x[0]) { o.pick = String(x[0].id); seen[k] = x[0].id; stat.c++; } });
            }
            if (e.code === 'ERR_INVALID_CURRENCY') return add(Object.assign({}, payload, { sale_price: '', currency: 'USD' }));
            // geçersiz sayı: fiyat ve KDV'siz bir kez daha, olmazsa satır atlanır (adıyla bildirilir)
            if (e.code === 'ERR_INVALID_AMOUNT' && (payload.sale_price !== '' || payload.vat_rate !== '')) return add(Object.assign({}, payload, { sale_price: '', vat_rate: '' })).catch(function (e2) { stat.err.push({ name: name, e: e2 }); });
            stat.err.push({ name: name, e: e });
          }).then(next);
        });
      };
      return Promise.resolve(next());
    }
    // v1.71: okunan belge faturaya özel dosya olarak eklenmek üzere kaydedilir (bayt bayt)
    function keepSourceFile(file) {
      return (file && file.arrayBuffer ? file.arrayBuffer() : Promise.reject(new Error('file'))).then(function (b) { return saveAnyFile(new Uint8Array(b), file.name || 'belge'); });
    }
    // Ad benzerliği (0–1): harf ikilileri (Dice)
    function simil(a, b) {
      var n = function (s) { return low(s).replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); };
      a = n(a); b = n(b);
      if (!a || !b) return 0; if (a === b) return 1;
      var bg = function (s) { var o = {}; for (var i = 0; i < s.length - 1; i++) { var g = s.substr(i, 2); o[g] = (o[g] || 0) + 1; } return o; };
      var A = bg(a), B = bg(b), inter = 0, na = 0, nb = 0;
      Object.keys(A).forEach(function (g) { na += A[g]; if (B[g]) inter += Math.min(A[g], B[g]); });
      Object.keys(B).forEach(function (g) { nb += B[g]; });
      return (2 * inter) / (na + nb || 1);
    }
    function importPreview(r, customers, products, done, opts) {
      opts = opts || {};
      var cfg = CFG || {};
      var side = 'buyer';
      var P = { buyer: Object.assign({}, r.buyer), seller: Object.assign({}, r.seller) };
      var CK = ['name', 'tax_no', 'tax_office', 'address', 'district', 'city', 'postal_code', 'phone', 'email', 'web'];
      var cBox = el('div', { class: 'fat-imp-c' });
      var matchCust = function (p) {
        var tn = String(p.tax_no || '').replace(/\s/g, '');
        if (tn) { var c = customers.filter(function (x) { return String(x.tax_no || '').replace(/\s/g, '') === tn; })[0]; if (c) return c; }
        var nn = low(p.name).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
        return nn ? customers.filter(function (x) { return low(x.name).replace(/[^\p{L}\p{N}]+/gu, ' ').trim() === nn && (!tn || !x.tax_no); })[0] || null : null;
      };
      var drawC = function () {
        cBox.innerHTML = '';
        var p = P[side], mc = matchCust(p);
        cBox.appendChild(el('div', { class: 'fat-seg', style: 'margin-bottom:8px' }, [
          el('button', { type: 'button', class: side === 'buyer' ? 'on' : '', text: t('impSideBuyer'), onclick: function () { side = 'buyer'; drawC(); } }),
          el('button', { type: 'button', class: side === 'seller' ? 'on' : '', text: t('impSideSeller'), onclick: function () { side = 'seller'; drawC(); } })
        ]));
        cBox.appendChild(el('div', { class: 'fat-imp-st ' + (mc ? 'ok' : 'new'), text: mc ? '✓ ' + t('impCustFound', { n: mc.name }) : '＋ ' + t('impCustNew') }));
        var g = el('div', { class: 'form' });
        CK.forEach(function (k) {
          var lb = k === 'name' ? t('cName') : fLabel('cust', { k: k }, lang());
          var x = el(k === 'address' ? 'textarea' : 'input', { rows: k === 'address' ? '2' : null, value: p[k] || '', dir: { tax_no: 1, phone: 1, email: 1, web: 1, postal_code: 1 }[k] ? 'ltr' : null, oninput: function (e) { p[k] = e.target.value; } });
          if (k === 'address') x.value = p[k] || '';
          g.appendChild(field(lb, x, { span: k === 'address' || k === 'name' ? 2 : 1 }));
        });
        cBox.appendChild(g);
      };
      // fatura bilgileri: Fatura No ve ETTN bizde üretilir; senaryo / tip / özelleştirme varsayılan olarak alınır
      var MK = ['date', 'number', 'scenario', 'inv_type', 'customization', 'issue_time', 'campaign', 'cargo', 'order_no', 'waybill_no', 'due_date'];
      var TAKE = { scenario: 1, inv_type: 1, customization: 1 };
      var mSel = {};
      var mRows = MK.filter(function (k) { return r.meta[k]; }).map(function (k) {
        mSel[k] = !!TAKE[k];
        var cb = el('input', { type: 'checkbox', onchange: function (e) { mSel[k] = e.target.checked; } }); cb.checked = mSel[k];
        return el('label', { class: 'check fat-imp-m' }, [cb, el('span', { class: 'muted', text: fLabel('meta', { k: k }, lang()) + ':' }), el('b', { dir: 'ltr', text: r.meta[k] })]);
      });
      // kalemler: kayıtlı ürünle eşleşme (stok kodu > ad > benzer ad)
      var rows = r.items.map(function (it) {
        var o = { on: true, it: Object.assign({}, it), pick: '' };
        // satır iskontosu: net birim fiyat (satır tutarı / miktar) alınır, toplam PDF'tekiyle aynı kalır
        if ((num(it.disc_amount) > 0 || num(it.disc_rate) > 0) && it.amount != null && num(it.qty) > 0) o.it.price = Math.round(it.amount / it.qty * 10000) / 10000;
        var byCode = it.code ? products.filter(function (p) { return p.code && p.code === it.code; })[0] : null;
        var ranked = products.map(function (p) { return { p: p, s: simil(p.name, it.name) }; }).filter(function (x) { return x.s >= 0.55; }).sort(function (a, b) { return b.s - a.s; }).slice(0, 4);
        o.cands = byCode ? [{ p: byCode, s: 1, code: true }].concat(ranked.filter(function (x) { return x.p !== byCode; })) : ranked;
        o.pick = byCode ? String(byCode.id) : ranked[0] && ranked[0].s >= 0.86 ? String(ranked[0].p.id) : '';
        return o;
      });
      var cur = CUR.indexOf(r.currency) >= 0 ? r.currency : '';
      if (r.mixedCurrencies) { toast(t('impMixedCurrency'), 'error'); return; }
      // İçe aktarımda hedef para birimi yok. Bilinmeyen türü kullanıcı belirtir.
      var srcCur = cur;
      var srcSel = el('select', { disabled: !!cur || !!r.currency, onchange: function (e) { srcCur = e.target.value; checkAmounts(); } },
        (cur ? [] : [opt('', r.currency || t('impSrcCur'), true)]).concat(CUR.map(function (c) { return opt(c, curLbl(c), cur === c); })));
      var curRow = el('label', { class: 'fat-fx-cv' }, [el('span', { text: t('impSrcCur') }), srcSel]);
      // v1.61.2: çevrimdışı teyit — farklı satırlar işaretlenir
      var ck = r.check || null, diffRows = {};
      if (ck && ck.status === 'diff') ck.diffs.forEach(function (d) { if (d.f === 'item') diffRows[d.i] = 1; });
      var tb = el('tbody', null, rows.map(function (o, i) {
        var it = o.it;
        var cb = el('input', { type: 'checkbox', onchange: function (e) { o.on = e.target.checked; syncOn(); } }); cb.checked = o.on; o.cb = cb;
        var sel = el('select', { class: 'fat-imp-sel', onchange: function (e) { o.pick = e.target.value; } }, [opt('', '＋ ' + t('impNewProduct'), !o.pick)].concat(o.cands.map(function (c) {
          return opt(String(c.p.id), (c.code ? '✓ ' : c.s >= 0.86 ? '✓ ' : '≈ ') + (c.p.code ? c.p.code + ' · ' : '') + c.p.name + (c.code ? '' : ' (%' + Math.round(c.s * 100) + ')'), o.pick === String(c.p.id));
        })));
        var ni = function (k, cls) { return el('input', { class: cls, type: 'number', step: 'any', dir: 'ltr', value: it[k] == null ? '' : String(it[k]), oninput: function (e) { it[k] = e.target.value === '' ? null : num(e.target.value); checkAmounts(); } }); };
        var ti = function (k, cls) { return el('input', { class: cls, value: it[k] || '', oninput: function (e) { it[k] = e.target.value; } }); };
        var nameLabel = fLabel('cols', { k: 'name' }, lang());
        var nameInput = el('textarea', {
          class: 'nm2', rows: 1, dir: 'auto', 'aria-label': nameLabel, 'data-otoboy': 'full',
          value: it.name || '', oninput: function (e) { it.name = e.target.value; }
        });
        // v1.71: liste fiyatı / iskonto ve Model · P/N · S/N bilgisi (yalnız gösterilir)
        var subTxt = [it.price !== r.items[i].price ? t('impGross') + ' ' + fmt(r.items[i].price, cur) : '', it.status ? t('impStatus') + ': ' + it.status : '', it.list_price != null ? t('impList') + ' ' + fmt(it.list_price, cur || 'TRY') : '', it.disc_rate ? t('impDisc') + ' %' + it.disc_rate : '', it.amount != null ? '= ' + fmt(it.amount, cur || 'TRY') : '',
          it.model ? t('impModel') + ': ' + it.model : '', it.part_no ? t('impPn') + ': ' + it.part_no : '', it.serial ? t('impSn') + ': ' + it.serial : ''].filter(Boolean).join(' · ');
        return (o.tr = el('tr', { class: diffRows[i] ? 'fat-imp-diff' : null }, [el('td', null, [cb]), el('td', null, [ti('code', 'cd')]), el('td', { class: 'fat-imp-name' }, [nameInput, subTxt ? el('div', { class: 'muted small fat-imp-sub', dir: 'auto', text: subTxt }) : null]), el('td', null, [ni('qty', 'q')]), el('td', null, [ti('unit', 'u')]),
          el('td', null, [ni('price', 'p')]), el('td', null, [ni('vat', 'v')]), el('td', null, [sel])]));
      }));
      // v1.61: toplu aktif / pasif (pasif kalem faturaya ve ürün kayıtlarına girmez; silinmez)
      var onCnt = el('span', { class: 'muted small' });
      var allCb = el('input', { type: 'checkbox', title: t('impAllOn'), onchange: function (e) { setAll(e.target.checked); } });
      function syncOn() {
        var a = rows.filter(function (o) { return o.on; }).length;
        rows.forEach(function (o) { if (o.tr) o.tr.classList.toggle('off', !o.on); });
        onCnt.textContent = t('impActive', { a: a, b: rows.length });
        checkAmounts();
        allCb.checked = a === rows.length && a > 0; allCb.indeterminate = a > 0 && a < rows.length;
      }
      function setAll(v) { rows.forEach(function (o) { o.on = v; if (o.cb) o.cb.checked = v; }); syncOn(); }
      var bulk = el('div', { class: 'fat-imp-bulk' }, [
        el('button', { type: 'button', class: 'btn small', text: '⊘ ' + t('impAllOff'), onclick: function () { setAll(false); } }),
        el('button', { type: 'button', class: 'btn small', text: '✓ ' + t('impAllOn'), onclick: function () { setAll(true); } }),
        el('span', { class: 'sp' }), onCnt
      ]);
      var itTable = el('div', { class: 'fat-items-wrap' }, [el('table', { class: 'fat-items fat-imp-t' }, [el('thead', null, [el('tr', null, [allCb, fLabel('cols', { k: 'code' }, lang()), fLabel('cols', { k: 'name' }, lang()), fLabel('cols', { k: 'qty' }, lang()), fLabel('cols', { k: 'unit' }, lang()), fLabel('cols', { k: 'price' }, lang()), '%', t('impMatch')].map(function (h) { return typeof h === 'string' ? el('th', { text: h }) : el('th', null, [h]); }))]), tb])]);
      var totalsBox = el('div', { class: 'fat-imp-st', role: 'status' });
      function checkAmounts() {
        var c = srcCur || '', totals = r.totals || {}, sum = 0, diffs = [], all = true;
        rows.forEach(function (o, i) {
          var it = o.it, line = num(it.qty) * num(it.price);
          var bad = o.on && (it.price < 0 || (it.price != null && !(it.qty > 0)) ||
            (it.amount != null && (it.price == null || rnd(line, c) !== rnd(it.amount, c))));
          if (!o.on) all = false;
          if (bad) diffs.push(i + 1);
          if (o.tr) o.tr.classList.toggle('fat-imp-diff', !!diffRows[i] || bad);
          if (o.on) sum += line;
        });
        var expected = totals.subtotal;
        if (expected != null && rows.some(function (o) { return num(o.it.disc_amount) > 0 || num(o.it.disc_rate) > 0; }) &&
            rnd(sum, c) !== rnd(expected, c)) expected -= num(totals.discount);
        if (expected == null && totals.total != null) expected = totals.total - num(totals.vat) + num(totals.discount);
        var compareTotal = all && expected != null;
        var bad = diffs.length > 0 || (compareTotal && rnd(sum, c) !== rnd(expected, c));
        var fmtC = function (v) { return c ? money(v, c) : fmt(v, c); };
        totalsBox.className = 'fat-imp-st ' + (bad ? 'warn' : compareTotal ? 'ok' : 'new');
        totalsBox.textContent = (bad ? '⚠ ' : compareTotal ? '✓ ' : '') +
          (compareTotal ? t('impCheck', { a: fmtC(sum), b: fmtC(expected) }) : t('subtotal') + ' ' + fmtC(sum)) +
          (diffs.length ? ' · ' + t('impCheckLine') + ' ' + diffs.join(', ') : '');
        return bad;
      }
      syncOn();
      var why = r.aiError ? t('pdfWhy_' + r.aiError) : '';
      var src = r.source === 'ai' ? '✦ ' + t('pdfSrcAi') + (r.model ? ' · ' + r.model : '') : '⌁ ' + t('pdfSrcOffline') + (why ? ' · ' + why : '');
      var dv = function (d, v) { return v == null || v === '' ? '—' : typeof v === 'number' ? (d.k === 'vat' && d.f === 'item' || d.k === 'qty' || d.k === 'count' ? String(v) : fmt(v, cur || 'TRY')) : String(v); };
      var dLabel = function (d) {
        if (d.f === 'currency') return t('currency');
        if (d.f === 'count') return t('vCount');
        if (d.f === 'item') return t('vRow', { i: d.i + 1, k: t('vk_' + d.k) });
        if (d.f === 'total') return t('vt_' + d.k);
        if (d.f === 'meta') return t('vm_' + d.k);
        return t((d.f === 'buyer' ? 'vb_' : 'vs_') + d.k);
      };
      var vBox = null;
      if (ck) {
        var n = ck.diffs.length;
        var vTxt = ck.status === 'match' ? '✓ ' + t('vMatch') : ck.status === 'fixed' ? '✓ ' + t(ck.whole ? 'vFixedWhole' : 'vFixed', { n: n }) : ck.status === 'diff' ? '⚠ ' + t('vDiff', { n: n }) : 'ⓘ ' + t('vNone');
        var list = n ? el('ul', { class: 'fat-imp-dl', style: 'display:none' }, ck.diffs.slice(0, 40).map(function (d) { return el('li', { text: t('vLine', { f: dLabel(d), a: dv(d, d.a), b: dv(d, d.b) }) }); })) : null;
        var tg = n ? el('button', { type: 'button', class: 'btn link small', text: t('vShow'), onclick: function () { var on = list.style.display === 'none'; list.style.display = on ? '' : 'none'; tg.textContent = t(on ? 'vHide' : 'vShow'); } }) : null;
        vBox = el('div', { class: 'fat-imp-st fat-imp-v ' + (ck.status === 'match' || ck.status === 'fixed' ? 'ok' : ck.status === 'diff' ? 'warn' : 'new') }, [el('span', { text: vTxt }), tg, list]);
        if (ck.status === 'diff' && n) list.style.display = '';
        if (tg && ck.status === 'diff') tg.textContent = t('vHide');
      }
      // diğer okumaya geç / yapay zekayla tekrar oku
      var altB = null;
      if (r.alt && ck && ck.status !== 'match') {
        var altAi = r.alt.source === 'ai' && !(r.alt.check && r.alt.check.status === 'fixed');
        altB = el('button', { type: 'button', class: 'btn', text: altAi ? '✦ ' + t('useAi') : '⌁ ' + t('useOff'), onclick: function () {
          var o = r.alt; o.alt = r; o._file = r._file; o._files = r._files; if (!o.check || o.check.status !== 'fixed') o.check = Object.assign({}, ck, { status: 'diff', whole: false });
          m.close(); importPreview(o, customers, products, done, opts);
        } });
      }
      var reB = r.source !== 'ai' && !r.verifiedBy && r._file && (r.localVerified || (r.aiError && r.aiError !== 'skip' && r.aiError !== 'key'))
        ? el('button', { type: 'button', class: 'btn', text: '✦ ' + t('rereadAi'), onclick: function () { m.close(); readPdf(r._files && r._files.length > 1 ? r._files : r._file, done, Object.assign({}, opts, { forceAi: true })); } }) : null;
      // v1.71: belge bilgisi (tür, no, tarih, geçerlilik, kur…) ve aktarım seçenekleri
      var mt = r.meta || {};
      var docInfo = [mt.doc_kind ? t('impKind_' + (/^(quote|proforma|invoice)$/.test(mt.doc_kind) ? mt.doc_kind : 'other')) : t('impDoc'), mt.number ? '№ ' + mt.number : '', mt.date ? dmy(mt.date) : '',
        mt.valid_until ? t('impValid') + ': ' + dmy(mt.valid_until) : '', mt.sales_rep ? t('impRep') + ': ' + mt.sales_rep : '', mt.payment_terms ? t('impTerms') + ': ' + mt.payment_terms : '',
        mt.doc_fx_rate ? t('impDocFx') + ': ' + (mt.doc_fx_cur || 'USD') + ' ' + mt.doc_fx_rate + ' TL' : '', mt.doc_try_total ? t('impDocTry') + ': ' + fmt(num(mt.doc_try_total), 'TRY') + ' TL' : '',
        r.ocr ? t('impOcr') + ': ' + r.ocr : ''].filter(Boolean).join(' · ');
      var O = { prod: true, upd: true, cust: !opts.hasCust, append: !!opts.hasItems, attach: !!(r._file && !opts.productsOnly) };
      try { var sv = jparse(localStorage.getItem('fat_imp_opts') || '', {}); if (sv.prod != null) O.prod = !!sv.prod; if (sv.upd != null) O.upd = !!sv.upd; if (sv.attach != null && O.attach) O.attach = !!sv.attach; } catch (e) {}
      // v1.74: yalnız ürün tablosu (ekran görüntüsü): belgede müşteri / satıcı bilgisi yoksa müşteri bölümü kapalı, müşteri aktarılmaz
      var noParty = !['buyer', 'seller'].some(function (k) { var p = r[k] || {}; return p.name || p.tax_no || p.address || p.phone; });
      if (opts.mergeDocument) { O.prod = false; O.cust = true; }
      if (noParty) O.cust = false;
      var keepO = function () { try { localStorage.setItem('fat_imp_opts', JSON.stringify({ prod: O.prod, upd: O.upd, attach: O.attach })); } catch (e) {} };
      var chk2 = function (k, label) { var c = el('input', { type: 'checkbox', onchange: function (e) { O[k] = e.target.checked; keepO(); if (k === 'prod') updSel.disabled = !O.prod; } }); c.checked = !!O[k]; return el('label', { class: 'check fat-imp-o' }, [c, el('span', { text: label })]); };
      var updSel = el('select', { onchange: function (e) { O.upd = e.target.value === 'upd'; keepO(); } }, [opt('upd', t('impPriceUpd'), O.upd), opt('keep', t('impPriceKeep'), !O.upd)]);
      updSel.disabled = !O.prod;
      var modeSel = opts.hasItems ? el('select', { onchange: function (e) { O.append = e.target.value === 'append'; } }, [opt('append', t('impAppend'), O.append), opt('replace', t('impReplace'), !O.append)]) : null;
      var optBox = el('div', { class: 'fat-imp-opts' }, [
        opts.mergeDocument ? null : chk2('prod', t('impSaveProd')),
        opts.mergeDocument ? null : el('div', { class: 'fat-imp-o2' }, [el('span', { class: 'muted small', text: t('impPriceMode') + ':' }), updSel]),
        opts.productsOnly || noParty ? null : chk2('cust', t('impTakeCust')),
        modeSel && !opts.productsOnly ? el('div', { class: 'fat-imp-o2' }, [el('span', { class: 'muted small', text: t('impItemsMode') + ':' }), modeSel]) : null,
        O.attach || (r._file && !opts.productsOnly) ? chk2('attach', t('impAttach')) : null
      ]);

      var extractedFooter = !opts.productsOnly ? invoiceFooterParts(r.footer) : [];
      var attachFooter = extractedFooter.length > 0;
      var footerPreview = attachFooter ? footerFields(extractedFooter) : null;
      var footerReview = footerPreview ? el('section', { class: 'fat-imp-footer' }, [
        el('h3', { class: 'section-title', text: t('footTitle') }),
        el('label', { class: 'check' }, [el('input', { type: 'checkbox', checked: true, onchange: function (e) {
          attachFooter = e.target.checked; footerPreview.node.hidden = !attachFooter;
        } }), el('span', { text: t('footCheck') })]),
        footerPreview.node
      ]) : null;
      var body = [
        el('div', { class: 'fat-imp-src' }, [el('span', { class: 'fat-pv-tag', text: src }), cur ? el('span', { class: 'muted small', text: t('currency') + ': ' + cur }) : el('span', { class: 'notice error small', text: t('impCurUnknown', { c: r.currency || '?' }) })]),
        docInfo ? el('div', { class: 'muted small fat-imp-doc', dir: 'auto', text: '📄 ' + docInfo }) : null,
        vBox,
        opts.productsOnly || noParty ? null : el('h3', { class: 'section-title', text: t('secCustomer') }), opts.productsOnly || noParty ? null : cBox,
        noParty && !opts.productsOnly ? el('div', { class: 'muted small', text: 'ⓘ ' + t('impNoParty') }) : null,
        mRows.length && !opts.productsOnly ? el('h3', { class: 'section-title', text: t('secInfo') }) : null,
        mRows.length && !opts.productsOnly ? el('div', { class: 'fat-imp-ms' }, mRows) : null,
        mRows.length && !opts.productsOnly ? el('div', { class: 'field-hint', text: t('impMetaHint') }) : null,
        el('h3', { class: 'section-title', text: t('items') + ' (' + rows.length + ')' }), curRow, el('div', { class: 'field-hint', text: t('impCurHint') }), bulk, itTable, el('div', { class: 'field-hint', text: t('impOffHint') }),
        totalsBox, footerReview,
        el('h3', { class: 'section-title', text: t('impOpts') }), optBox
      ];
      drawC();
      var srcName = function () { var sp = side === 'buyer' ? P.seller : P.buyer; return [sp && sp.name, mt.number, mt.date ? dmy(mt.date) : ''].filter(Boolean).join(' · '); };
      var chosen = function () { return rows.filter(function (o) { return o.on && String(o.it.name || '').trim(); }); };
      // ürün kayıtları (seçiliyse) → sonra devam
      var withProducts = function (btn) {
        var list = chosen();
        if (!O.prod || !list.length) return Promise.resolve(null);
        if (btn) btn.disabled = true;
        // belgede okunan para biriminde (srcCur) kaydedilir
        return saveProducts(list, srcCur, O.upd, srcName()).then(function (st) {
          toast(t('impProdDone', { a: st.a, b: st.b, c: st.c }));
          if (st.skip) toast(t('impProdSkip', { n: st.skip }), 'error');
          if (st.err.length) toast(t('impProdErr', { n: st.err.length, s: st.err.slice(0, 3).map(function (x) { return '«' + x.name.slice(0, 40) + '» (' + (errText(x.e) || x.e.code || x.e.message) + ')'; }).join(', ') }), 'error');
          return st;
        }, function (e) { if (btn) btn.disabled = false; toast(errText(e) || String(e && (e.code || e.message) || e), 'error'); throw e; });
      };
      var prodOnlyB = el('button', { type: 'button', class: 'btn', text: t('impProdOnly'), onclick: async function (e) {
        if (!srcCur) { toast(t('impCurUnknown', { c: r.currency || '?' }), 'error'); return; }
        if (!chosen().length) { toast(t('impProdNone'), 'error'); return; }
        var target = e.currentTarget;
        if (checkAmounts() && !(await confirmBox(totalsBox.textContent + ' — ' + t('impReview')))) return;
        var o0 = O.prod; O.prod = true;
        withProducts(target).then(function () { O.prod = o0; m.close(); if (opts.onProducts) opts.onProducts(); }, function () { O.prod = o0; });
      } });
      var applyB = opts.productsOnly ? null : el('button', { type: 'button', class: 'btn primary', text: '✓ ' + t('impApply'), onclick: async function (e) {
          var btn = e.currentTarget;
          var append = !!(opts.hasItems && O.append), draft = opts.draft;
          var label = btn.textContent;
          if (!srcCur) { toast(t('impCurUnknown'), 'error'); srcSel.focus(); return; }
          if (!chosen().length) { toast(t('impProdNone'), 'error'); return; }
          if (draft && draft.currency !== srcCur && (opts.lockedCurrency || append || num(draft.pay_amount))) {
            toast(t('impConflict', { a: srcCur, b: draft.currency }), 'error'); return;
          }
          if (checkAmounts() && !(await confirmBox(totalsBox.textContent + ' — ' + t('impReview')))) return;
          btn.disabled = true; srcSel.disabled = true; prodOnlyB.disabled = true;
          btn.textContent = t('saving');
          try {
            var prior = draft ? {
              items: append ? draft.items : [], discount: append ? draft.discount : 0, discFx: append ? draft.discFx : null,
              pay_amount: draft.pay_amount, payFx: draft.payFx
            } : null;
            var p = P[side], mc = matchCust(p);
            var cx = {};
            ['tax_office', 'district', 'city', 'postal_code', 'web', 'country'].forEach(function (k) { if (p[k]) cx[k] = p[k]; });
            var meta = {};
            Object.keys(mSel).forEach(function (k) { if (mSel[k] && k !== 'date' && k !== 'number' && k !== 'due_date') meta[k] = r.meta[k]; });
            var items = chosen().map(function (o) {
              var it = o.it, q0 = Number(it.qty), p0 = Number(it.price), v0 = Number(it.vat);
              var x = { name: it.name, qty: it.qty == null || it.qty === '' || !(q0 > 0) ? 1 : q0, unit: it.unit || '', price: it.price == null || it.price === '' || !(p0 >= 0) ? '' : p0, code: it.code || '', depot: it.depot || '' };
              if (it.vat != null && it.vat !== '' && v0 >= 0 && v0 <= 100) x.vat = v0;
              if (o.pick) { var pp = products.filter(function (pr) { return String(pr.id) === o.pick; })[0]; x.product_id = Number(o.pick); if (pp && !x.code && pp.code) x.code = pp.code; }
              return x;
            });
            var data = { _fromPdf: true, meta: meta, items: items, _append: append, _priorMoney: prior };
            if (attachFooter) data.footer = invoiceFooterParts(footerPreview.parts());
            var totals = r.totals || {};
            if (!append) {
              var taxBase = totals.subtotal != null ? num(totals.subtotal) - num(totals.discount) : num(totals.total) - num(totals.vat);
              data.tax_rate = taxBase > 0 && totals.vat != null ? Math.round(num(totals.vat) / taxBase * 10000) / 100 : 0;
            }
            var sub = num(totals.subtotal);
            var net = rows.reduce(function (sum, o) { return sum + num(o.it.qty || 1) * num(o.it.price); }, 0);
            // Net satır fiyatlarına zaten yansımış iskontoyu ikinci kez uygulama.
            if (num(totals.discount) > 0 && sub > 0 && Math.abs(sub - net) <= Math.max(0.02, rows.length * 0.01)) {
              var selectedNet = items.reduce(function (sum, it) { return sum + it.qty * num(it.price); }, 0);
              data.discount = rnd(num(totals.discount) * selectedNet / net, srcCur);
              data.discFx = null;
              if (append && prior) data.discount += num(prior.discount);
            }
            if (O.cust) Object.assign(data, { customer: p.name, person_id: null, customer_id: mc ? mc.id : null, phone: p.phone || '', email: p.email || '', address: p.address || '', tax_no: p.tax_no || '', cx: cx });
            if (mSel.date && r.meta.date) data.date = r.meta.date;
            if (mSel.number && r.meta.number) data.number = r.meta.number;
            if (mSel.due_date && r.meta.due_date) data.due_date = r.meta.due_date;
            data.currency = srcCur;
            var srcs = r._files && r._files.length ? r._files : r._file ? [r._file] : [], kept = [];
            await withProducts(btn).then(function () {
              if (!btn.isConnected) return;
              var fileP = O.attach && srcs.length ? srcs.reduce(function (pp, sf) { return pp.then(function () { return keepSourceFile(sf).then(function (f) { kept.push(f); }); }); }, Promise.resolve()).then(function () { data._files = kept; }, function (err) { toast(t('pfFail') + ' ' + String(err && (err.code || err.message) || err), 'error'); }) : Promise.resolve();
              return fileP.then(function () { if (btn.isConnected) { m.close(); done(data); } });
            }, function () {});
          } catch (err) {
            if (btn.isConnected) toast(t('pdfFail') + ' ' + String(err.message || err), 'error');
          } finally {
            btn.disabled = false; srcSel.disabled = !!cur || !!r.currency; prodOnlyB.disabled = false;
            btn.textContent = label;
          }
        } });
      var m = modal('📄 ' + t('impTitle'), body, [
        el('button', { type: 'button', class: 'btn', text: t('close'), onclick: function () { m.close(); } }), reB, altB, opts.mergeDocument ? null : prodOnlyB, applyB
      ], 'xwide');
    }

    // ----- Müşteriler -----
    var cflt = '';
    function loadCust() {
      var my = ++seq;
      return Promise.all([
        q('SELECT * FROM customers ORDER BY name COLLATE NOCASE LIMIT 5000'),
        q("SELECT customer_id AS id, currency_code AS cur, COUNT(*) AS n, SUM(total) AS t FROM invoices WHERE customer_id IS NOT NULL AND status <> 'cancelled' GROUP BY customer_id, currency_code"),
        q('SELECT COUNT(*) AS n FROM invoices WHERE customer_id IS NULL')
      ]).then(function (r) { if (!alive || my !== seq) return; drawCust(r[0], r[1], r[2][0] ? r[2][0].n : 0); }).catch(function (e) { custBox.textContent = String(e && e.message || e); });
    }
    function drawCust(rows, agg, unlinked) {
      custBox.innerHTML = '';
      var by = {};
      agg.forEach(function (a) { var b = by[a.id] || (by[a.id] = { n: 0, t: [] }); b.n += a.n; b.t.push(money(a.t, a.cur)); });
      var qIn = el('input', { type: 'search', placeholder: t('custSearch'), value: cflt, oninput: function (e) { cflt = e.target.value; paint(); } });
      custBox.appendChild(el('div', { class: 'toolbar' }, [
        el('div', { class: 'filters' }, [el('div', { class: 'search' }, [qIn])]),
        el('div', { class: 'actions' }, [
          unlinked ? el('button', { type: 'button', class: 'btn', title: t('custImportHint'), text: '⇣ ' + t('custImport') + ' (' + unlinked + ')', onclick: function (e) {
            e.target.disabled = true;
            run('importInvoiceCustomers', {}, null).then(function (x) { toast(t('custImported', { n: x && x.added || 0 })); loadCust(); }, function () { e.target.disabled = false; });
          } }) : null,
          el('button', { type: 'button', class: 'btn primary', text: '+ ' + t('custNewBtn'), onclick: function () { openCustomer(null); } })
        ])
      ]));
      var box = el('div', { class: 'card table-card' });
      custBox.appendChild(box);
      var paint = function () {
        box.innerHTML = '';
        var qq = low(cflt).trim();
        var DSc = window.FalconDeepSearch;
        var list = qq && DSc && DSc.rows ? DSc.rows(rows, cflt.trim(), 'customers') : rows.filter(function (c) { return !qq || [c.name, c.tax_no, c.phone, c.email, c.city, c.tax_office].some(function (v) { return low(v).indexOf(qq) >= 0; }); });
        if (!list.length) { box.appendChild(el('div', { class: 'empty-state', style: 'padding:28px;text-align:center', text: rows.length ? t('noMatch') : t('custEmpty') })); return; }
        box.appendChild(el('table', { class: 'table fat-tbl' }, [
          el('thead', null, [el('tr', null, [t('cName'), fLabel('cust', { k: 'tax_no' }, lang()), fLabel('cust', { k: 'phone' }, lang()), fLabel('cust', { k: 'city' }, lang()), t('custInvoices'), ''].map(function (h, i) { return el('th', { class: i === 2 || i === 3 ? 'hide-m' : '', text: h }); }))]),
          el('tbody', null, list.map(function (c) {
            var b = by[c.id];
            return el('tr', { class: 'fat-click', onclick: function (e) { if (!e.target.closest('button')) openCustomer(c); } }, [
              el('td', null, [el('b', { text: c.name }), c.tax_office ? el('div', { class: 'muted small', text: c.tax_office }) : null]),
              el('td', { dir: 'ltr', class: 'nowrap', text: c.tax_no || '' }), el('td', { dir: 'ltr', class: 'hide-m', text: c.phone || '' }), el('td', { class: 'hide-m', text: c.city || '' }),
              el('td', null, b ? [el('span', { text: b.n + ' · ' }), el('span', { class: 'fat-num', dir: 'ltr', text: b.t.join(' + ') })] : [el('span', { class: 'muted', text: '—' })]),
              el('td', null, [el('div', { class: 'fat-acts' }, [
                el('button', { type: 'button', class: 'btn', title: t('custInvoice'), text: '🧾', onclick: function () { invoiceFor(c); } }),
                el('button', { type: 'button', class: 'btn', title: t('edit'), text: '✎', onclick: function () { openCustomer(c); } }),
                el('button', { type: 'button', class: 'btn danger-soft', title: t('del'), text: '🗑', onclick: function () { delCustomer(c, b ? b.n : 0); } })
              ])])
            ]);
          }))
        ]));
      };
      paint();
    }
    function invoiceFor(c) {
      var ex = jparse(c.extra, {}) || {}, cx = {};
      layOn(CFG || {}, 'cust').forEach(function (f) { if (f.custom) { if (ex[f.k]) cx[f.k] = ex[f.k]; } else if (['tax_no', 'address', 'phone', 'email'].indexOf(f.k) < 0 && c[f.k]) cx[f.k] = c[f.k]; });
      showTab('inv');
      openEditor(null, { customer: c.name, customer_id: c.id, phone: c.phone || '', email: c.email || '', address: c.address || '', tax_no: c.tax_no || '', cx: cx });
    }
    function delCustomer(c, n) {
      confirmBox(n ? t('custDelUsed', { n: n }) : t('custDel')).then(function (ok) { if (ok) run('deleteCustomer', { id: c.id }, t('deleted')).then(loadCust, function () {}); });
    }
    function openCustomer(c) {
      (CFG ? Promise.resolve(CFG) : loadCfg()).then(function (cfg) {
        var d = c ? Object.assign({}, c) : { name: '' };
        var ex = jparse(d.extra, {}) || {};
        var fs = layOn(cfg, 'cust');
        var kids = [field(t('cName'), el('input', { value: d.name || '', oninput: function (e) { d.name = e.target.value; } }), { span: 2 })];
        fs.forEach(function (f) {
          var get = f.custom ? ex[f.k] || '' : d[f.k] || '';
          var x = el(f.k === 'address' ? 'textarea' : 'input', { rows: f.k === 'address' ? '2' : null, value: get, dir: { tax_no: 1, phone: 1, email: 1, web: 1, postal_code: 1 }[f.k] ? 'ltr' : null,
            oninput: function (e) { if (f.custom) ex[f.k] = e.target.value; else d[f.k] = e.target.value; } });
          if (f.k === 'address') x.value = get;
          kids.push(field(fLabel('cust', f, lang()), x, { span: f.k === 'address' ? 2 : 1 }));
        });
        var nt = el('textarea', { rows: '2', oninput: function (e) { d.note = e.target.value; } }); nt.value = d.note || '';
        kids.push(field(t('note'), nt, { span: 2 }));
        var hist = el('div', { class: 'fat-hist' });
        if (c) {
          q('SELECT id, number, date, total, paid, currency_code, status FROM invoices WHERE customer_id = ? ORDER BY date DESC, id DESC LIMIT 300', [c.id]).then(function (rows) {
            hist.innerHTML = '';
            hist.appendChild(el('h3', { class: 'section-title', text: t('custHistory') + ' (' + rows.length + ')' }));
            if (!rows.length) { hist.appendChild(el('div', { class: 'muted', text: t('custNoInv') })); return; }
            var by = {};
            rows.forEach(function (x) { if (x.status === 'cancelled') return; var b = by[x.currency_code] || (by[x.currency_code] = { t: 0, p: 0 }); b.t += x.total; b.p += x.paid; });
            hist.appendChild(el('div', { class: 'fat-chips' }, Object.keys(by).map(function (k) { return el('span', { class: 'pm-chip', dir: 'ltr', text: money(by[k].t, k) + ' · ' + t('paid') + ' ' + money(by[k].p, k) }); })));
            hist.appendChild(el('table', { class: 'table fat-tbl' }, [el('tbody', null, rows.map(function (x) {
              return el('tr', null, [el('td', { class: 'fat-no', dir: 'ltr', text: x.number }), el('td', { text: dmy(x.date) }), el('td', { class: 'num fat-num', dir: 'ltr', text: money(x.total, x.currency_code) }), el('td', null, [el('span', { class: 'fat-st ' + x.status, text: t('st_' + x.status) })]),
                el('td', null, [el('button', { type: 'button', class: 'btn small', text: '👁', onclick: function () { q('SELECT * FROM invoices WHERE id = ?', [x.id]).then(function (z) { if (z[0]) openPreview(z[0]); }); } })])]);
            }))]));
          });
        }
        var foot = [el('button', { type: 'button', class: 'btn', text: t('close'), onclick: function () { m.close(); } })];
        if (c) foot.push(el('button', { type: 'button', class: 'btn', text: '🧾 ' + t('custInvoice'), onclick: function () { m.close(); invoiceFor(c); } }));
        foot.push(el('button', { type: 'button', class: 'btn primary', text: t('save'), onclick: function (e) {
          if (!String(d.name || '').trim()) { toast(t('errCustomer'), 'error'); return; }
          e.target.disabled = true;
          var p = { id: c ? c.id : undefined, match: false, mode: 'full', extra: ex };
          ['name', 'tax_office', 'tax_no', 'address', 'district', 'city', 'postal_code', 'country', 'phone', 'email', 'web', 'note'].forEach(function (k) { p[k] = d[k] == null ? '' : String(d[k]); });
          run('saveCustomer', p, t('saved')).then(function () { m.close(); loadCust(); }, function () { e.target.disabled = false; });
        } }));
        var m = modal(c ? c.name : t('custNewBtn'), [el('div', { class: 'form' }, kids), hist], foot, 'wide');
      });
    }

    // ----- Ürünler -----
    var pflt = '';
    function loadProd() {
      var my = ++seq;
      return q("SELECT p.*, (SELECT MAX(x.date) FROM product_prices x WHERE x.product_id = p.id AND x.source = 'invoice') AS last_sale, (SELECT SUM(x.qty) FROM product_prices x WHERE x.product_id = p.id AND x.source = 'invoice') AS sold, (SELECT COUNT(DISTINCT x.invoice_id) FROM product_prices x WHERE x.product_id = p.id AND x.source = 'invoice') AS ninv FROM products p ORDER BY p.name COLLATE NOCASE LIMIT 5000")
        .then(function (rows) { if (!alive || my !== seq) return; drawProd(rows); }).catch(function (e) { prodBox.textContent = String(e && e.message || e); });
    }
    function drawProd(rows) {
      prodBox.innerHTML = '';
      var qIn = el('input', { type: 'search', placeholder: t('prodSearch'), value: pflt, oninput: function (e) { pflt = e.target.value; paint(); } });
      prodBox.appendChild(el('div', { class: 'toolbar' }, [
        el('div', { class: 'filters' }, [el('div', { class: 'search' }, [qIn])]),
        el('div', { class: 'actions' }, [
          el('button', { type: 'button', class: 'btn', title: t('prodFromDocHint'), text: t('prodFromDoc'), onclick: function () { pickPdf(function () {}, { productsOnly: true, onProducts: function () { loadProd(); } }); } }),
          el('button', { type: 'button', class: 'btn primary', text: '+ ' + t('prodNewBtn'), onclick: function () { openProduct(null); } })
        ])
      ]));
      prodBox.appendChild(el('div', { class: 'field-hint', text: t('prodHint') }));
      var box = el('div', { class: 'card table-card' });
      prodBox.appendChild(box);
      var paint = function () {
        box.innerHTML = '';
        var qq = low(pflt).trim();
        var DSp = window.FalconDeepSearch;
        var list = qq && DSp && DSp.rows ? DSp.rows(rows, pflt.trim(), 'products') : rows.filter(function (p) { return !qq || [p.name, p.code, p.depot, p.description].some(function (v) { return low(v).indexOf(qq) >= 0; }); });
        if (!list.length) { box.appendChild(el('div', { class: 'empty-state', style: 'padding:28px;text-align:center', text: rows.length ? t('noMatch') : t('prodEmpty') })); return; }
        box.appendChild(el('table', { class: 'table fat-tbl' }, [
          el('thead', null, [el('tr', null, [fLabel('prod', { k: 'code' }, lang()), t('itemName'), fLabel('prod', { k: 'price' }, lang()), fLabel('cols', { k: 'vat' }, lang()), fLabel('prod', { k: 'depot' }, lang()), t('prodLast'), ''].map(function (h, i) { return el('th', { class: (i === 2 ? 'num' : '') + (i === 3 || i === 4 || i === 5 ? ' hide-m' : ''), text: h }); }))]),
          el('tbody', null, list.map(function (p) {
            return el('tr', { class: 'fat-click', onclick: function (e) { if (!e.target.closest('button')) openProduct(p); } }, [
              el('td', { dir: 'ltr', class: 'nowrap', text: p.code || '' }),
              el('td', null, [el('b', { text: p.name }), p.unit && p.unit !== 'pcs' ? el('span', { class: 'muted small', text: ' · ' + p.unit }) : null]),
              el('td', { class: 'num fat-num', dir: 'ltr', text: p.sale_price != null ? money(p.sale_price, p.cost_currency || 'USD') : '—' }),
              el('td', { class: 'hide-m', dir: 'ltr', text: p.vat_rate != null ? '%' + num(p.vat_rate) : '' }),
              el('td', { class: 'hide-m', text: p.depot || '' }),
              el('td', { class: 'hide-m', text: p.last_sale ? dmy(p.last_sale) + ' · ' + num(p.sold) + ' ' + (p.unit && p.unit !== 'pcs' ? p.unit : '') : '' }),
              el('td', null, [el('div', { class: 'fat-acts' }, [
                el('button', { type: 'button', class: 'btn', title: t('edit'), text: '✎', onclick: function () { openProduct(p); } }),
                el('button', { type: 'button', class: 'btn danger-soft', title: t('del'), text: '🗑', onclick: function () { delProduct(p); } })
              ])])
            ]);
          }))
        ]));
      };
      paint();
    }
    function delProduct(p) {
      confirmBox(p.ninv ? t('prodDelUsed', { n: p.ninv }) : t('prodDel')).then(function (ok) { if (ok) run('deleteProduct', { id: p.id }, t('deleted')).then(loadProd, function () {}); });
    }
    function openProduct(p) {
      (CFG ? Promise.resolve(CFG) : loadCfg()).then(function (cfg) {
        var d = p ? { name: p.name, code: p.code || '', unit: p.unit && p.unit !== 'pcs' ? p.unit : '', sale_price: p.sale_price == null ? '' : p.sale_price, currency: p.cost_currency || (cfg.defaults || {}).currency || 'USD', vat_rate: p.vat_rate == null ? '' : p.vat_rate, depot: p.depot || '', description: p.description || '' }
          : { name: '', code: '', unit: '', sale_price: '', currency: (cfg.defaults || {}).currency || 'USD', vat_rate: (cfg.defaults || {}).tax_rate || '', depot: '', description: '' };
        var ex = jparse(p && p.extra, {}) || {};
        var inp = function (k, a) { var x = el(a && a.tag || 'input', Object.assign({ value: d[k] == null ? '' : String(d[k]), oninput: function (e) { d[k] = e.target.value; } }, a || {}, { tag: null })); if (a && a.tag === 'textarea') x.value = d[k] || ''; return x; };
        var kids = [field(t('itemName'), inp('name'), { span: 2 })];
        layOn(cfg, 'prod').forEach(function (f) {
          var lb = fLabel('prod', f, lang());
          if (f.custom) { var x = el('input', { value: ex[f.k] || '', oninput: function (e) { ex[f.k] = e.target.value; } }); kids.push(field(lb, x)); return; }
          if (f.k === 'price') {
            kids.push(field(lb, el('div', { class: 'fat-inrow' }, [inp('sale_price', { type: 'number', step: 'any', min: '0', dir: 'ltr' }),
              el('select', { onchange: function (e) { d.currency = e.target.value; } }, CUR.map(function (c) { return opt(c, curLbl(c), d.currency === c); }))]), { group: true }));
          } else if (f.k === 'vat') kids.push(field(lb, inp('vat_rate', { type: 'number', step: 'any', min: '0', max: '100', dir: 'ltr' })));
          else if (f.k === 'description') kids.push(field(lb, inp('description', { tag: 'textarea', rows: '2' }), { span: 2 }));
          else kids.push(field(lb, inp(f.k, f.k === 'code' ? { dir: 'ltr' } : null)));
        });
        var hist = el('div', { class: 'fat-hist' });
        if (p) {
          q("SELECT x.*, i.number, i.customer_name FROM product_prices x LEFT JOIN invoices i ON i.id = x.invoice_id WHERE x.product_id = ? ORDER BY x.date DESC, x.id DESC LIMIT 300", [p.id]).then(function (rows) {
            hist.innerHTML = '';
            var sales = rows.filter(function (x) { return x.source === 'invoice'; });
            hist.appendChild(el('h3', { class: 'section-title', text: t('prodPrices') }));
            if (!rows.length) hist.appendChild(el('div', { class: 'muted', text: t('prodNoHist') }));
            else hist.appendChild(el('table', { class: 'table fat-tbl' }, [el('thead', null, [el('tr', null, [t('date'), fLabel('prod', { k: 'price' }, lang()), t('prodSource'), t('customer'), t('qty')].map(function (h) { return el('th', { text: h }); }))]),
              el('tbody', null, rows.map(function (x) {
                return el('tr', null, [el('td', { text: dmy(x.date) }), el('td', { class: 'fat-num', dir: 'ltr', text: money(x.price, x.currency_code || 'USD') }),
                  el('td', { dir: x.number ? 'ltr' : null, text: x.source === 'invoice' ? x.number || '—' : t('prodManual') }), el('td', { text: x.customer_name || '' }), el('td', { dir: 'ltr', text: x.qty != null ? String(num(x.qty)) : '' })]);
              }))]));
            if (sales.length) {
              var tq = sales.reduce(function (a, x) { return a + num(x.qty); }, 0), custs = {};
              sales.forEach(function (x) { if (x.customer_name) custs[x.customer_name] = 1; });
              hist.appendChild(el('div', { class: 'field-hint', text: t('prodSold', { q: tq, n: Object.keys(custs).length, i: sales.length }) }));
            }
          });
        }
        var m = modal(p ? p.name : t('prodNewBtn'), [el('div', { class: 'form' }, kids), hist], [
          el('button', { type: 'button', class: 'btn', text: t('close'), onclick: function () { m.close(); } }),
          el('button', { type: 'button', class: 'btn primary', text: t('save'), onclick: function (e) {
            if (!String(d.name || '').trim()) { toast(t('errProdName'), 'error'); return; }
            e.target.disabled = true;
            run('saveProductCard', { id: p ? p.id : undefined, name: d.name, code: d.code, unit: d.unit, sale_price: d.sale_price, currency: d.currency, vat_rate: d.vat_rate, depot: d.depot, description: d.description, extra: ex }, t('saved'))
              .then(function () { m.close(); loadProd(); }, function () { e.target.disabled = false; });
          } })
        ], 'wide');
      });
    }

    // ----- düzen düzenleyicisi (ayarlarda): sütunlar / fatura bilgileri / müşteri / ürün alanları -----
    function layEditor(kind, list) {
      var box = el('div', { class: 'fat-ff fat-lay' });
      var draw = function () {
        box.innerHTML = '';
        list.forEach(function (f, i) {
          if (f.del) return;
          var row = el('div', { class: 'r' + (f.on ? '' : ' off') });
          var cb = el('input', { type: 'checkbox', disabled: f.lock ? true : null, title: f.lock ? t('layLocked') : null, onchange: function (e) { f.on = e.target.checked; row.classList.toggle('off', !f.on); } }); cb.checked = !!f.on;
          var lb = el('input', { value: f.label || '', placeholder: f.custom ? t('sFFNew') : fLabel(kind, { k: f.k }, lang()), oninput: function (e) { f.label = e.target.value; } });
          var mv = function (d) { var j = i + d; while (list[j] && list[j].del) j += d; if (j < 0 || j >= list.length) return; var x = list[i]; list[i] = list[j]; list[j] = x; draw(); };
          row.appendChild(cb); row.appendChild(lb);
          row.appendChild(el('span', { class: 'muted small', text: f.custom ? t('layCustom') : f.lock ? '🔒' : '' }));
          row.appendChild(el('div', { class: 'bt' }, [
            el('button', { type: 'button', class: 'icon-btn tiny', title: t('sFFUp'), text: '↑', onclick: function () { mv(-1); } }),
            el('button', { type: 'button', class: 'icon-btn tiny', title: t('sFFDown'), text: '↓', onclick: function () { mv(1); } }),
            f.lock ? null : el('button', { type: 'button', class: 'icon-btn tiny danger', title: t('remove'), text: '✕', onclick: function () { if (f.custom) list.splice(i, 1); else { f.del = true; f.on = false; } draw(); } })
          ]));
          box.appendChild(row);
        });
        box.appendChild(el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;margin-top:4px' }, [
          el('button', { type: 'button', class: 'btn small', text: t('sFFAdd'), onclick: function () {
            list.push({ k: kind.charAt(0) + '_' + Date.now().toString(36), label: '', on: true, custom: true }); draw();
            var rs = box.querySelectorAll('.r'); var ins = rs[rs.length - 1].querySelectorAll('input'); if (ins[1]) ins[1].focus();
          } }),
          el('button', { type: 'button', class: 'btn small ghost', text: t('layReset'), onclick: function () {
            var std = layStd(kind), cus = list.filter(function (f) { return f.custom; });
            list.length = 0; std.concat(cus).forEach(function (f) { list.push(f); }); draw();
          } })
        ]));
      };
      draw();
      return box;
    }

    function openShapeEditor(lay, preview) {
      var u = SHAPE_UI[lang()] || SHAPE_UI.tr;
      var ru = RATE_LAYOUT[lang()] || RATE_LAYOUT.tr;
      var lg = DOC[lang()] ? lang() : 'tr', shape = invoiceShape(lay.invoiceShape);
      var list = el('div', { class: 'fat-shape-list' });
      var labels = el('div', { class: 'fat-shape-headings' });
      var drag;
      function clearDrag() {
        if (!drag) return;
        drag.source.classList.remove('moving');
        if (drag.target) drag.target.classList.remove('before', 'after');
        drag = null;
      }
      function move(from, to) {
        if (to < 0 || to >= shape.sections.length || from === to) return;
        var part = shape.sections.splice(from, 1)[0];
        shape.sections.splice(to, 0, part);
        drawSections();
      }
      function draftField(tag, value, name, oninput, placeholder) {
        var input = el(tag, { dir: 'auto', rows: tag === 'textarea' ? '3' : null,
          'aria-label': name, placeholder: placeholder || name, oninput: function (e) { oninput(e.target.value); } });
        input.value = value || '';
        return input;
      }
      function drawLabels() {
        labels.replaceChildren();
        var defaults = shapeLabelDefaults(lg);
        Object.keys(defaults).forEach(function (key) {
          var name = defaults[key];
          var input = draftField('input', shape.labels[key][lg], name, function (v) { shape.labels[key][lg] = v; });
          input.dataset.shapeHeading = key;
          labels.appendChild(field(name, input));
        });
      }
      function drawSections() {
        list.replaceChildren();
        shape.sections.forEach(function (part, i) {
          var custom = part.id.startsWith('text-'), name = part.id === 'rates' ? ru.section : u[part.id] || u.custom;
          var row = el('div', { class: 'fat-shape-row' + (part.on ? '' : ' off'), 'data-shape-index': String(i), 'data-shape-section': part.id });
          var grip = el('button', { type: 'button', class: 'icon-btn fat-shape-grip', title: u.drag, 'aria-label': u.drag + ' · ' + name, text: '⠿' });
          grip.addEventListener('pointerdown', function (e) {
            if (e.button !== 0 || drag) return;
            grip.setPointerCapture(e.pointerId);
            drag = { from: i, source: row, pointer: e.pointerId };
            row.classList.add('moving');
          });
          grip.addEventListener('pointermove', function (e) {
            if (!drag || drag.pointer !== e.pointerId) return;
            var scroll = list.closest('.modal-body'), bounds = scroll.getBoundingClientRect();
            if (e.clientY < bounds.top + 32) scroll.scrollTop -= 12;
            if (e.clientY > bounds.bottom - 32) scroll.scrollTop += 12;
            if (drag.target) drag.target.classList.remove('before', 'after');
            var target = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-shape-index]');
            drag.target = target && target !== row && list.contains(target) ? target : null;
            if (!drag.target) return;
            var rect = target.getBoundingClientRect();
            drag.after = e.clientY >= rect.top + rect.height / 2;
            target.classList.add(drag.after ? 'after' : 'before');
          });
          grip.addEventListener('pointerup', function (e) {
            if (!drag || drag.pointer !== e.pointerId) return;
            var to = drag.target ? Number(drag.target.dataset.shapeIndex) + (drag.after ? 1 : 0) : i;
            if (drag.target && i < to) to--;
            clearDrag();
            move(i, to);
          });
          grip.addEventListener('pointercancel', clearDrag);
          grip.addEventListener('lostpointercapture', clearDrag);
          var check = el('input', { type: 'checkbox', onchange: function () { part.on = check.checked; row.classList.toggle('off', !part.on); } });
          check.checked = part.on;
          var action = function (label, symbol, disabled, fn) {
            return el('button', { type: 'button', class: 'icon-btn tiny', title: label, 'aria-label': label + ' · ' + name, text: symbol, disabled: disabled || null, onclick: fn });
          };
          row.append(grip, el('label', { class: 'fat-shape-name' }, [check, el('span', { text: name })]),
            el('div', { class: 'fat-shape-actions' }, [
              action(u.up, '↑', i === 0, function () { move(i, i - 1); }),
              action(u.down, '↓', i === shape.sections.length - 1, function () { move(i, i + 1); }),
              custom ? action(t('remove'), '✕', false, function () { shape.sections.splice(i, 1); drawSections(); }) : null
            ]),
            draftField('input', part.title[lg], u.heading + ' · ' + name, function (v) { part.title[lg] = v; }, u.heading));
          if (custom) row.appendChild(draftField('textarea', part.text[lg], u.text, function (v) { part.text[lg] = v; }));
          list.appendChild(row);
        });
      }
      drawSections();
      drawLabels();
      var select = el('select', { onchange: function (e) { lg = e.target.value; drawSections(); drawLabels(); } },
        [['tr', 'langTr'], ['en', 'langEn'], ['ar', 'langAr']].map(function (x) { return opt(x[0], t(x[1]), x[0] === lg); }));
      var placement = el('select', { 'data-rate-placement': '1', onchange: function (e) { shape.ratePlacement = e.target.value; } },
        [opt('inline', ru.inline, shape.ratePlacement === 'inline'), opt('block', ru.block, shape.ratePlacement === 'block')]);
      var lines = el('select', { 'data-rate-lines': '1', onchange: function (e) { shape.rateLines = Number(e.target.value); } },
        [opt(1, ru.one, shape.rateLines === 1), opt(2, ru.two, shape.rateLines === 2)]);
      var m = modal(u.name, [el('div', { class: 'fat-shape' }, [
        el('div', { class: 'field-hint', text: u.hint }),
        field(u.language, select),
        el('div', { class: 'form' }, [field(ru.placement, placement), field(ru.lines, lines)]),
        el('details', {}, [el('summary', { text: u.labels }), labels]),
        el('h3', { class: 'section-title', text: u.sections }),
        list,
        el('div', {}, [el('button', { type: 'button', class: 'btn small', text: '+ ' + u.add, onclick: function () {
          shape.sections.push({ id: 'text-' + uuid(), on: true, title: {}, text: {} }); drawSections();
          list.lastElementChild.querySelector('input:not([type=checkbox])').focus();
        } })])
      ])], [
        el('button', { type: 'button', class: 'btn', text: t('close'), onclick: function () { m.close(); } }),
        el('button', { type: 'button', class: 'btn', text: u.preview, onclick: function () { preview(shape, lg); } }),
        el('button', { type: 'button', class: 'btn primary', text: t('save'), onclick: function (e) {
          var save = e.currentTarget;
          save.disabled = true;
          F().settings.get('invoice_layout').then(function (value) {
            var next = Object.assign({}, jparse(value, {}), { invoiceShape: shape });
            return sset('invoice_layout', JSON.stringify(next));
          }).then(function () {
            lay.invoiceShape = shape; CFG = null; toast(t('saved')); m.close();
          }, function (er) { save.disabled = false; toast(String(er && er.message || er), 'error'); });
        } })
      ], 'wide');
    }

    // ----- ayarlar -----
    function openSettings() {
      loadCfg().then(function (cfg) {
        var c = Object.assign({}, cfg.company), d = Object.assign({ currency: 'USD', tax_rate: 0, template: 'falcon', lang: lang(), scenario: '', inv_type: '', customization: '' }, cfg.defaults);
        var img = { signature: cfg.signature, stamp: cfg.stamp, logo: cfg.logo, logo2: cfg.logo2 || '' };
        // v1.60: fatura düzeni (sütunlar, fatura bilgileri, müşteri ve ürün alanları), karekod / barkod
        var lay = Object.assign({}, cfg.layout, {
          cols: layOf(cfg, 'cols'), meta: layOf(cfg, 'meta'), cust: layOf(cfg, 'cust'), prod: layOf(cfg, 'prod'),
          qr: (cfg.layout || {}).qr !== false, barcode: (cfg.layout || {}).barcode !== false,
          summaryRows: Object.assign({}, (cfg.layout || {}).summaryRows)
        });
        var sumUI = SUMMARY_UI[lang()] || SUMMARY_UI.tr;
        var ru = RATE_LAYOUT[lang()] || RATE_LAYOUT.tr;
        var market;
        var marketSource = el('div', { class: 'field-hint', role: 'status' });
        var marketRates = el('div', { class: 'form', 'data-invoice-market-rates': '1' });
        var marketRefresh = el('button', { class: 'btn small', type: 'button', text: ru.refresh, onclick: loadToday });
        async function loadToday() {
          var date = today(), live;
          marketRefresh.disabled = true;
          marketSource.textContent = ru.loading;
          try {
            if (navigator.onLine !== false) live = await invoiceMarketRates().catch(function () { return null; });
            market = live?.date === date ? live : await findDayRates(date, false);
            var rates = market?.rates || { USD: 1 };
            marketRates.replaceChildren(...['USD', 'TRY', 'SYP'].map(function (c) {
              return el('div', { class: 'field', 'data-rate-currency': c }, [
                el('span', { class: 'field-label', text: c === 'TRY' ? 'TL (TRY)' : c }),
                el('strong', { dir: 'ltr', text: c === 'USD' ? '1' : rates[c] ? fmt(rates[c], 'X', lang()) : '—' })
              ]);
            }));
            marketSource.textContent = market ? ru.market + ' · ' + fxSource(market) : dmy(date) + ' · ' + ru.missing;
          } catch (e) {
            marketSource.textContent = dmy(date) + ' · ' + ru.missing;
          } finally { marketRefresh.disabled = false; }
        }
        var layoutSummary = summaryControls({ layout: lay }, null, function (key, checked) { lay.summaryRows[key] = checked; });
        var chk = function (k, label) { var x = el('input', { type: 'checkbox', onchange: function (e) { lay[k] = e.target.checked; } }); x.checked = !!lay[k]; return el('label', { class: 'check' }, [x, el('span', { text: label })]); };
        var bound = {};
        var sync = function (k, src) { (bound[k] || []).forEach(function (x) { if (x !== src) x.value = c[k] || ''; }); };
        var ci = function (k, attrs) { var a = Object.assign({ value: c[k] || '', oninput: function (e) { c[k] = e.target.value; sync(k, e.target); } }, attrs || {}); var tag = a.tag || 'input'; delete a.tag; var x = el(tag, a); if (tag === 'textarea') x.value = c[k] || ''; (bound[k] = bound[k] || []).push(x); return x; };
        // alt bilgi alanları düzenleyicisi
        var ff = ffList(c).map(function (f) { return Object.assign({}, f); });
        var ffTitles = (Array.isArray(c.footer_titles) ? c.footer_titles : []).slice(0, 4); while (ffTitles.length < 4) ffTitles.push('');
        var FL = DOC[lang()] ? DOC[lang()].ff : DOC.tr.ff;
        var ffBox = el('div', { class: 'fat-ff' });
        var drawFF = function () {
          ffBox.innerHTML = '';
          Object.keys(bound).forEach(function (k) { bound[k] = bound[k].filter(function (x) { return !x._ff; }); });
          ffBox.appendChild(el('div', { class: 'r hd' }, [el('span'), el('span', { text: t('sFFLabel') }), el('span', { text: t('sFFValue') }), el('span', { text: t('sFFCol') }), el('span')]));
          ff.forEach(function (f, i) {
            var custom = f.k === 'custom' || FF_KEYS.indexOf(f.k) < 0;
            var row = el('div', { class: 'r' + (f.on === false ? ' off' : '') });
            var cb = el('input', { type: 'checkbox', onchange: function (e) { f.on = e.target.checked; row.classList.toggle('off', !f.on); } }); cb.checked = f.on !== false;
            var lb = el('input', { value: f.label || '', placeholder: custom ? t('sFFNew') : FL[f.k], oninput: function (e) { f.label = e.target.value; } });
            var val;
            if (custom) val = el('input', { value: f.value || '', oninput: function (e) { f.value = e.target.value; } });
            else { val = ci(f.k, FF_LTR[f.k] ? { dir: 'ltr' } : null); val._ff = 1; }
            var col = el('select', { onchange: function (e) { f.col = Number(e.target.value); } }, [1, 2, 3, 4].map(function (n) { return opt(n, String(n), Number(f.col) === n); }));
            var mv = function (d) { var j = i + d; if (j < 0 || j >= ff.length) return; var x = ff[i]; ff[i] = ff[j]; ff[j] = x; drawFF(); };
            row.appendChild(cb); row.appendChild(lb); row.appendChild(val); row.appendChild(col);
            row.appendChild(el('div', { class: 'bt' }, [
              el('button', { type: 'button', class: 'icon-btn tiny', title: t('sFFUp'), text: '↑', onclick: function () { mv(-1); } }),
              el('button', { type: 'button', class: 'icon-btn tiny', title: t('sFFDown'), text: '↓', onclick: function () { mv(1); } }),
              el('button', { type: 'button', class: 'icon-btn tiny danger', title: t('remove'), text: '✕', onclick: function () { ff.splice(i, 1); drawFF(); } })
            ]));
            ffBox.appendChild(row);
          });
          ffBox.appendChild(el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;margin-top:4px' }, [
            el('button', { type: 'button', class: 'btn small', text: t('sFFAdd'), onclick: function () { ff.push({ k: 'custom', label: '', value: '', col: 1, on: true }); drawFF(); var rs = ffBox.querySelectorAll('.r'); var ins = rs[rs.length - 1].querySelectorAll('input'); if (ins[1]) ins[1].focus(); } }),
            el('button', { type: 'button', class: 'btn small ghost', text: t('sFFReset'), onclick: function () {
              ff = ffDefault().concat(ff.filter(function (f) { return f.k === 'custom'; })); drawFF();
            } })
          ]));
        };
        var ffTitleBox = el('div', { class: 'fat-ff-t' }, [0, 1, 2, 3].map(function (i) {
          var D0 = DOC[lang()] || DOC.tr;
          return el('input', { value: ffTitles[i], placeholder: (i + 1) + ' · ' + [D0.seller, D0.contactH, D0.legalH, D0.bankH][i], oninput: function (e) { ffTitles[i] = e.target.value; } });
        }));
        var prefix = el('input', { value: cfg.prefix || 'FAL', dir: 'ltr', maxlength: '12' });
        var imgRow = function (key, transparent, dark) {
          var box = el('div', { class: 'fat-img' });
          var draw = function () {
            box.innerHTML = '';
            var src = key === 'logo' ? logoSrcOf(img.logo, '#ffffff') : key === 'signature' ? (img.signature || SAMPLE_SIGN) : img[key];
            box.appendChild(el('div', { class: 'pv' + ((key === 'logo' && builtinLogo(img.logo)) || dark ? ' dark' : '') }, [src ? el('img', { src: src, alt: '' }) : el('span', { class: 'muted small', text: '—' })]));
            if (key === 'logo') {
              [['falcon', 'sLogoFalcon'], ['falcon-cti', 'sLogoFalconCti']].forEach(function (x) {
                var on = (img.logo || 'falcon') === x[0];
                box.appendChild(el('button', { type: 'button', class: 'btn small' + (on ? ' primary' : ' ghost'), text: (on ? '✓ ' : '') + t(x[1]), onclick: function () { img.logo = x[0]; draw(); } }));
              });
            }
            box.appendChild(el('button', { type: 'button', class: 'btn small' + (key === 'logo' && !builtinLogo(img.logo) ? ' primary' : ''), text: (key === 'logo' ? !builtinLogo(img.logo) : img[key]) ? t('change') : (key === 'logo' ? t('sLogoCustom') : t('upload')), onclick: function () {
              pickImage(transparent).then(function (du) { if (du) { img[key] = du; draw(); } }, function () { toast(t('imgFail'), 'error'); });
            } }));
            var has = key !== 'logo' && !!img[key];
            if (has) box.appendChild(el('button', { type: 'button', class: 'btn small ghost', text: t('remove'), onclick: function () { img[key] = ''; draw(); } }));
            if (key === 'signature') box.appendChild(el('div', { class: 'field-hint', style: 'flex-basis:100%', text: img.signature ? '✓ ' + t('signReal') : '⚠ ' + t('signSample') }));
            if (key === 'stamp' && !img.stamp) box.appendChild(el('span', { class: 'muted small', text: t('stampNone') }));
            if (key === 'logo2' && !img.logo2) box.appendChild(el('span', { class: 'muted small', text: t('logo2None') }));
          };
          draw(); return box;
        };
        var dCur = el('select', { onchange: function (e) { d.currency = e.target.value; } }, CUR.map(function (x) { return opt(x, curLbl(x), d.currency === x); }));
        var dTax = el('input', { type: 'number', step: 'any', min: '0', max: '100', dir: 'ltr', value: String(d.tax_rate || 0), oninput: function (e) { d.tax_rate = num(e.target.value); } });
        var dTpl = el('select', { onchange: function (e) { d.template = e.target.value; } }, TEMPLATES.map(function (x) { return opt(x, t('tpl' + x.charAt(0).toUpperCase() + x.slice(1)), d.template === x); }));
        var dVt = el('input', { type: 'checkbox', onchange: function (e) { d.vat_on = e.target.checked; } }); dVt.checked = d.vat_on !== false;
        var dSd = el('input', { type: 'checkbox', onchange: function (e) { d.status_stamp = e.target.checked; } }); dSd.checked = d.status_stamp !== false;
        var dLg = el('select', { onchange: function (e) { d.lang = e.target.value; } }, [['tr', 'langTr'], ['en', 'langEn'], ['ar', 'langAr']].map(function (x) { return opt(x[0], t(x[1]), d.lang === x[0]); }));
        var posSel = el('select', { onchange: function (e) { c.info_pos = e.target.value; } }, [['top', 'sPosTop'], ['bottom', 'sPosBottom'], ['both', 'sPosBoth']].map(function (x) { return opt(x[0], t(x[1]), (c.info_pos || 'both') === x[0]); }));
        drawFF();
        var previewLayout = function (layout, defaults, showSampleRates) {
          var co = Object.assign({}, c, { footer_fields: ff, footer_titles: ffTitles }); if (!co.name) co.name = 'Falcon System';
          var px = String(prefix.value || 'FAL').trim().replace(/[^\w-]+/g, '').slice(0, 12) || 'FAL';
          var tmp = { company: co, defaults: defaults, prefix: px, signature: img.signature || '', stamp: img.stamp || '', logo: img.logo || 'falcon', logo2: img.logo2 || '', layout: layout };
          var sample = sampleInv(tmp, defaults);
          if (market?.date === today()) {
            var meta = jparse(sample.meta, {});
            meta.fx_day = JSON.stringify(market);
            sample.meta = JSON.stringify(meta);
          }
          if (showSampleRates) sample.template = withFx(sample.template, true);
          openPreview(sample, { cfg: tmp, sampleCurrentRates: true, tag: t('previewSample'), extra: function () { return []; } });
        };
        var shapeUi = SHAPE_UI[lang()] || SHAPE_UI.tr;
        var body = [
          el('div', {}, [el('button', { type: 'button', class: 'btn', text: shapeUi.name, onclick: function () {
            openShapeEditor(lay, function (shape, lg) {
              previewLayout(Object.assign({}, lay, { invoiceShape: shape }), Object.assign({}, d, { template: 'falcon', lang: lg }), true);
            });
          } })]),
          el('div', { class: 'fat-shape' }, [
            el('h3', { class: 'section-title', text: ru.name }),
            marketRates,
            el('div', { class: 'actions' }, [marketRefresh, marketSource]),
            chk('fx_show', t('layFx')),
            el('div', { class: 'field-hint', text: t('layFxHint') })
          ]),
          el('h3', { class: 'section-title', text: t('sCompany') }),
          el('div', { class: 'form' }, [
            field(t('sName'), ci('name')), field(t('sTax'), ci('tax', { dir: 'ltr' })), field(t('sPhone'), ci('phone', { dir: 'ltr', inputmode: 'tel' })), field(t('sEmail'), ci('email', { type: 'email', dir: 'ltr' })),
            field(t('sAddress'), ci('address', { tag: 'textarea', rows: 2 }), { span: 2 }), field(t('sWeb'), ci('web', { dir: 'ltr' })), field(t('sPrefix'), prefix),
            field(t('sBank'), ci('bank', { tag: 'textarea', rows: 2 }), { span: 2 }), field(t('sFooter'), ci('footer'), { span: 2 }),
            field(t('sPos'), posSel),
            field(t('sFF'), ffBox, { span: 2, group: true, hint: t('sFFHint') }),
            field(t('sFFCols'), ffTitleBox, { span: 2, group: true, hint: t('sFFColsHint') }),
            field(t('sLogo'), imgRow('logo', false), { span: 2, group: true }),
            field(t('sSign'), imgRow('signature', true), { span: 2, group: true }),
            field(t('sStamp'), imgRow('stamp', true), { span: 2, group: true }),
            field(t('sLogo2'), imgRow('logo2', false), { span: 2, group: true, hint: t('sLogo2Hint') })
          ]),
          el('h3', { class: 'section-title', style: 'margin-top:16px', text: t('sLayout') }),
          el('div', { class: 'field-hint', style: 'margin-bottom:8px', text: t('sLayoutHint') }),
          el('div', { class: 'form' }, [
            field(t('layCols'), layEditor('cols', lay.cols), { span: 2, group: true, hint: t('layColsHint') }),
            field(t('layMeta'), layEditor('meta', lay.meta), { span: 2, group: true }),
            field(t('layCust'), layEditor('cust', lay.cust), { span: 2, group: true, hint: t('layCustHint') }),
            field(t('layProd'), layEditor('prod', lay.prod), { span: 2, group: true }),
            field(sumUI.title, layoutSummary, { span: 2, group: true, hint: sumUI.hint }),
            el('div', { class: 'span-2 fat-chks' }, [chk('qr', t('layQr')), chk('barcode', t('layBarcode'))])
          ]),
          el('h3', { class: 'section-title', style: 'margin-top:16px', text: t('sDefaults') }),
          el('div', { class: 'form' }, [field(t('currency'), dCur), field(t('taxRate'), dTax, { hint: t('dVatHint') }), field(t('template'), dTpl), field(t('lang'), dLg), el('label', { class: 'check span-2' }, [dSd, el('span', { text: t('statusDefault') })]), el('label', { class: 'check span-2' }, [dVt, el('span', { text: t('vatDefault') })]),
            field(fLabel('meta', { k: 'scenario' }, lang()), el('input', { value: d.scenario || '', list: 'fat-dl-sc', oninput: function (e) { d.scenario = e.target.value; d.meta_set = true; } })),
            field(fLabel('meta', { k: 'inv_type' }, lang()), el('input', { value: d.inv_type || '', list: 'fat-dl-it', oninput: function (e) { d.inv_type = e.target.value; d.meta_set = true; } })),
            field(fLabel('meta', { k: 'customization' }, lang()), el('input', { value: d.customization || '', dir: 'ltr', oninput: function (e) { d.customization = e.target.value; d.meta_set = true; } })),
            el('datalist', { id: 'fat-dl-sc' }, ['TEMELFATURA', 'TICARIFATURA', 'EARSIVFATURA', 'IHRACAT', 'KAMU'].map(function (v) { return el('option', { value: v }); })),
            el('datalist', { id: 'fat-dl-it' }, ['SATIS', 'IADE', 'TEVKIFAT', 'ISTISNA', 'OZELMATRAH', 'IHRACKAYITLI'].map(function (v) { return el('option', { value: v }); }))])
        ];
        var m = modal(t('sTitle'), body, [
          el('button', { type: 'button', class: 'btn', text: t('close'), onclick: function () { m.close(); } }),
          el('button', { type: 'button', class: 'btn', text: '👁 ' + t('preview'), onclick: function () {
            previewLayout(lay, d);
          } }),
          el('button', { type: 'button', class: 'btn primary', text: t('save'), onclick: function (e) {
            e.target.disabled = true;
            var px = String(prefix.value || 'FAL').trim().replace(/[^\w-]+/g, '').slice(0, 12) || 'FAL';
            c.footer_fields = ff; c.footer_titles = ffTitles;
            Promise.all([sset('invoice_company', JSON.stringify(c)), sset('invoice_defaults', JSON.stringify(d)), sset('invoice_prefix', px),
              sset('invoice_signature', img.signature || ''), sset('invoice_stamp', img.stamp || ''), sset('invoice_logo', img.logo || 'falcon'),
              sset('invoice_layout', JSON.stringify(lay)), sset('invoice_logo2', img.logo2 || '')])
              .then(function () { CFG = null; toast(t('saved')); m.close(); }, function (er) { e.target.disabled = false; toast(String(er && er.message || er), 'error'); });
          } })
        ], 'wide');
        loadToday();
      });
    }

    var qrModal = null, qrRequest = 0;
    async function receiveInvoiceQr() {
      var qrApi = window.FalconInvoiceQr;
      if (!qrApi || !alive || !await qrApi.unlocked() || !alive) return;
      var query = qrApi.next();
      if (!query) return;
      var request = ++qrRequest;
      function label(key) { return qrApi.t(key, lang()); }
      try {
        var inv = await qrApi.lookup(query, q);
        if (!await qrApi.unlocked() || !alive || request !== qrRequest) return;
        if (qrModal) { qrModal.close(); qrModal = null; }
        if (!inv) { toast(label('missing'), 'error'); return; }
        var buttons = [
          el('button', { type: 'button', class: 'btn', text: t('close'), onclick: function () { qrModal.close(); } }),
          el('button', { type: 'button', class: 'btn', text: label('view'), onclick: function () {
            if (alive) { qrModal.close(); openPreview(inv); }
          } }),
          el('button', { type: 'button', class: 'btn primary', text: label('edit'), onclick: async function () {
            if (await qrApi.unlocked() && alive && request === qrRequest) {
              var latest = await qrApi.lookup(query, q).catch(function () { return null; });
              if (!alive || request !== qrRequest || !await qrApi.unlocked()) return;
              if (!latest || latest.id !== inv.id) { toast(label('missing'), 'error'); return; }
              qrModal.close(); openEditor(latest);
            }
          } })
        ];
        qrModal = modal(label('title') + ' · ' + inv.number, [
          el('b', { text: inv.customer_name, dir: 'auto' }),
          el('p', { text: dmy(inv.date) + ' · ' + fmt(inv.total, inv.currency_code) + ' ' + inv.currency_code, dir: 'auto' })
        ], buttons);
      } catch {
        if (alive && request === qrRequest) toast(label('readError'), 'error');
      }
    }
    window.addEventListener('falcon-invoice-qr', receiveInvoiceQr);
    receiveInvoiceQr();
    drawTabs(); drawHead(); load(); loadCfg();
    var off = null;
    try { if (F().sync && F().sync.onChanged) off = F().sync.onChanged(function () { CFG = null; reload(); }); } catch (e) {}
    var langObs = new MutationObserver(function () { drawTabs(); drawHead(); reload(); });
    try { langObs.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] }); } catch (e) {}
    // v1.88: «Bu ödeme şu faturaya mı?» onaylanınca liste yenilenir
    var onInv = function () { if (alive) reload(); };
    window.addEventListener('falcon-invoices-changed', onInv);
    return function () { alive = false; if (qrModal) qrModal.close(); window.removeEventListener('falcon-invoice-qr', receiveInvoiceQr); window.removeEventListener('falcon-invoices-changed', onInv); try { langObs.disconnect(); } catch (e) {} try { if (typeof off === 'function') off(); } catch (e) {} };
  }

  if (document.head) style(); else document.addEventListener('DOMContentLoaded', style);
  window.FalconFatura = { mount: mount, targetInvoiceTotal: targetInvoiceTotal, targetAmount: targetAmount, pickAssistantReceipt: pickAssistantReceipt, assistantReceipt: assistantReceipt, receiptRank: receiptRank, mountRates: mountRates, answerExchangeQuestion: answerExchangeQuestion, parseExchangeQuestion: parseExchangeQuestion, html: invoiceHtml, savePdf: savePdf, translateNames: translateNames, mergeInvoiceDraft: mergeInvoiceDraft, applyMergedRates: applyMergedRates, invoiceFxDraft: invoiceFxDraft, namesPref: pvNamesPref, logo: falconLogo, version: '1.64.0' };
})();
