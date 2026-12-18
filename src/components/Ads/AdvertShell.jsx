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
import AssistantPanel from './AssistantPanel';
import { AdTrack, BarSlot, PageBar, StepMenu } from './CommandBar';
import FinishView from './FinishView';
import IdeaTalk from './IdeaTalk';
import PictureTalk from './PictureTalk';
import SceneBoard from './SceneBoard';
import StoryTalk from './StoryTalk';
import { BOARD, FINISH, TALK, jobTold, placeOf } from './adsStages';
import useAd from './useAd';
import useAdChat from './useAdChat';
import { WatchPanel } from './WatchOnly';

export { AdTrack };   // it lives in CommandBar.jsx now, with the bar's Step menu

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

export default function AdvertShell({ id, onBack, onKit = () => {} }) {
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
  const [menu, setMenu] = useState(null);           // the bar's open menu (talk and finish)
  const [slot, setSlot] = useState(null);           // the end of the talk bar, where Plan the scenes goes
  useEffect(() => { setPlanTold([]); setTab('chat'); setAbout(null); setView(null); setBrandTold([]); setMenu(null); }, [id]);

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

  if (ad.studio === false) {
    return (
      <div className="ads-pagewrap ads-advert">
        <h1 className="ads-adname">{ad.title || 'Old advert'}</h1>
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
  // Every advert page (owner, 17 Dec): only the advert's name, then one bar. "Your adverts" is in the
  // Ads bar at the top, and an advert is deleted from Your adverts.
  const name = <h1 className="ads-adname">{ad.title || 'New advert'}</h1>;
  const head = (
    <>
      {name}
      <PageBar ad={ad} setAd={setAd} view={finishShown(ad) ? FINISH : null} menu={menu} onMenu={setMenu}
               onPlace={setView} onTold={setBrandTold} onKit={onKit} onSlot={hasTalk(ad) ? setSlot : null} />
      {notesShown}
    </>
  );

  // With the assistant: the header sits over the work only, so the assistant starts at the top
  // and fits the window, its message box always in view.
  // The board fits one window (owner, 16 Dec): the header, the cut bar, the pictures tray and the
  // dock stay put, and only the scenes scroll, inside the board (ads.css, .ads-advert.is-fit).
  if (boardShown(ad, view)) {
    return (
      <div className="ads-pagewrap ads-advert is-fit">
        <div className="ads-work">
          <div className="ads-work-main">
            {name}
            {notesShown}
            <SceneBoard ad={ad} setAd={setAd} onTold={setPlanTold} onAsk={(n) => { setAbout(n); setTab('chat'); }}
                        onFinish={() => setView(FINISH)}
                        stepMenu={({ open, onOpen, status }) => (
                          <StepMenu ad={ad} view={BOARD} open={open} onOpen={onOpen} status={status} onPlace={setView} />
                        )} />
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
          <BarSlot.Provider value={slot}>
            <div className="ads-work-main">
              {head}
              {ad.door === 'story' && <StoryTalk ad={ad} setAd={setAd} onTold={setPlanTold} onSaved={() => setTab('check')} />}
              {ad.door === 'picture' && <PictureTalk ad={ad} setAd={setAd} chat={chat} onTold={setPlanTold} />}
              {ad.door === 'idea' && <IdeaTalk ad={ad} setAd={setAd} chat={chat} onTold={setPlanTold} />}
            </div>
          </BarSlot.Provider>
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
