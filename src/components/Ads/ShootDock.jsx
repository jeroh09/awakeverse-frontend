// src/components/Ads/ShootDock.jsx
// The glass dock under the scene board (contract sections 2 and 8): how many scenes are approved,
// what is still to do (estimate.blockers, in the server's own words), what filming costs, and
// Shoot. Credits are only filled in by GET …/estimate, so it is asked again whenever what will be
// filmed changes. Shoot asks once more before any credits are used. A 402 shows a top-up card;
// a 409 not_ready shows the blockers the server sent. While the advert is filmed: how many scenes
// are done, that the page can be left, and Stop (what was filmed is kept and paid for; the rest
// is given back). Once filmed (U6): every scene filmed, the new takes left (free), "Go to the
// finish", and while a new take is made, Stop (the take before is kept and it isn't counted).
// The job's own words (job.message, 17 Dec: "Filming scene 2 (2 of 3)", "Adding the finishing
// touches, about 4 minutes left", "Putting the film together") are shown as they are, on each poll.

import React, { useEffect, useState } from 'react';
import { adsCancelJob, adsCreditsBlocked, adsError, adsEstimate, adsShoot } from './adsApi';
import { filmed as isFilmed } from './adsStages';
import { running } from './SceneParts';

export default function ShootDock({ ad, setAd, onFinish = () => {} }) {
  const scenes = ad.scenes || [];
  const est = ad.estimate || {};
  const job = ad.job;
  const shooting = ad.stage === 'shooting' || (running(ad) && job.kind === 'shoot');
  const wasFilmed = isFilmed(ad) && !shooting;
  const retaking = running(ad) && job.kind === 'reshoot';
  const finishing = running(ad) && job.kind === 'finish';
  const jobSays = running(ad) && job.message ? String(job.message).trim() : null;
  const [credits, setCredits] = useState(null);   // null: being asked; undefined: not known
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [short, setShort] = useState(null);     // a 402: not enough credits
  const [blockers, setBlockers] = useState(null);  // a 409 not_ready: what the server says is left

  // Ask for the price again when what will be filmed changes.
  const adId = ad.id;
  const hasScenes = scenes.length > 0 && !isFilmed(ad);
  const priceKey = `${est.shoot_seconds || 0}:${est.calls || 0}`;
  useEffect(() => {
    let live = true;
    setCredits(null);
    if (!hasScenes) return undefined;
    adsEstimate(adId)
      .then((r) => { if (live) setCredits(r && r.estimate && r.estimate.credits != null ? r.estimate.credits : undefined); })
      .catch(() => { if (live) setCredits(undefined); });
    return () => { live = false; };
  }, [adId, hasScenes, priceKey]);

  const approved = scenes.filter((sc) => sc.approved).length;
  const left = (est.blockers || []);
  const ready = !!est.can_shoot;
  const done = scenes.filter((sc) => sc.clip && sc.clip.status === 'ready').length;
  const stopping = shooting && /stopping/i.test((job && job.message) || '');

  const shoot = async () => {
    setBusy(true); setError(null); setShort(null); setBlockers(null);
    try {
      const r = await adsShoot(ad.id);
      setAsking(false);
      if (r && r.ad) setAd(r.ad);
    } catch (e) {
      setAsking(false);
      const c = adsCreditsBlocked(e);
      const body = (e && e.response && e.response.data) || {};
      if (c.blocked) setShort(c);
      else if (body.code === 'not_ready' && Array.isArray(body.blockers)) setBlockers(body.blockers);
      else setError(adsError(e, 'Filming couldn’t be started. Nothing was charged. Please try again.'));
    } finally {
      setBusy(false);
    }
  };
  const stop = async () => {
    setBusy(true); setError(null);
    try {
      const r = await adsCancelJob(ad.id);
      if (r && r.ad) setAd(r.ad);
    } catch (e) {
      setError(adsError(e, 'That couldn’t be stopped. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  if (!scenes.length) return null;
  if (wasFilmed) {
    return (
      <div className="ads-sb-dockwrap">
        {error && <div className="ads-alert" role="alert">{error}</div>}
        <div className="ads-sb-dock is-shooting">
          <div className="ads-sb-meter">
            <b>{scenes.filter((sc) => sc.clip && sc.clip.status === 'ready').length} <small>of {scenes.length} filmed</small></b>
            <span className="ads-sb-segs" aria-hidden="true">
              {scenes.map((sc) => <i key={sc.n} className={sc.clip && sc.clip.status === 'filming' ? 'is-now' : sc.clip && sc.clip.status === 'ready' ? 'is-ok' : undefined} />)}
            </span>
            <span className="ads-sb-block is-calm">
              {jobSays ? `${jobSays}${retaking ? ' · You can leave this page.' : ''}`
                : retaking ? 'Making a new take. You can leave this page.' : finishing ? 'Putting the advert together…'
                  : `Filmed${ad.film_seconds_made ? ` · ${ad.film_seconds_made} s` : ''}`}
            </span>
          </div>
          <div className="ads-sb-cost">
            <b className="is-aqua">{ad.reshoots_left || 0}<small>new take{ad.reshoots_left === 1 ? '' : 's'} left</small></b>
            <span>Free</span>
          </div>
          {retaking ? (
            <button type="button" className="ads-button ads-sb-go" onClick={stop} disabled={busy}>Stop the new take</button>
          ) : (
            <button type="button" className="ads-button is-go ads-sb-go" onClick={onFinish}>Go to the finish →</button>
          )}
        </div>
      </div>
    );
  }
  const segs = scenes.map((sc) => {
    if (shooting) return sc.clip && sc.clip.status === 'ready' ? 'ok' : sc.clip && sc.clip.status === 'filming' ? 'now' : '';
    return sc.approved ? 'ok' : sc.picture && sc.picture.status === 'drawing' ? 'now' : '';
  });
  const price = credits == null
    ? (credits === undefined ? 'Credits shown before filming' : 'Working out the credits…')
    : `${Number(credits).toLocaleString()}`;

  return (
    <div className="ads-sb-dockwrap">
      {short && (
        <div className="ads-sb-short" role="alert">
          <b>{short.title}</b>
          <span>{short.message}</span>
          {short.shortBy ? <span className="ads-dim">You need {Number(short.shortBy).toLocaleString()} more.</span> : null}
          <div className="ads-line">
            <a className="ads-button is-go is-sm" href="/billing">Top up credits</a>
            <button type="button" className="ads-link" onClick={() => setShort(null)}>Not now</button>
          </div>
        </div>
      )}
      {blockers && (
        <div className="ads-alert" role="alert">
          Not everything is ready to film yet:
          <ul className="ads-sb-list">{blockers.map((b) => <li key={b}>{b}</li>)}</ul>
        </div>
      )}
      {error && <div className="ads-alert" role="alert">{error}</div>}
      <div className={`ads-sb-dock${shooting ? ' is-shooting' : ''}`}>
        <div className="ads-sb-meter">
          {shooting
            ? <b>{done} <small>of {scenes.length} filmed</small></b>
            : <b>{approved} <small>of {scenes.length} approved</small></b>}
          <span className="ads-sb-segs" aria-hidden="true">{segs.map((s, i) => <i key={i} className={s ? `is-${s}` : undefined} />)}</span>
          {shooting
            ? <span className="ads-sb-block is-calm">{stopping ? 'Stopping after the clip being filmed now.' : jobSays ? `${jobSays} · You can leave this page.` : 'You can leave this page. It keeps going.'}</span>
            : <span className={`ads-sb-block${ready ? ' is-calm' : ''}`}>{ready ? 'Ready to shoot' : (left[0] || 'Approve every picture first')}
              {!ready && left.length > 1 ? <em> · and {left.length - 1} more</em> : null}</span>}
        </div>
        {!shooting && (
          <div className="ads-sb-cost">
            <b>{price}{credits != null && <small>credits</small>}</b>
            <span>{est.shoot_seconds ? `${est.shoot_seconds} s filmed` : ''}{est.end_card_seconds ? ` · ${est.end_card_seconds} s end card` : ''}</span>
          </div>
        )}
        {shooting ? (
          <button type="button" className="ads-button ads-sb-go" onClick={stop} disabled={busy || stopping}>
            {stopping ? 'Stopping…' : 'Stop filming'}
          </button>
        ) : asking ? (
          <div className="ads-sb-ask" role="group" aria-label="Shoot the advert?">
            <span>{credits ? `Filming uses up to ${Number(credits).toLocaleString()} credits. Only what is filmed is charged.` : 'Only what is filmed is charged.'}</span>
            <div className="ads-line">
              <button type="button" className="ads-button is-go" onClick={shoot} disabled={busy}>{busy ? 'Starting…' : 'Shoot now'}</button>
              <button type="button" className="ads-button" onClick={() => setAsking(false)} disabled={busy}>Not yet</button>
            </div>
          </div>
        ) : (
          <button type="button" className="ads-button is-go ads-sb-go" disabled={!ready || busy}
                  onClick={() => { setError(null); setBlockers(null); setShort(null); setAsking(true); }}>
            Shoot the advert
          </button>
        )}
      </div>
    </div>
  );
}
