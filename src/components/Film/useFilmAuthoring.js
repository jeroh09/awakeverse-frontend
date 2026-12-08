// src/components/Film/useFilmAuthoring.js
// Writers'-room chat state. Uses filmApi (shared axios instance → CSRF/creds/refresh
// handled for us) for everything EXCEPT the message turn itself, which now
// streams: filmMessageStream() bypasses axios (can't hand back a readable
// stream in the browser) exactly the way api.js's postDebateMessage does for
// /debate/:id/message — raw fetch, CSRF pulled by hand from the av_csrf
// cookie. The pill (scriptReady) turns on once a draft script exists; reads
// an explicit script_ready flag if the backend sends one, else a light
// heuristic until that flag is added.
//
// Streaming (README §3 — now real, not the word-reveal stopgap): film_routes.py's
// /assistant/message returns NDJSON, one JSON object per line:
//   {"type":"token","response":"..."}                    — append to streamingText
//   {"type":"provider_start"}                             — provider fallback
//                                                            boundary, informational only
//   {"type":"reconciliation","note":"..."}                 — informational only
//   {"type":"script_meta","duration_seconds":n,"characters":{...},"script":"..."}
//                                                          — emitted once, after a complete
//                                                            script block streams. Attached to
//                                                            the assistant message as
//                                                            `scriptMeta` once pushed — see
//                                                            WritersRoom's CharacterChips/
//                                                            DurationBadge/ScriptPanel.
//   {"type":"error","error":"..."}                          — terminal, no "done" follows
//   {"type":"done","session_id":"...","response":"<full>"} — terminal, success. Already tag/
//                                                            script-stripped server-side —
//                                                            this is plain flowing commentary.
//   {"type":"ad_state","ad":{...}}                          — ADVERTISING MODE: an ad's chat in the
//                                                            brief stage saved the message into the
//                                                            brief → opts.onAdState(ad) (the form
//                                                            on the left updates).
//   {"type":"edit_intent_problems","problems":[...],"told":[...]}
//                                                          — ONE ASSISTANT (2026-12-07): `told` = plain
//                                                            sentences, one per change the assistant
//                                                            proposed that the server dropped. Kept on
//                                                            the reply as `notOffered` and shown under
//                                                            it. `problems` (the log's wording) still
//                                                            goes to the console only.
//   {"type":"ad_suggest"}                                   — the film room says this is an advert
//                                                            request → the reply carries adSuggest
//                                                            (WritersRoom shows "Start an ad").
// `streamingActive` / `streamingText` are the same two fields WritersRoom and
// the container already read — swapping the stopgap for this didn't touch
// anything downstream.

import { useState, useCallback, useRef } from 'react';
import { filmStart, filmMessageStream, filmFinalize, friendlyError } from './filmApi';

const looksLikeScript = (t = '') =>
  /^\s*(VISUAL:|INT\.|EXT\.|TITLE:)/im.test(t) || /\n[A-Z][A-Z '\-/]{1,30}\n/.test(t);

export default function useFilmAuthoring(opts = {}) {
  // opts.onAdState(ad) — ADVERTISING MODE (2026-10-18). Read through a ref so the
  // stream loop always calls the latest callback without re-creating _send.
  const optsRef = useRef(opts);
  optsRef.current = opts;
  const [sessionId, setSessionId] = useState(null);
  const [messages, setMessages]   = useState([]);
  const [scriptReady, setScriptReady] = useState(false);
  const [script, setScript] = useState(null);
  const [shots, setShots]   = useState(null);   // review storyboard, if finalize dry-compiles
  const [title, setTitle]   = useState('Untitled film');
  const [busy, setBusy]     = useState(false);
  const [error, setError]   = useState(null);
  const [streamingActive, setStreamingActive] = useState(false);
  const [streamingText, setStreamingText]     = useState('');
  // True from the instant a message is sent until its reply begins streaming
  // (or errors). This is what drives the in-chat "Director is thinking" turn.
  // Deliberately narrower than `busy`: `busy` also covers start()/finalize(),
  // where no chat reply is being composed and the indicator shouldn't show.
  const [thinking, setThinking] = useState(false);
  // ── EDITORS' ROOM (2026-08-25, assistant/director sync) ──
  // editorMode: what the SERVER said this session is (mode line, first in the
  // stream). editProposal: the newest validated intent block — one active
  // proposal; a new send supersedes it (stale proposals must never apply
  // against a film that later edits have changed). chatMode: the user's tab —
  // 'auto' lets the server pick (edit when rendered), 'write' forces authoring.
  const [editorMode, setEditorMode] = useState({ active: false, filmTitle: '' });
  const [editProposal, setEditProposal] = useState(null);  // {id, intents, applied:{}}
  const [chatMode, setChatMode] = useState('auto');
  const sidRef = useRef(null);
  const streamTokenRef = useRef(0);   // invalidates a stale read if a new send starts
  // LENGTH (TD-18, 2026-10-12): the length the user picked on the storyboard pill,
  // waiting to reach the room. It rides on the NEXT message as target_duration —
  // the message route saves it to the project (ROOM_DURATION sync) and the room
  // writes to it — then clears, so later turns read the project's saved length.
  const lengthRef = useRef(null);
  const setLength = useCallback((seconds) => {
    const n = Math.round(Number(seconds));
    lengthRef.current = Number.isFinite(n) && n > 0 ? n : null;
  }, []);

  // about (2026-12-08, ABOUT SCENE): { scene } — the scene whose picture the user has open. It
  // rides beside the message to the server and is shown as a small tag on the user's own message
  // for this visit; the saved message is the words as typed.
  const _send = useCallback(async (text, sid, attachment = null, about = null) => {
    setError(null);
    // The displayed message shows the user's note + a file chip (attachment),
    // NOT the raw extracted script. The director, however, receives the full
    // script text so it can react — assembled into `directorText` below.
    // Room tagging (2026-08-25, share-the-brain/separate-the-rooms): each
    // message remembers which room spoke it; WritersRoom filters the display
    // per tab while the SERVER keeps one unified history (the editor knows
    // what the writer discussed, and vice versa). v1 limit: tags are frontend
    // state — on a full reload, adopted history has no tags and folds into
    // the writers' view; the editor's transcript starts clean again.
    const room = (chatMode === 'edit' || (chatMode === 'auto' && editorMode.active)) ? 'edit' : 'write';
    const aboutScene = about && Number.isInteger(about.scene) && about.scene > 0 ? about.scene : null;
    setMessages(m => [...m, { role: 'me', room, text, attachment: attachment ? {
      filename: attachment.filename, url: attachment.url, file_type: attachment.file_type,
    } : null, ...(aboutScene ? { about: { scene: aboutScene } } : {}) }]);
    setBusy(true);
    setThinking(true);
    setEditProposal(null);   // a new turn supersedes any unapplied proposal
    const myToken = ++streamTokenRef.current;

    // What the DIRECTOR sees: the user's note plus the attached script's text
    // (invisible in the chat). A flagged/injection doc has text===null and is
    // never forwarded — the note goes alone.
    let directorText = text;
    if (attachment && attachment.text) {
      const note = text && text.trim() ? `${text.trim()}\n\n` : '';
      directorText = `${note}[The user attached a script file "${attachment.filename}". Its content:]\n\n${attachment.text}`;
    }

    try {
      const pendingLength = lengthRef.current;
      const response = await filmMessageStream(sid, directorText, pendingLength || undefined,
                                               chatMode === 'auto' ? undefined : chatMode,
                                               aboutScene || undefined);
      // Accepted (a bad length or session fails before the stream starts) → the
      // project now holds it. Keep a newer pick made while this was in flight.
      if (pendingLength && lengthRef.current === pendingLength) lengthRef.current = null;
      setBusy(false);
      setThinking(false);
      setStreamingActive(true);
      setStreamingText('');

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let fullText = '';
      let streamError = null;
      let scriptMeta = null;   // {duration_seconds, characters, script} — set if script_meta arrives
      let adSuggest = false;   // ADVERTISING MODE: the film room pointed this request to the Ad studio
      let notOffered = [];     // ONE ASSISTANT: changes the server dropped, in plain words (`told`)
      // THE ROOM OF THIS REPLY (2026-12-07 fix): the mode line of THIS turn, if one came. The
      // old code read window.__fw_last_mode, which is only ever set and never cleared — so after
      // one editor's reply, every later writer's reply (no mode line) was tagged 'edit' and
      // landed in the other tab until a reload.
      let turnMode = null;

      // eslint-disable-next-line no-constant-condition
      while (true) {
        const { done, value } = await reader.read();
        if (streamTokenRef.current !== myToken) { reader.cancel(); return; }   // superseded by a newer send
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop();   // last element may be a partial line — keep it for next read

        for (const line of lines) {
          if (!line.trim()) continue;
          let chunk;
          try { chunk = JSON.parse(line); } catch (_) { continue; }   // skip a malformed line, don't kill the stream

          if (chunk.type === 'token') {
            fullText += chunk.response || '';
            setStreamingText(prev => prev + (chunk.response || ''));
          } else if (chunk.type === 'script_meta') {
            scriptMeta = {
              durationSeconds: chunk.duration_seconds ?? null,
              characters: chunk.characters || {},
              script: chunk.script || '',
            };
          } else if (chunk.type === 'mode') {
            window.__fw_last_mode = chunk.mode;   // kept for anything outside that reads it
            turnMode = chunk.mode;
            // pictureFirst / phase: PF_EDIT_ROOM's mode line (a picture-first film; "scene_review"
            // while its scenes are drawn and not yet shot)
            setEditorMode({ active: chunk.mode === 'editors_room',
                            filmTitle: chunk.film_title || '',
                            pictureFirst: !!chunk.picture_first, phase: chunk.phase || null });
          } else if (chunk.type === 'edit_intent') {
            // Server-validated: every intent is executable. One active proposal.
            setEditProposal({ id: Date.now(), intents: chunk.intents || [], applied: {} });
          } else if (chunk.type === 'edit_intent_problems') {
            console.warn('edit intent problems:', chunk.problems);
            if (Array.isArray(chunk.told)) notOffered = chunk.told.filter(t => typeof t === 'string' && t.trim());
          } else if (chunk.type === 'ad_state') {
            if (chunk.ad && optsRef.current.onAdState) optsRef.current.onAdState(chunk.ad);
          } else if (chunk.type === 'ad_suggest') {
            adSuggest = true;
          } else if (chunk.type === 'error') {
            streamError = chunk.error || 'Something went wrong drafting that.';
          } else if (chunk.type === 'done') {
            fullText = chunk.response || fullText;   // backend's assembled text is authoritative
          }
          // provider_start / reconciliation: informational only, no UI action needed
        }
      }

      if (streamTokenRef.current !== myToken) return;   // superseded while we were finishing up

      setStreamingActive(false);
      setStreamingText('');

      if (streamError) {
        setError(streamError);
        setMessages(m => [...m, { role: 'ai', room, text: streamError }]);
      } else {
        // The reply's room follows the MODE LINE when the server sent one
        // (authoritative), else the room the user spoke from.
        setMessages(m => [...m, { role: 'ai',
          room: turnMode ? (turnMode === 'editors_room' ? 'edit' : 'write') : room,
          text: fullText, scriptMeta, ...(adSuggest ? { adSuggest: true } : {}),
          ...(notOffered.length ? { notOffered } : {}) }]);
        // script_meta only ever arrives after a genuinely complete, tagged
        // script block — a hard signal, so it wins over the text heuristic
        // (which stays as the fallback for adopted/legacy messages that
        // never carried scriptMeta in the first place).
        setScriptReady(prev => prev || !!scriptMeta || looksLikeScript(fullText));
      }
    } catch (e) {
      const msg = friendlyError(e, 'Something went wrong drafting that. Try again.');
      if (streamTokenRef.current === myToken) {
        setError(msg);
        setThinking(false);
        setStreamingActive(false);
        setStreamingText('');
        setMessages(m => [...m, { role: 'ai', text: msg }]);
      }
    } finally {
      if (streamTokenRef.current === myToken) { setBusy(false); setThinking(false); }
    }
  }, [chatMode, editorMode.active]);
  // ^ THE CROSSED-WIRES FIX (2026-08-25): _send computes the message's room
  // tag from chatMode/editorMode, but its dependency array was the original
  // [] — a STALE CLOSURE pinned to mount-time values ('auto', inactive), so
  // every outgoing message tagged 'write' and appeared in the Writers' Room
  // while its reply (tagged via the server's mode line, read at receive time)
  // landed in the Editor's Room. Reloads looked correct because the SERVER
  // persists the true room. The deps make the closure follow the tab.

  const start = useCallback(async (premise) => {
    setError(null); setBusy(true);
    try {
      const { session_id } = await filmStart();
      sidRef.current = session_id;
      setSessionId(session_id);
      if (premise && premise.trim()) await _send(premise.trim(), session_id);
      return session_id;
    } catch (e) { setError(friendlyError(e)); return null; }
    finally { setBusy(false); }
  }, [_send]);

  const send = useCallback((text, attachment = null, about = null) => {
    const sid = sidRef.current;
    if (!sid) { setError('Start a film first.'); return; }
    return _send(text, sid, attachment, about);
  }, [_send]);

  // Adopt an externally-created/restored session (from POST /projects or GET
  // /projects/:id) instead of calling /assistant/start. Messages arrive as
  // {role:'user'|'assistant', text, scriptMeta?} and map to the workspace's
  // me/ai roles. scriptMeta (if present) is {duration_seconds, characters,
  // script} from the DB — normalized here to the same {durationSeconds,
  // characters, script} shape the live script_meta event produces, so
  // WritersRoom's ScriptMeta renders identically either way.
  const adopt = useCallback(({ session_id, messages = [], title, script, scriptReady }) => {
    sidRef.current = session_id || null;
    lengthRef.current = null;   // a pick never follows the user into another film
    setSessionId(session_id || null);
    let sawScriptMeta = false;
    setMessages((messages || []).filter(m => m.role !== 'system').map(m => {
      const sm = m.scriptMeta;
      if (sm) sawScriptMeta = true;
      return {
        role: (m.role === 'assistant' || m.role === 'ai') ? 'ai' : 'me',
        room: m.room === 'edit' ? 'edit' : 'write',   // persisted tab (2026-08-25)
        text: m.text != null ? m.text : (m.content || ''),
        attachment: m.attachment || null,
        scriptMeta: sm ? {
          durationSeconds: sm.duration_seconds ?? sm.durationSeconds ?? null,
          characters: sm.characters || {},
          script: sm.script || '',
        } : null,
      };
    }));
    if (title) setTitle(title);
    if (script) setScript(script);
    if (typeof scriptReady === 'boolean') setScriptReady(scriptReady || sawScriptMeta);
    else setScriptReady(!!script || sawScriptMeta);
  }, []);

  const finalize = useCallback(async () => {
    const sid = sidRef.current;
    if (!sid) return null;
    setBusy(true); setError(null);
    try {
      const rec = await filmFinalize(sid);
      const scr = rec.script || rec.condensed_script || rec.text || '';
      setScript(scr);
      if (rec.title) setTitle(rec.title);
      if (rec.shots) setShots(rec.shots);   // review storyboard when the backend dry-compiles
      return { ...rec, script: scr };
    } catch (e) {
      const status = e && e.response && e.response.status;
      setError(status === 400 ? 'Keep writing — there’s no finished draft to build yet.' : friendlyError(e));
      return null;
    } finally { setBusy(false); }
  }, []);

  const reset = useCallback(() => {
    streamTokenRef.current += 1;
    sidRef.current = null;
    lengthRef.current = null;
    setSessionId(null); setMessages([]); setScriptReady(false);
    setScript(null); setShots(null); setError(null); setBusy(false);
    setThinking(false);
    setStreamingActive(false); setStreamingText('');
  }, []);

  // Per-intent apply bookkeeping — the container performs the actual job call;
  // this just marks the row so the card can show its applied state.
  const markIntentApplied = useCallback((proposalId, intentIdx) => {
    setEditProposal(p => (p && p.id === proposalId)
      ? { ...p, applied: { ...p.applied, [intentIdx]: true } } : p);
  }, []);
  const dismissProposal = useCallback(() => setEditProposal(null), []);

  // ADVERTISING MODE: the Ad studio writes the first script through its own route
  // (POST /ad/script), which saves it as a writers'-room turn on the server. This
  // mirrors that turn into the chat so the script panel, Save and "Review cast"
  // see it at once, exactly as if it had streamed.
  const appendTurn = useCallback(({ userText = '', aiText = '', scriptMeta = null } = {}) => {
    const sm = scriptMeta ? {
      durationSeconds: scriptMeta.duration_seconds ?? scriptMeta.durationSeconds ?? null,
      characters: scriptMeta.characters || {},
      script: scriptMeta.script || '',
    } : null;
    setMessages(m => [...m,
      ...(userText ? [{ role: 'me', room: 'write', text: userText }] : []),
      { role: 'ai', room: 'write', text: aiText, scriptMeta: sm }]);
    if (sm && sm.script) { setScript(sm.script); setScriptReady(true); }
  }, []);

  return {
    sessionId, messages, scriptReady, script, shots, title, busy, error,
    thinking, streamingActive, streamingText,
    editorMode, editProposal, chatMode, setChatMode,
    markIntentApplied, dismissProposal,
    start, send, finalize, adopt, reset, setLength,
    appendTurn, setTitle,
  };
}