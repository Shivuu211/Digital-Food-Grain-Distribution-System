import React from "react";
import { Sun, Moon } from "lucide-react";
import { useTheme } from "../context/ThemeContext";

interface ThemeToggleProps {
  className?: string;
  variant?: "header" | "compact" | "pill";
  showLabel?: boolean;
}

export default function ThemeToggle({
  className = "",
  variant = "header",
  showLabel = false,
}: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  if (variant === "pill") {
    return (
      <button
        onClick={toggleTheme}
        aria-label={isDark ? "Switch to Light Theme" : "Switch to Dark Theme"}
        title={isDark ? "Switch to Light Theme" : "Switch to Dark Theme"}
        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold transition-all duration-200 border cursor-pointer ${
          isDark
            ? "bg-slate-800/90 text-amber-300 border-slate-700 hover:bg-slate-700"
            : "bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200"
        } ${className}`}
      >
        {isDark ? (
          <>
            <Sun className="w-3.5 h-3.5 text-amber-400" />
            <span>Light Mode</span>
          </>
        ) : (
          <>
            <Moon className="w-3.5 h-3.5 text-indigo-600" />
            <span>Dark Mode</span>
          </>
        )}
      </button>
    );
  }

  // Header style (default)
  return (
    <button
      onClick={toggleTheme}
      aria-label={isDark ? "Switch to Light Theme" : "Switch to Dark Theme"}
      title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
      className={`relative p-2 rounded-xl text-xs font-semibold transition-all duration-200 flex items-center justify-center cursor-pointer border ${
        isDark
          ? "bg-slate-800/80 text-amber-300 border-slate-700 hover:bg-slate-700 hover:text-amber-200"
          : "bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200 hover:text-slate-900"
      } ${className}`}
    >
      {isDark ? (
        <Sun className="w-4 h-4 text-amber-400 animate-in spin-in-90 duration-200" />
      ) : (
        <Moon className="w-4 h-4 text-slate-700 animate-in spin-in-90 duration-200" />
      )}
      {showLabel && (
        <span className="ml-1.5 text-xs">
          {isDark ? "Light" : "Dark"}
        </span>
      )}
    </button>
  );
}
