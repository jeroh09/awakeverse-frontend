// src/components/Ads/StoryTalk.jsx
// From a story: the script is a sheet of paper, and it stays the user's own (contract section 2:
// PUT …/script saves it and reads the check, the cast and the words again). The sheet itself is
// ScriptPaper (shared with the idea and picture doors since 17 Dec). A save opens the assistant's
// Check tab. Plan the scenes waits while the edit isn't saved.

import React, { useState } from 'react';
import PlanFoot from './PlanFoot';
import ScriptPaper from './ScriptPaper';

export default function StoryTalk({ ad, setAd, onTold, onSaved = () => {} }) {
  const [dirty, setDirty] = useState(false);
  return (
    <div className="ads-tk">
      <ScriptPaper ad={ad} setAd={setAd} onSaved={() => onSaved()} onDirty={setDirty} />
      <PlanFoot ad={ad} setAd={setAd} onTold={onTold} blocked={dirty ? 'Save your script first, then plan the scenes.' : null} />
    </div>
  );
}
