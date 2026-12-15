// src/components/Ads/BrandKitPage.jsx
// Brand kit, a page of its own (owner, 14 Dec 21:39), built on the server's brand kits (contract
// section 11; backend question 10). An account keeps up to 20 kits, one the default. A new advert
// copies the default kit when it is made; adverts already made keep their own copy, so a change
// here never touches them.
//
// Sections (owner + backend, 15 Dec): Colours, Logo, Words, Products, Places, Narrator voice,
// End card, Branding, and Font (Coming soon: it needs font loading in the finishing step).
// Every field saves itself (KitParts.jsx); the kit's name shows "Saving…" then "Saved".

import React, { useEffect, useState } from 'react';
import AdsSheet from './AdsSheet';
import { Fan } from './BrandKitFan';
import KitPictures from './KitPictures';
import { KitChoice, KitColour, KitLogo, KitSection, KitSwitch, KitText } from './KitParts';
import useBrandKits from './useBrandKits';

export const END_CARDS = [
  { value: 'hold', label: 'Soft hold', text: 'The last frame softens and dims; a glass card rises over it.' },
  { value: 'slate', label: 'Brand slate', text: 'Cut to your brand colour, with your logo, offer and button.' },
  { value: 'lower_third', label: 'Lower third, then card', text: 'Your name slides in over the last seconds, then the card.' },
];
export const AI_LABELS = [
  { value: 'none', label: 'File tag only', text: 'Nothing on screen. Only the hidden tag inside the file.' },
  { value: 'inline', label: 'Small print', text: '“Made with AI” in the end card’s small line.' },
  { value: 'mark', label: 'Corner mark', text: 'A small, faint “AI” in the end card’s corner.' },
];
export const BRANDINGS = [
  { value: 'product_only', label: 'Only the product', text: 'The product carries your brand. Nothing else in the picture does.' },
  { value: 'brand_around', label: 'The brand around it too', text: 'A few named things around the product carry it as well, like a cup, a sign or a bag.' },
];
const SAYS = { saving: 'Saving…', saved: 'Saved', error: 'Not saved', idle: '' };

function NewKit({ cards, onMake, onCancel = null, first = false }) {
  const [name, setName] = useState('');
  const [fromAd, setFromAd] = useState('');
  const [busy, setBusy] = useState(false);
  const adverts = (cards || []).filter((c) => c.studio !== false);
  const make = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    await onMake({ name: name.trim(), ...(fromAd ? { from_ad: Number(fromAd) } : {}) });
    setBusy(false);
  };
  return (
    <form className={`ads-bk-new${first ? ' is-first' : ''}`} onSubmit={make}>
      {first && <h2>Make your first kit</h2>}
      <div className="ads-bk-field">
        <label htmlFor="ads-bk-newname" className="ads-bk-label">{first ? 'Kit name' : 'New kit name'}</label>
        <input id="ads-bk-newname" className="ads-bk-input" value={name} maxLength={80} autoFocus={!first}
               placeholder="Your brand’s name" onChange={(e) => setName(e.target.value)} />
      </div>
      {adverts.length > 0 && (
        <div className="ads-bk-field">
          <label htmlFor="ads-bk-from" className="ads-bk-label">Start it from an advert <span className="ads-dim">(optional)</span></label>
          <select id="ads-bk-from" className="ads-bk-input" value={fromAd} onChange={(e) => setFromAd(e.target.value)}>
            <option value="">No, start empty</option>
            {adverts.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
          <small className="ads-bk-small">Takes that advert’s name, words, colours, end card, logo and narrator’s voice.</small>
        </div>
      )}
      <div className="ads-line">
        <button type="submit" className="ads-button is-go" disabled={!name.trim() || busy}>{busy ? 'Making…' : 'Make the kit'}</button>
        {onCancel && <button type="button" className="ads-link" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}

export default function BrandKitPage({ kitId = null, onSelect = () => {}, cards = [] }) {
  const k = useBrandKits();
  const [making, setMaking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const kit = k.kits.find((x) => x.id === kitId) || k.kits.find((x) => x.is_default) || k.kits[0] || null;

  // Keep the address on the kit shown (#ads/kit/<id>), so a link opens the same kit.
  useEffect(() => { if (kit && kit.id !== kitId) onSelect(kit.id); }, [kit, kitId, onSelect]);

  const make = async (body) => {
    const made = await k.create(body);
    if (made) { setMaking(false); onSelect(made.id); }
  };
  const save = (body) => kit && k.patch(kit.id, body);
  const full = k.kits.length >= k.max;

  return (
    <div className="ads-pagewrap ads-bk">
      <div className="ads-kithead">
        <Fan big />
        <div>
          <h1>Brand kit</h1>
          <p>Save your brand once. Every new advert starts with your default kit: its end card, logo, words,
            products, places and narrator. Adverts already made keep their own copy.</p>
        </div>
      </div>

      {k.loading && <p className="ads-dim">Loading your kits…</p>}
      {!k.loading && k.unavailable && (
        <div className="ads-note" role="status">Brand kits aren’t ready on the server yet. Adverts still work without one.</div>
      )}
      {k.error && (
        <div className="ads-alert" role="alert">
          <span>{k.error}</span>
          <button type="button" className="ads-link" onClick={k.clearError}>OK</button>
        </div>
      )}

      {!k.loading && !k.unavailable && k.kits.length === 0 && <NewKit cards={cards} onMake={make} first />}

      {kit && (
        <>
          <div className="ads-bk-kits" role="tablist" aria-label="Your brand kits">
            {k.kits.map((x) => (
              <button key={x.id} type="button" role="tab" aria-selected={x.id === kit.id}
                      className={`ads-bk-kitchip${x.id === kit.id ? ' is-on' : ''}`} onClick={() => onSelect(x.id)}>
                <i style={{ '--sw': x.brand_color || '#243152' }} aria-hidden="true" />
                {x.name}{x.is_default && <span className="ads-dim"> · default</span>}
              </button>
            ))}
            {!making && (
              <button type="button" className="ads-bk-kitchip is-add" onClick={() => setMaking(true)} disabled={full}
                      title={full ? `${k.max} kits is the most there can be` : undefined}>+ New kit</button>
            )}
          </div>
          {making && <NewKit cards={cards} onMake={make} onCancel={() => setMaking(false)} />}

          <div className="ads-bk-top">
            <div className="ads-bk-name">
              <KitText label="Kit name" value={kit.name} big maxLength={80} onSave={(name) => name && save({ name })} />
              <span className={`ads-bk-saved is-${k.status}`} aria-live="polite">{SAYS[k.status]}</span>
            </div>
            <div className="ads-line">
              {kit.is_default
                ? <span className="ads-tag tone-tang">Default: new adverts start with this kit</span>
                : <button type="button" className="ads-button is-sm" onClick={() => save({ is_default: true })}>Make it the default</button>}
              <button type="button" className="ads-link" onClick={() => setDeleting(true)}>Delete this kit</button>
            </div>
          </div>

          <div className="ads-bk-grid">
            <KitSection tone="pink" title="Colours" hint="The end card’s colour, and an accent for buttons and lines.">
              <KitColour label="Brand colour" value={kit.brand_color} onSave={(c) => save({ brand_color: c })}
                         note={kit.ink ? `Words on it are ${String(kit.ink).toUpperCase() === '#FFFFFF' ? 'white' : 'dark'}.` : null} />
              <KitColour label="Accent colour" value={kit.accent_color} onSave={(c) => save({ accent_color: c })}
                         onClear={() => save({ accent_color: null })} note="Optional." />
              <div className="ads-bk-preview" style={{ '--bc': kit.brand_color || '#243152', '--ink': kit.ink || '#FFFFFF', '--ac': kit.accent_color || kit.ink || '#FFFFFF' }}
                   aria-hidden="true">
                <b>{kit.name}</b><span>{(kit.words && kit.words.cta) || 'Order now'}</span>
              </div>
            </KitSection>

            <KitSection tone="tang" title="Logo" hint="Kept sharp on every end card.">
              <KitLogo logo={kit.logo} onUpload={(f) => k.setLogo(kit.id, f)} onRemove={() => k.dropLogo(kit.id)}
                       onUseColour={(c) => save({ brand_color: c })} />
            </KitSection>

            <KitSection tone="ultra" title="Words" hint="On the end card of every new advert.">
              <KitText label="Offer" value={kit.words && kit.words.offer} placeholder="e.g. 2 for 1 on Sundays" maxLength={160}
                       onSave={(offer) => save({ words: { offer } })} />
              <KitText label="Call to action" value={kit.words && kit.words.cta} placeholder="e.g. Order now" maxLength={80}
                       onSave={(cta) => save({ words: { cta } })} />
              <KitText label="Website or handle" value={kit.words && kit.words.url} placeholder="e.g. yourbrand.com or @yourbrand" maxLength={120}
                       onSave={(url) => save({ words: { url } })} />
            </KitSection>

            <KitSection tone="sun" title="Products" wide
                        hint="The product is drawn exactly as it is in every new advert, never drawn again. Upload a photo of it, or keep one from an advert.">
              <KitPictures kit={kit} role="product" cards={cards} onAdd={(body) => k.addPicture(kit.id, body)}
                           onRename={(pid, name) => k.renamePicture(kit.id, pid, name)} onRemove={(pid) => k.removePicture(kit.id, pid)}
                           onUpload={(f, role) => k.uploadPicture(kit.id, f, role)} onCheck={(pid) => k.checkPicture(kit.id, pid)}
                           onMakeProduct={(pid) => save({ product_id: pid })} />
            </KitSection>

            <KitSection tone="aqua" title="Places" wide hint="Your shop, venue or street. A scene can be set there, drawn from your photo of it.">
              <KitPictures kit={kit} role="place" cards={cards} onAdd={(body) => k.addPicture(kit.id, body)}
                           onRename={(pid, name) => k.renamePicture(kit.id, pid, name)} onRemove={(pid) => k.removePicture(kit.id, pid)}
                           onUpload={(f, role) => k.uploadPicture(kit.id, f, role)} onCheck={(pid) => k.checkPicture(kit.id, pid)}
                           onMakeProduct={() => {}} />
            </KitSection>

            <KitSection tone="pink" title="Narrator voice" hint="Used when an advert’s script doesn’t give the narrator a voice.">
              <KitText label="The voice, in words" multiline maxLength={300} value={kit.narrator_voice}
                       placeholder="e.g. Warm, calm woman, 40s, Yorkshire accent" onSave={(v) => save({ narrator_voice: v })}
                       hint="Who they sound like: age, accent and tone. There are no recordings: the voice is made from these words." />
            </KitSection>

            <KitSection tone="tang" title="End card" hint="How every new advert closes.">
              <KitChoice legend="Style" options={END_CARDS} value={kit.finish && kit.finish.end_card}
                         onChange={(v) => save({ finish: { end_card: v } })} />
              <KitChoice legend="AI label" options={AI_LABELS} value={kit.finish && kit.finish.ai_label}
                         onChange={(v) => save({ finish: { ai_label: v } })} />
              <KitSwitch label="Captions of the spoken lines" checked={kit.finish && kit.finish.captions}
                         onChange={(v) => save({ finish: { captions: v } })} />
              <KitSwitch label="Show the name on the end card" checked={kit.finish && kit.finish.show_name}
                         onChange={(v) => save({ finish: { show_name: v } })} />
            </KitSection>

            <KitSection tone="sun" title="Branding" hint="How much of the picture carries your brand.">
              <KitChoice legend="Branding" options={BRANDINGS} value={kit.branding} onChange={(v) => save({ branding: v })} />
            </KitSection>

            <KitSection tone="ultra" title="Font" aside={<span className="ads-stamp is-inline">Coming soon</span>}
                        hint="Your own font on the end card and captions." />
          </div>
        </>
      )}

      {deleting && kit && (
        <AdsSheet title={`Delete ${kit.name}?`} onClose={() => setDeleting(false)} labelId="ads-bk-del-title">
          <p>Adverts already made keep their copy of it.
            {kit.is_default && k.kits.length > 1 ? ' Another kit becomes the default.' : ''}</p>
          <div className="ads-line is-end">
            <button type="button" className="ads-link" onClick={() => setDeleting(false)}>Keep it</button>
            <button type="button" className="ads-button is-go" onClick={async () => {
              const gone = kit.id;
              setDeleting(false);
              if (await k.remove(gone)) onSelect(null);
            }}>Delete</button>
          </div>
        </AdsSheet>
      )}
    </div>
  );
}
