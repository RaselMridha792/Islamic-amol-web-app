'use client';

// আয়াতের বাংলা উচ্চারণ, তাজবীদের রং সহ।
//
// lib/uccharon.js প্রতিটা টুকরোর সাথে বলে দেয় সেখানে কী আছে — কতটা টানতে
// হবে (মাদ্দ ২/৪/৬), গুন্নাহ, কলকলা। এখানে সেটাকে রং আর দাগে দেখানো হয়।
// রংগুলো সেটিংস থেকে বন্ধ করা যায়, তখন সাদামাটা লেখা।

import { Fragment, useEffect, useState } from 'react';
import { PREFS_EVENT, loadTajweedColors } from '../lib/quranPrefs';

export function useTajweedColors() {
  const [on, setOn] = useState(true);
  useEffect(() => {
    const sync = () => setOn(loadTajweedColors());
    sync();
    window.addEventListener(PREFS_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(PREFS_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);
  return on;
}

export function UccharonLine({ parts, colors }) {
  if (!colors) return <p className="ayah-tr">{parts.map((p) => p.t).join('')}</p>;
  return (
    <p className="ayah-tr tj">
      {parts.map((p, i) =>
        p.k.length ? (
          <span key={i} className={p.k.map((k) => 'tj-' + k).join(' ')}>
            {p.t}
          </span>
        ) : (
          <Fragment key={i}>{p.t}</Fragment>
        )
      )}
    </p>
  );
}

const LEGEND = [
  ['tj-m2', 'মা', 'নিচে দাগ — স্বাভাবিক টান, ২ হরকত'],
  ['tj-m4', 'লা', 'লাল, পাশে ৪ — ৪ থেকে ৫ হরকত টানুন (মাদ্দে মুত্তাসিল/মুনফাসিল)'],
  ['tj-m6', 'দা', 'গাঢ় লাল, পাশে ৬ — পুরো ৬ হরকত (মাদ্দে লাযিম)'],
  ['tj-g', 'ন্না', 'সবুজ — গুন্নাহ: নাকে ২ হরকত ধরে রাখুন'],
  ['tj-q', 'দ', 'নীল — কলকলা: হরফটা একটু ঝাঁকিয়ে ছাড়ুন'],
];

const SIGNS = [
  ['তুঁও ওয়া', 'চন্দ্রবিন্দু — নূন নাকে মিশে যায় (ইদগাম)'],
  ['ইল্লা, হাইয়্যু', 'জোড়া হরফ — শাদ্দা, হরফটা চেপে দুবার'],
  ['ফিস্-সামা', 'হাইফেন — আগের শব্দের শেষে হরফটা মিশে দ্বিত্ব'],
  ['তা’খুযু', 'ঊর্ধ্বকমা — হামযা বা আইনে গলায় একটু থামা'],
  ['।', 'দাঁড়ি — ওয়াকফ, এখানে থামতে পারেন; থামলে শেষের স্বর পড়বেন না'],
];

export function TajweedLegend({ colors }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={'tj-legend' + (open ? ' open' : '')}>
      <button type="button" className="tj-legend-btn" onClick={() => setOpen((v) => !v)}
              aria-expanded={open}>
        {colors ? (
          <span className="tj-legend-dots" aria-hidden="true">
            <i className="d-m4" />
            <i className="d-g" />
            <i className="d-q" />
          </span>
        ) : null}
        উচ্চারণের রং আর চিহ্ন কী বোঝায়
        <span className="tj-legend-caret" aria-hidden="true">{open ? '−' : '+'}</span>
      </button>
      {open ? (
        <div className="tj-legend-body">
          {colors ? (
            <ul>
              {LEGEND.map(([cls, sample, text]) => (
                <li key={cls}>
                  <span className={'tj-sample ayah-tr tj'}>
                    <span className={cls}>{sample}</span>
                  </span>
                  <span>{text}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="tj-legend-off">রং বন্ধ আছে — সেটিংসে &ldquo;উচ্চারণে তাজবীদের রং&rdquo; চালু করলে দেখাবে কোথায় কতটা টানতে হবে।</p>
          )}
          <ul>
            {SIGNS.map(([sample, text]) => (
              <li key={sample}>
                <span className="tj-sample ayah-tr">{sample}</span>
                <span>{text}</span>
              </li>
            ))}
          </ul>
          <p className="tj-legend-foot">
            এক হরকত ≈ আঙুল একবার ভাঁজ করার সময়। এটা পড়ার সহায়তা — সহীহ তিলাওয়াত
            কারী বা উস্তাদের কাছে শিখুন, আর আয়াতের পাশের বোতামে শুনে মিলিয়ে নিন।
          </p>
        </div>
      ) : null}
    </div>
  );
}
