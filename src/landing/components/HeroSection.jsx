// src/landing/components/HeroSection.jsx
import React from 'react';
import { Link } from 'react-router-dom';
import { useIntersectionObserver } from '../hooks/useIntersectionObserver';
import StageHero from './StageHero';
import '../styles/hero.css';
// Christmas (2026-12-01): 1 Dec – 6 Jan by the visitor's date; nothing changes outside it.
import useLandingSeason from '../hooks/useLandingSeason';
import { HeroSnow, StageLights, SeasonTag } from './SeasonDecor';

// Central stage image (four sets, sequential spotlights). Uploaded to Spaces:
const STAGE_IMAGE =
  'https://awakeverse-blog.lon1.cdn.digitaloceanspaces.com/content/campaign/stage-four-sets.jpg';

export default function HeroSection() {
  const [sectionRef, isVisible] = useIntersectionObserver();
  const season = useLandingSeason();   // 'christmas' | null
  const christmas = season === 'christmas';
  // The gift tag says "This December", so it hangs in December only (the look itself
  // stays on until 6 January).
  const giftTag = christmas && new Date().getMonth() === 11;

  return (
    <section
      id="hero"
      ref={sectionRef}
      className={`hero-section ${isVisible ? 'animate-in' : ''}`}
    >
      {christmas && <HeroSnow />}

      <div className="hero-container">

        {/* Hero Scene — stage image with synced spotlights + morphing input deck.
            Replaces the old <img> + .chat-overlay. Create button is decorative
            and routes to /login. */}
        <div className="hero-scene">
          <StageHero imageUrl={STAGE_IMAGE} createTo="/login" />
          {christmas && <StageLights />}
          {giftTag && <SeasonTag to="/register" />}
        </div>

        {/* Hero Text Content — unchanged */}
        <div className="hero-content">
          <h1 className="hero-title">The Conversation AI</h1>
          <p className="hero-subtitle">
            Create, chat, collaborate, and earn with iconic minds
          </p>
          <Link to="/register" className="hero-cta">
            Start Your First Conversation
            <span aria-hidden="true">→</span>
          </Link>
        </div>

      </div>
    </section>
  );
}