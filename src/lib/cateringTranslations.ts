import { normalizeKitchenQuantityUnit } from './calculations';

export type SupportedKitchenLanguage = 'English' | 'Telugu' | 'Hindi' | 'Urdu' | 'Tamil' | 'Kannada';

interface TermTranslation {
  Telugu: string;
  Hindi: string;
  Urdu: string;
}

const DISH_TRANSLATIONS: Record<string, TermTranslation> = {
  'butter chicken': { Telugu: 'బటర్ చికెన్', Hindi: 'बटर चिकन', Urdu: 'بٹر چکن' },
  'chicken fry': { Telugu: 'చికెన్ ఫ్రై', Hindi: 'चिकन फ्राई', Urdu: 'چکن فرائی' },
  'chicken biryani': { Telugu: 'చికెన్ బిర్యానీ', Hindi: 'चिकन बिरयानी', Urdu: 'چکن بریانی' },
  'bagara rice': { Telugu: 'బగారా రైస్', Hindi: 'बगारा राइस', Urdu: 'بگارا چاول' },
  'chicken curry': { Telugu: 'చికెన్ కర్రీ', Hindi: 'चिकन करी', Urdu: 'چکن سالن' },
  'mutton curry': { Telugu: 'మటన్ కర్రీ', Hindi: 'मटन करी', Urdu: 'مٹن سالن' },
  'mutton biryani': { Telugu: 'మటన్ బిర్యానీ', Hindi: 'मटन बिरयानी', Urdu: 'مٹن بریانی' },
  'bread halwa': { Telugu: 'బ్రెడ్ హల్వా', Hindi: 'ब्रेड हलवा', Urdu: 'ڈبل روٹی کا حلوہ' },
  'rumali roti': { Telugu: 'రుమాలి రోటీ', Hindi: 'रुमाली रोटी', Urdu: 'رومالی روٹی' },
  'kushka rice': { Telugu: 'కుష్కా రైస్', Hindi: 'खुश्का राइस', Urdu: 'خشکہ چاول' },
};

const INGREDIENT_TRANSLATIONS: Record<string, TermTranslation> = {
  'basmathi rice': { Telugu: 'బాస్మతి బియ్యం', Hindi: 'बासमती चावल', Urdu: 'باسمتی چاول' },
  'kurnoolsona rice': { Telugu: 'కర్నూల్ సోనా బియ్యం', Hindi: 'कर्नूल सोना चावल', Urdu: 'کرنول سونا چاول' },
  mutton: { Telugu: 'మటన్ (మేక మాంసం)', Hindi: 'मटन', Urdu: 'مٹن (بکرے کا گوشت)' },
  'chicken bralier': { Telugu: 'బ్రాయిలర్ చికెన్', Hindi: 'ब्रॉयलर चिकन', Urdu: 'برائلر چکن' },
  allam: { Telugu: 'అల్లం', Hindi: 'अदरक', Urdu: 'ادرک' },
  vellulli: { Telugu: 'వెల్లుల్లి', Hindi: 'लहसुन', Urdu: 'لہسن' },
  ghee: { Telugu: 'నెయ్యి', Hindi: 'घी', Urdu: 'گھی' },
  oil: { Telugu: 'వంట నూనె', Hindi: 'तेल', Urdu: 'کھانے کا تیل' },
  'mithai rangu': { Telugu: 'మిఠాయి రంగు (ఫుడ్ కలర్)', Hindi: 'मीठाई रंग', Urdu: 'میٹھا رنگ' },
  geedipappu: { Telugu: 'జీడిపప్పు', Hindi: 'काजू', Urdu: 'کاجو' },
  dalsinchekka: { Telugu: 'దాల్చిన చెక్క', Hindi: 'दालचीनी', Urdu: 'دار چینی' },
  yaalukalu: { Telugu: 'యాలకులు', Hindi: 'इलायची', Urdu: 'الائچی' },
  lavangaalu: { Telugu: 'లవంగాలు', Hindi: 'लौंग', Urdu: 'لونگ' },
  'pacchhi sanagapappu': { Telugu: 'పచ్చి శనగపప్పు', Hindi: 'चना दाल', Urdu: 'چنا دال' },
  chinthapandu: { Telugu: 'చింతపండు', Hindi: 'इमली', Urdu: 'املی' },
  pasupu: { Telugu: 'పసుపు', Hindi: 'हल्दी', Urdu: 'ہلدی' },
  kaaram: { Telugu: 'కారం పొడి', Hindi: 'लाल मिर्च पाउडर', Urdu: 'لال مرچ پاؤڈر' },
  kalluppu: { Telugu: 'కల్లు ఉప్పు', Hindi: 'मोटा नमक', Urdu: 'موٹا نمک' },
  ullipaayalu: { Telugu: 'ఉల్లిపాయలు', Hindi: 'प्याज', Urdu: 'پیاز' },
  'venigar bottle': { Telugu: 'వెనిగర్ బాటిల్', Hindi: 'सिरका बोतल', Urdu: 'سرکہ بوتل' },
  'green chilli sos': { Telugu: 'గ్రీన్ చిల్లీ సాస్', Hindi: 'ग्रीन चिली सॉस', Urdu: 'گرین چلی ساس' },
  'tamata sos': { Telugu: 'టమాటా సాస్', Hindi: 'टमाटर सॉस', Urdu: 'ٹماٹر کیچپ' },
  'soya sos': { Telugu: 'సోయా సాస్', Hindi: 'सोया सॉस', Urdu: 'سویا ساس' },
  'corn flour': { Telugu: 'కార్న్ ఫ్లోర్ (మొక్కజొన్న పిండి)', Hindi: 'कॉर्न फ्लोर', Urdu: 'کارن فلور' },
  'kasthurimethi aaku': { Telugu: 'కస్తూరి మేతి ఆకు', Hindi: 'कसूरी मेथी', Urdu: 'قصوری میتھی' },
  'white pepper': { Telugu: 'తెల్ల మిరియాల పొడి', Hindi: 'सफेद मिर्च', Urdu: 'سفید مرچ' },
  'black pepper': { Telugu: 'నల్ల మిరియాల పొడి', Hindi: 'काली मिर्च', Urdu: 'کالی مرچ' },
  salt: { Telugu: 'ఉప్పు', Hindi: 'नमक', Urdu: 'نمک' },
  'orange and red colour': { Telugu: 'ఆరెంజ్ & రెడ్ ఫుడ్ కలర్', Hindi: 'नारंगी और लाल रंग', Urdu: 'نارنجی اور لال رنگ' },
  'chicken tandoori masala': { Telugu: 'చికెన్ తందూరి మసాలా', Hindi: 'चिकन तंदूरी मसाला', Urdu: 'چکن تندوری مصالحہ' },
  'chat masala': { Telugu: 'చాట్ మసాలా', Hindi: 'चाट मसाला', Urdu: 'چاٹ مصالحہ' },
  'mutton masala': { Telugu: 'మటన్ మసాలా', Hindi: 'मटन मसाला', Urdu: 'مٹن مصالحہ' },
  gasagasalu: { Telugu: 'గసగసాలు', Hindi: 'खसखस', Urdu: 'خشخاش' },
  shazeera: { Telugu: 'షాజీరా', Hindi: 'शाही जीरा', Urdu: 'شاہ زیرہ' },
  maida: { Telugu: 'మైదా పిండి', Hindi: 'मैदा', Urdu: 'میدہ' },
  'salad oil': { Telugu: 'సలాడ్ ఆయిల్', Hindi: 'सलाद तेल', Urdu: 'سلاد تیل' },
  'milk maid dabba': { Telugu: 'మిల్క్‌మెయిడ్ డబ్బా', Hindi: 'मिल्कमेड टिन', Urdu: 'ملک میڈ ڈبہ' },
  eggs: { Telugu: 'కోడిగుడ్లు', Hindi: 'अंडे', Urdu: 'انڈے' },
  baadam: { Telugu: 'బాదం పప్పు', Hindi: 'बादाम', Urdu: 'بادام' },
  pucchhapappu: { Telugu: 'పుచ్చపప్పు', Hindi: 'मगज (तरबूज के बीज)', Urdu: 'تربوز کے بیج (مغز)' },
  kobbarikailu: { Telugu: 'కొబ్బరికాయలు', Hindi: 'नारियल', Urdu: 'ناریل' },
  'jilakarra powder': { Telugu: 'జీలకర్ర పొడి', Hindi: 'जीरा पाउडर', Urdu: 'زیرہ پاؤڈر' },
  'aanasaa puvvu': { Telugu: 'అనాస పువ్వు', Hindi: 'चक्र फूल', Urdu: 'بادیان کا پھول' },
  'dhaniya powder': { Telugu: 'ధనియాల పొడి', Hindi: 'धनिया पाउडर', Urdu: 'دھنیا پاؤڈر' },
  'navarang bread': { Telugu: 'నవరంగ్ బ్రెడ్', Hindi: 'नवरंग ब्रेड', Urdu: 'نورنگ ڈبل روٹی' },
  sugar: { Telugu: 'చక్కెర (పంచదార)', Hindi: 'चीनी', Urdu: 'چینی' },
  kissmiss: { Telugu: 'కిస్మిస్ (ఎండు ద్రాక్ష)', Hindi: 'किशमिश', Urdu: 'کشمش' },
  'kotthimeera kattalu': { Telugu: 'కొత్తిమీర కట్టలు', Hindi: 'हरा धनिया गड्डी', Urdu: 'ہرا دھنیا گڈی' },
  'podina kattalu': { Telugu: 'పుదీనా కట్టలు', Hindi: 'पुदीना गड्डी', Urdu: 'پودینہ گڈی' },
  sorakai: { Telugu: 'సొరకాయ', Hindi: 'लौकी', Urdu: 'لوکی' },
  tomata: { Telugu: 'టమాటాలు', Hindi: 'टमाटर', Urdu: 'ٹماٹر' },
  pacchimirchi: { Telugu: 'పచ్చిమిర్చి', Hindi: 'हरी मिर्च', Urdu: 'ہری مرچ' },
  vankailu: { Telugu: 'వంకాయలు', Hindi: 'बैंगन', Urdu: 'بینگن' },
  nimmakailu: { Telugu: 'నిమ్మకాయలు', Hindi: 'नींबू', Urdu: 'لیموں' },
  'gongoora aaku': { Telugu: 'గోంగూర ఆకు', Hindi: 'अंबाड़ी (गोंगुरा)', Urdu: 'گونگورا پتے' },
  karivepaku: { Telugu: 'కరివేపాకు', Hindi: 'करी पत्ता', Urdu: 'کڑی پتہ' },
  curd: { Telugu: 'పెరుగు', Hindi: 'दही', Urdu: 'دہی' },
  milk: { Telugu: 'పాలు', Hindi: 'दूध', Urdu: 'دودھ' },
  'pikka kova': { Telugu: 'ఫీకా కోవా', Hindi: 'फीका खोया', Urdu: 'پھیکا کھویا' },
  'vijaya cream': { Telugu: 'విజయ క్రీమ్', Hindi: 'विजया क्रीम', Urdu: 'وجیا کریم' },
  'vijaya butter': { Telugu: 'విజయ బటర్ (వెన్న)', Hindi: 'विजया मक्खन', Urdu: 'وجیا مکھن' },
  'sain cloath': { Telugu: 'షైన్ క్లాత్ (బట్ట)', Hindi: 'मुलायम कपड़ा', Urdu: 'ململ کپڑا' },
  geedinuka: { Telugu: 'జీడి నూక', Hindi: 'काजू टुकड़ा', Urdu: 'کاجو ٹکڑا' },
};

const UNIT_TRANSLATIONS: Record<string, TermTranslation> = {
  kg: { Telugu: 'కిలోలు (Kg)', Hindi: 'किलो (Kg)', Urdu: 'کلو (Kg)' },
  g: { Telugu: 'గ్రాములు (g)', Hindi: 'ग्राम (g)', Urdu: 'گرام (g)' },
  l: { Telugu: 'లీటర్లు (Litre)', Hindi: 'लीटर (Litre)', Urdu: 'لیٹر (Litre)' },
  ml: { Telugu: 'మి.లీ. (ml)', Hindi: 'मिली (ml)', Urdu: 'ملی لیٹر (ml)' },
  pcs: { Telugu: 'నంబర్లు (Number)', Hindi: 'नग (Number)', Urdu: 'عدد (Number)' },
  pkt: { Telugu: 'ప్యాకెట్లు', Hindi: 'पैकेट', Urdu: 'پیکٹ' },
  box: { Telugu: 'బాక్సులు', Hindi: 'डिब्बे', Urdu: 'ڈبے' },
  tin: { Telugu: 'టిన్లు', Hindi: 'टिन', Urdu: 'ٹن' },
  set: { Telugu: 'సెట్లు', Hindi: 'सेट', Urdu: 'سیٹ' },
  bag: { Telugu: 'బస్తాలు (Bags)', Hindi: 'बोरी (Bags)', Urdu: 'بوری (Bags)' },
  bags: { Telugu: 'బస్తాలు (Bags)', Hindi: 'बोरी (Bags)', Urdu: 'بوری (Bags)' },
  bottle: { Telugu: 'బాటిళ్లు (Bottles)', Hindi: 'बोतल (Bottles)', Urdu: 'بوتل (Bottles)' },
  bottles: { Telugu: 'బాటిళ్లు (Bottles)', Hindi: 'बोतल (Bottles)', Urdu: 'بوتل (Bottles)' },
  tray: { Telugu: 'ట్రేలు (Trays)', Hindi: 'ट्रे (Trays)', Urdu: 'ٹرے (Trays)' },
  trays: { Telugu: 'ట్రేలు (Trays)', Hindi: 'ट्रे (Trays)', Urdu: 'ٹرے (Trays)' },
  can: { Telugu: 'క్యాన్లు (Cans)', Hindi: 'कैन (Cans)', Urdu: 'کین (Cans)' },
  crate: { Telugu: 'క్రేట్లు (Crates)', Hindi: 'क्रेट (Crates)', Urdu: 'کریٹ (Crates)' },
  bunch: { Telugu: 'కట్టలు (Bunches)', Hindi: 'गड्डी (Bunches)', Urdu: 'گڈی (Bunches)' },
  loaf: { Telugu: 'లోఫ్‌లు (Loaves)', Hindi: 'लोफ (Loaves)', Urdu: 'ڈبل روٹی (Loaves)' },
  jar: { Telugu: 'జార్లు (Jars)', Hindi: 'जार (Jars)', Urdu: 'جار (Jars)' },
  bucket: { Telugu: 'బకెట్లు (Buckets)', Hindi: 'बाल्टी (Buckets)', Urdu: 'بالٹی (Buckets)' },
  carton: { Telugu: 'కార్టన్లు (Cartons)', Hindi: 'कार्टन (Cartons)', Urdu: 'کارٹن (Cartons)' },
  pouch: { Telugu: 'పౌచ్‌లు (Pouches)', Hindi: 'पाउच (Pouches)', Urdu: 'پاؤچ (Pouches)' },
  block: { Telugu: 'బ్లాక్‌లు (Blocks)', Hindi: 'ब्लॉक (Blocks)', Urdu: 'بلاک (Blocks)' },
};

const KITCHEN_LANG_KEY = 'moin-events-kitchen-language';

export function getPreferredKitchenLanguage(): SupportedKitchenLanguage {
  try {
    const saved = localStorage.getItem(KITCHEN_LANG_KEY);
    if (
      saved === 'English' ||
      saved === 'Telugu' ||
      saved === 'Hindi' ||
      saved === 'Urdu' ||
      saved === 'Tamil' ||
      saved === 'Kannada'
    ) {
      return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return 'Telugu';
}

export function setPreferredKitchenLanguage(lang: SupportedKitchenLanguage): void {
  try {
    localStorage.setItem(KITCHEN_LANG_KEY, lang);
  } catch {
    // Ignore storage errors
  }
}

export function formatDisplayUnit(unit: string): string {
  const u = unit.trim().toLowerCase();
  if (u === 'kg') return 'Kg';
  if (u === 'g' || u === 'grams' || u === 'gram') return 'Grams';
  if (u === 'l' || u === 'litre' || u === 'liter') return 'Litre';
  if (u === 'ml') return 'ml';
  if (u === 'pcs' || u === 'number' || u === 'nos') return 'Number';
  return unit;
}

export function translateTermBuiltIn(
  rawName: string,
  language: SupportedKitchenLanguage,
  kind: 'dish' | 'ingredient' | 'unit' = 'ingredient'
): string {
  if (language === 'English') {
    return kind === 'unit' ? formatDisplayUnit(rawName) : rawName;
  }
  if (language !== 'Telugu' && language !== 'Hindi' && language !== 'Urdu') {
    return kind === 'unit' ? formatDisplayUnit(rawName) : rawName;
  }

  const key = rawName.replace(/_/g, ' ').trim().toLowerCase();
  const dict =
    kind === 'dish'
      ? DISH_TRANSLATIONS
      : kind === 'unit'
        ? UNIT_TRANSLATIONS
        : INGREDIENT_TRANSLATIONS;

  const entry = dict[key];
  if (entry) return entry[language];
  return kind === 'unit' ? formatDisplayUnit(rawName) : rawName;
}

export function formatKitchenSheetText(params: {
  title: string;
  guestCount?: number;
  language: SupportedKitchenLanguage;
  ingredients: Array<{ name: string; quantity: number; unit: string }>;
}): string {
  const { title, guestCount, language, ingredients } = params;
  const translatedTitle = translateTermBuiltIn(title, language, 'dish');
  const header = guestCount
    ? `*MOIN EVENTS — ${translatedTitle}* (${guestCount} Guests)`
    : `*MOIN EVENTS — ${translatedTitle}*`;

  const lines = ingredients.map((ing, i) => {
    const normalized = normalizeKitchenQuantityUnit(ing.quantity, ing.unit);
    const tName = translateTermBuiltIn(ing.name, language, 'ingredient');
    const tUnit = translateTermBuiltIn(normalized.unit, language, 'unit');
    const label = tName === ing.name ? ing.name : `${tName} (${ing.name})`;
    return `${i + 1}. ${label}: *${normalized.quantity} ${tUnit}*`;
  });

  return [header, '', ...lines].join('\n');
}
