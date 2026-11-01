// কুরআন পড়ার পছন্দ আর কোথায় থেমেছিলেন — এই ফোনেই থাকে, সার্ভারে নয়।
//
// দুজনের দুই ফোন, আর প্রত্যেকে নিজের জায়গা থেকে পড়েন, তাই ভাগ করার কিছু
// নেই। ডেটাবেসে নতুন কলামও লাগে না — চালু অ্যাপের ডেটায় হাত পড়ে না।

const KEY_AUTOPLAY = 'namaz-hisab:quran-autoplay:v1';
const KEY_TAJWEED = 'namaz-hisab:quran-tajweed:v1';
const KEY_LAST = 'namaz-hisab:quran-last:v1';

// সেটিংসে বদলালে খোলা পাতাটাকে জানানোর জন্য
export const PREFS_EVENT = 'deen:quran-prefs';

function read(key, fallback) {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (err) {
    return fallback;
  }
}

function write(key, value) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    // স্টোরেজ বন্ধ বা ভরা — পছন্দটা এবার মনে থাকবে না, অ্যাপ চলবে
  }
  try {
    window.dispatchEvent(new Event(PREFS_EVENT));
  } catch (err) {
    // পুরনো ব্রাউজার
  }
}

/* ---------- একটানা তিলাওয়াত ---------- */
// চালু থাকলে একটা আয়াত শেষ হলে পরেরটা নিজে থেকেই বাজে

export function loadAutoplay() {
  return read(KEY_AUTOPLAY, false) === true;
}

export function saveAutoplay(on) {
  write(KEY_AUTOPLAY, Boolean(on));
}

/* ---------- উচ্চারণে তাজবীদের রং ---------- */

export function loadTajweedColors() {
  return read(KEY_TAJWEED, true) !== false;
}

export function saveTajweedColors(on) {
  write(KEY_TAJWEED, Boolean(on));
}

/* ---------- কোথায় থেমেছিলেন ---------- */
// { mode: 'surah', surah, ayah } বা { mode: 'juz', juz, surah, ayah }

export function loadLastRead() {
  const v = read(KEY_LAST, null);
  if (!v || typeof v !== 'object') return null;
  const surah = Number(v.surah);
  const ayah = Number(v.ayah);
  if (!(surah >= 1 && surah <= 114) || !(ayah >= 1)) return null;
  if (v.mode === 'juz') {
    const juz = Number(v.juz);
    if (!(juz >= 1 && juz <= 30)) return null;
    return { mode: 'juz', juz, surah, ayah };
  }
  return { mode: 'surah', surah, ayah };
}

export function saveLastRead(pos) {
  if (typeof window === 'undefined' || !pos) return;
  try {
    window.localStorage.setItem(KEY_LAST, JSON.stringify(pos));
  } catch (err) {
    // মনে না থাকলেও পড়া চলবে
  }
}
