// কিবলার দিক — যেকোনো জায়গা থেকে কাবা কোন দিকে।
//
// পৃথিবী গোল, তাই মানচিত্রে সোজা দাগ টানলে হয় না; বড় বৃত্ত ধরে প্রথম দিকটা
// (great-circle initial bearing) নিতে হয় — সব কিবলা অ্যাপ আর মসজিদের হিসাব
// এটাই। ঢাকা থেকে আসে প্রায় ২৭৭.৬°, মানে পশ্চিম থেকে সাড়ে সাত ডিগ্রি উত্তরে।

export const KAABA = { lat: 21.4225, lng: 39.8262 };

const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;

export const norm360 = (a) => ((a % 360) + 360) % 360;

// উত্তর থেকে ঘড়ির কাঁটার দিকে কত ডিগ্রি
export function qiblaBearing(lat, lng) {
  const p1 = rad(lat);
  const p2 = rad(KAABA.lat);
  const dl = rad(KAABA.lng - lng);
  const y = Math.sin(dl) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return norm360(deg(Math.atan2(y, x)));
}

// কাবা পর্যন্ত দূরত্ব, কিলোমিটারে
export function distanceKm(lat, lng) {
  const p1 = rad(lat);
  const p2 = rad(KAABA.lat);
  const dp = p2 - p1;
  const dl = rad(KAABA.lng - lng);
  const a = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// a থেকে b তে যেতে সবচেয়ে ছোট ঘোরা: -১৮০ থেকে +১৮০, ধনাত্মক মানে ডানে
export function turnBy(from, to) {
  return ((to - from + 540) % 360) - 180;
}

const CARDINAL = ['উত্তর', 'পূর্ব', 'দক্ষিণ', 'পশ্চিম'];

// "পশ্চিম থেকে ৮° উত্তরে" — কাছের প্রধান দিক ধরে বলা, মানুষ যেভাবে বোঝে
export function directionText(bearing, bnNum = String) {
  const b = norm360(bearing);
  const i = Math.round(b / 90) % 4;
  const off = turnBy(i * 90, b);
  const base = CARDINAL[i];
  const n = Math.round(Math.abs(off));
  if (n < 2) return `ঠিক ${base}`;
  const side = off > 0 ? CARDINAL[(i + 1) % 4] : CARDINAL[(i + 3) % 4];
  return `${base} থেকে ${bnNum(n)}° ${side}ে`;
}
