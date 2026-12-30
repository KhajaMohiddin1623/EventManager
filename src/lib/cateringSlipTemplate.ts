import { normalizeKitchenQuantityUnit } from './calculations';
import type { SupportedKitchenLanguage } from './cateringTranslations';

export type SlipSectionId = 'provisions' | 'vegetables' | 'others' | 'utensils';

export interface SlipRowDefinition {
  id: string;
  column: 1 | 2 | 3;
  section: SlipSectionId;
  telugu: string;
  english: string;
  hindi: string;
  urdu: string;
  aliases: string[];
}

export const MOIN_SLIP_BRAND = {
  topBadge: '786',
  title: 'MOIN CATERING',
  specialistsPrefix: 'Specialists in :',
  specialistsHighlight: 'MUTTON & CHICKEN DUM BIRYANI',
  addressLine1: 'MOIN OPTICALS, # 6-21-5/1, K.T. Road, opp. Eidgah Masjid,',
  addressLine2: 'Chittinagar, VIJAYAWADA - 520 001.',
  cellLabel: 'Cell : 9666488728',
  upiNumber: '9010311997',
  masterLabel: 'Master :',
  masterName: 'GOUSE MOIN',
} as const;

export const SLIP_SECTION_TITLES: Record<
  SlipSectionId,
  { Telugu: string; English: string; Hindi: string; Urdu: string; qtyColTelugu: string; qtyColEnglish: string }
> = {
  provisions: {
    Telugu: 'వంట సరుకులు',
    English: 'Cooking Provisions',
    Hindi: 'राशन / मसाले',
    Urdu: 'راشن و مصالحہ جات',
    qtyColTelugu: 'కేజీ',
    qtyColEnglish: 'Qty',
  },
  vegetables: {
    Telugu: 'కూరగాయలు',
    English: 'Vegetables',
    Hindi: 'सब्जियां',
    Urdu: 'سبزیاں',
    qtyColTelugu: 'కేజీ',
    qtyColEnglish: 'Qty',
  },
  others: {
    Telugu: 'ఇతరములు',
    English: 'Dairy & Others',
    Hindi: 'अन्य सामग्री',
    Urdu: 'دیگر اشیاء',
    qtyColTelugu: 'కేజీ',
    qtyColEnglish: 'Qty',
  },
  utensils: {
    Telugu: 'వంట సామాన్లు',
    English: 'Cooking Utensils',
    Hindi: 'बर्तन और सामान',
    Urdu: 'برتن اور سامان',
    qtyColTelugu: 'సంఖ్య',
    qtyColEnglish: 'Qty',
  },
};

export const SLIP_GAMANIKA_NOTE: Record<'Telugu' | 'English' | 'Hindi' | 'Urdu', string> = {
  Telugu: 'గమనిక :- అల్లం, వెల్లుల్లి వొలిచి, మెత్తగా నూరి ఉంచవలెను. వంట సామాన్లు కడిగి ఉంచవలెను.',
  English:
    'Note (Gamanika) :- Ginger & garlic must be peeled and finely ground into paste. Cooking utensils must be washed and kept ready.',
  Hindi:
    'नोट (गमनीका) :- अदरक और लहसुन छीलकर बारीक पीसकर रखें। खाना पकाने के बर्तन धोकर तैयार रखें।',
  Urdu:
    'نوٹ (گمنیکا) :- ادرک اور لہسن چھیل کر باریک پیس کر رکھیں۔ کھانا پکانے کے برتن دھو کر تیار رکھیں۔',
};

function row(
  id: string,
  column: 1 | 2 | 3,
  section: SlipSectionId,
  telugu: string,
  english: string,
  hindi: string,
  urdu: string,
  aliases: string[] = []
): SlipRowDefinition {
  return {
    id,
    column,
    section,
    telugu,
    english,
    hindi,
    urdu,
    aliases: [english.toLowerCase(), ...aliases.map((a) => a.toLowerCase())],
  };
}

export const SLIP_ROWS: readonly SlipRowDefinition[] = [
  // ================= COLUMN 1 : వంట సరుకులు (52 items) =================
  row('kurnool_sona', 1, 'provisions', 'కర్నూల్ సోనా బియ్యం', 'Kurnool Sona Rice', 'कर्नूल सोना चावल', 'کرنول سونا چاول', ['kurnoolsona rice', 'sona masoori rice']),
  row('basmathi_rice', 1, 'provisions', 'బాసుమతి బియ్యం యూనిటి/ఇండియా గేట్', 'Basmathi Rice (Unity/India Gate)', 'बासमती चावल', 'باسمتی چاول', ['basmathi rice', 'basmati rice']),
  row('mutton', 1, 'provisions', 'మటన్', 'Mutton', 'मटन', 'مٹن', ['mutton']),
  row('chicken_fairies', 1, 'provisions', 'చికెన్ స్కిన్ లెస్ ఫేరీస్', 'Chicken Skinless Fairies', 'चिकन स्किनलेस', 'چکن سکن لیس', ['chicken skinless']),
  row('chicken_broiler', 1, 'provisions', 'చికెన్ (స్కిన్ లెస్, చిన్న బాయిలర్)', 'Chicken (Skinless Broiler)', 'ब्रॉयलर चिकन', 'برائلر چکن', ['chicken bralier', 'chicken broiler', 'chicken']),
  row('fish_prawns_boti', 1, 'provisions', 'ఫిష్ / ప్రాన్స్ / బోటి', 'Fish / Prawns / Boti', 'मछली / झींगा / बोटी', 'مچھلی / جھینگا / بوٹی', ['fish', 'prawns', 'boti']),
  row('allam', 1, 'provisions', 'అల్లం', 'Ginger (Allam)', 'अदरक', 'ادرک', ['allam', 'ginger']),
  row('vellulli', 1, 'provisions', 'వెల్లుల్లి పాయలు', 'Garlic (Vellulli)', 'लहसुन', 'لہسن', ['vellulli', 'garlic']),
  row('ghee', 1, 'provisions', 'నెయ్యి', 'Ghee', 'घी', 'گھی', ['ghee']),
  row('oil', 1, 'provisions', 'క్రిస్టల్ ఆయిల్', 'Crystal Cooking Oil', 'खाना पकाने का तेल', 'کھانے کا تیل', ['oil', 'cooking oil', 'crystal oil']),
  row('mithai_rangu', 1, 'provisions', 'మిఠాయి రంగు (లూజు)', 'Mithai Colour (Loose)', 'मीठाई रंग', 'میٹھا رنگ', ['mithai rangu', 'food colour', 'food color']),
  row('geedipappu', 1, 'provisions', 'జీడిపప్పు (బద్ద)', 'Cashew Split (Geedipappu)', 'काजू', 'کاجو', ['geedipappu', 'cashew', 'cashew nuts']),
  row('dalsinchekka', 1, 'provisions', 'దాసిన చెక్క', 'Cinnamon (Dalchini)', 'दालचीनी', 'دار چینی', ['dalsinchekka', 'cinnamon']),
  row('yaalukalu', 1, 'provisions', 'యాలకులు', 'Cardamom (Elaichi)', 'इलायची', 'الائچی', ['yaalukalu', 'cardamom']),
  row('lavangaalu', 1, 'provisions', 'లవంగాలు', 'Cloves (Lavang)', 'लौंग', 'لونگ', ['lavangaalu', 'cloves']),
  row('pacchhi_sanagapappu', 1, 'provisions', 'పచ్చి శనగపప్పు', 'Chana Dal', 'चना दाल', 'چنا دال', ['pacchhi sanagapappu', 'chana dal']),
  row('chinthapandu', 1, 'provisions', 'చింతపండు', 'Tamarind (Chinthapandu)', 'इमली', 'املی', ['chinthapandu', 'tamarind']),
  row('pasupu', 1, 'provisions', 'పసుపు', 'Turmeric (Pasupu)', 'हल्दी', 'ہلدی', ['pasupu', 'turmeric']),
  row('kaaram', 1, 'provisions', 'దీపక్ కారం', 'Red Chilli Powder (Deepak)', 'लाल मिर्च पाउडर', 'لال مرچ پاؤڈر', ['kaaram', 'chilli powder', 'red chilli powder']),
  row('kalluppu', 1, 'provisions', 'కల్లు ఉప్పు', 'Rock Salt (Kalluppu)', 'मोटा नमक', 'موٹا نمک', ['kalluppu', 'rock salt']),
  row('ullipaayalu', 1, 'provisions', 'పెద్ద ఉల్లిపాయలు', 'Big Onions (Ullipaayalu)', 'प्याज', 'پیاز', ['ullipaayalu', 'onions', 'onion']),
  row('venigar_bottle', 1, 'provisions', 'వెనిగర్ బాటిల్స్', 'Vinegar Bottles', 'सिरका बोतल', 'سرکہ بوتل', ['venigar bottle', 'vinegar']),
  row('green_chilli_sos', 1, 'provisions', 'గ్రీన్ చిల్లీ సాస్ పెద్దవి/చిన్నవి', 'Green Chilli Sauce', 'ग्रीन चिली सॉस', 'گرین چلی ساس', ['green chilli sos', 'green chilli sauce']),
  row('tamata_sos', 1, 'provisions', 'టమాటా సాస్ పెద్దవి/చిన్నవి', 'Tomato Sauce', 'टमाटर सॉस', 'ٹماٹر کیچپ', ['tamata sos', 'tomato sauce']),
  row('soya_sos', 1, 'provisions', 'సోయా సాస్ పెద్దవి/చిన్నవి', 'Soya Sauce', 'सोया सॉस', 'سویا ساس', ['soya sos', 'soya sauce']),
  row('red_chilli_sos', 1, 'provisions', 'రెడ్ చిల్లీ సాస్ పెద్దవి/చిన్నవి', 'Red Chilli Sauce', 'रेड चिली सॉस', 'ریڈ چلی ساس', ['red chilli sos', 'red chilli sauce']),
  row('corn_flour', 1, 'provisions', 'కార్న్ ఫ్లవర్ / కార్న్ ఫ్లేక్స్', 'Corn Flour / Corn Flakes', 'कॉर्न फ्लोर', 'کارن فلور', ['corn flour', 'corn flakes']),
  row('kasthurimethi', 1, 'provisions', 'కస్తూరి మెంతి ఆకు', 'Kasuri Methi Leaves', 'कसूरी मेथी', 'قصوری میتھی', ['kasthurimethi aaku', 'kasuri methi']),
  row('white_pepper', 1, 'provisions', 'వైట్ పెప్పర్ పౌడర్', 'White Pepper Powder', 'सफेद मिर्च पाउडर', 'سفید مرچ پاؤڈر', ['white pepper']),
  row('black_pepper', 1, 'provisions', 'బ్లాక్ పెప్పర్', 'Black Pepper', 'काली मिर्च', 'کالی مرچ', ['black pepper']),
  row('tata_salt', 1, 'provisions', 'టాటా సాల్ట్', 'Tata Salt', 'टाटा नमक', 'ٹاٹا نمک', ['salt', 'tata salt']),
  row('orange_red_colour', 1, 'provisions', 'ఆరెంజ్ రెడ్ కలర్ బుష్ కంపెనీ', 'Orange Red Colour (Bush)', 'नारंगी लाल रंग', 'نارنجی لال رنگ', ['orange and red colour', 'orange red colour']),
  row('chicken_tandoori_masala', 1, 'provisions', 'చికెన్ తందూరి మసాలా', 'Chicken Tandoori Masala', 'चिकन तंदूरी मसाला', 'چکن تندوری مصالحہ', ['chicken tandoori masala']),
  row('chat_masala', 1, 'provisions', 'చాట్ మసాలా', 'Chat Masala', 'चाट मसाला', 'چاٹ مصالحہ', ['chat masala', 'chaat masala']),
  row('mutton_masala', 1, 'provisions', 'మటన్ మసాలా', 'Mutton Masala', 'मटन मसाला', 'مٹن مصالحہ', ['mutton masala']),
  row('fish_masala', 1, 'provisions', 'ఫిష్ మసాలా', 'Fish Masala', 'फिश मसाला', 'فش مصالحہ', ['fish masala']),
  row('gasagasalu', 1, 'provisions', 'గసగసాలు', 'Poppy Seeds (Gasagasalu)', 'खसखस', 'خشخاش', ['gasagasalu', 'poppy seeds']),
  row('shazeera', 1, 'provisions', 'షాజీరా', 'Shahi Jeera (Shazeera)', 'शाही जीरा', 'شاہ زیرہ', ['shazeera', 'shahi jeera']),
  row('maida', 1, 'provisions', 'మాణిక్ చంద్ మైదాపిండి', 'Maida Flour (Manikchand)', 'मैदा', 'میدہ', ['maida', 'maida flour']),
  row('salad_oil', 1, 'provisions', 'సలాడ్ ఆయిల్ బాటిల్', 'Salad Oil Bottle', 'सलाद तेल बोतल', 'سلاد تیل بوتل', ['salad oil']),
  row('milk_maid', 1, 'provisions', 'మిల్క్‌మెయిడ్ డబ్బాలు', 'Milkmaid Tins', 'मिल्कमेड टिन', 'ملک میڈ ڈبہ', ['milk maid dabba', 'milkmaid']),
  row('eggs', 1, 'provisions', 'కోడిగుడ్లు', 'Eggs', 'अंडे', 'انڈے', ['eggs', 'egg']),
  row('green_colour', 1, 'provisions', 'గ్రీన్ కలర్', 'Green Food Colour', 'हरा रंग', 'ہرا رنگ', ['green colour', 'green color']),
  row('yellow_colour', 1, 'provisions', 'ఎల్లో కలర్', 'Yellow Food Colour', 'पीला रंग', 'پیلا رنگ', ['yellow colour', 'yellow color']),
  row('baadam', 1, 'provisions', 'బాదం పప్పు', 'Almonds (Baadam)', 'बादाम', 'بادام', ['baadam', 'almonds']),
  row('pista', 1, 'provisions', 'పిస్తా పప్పు', 'Pistachios (Pista)', 'पिस्ता', 'پستہ', ['pista', 'pistachio']),
  row('sara_pappu', 1, 'provisions', 'సార పప్పు', 'Chironji (Sara Pappu)', 'चिरौंजी', 'چرونجی', ['sara pappu', 'chironji']),
  row('khubani', 1, 'provisions', 'ఖుబానీ కాయలు', 'Dried Apricots (Khubani)', 'खूबानी', 'خوبانی', ['khubani', 'apricots']),
  row('rooh_afza', 1, 'provisions', 'రూహ్ ఆఫ్జా బాటిల్', 'Rooh Afza Bottle', 'रूह अफ़ज़ा बोतल', 'روح افزا بوتل', ['rooh afza']),
  row('pineapple_essence', 1, 'provisions', 'ఫైనాపిల్ ఎసెన్స్ బాటిల్ బాదం', 'Pineapple / Almond Essence', 'पाइनएप्पल एसेंस', 'انناس ایسنس', ['pineapple essence']),
  row('raspberry_colour', 1, 'provisions', 'రాజ్‌బెరీ రెడ్ కలర్ బాటిల్', 'Raspberry Red Colour', 'रास्पबेरी लाल रंग', 'رس بھری لال رنگ', ['raspberry red colour']),
  row('pucchhapappu', 1, 'provisions', 'పుచ్చ పప్పు', 'Melon Seeds (Magaj)', 'मगज (तरबूज के बीज)', 'تربوز کے بیج (مغز)', ['pucchhapappu', 'melon seeds']),

  // ================= COLUMN 2 TOP : వంట సరుకులు (35 items) =================
  row('white_sesame', 2, 'provisions', 'తెల్ల నువ్వులు', 'White Sesame (Nuvvulu)', 'सफेद तिल', 'سفید تل', ['white sesame', 'nuvvulu']),
  row('peanuts', 2, 'provisions', 'వేరుశనగ గుళ్ళు', 'Groundnuts / Peanuts', 'मूंगफली', 'مونگ پھلی', ['peanuts', 'groundnuts']),
  row('dry_coconut_powder', 2, 'provisions', 'ఎండు కొబ్బరి (పొడి)', 'Dry Coconut Powder', 'सूखा नारियल पाउडर', 'سوکھا ناریل پاؤڈر', ['dry coconut powder']),
  row('kobbarikailu', 2, 'provisions', 'కొబ్బరి కాయలు', 'Coconuts', 'नारियल', 'ناریل', ['kobbarikailu', 'coconuts', 'coconut']),
  row('bombay_rava', 2, 'provisions', 'బొంబాయి రవ్వ', 'Bombay Rava (Sooji)', 'सूजी', 'سوجی', ['bombay rava', 'sooji']),
  row('geedinuka_idli', 2, 'provisions', 'ఇడ్లీ రవ్వ / జీడి నూక', 'Idli Rava / Cashew Bits (Geedinuka)', 'काजू टुकड़ा / इडली रवा', 'کاجو ٹکڑا / اڈلی روا', ['geedinuka', 'idli rava', 'cashew bits']),
  row('urad_gulla', 2, 'provisions', 'సాయి గుళ్ళు', 'Urad Gota (Sai Gullu)', 'उड़द गोटा', 'ماش دال', ['sai gullu', 'urad dal']),
  row('jeera', 2, 'provisions', 'జీలకర్ర', 'Cumin Seeds (Jeera)', 'जीरा', 'زیرہ', ['jeera', 'cumin seeds', 'jilakarra']),
  row('jilakarra_powder', 2, 'provisions', 'జీలకర్ర పౌడర్', 'Cumin Powder (Jeera)', 'जीरा पाउडर', 'زیرہ پاؤڈر', ['jilakarra powder', 'jeera powder', 'cumin powder']),
  row('talimpulu', 2, 'provisions', 'తాళింపులు', 'Tempering Mix (Talimpulu)', 'तड़का मसाला', 'تڑکا مصالحہ', ['talimpulu']),
  row('miriyalu', 2, 'provisions', 'మిరియాలు', 'Peppercorns (Miriyalu)', 'साबुत काली मिर्च', 'ثابت کالی مرچ', ['miriyalu', 'peppercorns']),
  row('endu_mirchi', 2, 'provisions', 'ఎండు మిర్చి', 'Dry Red Chillies', 'सूखी लाल मिर्च', 'ثابت لال مرچ', ['endu mirchi', 'dry chillies']),
  row('putnalu', 2, 'provisions', 'పుట్నాలు', 'Roasted Gram (Putnalu)', 'भुना चना', 'بھنا چنا', ['putnalu', 'roasted gram']),
  row('aanasaa_puvvu', 2, 'provisions', 'అనాస పువ్వు', 'Star Anise', 'चक्र फूल', 'بادیان کا پھول', ['aanasaa puvvu', 'star anise']),
  row('saggubiyyam', 2, 'provisions', 'సగ్గు బియ్యం', 'Sago (Sabudana)', 'साबूदाना', 'ساگودانہ', ['saggubiyyam', 'sago']),
  row('bellam', 2, 'provisions', 'బెల్లం', 'Jaggery (Bellam)', 'गुड़', 'گڑ', ['bellam', 'jaggery']),
  row('hing', 2, 'provisions', 'ఇంగువ డబ్బాలు', 'Asafoetida (Hing) Tins', 'हींग डिब्बे', 'ہینگ ڈبے', ['hing', 'inguva']),
  row('dhaniyalu', 2, 'provisions', 'ధనియాలు', 'Coriander Seeds', 'साबुत धनिया', 'ثابت دھنیا', ['dhaniyalu', 'coriander seeds']),
  row('dhaniya_powder', 2, 'provisions', 'ధనియాల పొడి', 'Coriander Powder', 'धनिया पाउडर', 'دھنیا پاؤڈر', ['dhaniya powder', 'coriander powder']),
  row('kandi_pappu', 2, 'provisions', 'కంది పప్పు', 'Toor Dal', 'तूर दाल', 'تور دال', ['kandi pappu', 'toor dal']),
  row('baking_powder', 2, 'provisions', 'బేకింగ్ పౌడర్', 'Baking Powder', 'बेकिंग पाउडर', 'بیکنگ پاؤڈر', ['baking powder']),
  row('tea_powder', 2, 'provisions', 'టీ పొడి', 'Tea Powder', 'चाय पत्ती', 'چائے کی پتی', ['tea powder']),
  row('nirma_surf', 2, 'provisions', 'నిర్మా సర్ఫ్', 'Washing Powder (Surf)', 'डिटर्जेंट पाउडर', 'سرف پاؤڈر', ['nirma surf', 'surf']),
  row('steel_scrub', 2, 'provisions', 'స్టీల్ పీసులు', 'Steel Scrubbers', 'स्टील स्क्रबर', 'اسٹیل جالی', ['steel scrubbers']),
  row('navarang_bread', 2, 'provisions', 'నవరంగ్ బ్రెడ్ 700 గ్రా॥', 'Navarang Bread (700g)', 'नवरंग ब्रेड', 'نورنگ ڈبل روٹی', ['navarang bread', 'bread']),
  row('sugar', 2, 'provisions', 'పంచదార', 'Sugar', 'चीनी', 'چینی', ['sugar', 'panchadara']),
  row('kissmiss', 2, 'provisions', 'కిస్‌మిస్', 'Raisins (Kissmiss)', 'किशमिश', 'کشمش', ['kissmiss', 'raisins']),
  row('disposal_plates', 2, 'provisions', 'డిస్పోజల్ ప్లేట్లు', 'Disposal Plates', 'डिस्पोजेबल प्लेट', 'ڈسپوزایبل پلیٹیں', ['disposal plates']),
  row('disposal_glasses', 2, 'provisions', 'డిస్పోజల్ గ్లాసులు', 'Disposal Glasses', 'डिस्पोजेबल गिलास', 'ڈسپوزایبل گلاس', ['disposal glasses']),
  row('cups_spoons', 2, 'provisions', 'కప్పులు / స్పూన్లు', 'Cups / Spoons', 'कप / चम्मच', 'کپ / چمچ', ['cups spoons', 'spoons']),
  row('tea_glasses', 2, 'provisions', 'టీ గ్లాసులు', 'Tea Glasses', 'चाय के गिलास', 'چائے کے گلاس', ['tea glasses']),
  row('tiffin_plates', 2, 'provisions', 'టిఫిన్ ప్లేట్లు', 'Tiffin Plates', 'टिफिन प्लेट', 'ٹفن پلیٹیں', ['tiffin plates']),
  row('biryani_bowls', 2, 'provisions', 'బిర్యాని బౌల్స్', 'Biryani Bowls', 'बिरयानी बाउल', 'بریانی باؤل', ['biryani bowls']),
  row('paper_roll', 2, 'provisions', 'పేపర్ రోల్', 'Paper Roll', 'पेपर रोल', 'پیپر رول', ['paper roll']),
  row('gold_paper_roll', 2, 'provisions', 'గోల్డ్ పేపర్ రోల్', 'Gold Paper Roll', 'गोल्ड पेपर रोल', 'گولڈ پیپر رول', ['gold paper roll']),

  // ================= COLUMN 2 BOTTOM : కూరగాయలు (17 items) =================
  row('kotthimeera', 2, 'vegetables', 'కొత్తిమీర పెద్ద కట్టలు', 'Coriander Bunches (Large)', 'हरा धनिया गड्डी', 'ہرا دھنیا گڈی', ['kotthimeera kattalu', 'coriander leaves']),
  row('podina', 2, 'vegetables', 'పుదీనా పెద్ద కట్టలు', 'Mint Bunches (Large)', 'पुदीना गड्डी', 'پودینہ گڈی', ['podina kattalu', 'mint leaves']),
  row('sorakai', 2, 'vegetables', 'సొరకాయలు (లేతవి)', 'Bottle Gourd (Tender)', 'लौकी', 'لوکی', ['sorakai', 'bottle gourd']),
  row('tomata', 2, 'vegetables', 'టమాటాలు', 'Tomatoes', 'टमाटर', 'ٹماٹر', ['tomata', 'tomatoes', 'tomato']),
  row('pacchimirchi', 2, 'vegetables', 'పచ్చిమిర్చి', 'Green Chillies', 'हरी मिर्च', 'ہری مرچ', ['pacchimirchi', 'green chillies']),
  row('vankailu', 2, 'vegetables', 'వంకాయలు', 'Brinjals', 'बैंगन', 'بینگن', ['vankailu', 'brinjal', 'brinjals']),
  row('bendakayalu', 2, 'vegetables', 'బెండకాయలు', 'Lady Finger (Okra)', 'भिंडी', 'بھنڈی', ['bendakayalu', 'okra']),
  row('potatoes', 2, 'vegetables', 'బంగాళా దుంపలు', 'Potatoes', 'आलू', 'آلو', ['potatoes', 'potato']),
  row('nimmakailu', 2, 'vegetables', 'నిమ్మకాయలు', 'Lemons', 'नींबू', 'لیموں', ['nimmakailu', 'lemons', 'lemon']),
  row('carrot', 2, 'vegetables', 'క్యారెట్', 'Carrot', 'गाजर', 'گاجر', ['carrot', 'carrots']),
  row('gongoora_aaku', 2, 'vegetables', 'ఎర్ర గోంగూర (తాజా ఆకు)', 'Red Gongoora (Fresh)', 'लाल गोंगुरा', 'لال گونگورا', ['gongoora aaku', 'gongoora']),
  row('gutthi_vankaya', 2, 'vegetables', 'గుత్తి వంకాయలు (గుండ్రం)', 'Round Brinjals (Gutthi)', 'छोटा गोल बैंगन', 'گول بینگن', ['gutthi vankaya']),
  row('mulakkayalu', 2, 'vegetables', 'ములక్కాయలు', 'Drumsticks', 'सहजन', 'سہجن', ['drumsticks']),
  row('mullangi', 2, 'vegetables', 'ముల్లంగి', 'Radish (Mullangi)', 'मूली', 'مولی', ['radish']),
  row('karivepaku', 2, 'vegetables', 'కరివేపాకు', 'Curry Leaves', 'करी पत्ता', 'کڑی پتہ', ['karivepaku', 'curry leaves']),
  row('capsicum', 2, 'vegetables', 'క్యాప్సికం', 'Capsicum', 'शिमला मिर्च', 'شملہ مرچ', ['capsicum']),
  row('green_peas', 2, 'vegetables', 'పచ్చి బఠాణి', 'Green Peas', 'हरी मटर', 'ہری مٹر', ['green peas']),

  // ================= COLUMN 3 TOP : ఇతరములు (18 items) =================
  row('curd', 3, 'others', 'పెరుగు (తీపి)', 'Sweet Curd', 'मीठा दही', 'میٹھا دہی', ['curd', 'sweet curd']),
  row('milk', 3, 'others', 'పాలు', 'Milk', 'दूध', 'دودھ', ['milk']),
  row('pikka_kova', 3, 'others', 'పిక్కా కోవా', 'Pikka Kova (Khoya)', 'फीका खोया', 'پھیکا کھویا', ['pikka kova', 'kova']),
  row('vijaya_cream', 3, 'others', 'విజయ క్రీమ్', 'Vijaya Cream', 'विजया क्रीम', 'وجیا کریم', ['vijaya cream', 'cream']),
  row('vijaya_butter', 3, 'others', 'విజయ బటర్', 'Vijaya Butter', 'विजया मक्खन', 'وجیا مکھن', ['vijaya butter', 'butter']),
  row('paneer', 3, 'others', 'పన్నీర్', 'Paneer', 'पनीर', 'پنیر', ['paneer']),
  row('sain_cloath', 3, 'others', 'సైన్ క్లాత్', 'Muslin / Sain Cloth', 'मुलायम कपड़ा', 'ململ کپڑا', ['sain cloath', 'sain cloth', 'cloth']),
  row('silver_foil', 3, 'others', 'సిల్వర్ ఫాయిల్ పేపర్', 'Silver Foil Paper', 'सिल्वर फॉइल पेपर', 'سلور فوائل پیپر', ['silver foil', 'silver foil paper']),
  row('pedda_gampalu', 3, 'others', 'పెద్ద గంపలు', 'Large Baskets (Gampalu)', 'बड़ी टोकरी', 'بڑی ٹوکری', ['pedda gampalu']),
  row('dana_gampa', 3, 'others', 'దానా గంప', 'Medium Basket (Dana)', 'मध्यम टोकरी', 'درمیانی ٹوکری', ['dana gampa']),
  row('sarvi_pullalu', 3, 'others', 'సర్వీ పుల్లలు', 'Firewood Sticks (Sarvi / Pullalu)', 'जलाऊ लकड़ी', 'جلانے کی لکڑی', ['sarvi pullalu', 'pullalu', 'katte pullalu', 'firewood', 'firewood sticks']),
  row('karra_boggulu', 3, 'others', 'కర్ర బొగ్గులు', 'Wood Charcoal (Boggulu)', 'लकड़ी का कोयला', 'لکڑی کا کوئلہ', ['karra boggulu', 'boggulu', 'charcoal', 'coal']),
  row('kerosene_diesel', 3, 'others', 'కిరోసిన్ / డీజిల్', 'Kerosene / Diesel', 'केरोसीन / डीजल', 'مٹی کا تیل / ڈیزل', ['kerosene', 'diesel', 'deasal', 'diesal', 'desal']),
  row('old_cotton_sarees', 3, 'others', 'పాత కాటన్ చీరలు', 'Old Cotton Sarees (Dum)', 'सूती कपड़ा (दम)', 'سوتی کپڑا (دم)', ['cotton sarees']),
  row('old_newspaper', 3, 'others', 'పాత న్యూస్ పేపర్', 'Old Newspaper', 'पुराना अखबार', 'پرانا اخبار', ['newspaper']),
  row('mixie_jar_set', 3, 'others', 'మిక్సీ జార్ సెట్', 'Mixie Jar Set', 'मिक्सी जार सेट', 'مکسی جار سیٹ', ['mixie jar set']),
  row('gas_cylinder', 3, 'others', 'గ్యాస్ బండ', 'Gas Cylinder', 'गैस सिलेंडर', 'گیس سلنڈر', ['gas cylinder', 'gas', 'gas banda', 'cylinder']),
  row('water_bubbles', 3, 'others', 'మినరల్ వాటర్ బబుల్స్ / కూలింగ్', 'Water Bubbles / Cooling', 'पानी के जार / कूलिंग', 'پانی کے کین / کولنگ', ['water bubbles', 'mineral water', 'water cans']),

  // ================= COLUMN 3 BOTTOM : వంట సామాన్లు (30 items) =================
  row('deksha_60', 3, 'utensils', '60 Kgs. దేక్షాలు', '60 Kg Dekshas', '60 किलो देगचा', '60 کلو دیگچہ', ['60 kg deksha']),
  row('deksha_50', 3, 'utensils', '50 Kgs. దేక్షాలు', '50 Kg Dekshas', '50 किलो देगचा', '50 کلو دیگچہ', ['50 kg deksha']),
  row('dabara_60', 3, 'utensils', '60 Kgs. దబరాలు', '60 Kg Dabaras', '60 किलो डबरा', '60 کلو ڈبرا', ['60 kg dabara']),
  row('dabara_50', 3, 'utensils', '50 Kgs. దబరాలు', '50 Kg Dabaras', '50 किलो डबरा', '50 کلو ڈبرا', ['50 kg dabara']),
  row('dabara_40', 3, 'utensils', '40 Kgs. దబరాలు', '40 Kg Dabaras', '40 किलो डबरा', '40 کلو ڈبرا', ['40 kg dabara']),
  row('dabara_30', 3, 'utensils', '30 Kgs. దబరాలు', '30 Kg Dabaras', '30 किलो डबरा', '30 کلو ڈبرا', ['30 kg dabara']),
  row('dabara_20', 3, 'utensils', '20 Kgs. దబరాలు', '20 Kg Dabaras', '20 किलो डबरा', '20 کلو ڈبرا', ['20 kg dabara']),
  row('dabara_15', 3, 'utensils', '15 Kgs. దబరాలు', '15 Kg Dabaras', '15 किलो डबरा', '15 کلو ڈبرا', ['15 kg dabara']),
  row('dabara_10', 3, 'utensils', '10 Kgs. దబరాలు', '10 Kg Dabaras', '10 किलो डबरा', '10 کلو ڈبرا', ['10 kg dabara']),
  row('dabara_5', 3, 'utensils', '5 Kgs. దబరాలు', '5 Kg Dabaras', '5 किलो डबरा', '5 کلو ڈبرا', ['5 kg dabara']),
  row('lagans', 3, 'utensils', 'లగాన్లు', 'Lagans', 'लगान', 'لگان', ['lagans']),
  row('kadgeer', 3, 'utensils', 'కడ్గీర్ (పలావు పలకలు)', 'Kadgeer (Pulao Plates)', 'कड़गीर', 'کڈگیر', ['kadgeer']),
  row('ring_stoves', 3, 'utensils', 'రింగు పొయ్యిలు పెద్దవి / చిన్నవి', 'Ring Stoves (Big / Small)', 'रिंग चूल्हा', 'رنگ چولہا', ['ring stoves']),
  row('double_gas_stove', 3, 'utensils', 'డబల్ గ్యాస్ పొయ్యి', 'Double Gas Stove', 'डबल गैस चूल्हा', 'ڈبل گیس چولہا', ['double gas stove']),
  row('pulihora_plates', 3, 'utensils', 'పులిహోర పళ్ళెములు', 'Pulihora Trays', 'बड़ी थाली', 'بڑی تھالی', ['pulihora trays']),
  row('kuripi', 3, 'utensils', 'కురిపి', 'Kuripi (Scraper)', 'खुरपी', 'کھرپی', ['kuripi']),
  row('jaralu', 3, 'utensils', 'జారలు పెద్దవి / చిన్నవి', 'Perforated Ladles (Big/Small)', 'झारा (बड़ा/छोटा)', 'جھارا (بڑا/چھوٹا)', ['jaralu']),
  row('kalayi', 3, 'utensils', 'కళాయి పెద్దవి / చిన్నవి', 'Kadai (Big / Small)', 'कड़ाही (बड़ी/छोटी)', 'کڑاہی (بڑی/چھوٹی)', ['kalayi', 'kadai']),
  row('steel_plates', 3, 'utensils', 'స్టీల్ ప్లేట్లు', 'Steel Plates', 'स्टील प्लेट', 'اسٹیل پلیٹیں', ['steel plates']),
  row('basins', 3, 'utensils', 'బేసిన్లు', 'Basins', 'बेसिन (तसला)', 'بیسن (تسلہ)', ['basins']),
  row('jugs_bowls', 3, 'utensils', 'జగ్గులు / భేజా గిన్నె', 'Jugs / Bheja Bowls', 'जग / बाउल', 'جگ / باؤل', ['jugs']),
  row('buckets', 3, 'utensils', 'బకెట్లు', 'Buckets', 'बाल्टी', 'بالٹی', ['buckets']),
  row('hasthalu', 3, 'utensils', 'హస్తాలు', 'Hasthalu (Serving Spoons)', 'बड़ा चम्मच', 'بڑا چمچ', ['hasthalu']),
  row('garitelu', 3, 'utensils', 'గరిటెలు / కాడ గరిటెలు', 'Ladles / Handle Ladles', 'करछी / डंठल करछी', 'کفگیر / ڈنڈے والا چمچ', ['garitelu', 'ladles']),
  row('kada_ginnelu', 3, 'utensils', 'కాడ గిన్నెలు / స్పూన్లు', 'Handle Bowls / Spoons', 'डंठल कटोरी / चम्मच', 'ڈنڈے والا پیالہ / چمچ', ['kada ginnelu']),
  row('water_drums', 3, 'utensils', 'వాటర్ డ్రమ్ములు', 'Water Drums', 'पानी के ड्रम', 'پانی کے ڈرم', ['water drums']),
  row('tea_can', 3, 'utensils', 'టీ క్యాన్', 'Tea Can', 'चाय केतली', 'چائے کیتلی', ['tea can']),
  row('hot_boxes', 3, 'utensils', 'హాట్ బాక్సులు', 'Hot Boxes', 'हॉट बॉक्स', 'ہاٹ باکس', ['hot boxes']),
  row('grinder', 3, 'utensils', 'గ్రైండరు', 'Wet Grinder', 'ग्राइंडर', 'گرائنڈر', ['grinder']),
  row('tables_chairs', 3, 'utensils', 'బల్లలు / కుర్చీలు', 'Tables / Chairs', 'मेज / कुर्सियां', 'میز / کرسیاں', ['tables chairs', 'tables', 'chairs']),
];

export const FUEL_AND_WATER_SLIP_IDS = [
  'kerosene_diesel',
  'sarvi_pullalu',
  'karra_boggulu',
  'gas_cylinder',
  'water_bubbles',
] as const;

export const DISPOSABLE_AND_SUPPLY_SLIP_IDS = [
  'disposal_plates',
  'disposal_glasses',
  'cups_spoons',
  'tea_glasses',
  'tiffin_plates',
  'biryani_bowls',
  'paper_roll',
  'gold_paper_roll',
  'silver_foil',
  'sain_cloath',
  'old_cotton_sarees',
  'old_newspaper',
  'nirma_surf',
  'steel_scrub',
  'pedda_gampalu',
  'dana_gampa',
  'mixie_jar_set',
] as const;

export const DEFAULT_UTENSIL_PRESET_IDS = [
  'deksha_60',
  'dabara_30',
  'dabara_20',
  'dabara_15',
  'dabara_10',
  'ring_stoves',
  'gas_cylinder',
  'water_bubbles',
  'steel_plates',
  'basins',
  'buckets',
  'garitelu',
  'water_drums',
  'tables_chairs',
] as const;

export function getSlipRowLabel(
  rowDef: SlipRowDefinition,
  language: SupportedKitchenLanguage
): string {
  if (language === 'Telugu') return rowDef.telugu;
  if (language === 'Hindi') return rowDef.hindi;
  if (language === 'Urdu') return rowDef.urdu;
  return rowDef.english;
}

export function formatShortSlipUnit(
  unit: string,
  language: SupportedKitchenLanguage
): string {
  const u = unit.trim().toLowerCase();
  if (u === 'kg') return 'Kg';
  if (u === 'g' || u === 'grams' || u === 'gram') return language === 'Telugu' ? 'గ్రా॥' : 'gm';
  if (u === 'l' || u === 'litre' || u === 'liter') return 'Ltrs';
  if (u === 'ml') return 'ml';
  if (u === 'pcs' || u === 'number' || u === 'nos') return '';
  return unit;
}

function normalizeLookupKey(raw: string): string {
  return raw.replace(/_/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
}

const ALIAS_TO_ROW_ID = (() => {
  const map = new Map<string, string>();
  for (const r of SLIP_ROWS) {
    map.set(normalizeLookupKey(r.id), r.id);
    map.set(normalizeLookupKey(r.telugu), r.id);
    for (const alias of r.aliases) {
      map.set(normalizeLookupKey(alias), r.id);
    }
  }
  return map;
})();

export interface FilledSlipData {
  quantitiesByRowId: Record<string, string>;
  extraItems: Array<{ name: string; displayQty: string }>;
  matchedCount: number;
}

/**
 * Maps calculated event/recipe ingredients and optional utensil counts
 * onto the 3-column MOIN CATERING printed slip slots.
 */
export function buildFilledSlipData(params: {
  ingredients: ReadonlyArray<{ name: string; quantity: number; unit: string }>;
  language: SupportedKitchenLanguage;
  utensilCounts?: Record<string, string | number>;
}): FilledSlipData {
  const { ingredients, language, utensilCounts } = params;
  const quantitiesByRowId: Record<string, string> = {};
  const extraItems: Array<{ name: string; displayQty: string }> = [];
  let matchedCount = 0;

  for (const ing of ingredients) {
    const normalized = normalizeKitchenQuantityUnit(ing.quantity, ing.unit);
    if (normalized.quantity <= 0) continue;

    const unitLabel = formatShortSlipUnit(normalized.unit, language);
    const displayQty = unitLabel ? `${normalized.quantity} ${unitLabel}` : `${normalized.quantity}`;
    const key = normalizeLookupKey(ing.name);
    const rowId = ALIAS_TO_ROW_ID.get(key);

    if (rowId) {
      matchedCount += 1;
      quantitiesByRowId[rowId] = quantitiesByRowId[rowId]
        ? `${quantitiesByRowId[rowId]} + ${displayQty}`
        : displayQty;
    } else {
      extraItems.push({ name: ing.name, displayQty });
    }
  }

  if (utensilCounts) {
    for (const [rowId, val] of Object.entries(utensilCounts)) {
      const text = String(val ?? '').trim();
      if (text && text !== '0') {
        quantitiesByRowId[rowId] = text;
      }
    }
  }

  return { quantitiesByRowId, extraItems, matchedCount };
}

export function countFilledUtensils(utensilCounts: Record<string, string>): number {
  return Object.values(utensilCounts).filter((v) => {
    const trimmed = v.trim();
    return trimmed !== '' && trimmed !== '0';
  }).length;
}
