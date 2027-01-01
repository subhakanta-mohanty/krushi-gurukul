import { NavSection } from '../types/classroom';

interface HeaderProps {
  activeNav: NavSection;
  onSelectNav: (nav: NavSection) => void;
  onResetLab: () => void;
}

const NAV_ITEMS: Array<{ id: NavSection; label: string }> = [
  { id: 'labs', label: '3D Lab' },
  { id: 'photosynthesis', label: 'Photosynthesis' },
  { id: 'plan', label: 'Growth Plan' },
  { id: 'guide', label: 'Lab Suite' },
  { id: 'models', label: 'Farm Setups' },
];

export function Header({ activeNav, onSelectNav, onResetLab }: HeaderProps) {
  return (
    <header className="bg-light-surface-container-lowest/95 border-b border-light-outline-variant">
      <div className="max-w-[1840px] mx-auto px-3 sm:px-5 py-2 flex items-center justify-between gap-6">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onSelectNav('labs')}
          className="font-headline text-title-lg text-light-on-surface hover:text-light-primary transition-colors duration-150 ease-out whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary rounded-sm"
        >
          Krushi Gurukul
        </button>

        {/* Zone 2: Concise Single-Line Navigation Links */}
        <nav aria-label="Primary" className="hidden md:flex items-center gap-5">
          {NAV_ITEMS.map((item) => {
            const isActive = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onSelectNav(item.id)}
                className={
                  isActive
                    ? 'font-label text-label-md text-light-primary border-b-2 border-light-primary py-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150'
                    : 'font-label text-label-md text-light-on-surface-variant hover:text-light-on-surface py-1.5 border-b-2 border-transparent hover:border-light-outline/40 transition-colors duration-150 ease-out whitespace-nowrap shrink-0 cursor-pointer'
                }
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center shrink-0">
          {activeNav === 'labs' ? (
            <button
              type="button"
              onClick={onResetLab}
              title="Reset sliders, time, and water settings to defaults"
              className="ui-btn ui-btn-surface px-3.5 py-1.5 text-label-md hover:text-light-primary"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                restart_alt
              </span>
              <span>Reset Lab</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onSelectNav('labs')}
              className="ui-btn ui-btn-primary px-3.5 py-1.5 text-label-md"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                view_in_ar
              </span>
              <span>Open 3D Lab</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile compact nav row */}
      <nav
        aria-label="Mobile navigation"
        className="flex md:hidden items-center gap-5 px-3 sm:px-5 py-1.5 overflow-x-auto border-t border-light-outline-variant"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onSelectNav(item.id)}
              className={
                isActive
                  ? 'font-label text-label-md text-light-primary border-b-2 border-light-primary pb-1 whitespace-nowrap shrink-0'
                  : 'font-label text-label-md text-light-on-surface-variant hover:text-light-on-surface pb-1 whitespace-nowrap shrink-0'
              }
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
