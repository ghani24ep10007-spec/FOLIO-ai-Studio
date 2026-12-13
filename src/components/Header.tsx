import { Plus } from 'lucide-react';

export type NavSection = 'all' | 'photo' | 'note' | 'collections';

interface HeaderProps {
  activeView: NavSection;
  onSelectView: (view: NavSection) => void;
  onOpenCapture: () => void;
}

export function Header({
  activeView,
  onSelectView,
  onOpenCapture,
}: HeaderProps) {
  const navItems: Array<{ id: NavSection; label: string }> = [
    { id: 'all', label: 'Board' },
    { id: 'photo', label: 'Photos' },
    { id: 'note', label: 'Notes' },
    { id: 'collections', label: 'Collections' },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-[#E4DFD5] bg-[#F7F5F0]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-8 px-6 py-4 md:px-10">
        <button
          type="button"
          onClick={() => onSelectView('all')}
          className="font-serif text-xl font-medium tracking-tight text-[#171614] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2563EB]"
        >
          Folio
        </button>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-7 md:flex"
        >
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                className={`relative py-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2563EB] ${
                  isActive
                    ? 'text-[#171614]'
                    : 'text-[#6E6A63] hover:text-[#171614]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-0.5 h-[1.5px] bg-[#2563EB]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={onOpenCapture}
            className="inline-flex items-center gap-2 rounded-lg bg-[#171614] px-4 py-2 text-sm font-medium text-[#FCFBF8] whitespace-nowrap shrink-0 transition-colors duration-150 hover:bg-[#2563EB] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add to Board</span>
          </button>
        </div>
      </div>
    </header>
  );
}
