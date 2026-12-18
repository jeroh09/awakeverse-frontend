// src/components/Ads/ScriptPaper.jsx
// The script as a sheet of paper the user edits (contract section 2: PUT …/script saves it and
// reads the check, the cast and the words again). Moved out of StoryTalk as it was, so every door
// can edit the script (owner, 17 Dec). Save with the button or Ctrl/Cmd+S. If the assistant changes
// the script while the user has an edit that isn't saved, the edit is kept and the user chooses.
// After a save the line says what happened to the scenes (script-edit contract, 17 Dec): a change
// to spoken lines only keeps the board as it is; a changed VISUAL: block names the scenes to plan
// again, and the others keep their pictures.

import React, { useEffect, useRef, useState } from 'react';
import { adsError, adsSaveScript } from './adsApi';

export function savedLine(ad) {
  if (!ad || !(ad.scenes || []).length) return 'Saved · the check ran again';
  if (!ad.scenes_stale) return 'Saved · your scenes are unchanged';
  const ch = ad.scenes_changed || [];
  if (!ch.length) return 'Saved · plan the scenes again: the others keep their pictures.';
  return `Saved · scene${ch.length > 1 ? 's' : ''} ${ch.join(', ')} changed. Plan again: the others keep their pictures.`;
}

export default function ScriptPaper({ ad, setAd, onSaved = () => {}, onDirty = () => {}, onCancel = null, label = 'Your script' }) {
  const server = ad.script || '';
  const [draft, setDraft] = useState(server);
  const [state, setState] = useState('idle');   // idle | saving | saved | error
  const [error, setError] = useState(null);
  const [theirs, setTheirs] = useState(null);    // the script changed elsewhere while this edit was open
  const [told, setTold] = useState('Saved · the check ran again');
  const base = useRef(server);                    // the script this draft started from
  const dirty = draft !== base.current;
  const draftNow = useRef(draft);                 // the draft as it is now, read when the script changes elsewhere
  draftNow.current = draft;
  const dirtyTo = useRef(onDirty);                // the newest onDirty, so the effect below follows `dirty` alone
  dirtyTo.current = onDirty;

  useEffect(() => {
    if (server === base.current) return;
    if (draftNow.current === base.current) { base.current = server; setDraft(server); setTheirs(null); }   // nothing of the user's to lose
    else setTheirs(server);
  }, [server]);
  useEffect(() => { dirtyTo.current(dirty); }, [dirty]);
  useEffect(() => () => dirtyTo.current(false), []);   // closed or left: nothing is waiting to be saved here

  const save = async () => {
    if (!dirty || state === 'saving') return;
    setState('saving'); setError(null);
    try {
      const sent = draft;
      const r = await adsSaveScript(ad.id, sent);
      base.current = sent;
      setTheirs(null);
      setTold(savedLine(r && r.ad));
      setState('saved');
      if (r && r.ad) setAd(r.ad);
      onSaved(r && r.ad);
    } catch (e) {
      setState('error');
      setError(adsError(e, 'The script couldn’t be saved. Please try again.'));
    }
  };
  const useTheirs = () => { base.current = theirs; setDraft(theirs); setTheirs(null); setState('idle'); };
  const keepMine = () => { base.current = theirs; setTheirs(null); };   // still not saved: Save sends it
  const cancel = () => { setDraft(base.current); setTheirs(null); setError(null); setState('idle'); onCancel(); };

  const says = dirty ? 'Not saved yet' : state === 'saving' ? 'Saving…' : state === 'saved' ? told : 'Saved';
  return (
    <>
      {theirs != null && (
        <div className="ads-note" role="status">
          <span>The script was changed in the chat. Your edit here isn’t saved yet.</span>
          <button type="button" className="ads-button is-sm" onClick={useTheirs}>Use the new script</button>
          <button type="button" className="ads-link" onClick={keepMine}>Keep my edit</button>
        </div>
      )}
      <div className="ads-tk-paper">
        <textarea value={draft} aria-label={label} spellCheck
                  onChange={(e) => { setDraft(e.target.value); if (state !== 'saving') setState('idle'); }}
                  onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); } }} />
        <div className="ads-tk-pbar">
          <span className={dirty ? 'is-dirty' : ''} role="status">{says}</span>
          {onCancel && (
            <button type="button" className="ads-link" onClick={cancel} disabled={state === 'saving'}>Cancel</button>
          )}
          <button type="button" className="ads-button is-sm" onClick={save} disabled={!dirty || state === 'saving'}>
            {state === 'saving' ? 'Saving…' : 'Save'}
          </button>
        </div>
        {error && <div className="ads-alert" role="alert">{error}</div>}
      </div>
    </>
  );
}
