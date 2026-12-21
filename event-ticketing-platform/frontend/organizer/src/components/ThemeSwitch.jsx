import { useState } from "react";
import { Moon, Sun } from "lucide-react";

export default function ThemeSwitch() {
  const [nightMode, setNightMode] = useState(document.documentElement.dataset.theme === "night");

  function toggleTheme() {
    const nextNightMode = !nightMode;
    setNightMode(nextNightMode);

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (nextNightMode) {
      document.documentElement.dataset.theme = "night";
      if (metaTheme) {
        metaTheme.content = "#14213D";
      }
    } else {
      document.documentElement.dataset.theme = "day";
      if (metaTheme) {
        metaTheme.content = "#F4EDE0";
      }
    }
  }

  return (
    <button
      type="button"
      className="button icon-button theme-switch"
      aria-label="Night mode"
      aria-pressed={nightMode}
      title={nightMode ? "Switch to day mode" : "Switch to night mode"}
      onClick={toggleTheme}
    >
      {nightMode ? <Sun size={17} aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />}
    </button>
  );
}
