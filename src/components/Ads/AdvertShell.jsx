// src/components/Ads/AdvertShell.jsx
// One open advert: its header (← Your adverts, the title, its length, frame and look, and its own
// four-step track) above the place it is in (talk, board or finish; adsStages.placeOf). Under the
// header, what the advert's job has to say: a failure (job.error) or a stop (job.message), since a
// studio advert's stage never says `failed` (backend question 1). An old advert (studio: false)
// opens to watch only.
// Talk: the picture and story doors (U2) and the idea door (U4), each with the assistant fixed on
// the right. The board (U5): the scenes to approve and Shoot, with the same assistant; a card's
// "Ask the assistant" starts a message about that scene. The finish (U7): FinishView, with the
// same assistant.
// Filmed (U6): the advert opens on the Finish place, and the board stays one step back (the
// track's Pictures and Shoot steps, or "Scenes and new takes") for the clips and new takes. A new
// take being made opens the board.
// The advert is kept fresh by useAd (polling while something is being made); every change answers
// with the whole advert, which replaces the one shown.
// While an advert is open, <body> carries the class `ads-advert-open` (ADVERT_OPEN_CLASS), so the
// app can hide what floats over the assistant, such as the help/support mail button (owner,
// 16 Dec: hidden on the advert pages as in Film mode, still shown on Your adverts, Start and Brand kit).

import React, { useEffect, useState } from 'react';
import AdBrand from './AdBrand';
import AssistantPanel from './AssistantPanel';
import DeleteAdSheet from './DeleteAdSheet';
import FinishView from './FinishView';
import IdeaTalk from './IdeaTalk';
import PictureTalk from './PictureTalk';
import SceneBoard from './SceneBoard';
import StoryTalk from './StoryTalk';
import { BOARD, DOOR_LABEL, FINISH, STEPS, TALK, jobTold, metaOf, placeOf, trackAt } from './adsStages';
import useAd from './useAd';
import useAdChat from './useAdChat';
import { WatchPanel } from './WatchOnly';

export function AdTrack({ ad, view = null, onOpen = null }) {
  const at = trackAt(ad);
  const place = placeOf(ad);
  const shown = view || place;
  const on = shown === FINISH ? 'fin' : shown === BOARD ? (at >= 3 ? 'shoot' : 'pics') : 'talk';
  // Once filmed, the board (Pictures, Shoot) and the finish can be opened from the track.
  const opens = (key) => !!onOpen && place === FINISH && ['pics', 'shoot', 'fin'].includes(key);
  return (
    <nav className="ads-track" aria-label="Where this advert is">
      {STEPS.map((s, i) => {
        const n = i + 1;
        const state = n < at ? 'done' : n === at ? 'now' : 'todo';
        const cls = `is-${state} tone-${s.tone}${s.key === on ? ' is-on' : ''}`;
        const inner = <><i />{state === 'done' ? '✓ ' : ''}{s.label}</>;
        if (opens(s.key)) {
          return (
            <button key={s.key} type="button" className={`${cls} ads-track-open`} aria-current={s.key === on ? 'step' : undefined}
                    onClick={() => onOpen(s.key === 'fin' ? FINISH : BOARD)}>{inner}</button>
          );
        }
        return (
          <span key={s.key} className={cls} title={state === 'todo' ? s.todo : undefined} aria-current={s.key === on ? 'step' : undefined}>
            {inner}
          </span>
        );
      })}
    </nav>
  );
}

const PLACE_WORDS = {
  talk: { idea: 'The idea door goes here: the brief, the look, three ideas and the script.',
    story: 'The story door goes here: your script on its page, and who speaks.',
    picture: 'The picture door goes here: your pictures and how to use them.' },
  board: 'The scene board goes here: every picture to approve, then the clips as they are shot.',
};

// Where the work and the assistant sit side by side (built so far: the talk of every door, and
// the scene board).
const hasTalk = (ad) => !!ad && ad.studio !== false && placeOf(ad) === TALK && ['picture', 'story', 'idea'].includes(ad.door);
const hasBoard = (ad) => !!ad && ad.studio !== false && placeOf(ad) === BOARD;
// A filmed advert shows the board when asked (view) or while a new take is being made.
const retaking = (ad) => !!(ad && ad.job && ad.job.kind === 'reshoot' && ['queued', 'processing'].includes(ad.job.status));
const finishShown = (ad) => !!ad && ad.studio !== false && placeOf(ad) === FINISH;
const boardShown = (ad, view) => hasBoard(ad) || (!!ad && ad.studio !== false && placeOf(ad) === FINISH && (view === BOARD || retaking(ad)));

export const ADVERT_OPEN_CLASS = 'ads-advert-open';

export default function AdvertShell({ id, onBack, onKit = () => {}, onDeleted = () => {} }) {
  const { ad, error, setAd, refresh } = useAd(id);
  useEffect(() => {
    document.body.classList.add(ADVERT_OPEN_CLASS);
    return () => document.body.classList.remove(ADVERT_OPEN_CLASS);
  }, []);
  const [view, setView] = useState(null);           // once filmed: BOARD or FINISH, as the user chose
  const chat = useAdChat(id, { onAd: setAd, enabled: hasTalk(ad) || boardShown(ad, view) || finishShown(ad) });
  const [planTold, setPlanTold] = useState([]);   // what planning said, shown on the board
  const [tab, setTab] = useState('chat');          // the assistant's tab
  const [about, setAbout] = useState(null);         // the scene the next message is about
  const [brandTold, setBrandTold] = useState([]);   // what copying a brand kit said
  const [deleting, setDeleting] = useState(false);  // asking "Delete this advert?"
  useEffect(() => { setPlanTold([]); setTab('chat'); setAbout(null); setView(null); setBrandTold([]); }, [id]);

  if (error && !ad) {
    return (
      <div className="ads-pagewrap">
        <button type="button" className="ads-back" onClick={onBack}>← Your adverts</button>
        <div className="ads-alert" role="alert">{error}
          <button type="button" className="ads-button is-sm" onClick={refresh}>Try again</button></div>
      </div>
    );
  }
  if (!ad) return <div className="ads-pagewrap"><p className="ads-dim">Opening the advert…</p></div>;

  // Back on the left, Delete advert on the right (it asks first: DeleteAdSheet).
  const top = (
    <div className="ads-adtop">
      <button type="button" className="ads-back" onClick={onBack}>← Your adverts</button>
      <button type="button" className="ads-link ads-adtop-del" onClick={() => setDeleting(true)}>Delete advert</button>
      {deleting && <DeleteAdSheet ad={ad} onClose={() => setDeleting(false)} onDeleted={onDeleted} />}
    </div>
  );

  if (ad.studio === false) {
    return (
      <div className="ads-pagewrap ads-advert">
        <div className="ads-adhead">
          {top}
          <div><h1>{ad.title || 'Old advert'}</h1></div>
        </div>
        <WatchPanel ad={ad} />
      </div>
    );
  }

  const place = placeOf(ad);
  const words = place === TALK ? PLACE_WORDS.talk[ad.door] : PLACE_WORDS[place];
  const told = jobTold(ad);
  const notesShown = (
    <>
      {told && (
        <div className={told.tone === 'warn' ? 'ads-alert' : 'ads-note'} role={told.tone === 'warn' ? 'alert' : 'status'}>
          {told.text}
        </div>
      )}
      {brandTold.length > 0 && (
        <div className="ads-note ads-br-told" role="status">
          <span>{brandTold.join(' ')}</span>
          <button type="button" className="ads-close" onClick={() => setBrandTold([])} aria-label="Close this note">×</button>
        </div>
      )}
      {planTold.length > 0 && place !== TALK && (
        <div className="ads-note" role="status">{planTold.join(' ')}</div>
      )}
    </>
  );
  const head = (
    <>
      <div className="ads-adhead">
        {top}
        <div>
          <h1>{ad.title || 'New advert'}</h1>
          <div className="ads-adsub">
            <span className="ads-dim">{DOOR_LABEL[ad.door] || ''}</span>
            {metaOf(ad).map((m) => <span key={m} className="ads-tag">{m}</span>)}
            <AdBrand ad={ad} setAd={setAd} onTold={setBrandTold} onKit={onKit} />
          </div>
        </div>
        <AdTrack ad={ad} view={boardShown(ad, view) ? BOARD : null} onOpen={setView} />
      </div>
      {notesShown}
    </>
  );

  // With the assistant: the header sits over the work only, so the assistant starts at the top
  // and fits the window, its message box always in view.
  // The board fits one window (owner, 16 Dec): the header, the cut bar, the pictures tray and the
  // dock stay put, and only the scenes scroll, inside the board (ads.css, .ads-advert.is-fit).
  if (boardShown(ad, view)) {
    // One line for the advert (back, title, length · frame · look, brand kit, delete); the track
    // moves into the board's command bar, as its Step menu.
    const line = (
      <>
        <div className="ads-adline">
          <button type="button" className="ads-back" onClick={onBack}>← Your adverts</button>
          <h1>{ad.title || 'New advert'}</h1>
          <span className="ads-adline-meta">{[DOOR_LABEL[ad.door], ...metaOf(ad)].filter(Boolean).join(' · ')}</span>
          <AdBrand ad={ad} setAd={setAd} onTold={setBrandTold} onKit={onKit} />
          <button type="button" className="ads-link ads-adtop-del" onClick={() => setDeleting(true)}>Delete advert</button>
          {deleting && <DeleteAdSheet ad={ad} onClose={() => setDeleting(false)} onDeleted={onDeleted} />}
        </div>
        {notesShown}
      </>
    );
    return (
      <div className="ads-pagewrap ads-advert is-fit">
        <div className="ads-work">
          <div className="ads-work-main">
            {line}
            <SceneBoard ad={ad} setAd={setAd} onTold={setPlanTold} onAsk={(n) => { setAbout(n); setTab('chat'); }}
                        onFinish={() => setView(FINISH)}
                        track={<AdTrack ad={ad} view={BOARD} onOpen={setView} />} />
          </div>
          <AssistantPanel ad={ad} setAd={setAd} chat={chat} tab={tab} onTab={setTab} about={about} onAbout={setAbout} />
        </div>
      </div>
    );
  }
  if (finishShown(ad)) {
    return (
      <div className="ads-pagewrap ads-advert">
        <div className="ads-work">
          <div className="ads-work-main">
            {head}
            <FinishView ad={ad} setAd={setAd} onBoard={() => setView(BOARD)} />
          </div>
          <AssistantPanel ad={ad} setAd={setAd} chat={chat} tab={tab} onTab={setTab} />
        </div>
      </div>
    );
  }
  if (hasTalk(ad)) {
    return (
      <div className="ads-pagewrap ads-advert">
        <div className="ads-work">
          <div className="ads-work-main">
            {head}
            {ad.door === 'story' && <StoryTalk ad={ad} setAd={setAd} onTold={setPlanTold} onSaved={() => setTab('check')} />}
            {ad.door === 'picture' && <PictureTalk ad={ad} setAd={setAd} chat={chat} onTold={setPlanTold} />}
            {ad.door === 'idea' && <IdeaTalk ad={ad} setAd={setAd} chat={chat} onTold={setPlanTold} />}
          </div>
          <AssistantPanel ad={ad} setAd={setAd} chat={chat} tab={tab} onTab={setTab} />
        </div>
      </div>
    );
  }
  return (
    <div className="ads-pagewrap ads-advert">
      {head}
      <div className="ads-place">
        <b>Coming in the next build step</b>
        <span>{words}</span>
      </div>
    </div>
  );
}
