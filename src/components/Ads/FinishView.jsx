// src/components/Ads/FinishView.jsx
// The Finish place of a filmed advert (contract section 10), with the assistant beside it: the
// end card on a phone frame, its choices, the package, and the downloads. Finishing is free and
// can be run again at will; it starts by itself after a film or a new take. Every choice is saved
// at once (shown at once, put back if the server says no); once the advert has been finished,
// a change makes it out of date (finish_stale), and the dock offers Finish again.
//   End card: Soft hold · Brand slate · Lower third; the brand colour (the server picks the ink);
//   the name (and whether it shows), offer, call to action, website; the advert's own logo.
//   Captions of the spoken lines, and the AI label (file tag only, small print, corner mark).
//   Package: the advert (always), the 6 s cut, the other shape (nothing is filmed again).
//   Downloads: each version made, saved under its own file name (adsSaveFile opens save_url).
// "Scenes and new takes" goes back to the board.

import React, { useState } from 'react';
import {
  adsCancelJob, adsDeleteLogo, adsError, adsRunFinish, adsSaveFile, adsSaveFinish, adsSaveLogo, adsSavePackage,
} from './adsApi';
import { AI_LABELS, END_CARDS } from './BrandKitPage';
import { KitColour, KitLogo, KitSwitch, KitText } from './KitParts';
import { running } from './SceneParts';
import useAdChange from './useAdChange';

const STYLE_SHORT = { hold: 'Soft hold', slate: 'Brand slate', lower_third: 'Lower third' };
const AI_SHORT = { none: 'File tag only', inline: 'Small print', mark: 'Corner mark' };
const otherShape = (ratio) => (ratio === '9:16' ? { label: 'Landscape 16:9', ratio: '16:9' } : { label: 'Vertical 9:16', ratio: '9:16' });

// The versions to download, in order, with what each is.
export function versionsOf(ad) {
  const o = ad.outputs || {};
  const pk = ad.package || {};
  const other = otherShape(ad.ratio);
  return [
    { key: 'advert', label: 'The advert', says: `${ad.ratio || '9:16'}, with the end card${ad.finish && ad.finish.captions ? ' and captions' : ''}`, url: o.advert_url, chosen: true },
    { key: 'cut_6s', label: 'The 6 s cut', says: 'The best moment and a short end card, for stories', url: o.cut_6s_url, chosen: !!pk.cut_6s },
    { key: 'other_shape', label: other.label, says: 'The same advert in the other shape', url: o.other_shape_url, chosen: !!pk.other_shape },
    { key: 'film', label: 'The advert alone', says: 'As shot: no end card or captions', url: o.film_url, chosen: true },
  ];
}

// A choice of a few, side by side, with a line under it about the one chosen.
function Seg({ label, options, value, onChange, says }) {
  return (
    <div className="ads-fn-segwrap">
      <div className="ads-fn-seg" role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <button key={o.value} type="button" role="radio" aria-checked={value === o.value}
                  className={value === o.value ? 'is-on' : ''} onClick={() => { if (value !== o.value) onChange(o.value); }}>{o.label}</button>
        ))}
      </div>
      {says && <small className="ads-bk-small">{says}</small>}
    </div>
  );
}

// The end card on a phone frame (or the frame of the advert's shape), as it will look; or the
// finished advert itself, playing.
export function FinishPreview({ ad, play = false }) {
  const f = ad.finish || {};
  const b = f.brand || {};
  const scenes = ad.scenes || [];
  const last = scenes[scenes.length - 1];
  const still = (last && last.picture && (last.picture.url || last.picture.small_url)) || (ad.outputs && ad.outputs.thumbnail_url) || null;
  const line = (scenes.find((sc) => sc.line && sc.line.text) || {}).line;
  const style = f.end_card || 'hold';
  const [broken, setBroken] = useState(false);
  const shape = String(ad.ratio || '9:16').replace(':', 'x');
  const initials = (b.name || ad.title || '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  const advert = ad.outputs && ad.outputs.advert_url;
  if (play && advert && !broken) {
    return (
      <div className={`ads-fn-frame is-${shape} is-playing`}>
        <video src={advert} poster={(ad.outputs && ad.outputs.thumbnail_url) || undefined} controls playsInline
               aria-label="The finished advert" onError={() => setBroken(true)} />
      </div>
    );
  }
  const card = { '--fn-bg': f.brand_color || '#1F3A2E', '--fn-ink': f.ink || '#FFFFFF' };
  return (
    <div className={`ads-fn-frame is-${shape} is-${style}`} style={card} role="img"
         aria-label={`The end card: ${STYLE_SHORT[style] || style}${b.name && f.show_name !== false ? `, ${b.name}` : ''}`}>
      {style !== 'slate' && (still ? <img src={still} alt="" className="ads-fn-still" /> : <span className="ads-fn-blank" />)}
      {f.captions && line && style !== 'slate' && <span className="ads-fn-cap">{line.text}</span>}
      <div className={`ads-fn-card is-${style}`}>
        {f.logo_url ? <img src={f.logo_url} alt="" className="ads-fn-logo" /> : (style !== 'lower_third' && initials ? <span className="ads-fn-mono">{initials}</span> : null)}
        {f.show_name !== false && b.name && <b>{b.name}</b>}
        {b.offer && <small>{b.offer}</small>}
        {b.cta && <i>{b.cta}</i>}
        {b.url && <small className="ads-fn-url">{b.url}</small>}
        {f.ai_label === 'inline' && <small className="ads-fn-ai">Made with AI</small>}
      </div>
      {f.ai_label === 'mark' && <span className="ads-fn-mark">AI</span>}
    </div>
  );
}

function FinishDock({ ad, setAd, onBoard }) {
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const job = ad.job || {};
  const finishing = ad.stage === 'finishing' || (running(ad) && job.kind === 'finish');
  const other = running(ad) && job.kind !== 'finish';
  const made = !!(ad.outputs && ad.outputs.advert_url);
  const missing = ad.stage === 'finished' ? versionsOf(ad).filter((v) => v.chosen && !v.url && v.key !== 'film') : [];
  const call = async (fn, fallback) => {
    setBusy(true); setError(null);
    try { const r = await fn(); if (r && r.ad) setAd(r.ad); } catch (e) { setError(adsError(e, fallback)); } finally { setBusy(false); }
  };
  let title; let says; let warn = false;
  const jobSays = running(ad) && job.message ? String(job.message).trim() : null;   // the server's own words (17 Dec)
  if (finishing) { title = 'Finishing…'; says = jobSays || 'Adding the end card, captions and versions.'; }
  else if (other) { title = 'Wait a moment'; says = jobSays ? `${jobSays}. The advert is finished again by itself after it.` : 'A new take is being made. The advert is finished again by itself after it.'; }
  else if (!made) { title = 'Ready to finish'; says = 'Adds the end card, captions and versions. Free.'; }
  else if (ad.finish_stale) { title = 'Changes to bring in'; says = 'Finish again to bring in your latest choices. Free.'; warn = true; }
  else if (missing.length) { title = 'Finished, nearly'; says = job.message || `${missing.map((v) => v.label).join(' and ')} couldn’t be made this time. Finish again to try.`; warn = true; }
  else { title = 'Finished'; says = 'Every version you chose is ready to download.'; }
  return (
    <div className="ads-sb-dockwrap">
      {error && <div className="ads-alert" role="alert">{error}</div>}
      <div className={`ads-sb-dock ads-fn-dock${finishing ? ' is-busy' : ''}`}>
        <div className="ads-sb-meter">
          <b>{finishing && <i className="ads-sb-spin" aria-hidden="true" />}{title}</b>
          <span className={`ads-sb-block${warn ? '' : ' is-calm'}`}>{says}</span>
        </div>
        <button type="button" className="ads-link" onClick={onBoard}>Scenes and new takes</button>
        {finishing ? (
          <button type="button" className="ads-button ads-sb-go" onClick={() => call(() => adsCancelJob(ad.id), 'That couldn’t be stopped. Please try again.')} disabled={busy}>
            Stop finishing
          </button>
        ) : (
          <button type="button" className={`ads-button ads-sb-go${!made || ad.finish_stale || missing.length ? ' is-go' : ''}`} disabled={busy || other}
                  onClick={() => call(() => adsRunFinish(ad.id), 'Finishing couldn’t be started. Please try again.')}>
            {busy ? 'Starting…' : made ? 'Finish again' : 'Finish the advert'}
          </button>
        )}
      </div>
    </div>
  );
}

export default function FinishView({ ad, setAd, onBoard = () => {} }) {
  const [watch, setWatch] = useState(false);
  const { busy, notes, run } = useAdChange(setAd);
  const [saving, setSaving] = useState(null);   // the version being fetched for saving
  const [saveNote, setSaveNote] = useState(null);
  const f = ad.finish || {};
  const b = f.brand || {};
  const pk = ad.package || {};
  const made = !!(ad.outputs && ad.outputs.advert_url);
  const other = otherShape(ad.ratio);

  // Shown at once, then saved; put back if the server says no.
  const save = (choices) => {
    const before = ad;
    const merged = { ...f, ...choices, ...(choices.brand ? { brand: { ...b, ...choices.brand } } : {}) };
    setAd({ ...ad, finish: merged });
    return run('finish', () => adsSaveFinish(ad.id, choices), 'That change couldn’t be saved. Please try again.')
      .then((ok) => { if (!ok) setAd(before); return ok; });
  };
  const savePack = (choices) => {
    const before = ad;
    setAd({ ...ad, package: { ...pk, ...choices } });
    return run('package', () => adsSavePackage(ad.id, choices), 'That couldn’t be saved. Please try again.')
      .then((ok) => { if (!ok) setAd(before); return ok; });
  };
  const download = async (v) => {
    setSaving(v.key); setSaveNote(null);
    try { await adsSaveFile(ad.id, v.key); } catch (e) { setSaveNote(adsError(e, 'That file couldn’t be fetched. Please try again.')); } finally { setSaving(null); }
  };
  const note = notes.finish || notes.package || notes.logo;

  return (
    <div className="ads-fn">
      <div className="ads-sb-head">
        <h2>Finish</h2>
        <span className="ads-dim">End card, captions and versions. Free.</span>
      </div>
      {note && <div className="ads-alert" role="alert">{note}</div>}
      <div className="ads-fn-grid">
        <div className="ads-fn-left">
          {made && (
            <div className="ads-sb-pick" role="group" aria-label="Show">
              <button type="button" aria-pressed={!watch} onClick={() => setWatch(false)}>The end card</button>
              <button type="button" aria-pressed={watch} onClick={() => setWatch(true)}>The advert</button>
            </div>
          )}
          <FinishPreview ad={ad} play={watch} />
          {watch && ad.finish_stale && <small className="ads-bk-small">This is the advert from before your latest changes.</small>}
        </div>

        <div className="ads-fn-opts">
          <div className="ads-fn-opt tone-tang">
            <h3>End card</h3>
            <Seg label="End card style" value={f.end_card || 'hold'} onChange={(v) => save({ end_card: v })}
                 options={END_CARDS.map((o) => ({ value: o.value, label: STYLE_SHORT[o.value] || o.label }))}
                 says={(END_CARDS.find((o) => o.value === (f.end_card || 'hold')) || {}).text} />
            <KitColour label="Brand colour" value={f.brand_color} onSave={(c) => save({ brand_color: c })}
                       note="The writing on it is picked to stay easy to read." />
            <div className="ads-fn-fields">
              <KitText label="Name" value={b.name} maxLength={40} placeholder="e.g. SOLVARI" onSave={(name) => save({ brand: { name } })} />
              <KitText label="Offer" value={b.offer} maxLength={80} placeholder="e.g. 2 for 1 on Sundays" onSave={(offer) => save({ brand: { offer } })} />
              <KitText label="Call to action" value={b.cta} maxLength={30} placeholder="e.g. Shop now" onSave={(cta) => save({ brand: { cta } })} />
              <KitText label="Website or handle" value={b.url} maxLength={60} placeholder="e.g. yourbrand.com" onSave={(url) => save({ brand: { url } })} />
            </div>
            <KitSwitch label="Show the name on the end card" checked={f.show_name !== false} onChange={(v) => save({ show_name: v })} />
            <div className="ads-fn-logo">
              <span className="ads-bk-label">This advert’s logo</span>
              <KitLogo logo={f.logo_url ? { url: f.logo_url } : null} onUseColour={(c) => save({ brand_color: c })}
                       onUpload={(file) => run('logo', () => adsSaveLogo(ad.id, file), 'The logo couldn’t be saved. Please try again.')}
                       onRemove={() => run('logo', () => adsDeleteLogo(ad.id), 'The logo couldn’t be removed. Please try again.')} />
            </div>
          </div>

          <div className="ads-fn-opt tone-pink">
            <h3>Captions and AI label</h3>
            <KitSwitch label="Captions of the spoken lines" checked={!!f.captions} onChange={(v) => save({ captions: v })} />
            <Seg label="AI label" value={f.ai_label || 'none'} onChange={(v) => save({ ai_label: v })}
                 options={AI_LABELS.map((o) => ({ value: o.value, label: AI_SHORT[o.value] || o.label }))}
                 says={(AI_LABELS.find((o) => o.value === (f.ai_label || 'none')) || {}).text} />
          </div>

          <div className="ads-fn-opt tone-aqua">
            <h3>Package</h3>
            <div className="ads-fn-pk">
              <div className="ads-fn-pkc is-on">
                <b>The advert · {ad.ratio || '9:16'}</b><span>Reels, TikTok, Shorts</span><em className="ads-tag tone-tang">Included</em>
              </div>
              <button type="button" className={`ads-fn-pkc${pk.cut_6s ? ' is-on' : ''}`} aria-pressed={!!pk.cut_6s}
                      onClick={() => savePack({ cut_6s: !pk.cut_6s })} disabled={busy === 'package'}>
                <b>6 s cut</b><span>The best moment, then a short end card</span><em className={`ads-tag${pk.cut_6s ? ' tone-tang' : ''}`}>{pk.cut_6s ? 'Free · on' : 'Free · off'}</em>
              </button>
              <button type="button" className={`ads-fn-pkc${pk.other_shape ? ' is-on' : ''}`} aria-pressed={!!pk.other_shape}
                      onClick={() => savePack({ other_shape: !pk.other_shape })} disabled={busy === 'package'}>
                <b>{other.label}</b><span>The same advert, other shape.</span>
                <em className={`ads-tag${pk.other_shape ? ' tone-tang' : ''}`}>{pk.other_shape ? 'Free · on' : 'Free · off'}</em>
              </button>
            </div>
          </div>

          <div className="ads-fn-opt tone-ultra">
            <h3>Downloads</h3>
            {made && ad.finish_stale && <small className="ads-bk-small">These are from before your latest changes. Finish again to bring them in.</small>}
            <div className="ads-fn-dl">
              {versionsOf(ad).map((v) => (
                <div key={v.key} className={`ads-fn-dlrow${v.url ? '' : ' is-off'}`}>
                  <span><b>{v.label}</b><small>{v.says}</small></span>
                  {v.url
                    ? <button type="button" className="ads-button is-sm" onClick={() => download(v)} disabled={saving != null}
                              aria-label={`Download ${v.label}`}>{saving === v.key ? 'Getting it…' : 'Download'}</button>
                    : <small className="ads-dim">{!v.chosen ? 'Not chosen' : 'Not made yet'}</small>}
                </div>
              ))}
            </div>
            {saveNote && <div className="ads-alert" role="alert">{saveNote}</div>}
          </div>
        </div>
      </div>
      <FinishDock ad={ad} setAd={setAd} onBoard={onBoard} />
    </div>
  );
}
