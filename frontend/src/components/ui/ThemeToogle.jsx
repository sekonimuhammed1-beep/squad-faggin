
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext.jsx';

export default function ThemeToggle({ className = '' }) {
  const { isDark, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${isDark ? 'light' : 'dark'} mode`}
      title={`Switch to ${isDark ? 'light' : 'dark'} mode`}
      className={`
        inline-flex items-center justify-center
        w-10 h-10 rounded-xl
        border border-slate-200 dark:border-slate-700
        bg-white dark:bg-slate-800
        text-slate-700 dark:text-slate-200
        hover:bg-slate-100 dark:hover:bg-slate-700
        transition-colors duration-200
        focus:outline-none focus:ring-2
        focus:ring-brand focus:ring-offset-2
        dark:focus:ring-offset-slate-900
        ${className}
      `}
    >
      {isDark ? (
        <Sun size={19} aria-hidden="true" />
      ) : (
        <Moon size={19} aria-hidden="true" />
      )}
    </button>
  );
}
