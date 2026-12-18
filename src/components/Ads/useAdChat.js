// src/components/Ads/useAdChat.js
// The assistant's chat for one advert (contract section 5): its history, one streamed turn at a
// time, Stop, and the change cards (Apply / Not now).
//
// A turn is saved by the server only when it completes. So a turn that errors or is stopped
// leaves the user's message on screen marked "not sent", with Try again; nothing else changes.
// While a reply streams, `done.response` (the reply as saved) replaces the streamed text.
//
// A message can carry what was attached with the chat's (+) (attach contract section 4): up to
// MAX_ATTACHED checked pictures and read documents, given as the history shows them
// ({ id, type: 'picture'|'document', name, role?, small_url?, url?, kind? }). Only their ids are
// sent. With something attached the message text may be empty.

import { useCallback, useEffect, useRef, useState } from 'react';
import { adsApplyCard, adsChatHistory, adsChatStream, adsDismissCard, adsError } from './adsApi';

export const MAX_MESSAGE = 4000;
export const MAX_ATTACHED = 10;
let localN = 0;
const localId = (p) => { localN += 1; return `${p}-${localN}`; };
const codeOf = (e) => e && e.response && e.response.data && e.response.data.code;

// enabled: false loads nothing (an advert screen that has no chat yet).
export default function useAdChat(id, { onAd = () => {}, enabled = true } = {}) {
  const [messages, setMessages] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [streaming, setStreaming] = useState(false);
  const [cardBusy, setCardBusy] = useState(null);       // the card id being applied or put aside
  const [cardNote, setCardNote] = useState({});         // card id → a plain sentence
  const live = useRef(true);
  const abort = useRef(null);
  const onAdRef = useRef(onAd);
  onAdRef.current = onAd;
  useEffect(() => () => { live.current = false; if (abort.current) abort.current.abort(); }, []);

  const reload = useCallback(async () => {
    try {
      const r = await adsChatHistory(id);
      if (!live.current) return;
      // A message still on its way (sent before the history arrived, or streaming now) isn't in the
      // history yet: keep it after the history, so nothing the user just sent disappears.
      setMessages((now) => [...((r && r.messages) || []), ...now.filter((m) => m.pending || m.live || m.failed)]);
      setSuggestions((r && r.suggestions) || []);
      setError(null);
    } catch (e) {
      if (live.current) setError(adsError(e, 'The chat could not be loaded. Please try again.'));
    } finally {
      if (live.current) setLoading(false);
    }
  }, [id]);
  useEffect(() => {
    if (!enabled) { setLoading(false); return; }
    setLoading(true); reload();
  }, [reload, enabled]);

  const patchMsg = (mid, change) => setMessages((list) => list.map((m) => (m.id === mid ? { ...m, ...change } : m)));
  const dropMsg = (mid) => setMessages((list) => list.filter((m) => m.id !== mid));

  const send = useCallback(async (text, aboutScene = null, attached = []) => {
    const message = String(text || '').trim();
    const list = (attached || []).filter((a) => a && a.id);
    if ((!message && !list.length) || streaming || message.length > MAX_MESSAGE || list.length > MAX_ATTACHED) return false;
    const mine = { id: localId('me'), role: 'user', text: message, about_scene: aboutScene, attachments: list, cards: [], told: [], pending: true };
    const reply = { id: localId('reply'), role: 'assistant', text: '', cards: [], told: [], live: true };
    setMessages((list) => [...list, mine, reply]);
    setStreaming(true);
    setError(null);
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    abort.current = ctl;
    let failed = null;
    let finished = false;
    const onEvent = (ev) => {
      if (!live.current || !ev) return;
      switch (ev.type) {
        case 'ad': if (ev.ad) onAdRef.current(ev.ad); break;
        // {"type":"working","what":"pitching"} every ~8 s while three ideas are pitched from the user's own (18 Dec)
        case 'working': patchMsg(reply.id, { working: ev.what || 'working' }); break;
        case 'provider_start': patchMsg(reply.id, { text: '' }); break;
        case 'token': setMessages((list) => list.map((m) => (m.id === reply.id ? { ...m, text: m.text + (ev.response || '') } : m))); break;
        case 'cards': setMessages((list) => list.map((m) => (m.id === reply.id ? { ...m, cards: [...m.cards, ...(ev.cards || [])] } : m))); break;
        case 'told': setMessages((list) => list.map((m) => (m.id === reply.id ? { ...m, told: [...m.told, ...(ev.told || [])] } : m))); break;
        case 'error': failed = ev.error || 'The assistant couldn’t answer just now. Nothing was saved.'; break;
        case 'done':
          finished = true;
          setMessages((list) => list.map((m) => {
            if (m.id === reply.id) return { ...m, id: ev.message_id || m.id, text: ev.response != null ? ev.response : m.text, live: false, working: null };
            if (m.id === mine.id) return { ...m, pending: false };
            return m;
          }));
          if (Array.isArray(ev.suggestions)) setSuggestions(ev.suggestions);
          break;
        default: break;
      }
    };
    try {
      const r = await adsChatStream(id, message, aboutScene, { onEvent, signal: ctl ? ctl.signal : undefined, attachments: list.map((a) => a.id) });
      if (r && r.stopped) failed = 'Stopped. Nothing was saved.';
      else if (!finished && !failed) failed = 'The reply was cut off. Nothing was saved.';
    } catch (e) {
      failed = adsError(e, 'The message couldn’t be sent. Please try again.');
    } finally {
      abort.current = null;
      if (live.current) {
        if (failed) { dropMsg(reply.id); patchMsg(mine.id, { pending: false, failed }); }
        setStreaming(false);
      }
    }
    return !failed;
  }, [id, streaming]);

  const stop = useCallback(() => { if (abort.current) abort.current.abort(); }, []);

  // Send a message that didn't go again (it leaves the thread first, then is sent as new).
  const retry = useCallback((m) => { dropMsg(m.id); return send(m.text, m.about_scene, m.attachments || []); }, [send]);
  const forget = useCallback((m) => dropMsg(m.id), []);

  const actOnCard = useCallback(async (card, how) => {
    setCardBusy(card.id);
    setCardNote((n) => ({ ...n, [card.id]: null }));
    try {
      const r = await (how === 'apply' ? adsApplyCard(id, card.id) : adsDismissCard(id, card.id));
      if (r && r.ad) onAdRef.current(r.ad);
      await reload();   // every card's status as it stands now (an applied script replaces the others)
      return true;
    } catch (e) {
      if (codeOf(e) === 'card_used') await reload();
      if (live.current) setCardNote((n) => ({ ...n, [card.id]: adsError(e, 'That change couldn’t be made. Please try again.') }));
      return false;
    } finally {
      if (live.current) setCardBusy(null);
    }
  }, [id, reload]);
  const apply = useCallback((card) => actOnCard(card, 'apply'), [actOnCard]);
  const dismiss = useCallback((card) => actOnCard(card, 'dismiss'), [actOnCard]);

  return { messages, suggestions, loading, error, streaming, cardBusy, cardNote, send, stop, retry, forget, apply, dismiss, reload };
}
