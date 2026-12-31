/**
 * Maps regional / transliterated Telugu & Hyderabadi kitchen names
 * (as stored in legacy inventory seeds) to proper clean English names.
 * Also supports searching by either the proper English name OR any regional alias.
 */
const PROPER_INGREDIENT_MAP: Record<string, { proper: string; aliases: string[] }> = {
  'basmathi rice': { proper: 'Basmati Rice', aliases: ['basmati', 'biyyam'] },
  'kurnoolsona rice': { proper: 'Sona Masoori Rice', aliases: ['kurnool', 'sona', 'rice', 'biyyam'] },
  mutton: { proper: 'Mutton', aliases: ['gosht', 'goat meat'] },
  'chicken bralier': { proper: 'Broiler Chicken', aliases: ['chicken', 'bralier', 'broiler', 'murgh'] },
  allam: { proper: 'Ginger', aliases: ['allam', 'adrak'] },
  vellulli: { proper: 'Garlic', aliases: ['vellulli', 'lehsun', 'lahsun'] },
  ghee: { proper: 'Ghee (Clarified Butter)', aliases: ['neyyi', 'ghee'] },
  oil: { proper: 'Cooking Oil', aliases: ['oil', 'nune', 'tel'] },
  'salad oil': { proper: 'Refined Cooking Oil', aliases: ['salad oil', 'oil'] },
  'mithai rangu': { proper: 'Sweet Food Colour', aliases: ['mithai', 'rangu', 'colour', 'color'] },
  geedipappu: { proper: 'Cashew Nuts', aliases: ['geedipappu', 'kaju', 'cashew'] },
  geedinuka: { proper: 'Broken Cashews', aliases: ['geedinuka', 'kaju tukda', 'cashew'] },
  dalsinchekka: { proper: 'Cinnamon Stick', aliases: ['dalsinchekka', 'dalchini', 'cinnamon'] },
  yaalukalu: { proper: 'Green Cardamom', aliases: ['yaalukalu', 'elaichi', 'ilayachi', 'cardamom'] },
  lavangaalu: { proper: 'Cloves', aliases: ['lavangaalu', 'laung', 'clove'] },
  'pacchhi sanagapappu': { proper: 'Chana Dal (Bengal Gram)', aliases: ['sanagapappu', 'chana dal'] },
  chinthapandu: { proper: 'Tamarind', aliases: ['chinthapandu', 'imli'] },
  pasupu: { proper: 'Turmeric Powder', aliases: ['pasupu', 'haldi', 'turmeric'] },
  kaaram: { proper: 'Red Chilli Powder', aliases: ['kaaram', 'mirchi powder', 'lal mirch', 'chilli'] },
  kalluppu: { proper: 'Rock Salt (Crystal Salt)', aliases: ['kalluppu', 'crystal salt', 'mota namak', 'salt'] },
  salt: { proper: 'Table Salt', aliases: ['uppu', 'namak', 'salt'] },
  ullipaayalu: { proper: 'Onions', aliases: ['ullipaayalu', 'pyaz', 'onion'] },
  'venigar bottle': { proper: 'Vinegar', aliases: ['venigar', 'vinegar', 'sirka'] },
  'green chilli sos': { proper: 'Green Chilli Sauce', aliases: ['chilli sos', 'sauce'] },
  'tamata sos': { proper: 'Tomato Ketchup', aliases: ['tamata sos', 'tomato sauce', 'ketchup'] },
  'soya sos': { proper: 'Soy Sauce', aliases: ['soya sos', 'soy sauce'] },
  'corn flour': { proper: 'Corn Flour', aliases: ['cornstarch', 'makki atta'] },
  'kasthurimethi aaku': { proper: 'Dried Fenugreek Leaves (Kasuri Methi)', aliases: ['kasthurimethi', 'kasuri methi', 'methi'] },
  'white pepper': { proper: 'White Pepper Powder', aliases: ['safed mirch'] },
  'black pepper': { proper: 'Black Pepper Powder', aliases: ['kali mirch', 'miriyalu'] },
  'orange and red colour': { proper: 'Orange & Red Food Colour', aliases: ['color', 'colour'] },
  'chicken tandoori masala': { proper: 'Chicken Tandoori Masala', aliases: ['tandoori'] },
  'chat masala': { proper: 'Chaat Masala', aliases: ['chaat', 'chat'] },
  'mutton masala': { proper: 'Mutton Masala', aliases: ['masala'] },
  gasagasalu: { proper: 'Poppy Seeds', aliases: ['gasagasalu', 'khus khus', 'khas khas'] },
  shazeera: { proper: 'Shahi Jeera (Caraway Seeds)', aliases: ['shazeera', 'shah jeera', 'jeera'] },
  maida: { proper: 'Refined Wheat Flour (Maida)', aliases: ['maida', 'flour'] },
  'milk maid dabba': { proper: 'Condensed Milk (Tin)', aliases: ['milk maid', 'milkmaid', 'dabba', 'condensed'] },
  eggs: { proper: 'Eggs', aliases: ['gudlu', 'ande', 'egg'] },
  baadam: { proper: 'Almonds', aliases: ['baadam', 'badam', 'almond'] },
  pucchhapappu: { proper: 'Melon Seeds (Magaz)', aliases: ['pucchhapappu', 'magaz', 'char magaj'] },
  kobbarikailu: { proper: 'Dry Coconut', aliases: ['kobbarikailu', 'kobbari', 'nariyal', 'coconut'] },
  'jilakarra powder': { proper: 'Cumin Powder', aliases: ['jilakarra', 'jeera powder', 'cumin'] },
  'aanasaa puvvu': { proper: 'Star Anise', aliases: ['aanasaa', 'badiyan', 'chakra phool'] },
  'dhaniya powder': { proper: 'Coriander Powder', aliases: ['dhaniya', 'coriander'] },
  'navarang bread': { proper: 'Sweet Bread (Halwa Loaf)', aliases: ['navarang', 'bread', 'double roti'] },
  sugar: { proper: 'Sugar', aliases: ['cheeni', 'panchadara', 'sugar'] },
  kissmiss: { proper: 'Raisins', aliases: ['kissmiss', 'kishmish', 'raisin'] },
  'kotthimeera kattalu': { proper: 'Coriander Leaves (Bunch)', aliases: ['kotthimeera', 'kothmir', 'hara dhaniya', 'coriander'] },
  'podina kattalu': { proper: 'Mint Leaves (Bunch)', aliases: ['podina', 'pudina', 'mint'] },
  sorakai: { proper: 'Bottle Gourd', aliases: ['sorakai', 'lauki', 'kaddu'] },
  tomata: { proper: 'Tomatoes', aliases: ['tomata', 'tomato', 'tamatar'] },
  pacchimirchi: { proper: 'Green Chillies', aliases: ['pacchimirchi', 'hari mirch', 'green chilli'] },
  vankailu: { proper: 'Brinjal (Eggplant)', aliases: ['vankailu', 'baingan', 'eggplant'] },
  nimmakailu: { proper: 'Lemons', aliases: ['nimmakailu', 'nimbu', 'lemon', 'lime'] },
  'gongoora aaku': { proper: 'Gongura (Sorrel Leaves)', aliases: ['gongoora', 'gongura', 'sorrel'] },
  karivepaku: { proper: 'Curry Leaves', aliases: ['karivepaku', 'kadi patta', 'curry leaf'] },
  curd: { proper: 'Curd (Yogurt)', aliases: ['perugu', 'dahi', 'yogurt', 'curd'] },
  milk: { proper: 'Milk', aliases: ['paalu', 'doodh', 'milk'] },
  'pikka kova': { proper: 'Unsweetened Khoya (Mawa)', aliases: ['pikka kova', 'khoya', 'mawa', 'kova'] },
  'vijaya cream': { proper: 'Fresh Cream', aliases: ['vijaya cream', 'cream', 'malai'] },
  'vijaya butter': { proper: 'Butter', aliases: ['vijaya butter', 'butter', 'makkhan'] },
  'sain cloath': { proper: 'Muslin Cloth', aliases: ['sain', 'cloth', 'muslin'] },
};

/**
 * Returns the clean proper English display name for any raw ingredient name.
 * Leaves already-clean names unchanged (preserving capitalization).
 */
export function getProperIngredientName(rawName: string): string {
  const key = rawName.replace(/_/g, ' ').trim().toLowerCase();
  if (!key) return rawName;
  const hit = PROPER_INGREDIENT_MAP[key];
  if (hit) return hit.proper;
  return rawName.trim();
}

/**
 * Checks whether an inventory ingredient matches a user search query
 * across its raw DB name, proper English name, AND regional aliases.
 */
export function matchesIngredientSearch(rawName: string, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const rawLower = rawName.replace(/_/g, ' ').trim().toLowerCase();
  if (rawLower.includes(q)) return true;

  const hit = PROPER_INGREDIENT_MAP[rawLower];
  if (hit) {
    if (hit.proper.toLowerCase().includes(q)) return true;
    if (hit.aliases.some((alias) => alias.includes(q))) return true;
  }
  return false;
}
