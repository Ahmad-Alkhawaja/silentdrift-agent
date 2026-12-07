import { type ReactNode } from 'react';
import { Link, useLocation } from 'wouter';
import { Activity, BookOpen, Download, ScrollText, Languages, Moon, Sun } from 'lucide-react';
import { usePreferences } from '@/lib/preferences';

const NAV = [
  { href: '/', label: 'Monitor', icon: Activity },
  { href: '/audit', label: 'Decision audit', icon: ScrollText },
  { href: '/methodology', label: 'Methodology', icon: BookOpen },
];

export function Shell({ children }: { children: ReactNode }) {
  const [loc] = useLocation();
  const { language, theme, toggleLanguage, toggleTheme, t } = usePreferences();
  return (
    <div className="min-h-[100dvh] flex flex-col md:flex-row">
      <aside className="md:w-60 shrink-0 bg-sidebar text-sidebar-foreground flex md:flex-col md:sticky md:top-0 md:h-[100dvh]">
        <div className="px-5 py-5 hidden md:block">
          <div className="flex items-center gap-2">
            <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden>
              <path d="M2 17 C7 17 8 9 13 9 S19 13 24 5" fill="none" stroke="hsl(var(--sidebar-primary))" strokeWidth="2.2" strokeLinecap="round" />
              <path d="M2 21 H24" stroke="currentColor" strokeOpacity=".3" strokeDasharray="2 3" />
            </svg>
            <span className="display text-xl">SilentDrift</span>
          </div>
          <p className="mt-1 text-[11px] uppercase tracking-[0.18em] text-sidebar-foreground/70">{t('Agent / early warning')}</p>
        </div>
        <nav className="flex md:flex-col gap-1 p-2 md:px-3 flex-1 overflow-x-auto">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = loc === href;
            return (
              <Link
                key={href}
                href={href}
                data-testid={`link-${label.split(' ')[0].toLowerCase()}`}
                className={`flex items-center gap-2.5 rounded-md px-3 py-2 text-sm whitespace-nowrap transition-colors ${active ? 'bg-sidebar-accent text-sidebar-accent-foreground' : 'text-sidebar-foreground/65 hover:text-sidebar-foreground hover:bg-sidebar-accent/50'}`}
              >
                <Icon className={`h-4 w-4 ${active ? 'text-sidebar-primary' : ''}`} />
                {t(label)}
              </Link>
            );
          })}
        </nav>
        <div className="hidden md:block p-4 space-y-3 text-[11px] leading-relaxed text-sidebar-foreground/55">
          <a
            href="/api/dataset"
            download
            data-testid="link-download-dataset"
            className="flex items-center gap-2 rounded-md border border-sidebar-border px-3 py-2 text-sidebar-foreground/85 hover:bg-sidebar-accent"
          >
            <Download className="h-3.5 w-3.5" /> {t('Synthetic dataset (CSV)')}
          </a>
          <p>{t('RoboCraft 2.0.0 · SMB track')}</p>
          <p>{t('Synthetic data. Likelihoods are heuristic and unvalidated.')}</p>
        </div>
      </aside>
      <main className="flex-1 min-w-0">
        <header className="preferences-bar">
          <span className="text-xs text-muted-foreground hidden sm:block">SilentDrift <span className="opacity-50">/</span> {t('Agent / early warning')}</span>
          <div className="flex items-center gap-2 ms-auto">
            <button type="button" className="preference-toggle" onClick={toggleLanguage}
              data-testid="button-language" aria-label={language === 'en' ? 'Switch to Arabic' : 'التبديل إلى الإنجليزية'}
              aria-pressed={language === 'ar'}>
              <Languages size={15} aria-hidden="true" />
              <span dir="ltr"><span lang="en" className={language === 'en' ? 'selected' : ''}>EN</span><span className="px-1.5 opacity-40">/</span><span lang="ar" className={language === 'ar' ? 'selected' : ''}>عربي</span></span>
            </button>
            <button type="button" className="preference-toggle" onClick={toggleTheme}
              data-testid="button-theme" aria-pressed={theme === 'dark'}
              aria-label={language === 'ar' ? (theme === 'light' ? 'تفعيل الوضع الداكن' : 'تفعيل الوضع الفاتح') : (theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode')}>
              {theme === 'dark' ? <Moon size={15} aria-hidden="true" /> : <Sun size={15} aria-hidden="true" />}
              <span><span className={theme === 'dark' ? 'selected' : ''}>{language === 'ar' ? 'داكن' : 'Dark'}</span><span className="px-1.5 opacity-40">/</span><span className={theme === 'light' ? 'selected' : ''}>{language === 'ar' ? 'فاتح' : 'Light'}</span></span>
            </button>
          </div>
        </header>
        {children}
      </main>
    </div>
  );
}
