// src/components/Ads/AssistantPanel.jsx
// The one assistant, fixed on the right of every advert screen, full height, nothing under it
// (owner, 14 Dec). Its tabs: Chat · Who speaks · Words (+ Check on a story): the people, the words
// and the quick check live only here (owner, 14 Dec). The tab shown is held by the advert page,
// so saving a story can open Check. Arrow keys move between the tabs.
//
// Chat (contract section 5): the history, one reply streaming at a time (Stop ends it; nothing is
// saved then), the suggestions, and the change cards. A card changes nothing until Apply. Each
// card has a ring in its colour all the way round (owner, 14 Dec 12:28: no left-edge strip).
//
// The (+) in the message box (attach contract, 16 Dec) takes pictures and documents, in all three
// doors; they can be pasted or dropped on the box too. Each shows as a chip above the box
// (AttachParts.jsx) and Send waits until every chip is ready. A sent message shows what it
// carried under the bubble.

import React, { useEffect, useRef, useState } from 'react';
import { parseMarkdown } from '../Film/filmMarkdown';
import { ATTACH_ACCEPT, AttachChips, SentAttachments, useAttach } from './AttachParts';
import CheckList from './CheckList';
import { MAX_MESSAGE } from './useAdChat';
import { adsError, adsSaveScript } from './adsApi';
import { filmed as adFilmed, filmingBegun } from './adsStages';
import { CHANGED_SAYS, FilmTakeButton, changedNow } from './SceneChange';
import { savedLine } from './ScriptPaper';
import WhoSpeaks from './WhoSpeaks';
import WordsList from './WordsList';

// ── the reply's text: the film chat's markdown (bold, lists, tables), drawn as real elements ──
function Runs({ runs }) {
  return (runs || []).map((r) => {
    if (r.type === 'b') return <b key={r.key}>{r.text}</b>;
    if (r.type === 'i') return <i key={r.key}>{r.text}</i>;
    if (r.type === 'code') return <code key={r.key}>{r.text}</code>;
    return <React.Fragment key={r.key}>{r.text}</React.Fragment>;
  });
}
export function ChatText({ text }) {
  const blocks = parseMarkdown(text || '');
  const out = [];
  for (let i = 0; i < blocks.length; i += 1) {
    const b = blocks[i];
    if (b.type === 'li') {
      const items = [];
      const ordered = b.ordered;
      while (i < blocks.length && blocks[i].type === 'li' && blocks[i].ordered === ordered) { items.push(blocks[i]); i += 1; }
      i -= 1;
      const List = ordered ? 'ol' : 'ul';
      out.push(<List key={`l${i}`}>{items.map((it, k) => <li key={k}><Runs runs={it.runs} /></li>)}</List>);
    } else if (b.type === 'p') out.push(<p key={i}><Runs runs={b.runs} /></p>);
    else if (b.type === 'h1' || b.type === 'h2' || b.type === 'h3') out.push(<p key={i} className="ads-as-h"><b>{b.text}</b></p>);
    else if (b.type === 'quote') out.push(<blockquote key={i}><Runs runs={b.runs} /></blockquote>);
    else if (b.type === 'code') out.push(<pre key={i}>{b.text}</pre>);
    else if (b.type === 'hr') out.push(<hr key={i} />);
    else if (b.type === 'table') {
      out.push(
        <div key={i} className="ads-as-table"><table>
          <thead><tr>{b.header.map((h, k) => <th key={k}>{h}</th>)}</tr></thead>
          <tbody>{b.rows.map((row, r) => <tr key={r}>{row.map((c, k) => <td key={k}>{c}</td>)}</tr>)}</tbody>
        </table></div>,
      );
    }
  }
  return <div className="ads-as-text">{out}</div>;
}

// ── a change card ──
const KIND_TONE = {
  plan: 'pink', script: 'pink', cast: 'pink', people: 'aqua', words: 'tang',
  length: 'ultra', look: 'ultra', title: 'ultra', cut_style: 'ultra', timing: 'ultra', picture_fix: 'sun', picture_redraw: 'sun', scene_action: 'sun',
};
const STATUS_SAYS = { applied: '✓ Applied', dismissed: 'Put aside', replaced: 'Replaced by a newer script or your edit' };
// Edit on a script card (owner, 17 Dec: "edit should be on the script card"): the card's script
// opens as a sheet; Save keeps the edited script as the user's own (PUT …/script), which puts the
// offered script cards aside on the server. Offered on a script card still offered, and on the
// applied one whose script is the advert's now. Not once filming has begun.
function CardScriptEdit({ card, ad, setAd, onSaved, onClose }) {
  const [draft, setDraft] = useState(card.script || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const save = async () => {
    if (saving) return;
    setSaving(true); setError(null);
    try {
      const r = await adsSaveScript(ad.id, draft);
      if (r && r.ad) setAd(r.ad);
      onSaved(savedLine(r && r.ad));
    } catch (e) {
      setError(adsError(e, 'The script couldn’t be saved. Please try again.'));
      setSaving(false);
    }
  };
  return (
    <div className="ads-as-edit">
      <textarea value={draft} aria-label="Edit the script" spellCheck rows={10} autoFocus
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); } }} />
      <div className="ads-line">
        <button type="button" className="ads-button is-go is-sm" onClick={save} disabled={saving || !draft.trim()}>
          {saving ? 'Saving…' : 'Save as my script'}
        </button>
        <button type="button" className="ads-link" onClick={onClose} disabled={saving}>Cancel</button>
      </div>
      {error && <span className="ads-as-cn" role="alert">{error}</span>}
    </div>
  );
}

// A card that changed one scene of a filmed advert (17 Dec): once applied, the scene shows it is
// changed and its new take can be filmed from here, as on the board.
const SCENE_CARDS = new Set(['scene_action', 'picture_fix', 'picture_redraw']);
function SceneTakeAfter({ card, ad, setAd }) {
  if (!ad || !setAd || !adFilmed(ad) || !SCENE_CARDS.has(card.kind) || card.scene == null) return null;
  const sc = (ad.scenes || []).find((x) => x.n === Number(card.scene));
  if (!changedNow(sc)) return null;
  return (
    <div className="ads-as-take">
      <span className="ads-sc-badge">Scene {sc.n} · {CHANGED_SAYS}</span>
      <FilmTakeButton ad={ad} sc={sc} setAd={setAd} />
    </div>
  );
}

export function ChangeCard({ card, waiting = false, busy = false, note = null, onApply, onDismiss, ad = null, setAd = null, onEdited = () => {} }) {
  const status = card.status || 'offered';
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(null);
  const isScript = (card.kind === 'script' || card.kind === 'plan') && !!card.script;
  const canEdit = isScript && !!ad && !!setAd && !filmingBegun(ad)
    && (status === 'offered' || (status === 'applied' && card.script === ad.script));
  return (
    <div className={`ads-as-card tone-${KIND_TONE[card.kind] || 'pink'} is-${status}`}>
      {(card.where || card.end) && (
        <span className="ads-as-cw">{card.end && !/\bend\b/i.test(card.where || '') ? [card.where, 'End picture'].filter(Boolean).join(' · ') : card.where}</span>
      )}
      <span className="ads-as-cx">{card.what}</span>
      {card.cost && <span className="ads-as-cc">{card.cost}</span>}
      {editing ? (
        <CardScriptEdit card={card} ad={ad} setAd={setAd} onClose={() => setEditing(false)}
                        onSaved={(line) => { setEditing(false); setSaved(line); onEdited(); }} />
      ) : card.script && (
        <details className="ads-as-script">
          <summary>See the script</summary>
          <pre>{card.script}</pre>
        </details>
      )}
      {editing ? null : status === 'offered' ? (
        <div className="ads-line">
          <button type="button" className="ads-button is-go is-sm" disabled={waiting || busy} onClick={() => onApply(card)}>
            {busy ? 'Working…' : 'Apply'}
          </button>
          {canEdit && <button type="button" className="ads-button is-sm" disabled={waiting || busy} onClick={() => setEditing(true)}>Edit</button>}
          <button type="button" className="ads-button is-sm" disabled={waiting || busy} onClick={() => onDismiss(card)}>Not now</button>
        </div>
      ) : (
        <div className="ads-line">
          <span className={`ads-as-cs is-${status}`}>{STATUS_SAYS[status] || status}</span>
          {canEdit && <button type="button" className="ads-button is-sm" onClick={() => setEditing(true)}>Edit</button>}
        </div>
      )}
      {status === 'applied' && <SceneTakeAfter card={card} ad={ad} setAd={setAd} />}
      {saved && <span className="ads-as-told" role="status">{saved}</span>}
      {note && <span className="ads-as-cn" role="alert">{note}</span>}
    </div>
  );
}

function Message({ m, chat, ad, setAd }) {
  if (m.role === 'user') {
    return (
      <div className={`ads-as-msg is-me${m.failed ? ' is-failed' : ''}`}>
        {m.about_scene ? <span className="ads-as-about">About scene {m.about_scene}</span> : null}
        {m.text ? <div className="ads-as-bubble">{m.text}</div> : null}
        <SentAttachments list={m.attachments} ad={ad} setAd={setAd} />
        {m.failed && (
          <div className="ads-as-notsent" role="alert">
            <span>Not sent. {m.failed}</span>
            <button type="button" className="ads-link" onClick={() => chat.retry(m)} disabled={chat.streaming}>Try again</button>
            <button type="button" className="ads-link" onClick={() => chat.forget(m)}>Remove</button>
          </div>
        )}
      </div>
    );
  }
  const typing = m.live && !m.text;
  return (
    <div className="ads-as-msg is-ai">
      {m.live && m.working === 'pitching' && (
        <span className="ads-as-working" role="status"><i className="ads-sb-spin" aria-hidden="true" />Pitching three ideas from yours…</span>
      )}
      {typing
        ? (m.working ? null : <span className="ads-as-typing" aria-label="The assistant is writing"><i /><i /><i /></span>)
        : <ChatText text={m.text} />}
      {(m.cards || []).map((c) => (
        <ChangeCard key={c.id} card={c} waiting={!!m.live} busy={chat.cardBusy === c.id} note={chat.cardNote[c.id]}
                    onApply={chat.apply} onDismiss={chat.dismiss} ad={ad} setAd={setAd} onEdited={chat.reload} />
      ))}
      {(m.told || []).map((t, k) => <div key={k} className="ads-as-told">{t}</div>)}
    </div>
  );
}

const SUBTITLE = {
  board: 'Your scenes · nothing is shot until Shoot',
  filmed: 'Shot · a new take is free',
  picture: 'Talking it through · nothing drawn yet',
  story: 'Working on your script',
  idea: 'Ad room',
};
// The idea door's assistant follows the idea's step (before an idea is chosen it is the Ad room).
const IDEA_SUBTITLE = {
  brief: 'Building the brief with you', lenses: 'The brief is ready · pick a look',
  concepts: 'Choosing an idea', script: 'Working on the script',
};
const HINT = {
  board: 'Ask for a change to a scene, a line or who speaks…',
  filmed: 'Ask about a scene, a take or the finish…',
  picture: 'Say what happens, who speaks, what the narrator says…',
  story: 'Change a line, add a speaker, set the narrator…',
  idea: 'Tell me what you’re advertising and who it’s for…',
};
const HELLO = {
  filmed: 'Shot. Ask me about any scene; a new take is free.',
  board: 'Your scenes. Ask for any change. Nothing is shot until you press Shoot.',
  picture: 'What happens around your picture, and who speaks? We’ll plan it together.',
  story: 'Your words stay yours. Ask me to tighten, add a speaker or make scenes.',
  idea: 'What are you advertising, and who for? I’ll fill the brief as we talk.',
};

export default function AssistantPanel({ ad, setAd = () => {}, chat, tab: asked = 'chat', onTab = () => {}, about = null, onAbout = () => {} }) {
  const [text, setText] = useState('');
  const [over, setOver] = useState(false);   // files dragged over the message box
  const thread = useRef(null);
  const box = useRef(null);
  const picker = useRef(null);
  const at = useAttach(ad, setAd);
  const stick = useRef(true);
  const door = (ad && ad.door) || 'picture';
  const onBoard = !!ad && ['scenes_planned', 'drawing', 'scene_review', 'shooting'].includes(ad.stage);
  const isFilmed = !!ad && ['shot', 'finishing', 'finished'].includes(ad.stage);
  const say = isFilmed ? 'filmed' : onBoard ? 'board' : door;   // which words the chat shows (the board has its own)
  const notOk = ((ad && ad.check) || []).filter((c) => !c.ok).length;
  const tabs = [
    { key: 'chat', label: 'Chat' },
    { key: 'cast', label: 'Who speaks', count: ((ad && ad.cast) || []).length },
    { key: 'words', label: 'Words', count: ((ad && ad.words) || []).length },
    ...(door === 'story' ? [{ key: 'check', label: 'Check', count: notOk, warn: notOk > 0 }] : []),
  ];
  const tab = tabs.some((t) => t.key === asked) ? asked : 'chat';
  const tabRow = useRef(null);
  const onTabKey = (e) => {
    const at = tabs.findIndex((t) => t.key === tab);
    const to = e.key === 'ArrowRight' ? (at + 1) % tabs.length : e.key === 'ArrowLeft' ? (at - 1 + tabs.length) % tabs.length
      : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : null;
    if (to == null) return;
    e.preventDefault();
    onTab(tabs[to].key);
    const el = tabRow.current && tabRow.current.querySelectorAll('[role="tab"]')[to];
    if (el) el.focus();
  };
  const ask = (t) => { onTab('chat'); stick.current = true; chat.send(t); };

  // Keep the newest line in view, unless the user has scrolled up to read.
  useEffect(() => {
    const el = thread.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [chat.messages, tab]);
  const onScroll = () => {
    const el = thread.current;
    if (el) stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
  };
  // Asked about a scene from the board: the message box is ready for it.
  useEffect(() => { if (about != null && box.current) box.current.focus(); }, [about]);
  // The box grows with what is typed, up to a few lines.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [text]);

  const left = MAX_MESSAGE - text.length;
  const carrying = at.chips.length > 0;
  const canSend = (!!text.trim() || carrying) && left >= 0 && !at.waiting && !at.held && !at.stuck;
  const submit = async (e) => {
    if (e) e.preventDefault();
    const t = text.trim();
    if (!canSend || chat.streaming) return;
    const attached = at.attached();
    stick.current = true;
    setText('');
    at.clear();
    await chat.send(t, about, attached);   // a message that doesn't go stays in the thread, with Try again
  };
  const pick = (files) => { at.add(files); if (picker.current) picker.current.value = ''; };
  const hasFiles = (e) => !!e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
  const waitSays = at.held ? 'Tick that the pictures are yours to send them.'
    : at.waiting ? 'Checking your files…'
      : at.stuck ? 'Remove what can’t be sent first.' : null;

  return (
    <aside className="ads-as" aria-label="Assistant">
      <div className="ads-as-head">
        <span className="ads-as-av" aria-hidden="true" />
        <div><b>Assistant</b><small>{isFilmed || onBoard ? SUBTITLE[say] : (door === 'idea' && ad.idea && IDEA_SUBTITLE[ad.idea.stage]) || SUBTITLE[door] || 'Your advert'}</small></div>
      </div>
      <div className="ads-as-tabs" role="tablist" aria-label="Assistant" ref={tabRow} onKeyDown={onTabKey}>
        {tabs.map((t) => (
          <button key={t.key} type="button" role="tab" id={`ads-as-tab-${t.key}`} aria-controls={`ads-as-pane-${t.key}`}
                  aria-selected={t.key === tab} tabIndex={t.key === tab ? 0 : -1}
                  className={`${t.key === tab ? 'is-on' : ''}${t.warn ? ' is-warn' : ''}`} onClick={() => onTab(t.key)}>
            {t.label}{t.count != null && <em aria-label={t.key === 'check' ? `${t.count} to look at` : undefined}>{t.count}</em>}
          </button>
        ))}
      </div>
      {tab !== 'chat' && (
        <div className="ads-as-pane is-info" role="tabpanel" id={`ads-as-pane-${tab}`} aria-labelledby={`ads-as-tab-${tab}`}>
          {tab === 'cast' && <WhoSpeaks ad={ad} setAd={setAd} />}
          {tab === 'words' && <WordsList ad={ad} setAd={setAd} />}
          {tab === 'check' && <CheckList ad={ad} onTab={onTab} onAsk={ask} streaming={chat.streaming} />}
        </div>
      )}
      <div className="ads-as-pane" role="tabpanel" id="ads-as-pane-chat" aria-labelledby="ads-as-tab-chat" hidden={tab !== 'chat'}>
        <div className="ads-as-thread" ref={thread} onScroll={onScroll} aria-live="polite">
          {chat.loading && <p className="ads-dim">Loading the chat…</p>}
          {!chat.loading && chat.messages.length === 0 && <div className="ads-as-hello">{HELLO[say]}</div>}
          {chat.messages.map((m) => <Message key={m.id} m={m} chat={chat} ad={ad} setAd={setAd} />)}
          {chat.error && <div className="ads-alert" role="alert">{chat.error}
            <button type="button" className="ads-link" onClick={chat.reload}>Try again</button></div>}
        </div>
        {chat.suggestions.length > 0 && (
          <div className="ads-as-sugg">
            {chat.suggestions.map((s) => (
              <button key={s} type="button" disabled={chat.streaming} onClick={() => { stick.current = true; chat.send(s); }}>{s}</button>
            ))}
          </div>
        )}
        <form className={`ads-as-compose${over ? ' is-over' : ''}`} onSubmit={submit}
              onDragOver={(e) => { if (hasFiles(e)) { e.preventDefault(); setOver(true); } }}
              onDragLeave={() => setOver(false)}
              onDrop={(e) => { if (!hasFiles(e)) return; e.preventDefault(); setOver(false); pick(e.dataTransfer.files); }}>
          {about != null && (
            <div className="ads-as-aboutnow">
              <span>About scene {about}</span>
              <button type="button" className="ads-close" onClick={() => onAbout(null)} aria-label={`Stop talking about scene ${about}`}>×</button>
            </div>
          )}
          <AttachChips at={at} ad={ad} setAd={setAd} />
          <div className="ads-as-in">
            <button type="button" className="ads-as-plus" onClick={() => picker.current && picker.current.click()} disabled={at.full}
                    aria-label="Attach pictures or documents" title={at.full ? 'A message takes 10 files at most' : 'Attach pictures or documents'}>+</button>
            <input ref={picker} type="file" accept={ATTACH_ACCEPT} multiple hidden data-testid="ads-as-file"
                   onChange={(e) => pick(e.target.files)} />
            <textarea ref={box} rows={1} value={text} aria-label={about != null ? `Message the assistant about scene ${about}` : 'Message the assistant'}
                      placeholder={about != null ? `What should change in scene ${about}?` : HINT[say]}
                      onChange={(e) => setText(e.target.value)}
                      onPaste={(e) => {   // a pasted screenshot or file is attached; pasted words stay words
                        const files = e.clipboardData && e.clipboardData.files;
                        if (files && files.length) { e.preventDefault(); pick(files); }
                      }}
                      onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) submit(e); }} />
            {chat.streaming
              ? <button type="button" className="ads-as-send is-stop" onClick={chat.stop} aria-label="Stop the reply">■</button>
              : <button type="submit" className="ads-as-send" aria-label="Send" disabled={!canSend}>↑</button>}
          </div>
          {carrying && waitSays && <small className="ads-as-left">{waitSays}</small>}
          {left < 400 && <small className={`ads-as-left${left < 0 ? ' is-over' : ''}`}>{left < 0 ? `${-left} characters too many` : `${left} characters left`}</small>}
        </form>
      </div>
    </aside>
  );
}
