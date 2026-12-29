import { useMemo } from 'react';
import {
  Bookmark,
  BookText,
  Calendar,
  CheckSquare,
  Flame,
  Lock,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import { useStore } from '../../store/useStore';
import { computeDiaryStats } from '../../utils/diaryStats';
import { PWAInstallButton } from './PWAInstallButton';

export function HUD() {
  const entries = useStore((s) => s.entries);
  const settings = useStore((s) => s.settings);
  const saveStatus = useStore((s) => s.saveStatus);
  const searchQuery = useStore((s) => s.searchQuery);
  const bookmarkedOnly = useStore((s) => s.bookmarkedOnly);
  const activeModal = useStore((s) => s.activeModal);

  const setSearchQuery = useStore((s) => s.setSearchQuery);
  const setBookmarkedOnly = useStore((s) => s.setBookmarkedOnly);
  const createEntry = useStore((s) => s.createEntry);
  const setActiveModal = useStore((s) => s.setActiveModal);
  const updateSettings = useStore((s) => s.updateSettings);
  const lock = useStore((s) => s.lock);

  const stats = useMemo(() => computeDiaryStats(entries), [entries]);
  const collapsed = Boolean(settings.sidebarCollapsed);

  const toggleSidebar = () => {
    void updateSettings({ sidebarCollapsed: !collapsed });
  };

  const navItemClass = (active: boolean) =>
    `w-full h-10 rounded-lg flex items-center gap-3 px-2.5 text-sm font-medium transition whitespace-nowrap ${
      active
        ? 'bg-[#E7EDE8] text-[#283F32]'
        : 'text-[#5C544B] hover:bg-[#ECE6DA] hover:text-[#24201C]'
    } ${collapsed ? 'justify-center px-0' : ''}`;

  return (
    <>
      {/* Slim 3-zone top bar */}
      <header className="fixed top-0 left-0 right-0 z-30 h-14 px-4 sm:px-5 flex items-center justify-between gap-4 bg-[#FAF7F2] border-b border-[#DFD8CD]">
        {/* Zone 1: Wordmark */}
        <div className="flex items-center gap-3 shrink-0">
          <span className="font-editorial text-xl font-semibold tracking-tight text-[#24201C] whitespace-nowrap">
            PastelPage
          </span>
          {saveStatus === 'saving' && (
            <span className="hidden md:inline text-xs text-[#7D7367] whitespace-nowrap">Saving…</span>
          )}
          {saveStatus === 'saved' && (
            <span className="hidden md:inline text-xs text-[#3F5B4B] whitespace-nowrap">Saved locally</span>
          )}
        </div>

        {/* Zone 2: Clean search bar (tablet & desktop) */}
        <div className="flex-1 max-w-sm hidden sm:flex items-center relative">
          <Search className="w-3.5 h-3.5 text-[#857B6F] absolute left-3 pointer-events-none" aria-hidden="true" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search entries, tags, moods…"
            aria-label="Search diary entries"
            className="w-full h-9 pl-9 pr-8 rounded-lg bg-[#F1ECE3] border border-transparent focus:border-[#3F5B4B] focus:bg-white text-xs text-[#24201C] placeholder:text-[#857B6F] focus:outline-none transition"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-2 w-5 h-5 rounded-full flex items-center justify-center text-[#7D7367] hover:text-[#24201C]"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* Zone 3: Primary actions */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden lg:block">
            <PWAInstallButton />
          </div>

          <button
            type="button"
            onClick={() => setActiveModal('settings')}
            aria-label="Open settings"
            className="sm:hidden w-9 h-9 rounded-lg flex items-center justify-center text-[#5C544B] hover:bg-[#ECE6DA] transition"
          >
            <Settings className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => void createEntry()}
            aria-label="Create new diary page"
            className="h-9 px-3 sm:px-3.5 rounded-lg bg-[#3F5B4B] text-[#FAF7F2] text-xs font-medium hover:bg-[#31493B] active:scale-[0.98] transition flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>New</span>
            <span className="hidden sm:inline">Page</span>
          </button>

          <button
            type="button"
            onClick={lock}
            aria-label="Quick lock diary"
            title="Lock journal"
            className="h-9 w-9 rounded-lg border border-[#D7CFC2] text-[#4D453D] hover:bg-[#ECE6DA] hover:text-[#24201C] transition flex items-center justify-center shrink-0"
          >
            <Lock className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Collapsible Desktop Left Sidebar */}
      <aside
        aria-label="Journal navigation"
        className={`hidden sm:flex fixed top-14 left-0 bottom-0 z-20 flex-col justify-between bg-[#F7F3EC] border-r border-[#DFD8CD] py-4 px-2.5 transition-[width] duration-200 ${
          collapsed ? 'w-16' : 'w-52'
        }`}
      >
        <nav className="space-y-1">
          <button
            type="button"
            onClick={() => setActiveModal('index')}
            title="Entries"
            aria-label="Entries index"
            className={navItemClass(activeModal === 'index')}
          >
            <BookText className="w-4 h-4 shrink-0" aria-hidden="true" />
            {!collapsed && (
              <span className="flex-1 flex items-center justify-between min-w-0">
                <span className="truncate">Entries</span>
                <span className="text-xs font-tabular text-[#857B6F]">{stats.totalEntries}</span>
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveModal('calendar')}
            title="Calendar"
            aria-label="Open calendar"
            className={navItemClass(activeModal === 'calendar')}
          >
            <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />
            {!collapsed && <span className="truncate">Calendar</span>}
          </button>

          <button
            type="button"
            onClick={() => setBookmarkedOnly(!bookmarkedOnly)}
            title="Bookmarks"
            aria-label="Filter bookmarked pages"
            aria-pressed={bookmarkedOnly}
            className={navItemClass(bookmarkedOnly)}
          >
            <Bookmark
              className="w-4 h-4 shrink-0"
              fill={bookmarkedOnly ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
            {!collapsed && (
              <span className="flex-1 flex items-center justify-between min-w-0">
                <span className="truncate">Bookmarks</span>
                <span className="text-xs font-tabular text-[#857B6F]">{stats.bookmarkedCount}</span>
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveModal('stats')}
            title="Writing Streak"
            aria-label="Writing streak"
            className={navItemClass(activeModal === 'stats')}
          >
            <Flame className="w-4 h-4 shrink-0 text-[#A68653]" aria-hidden="true" />
            {!collapsed && (
              <span className="flex-1 flex items-center justify-between min-w-0">
                <span className="truncate">Streak</span>
                <span className="text-xs font-tabular text-[#857B6F]">{stats.currentStreak}d</span>
              </span>
            )}
          </button>

          <div className="my-2 border-t border-[#E5DDD0]" aria-hidden="true" />

          <button
            type="button"
            onClick={() => setActiveModal('ai')}
            title="Reflect"
            aria-label="Open reflection prompts"
            className={navItemClass(activeModal === 'ai')}
          >
            <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
            {!collapsed && <span className="truncate">Reflect</span>}
          </button>

          <button
            type="button"
            onClick={() => setActiveModal('tasks')}
            title="Tasks"
            aria-label="Open Google Tasks"
            className={navItemClass(activeModal === 'tasks')}
          >
            <CheckSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
            {!collapsed && <span className="truncate">Tasks</span>}
          </button>
        </nav>

        <div className="space-y-1 pt-3 border-t border-[#E5DDD0]">
          <button
            type="button"
            onClick={() => setActiveModal('settings')}
            title="Settings"
            aria-label="Open settings"
            className={navItemClass(activeModal === 'settings')}
          >
            <Settings className="w-4 h-4 shrink-0" aria-hidden="true" />
            {!collapsed && <span className="truncate">Settings</span>}
          </button>

          <button
            type="button"
            onClick={toggleSidebar}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={navItemClass(false)}
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <>
                <PanelLeftClose className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">Collapse</span>
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Mobile bottom navigation bar */}
      <nav
        aria-label="Mobile diary navigation"
        className="sm:hidden fixed bottom-0 left-0 right-0 z-30 h-14 px-1 bg-[#FAF7F2] border-t border-[#DFD8CD] grid grid-cols-5 items-center"
      >
        <button
          type="button"
          onClick={() => setActiveModal('index')}
          aria-label="Entries"
          className={`h-12 flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
            activeModal === 'index' ? 'text-[#3F5B4B]' : 'text-[#5C544B]'
          }`}
        >
          <BookText className="w-4 h-4" />
          <span>Entries</span>
        </button>
        <button
          type="button"
          onClick={() => setBookmarkedOnly(!bookmarkedOnly)}
          aria-label="Bookmarks"
          aria-pressed={bookmarkedOnly}
          className={`h-12 flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
            bookmarkedOnly ? 'text-[#3F5B4B]' : 'text-[#5C544B]'
          }`}
        >
          <Bookmark className="w-4 h-4" fill={bookmarkedOnly ? 'currentColor' : 'none'} />
          <span>Saved</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveModal('calendar')}
          aria-label="Calendar"
          className={`h-12 flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
            activeModal === 'calendar' ? 'text-[#3F5B4B]' : 'text-[#5C544B]'
          }`}
        >
          <Calendar className="w-4 h-4" />
          <span>Calendar</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveModal('stats')}
          aria-label="Streak"
          className={`h-12 flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
            activeModal === 'stats' ? 'text-[#3F5B4B]' : 'text-[#5C544B]'
          }`}
        >
          <Flame className="w-4 h-4 text-[#A68653]" />
          <span className="font-tabular">{stats.currentStreak} Streak</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveModal('tasks')}
          aria-label="Tasks"
          className={`h-12 flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
            activeModal === 'tasks' ? 'text-[#3F5B4B]' : 'text-[#5C544B]'
          }`}
        >
          <CheckSquare className="w-4 h-4" />
          <span>Tasks</span>
        </button>
      </nav>
    </>
  );
}
