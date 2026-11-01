'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckIcon, ChevronIcon, ListIcon, PauseIcon, PlayIcon, SpinIcon } from './Icons';
import { JUZ_NAMES, SURAHS, juzParts } from '../lib/quranMeta';
import { surahBn } from '../lib/content/surahNames';
import { uccharonParts } from '../lib/uccharon';
import { ayahAudioUrl } from '../lib/recite';
import { bnNum } from '../lib/store';
import { loadAutoplay, saveLastRead } from '../lib/quranPrefs';
import { TajweedLegend, UccharonLine, useTajweedColors } from './Uccharon';

// একবারে কয়টা আয়াত পাতায় বসবে
const CHUNK = 30;

// পারার পাতার মাথার পট্টিটা কতটা জায়গা নেয়
const HEAD = 84;

// একটা আয়াতকে পর্দায় আনা। পারার পাতার মাথার পট্টিটা আটকে থাকে, তাই তার
// নিচে নামিয়ে দিই — নইলে আয়াতের মাথাটা পট্টির তলায় ঢাকা পড়ে।
export function bringAyahIntoView(el, { offset = 12, smooth = false, center = false } = {}) {
  if (!el || typeof window === 'undefined') return;
  const r = el.getBoundingClientRect();
  const top = center
    ? r.top + window.scrollY - Math.max(offset, (window.innerHeight - r.height) / 2)
    : r.top + window.scrollY - offset;
  window.scrollTo({ top: Math.max(0, top), behavior: smooth ? 'smooth' : 'auto' });
}

// শেষবারের জায়গায় নামার পরেও কিছুক্ষণ ধরে রাখি: আরবি ফন্ট দেরিতে নামলে
// উপরের আয়াতগুলো লম্বা হয়ে যায় আর আয়াতটা হাজার পিক্সেল নিচে সরে যায়।
// তাই মাপ বদলালেই আবার নামাই — আড়াই সেকেন্ড, বা পড়ুয়া হাত দেওয়া পর্যন্ত।
const HANDS = ['wheel', 'touchstart', 'keydown', 'mousedown'];

export function holdAyahInView(el, box, offset, onDone) {
  let done = false;
  const pin = () => {
    if (!done) bringAyahIntoView(el, { offset });
  };
  const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(pin);
  let timer = null;
  const stop = () => {
    if (done) return;
    done = true;
    if (ro) ro.disconnect();
    window.clearTimeout(timer);
    HANDS.forEach((t) => window.removeEventListener(t, stop));
    onDone();
  };
  if (ro && box) ro.observe(box);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(pin).catch(() => {});
  HANDS.forEach((t) => window.addEventListener(t, stop, { passive: true }));
  timer = window.setTimeout(stop, 2500);
  pin();
  return stop;
}

/* ---------- সুরার নামের ফলক ---------- */
// মুসহাফে প্রতিটা সুরার শুরুতে নকশা করা একটা ফলক থাকে, নামটা তার ভেতরে।
// টানা পড়ার সময় এই ফলকটাই বলে দেয় নতুন সুরা শুরু হলো।

function Orn() {
  return (
    <svg viewBox="0 0 62 30" fill="none" stroke="currentColor" strokeWidth="1.1" aria-hidden="true">
      <path d="M0 15h62" opacity=".5" />
      <path d="M10 15l6-6 6 6-6 6-6-6ZM28 15l6-6 6 6-6 6-6-6Z" />
      <circle cx="52" cy="15" r="3" />
    </svg>
  );
}

export function SurahBanner({ id }) {
  const m = SURAHS[id - 1];
  return (
    <div className="sbanner">
      <span className="sbanner-orn">
        <Orn />
      </span>
      <span className="sbanner-mid">
        <b>{surahBn(id)}</b>
        <small>
          {m.bn} · {bnNum(m.ayahs)} আয়াত · {m.type === 'meccan' ? 'মাক্কি' : 'মাদানি'}
        </small>
      </span>
      <span className="sbanner-orn flip">
        <Orn />
      </span>
    </div>
  );
}

/* ---------- পারা টানা পড়া ---------- */
//
// সুরা ধরে পড়লে একটা শেষ হলে বেরিয়ে গিয়ে আবার ঢুকতে হয়। পারা ধরে পড়ার
// অভ্যাসটা অন্যরকম — ফাতিহা শেষ হলে বাকারা এমনিতেই এসে যায়, থামতে হয় না।
// তাই এখানে পারার সবগুলো আয়াত একটানা, সুরা বদলালে মাঝখানে নামের ফলক।
//
// উপরের পট্টিটা স্ক্রল করার সাথে সাথে বলে দেয় এখন কোন সুরার কোন আয়াতে আছি।

export default function JuzReader({ juz, qari, resumeAt, onBack, onGo, marks, busy, onToggle, onWholeJuz }) {
  const [pages, setPages] = useState(null);
  const [error, setError] = useState('');
  const [shown, setShown] = useState(CHUNK);
  const [at, setAt] = useState(null);
  const [playing, setPlaying] = useState(null);
  const [loading, setLoading] = useState(null);
  const [audioMsg, setAudioMsg] = useState('');
  const audioRef = useRef(null);
  const preRef = useRef(null);
  const tailRef = useRef(null);
  const listRef = useRef(null);
  // শেষবারের জায়গায় নামা বাকি থাকলে সেই আয়াত — নামার আগে "এখন কোথায়" লেখা হয় না
  const restoreRef = useRef(null);
  const holdRef = useRef(null);
  const colors = useTajweedColors();

  const parts = useMemo(() => juzParts(juz), [juz]);

  useEffect(() => {
    if (holdRef.current) holdRef.current();
    restoreRef.current = resumeAt ? { surah: resumeAt.surah, ayah: resumeAt.ayah } : null;
  }, [juz, resumeAt]);

  useEffect(() => () => {
    if (holdRef.current) holdRef.current();
  }, []);

  useEffect(() => {
    let alive = true;
    setPages(null);
    setError('');
    setShown(CHUNK);
    setAt(null);
    Promise.all(
      parts.map((x) =>
        fetch('/quran/' + x.id + '.json')
          .then((r) => {
            if (!r.ok) throw new Error('load');
            return r.json();
          })
          .then((d) => ({
            id: x.id,
            verses: d.verses.filter((v) => v.id >= x.from && v.id <= x.to),
          }))
      )
    )
      .then((got) => {
        if (alive) setPages(got);
      })
      .catch(() => {
        if (alive) setError('পারাটা আনা গেল না। নেট দেখে আবার চেষ্টা করুন।');
      });
    return () => {
      alive = false;
    };
  }, [juz, parts]);

  // সবগুলো আয়াত একটানা, কিন্তু কোনটা কোন সুরার সেটা সাথে থাকে
  const flat = useMemo(() => {
    if (!pages) return [];
    const out = [];
    pages.forEach((p) => p.verses.forEach((v, i) => out.push({ surah: p.id, v, first: i === 0 })));
    return out;
  }, [pages]);

  const visible = flat.slice(0, shown);

  // উচ্চারণ কেবল যেটা পর্দায় এসেছে তারটাই, আর একবার বানালে জমা থাকে
  const cacheRef = useRef({ juz: null, map: null });
  if (cacheRef.current.juz !== juz) cacheRef.current = { juz, map: new Map() };
  const uccharonOf = (surah, v) => {
    const key = surah + ':' + v.id;
    const box = cacheRef.current.map;
    const hit = box.get(key);
    if (hit !== undefined) return hit;
    const made = uccharonParts(v.text, surah, v.id);
    box.set(key, made);
    return made;
  };

  // শেষবারের জায়গায় নামা: আয়াতটা পাতায় না বসা পর্যন্ত আরও বসাই, তারপর নামি
  useEffect(() => {
    const target = restoreRef.current;
    if (!target || !flat.length || holdRef.current) return;
    const idx = flat.findIndex((x) => x.surah === target.surah && x.v.id === target.ayah);
    if (idx < 0) {
      restoreRef.current = null; // এই পারায় নেই — শুরু থেকেই
      return;
    }
    if (shown <= idx) {
      setShown(Math.min(flat.length, idx + CHUNK));
      return;
    }
    const el = listRef.current &&
      listRef.current.querySelector(`[data-surah="${target.surah}"][data-ayah="${target.ayah}"]`);
    if (!el) return;
    holdRef.current = holdAyahInView(el, listRef.current, HEAD, () => {
      holdRef.current = null;
      restoreRef.current = null;
    });
  }, [flat, shown, resumeAt]);

  useEffect(() => {
    const node = tailRef.current;
    if (!node || shown >= flat.length) return undefined;
    const io = new IntersectionObserver(
      (e) => {
        if (e.some((x) => x.isIntersecting)) setShown((n) => Math.min(n + CHUNK, flat.length));
      },
      { rootMargin: '700px' }
    );
    io.observe(node);
    return () => io.disconnect();
  }, [flat.length, shown]);

  // উপরের পট্টির জন্য: পাতার মাথার ঠিক নিচে সরু একটা ফালি ধরে নিই, ওখানে যে
  // আয়াতটা পড়ে সেটাই "এখন এখানে"। scroll ঘটনা শোনার চেয়ে এটা সস্তা।
  useEffect(() => {
    const box = listRef.current;
    if (!box || !visible.length) return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        const hit = entries.find((e) => e.isIntersecting);
        if (!hit) return;
        const s = Number(hit.target.dataset.surah);
        const a = Number(hit.target.dataset.ayah);
        setAt((old) => (old && old.surah === s && old.ayah === a ? old : { surah: s, ayah: a }));
        // পরের বার পারাটা খুললে এখান থেকেই
        if (!restoreRef.current) saveLastRead({ mode: 'juz', juz, surah: s, ayah: a });
      },
      { rootMargin: '-104px 0px -76% 0px' }
    );
    box.querySelectorAll('.ayah[data-ayah]').forEach((n) => io.observe(n));
    return () => io.disconnect();
  }, [visible.length, juz]);

  // পারা বা কারী বদলালে যা বাজছিল থামাই — সুরার পাতায় যেমন
  useEffect(() => {
    const el = audioRef.current;
    if (el) {
      el.pause();
      el.removeAttribute('src');
    }
    setPlaying(null);
    setLoading(null);
    return () => {
      if (el) {
        el.pause();
        el.removeAttribute('src');
      }
    };
  }, [juz, qari]);

  // follow: একটানা তিলাওয়াতে পরের আয়াতে গেলে পাতাটাও সাথে সাথে নামে
  function startAyah(surah, ayah, follow) {
    const el = audioRef.current;
    const key = surah + ':' + ayah;
    if (!el) return;
    setAudioMsg('');
    setLoading(key);
    // ayahAudioUrl(সুরা, আয়াত, কারী) — আগে এখানে উল্টো ক্রমে দেওয়া ছিল
    // (কারী, বিশ্বজোড়া নম্বর), ফলে ঠিকানাটা ভুল হতো আর পারার পাতায় কিছুই বাজত না
    el.src = ayahAudioUrl(surah, ayah, qari);
    el.play()
      .then(() => {
        setPlaying(key);
        setLoading(null);
        saveLastRead({ mode: 'juz', juz, surah, ayah });
        if (follow) {
          window.setTimeout(() => {
            const node = listRef.current &&
              listRef.current.querySelector(`[data-surah="${surah}"][data-ayah="${ayah}"]`);
            bringAyahIntoView(node, { offset: HEAD, smooth: true, center: true });
          }, 60);
        }
        // একটানা চললে পরেরটা আগেভাগে নামিয়ে রাখি
        const i = flat.findIndex((x) => x.surah === surah && x.v.id === ayah);
        if (loadAutoplay() && i >= 0 && flat[i + 1]) {
          const pre = new Audio();
          pre.preload = 'auto';
          pre.src = ayahAudioUrl(flat[i + 1].surah, flat[i + 1].v.id, qari);
          preRef.current = pre;
        }
      })
      .catch(() => {
        setLoading(null);
        setPlaying(null);
        setAudioMsg('তিলাওয়াতটা বাজানো গেল না — নেট দেখে আবার চেষ্টা করুন');
      });
  }

  function playAyah(surah, ayah) {
    const el = audioRef.current;
    if (!el) return;
    if (playing === surah + ':' + ayah) {
      el.pause();
      setPlaying(null);
      return;
    }
    startAyah(surah, ayah, false);
  }

  // আয়াত শেষ হলে: একটানা তিলাওয়াত চালু থাকলে পরের আয়াত — সুরা বদলালেও,
  // পারার ভেতরে যতক্ষণ আছে। পারার শেষে থামে।
  function handleEnded() {
    const i = playing ? flat.findIndex((x) => x.surah + ':' + x.v.id === playing) : -1;
    const nx = i >= 0 ? flat[i + 1] : null;
    if (nx && loadAutoplay()) {
      setShown((n) => (n <= i + 1 ? Math.min(flat.length, i + 1 + CHUNK) : n));
      startAyah(nx.surah, nx.v.id, true);
      return;
    }
    setPlaying(null);
  }

  const here = at || (flat[0] ? { surah: flat[0].surah, ayah: flat[0].v.id } : null);
  const name = JUZ_NAMES[juz - 1];
  const done = flat.length > 0 && flat.every((x) => (marks[x.surah] || []).includes(x.v.id));

  return (
    <>
      <div className="jread-head">
        <button type="button" className="nav" onClick={onBack} aria-label="পারার তালিকায় ফিরুন">
          <ListIcon size={17} />
        </button>
        <div className="jread-title">
          <strong>পারা {bnNum(juz)}</strong>
          <span>
            {name[0]}
            {here ? ` · ${surahBn(here.surah)} · আয়াত ${bnNum(here.ayah)}` : ''}
          </span>
        </div>
        <span className="jread-ar">{name[1]}</span>
      </div>

      <TajweedLegend colors={colors} />

      <audio ref={audioRef} preload="none" onEnded={handleEnded} />
      {audioMsg ? (
        <div className="auth-error" style={{ marginTop: 10 }}>
          {audioMsg}
        </div>
      ) : null}
      {error ? (
        <div className="empty-note" style={{ marginTop: 14 }}>
          {error}
        </div>
      ) : null}
      {!pages && !error ? (
        <div className="empty-note" style={{ marginTop: 14 }}>
          পারাটা খোলা হচ্ছে…
        </div>
      ) : null}

      {pages ? (
        <div className="ayah-list" ref={listRef}>
          {visible.map(({ surah, v, first }) => {
            const key = surah + ':' + v.id;
            const on = (marks[surah] || []).includes(v.id);
            return (
              <div key={key}>
                {first ? <SurahBanner id={surah} /> : null}
                {first && surah !== 1 && surah !== 9 && v.id === 1 ? (
                  <p className="bismillah">بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ</p>
                ) : null}

                <div className={'ayah' + (on ? ' read' : '') + (playing === key ? ' playing' : '')}
                     data-surah={surah} data-ayah={v.id}>
                  <div className="ayah-top">
                    <span className="ayah-no">
                      {bnNum(surah)}:{bnNum(v.id)}
                    </span>
                    <div className="ayah-acts">
                      <button
                        type="button"
                        className={'ayah-play' + (playing === key ? ' on' : '')}
                        aria-label={playing === key ? 'থামান' : 'তিলাওয়াত শুনুন'}
                        onClick={() => playAyah(surah, v.id)}
                      >
                        {loading === key ? (
                          <SpinIcon />
                        ) : playing === key ? (
                          <PauseIcon />
                        ) : (
                          <PlayIcon />
                        )}
                      </button>
                      <button
                        type="button"
                        className={'ayah-tick' + (on ? ' on' : '')}
                        aria-pressed={on}
                        aria-label={on ? 'পড়া হয়েছে, তুলে নিন' : 'পড়া হয়েছে চিহ্ন দিন'}
                        onClick={() => onToggle(surah, v.id, !on)}
                      >
                        <CheckIcon size={14} />
                      </button>
                    </div>
                  </div>
                  <p className="ayah-ar">{v.text}</p>
                  <UccharonLine parts={uccharonOf(surah, v)} colors={colors} />
                  <p className="ayah-bn">{v.translation}</p>
                </div>
              </div>
            );
          })}

          {shown < flat.length ? (
            <div ref={tailRef} className="ayah-more">
              <button type="button" className="btn wide" onClick={() => setShown(flat.length)}>
                বাকি {bnNum(flat.length - shown)} আয়াত দেখুন
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {pages && shown >= flat.length ? (
        <>
          <div className="surah-end" aria-hidden="true">
            <i />
            <span>۞</span>
            <i />
          </div>

          <button
            type="button"
            className={'btn wide' + (done ? '' : ' primary')}
            disabled={busy}
            onClick={() => onWholeJuz(parts, !done)}
          >
            {done ? 'পুরো পারার টিক তুলে নিন' : 'পুরো পারা পড়া হয়েছে'}
          </button>

          <div className="surah-pager" style={{ marginTop: 8 }}>
            {juz > 1 ? (
              <button type="button" className="pager" onClick={() => onGo(juz - 1)}>
                <ChevronIcon dir="left" size={16} />
                <span>
                  <small>আগের পারা</small>
                  <b>{JUZ_NAMES[juz - 2][0]}</b>
                </span>
              </button>
            ) : (
              <span className="pager empty">এটাই প্রথম পারা</span>
            )}

            {juz < 30 ? (
              <button type="button" className="pager next" onClick={() => onGo(juz + 1)}>
                <span>
                  <small>পরের পারা</small>
                  <b>{JUZ_NAMES[juz][0]}</b>
                </span>
                <ChevronIcon dir="right" size={16} />
              </button>
            ) : (
              <span className="pager empty">কুরআন এখানেই শেষ</span>
            )}
          </div>
        </>
      ) : null}
    </>
  );
}
