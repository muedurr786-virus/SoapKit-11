import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Folder,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { ApiRequest, HistoryEntry } from '../types/api';
import { methodColorClass, statusColorClass } from '../lib/http';

interface SidebarProps {
  requests: ApiRequest[];
  history: HistoryEntry[];
  activeId: string;
  searchInputRef?: React.RefObject<HTMLInputElement | null>;
  onSelectRequest: (req: ApiRequest) => void;
  onSelectHistory: (entry: HistoryEntry) => void;
  onNewRest: (collection?: string) => void;
  onNewSoap: (collection?: string) => void;
  onDeleteRequest: (id: string) => void;
  onDeleteHistory: (id: string) => void;
  onClearHistory: () => void;
}

type FilterMode = 'all' | 'rest' | 'soap';

function formatRelativeTime(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function Sidebar({
  requests,
  history,
  activeId,
  searchInputRef,
  onSelectRequest,
  onSelectHistory,
  onNewRest,
  onNewSoap,
  onDeleteRequest,
  onDeleteHistory,
  onClearHistory,
}: SidebarProps) {
  const [query, setQuery] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [historyOpen, setHistoryOpen] = useState(true);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const normalizedQuery = query.trim().toLowerCase();

  const groupedRequests = useMemo(() => {
    const filtered = requests.filter((r) => {
      if (filterMode !== 'all' && r.protocol !== filterMode) return false;
      if (!normalizedQuery) return true;
      return (
        r.name.toLowerCase().includes(normalizedQuery) ||
        r.url.toLowerCase().includes(normalizedQuery) ||
        r.collection.toLowerCase().includes(normalizedQuery)
      );
    });

    const map = new Map<string, ApiRequest[]>();
    for (const req of filtered) {
      const group = req.collection?.trim() || 'General';
      const list = map.get(group) || [];
      list.push(req);
      map.set(group, list);
    }

    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [requests, filterMode, normalizedQuery]);

  const filteredHistory = useMemo(() => {
    return history.filter((h) => {
      if (filterMode !== 'all' && h.protocol !== filterMode) return false;
      if (!normalizedQuery) return true;
      return (
        h.name.toLowerCase().includes(normalizedQuery) ||
        h.url.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [history, filterMode, normalizedQuery]);

  const toggleGroup = (name: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [name]: !prev[name] }));
  };

  return (
    <aside className="w-[268px] shrink-0 h-full flex flex-col border-r border-neutral-200 dark:border-white/[0.08] bg-neutral-50/70 dark:bg-[#121417] select-none">
      {/* Create Actions */}
      <div className="p-3 pb-2.5 flex items-center gap-2">
        <button
          type="button"
          onClick={() => onNewRest()}
          className="flex-1 h-8 inline-flex items-center justify-center gap-1.5 rounded-md border border-neutral-200 dark:border-white/[0.1] bg-white dark:bg-[#181b1f] text-[12.5px] font-medium text-neutral-800 dark:text-neutral-200 hover:border-neutral-300 dark:hover:border-white/[0.2] transition-colors cursor-pointer whitespace-nowrap"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>REST</span>
        </button>
        <button
          type="button"
          onClick={() => onNewSoap()}
          className="flex-1 h-8 inline-flex items-center justify-center gap-1.5 rounded-md border border-neutral-200 dark:border-white/[0.1] bg-white dark:bg-[#181b1f] text-[12.5px] font-medium text-neutral-800 dark:text-neutral-200 hover:border-neutral-300 dark:hover:border-white/[0.2] transition-colors cursor-pointer whitespace-nowrap"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>SOAP</span>
        </button>
      </div>

      {/* Search */}
      <div className="px-3 pb-2.5">
        <div className="relative flex items-center">
          <Search className="h-3.5 w-3.5 text-neutral-400 absolute left-2.5 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search requests…"
            autoComplete="off"
            className="w-full h-8 pl-8 pr-7 rounded-md border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#0e1012] text-[12.5px] text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:border-emerald-500/70 transition-colors"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-2 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Protocol Filter */}
      <div className="px-3 pb-3 border-b border-neutral-200 dark:border-white/[0.07]">
        <div className="grid grid-cols-3 gap-0.5 p-0.5 rounded-md bg-neutral-200/60 dark:bg-white/[0.05]">
          {(['all', 'rest', 'soap'] as FilterMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setFilterMode(mode)}
              className={`h-6 text-[11.5px] font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                filterMode === mode
                  ? 'bg-white dark:bg-[#1e2126] text-neutral-900 dark:text-neutral-100 shadow-xs'
                  : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200'
              }`}
            >
              {mode === 'all' ? 'All' : mode.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Navigator Tree */}
      <div className="flex-1 overflow-y-auto py-2 space-y-4">
        {/* Collections */}
        <div>
          <div className="px-3.5 pb-1.5 flex items-center justify-between text-[11.5px] font-semibold text-neutral-500 dark:text-neutral-400">
            <span>Collections</span>
            <span className="font-mono font-normal text-neutral-400 dark:text-neutral-500">
              {requests.length}
            </span>
          </div>

          {groupedRequests.length === 0 ? (
            <div className="px-3.5 py-3 text-[12px] text-neutral-500 dark:text-neutral-500">
              No matching requests.
            </div>
          ) : (
            <div className="space-y-1">
              {groupedRequests.map(([groupName, items]) => {
                const isCollapsed = !!collapsedGroups[groupName];
                return (
                  <div key={groupName}>
                    <button
                      type="button"
                      onClick={() => toggleGroup(groupName)}
                      className="w-full h-7 px-3 flex items-center gap-1.5 text-[12px] font-medium text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-white/[0.03] transition-colors cursor-pointer"
                    >
                      {isCollapsed ? (
                        <ChevronRight className="h-3.5 w-3.5 text-neutral-400 shrink-0" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5 text-neutral-400 shrink-0" />
                      )}
                      <Folder className="h-3.5 w-3.5 text-neutral-400 shrink-0" />
                      <span className="truncate">{groupName}</span>
                      <span className="ml-auto font-mono text-[11px] text-neutral-400 dark:text-neutral-500">
                        {items.length}
                      </span>
                    </button>

                    {!isCollapsed && (
                      <div className="space-y-px mt-0.5">
                        {items.map((req) => {
                          const isActive = req.id === activeId;
                          const isConfirming = confirmDeleteId === req.id;
                          return (
                            <div
                              key={req.id}
                              onClick={() => onSelectRequest(req)}
                              role="button"
                              tabIndex={0}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  onSelectRequest(req);
                                }
                              }}
                              className={`group relative flex items-center gap-2 h-8 pl-7 pr-2 mx-1.5 rounded-md cursor-pointer transition-colors ${
                                isActive
                                  ? 'bg-neutral-200/70 dark:bg-white/[0.08] text-neutral-900 dark:text-neutral-50'
                                  : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/[0.04]'
                              }`}
                            >
                              <span
                                className={`w-10 shrink-0 font-mono text-[10.5px] font-semibold tracking-tight ${methodColorClass(
                                  req.method,
                                  req.protocol
                                )}`}
                              >
                                {req.protocol === 'soap' ? 'SOAP' : req.method}
                              </span>
                              <span className="truncate text-[12.5px] flex-1">
                                {req.name || 'Untitled'}
                              </span>

                              {isConfirming ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onDeleteRequest(req.id);
                                    setConfirmDeleteId(null);
                                  }}
                                  onBlur={() => setConfirmDeleteId(null)}
                                  className="px-1.5 py-0.5 rounded bg-rose-600 text-[10.5px] font-medium text-white cursor-pointer shrink-0"
                                >
                                  Delete
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setConfirmDeleteId(req.id);
                                  }}
                                  title="Delete request"
                                  className="p-1 text-neutral-400 opacity-0 group-hover:opacity-100 hover:text-rose-500 transition-opacity cursor-pointer shrink-0"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* History */}
        <div className="pt-2 border-t border-neutral-200 dark:border-white/[0.06]">
          <div className="px-3 pb-1 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setHistoryOpen((v) => !v)}
              className="flex items-center gap-1 text-[11.5px] font-semibold text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200 cursor-pointer"
            >
              {historyOpen ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
              <span>History</span>
            </button>

            {history.length > 0 && (
              <button
                type="button"
                onClick={onClearHistory}
                className="text-[11px] font-medium text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          {historyOpen && (
            <div className="space-y-px mt-1">
              {filteredHistory.length === 0 ? (
                <div className="px-3.5 py-2 text-[12px] text-neutral-500 dark:text-neutral-500">
                  Sent requests appear here.
                </div>
              ) : (
                filteredHistory.map((entry) => (
                  <div
                    key={entry.id}
                    onClick={() => onSelectHistory(entry)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectHistory(entry);
                      }
                    }}
                    className="group flex flex-col gap-0.5 px-3 py-1.5 mx-1.5 rounded-md cursor-pointer hover:bg-neutral-100 dark:hover:bg-white/[0.04] transition-colors"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-10 shrink-0 font-mono text-[10px] font-semibold ${methodColorClass(
                          entry.method,
                          entry.protocol
                        )}`}
                      >
                        {entry.protocol === 'soap' ? 'SOAP' : entry.method}
                      </span>
                      <span className="truncate text-[12px] text-neutral-700 dark:text-neutral-300 flex-1">
                        {entry.name || entry.url}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteHistory(entry.id);
                        }}
                        title="Remove from history"
                        className="p-0.5 text-neutral-400 opacity-0 group-hover:opacity-100 hover:text-rose-500 cursor-pointer shrink-0"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5 pl-12 font-mono text-[10.5px] text-neutral-500 dark:text-neutral-500">
                      <span className={statusColorClass(entry.status)}>
                        {entry.status === 0 ? 'ERR' : entry.status}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{entry.time} ms</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatRelativeTime(entry.at)}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
