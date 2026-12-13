import { Check, CheckCircle2, Moon, Sun } from 'lucide-react';
import { useTheme } from '@/components/ThemeProvider';
import { cn } from '@/utils/format';

interface ThemeCardSpec {
  id: 'obsidian' | 'pearl';
  mode: 'dark' | 'light';
  title: string;
  subtitle: string;
  palette: {
    main: string;
    sidebar: string;
    header: string;
    card: string;
    secondary: string;
    textPrimary: string;
    textSecondary: string;
    border: string;
    accent: string;
    hover: string;
  };
}

const THEME_CARDS: ThemeCardSpec[] = [
  {
    id: 'obsidian',
    mode: 'dark',
    title: 'Obsidian Black',
    subtitle: 'True-black surfaces, subtle charcoal borders & violet accent',
    palette: {
      main: '#0A0A0A',
      sidebar: '#111111',
      header: '#101010',
      card: '#181818',
      secondary: '#202020',
      textPrimary: '#F5F5F5',
      textSecondary: '#A3A3A3',
      border: '#2C2C2C',
      accent: '#8B5CF6',
      hover: '#252525',
    },
  },
  {
    id: 'pearl',
    mode: 'light',
    title: 'Pearl Platinum',
    subtitle: 'Pearl-white surfaces, platinum depth & crisp cobalt accent',
    palette: {
      main: '#F5F6F8',
      sidebar: '#FFFFFF',
      header: '#FFFFFF',
      card: '#FFFFFF',
      secondary: '#EEF1F5',
      textPrimary: '#171717',
      textSecondary: '#64748B',
      border: '#E2E5EB',
      accent: '#2563EB',
      hover: '#F0F3F8',
    },
  },
];

export function ThemePreviewCards() {
  const { resolvedTheme, theme, setTheme } = useTheme();

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {THEME_CARDS.map((card) => {
        const isSelected = resolvedTheme === card.id;
        const p = card.palette;

        return (
          <button
            key={card.id}
            type="button"
            onClick={() => setTheme(card.mode)}
            aria-pressed={isSelected}
            className={cn(
              'group relative flex flex-col overflow-hidden rounded-2xl border p-3 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              isSelected
                ? 'border-primary bg-primary/5 ring-2 ring-primary/25'
                : 'border-border bg-secondary/40 hover:border-primary/40 hover:bg-hoverSurface',
            )}
          >
            {/* Miniature Dashboard Mockup */}
            <div
              className="relative mb-3 flex h-40 w-full overflow-hidden rounded-xl border shadow-sm"
              style={{
                backgroundColor: p.main,
                borderColor: p.border,
              }}
            >
              {/* Miniature Sidebar */}
              <div
                className="flex w-16 shrink-0 flex-col justify-between border-r p-2"
                style={{
                  backgroundColor: p.sidebar,
                  borderColor: p.border,
                }}
              >
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="h-3 w-3 rounded"
                      style={{ backgroundColor: p.accent }}
                    />
                    <span
                      className="h-1.5 w-8 rounded-full"
                      style={{ backgroundColor: p.textPrimary, opacity: 0.85 }}
                    />
                  </div>

                  <div className="space-y-1.5 pt-1">
                    {/* Active Nav Item */}
                    <div
                      className="flex items-center gap-1.5 rounded-md px-1.5 py-1"
                      style={{
                        backgroundColor: p.hover,
                        borderLeft: `2px solid ${p.accent}`,
                      }}
                    >
                      <span
                        className="h-1.5 w-8 rounded-full"
                        style={{ backgroundColor: p.textPrimary }}
                      />
                    </div>
                    <div className="px-1.5 py-0.5">
                      <span
                        className="block h-1.5 w-7 rounded-full"
                        style={{ backgroundColor: p.textSecondary, opacity: 0.5 }}
                      />
                    </div>
                    <div className="px-1.5 py-0.5">
                      <span
                        className="block h-1.5 w-9 rounded-full"
                        style={{ backgroundColor: p.textSecondary, opacity: 0.45 }}
                      />
                    </div>
                    <div className="px-1.5 py-0.5">
                      <span
                        className="block h-1.5 w-6 rounded-full"
                        style={{ backgroundColor: p.textSecondary, opacity: 0.4 }}
                      />
                    </div>
                  </div>
                </div>

                <div
                  className="h-3 w-full rounded"
                  style={{
                    backgroundColor: p.secondary,
                    border: `1px solid ${p.border}`,
                  }}
                />
              </div>

              {/* Miniature Main Column */}
              <div className="flex min-w-0 flex-1 flex-col">
                {/* Miniature Header */}
                <div
                  className="flex h-7 items-center justify-between border-b px-2.5"
                  style={{
                    backgroundColor: p.header,
                    borderColor: p.border,
                  }}
                >
                  <div className="flex items-center gap-1">
                    <span
                      className="h-2.5 w-8 rounded-full"
                      style={{ backgroundColor: p.accent }}
                    />
                    <span
                      className="h-2.5 w-6 rounded-full"
                      style={{ backgroundColor: p.secondary }}
                    />
                  </div>
                  <div className="flex items-center gap-1">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: p.textSecondary, opacity: 0.6 }}
                    />
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: p.secondary }}
                    />
                  </div>
                </div>

                {/* Miniature Dashboard Workspace */}
                <div className="flex-1 space-y-2 p-2.5">
                  {/* Top Metric Row */}
                  <div className="grid grid-cols-3 gap-1.5">
                    {[62, 48, 82].map((pct, i) => (
                      <div
                        key={i}
                        className="rounded-lg border p-1.5"
                        style={{
                          backgroundColor: p.card,
                          borderColor: p.border,
                        }}
                      >
                        <div
                          className="h-1 w-6 rounded-full"
                          style={{ backgroundColor: p.textSecondary, opacity: 0.65 }}
                        />
                        <div
                          className="mt-1.5 h-2 w-8 rounded-full"
                          style={{ backgroundColor: p.textPrimary }}
                        />
                        <div
                          className="mt-1.5 h-1 w-full overflow-hidden rounded-full"
                          style={{ backgroundColor: p.secondary }}
                        >
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: p.accent,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Miniature Chart Card */}
                  <div
                    className="flex h-16 items-end justify-between gap-1.5 rounded-lg border p-2"
                    style={{
                      backgroundColor: p.card,
                      borderColor: p.border,
                    }}
                  >
                    {[38, 65, 52, 84, 70, 92, 60, 75].map((h, idx) => (
                      <div
                        key={idx}
                        className="flex-1 rounded-t"
                        style={{
                          height: `${h}%`,
                          backgroundColor: p.accent,
                          opacity: idx === 5 ? 1 : 0.72,
                        }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Selected Checkmark Overlay */}
              {isSelected && (
                <div
                  className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full text-white shadow"
                  style={{ backgroundColor: p.accent }}
                >
                  <Check className="h-3 w-3 stroke-[3]" />
                </div>
              )}
            </div>

            {/* Card Footer Meta */}
            <div className="flex w-full items-start justify-between gap-2 px-0.5">
              <div>
                <div className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                  {card.id === 'obsidian' ? (
                    <Moon className="h-3.5 w-3.5 text-primary" />
                  ) : (
                    <Sun className="h-3.5 w-3.5 text-primary" />
                  )}
                  <span>{card.title}</span>
                </div>
                <p className="mt-0.5 text-[11px] text-muted-foreground">{card.subtitle}</p>
              </div>

              {isSelected && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/12 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-3 w-3" />
                  Selected{theme === 'system' ? ' (Auto)' : ''}
                </span>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
}
