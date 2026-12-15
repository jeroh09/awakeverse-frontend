// src/components/Ads/DoorArt.jsx
// The drawn picture for each Start card: shown under the card's video, and the last fallback when
// neither the video nor its poster loads. From the approved design (Draft 4). Gradient ids are
// prefixed per door; Start shows each door once.

import React from 'react';

function IdeaArt() {
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs><linearGradient id="ads-art-idea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFB13D" /><stop offset="1" stopColor="#FF7A3D" /></linearGradient></defs>
      <rect width="400" height="300" fill="url(#ads-art-idea)" />
      <circle cx="330" cy="60" r="70" fill="#FFD66B" opacity=".7" />
      <g transform="translate(200 175)">
        <g transform="rotate(-16) translate(-160 -95)">
          <rect width="120" height="160" rx="16" fill="#1A0E06" opacity=".25" transform="translate(8 10)" />
          <rect width="120" height="160" rx="16" fill="#2EC4B6" /><circle cx="60" cy="58" r="30" fill="#F5F5DC" />
          <rect x="18" y="104" width="84" height="9" rx="4" fill="#0A3B36" /><rect x="18" y="122" width="58" height="9" rx="4" fill="#0A3B36" opacity=".5" />
        </g>
        <g transform="rotate(14) translate(40 -95)">
          <rect width="120" height="160" rx="16" fill="#1A0E06" opacity=".25" transform="translate(8 10)" />
          <rect width="120" height="160" rx="16" fill="#FF4F8B" /><path d="M18 84 L48 44 L72 70 L88 54 L104 84Z" fill="#FFE1EC" />
          <rect x="18" y="104" width="84" height="9" rx="4" fill="#4A0F24" /><rect x="18" y="122" width="58" height="9" rx="4" fill="#4A0F24" opacity=".5" />
        </g>
        <g transform="translate(-62 -118)">
          <rect width="124" height="168" rx="16" fill="#1A0E06" opacity=".3" transform="translate(8 12)" />
          <rect width="124" height="168" rx="16" fill="#F5F5DC" /><circle cx="62" cy="62" r="34" fill="#FFC43D" />
          <path d="M50 100h24M54 112h16" stroke="#1A0E06" strokeWidth="7" strokeLinecap="round" />
          <rect x="20" y="132" width="84" height="9" rx="4" fill="#1A0E06" opacity=".8" />
        </g>
      </g>
    </svg>
  );
}

function StoryArt() {
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs><linearGradient id="ads-art-story" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FF4F8B" /><stop offset="1" stopColor="#C2306B" /></linearGradient></defs>
      <rect width="400" height="300" fill="url(#ads-art-story)" />
      <circle cx="60" cy="250" r="90" fill="#FF7A3D" opacity=".55" />
      <g transform="translate(118 34) rotate(-4)">
        <rect width="170" height="230" rx="10" fill="#3A0A1E" opacity=".35" transform="translate(10 12)" />
        <rect width="170" height="230" rx="10" fill="#F5F5DC" />
        <rect x="22" y="24" width="90" height="10" rx="4" fill="#1A0E06" />
        <g fill="#8C7E70"><rect x="22" y="50" width="126" height="6" rx="3" /><rect x="22" y="64" width="112" height="6" rx="3" /><rect x="22" y="78" width="126" height="6" rx="3" /></g>
        <rect x="52" y="102" width="60" height="9" rx="4" fill="#FF4F8B" />
        <g fill="#8C7E70"><rect x="36" y="118" width="96" height="6" rx="3" /><rect x="36" y="132" width="84" height="6" rx="3" /></g>
        <rect x="52" y="156" width="52" height="9" rx="4" fill="#2EC4B6" />
        <g fill="#8C7E70"><rect x="36" y="172" width="90" height="6" rx="3" /><rect x="22" y="196" width="120" height="6" rx="3" /></g>
      </g>
      <g transform="translate(292 150) rotate(-38)">
        <rect width="20" height="96" rx="6" fill="#FFC43D" /><rect width="20" height="16" rx="4" fill="#FF7A3D" /><path d="M0 96 L10 118 L20 96Z" fill="#F5F5DC" />
      </g>
    </svg>
  );
}

function PictureArt() {
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs><linearGradient id="ads-art-picture" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2EC4B6" /><stop offset="1" stopColor="#14857B" /></linearGradient></defs>
      <rect width="400" height="300" fill="url(#ads-art-picture)" />
      <circle cx="330" cy="240" r="100" fill="#6E8BFF" opacity=".5" />
      <g transform="translate(110 30) rotate(-5)">
        <rect width="180" height="226" rx="12" fill="#06302C" opacity=".35" transform="translate(10 12)" />
        <rect width="180" height="226" rx="12" fill="#F5F5DC" />
        <rect x="12" y="12" width="156" height="164" rx="6" fill="#F6B07A" /><rect x="12" y="140" width="156" height="36" fill="#A85A2A" />
        <rect x="62" y="46" width="56" height="110" rx="14" fill="#6B2E10" /><rect x="72" y="30" width="36" height="22" rx="5" fill="#FF7A3D" />
        <rect x="70" y="82" width="40" height="50" rx="4" fill="#F5F5DC" /><circle cx="90" cy="104" r="9" fill="#14857B" />
      </g>
      <g fill="none" stroke="#F5F5DC" strokeWidth="7" strokeLinecap="round"><path d="M314 70q22 22 0 44" /><path d="M332 54q38 38 0 76" opacity=".6" /></g>
      <g transform="translate(300 196)"><circle r="34" fill="#FFC43D" /><path d="M-10 -16 L18 0 L-10 16Z" fill="#1A0E06" /></g>
    </svg>
  );
}

const ART = { idea: IdeaArt, story: StoryArt, picture: PictureArt };

export default function DoorArt({ door }) {
  const Art = ART[door] || IdeaArt;
  return <Art />;
}
