// src/components/Ads/StoryTalk.jsx
// From a story: the script is a sheet of paper, and it stays the user's own (contract section 2:
// PUT …/script saves it and reads the check, the cast and the words again). Save with the button
// or Ctrl/Cmd+S. If the assistant changes the script while the user has an edit that isn't
// saved, the edit is kept and the user chooses. A save opens the assistant's Check tab.

import React, { useEffect, useRef, useState } from 'react';
import { adsError, adsSaveScript } from './adsApi';
import PlanFoot from './PlanFoot';

export default function StoryTalk({ ad, setAd, onTold, onSaved = () => {} }) {
  const server = ad.script || '';
  const [draft, setDraft] = useState(server);
  const [state, setState] = useState('idle');   // idle | saving | saved | error
  const [error, setError] = useState(null);
  const [theirs, setTheirs] = useState(null);    // the script changed elsewhere while this edit was open
  const base = useRef(server);                    // the script this draft started from
  const dirty = draft !== base.current;
  const draftNow = useRef(draft);                 // the draft as it is now, read when the script changes elsewhere
  draftNow.current = draft;

  useEffect(() => {
    if (server === base.current) return;
    if (draftNow.current === base.current) { base.current = server; setDraft(server); setTheirs(null); }   // nothing of the user's to lose
    else setTheirs(server);
  }, [server]);

  const save = async () => {
    if (!dirty || state === 'saving') return;
    setState('saving'); setError(null);
    try {
      const sent = draft;
      const r = await adsSaveScript(ad.id, sent);
      base.current = sent;
      setTheirs(null);
      setState('saved');
      if (r && r.ad) setAd(r.ad);
      onSaved();
    } catch (e) {
      setState('error');
      setError(adsError(e, 'The script couldn’t be saved. Please try again.'));
    }
  };
  const useTheirs = () => { base.current = theirs; setDraft(theirs); setTheirs(null); setState('idle'); };
  const keepMine = () => { base.current = theirs; setTheirs(null); };   // still not saved: Save sends it

  const says = dirty ? 'Not saved yet' : state === 'saving' ? 'Saving…' : state === 'saved' ? 'Saved · the check ran again' : 'Saved';
  return (
    <div className="ads-tk">
      {theirs != null && (
        <div className="ads-note" role="status">
          <span>The script was changed in the chat. Your edit here isn’t saved yet.</span>
          <button type="button" className="ads-button is-sm" onClick={useTheirs}>Use the new script</button>
          <button type="button" className="ads-link" onClick={keepMine}>Keep my edit</button>
        </div>
      )}
      <div className="ads-tk-paper">
        <textarea value={draft} aria-label="Your script" spellCheck
                  onChange={(e) => { setDraft(e.target.value); if (state !== 'saving') setState('idle'); }}
                  onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); } }} />
        <div className="ads-tk-pbar">
          <span className={dirty ? 'is-dirty' : ''}>{says}</span>
          <button type="button" className="ads-button is-sm" onClick={save} disabled={!dirty || state === 'saving'}>
            {state === 'saving' ? 'Saving…' : 'Save'}
          </button>
        </div>
        {error && <div className="ads-alert" role="alert">{error}</div>}
      </div>
      <PlanFoot ad={ad} setAd={setAd} onTold={onTold} blocked={dirty ? 'Save your script first, then plan the scenes.' : null} />
    </div>
  );
}
