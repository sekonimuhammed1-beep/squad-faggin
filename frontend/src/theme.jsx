
import { createContext, useContext, useEffect, useState } from 'react';

const ThemeContext = createContext(null);

export const useTheme = () => {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error('useTheme must be used within ThemeProvider');
  }

  return context;
};

export function ThemeProvider({ children }) {
  const [dark, setDark] = useState(() => {
    try {
      return localStorage.getItem('oja_theme') === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const root = document.documentElement;

    root.classList.toggle('dark', dark);
    root.style.colorScheme = dark ? 'dark' : 'light';

    try {
      localStorage.setItem('oja_theme', dark ? 'dark' : 'light');
    } catch {
      // Theme remains functional without local storage.
    }
  }, [dark]);

  const theme = dark ? 'dark' : 'light';

  const setTheme = (mode) => {
    if (mode === 'dark') setDark(true);
    if (mode === 'light') setDark(false);
  };

  const toggle = () => setDark((current) => !current);

  return (
    <ThemeContext.Provider value={{ dark, theme, setTheme, toggle }}>
      {children}
    </ThemeContext.Provider>
  );
}
