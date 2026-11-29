"use client";
import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

// Comic "newsprint" (light) is the default look; "dark" is the night-city variant.
export function ThemeToggle() {
  const [light, setLight] = useState(true);
  useEffect(() => {
    let saved = true;
    try { saved = localStorage.getItem("wayfare-theme") !== "dark"; } catch { /* Storage can be unavailable in private contexts. */ }
    setLight(saved);
    document.documentElement.dataset.theme = saved ? "light" : "dark";
  }, []);
  return <button className="icon-button theme-toggle" type="button" aria-label={light ? "Switch to night theme" : "Switch to newsprint theme"} onClick={() => {
    const next = !light; setLight(next);
    document.documentElement.dataset.theme = next ? "light" : "dark";
    try { localStorage.setItem("wayfare-theme", next ? "light" : "dark"); } catch { /* Theme still works for this page. */ }
  }}>{light ? <Moon size={18} /> : <Sun size={18} />}</button>;
}
