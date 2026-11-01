'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import PageHead from './PageHead';
import { ChevronIcon, CompassIcon } from './Icons';
import { CITIES, DEFAULT_PLACE } from '../lib/prayerTimes';
import { directionText, distanceKm, norm360, qiblaBearing, turnBy } from '../lib/qibla';
import { bnNum } from '../lib/store';

// কিবলা — নামাজে দাঁড়ানোর আগে কোন দিকে মুখ করবেন।
//
// জায়গাটা আসে সেটিংসে বাছা শহর থেকে; চাইলে ফোনের GPS দিয়ে এখনকার জায়গা
// (সেটা কোথাও জমা হয় না, শুধু এই হিসাবে লাগে)। ফোনে কম্পাস থাকলে চাকাটা
// ফোনের সাথে ঘোরে আর কাবার চিহ্নটা উপরের কাঁটায় এলে ফোন একবার কাঁপে।
// কম্পাস না থাকলেও দিকটা ডিগ্রি আর কথায় লেখা থাকে।

const ALIGNED = 4; // এর চেয়ে কম ডিগ্রির ফারাক মানে ঠিক দিকেই

function screenAngle() {
  if (typeof window === 'undefined') return 0;
  const o = window.screen && window.screen.orientation;
  if (o && typeof o.angle === 'number') return o.angle;
  return typeof window.orientation === 'number' ? window.orientation : 0;
}

function Dial({ rotation, qibla, aligned, live }) {
  const ticks = [];
  for (let d = 0; d < 360; d += 15) {
    const major = d % 90 === 0;
    ticks.push(
      <line
        key={d}
        x1="150"
        y1={major ? 26 : 30}
        x2="150"
        y2={major ? 42 : 38}
        className={major ? 'qb-tick major' : 'qb-tick'}
        transform={`rotate(${d} 150 150)`}
      />
    );
  }
  const labels = [
    ['উ', 0],
    ['পূ', 90],
    ['দ', 180],
    ['প', 270],
  ];
  return (
    <div className={'qb-dial' + (aligned ? ' aligned' : '') + (live ? ' live' : '')}>
      <svg viewBox="0 0 300 300" role="img" aria-label={`কিবলা ${bnNum(Math.round(qibla))} ডিগ্রি`}>
        {/* ফোনের মাথা — এটা ঘোরে না */}
        <polygon className="qb-pointer" points="150,4 141,22 159,22" />
        <g className="qb-card" style={{ transform: `rotate(${-rotation}deg)` }}>
          <circle cx="150" cy="150" r="128" className="qb-ring" />
          <circle cx="150" cy="150" r="98" className="qb-ring inner" />
          {ticks}
          {labels.map(([t, d]) => {
            const a = ((d - 90) * Math.PI) / 180;
            return (
              <text
                key={t}
                x={150 + 72 * Math.cos(a)}
                y={150 + 72 * Math.sin(a)}
                className={'qb-label' + (d === 0 ? ' north' : '')}
                textAnchor="middle"
                dominantBaseline="central"
              >
                {t}
              </text>
            );
          })}
          <g transform={`rotate(${qibla} 150 150)`}>
            <line x1="150" y1="150" x2="150" y2="58" className="qb-needle" />
            {/* কাবা */}
            <g transform="translate(150 40)">
              <rect x="-13" y="-13" width="26" height="26" rx="3" className="qb-kaaba" />
              <rect x="-13" y="-6" width="26" height="4" className="qb-kaaba-band" />
            </g>
          </g>
        </g>
        <circle cx="150" cy="150" r="7" className="qb-hub" />
      </svg>
    </div>
  );
}

export default function QiblaPage() {
  const [place, setPlace] = useState(DEFAULT_PLACE);
  const [placeFrom, setPlaceFrom] = useState('default'); // default | profile | gps
  const [gpsBusy, setGpsBusy] = useState(false);
  const [gpsMsg, setGpsMsg] = useState('');
  const [sensor, setSensor] = useState('idle'); // idle | ask | on | none | denied
  const [heading, setHeading] = useState(null);
  const [rotation, setRotation] = useState(0);
  const lastRef = useRef(null);
  const contRef = useRef(0);
  const gotRef = useRef(false);
  const buzzedRef = useRef(false);
  const stopRef = useRef(null);

  // সেটিংসে বাছা শহর
  useEffect(() => {
    let alive = true;
    fetch('/api/profile', { credentials: 'same-origin' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!alive || !d) return;
        const lat = Number(d.lat);
        const lng = Number(d.lng);
        if (Number.isFinite(lat) && Number.isFinite(lng)) {
          setPlace({ lat, lng, city: d.city || DEFAULT_PLACE.city });
          setPlaceFrom('profile');
        } else if (d.city) {
          const c = CITIES.find((x) => x.city === d.city);
          if (c) {
            setPlace(c);
            setPlaceFrom('profile');
          }
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  // কম্পাস — নতুন মান এলে আগেরটার সাথে মিশিয়ে নিই, নইলে কাঁটা কাঁপতে থাকে
  function take(raw) {
    if (raw == null || Number.isNaN(raw)) return;
    gotRef.current = true;
    const h = norm360(raw + screenAngle());
    const prev = lastRef.current;
    const next = prev == null ? h : norm360(prev + turnBy(prev, h) * 0.3);
    if (prev == null) contRef.current = next;
    else contRef.current += turnBy(prev, next);
    lastRef.current = next;
    setHeading(next);
    setRotation(contRef.current);
    setSensor('on');
  }

  function listen() {
    const onAbs = (e) => {
      if (e.alpha != null) take(360 - e.alpha);
    };
    const onRel = (e) => {
      // আইফোন: সরাসরি উত্তর থেকে কত ডিগ্রি
      if (typeof e.webkitCompassHeading === 'number') take(e.webkitCompassHeading);
      else if (e.absolute && e.alpha != null) take(360 - e.alpha);
    };
    const absName = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : null;
    if (absName) window.addEventListener(absName, onAbs);
    else window.addEventListener('deviceorientation', onRel);
    stopRef.current = () => {
      if (absName) window.removeEventListener(absName, onAbs);
      else window.removeEventListener('deviceorientation', onRel);
    };
  }

  // কয়েক সেকেন্ডে কোনো মান না এলে ধরে নিই ফোনে কম্পাস নেই (যেমন কম্পিউটার)
  function giveUpLater() {
    window.setTimeout(() => {
      if (!gotRef.current) setSensor('none');
    }, 3000);
  }

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    if (typeof window.DeviceOrientationEvent === 'undefined') {
      setSensor('none');
      return undefined;
    }
    // শোনা শুরু এখনই। অ্যান্ড্রয়েডে মান সাথে সাথে আসে। আইফোনে আসে কেবল
    // "কম্পাস চালু করুন" চাপার পরে — তাই requestPermission থাকলে বোতামটা
    // দেখাই, প্রথম মান এলেই সেটা সরে যায়। (নতুন Chrome-এও requestPermission
    // আছে, কিন্তু সেখানে না চাপলেও মান আসে।)
    listen();
    if (typeof window.DeviceOrientationEvent.requestPermission === 'function') setSensor('ask');
    else giveUpLater();
    return () => {
      if (stopRef.current) stopRef.current();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function askPermission() {
    try {
      const s = await window.DeviceOrientationEvent.requestPermission();
      if (s === 'granted') {
        // অনুমতির পরে নতুন করে শুনি — কিছু ব্রাউজারে আগের শোনায় মান আসে না
        if (stopRef.current) stopRef.current();
        listen();
        giveUpLater();
      } else {
        setSensor('denied');
      }
    } catch (err) {
      setSensor('denied');
    }
  }

  function locate() {
    if (!navigator.geolocation) {
      setGpsMsg('এই ব্রাউজারে জায়গা জানা যায় না');
      return;
    }
    setGpsBusy(true);
    setGpsMsg('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPlace({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          city: 'আপনার এখনকার জায়গা',
        });
        setPlaceFrom('gps');
        setGpsBusy(false);
      },
      () => {
        setGpsBusy(false);
        setGpsMsg('জায়গাটা পাওয়া গেল না — লোকেশন চালু করে আবার চেষ্টা করুন, নইলে শহরের হিসাবই চলবে');
      },
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 10 * 60 * 1000 }
    );
  }

  const qibla = qiblaBearing(place.lat, place.lng);
  const km = Math.round(distanceKm(place.lat, place.lng) / 10) * 10;
  const live = sensor === 'on' && heading != null;
  const diff = live ? turnBy(heading, qibla) : null;
  const aligned = live && Math.abs(diff) <= ALIGNED;

  // ঠিক দিকে এলে একবার কাঁপে; সরে গেলে আবার কাঁপার জন্য তৈরি
  useEffect(() => {
    if (aligned && !buzzedRef.current) {
      buzzedRef.current = true;
      try {
        if (navigator.vibrate) navigator.vibrate(60);
      } catch (err) {
        // কাঁপানো না গেলেও চলবে
      }
    } else if (!aligned && live && Math.abs(diff) > ALIGNED * 3) {
      buzzedRef.current = false;
    }
  }, [aligned, live, diff]);

  let status;
  if (live) {
    if (aligned) status = <b className="qb-ok">ঠিক কিবলার দিকে</b>;
    else if (diff > 0) status = <b>ডানে ঘুরুন — {bnNum(Math.round(diff))}°</b>;
    else status = <b>বামে ঘুরুন — {bnNum(Math.round(-diff))}°</b>;
  }

  return (
    <main className="shell">
      <PageHead
        title="কিবলা"
        sub="নামাজে কোন দিকে দাঁড়াবেন"
        right={
          <Link href="/" className="icon-btn" aria-label="নামাজের খাতায় ফিরুন">
            <ChevronIcon dir="left" />
          </Link>
        }
      />

      <section className="card qb-card-box">
        <Dial rotation={live ? rotation : 0} qibla={qibla} aligned={aligned} live={live} />

        <div className="qb-status" aria-live="polite">
          {status || (
            <b>
              উত্তর থেকে {bnNum(Math.round(qibla))}° — {directionText(qibla, bnNum)}
            </b>
          )}
          <small>
            {live
              ? 'ফোনটা সমতলে রাখুন; উপরের কাঁটায় কাবার চিহ্ন এলে সেদিকেই কিবলা'
              : `কাবার চিহ্নটা যেদিকে, সেদিকেই কিবলা — চাকার "উ" উত্তর দিক`}
          </small>
        </div>

        {sensor === 'ask' ? (
          <button type="button" className="btn primary wide" onClick={askPermission}>
            <CompassIcon /> কম্পাস চালু করুন
          </button>
        ) : null}
        {sensor === 'denied' ? (
          <p className="qb-note">কম্পাসের অনুমতি পাওয়া যায়নি। ব্রাউজারের সেটিংসে Motion &amp; Orientation চালু করে আবার খুলুন।</p>
        ) : null}
        {sensor === 'none' ? (
          <p className="qb-note">
            এই ডিভাইসে কম্পাস পাওয়া গেল না (কম্পিউটারে থাকে না)। উপরের দিকটা মেনে নিন:
            বাংলাদেশ থেকে কিবলা প্রায় পশ্চিমে, একটু উত্তর ঘেঁষে — সূর্য যেদিকে ডোবে তার সামান্য ডানে।
          </p>
        ) : null}
      </section>

      <section className="card qb-place">
        <div className="qb-place-row">
          <span>
            <small>জায়গা</small>
            <b>{place.city}</b>
          </span>
          <span>
            <small>কিবলা</small>
            <b>{bnNum(Math.round(qibla))}°</b>
          </span>
          <span>
            <small>মক্কা</small>
            <b>~{bnNum(km)} কিমি</b>
          </span>
        </div>
        <button type="button" className="btn wide" onClick={locate} disabled={gpsBusy}>
          {gpsBusy ? 'জায়গা খোঁজা হচ্ছে…' : placeFrom === 'gps' ? 'আবার জায়গা নিন' : 'ফোনের লোকেশন দিয়ে আরও ঠিক করুন'}
        </button>
        {gpsMsg ? <p className="qb-note">{gpsMsg}</p> : null}
        <p className="qb-note">
          {placeFrom === 'gps'
            ? 'এখনকার জায়গা ধরে হিসাব — এটা কোথাও জমা হয় না।'
            : placeFrom === 'profile'
              ? 'সেটিংসে বাছা শহর ধরে হিসাব। শহরের ভেতরে দিক প্রায় একই থাকে।'
              : 'শহর বাছা নেই, তাই ঢাকা ধরে হিসাব — সেটিংসে শহর বেছে নিন।'}
        </p>
      </section>

      <section className="card qb-tips">
        <b>কম্পাস ঠিক রাখতে</b>
        <ul>
          <li>ফোনটা হাতের তালুতে সমতলে রাখুন।</li>
          <li>চুম্বক, স্পিকার, লোহার আলমারি বা গাড়ির ভেতর থেকে একটু দূরে দাঁড়ান।</li>
          <li>দিক উল্টোপাল্টা দেখালে ফোনটা বাতাসে ইংরেজি ৮ এর মতো কয়েকবার ঘোরান — কম্পাস নিজেকে ঠিক করে নেয়।</li>
          <li>মসজিদ বা চেনা কিবলার সাথে একবার মিলিয়ে নিন।</li>
        </ul>
      </section>
    </main>
  );
}
