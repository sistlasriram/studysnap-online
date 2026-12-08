import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme, type ThemePreference } from '../lib/themeContext';

interface ThemeToggleProps {
  variant?: 'segmented' | 'compact';
}

export function ThemeToggle({ variant = 'segmented' }: ThemeToggleProps) {
  const { isDark, setTheme, toggleTheme } = useTheme();

  if (variant === 'compact') {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-[#0B192C] dark:text-slate-100 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
      >
        {isDark ? (
          <>
            <Sun className="w-3.5 h-3.5 text-amber-400" />
            <span>Light</span>
          </>
        ) : (
          <>
            <Moon className="w-3.5 h-3.5 text-teal-700" />
            <span>Dark</span>
          </>
        )}
      </button>
    );
  }

  return (
    <div
      role="group"
      aria-label="Color theme"
      className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 rounded-lg shrink-0"
    >
      <button
        type="button"
        onClick={() => setTheme('light')}
        aria-pressed={!isDark}
        title="Light Mode"
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
          !isDark
            ? 'bg-white text-[#0B192C] shadow-xs'
            : 'text-slate-400 hover:text-white'
        }`}
      >
        <Sun className={`w-3.5 h-3.5 ${!isDark ? 'text-amber-500' : 'text-slate-400'}`} />
        <span className="hidden sm:inline">Light</span>
      </button>
      <button
        type="button"
        onClick={() => setTheme('dark')}
        aria-pressed={isDark}
        title="Dark Mode"
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
          isDark
            ? 'bg-[#0B192C] text-teal-300 shadow-xs'
            : 'text-slate-600 hover:text-[#0B192C]'
        }`}
      >
        <Moon className={`w-3.5 h-3.5 ${isDark ? 'text-teal-300' : 'text-slate-500'}`} />
        <span className="hidden sm:inline">Dark</span>
      </button>
    </div>
  );
}

const THEME_OPTIONS: {
  id: ThemePreference;
  label: string;
  description: string;
  icon: typeof Sun;
}[] = [
  {
    id: 'light',
    label: 'Light Mode',
    description: 'Daylight Studio architectural paper',
    icon: Sun,
  },
  {
    id: 'dark',
    label: 'Dark Mode',
    description: 'Night Study deep midnight ink',
    icon: Moon,
  },
  {
    id: 'system',
    label: 'System',
    description: 'Matches your device appearance',
    icon: Monitor,
  },
];

export function ThemePreferenceCards() {
  const { theme, setTheme } = useTheme();

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      {THEME_OPTIONS.map((opt) => {
        const Icon = opt.icon;
        const selected = theme === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => setTheme(opt.id)}
            aria-pressed={selected}
            className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
              selected
                ? 'border-teal-600 dark:border-teal-400 bg-teal-50/70 dark:bg-teal-950/50'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <Icon
                className={`w-4 h-4 ${
                  selected
                    ? 'text-teal-700 dark:text-teal-300'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              />
              {selected && (
                <span className="text-[11px] font-semibold text-teal-700 dark:text-teal-300">
                  Active
                </span>
              )}
            </div>
            <p className="text-sm font-semibold text-[#0B192C] dark:text-white">{opt.label}</p>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">{opt.description}</p>
          </button>
        );
      })}
    </div>
  );
}
