// আরবি লেখা থেকে বাংলা হরফে উচ্চারণ।
//
// ছাপা বইয়ের ধরনে লেখা — আয়াতুল কুরসির চেনা রূপটা যেমন:
//   আল্লাহু লা ইলাহা ইল্লা হুওয়াল হাইয়্যুল কাইয়্যূম। লা তা’খুযুহূ সিনাতুঁও
//   ওয়া লা নাওম। লাহূ মা ফিস্-সামাওয়াতি ওয়া মা ফিল আরদ। …
//
// নিয়মগুলো:
//   • "আল" এর ব্যঞ্জন আগের শব্দের লেজে বসে, নামটা আলাদা শব্দ: রাব্বিল আলামীন।
//     সূর্য হরফে মিশে যায়, হাইফেনে জোড়া: ফিস্-সামাওয়াতি, মালিকি ইয়াওমিদ্-দীন।
//   • ওয়াকফের চিহ্নে (ۖ ۗ ۚ ۘ) থামা — শেষ স্বর পড়া হয় না, "।" বসে।
//   • ওয়াসলের আগে দীর্ঘ স্বর ছোট হয়: ফী + ল আরদ = ফিল আরদ।
//   • "ওয়া" (এবং) আলাদা শব্দ: ওয়া লা, ওয়া মা, ওয়া হুওয়া।
//   • নূন সাকিন/তানভীনের পর ও-ই এলে নাকে পড়া (ইদগাম নাকিস): সিনাতুঁও ওয়া।
//   • শাদ্দা দ্বিত্ব হরফে: ইল্লা, হাইয়্যুল। হামযা/আইনে থামা ঊর্ধ্বকমায়: তা’খুযুহূ।
//
// পর্দায় এর চেয়ে বেশি দেখানো হয় — কোথায় কতটুকু টানতে হবে (মাদ্দ ২/৪/৬),
// কোথায় গুন্নাহ, কোথায় কলকলা। সেজন্য uccharonParts() টুকরো টুকরো ফেরত দেয়,
// প্রতিটার সাথে তার তাজবীদের চিহ্ন; toBanglaUccharon() শুধু লেখাটা।
//
// তবু এটা পড়ার সহায়তা মাত্র — সহীহ তিলাওয়াত কারী বা উস্তাদের কাছেই শিখতে
// হবে। আসল আরবিটা উপরেই আছে, উচ্চারণ তার নিচে সহায়ক হিসেবে।

/* ---------- হরফ ---------- */

const CONS = {
  'ب': 'ব', 'ت': 'ত', 'ث': 'ছ', 'ج': 'জ', 'ح': 'হ', 'خ': 'খ',
  'د': 'দ', 'ذ': 'য', 'ر': 'র', 'ز': 'য', 'س': 'স', 'ش': 'শ',
  'ص': 'স', 'ض': 'দ', 'ط': 'ত', 'ظ': 'য', 'غ': 'গ', 'ف': 'ফ',
  'ق': 'ক', 'ك': 'ক', 'ل': 'ল', 'م': 'ম', 'ن': 'ন', 'ه': 'হ',
  'ة': 'হ', 'و': 'ও', 'ي': 'ই',
};

// আলিফ, হামযা, আইন — নিজের ব্যঞ্জনধ্বনি বাংলায় নেই, স্বরই বসে
const CARRIER = new Set(['ا', 'ٱ', 'آ', 'ى', 'ء', 'أ', 'إ', 'ؤ', 'ئ', 'ع']);
const HAMZA = new Set(['ء', 'أ', 'إ', 'ؤ', 'ئ', 'آ']);
// কণ্ঠের হরফ — এদের আগে নূন সাকিন/তানভীন স্পষ্ট (ইযহার)
const THROAT = new Set(['ء', 'أ', 'إ', 'ؤ', 'ئ', 'آ', 'ع', 'ح', 'خ', 'غ', 'ه']);
const QALQALA = new Set(['ق', 'ط', 'ب', 'ج', 'د']);
// "আল" এর আগে শব্দের সাথে লেগে থাকা উপসর্গ: ওয়া, ফা, বি, কা, লি/লা, তা, আ
const PREFIX = new Set(['و', 'ف', 'ب', 'ك', 'ل', 'ت', 'أ']);
// থামার চিহ্ন। ۙ (থামবেন না), ۛ (জোড়া) আর ۜ (সীনে পড়ুন) থামার নয়।
// হাতে লেখা দোয়ায় বাক্যের শেষে কমা (،) — সেখানেও থামা।
const WAQF = new Set(['ۖ', 'ۗ', 'ۚ', 'ۘ', '،']);

const MARKS = {
  'َ': ['v', 'a'], 'ِ': ['v', 'i'], 'ُ': ['v', 'u'],
  // তানভীন: খাড়া (ً ٌ ٍ) মানে স্পষ্ট, পাশাপাশি (ٗ ٖ ٞ) মানে মিশে বা লুকিয়ে
  'ً': ['tan', 'a'], 'ٍ': ['tan', 'i'], 'ٌ': ['tan', 'u'],
  'ٗ': ['tanO', 'a'], 'ٖ': ['tanO', 'i'], 'ٞ': ['tanO', 'u'],
  'ۡ': ['sukun'],
  // এই লিপিতে ْ সুকুন নয়, "পড়া হয় না" এর গোল চিহ্ন (كَفَرُواْ) — সাধারণ লেখায় সুকুন
  'ْ': ['zero'],
  'ّ': ['shadda'],
  'ٓ': ['maddah'],
  'ٰ': ['long', 'a'],   // ছোট আলিফ
  'ۥ': ['long', 'u'],   // ছোট ওয়াও (হূ)
  'ۦ': ['long', 'i'],   // ছোট ইয়া (হী)
  'ۧ': ['long', 'i'],
  'ۢ': ['iqlab'], 'ۭ': ['iqlab'],
  '۠': ['stopOnly'],    // أَنَا۠ — থামলে পড়া হয়, টানলে নয়
};

const SIGN = { a: 'া', i: 'ি', u: 'ু' };
const LONG_SIGN = { a: 'া', i: 'ী', u: 'ূ' };
const LEAD = { a: 'আ', i: 'ই', u: 'উ' };
const LONG_LEAD = { a: 'আ', i: 'ঈ', u: 'ঊ' };
const HASANT = '্';
const YA = 'য়'.normalize('NFC');
const WA = 'ওয়'.normalize('NFC');

const isLetter = (c) => CONS[c] !== undefined || CARRIER.has(c);

/* ---------- হুরুফে মুকাত্তাআত ---------- */
// কিছু সুরার শুরুর বিচ্ছিন্ন হরফ (আলিফ লাম মীম, ইয়া-সীন) ধ্বনি ধরে নয়,
// হরফের নাম ধরে পড়া হয়। সংখ্যাটা কত হরকত টানতে হয়।

const LETTER_NAMES = {
  'ا': ['আলিফ', 0], 'ل': ['লাম', 6], 'م': ['মীম', 6], 'ص': ['সাদ', 6], 'ر': ['রা', 2],
  'ك': ['কাফ', 6], 'ه': ['হা', 2], 'ي': ['ইয়া', 2], 'ع': ['আইন', 4], 'ط': ['ত্বা', 2],
  'س': ['সীন', 6], 'ح': ['হা', 2], 'ق': ['ক্বাফ', 6], 'ن': ['নূন', 6],
};

const MUQATTAAT = new Set([
  '2:1', '3:1', '7:1', '10:1', '11:1', '12:1', '13:1', '14:1', '15:1',
  '19:1', '20:1', '26:1', '27:1', '28:1', '29:1', '30:1', '31:1', '32:1',
  '36:1', '38:1', '40:1', '41:1', '42:1', '42:2', '43:1', '44:1', '45:1',
  '46:1', '50:1', '68:1',
]);

// "ওয়া" (এবং) কোন শব্দগুলোর আগে আলাদা লেখা হয়। সব ক্ষেত্রে বোঝা যায় না
// ওয়াওটা "এবং" নাকি শব্দেরই অংশ (ওয়াসি‘আ), তাই শুধু চেনা ছোট শব্দগুলোয়।
const FUNC = new Set([
  'لا', 'ما', 'من', 'هو', 'هي', 'هم', 'هما', 'هن', 'لم', 'لن', 'لقد', 'قد', 'لو',
  'لكن', 'لكم', 'لكما', 'له', 'لها', 'لهم', 'لهن', 'لنا', 'لي', 'لك', 'ثم', 'في',
  'فيها', 'فيه', 'فيهم', 'علي', 'عليه', 'عليها', 'عليهم', 'عليكم', 'علينا', 'عن',
  'كان', 'كانوا', 'كانت', 'كنتم', 'كنا', 'قال', 'قالوا', 'قالت', 'هذا', 'هذه',
  'ذلك', 'كذلك', 'لما', 'نحن', 'بل', 'لولا', 'مما', 'ممن', 'منه', 'منها', 'منهم',
  'منكم', 'لئن', 'هل', 'لهو', 'لهي', 'ما', 'مع', 'بعد', 'بين', 'به', 'بها', 'بهم',
  'كم', 'كل', 'لكل', 'عند', 'يوم', 'لله', 'هو', 'هم',
]);

/* ---------- লেখাটা হরফে ভাঙা ---------- */

function prep(text) {
  return String(text)
    // তাতওয়িলের উপর হামযা (يَـُٔودُهُۥ, شَيۡـٔٗا) — আসলে একটা হামযা হরফ
    .replace(/ـ([ً-ْٖ-ٰٞۡ]*)ٔ/g, 'ء$1')
    // ছোট আলিফের উপর হামযা (فَٱدَّٰرَٰٔتُمۡ)
    .replace(/ٰٔ/g, 'ءۡ')
    // ইয়ার নিচে হামযা (تِلۡقَآيِٕ) — ইয়া-বসা হামযা
    .replace(/[يى]([ً-ْٖ-ٰٞ]*)ٕ/g, 'ئ$1')
    .replace(/ۨ/g, 'ن')
    .replace(/ /g, '')
    .replace(/[ـٕٜٔۜۤ۬۩۞ۙۛ]/g, '');
}

function parseWord(w, uthmani) {
  const units = [];
  let waqf = false;
  for (const c of w) {
    if (WAQF.has(c)) {
      waqf = true;
      continue;
    }
    if (isLetter(c)) {
      units.push({
        ch: c, v: null, tan: null, open: false, sukun: false, zero: false, shadda: false,
        maddah: c === 'آ', long: null, iqlab: false, stopOnly: false,
      });
      continue;
    }
    const m = MARKS[c];
    const u = units[units.length - 1];
    if (!m || !u) continue;
    switch (m[0]) {
      case 'v': u.v = m[1]; break;
      case 'tan': u.tan = m[1]; break;
      case 'tanO': u.tan = m[1]; u.open = true; break;
      case 'sukun': u.sukun = true; break;
      case 'zero':
        if (uthmani || u.ch === 'ا') u.zero = true;
        else u.sukun = true;
        break;
      case 'shadda': u.shadda = true; break;
      case 'maddah': u.maddah = true; break;
      case 'long': u.long = m[1]; break;
      case 'iqlab':
        // أَلِيمُۢ — স্বরের পাশে ছোট মীম মানে তানভীনটা "ম" হয়ে যায়
        if (u.v && !u.tan) {
          u.tan = u.v;
          u.v = null;
          u.open = true;
        }
        u.iqlab = true;
        break;
      case 'stopOnly': u.stopOnly = true; break;
      default: break;
    }
  }
  return { units, waqf };
}

const bare = (u) => !u.v && !u.tan && !u.shadda && !u.sukun && !u.zero && !u.long;

// p-এর স্বরকে কি n দীর্ঘ করে? َا = আ, ِي = ঈ, ُو = ঊ, আর ছোট আলিফ বসা ওয়াও/ইয়া (صَلَوٰة)
function isSeat(p, n) {
  if (!n || n.zero) return false;
  const seatA = (n.ch === 'و' || n.ch === 'ي' || n.ch === 'ى') && n.long === 'a' &&
    !n.v && !n.tan && !n.shadda && !n.sukun;
  if (seatA) return p.v === 'a' || p.tan === 'a' || !p.v;
  if (!bare(n)) return false;
  if (n.ch === 'ا' || n.ch === 'ى') return p.v === 'a' || p.tan === 'a' || (n.ch === 'ى' && p.v === 'i');
  if (n.ch === 'ي') return p.v === 'i';
  if (n.ch === 'و') return p.v === 'u';
  return false;
}

/* ---------- শব্দের গড়ন ---------- */

// শব্দে "আল" আছে কি না — শুরুতে (ٱلۡحَمۡدُ) বা উপসর্গের পরে (وَٱلۡأَرۡضِ, لِلنَّاسِ)
function articleOf(units) {
  for (let p = 0; p <= 3 && p < units.length; p += 1) {
    if (p > 0) {
      const u = units[p - 1];
      // প্রথম উপসর্গে শাদ্দা থাকতে পারে — আগের শব্দের ইদগাম (هُدٗى لِّلۡمُتَّقِينَ)
      if (!PREFIX.has(u.ch) || !(u.v === 'a' || u.v === 'i') || (u.shadda && p > 1) || u.long || u.tan) break;
    }
    const a = units[p];
    if (!a) break;
    let lam = -1;
    // সাধারণ লেখায় শুরুর আলিফে কখনো যবর থাকে (اَلْحَمْدُ, اَللّٰهُمَّ)
    const alif = a.ch === 'ٱ' ||
      (a.ch === 'ا' && (!a.v || (a.v === 'a' && p === 0)) && !a.tan && !a.maddah);
    if (alif && units[p + 1] && units[p + 1].ch === 'ل') lam = p + 1;
    else if (p > 0 && units[p - 1].ch === 'ل' && a.ch === 'ل') lam = p; // لِل = লি + আল
    if (lam < 0) continue;
    const L = units[lam];
    const nx = units[lam + 1];
    if (!nx) continue;
    // লামটা নিজেই শাদ্দা বয় (ٱلَّذِي, لِلَّهِ) — আল + ল মিশে এক লাম
    if (L.shadda) return { pre: p, lam, kind: 'lam', noun: lam };
    if (L.v || L.tan || L.long) continue;
    if (L.sukun) return { pre: p, lam, kind: 'moon', noun: lam + 1 };
    if (nx.shadda && CONS[nx.ch]) {
      return { pre: p, lam, kind: nx.ch === 'ل' ? 'lam' : 'sun', noun: lam + 1 };
    }
    return { pre: p, lam, kind: 'moon', noun: lam + 1 };
  }
  return null;
}

function skeleton(units) {
  return units
    .map((u) => (u.ch === 'ى' ? 'ي' : u.ch === 'ٱ' || u.ch === 'أ' || u.ch === 'إ' ? 'ا' : u.ch))
    .join('');
}

// وَلَا → ওয়া লা
function waSplit(units) {
  if (units.length < 2) return false;
  const w = units[0];
  if (w.ch !== 'و' || w.v !== 'a' || w.shadda || w.long) return false;
  const r = units[1];
  if (r.shadda) return false;
  if ((r.ch === 'أ' || r.ch === 'إ' || r.ch === 'ء' || r.ch === 'آ') && (r.v || r.maddah || r.tan)) return true;
  // ক্রিয়ার শুরু (يَقُولُ, يُقِيمُونَ, تَوَاصَوۡاْ, نَزَّلۡنَا) আর م/و-তে শুরু হওয়া
  // শব্দ (وَمَتَٰعٌ, وَوَجَدَكَ) — ওয়াওয়ের পরে এই হরফ নিয়ে গড়া মূল শব্দ কুরআনে
  // প্রায় নেই। وَيۡلٞ এর ইয়ায় সুকুন, তাই বাদ পড়ে।
  if ((r.ch === 'ي' || r.ch === 'ت' || r.ch === 'ن') && r.v && units.length > 3) return true;
  if ((r.ch === 'م' || r.ch === 'و') && r.v) return true;
  return FUNC.has(skeleton(units.slice(1)));
}

function startsWasl(units) {
  const a = units[0];
  if (!a) return false;
  if (a.ch === 'ٱ') return true;
  // সাধারণ লেখায় ওয়াসল আলিফ চিহ্ন ছাড়া (اهْدِنَا)
  return a.ch === 'ا' && !a.v && !a.tan && !a.maddah && units[1] && (units[1].sukun || units[1].ch === 'ل');
}

/* ---------- টুকরো জমানো ---------- */

class Out {
  constructor() {
    this.parts = [];
  }

  push(t, tags) {
    if (!t) return null;
    const p = { t: t.normalize('NFC'), k: tags ? tags.filter(Boolean) : [] };
    this.parts.push(p);
    return p;
  }

  last() {
    for (let i = this.parts.length - 1; i >= 0; i -= 1) if (this.parts[i].t) return this.parts[i];
    return null;
  }

  lastChar() {
    const p = this.last();
    return p ? p.t[p.t.length - 1] : '';
  }

  space() {
    const c = this.lastChar();
    if (c && c !== ' ') this.push(' ');
  }
}

const VOWELISH = /[অ-ঔা-ৌঁ]/;
const I_FAMILY = new Set(['ি', 'ী', 'ই', 'ঈ']);

// আইনের স্বরের আগে ঊর্ধ্বকমা — শুধু যেখানে নইলে দুটো স্বর এক হয়ে পড়া যেত:
// ওয়া + আমিলূ = ওয়া’আমিলূ (নইলে "ওয়াআ" লম্বা আ মনে হয়)
function needsBreak(prevCh, vowel) {
  if (vowel === 'a') return prevCh === 'া' || prevCh === 'আ';
  if (vowel === 'i') return I_FAMILY.has(prevCh);
  if (vowel === 'u') return ['ু', 'ূ', 'উ', 'ঊ', 'ও'].includes(prevCh);
  return false;
}

/* ---------- নূন, মীম আর পরের হরফ ---------- */

function nunRule(nx) {
  if (!nx) return 'izhar';
  const c = nx.ch;
  if (THROAT.has(c) || c === 'ا' || c === 'ٱ') return 'izhar';
  if (c === 'ب') return 'iqlab';
  if (c === 'ي' || c === 'و') return 'naqis';
  if (c === 'ن' || c === 'م') return 'idghamG';
  if (c === 'ل' || c === 'ر') return 'idgham';
  return 'ikhfa';
}

function nunText(rule, nx) {
  switch (rule) {
    case 'ikhfa': return { t: 'ন', g: true };
    case 'iqlab': return { t: 'ম', g: true };
    case 'idghamG': return { t: CONS[nx.ch], g: true };
    case 'idgham': return { t: CONS[nx.ch], g: false };
    case 'naqis': return { t: 'ঁ' + (nx.ch === 'و' ? 'ও' : 'ই'), g: true };
    default: return { t: 'ন', g: false };
  }
}

/* ---------- এক শব্দের হরফগুলো ---------- */
//
// opt.from      কোথা থেকে (উপসর্গ বা "আল" বাদ দিয়ে নামটা)
// opt.to        কোথা পর্যন্ত (না দিলে শেষ পর্যন্ত)
// opt.fresh     থামার পরে নতুন করে শুরু — ওয়াসলে স্বর লাগে
// opt.helper    ওয়াসলের স্বর (আল হলে আ)
// opt.double    প্রথম হরফের শাদ্দা দ্বিত্ব হবে কি না
// opt.stop      শব্দের পরে থামা
// opt.next      পরের শব্দের শুরু: { wasl } বা { u }
// opt.uthmani   কুরআনের লিপি কি না

function renderUnits(units, opt, out) {
  const from = opt.from || 0;
  const to = opt.to === undefined ? units.length : opt.to;
  const ends = to === units.length; // শব্দের শেষ পর্যন্ত যাচ্ছে কি না

  // কোনটা পড়া হয়, কোনটা আগের স্বরকে টানে (আসন), কোনটা চুপ
  // আসনটা কোন হরফের — মাঝে "পড়া হয় না" চিহ্নের আলিফ থাকলেও (وَجِاْيٓءَ = জী’আ)
  const role = [];
  const seatAt = [];
  let lastSound = -1;
  for (let k = from; k < to; k += 1) {
    const u = units[k];
    if (u.zero || u.stopOnly) {
      role[k] = 'silent';
      continue;
    }
    if (lastSound >= 0 && seatAt[lastSound] === undefined && isSeat(units[lastSound], u)) {
      role[k] = 'seat';
      seatAt[lastSound] = k;
    } else if (u.ch === 'ٱ' && !(k === from && opt.fresh)) {
      role[k] = 'silent';
      lastSound = -1;
    } else {
      role[k] = 'sound';
      lastSound = k;
      continue;
    }
    lastSound = -1;
  }
  // أَنَا۠ — থামলে শেষ আলিফটা টানে
  if (ends && opt.stop && units[to - 1] && units[to - 1].stopOnly && role[to - 2] === 'sound') {
    role[to - 1] = 'seat';
    seatAt[to - 2] = to - 1;
  }
  let last = -1;
  for (let k = to - 1; k >= from; k -= 1) {
    if (role[k] === 'sound') {
      last = k;
      break;
    }
  }
  const stopHere = ends && opt.stop;
  const next = ends && !opt.stop ? opt.next : null;

  for (let k = from; k < to; k += 1) {
    if (role[k] !== 'sound') continue;
    const u = units[k];
    const final = k === last && ends;
    const seat = seatAt[k] !== undefined ? units[seatAt[k]] : null;

    // ---- ওয়াসল আলিফ, নতুন করে শুরু ----
    if (u.ch === 'ٱ' || (k === from && opt.fresh && u.ch === 'ا' && !u.v && !u.tan && !u.maddah)) {
      const h = opt.helper || u.v || 'i';
      out.push(LEAD[h]);
      continue;
    }

    // ---- স্বর কতটা লম্বা ----
    let vowel = u.v;
    let long = null;
    let madd = 0;
    if (u.long && !(u.long === 'a' && !u.v && (u.ch === 'و' || u.ch === 'ي' || u.ch === 'ى'))) {
      long = u.long;
      if (!vowel) vowel = u.long;
    }
    if (seat) {
      long = seat.long === 'a' || seat.ch === 'ا' || (seat.ch === 'ى' && vowel !== 'i') ? 'a' : vowel;
      if (!vowel && !u.tan) vowel = long;
    }
    if (u.tan && seat) long = null; // عَلِيمًا — আলিফটা তানভীনের আসন, স্বর নয়
    if (u.maddah && (CARRIER.has(u.ch)) && !u.v) {
      // أٓ = হামযা + লম্বা আ (মাদ্দে বাদাল) — এটা ২ হরকত
      vowel = 'a';
      long = 'a';
    }
    if (long) {
      madd = 2;
      const mark = (seat && seat.maddah) || (u.maddah && !(CARRIER.has(u.ch) && !u.v));
      if (mark) {
        // মাদ্দের পরে একই শব্দে সুকুন/শাদ্দা = মাদ্দে লাযিম, ৬ হরকত
        let after = null;
        for (let j = (seat ? seatAt[k] : k) + 1; j < units.length; j += 1) {
          if (!units[j].zero) {
            after = units[j];
            break;
          }
        }
        madd = after && (after.shadda || after.sukun) ? 6 : 4;
      }
    }

    // ছোট ওয়াও/ইয়া (হূ, হী) থামলে বাদ — হূ থেকে হ
    const silah = (u.long === 'u' || u.long === 'i') && !seat;
    let tan = u.tan;
    let stopVowel = false;
    if (final && stopHere) {
      if (tan === 'a' && u.ch !== 'ة') {
        long = 'a';
        madd = 2;
        vowel = 'a';
      } else if (!long || silah) {
        vowel = null;
        long = null;
        madd = 0;
      }
      tan = null;
      stopVowel = true;
    }
    // ওয়াসলের আগে দীর্ঘ স্বর ছোট: ফী + ল আরদ = ফিল আরদ
    if (final && next && next.wasl && long && !tan) {
      long = null;
      madd = 0;
    }

    const tags = [];
    if (madd) tags.push('m' + madd);

    // ---- তানভীন বা শেষের নূনের ভাগ্য ----
    let tail = '';
    if (tan) {
      if (final && next && next.wasl) {
        tail = 'নি'; // تانভীনের পরে ওয়াসল: নূন + ই দিয়ে জোড়া
      } else {
        const rule = !final ? 'izhar' : opt.uthmani && !u.open ? 'izhar' : nunRule(next && next.u);
        const nt = nunText(rule, next && next.u);
        tail = nt.t;
        if (nt.g) tags.push('g');
      }
    }

    const prevCh = out.lastChar();
    const started = Boolean(prevCh) && prevCh !== ' ' && prevCh !== '-';

    // ---- আলিফ/হামযা/আইন ----
    if (CARRIER.has(u.ch)) {
      const v = long || vowel || tan;
      if (!v || u.sukun) {
        if (u.ch === 'ا' || u.ch === 'ى') continue; // আসন ছাড়া একা আলিফ চুপ
        out.push(started ? '’' : 'আ', tags);
        continue;
      }
      const lead = long ? LONG_LEAD[long] : LEAD[v];
      // হামযা আসলে একটা ব্যঞ্জন — স্বরের পরে এলে ঊর্ধ্বকমা, যাতে গিলে না যায়
      // আইন "া" এর পরে: মাতলা + ইল নইলে "মাতলাইল" — যুক্তস্বর মনে হয়
      const brk = started &&
        ((HAMZA.has(u.ch) && VOWELISH.test(prevCh)) ||
          (u.ch === 'ع' && (prevCh === 'া' || prevCh === 'আ')) ||
          needsBreak(prevCh, long || v)) ? '’' : '';
      out.push(brk + lead + tail, tags);
      continue;
    }

    // ---- নূন/মীম, স্বর ছাড়া — পরের হরফ দেখে ----
    const nextU = !final ? units[k + 1] : next && next.u;
    const plainEnd = !u.v && !u.tan && !u.long && !seat && !u.shadda;
    if (u.ch === 'ن' && plainEnd && !stopVowel) {
      // কুরআনের লিপিতে সুকুন মানেই স্পষ্ট নূন; সাধারণ লেখায় সব নূনেই সুকুন
      // থাকে, তাই পরের হরফ দেখে — শুধু শব্দের ভেতরের ও/ই এর আগে স্পষ্ট (دُنْيَا)
      let rule = u.sukun && opt.uthmani ? 'izhar' : nunRule(nextU);
      if (rule === 'naqis' && !final) rule = 'izhar';
      if (rule === 'naqis') {
        const p = out.last();
        if (p && VOWELISH.test(p.t[p.t.length - 1])) {
          p.t += 'ঁ';
          if (!p.k.includes('g')) p.k.push('g');
        }
        out.push(nextU.ch === 'و' ? 'ও' : 'ই', ['g']);
        continue;
      }
      const nt = nunText(rule, nextU);
      out.push(nt.t, nt.g ? ['g'] : []);
      continue;
    }
    if (u.ch === 'م' && plainEnd && !stopVowel) {
      const hidden = !u.sukun || !opt.uthmani;
      const g = hidden && nextU && (nextU.ch === 'ب' || nextU.ch === 'م');
      out.push('ম', g ? ['g'] : []);
      continue;
    }

    // ---- অন্য হরফ, স্বর ছাড়া, পরের শাদ্দায় মিশে যায় (قَد تَّبَيَّنَ) ----
    if (plainEnd && !u.sukun && opt.uthmani && u.ch !== 'و' && u.ch !== 'ي' &&
        nextU && nextU.shadda && CONS[nextU.ch] && !stopVowel) {
      if (final) {
        out.push(CONS[nextU.ch]);
        continue;
      }
      continue; // শব্দের ভেতরে: পরের হরফের দ্বিত্বই এটাকে বয়ে নেয়
    }

    // ---- সাধারণ ব্যঞ্জন ----
    const dbl = u.shadda && (k > from || opt.double);
    let letter;
    if (u.ch === 'ة') letter = stopVowel ? 'হ' : 'ত';
    else if (u.ch === 'ي') {
      const iBefore = I_FAMILY.has(prevCh);
      const vow = VOWELISH.test(prevCh);
      if (stopVowel && u.v && !dbl) letter = (vow ? '' : 'ই') + YA; // هِيَ থামলে হিয়
      else if (!vowel && !tan && !dbl) letter = 'ই'; // بَيۡنَ — বাইনা
      else if (dbl) letter = (iBefore ? '' : 'ই') + YA + HASANT + 'য'; // য়্য — য-ফলা
      else if (vowel === 'u') letter = iBefore ? YA : 'ইউ'; // ইউ’মিনূনা, কিন্তু লিয়ুহাজ্জূ
      else letter = (vow ? '' : 'ই') + YA;
    } else if (u.ch === 'و') {
      if (stopVowel && u.v && !dbl) letter = WA; // هُوَ থামলে হুওয়
      else if (!vowel && !tan && !dbl) letter = 'ও'; // نَوۡمٞ — নাওম
      else if (dbl) letter = 'উ' + WA;
      else if (vowel === 'u') letter = 'উ';
      else letter = WA;
    } else {
      letter = CONS[u.ch];
      if (dbl) letter = letter + HASANT + letter;
    }

    let sign = '';
    if (letter === 'ইউ' || (letter === 'উ' && u.ch === 'و')) sign = '';
    else if (letter === YA && vowel === 'u') sign = long ? 'ূ' : 'ু';
    else if (long) sign = LONG_SIGN[long];
    else if (vowel) sign = SIGN[vowel];
    else if (tan) sign = SIGN[tan];

    if ((dbl && (u.ch === 'ن' || u.ch === 'م'))) tags.push('g');
    if (QALQALA.has(u.ch) && (u.sukun || (final && stopHere))) tags.push('q');

    if (tan && tail.startsWith('ঁ')) {
      out.push(letter + sign + tail, tags);
    } else if (tail) {
      // তানভীনের "ন" আলাদা টুকরো, যাতে গুন্নাহটা ঠিক ওখানেই রং পায়
      const gTail = tags.includes('g');
      out.push(letter + sign, tags.filter((t) => t !== 'g'));
      out.push(tail, gTail ? ['g'] : []);
    } else {
      out.push(letter + sign, tags);
    }
  }
}

/* ---------- পুরো আয়াত ---------- */

function startInfo(w) {
  const units = w.units;
  const art = articleOf(units);
  if ((art && art.pre === 0) || startsWasl(units)) return { wasl: true };
  return { wasl: false, u: units[0] };
}

export function uccharonParts(arabic, surah, ayah) {
  if (!arabic) return [];
  const text = prep(arabic);
  const uthmani = /ۡ/.test(text);
  const words = [];
  text.split(/\s+/).filter(Boolean).forEach((raw) => {
    const w = parseWord(raw, uthmani);
    if (w.units.length) words.push(w);
    else if (w.waqf && words.length) words[words.length - 1].waqf = true;
  });

  const out = new Out();
  let start = 0;

  // বিচ্ছিন্ন হরফ থাকে শুধু আয়াতের প্রথম শব্দে
  if (surah && MUQATTAAT.has(surah + ':' + ayah) && words.length) {
    words[0].units.forEach((u, i) => {
      const nm = LETTER_NAMES[u.ch];
      if (!nm) return;
      if (i > 0) out.push(' ');
      out.push(nm[0], nm[1] ? ['m' + nm[1]] : []);
    });
    if (words.length > 1) out.push(words[0].waqf ? '। ' : ' ');
    start = 1;
  }

  for (let i = start; i < words.length; i += 1) {
    const w = words[i];
    const units = w.units;
    const isLast = i === words.length - 1;
    const stop = isLast || w.waqf;
    const fresh = i === start || words[i - 1].waqf;
    const next = stop ? null : startInfo(words[i + 1]);
    const base = { stop, next, uthmani };

    const art = articleOf(units);
    if (art) {
      if (art.pre > 0) {
        out.space();
        renderUnits(units, { ...base, from: 0, to: art.pre, fresh, stop: false, next: null }, out);
      } else if (fresh) {
        out.space();
        out.push('আ');
      }
      // ফিল আরদ / ফিস্-সামাওয়াতি / হুওয়াল্লাহু
      if (art.kind === 'moon') {
        out.push('ল');
        if (art.pre > 0 || !fresh) out.push(' ');
      } else if (art.kind === 'sun') {
        // নূনে মিশলে (ٱلنَّاسِ) সেখানেও গুন্নাহ
        out.push(CONS[units[art.noun].ch] + HASANT, units[art.noun].ch === 'ن' ? ['g'] : []);
        out.push('-');
      }
      renderUnits(units, { ...base, from: art.noun, double: art.kind === 'lam' }, out);
    } else if (startsWasl(units) && !fresh) {
      // রাব্বি + গফির = রাব্বিগফির — ওয়াসল আলিফ পড়া হয় না, আগের শব্দে জোড়া
      renderUnits(units, { ...base, from: 1 }, out);
    } else if (units.length > 2 && units[0].ch === 'ي' && units[0].v === 'a' && units[0].long === 'a') {
      // ডাক: يَٰٓأَيُّهَا → ইয়া আইয়্যুহা, يَٰقَوۡمِ → ইয়া কাওমি
      out.space();
      renderUnits(units, { ...base, from: 0, to: 1, fresh, stop: false, next: null }, out);
      out.push(' ');
      renderUnits(units, { ...base, from: 1 }, out);
    } else if (waSplit(units)) {
      out.space();
      renderUnits(units, { ...base, from: 0, to: 1, fresh, stop: false, next: null }, out);
      out.push(' ');
      renderUnits(units, { ...base, from: 1 }, out);
    } else {
      out.space();
      let helper = null;
      if (startsWasl(units)) {
        // ٱهۡدِنَا → ইহদিনা, ٱدۡعُ → উদ’উ: তৃতীয় হরফে পেশ থাকলে উ
        const third = units[2];
        helper = third && third.v === 'u' ? 'u' : 'i';
      }
      renderUnits(units, { ...base, from: 0, fresh, helper }, out);
    }

    if (w.waqf && !isLast) out.push('।');
  }

  // পাশাপাশি সাধারণ টুকরোগুলো জুড়ে দিই — পর্দায় কম ঘর
  const merged = [];
  out.parts.forEach((p) => {
    const prev = merged[merged.length - 1];
    if (prev && !prev.k.length && !p.k.length) prev.t += p.t;
    else merged.push({ t: p.t, k: p.k.slice() });
  });
  return merged;
}

export function toBanglaUccharon(arabic, surah, ayah) {
  return uccharonParts(arabic, surah, ayah)
    .map((p) => p.t)
    .join('')
    .trim();
}

export default toBanglaUccharon;
