"use client";

import { useState, useRef, useEffect } from "react";
import Navbar from "@/app/components/Navbar";
import { PlansModal } from "@/modules/account";
import MobileDrawer from "@/app/components/MobileDrawer";
import BottomNav from "@/app/components/BottomNav";
import { useSession } from "@/shared/session/SessionContext";
import { usePathname, useRouter } from "next/navigation";

export default function LayoutClient({ children }) {
  const [isPlansOpen, setIsPlansOpen] = useState(false);
  const [plansModalMode, setPlansModalMode] = useState("login");
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const contentRef = useRef(null);
  const { isLoading } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const djelison = pathname === "/djelison" || pathname.startsWith("/djelison/");
  const accountPage = ["/login", "/register", "/forgot-password", "/reset-password", "/verify-email"].includes(pathname);

  useEffect(() => {
    // L’onglet sélectionné doit rester visible en arrivant d’une page défilée.
    if (djelison && contentRef.current) contentRef.current.scrollTop = 0;
  }, [pathname, djelison]);

  // Le contenu défile dans .app-content (pas la fenêtre) : le listener doit
  // être posé sur ce conteneur pour que le header devienne opaque au scroll.
  useEffect(() => {
    const el = contentRef.current;
    if (!el) return undefined;
    const onScroll = () => setIsScrolled(el.scrollTop > 10);
    onScroll();
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [isLoading]);

  if (isLoading && !accountPage && !djelison && !["/", "/privacy", "/terms", "/delete-account"].includes(pathname)) {
    return <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>Chargement...</div>;
  }

  return (
    <div className="app-root">
      <div className="app-container">
        {!accountPage && <Navbar
          isScrolled={isScrolled}
          onOpenLogin={() => {
            setPlansModalMode("login");
            setIsPlansOpen(true);
          }}
          onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
        />}

        <MobileDrawer
          isOpen={isMobileMenuOpen}
          onClose={() => setIsMobileMenuOpen(false)}
          onOpenLogin={() => {
            setPlansModalMode("login");
            setIsPlansOpen(true);
            setIsMobileMenuOpen(false);
          }}
        />

        <main className={`app-content ${accountPage || pathname === "/" ? "public-content" : ""}`} ref={contentRef}>
          {children}
        </main>

        {!accountPage && <BottomNav />}
        
        <PlansModal 
          isOpen={isPlansOpen} 
          initialMode={plansModalMode}
          onClose={() => setIsPlansOpen(false)} 
          onComplete={() => router.push('/browse')}
        />
      </div>
    </div>
  );
}
