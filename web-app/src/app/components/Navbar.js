"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "@/shared/session/SessionContext";
import { LAUNCH_MODE } from "@/shared/config/launchMode";
import SocialLinks from "./SocialLinks";

export default function Navbar({ onOpenLogin, onOpenMobileMenu, isScrolled }) {
  const { isAuthenticated, currentProfile, isAdmin, logout, selectProfile } = useSession();
  const pathname = usePathname();
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (isProfileMenuOpen && !e.target.closest('.navbar-profile-menu')) {
        setIsProfileMenuOpen(false);
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, [isProfileMenuOpen]);

  return (
    <header className={`netflix-navbar ${isScrolled ? "scrolled" : ""}`}>
      <div className="navbar-left">
        {isAuthenticated && currentProfile && onOpenMobileMenu && (
          <button 
            type="button"
            className="mobile-hamburger-btn" 
            onClick={onOpenMobileMenu}
            aria-label="Ouvrir le menu de navigation"
          >
            <span className="material-icons-round">menu</span>
          </button>
        )}

        <Link className="djelis-brand" href={isAuthenticated && currentProfile ? "/browse" : "/"} aria-label="Djeli’S, accueil">
          <svg aria-hidden="true" viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round">
            <path d="M3 16v6M10 9v18M17 4v28M24 11v14M31 15v6"/>
          </svg>
          Djeli’S
        </Link>
        
        {isAuthenticated && currentProfile !== null && (
          <nav className="navbar-links">
            <Link href="/browse" className={pathname === '/browse' ? 'active' : ''}>Accueil</Link>
            <Link href="/djaasoo" className={pathname.startsWith('/djaasoo') ? 'active' : ''} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              DjaaSoo
              {LAUNCH_MODE && <span className="material-icons-round" style={{ fontSize: 14, opacity: 0.7 }}>lock</span>}
            </Link>
            <Link href="/djelison" className={pathname.startsWith('/djelison') ? 'active' : ''}>DjeliSon</Link>
            <Link href="/mylist" className={pathname === '/mylist' ? 'active' : ''}>Ma Liste</Link>
          </nav>
        )}
      </div>

      <div className="navbar-right">
        <SocialLinks placement="navbar" />
        {isAuthenticated && currentProfile !== null && (
          <>
            <Link href="/search" aria-label="Rechercher" className="icon-btn tv-focusable" style={{ textDecoration: 'none' }}>
              <span className="material-icons-round">search</span>
            </Link>
            
            <div className="navbar-profile-menu">
              <button type="button" className="navbar-profile-trigger" aria-expanded={isProfileMenuOpen} aria-label="Menu du profil" onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}>
                <span className="mini-avatar" style={{ background: `linear-gradient(to bottom, ${currentProfile.color}dd, ${currentProfile.color})` }}>
                   <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ width: '100%', height: '100%' }}>
                    <circle cx="30" cy="40" r="4" fill="white" />
                    <circle cx="70" cy="40" r="4" fill="white" />
                    <path d="M 30 65 Q 50 80 70 65" stroke="white" strokeWidth="4" strokeLinecap="round" fill="none" />
                  </svg>
                </span>
                <span className="material-icons-round drop-icon" style={{ transform: isProfileMenuOpen ? 'rotate(180deg)' : 'none' }}>arrow_drop_down</span>
              </button>
              
              {isProfileMenuOpen && (
                <div className="profile-dropdown-content">
                  <Link href="/profile" className="dropdown-item" onClick={() => setIsProfileMenuOpen(false)} style={{ textDecoration: 'none', color: 'inherit' }}>
                    <span className="material-icons-round">person</span> Mon profil
                  </Link>
                  <button type="button" className="dropdown-item" onClick={() => { setIsProfileMenuOpen(false); selectProfile(null); }}>
                    <span className="material-icons-round">people</span> Changer de profil
                  </button>
                  {isAdmin && (
                    <Link href="/admin" className="dropdown-item" onClick={() => setIsProfileMenuOpen(false)} style={{ textDecoration: 'none', color: 'inherit' }}>
                      <span className="material-icons-round">admin_panel_settings</span> Espace Admin
                    </Link>
                  )}
                  <div className="dropdown-divider"></div>
                  <button type="button" className="dropdown-item" onClick={() => { setIsProfileMenuOpen(false); logout(); }}>
                    Se déconnecter de Djeli'S
                  </button>
                </div>
              )}
            </div>
          </>
        )}

        {!isAuthenticated && (
          <Link href="/login" className="btn-signin" style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
            Se connecter
          </Link>
        )}
      </div>
    </header>
  );
}
