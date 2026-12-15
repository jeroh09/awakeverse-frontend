// src/components/Ads/IdeaBrief.jsx
// The idea door, step 1: the brief. Layout (owner, 15 Dec): the describe box, then the essentials
// beside Length and frame, then More details folded. Copied from the old Ad setup's brief (AdSetup.jsx, which goes):
// "Describe it in your own words" fills the empty fields, length and frame, what kind of thing it
// is, the three essentials (what, who for, the one thing to remember), and More details (brand,
// offer, call to action, website, tone, cast, must say, must not say, where it runs, with any
// notice for those places). Every field saves when you leave it; a field being typed in is never
// overwritten by an answer from the server or the chat.

import React, { useEffect, useRef, useState } from 'react';
import { adsBriefAssist, adsPatch, adsSaveBrief } from './adsApi';

export const KINDS = [
  ['product', 'Product'], ['service', 'Service'], ['place', 'Place'], ['event', 'Event'],
  ['app', 'App'], ['cause', 'Cause'], ['brand', 'Brand'], ['other', 'Other'],
];
export const MARKETS = [
  ['UK', 'UK'], ['EU', 'EU'], ['US', 'US'], ['US-NY', 'New York'], ['US-CA', 'California'],
  ['CA', 'Canada'], ['AU', 'Australia'], ['NG', 'Nigeria'], ['GH', 'Ghana'], ['KE', 'Kenya'],
  ['ZA', 'South Africa'], ['IN', 'India'], ['OTHER', 'Elsewhere'],
];
export const FIELD_LABEL = { what: 'what you’re advertising', audience: 'who it’s for', one_thing: 'the one thing to remember' };
// [key, label, placeholder, multiline, maxLength]
const ESSENTIALS = [
  ['what', 'What are you advertising?', 'e.g. lightweight running shoes', false, 300],
  ['audience', 'Who is it for?', 'e.g. people starting to run', false, 200],
  ['one_thing', 'The one thing to remember', 'e.g. so light you forget you’re wearing them', false, 160],
];
const DETAILS = [
  ['name', 'Brand or name', 'your brand or product name', false, 80],
  ['offer', 'Offer', 'e.g. 20% off this week, or free delivery', false, 160],
  ['cta', 'Call to action', 'on the end card, e.g. Shop now, Book today', false, 80],
  ['url', 'Website or handle', 'on the end card, e.g. yourbrand.com or @yourbrand', false, 120],
  ['tone', 'Tone', 'e.g. warm and funny', false, 80],
  ['cast', 'Who appears, and where it is set', 'e.g. two friends on a morning run in a city park at sunrise. No real people.', true, 300],
];
const LISTS = [['must_say', 'Must say', 'one per line, e.g. Free returns'], ['must_not_say', 'Must not say', 'one per line, e.g. cheap']];
const LIST_FIELDS = ['must_say', 'must_not_say'];
const DETAIL_KEYS = ['name', 'offer', 'cta', 'url', 'tone', 'cast', 'must_say', 'must_not_say', 'markets'];
const LENGTH_SAYS = { 10: 'a single moment', 15: 'one short story', 20: 'a story with a turn', 30: 'room for two or three scenes', 45: 'a fuller story', 60: 'a short film' };

const NO_BRIEF = {};
export const hasValue = (v) => (Array.isArray(v) ? v.length > 0 : !!(v && String(v).trim()));
const toDraft = (b) => ({ ...b, must_say: (b.must_say || []).join('\n'), must_not_say: (b.must_not_say || []).join('\n') });
const valueOf = (key, raw) => (LIST_FIELDS.includes(key)
  ? String(raw || '').split('\n').map((x) => x.trim()).filter(Boolean) : String(raw == null ? '' : raw).trim());

export default function IdeaBrief({ ad, run, busy, lengths, ratios }) {
  const idea = ad.idea || {};
  const brief = idea.brief || NO_BRIEF;   // the same object until the server sends a new brief
  const missing = idea.missing || [];
  const locked = !!(ad.locked || idea.locked);
  const waiting = !!busy;

  // the draft: the field being typed in keeps what the user typed
  const [draft, setDraft] = useState(() => toDraft(brief));
  const focused = useRef(null);
  useEffect(() => {
    setDraft((prev) => {
      const next = toDraft(brief);
      if (focused.current) next[focused.current] = prev[focused.current];
      return next;
    });
  }, [brief]);
  const saveField = (key) => {
    if (focused.current === key) focused.current = null;
    const value = valueOf(key, draft[key]);
    const before = brief[key] == null ? (Array.isArray(value) ? [] : '') : brief[key];
    if (JSON.stringify(before) === JSON.stringify(value)) return;
    run('save', () => adsSaveBrief(ad.id, { [key]: value }));
  };
  const saveNow = (patch) => run('save', () => adsSaveBrief(ad.id, patch));

  // describe → the empty fields are filled; the ones just filled flash
  const [describe, setDescribe] = useState('');
  const [flash, setFlash] = useState([]);
  const [moreOpen, setMoreOpen] = useState(() => DETAIL_KEYS.some((k) => hasValue(brief[k])));
  const assist = async () => {
    const said = describe.trim();
    if (!said) return;
    const before = { ...brief };
    const r = await run('assist', () => adsBriefAssist(ad.id, said));
    if (r && r.ad && r.ad.idea) {
      const after = r.ad.idea.brief || {};
      const filled = Object.keys(after).filter((k) => hasValue(after[k]) && !hasValue(before[k]));
      setFlash(filled);
      if (filled.some((k) => DETAIL_KEYS.includes(k))) setMoreOpen(true);
      setTimeout(() => setFlash([]), 1600);
    }
  };

  const field = ([key, label, ph, multi, max], needed) => {
    const Tag = multi ? 'textarea' : 'input';
    const need = needed && missing.includes(key);
    return (
      <div className={`ads-id-field${multi ? ' is-wide' : ''}`} key={key}>
        <label htmlFor={`ads-id-${key}`}>{label}
          {needed ? (need && <span className="ads-id-need"> · needed</span>) : <small> · optional</small>}</label>
        <Tag id={`ads-id-${key}`} className={`ads-id-input${need ? ' is-need' : ''}${flash.includes(key) ? ' is-flash' : ''}`}
             maxLength={max} placeholder={ph} {...(multi ? { rows: 2 } : { type: 'text' })}
             value={draft[key] || ''} onFocus={() => { focused.current = key; }}
             onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))} onBlur={() => saveField(key)} />
      </div>
    );
  };

  const lengthSays = LENGTH_SAYS[ad.length];
  return (
    <div className="ads-id-step">
      <div className="ads-id-ask">
        <h2>What are we advertising?</h2>
        <div className="ads-id-askbox">
          <label className="ads-bk-sr" htmlFor="ads-id-describe">Describe it in your own words</label>
          <textarea id="ads-id-describe" className="ads-id-input" rows={3} value={describe} disabled={busy === 'assist'}
                    placeholder="Describe it in a sentence or two, e.g. lightweight running shoes for people just starting out. 20% off this week."
                    onChange={(e) => setDescribe(e.target.value)} />
          <button type="button" className="ads-button is-go is-sm" onClick={assist} disabled={waiting || !describe.trim()}>
            {busy === 'assist' ? 'Reading…' : 'Fill the brief'}
          </button>
        </div>
        <small className="ads-dim">Fills empty fields only. Never invents prices or claims.</small>
        {(idea.questions || []).length > 0 && missing.length > 0 && (
          <ul className="ads-id-asks" aria-label="Still to answer">
            {idea.questions.map((q, i) => <li key={i}>{q}</li>)}
          </ul>
        )}
      </div>

      <div className="ads-id-two">
        <section className="ads-id-box">
          <div className="ads-id-boxh"><h2>The essentials</h2><small>{missing.length ? `${missing.length} needed` : 'Done'}</small></div>
          <div className="ads-id-field">
            <span className="ads-id-label">What kind of thing is it?</span>
            <div className="ads-id-pills" role="radiogroup" aria-label="What kind of thing it is">
              {KINDS.map(([k, label]) => (
                <button key={k} type="button" role="radio" aria-checked={brief.kind === k}
                        className={`${brief.kind === k ? 'is-on' : ''}${flash.includes('kind') && brief.kind === k ? ' is-flash' : ''}`}
                        disabled={waiting} onClick={() => brief.kind !== k && saveNow({ kind: k })}>{label}</button>
              ))}
            </div>
          </div>
          {ESSENTIALS.map((f) => field(f, true))}
        </section>

        <section className="ads-id-box">
          <div className="ads-id-boxh"><h2>Length and frame</h2></div>
          <div className="ads-id-field">
            <span className="ads-id-label">Length</span>
            <div className="ads-id-lengths" role="radiogroup" aria-label="Length">
              {lengths.map((n) => (
                <button key={n} type="button" role="radio" aria-checked={ad.length === n} className={ad.length === n ? 'is-on' : ''}
                        disabled={locked || waiting} onClick={() => ad.length !== n && run('save', () => adsPatch(ad.id, { length: n }))}
                        title={locked ? 'Fixed once an idea is chosen' : undefined}>{n} s</button>
              ))}
            </div>
            {lengthSays && <small className="ads-dim">{ad.length} seconds: {lengthSays}.</small>}
          </div>
          <div className="ads-id-field">
            <span className="ads-id-label">Frame</span>
            <div className="ads-id-frames" role="radiogroup" aria-label="Frame">
              {ratios.map((r) => {
                const name = r === '9:16' ? 'Vertical 9:16' : r === '16:9' ? 'Wide 16:9' : r;
                const where = r === '9:16' ? 'Reels, TikTok, Shorts' : r === '16:9' ? 'YouTube, TV, web' : '';
                return (
                  <button key={r} type="button" role="radio" aria-checked={ad.ratio === r} aria-label={name}
                          className={`ads-id-frame${ad.ratio === r ? ' is-on' : ''}`} disabled={locked || waiting}
                          onClick={() => ad.ratio !== r && run('save', () => adsPatch(ad.id, { ratio: r }))}>
                    <i className={r === '16:9' ? 'is-wide' : 'is-tall'} aria-hidden="true" />
                    <span><b>{name}</b>{where && <small>{where}</small>}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <p className="ads-id-lock">{locked ? 'Fixed: an idea was chosen.' : 'Fixed once you choose an idea.'}</p>
        </section>
      </div>

      <div className={`ads-id-box ads-id-more${moreOpen ? ' is-open' : ''}`}>
        <button type="button" className="ads-id-moreh" onClick={() => setMoreOpen((o) => !o)} aria-expanded={moreOpen}>
          <b>More details</b><span>brand, offer, tone, cast, rules, where it runs</span>
          <i aria-hidden="true">{moreOpen ? '–' : '+'}</i>
        </button>
        {moreOpen && (
          <>
            <div className="ads-id-grid">
              {DETAILS.map((f) => field(f, false))}
              {LISTS.map(([key, label, ph]) => (
                <div className="ads-id-field" key={key}>
                  <label htmlFor={`ads-id-${key}`}>{label}<small> · optional</small></label>
                  <textarea id={`ads-id-${key}`} className={`ads-id-input${flash.includes(key) ? ' is-flash' : ''}`} rows={2} placeholder={ph}
                            value={draft[key] || ''} onFocus={() => { focused.current = key; }}
                            onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))} onBlur={() => saveField(key)} />
                </div>
              ))}
            </div>
            <div className="ads-id-field is-wide">
              <span className="ads-id-label">Where will it run?<small> · some places have rules for adverts</small></span>
              <div className="ads-id-pills" role="group" aria-label="Where it will run">
                {MARKETS.map(([k, label]) => {
                  const on = (brief.markets || []).includes(k);
                  return (
                    <button key={k} type="button" aria-pressed={on} className={on ? 'is-on' : ''} disabled={waiting}
                            onClick={() => saveNow({ markets: on ? (brief.markets || []).filter((m) => m !== k) : [...(brief.markets || []), k] })}>{label}</button>
                  );
                })}
              </div>
              {(idea.notices || []).map((n) => (
                <div className="ads-id-notice" key={n.code} role="note"><b>Before it runs:</b> {n.text}</div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
