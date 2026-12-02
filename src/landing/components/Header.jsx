// src/landing/components/Header.jsx
import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import '../styles/header.css';

export default function Header() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (isMobileMenuOpen && !e.target.closest('.header-container')) {
        setIsMobileMenuOpen(false);
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, [isMobileMenuOpen]);

  return (
    <>
      <a href="#hero" className="skip-link">Skip to main content</a>

      <header className={`landing-header ${isScrolled ? 'scrolled' : ''}`}>
        <div className="header-container">

          {/* Logo */}
          {/* the "A" is its own span so it can wear a snow cap at Christmas (styles/season.css) */}
          <Link to="/" className="header-logo" aria-label="AwakeVerse"><span className="logo-a">A</span>wakeVerse</Link>

          {/* Desktop Navigation */}
          <nav className="header-nav desktop-nav">
            <a
              href="https://blog.awakeverse.com/blog/"
              className="nav-link"
              target="_blank"
              rel="noopener noreferrer"
            >
              Blog
            </a>
            <Link to="/terms"       className="nav-link">Terms</Link>
            <Link to="/privacy"     className="nav-link">Privacy</Link>
            <Link to="/contact-us"  className="nav-link">Contact</Link>
            <Link to="/use-cases"   className="nav-link">Use Cases</Link>
            {/* Enterprise cross-domain link */}
            <a
              href="https://enterprise.awakeverse.com"
              className="nav-link nav-link-enterprise"
              target="_blank"
              rel="noopener noreferrer"
            >
              Enterprise ↗
            </a>
          </nav>

          {/* Auth Buttons */}
          <div className="header-auth">
            <Link to="/login"    className="auth-button sign-in">Sign In</Link>
            <Link to="/register" className="auth-button sign-up">Sign Up</Link>
          </div>

          {/* Mobile Menu Toggle */}
          <button
            className="mobile-menu-toggle"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            aria-label="Toggle menu"
          >
            <span></span>
            <span></span>
            <span></span>
          </button>

        </div>

        {/* Mobile Navigation */}
        {isMobileMenuOpen && (
          <nav className="header-nav mobile-nav">
            <a
              href="https://blog.awakeverse.com/blog/"
              className="nav-link"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setIsMobileMenuOpen(false)}
            >
              Blog
            </a>
            <Link to="/terms"      className="nav-link" onClick={() => setIsMobileMenuOpen(false)}>Terms</Link>
            <Link to="/privacy"    className="nav-link" onClick={() => setIsMobileMenuOpen(false)}>Privacy</Link>
            <Link to="/contact-us" className="nav-link" onClick={() => setIsMobileMenuOpen(false)}>Contact</Link>
            <Link to="/use-cases"  className="nav-link" onClick={() => setIsMobileMenuOpen(false)}>Use Cases</Link>
            <a
              href="https://enterprise.awakeverse.com"
              className="nav-link nav-link-enterprise"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setIsMobileMenuOpen(false)}
            >
              Enterprise ↗
            </a>
            <div className="mobile-nav-divider" />
            <Link to="/login"    className="nav-link" onClick={() => setIsMobileMenuOpen(false)}>Sign In</Link>
            <Link to="/register" className="nav-link primary" onClick={() => setIsMobileMenuOpen(false)}>Sign Up</Link>
          </nav>
        )}
      </header>
    </>
  );
}