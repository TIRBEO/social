"use client";

import { useRef, useState } from "react";

export function AccountsCard() {
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const accountTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  return (
    <div style={{ position: "relative" }} onMouseEnter={() => { if (accountTimer.current) clearTimeout(accountTimer.current); accountTimer.current = setTimeout(() => setAccountMenuOpen(true), 600); }} onMouseLeave={() => { if (accountTimer.current) clearTimeout(accountTimer.current); accountTimer.current = setTimeout(() => setAccountMenuOpen(false), 600); }}>
    <div className="x-widget" style={{ padding: "4px 0" }}>
      <div className="x-widget-head" style={{ padding: "16px 24px 10px" }}><h2 style={{ fontSize: 30, fontWeight: 800 }}>Accounts</h2></div>
      <button type="button" onClick={() => setAccountMenuOpen((v) => !v)} style={{ display: "flex", alignItems: "center", gap: 18, width: "100%", padding: "20px 24px 26px", background: "transparent", border: "none", cursor: "pointer", textAlign: "left" }}>
        <img src="/default-avatar.svg" alt="" style={{ width: 72, height: 72, borderRadius: "50%" }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 800, color: "#fff", fontSize: 28 }}>Bishnu Neupane</div>
          <div style={{ color: "#71767B", fontSize: 22, fontWeight: 500 }}>@you</div>
        </div>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ transform: accountMenuOpen ? "rotate(180deg)" : "none", transition: "transform 150ms" }}><path d="M6 9l6 6 6-6" /></svg>
      </button>
    </div>

    {accountMenuOpen && (
    <div className="x-widget" style={{ position: "absolute", top: "100%", left: 0, right: 0, zIndex: 50, marginTop: 6, boxShadow: "0 16px 40px rgba(0,0,0,0.7)", padding: "8px 0", borderRadius: 20, background: "#000", border: "1px solid #2f3336" }}>
      <div className="x-widget-head" style={{ padding: "18px 24px 12px" }}><h2 style={{ fontSize: 30, fontWeight: 800 }}>Switch account</h2></div>
      <button type="button" onClick={() => setAccountMenuOpen(false)} style={{ display: "flex", alignItems: "center", gap: 18, width: "100%", padding: "18px 24px", background: "transparent", border: "none", cursor: "pointer", textAlign: "left" }}>
        <img src="/default-avatar.svg" alt="" style={{ width: 64, height: 64, borderRadius: "50%" }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 800, color: "#fff", fontSize: 26 }}>Bishnu Neupane</div>
          <div style={{ color: "#71767B", fontSize: 20 }}>@you</div>
        </div>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#1d9bf0" strokeWidth="3"><path d="M5 13l4 4L19 7" /></svg>
      </button>
      <button type="button" onClick={() => setAccountMenuOpen(false)} style={{ display: "flex", alignItems: "center", gap: 18, width: "100%", padding: "18px 24px", background: "transparent", border: "none", cursor: "pointer", textAlign: "left" }}>
        <div style={{ width: 64, height: 64, borderRadius: "50%", background: "#16181c", border: "1px solid #2f3336", display: "grid", placeItems: "center", color: "#fff", fontSize: 38, fontWeight: 300 }}>+</div>
        <div style={{ color: "#fff", fontSize: 26, fontWeight: 500 }}>Add an existing account</div>
      </button>
    </div>
    )}
    </div>
  );
}
