import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { Menu, MessageCircle, X } from "lucide-react";
const LOGO_URL = "/altair-logo.png";

export const WHATSAPP =
  "https://wa.me/27736627793?text=Hi%20Altairagency24%2C%20I%27d%20like%20a%20quote%20for%20a%20website.";
export const EMAIL = "Altairwebs24@gmail.com";
export const PHONE = "+27 73 662 7793";
export const INSTAGRAM = "https://instagram.com/altairagency_24";
export const TIKTOK = "https://tiktok.com/@altairagency";

export function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-foreground bg-background">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3">
        <Link to="/" className="flex items-center gap-2.5">
          <img
            src={LOGO_URL}
            alt="Altairagency24"
            className="h-9 w-9 object-contain"
          />
          <span className="text-sm tracking-tight sm:text-base">
            ALTAIRAGENCY<span className="font-serif-accent">24</span>
          </span>
        </Link>
        <nav className="hidden items-center gap-8 text-xs font-semibold uppercase tracking-widest md:flex">
          <a href="/#why" className="hover:opacity-60">Why</a>
          <a href="/#services" className="hover:opacity-60">Services</a>
          <Link to="/work" className="hover:opacity-60">Work</Link>
          <Link to="/affiliates" className="hover:opacity-60">Affiliates</Link>
          <a href="/#contact" className="hover:opacity-60">Contact</a>
        </nav>
        <a
          href="/#contact"
          className="inline-flex items-center gap-1.5 bg-foreground px-4 py-2 text-[11px] font-semibold uppercase tracking-widest text-background transition hover:opacity-90"
        >
          <MessageCircle className="h-3.5 w-3.5" /> Quote
        </a>
        <button
          type="button"
          className="inline-flex h-10 w-10 items-center justify-center border border-foreground md:hidden"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          aria-controls="mobile-navigation"
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>
      <nav
        id="mobile-navigation"
        aria-label="Mobile navigation"
        className={`${menuOpen ? "grid" : "hidden"} border-t border-foreground md:hidden`}
      >
        <a href="/#why" onClick={() => setMenuOpen(false)} className="border-b border-foreground px-5 py-3 text-xs font-semibold uppercase tracking-widest">Why</a>
        <a href="/#services" onClick={() => setMenuOpen(false)} className="border-b border-foreground px-5 py-3 text-xs font-semibold uppercase tracking-widest">Services</a>
        <Link to="/work" onClick={() => setMenuOpen(false)} className="border-b border-foreground px-5 py-3 text-xs font-semibold uppercase tracking-widest">Work</Link>
        <Link to="/affiliates" onClick={() => setMenuOpen(false)} className="border-b border-foreground px-5 py-3 text-xs font-semibold uppercase tracking-widest">Affiliates</Link>
        <a href="/#contact" onClick={() => setMenuOpen(false)} className="px-5 py-3 text-xs font-semibold uppercase tracking-widest">Contact</a>
      </nav>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="bg-background">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-5 py-8 sm:flex-row">
        <div className="flex items-center gap-2">
          <img src={LOGO_URL} alt="" className="h-7 w-7 object-contain" />
          <span className="text-sm">ALTAIRAGENCY<span className="font-serif-accent">24</span></span>
        </div>
        <p className="text-[11px] uppercase tracking-widest text-foreground/60">
          © {new Date().getFullYear()} Altairwebs24 · Web Design & Development
        </p>
        <nav className="flex items-center gap-5">
          <Link to="/affiliates" className="text-[11px] uppercase tracking-widest text-foreground/60 hover:text-foreground">
            Affiliates
          </Link>
          <Link to="/auth" className="text-[11px] uppercase tracking-widest text-foreground/60 hover:text-foreground">
            Admin
          </Link>
        </nav>
      </div>
    </footer>
  );
}