"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

export default function Nav() {
  const admin = usePathname().startsWith("/admin");
  const [theme, setTheme] = useState("light");

  useEffect(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem("theme"); } catch {}
    setTheme(saved || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
  }, []);
  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);

  function toggle() {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    try { localStorage.setItem("theme", next); } catch {}
  }

  return (
    <nav>
      <Link href="/" className="brand"><span className="mark"><img src="/book.svg" alt="" width={20} height={20} /></span>MCQ Prep</Link>
      <Link href={admin ? "/admin" : "/"} className="muted">/ {admin ? "Admin" : "English"}</Link>
      <button className="ghost" onClick={toggle}>{theme === "light" ? "Light mode" : "Dark mode"}</button>
    </nav>
  );
}
