import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Moon,
  PanelLeft,
  Sun,
  Upload,
} from 'lucide-react';
import {
  ApiRequest,
  AppSettings,
  EditorTab,
  HistoryEntry,
  ProxyMode,
  ResponseData,
  ResponseView,
  ToastMessage,
} from './types/api';
import {
  PROXY_OPTIONS,
  STORAGE_KEYS,
  cloneRequest,
  createDefaultRequests,
  createRestRequest,
  createSoapRequest,
  loadStorage,
  normalizeRequest,
  saveStorage,
  uid,
} from './lib/defaults';
import {
  applyProxy,
  buildBody,
  buildUrl,
  computeHeaders,
  formatSize,
  minifyBody,
  toCurl,
  tryFormatBody,
} from './lib/http';
import { Sidebar } from './components/Sidebar';
import { RequestPane } from './components/RequestPane';
import { ResponsePane } from './components/ResponsePane';
import { Toast } from './components/Toast';

const DEFAULT_SETTINGS: AppSettings = {
  proxy: 'none',
  theme: 'dark',
  splitRatio: 0.52,
  sidebarOpen: true,
};

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => ({
    ...DEFAULT_SETTINGS,
    ...loadStorage<Partial<AppSettings>>(STORAGE_KEYS.settings, {}),
  }));

  const [requests, setRequests] = useState<ApiRequest[]>(() => {
    const saved = loadStorage<Partial<ApiRequest>[] | null>(
      STORAGE_KEYS.requests,
      null
    );
    if (saved && Array.isArray(saved) && saved.length > 0) {
      return saved.map(normalizeRequest);
    }
    const defaults = createDefaultRequests();
    saveStorage(STORAGE_KEYS.requests, defaults);
    return defaults;
  });

  const [history, setHistory] = useState<HistoryEntry[]>(() => {
    const saved = loadStorage<HistoryEntry[]>(STORAGE_KEYS.history, []);
    return Array.isArray(saved) ? saved : [];
  });

  const [current, setCurrent] = useState<ApiRequest>(() => {
    const draft = loadStorage<Partial<ApiRequest> | null>(
      STORAGE_KEYS.draft,
      null
    );
    if (draft) return normalizeRequest(draft);
    const saved = loadStorage<Partial<ApiRequest>[] | null>(
      STORAGE_KEYS.requests,
      null
    );
    if (saved && saved.length > 0) return normalizeRequest(saved[0]);
    return createDefaultRequests()[0];
  });

  const [activeTab, setActiveTab] = useState<EditorTab>('params');
  const [response, setResponse] = useState<ResponseData | null>(null);
  const [responseView, setResponseView] = useState<ResponseView>('pretty');
  const [isSending, setIsSending] = useState(false);
  const [responseExpanded, setResponseExpanded] = useState(false);
  const [copiedCurl, setCopiedCurl] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const splitContainerRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback(
    (message: string, kind: ToastMessage['kind'] = 'success') => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ id: uid(), message, kind });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 2200);
    },
    []
  );

  // Apply light/dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveStorage(STORAGE_KEYS.settings, settings);
  }, [settings]);

  // Persist requests, history, and draft
  useEffect(() => {
    saveStorage(STORAGE_KEYS.requests, requests);
  }, [requests]);

  useEffect(() => {
    saveStorage(STORAGE_KEYS.history, history);
  }, [history]);

  useEffect(() => {
    saveStorage(STORAGE_KEYS.draft, current);
  }, [current]);

  const collections = useMemo(() => {
    const set = new Set<string>(['REST Samples', 'SOAP Services']);
    for (const r of requests) {
      if (r.collection?.trim()) set.add(r.collection.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [requests]);

  const isDirty = useMemo(() => {
    const saved = requests.find((r) => r.id === current.id);
    if (!saved) return true;
    return JSON.stringify(saved) !== JSON.stringify(current);
  }, [requests, current]);

  const patchCurrent = useCallback((patch: Partial<ApiRequest>) => {
    setCurrent((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleSave = useCallback(() => {
    const copy = cloneRequest({
      ...current,
      name: current.name.trim() || 'Untitled Request',
      collection:
        current.collection.trim() ||
        (current.protocol === 'soap' ? 'SOAP Services' : 'REST Samples'),
    });

    setCurrent(copy);
    setRequests((prev) => {
      const idx = prev.findIndex((r) => r.id === copy.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = copy;
        return next;
      }
      return [...prev, copy];
    });
    showToast('Request saved', 'success');
  }, [current, showToast]);

  const handleCancel = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setIsSending(false);
  }, []);

  const handleSend = useCallback(async () => {
    const targetUrl = buildUrl(current);
    if (!targetUrl) {
      showToast('Enter a request URL first', 'warning');
      return;
    }

    if (abortRef.current) {
      abortRef.current.abort();
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setIsSending(true);
    setResponseExpanded(false);

    const startedAt = performance.now();
    const timeoutId = window.setTimeout(() => controller.abort('timeout'), 30000);

    try {
      const headers = Object.fromEntries(computeHeaders(current));
      const body = buildBody(current);
      const finalUrl = applyProxy(targetUrl, settings.proxy);

      const res = await fetch(finalUrl, {
        method: current.method,
        headers,
        body,
        signal: controller.signal,
      });

      const text = await res.text();
      const sizeBytes = new Blob([text]).size;
      const elapsed = Math.round(performance.now() - startedAt);
      const resHeaders: [string, string][] = [];
      res.headers.forEach((value, key) => resHeaders.push([key, value]));

      const data: ResponseData = {
        status: res.status,
        statusText: res.statusText,
        time: elapsed,
        sizeBytes,
        size: formatSize(sizeBytes),
        headers: resHeaders,
        text,
        contentType: res.headers.get('content-type') || '',
      };

      setResponse(data);
      setHistory((prev) =>
        [
          {
            id: uid(),
            method: current.method,
            protocol: current.protocol,
            url: current.url,
            name: current.name || current.url,
            status: res.status,
            time: elapsed,
            at: Date.now(),
            snapshot: cloneRequest(current),
          },
          ...prev,
        ].slice(0, 40)
      );
    } catch (err) {
      const isAbort =
        err instanceof DOMException && err.name === 'AbortError';
      const isTimeout = isAbort && controller.signal.reason === 'timeout';

      // If user manually cancelled, stay quiet
      if (isAbort && !isTimeout) {
        setIsSending(false);
        return;
      }

      const elapsed = Math.round(performance.now() - startedAt);
      setResponse({
        status: 0,
        statusText: isTimeout ? 'Timeout' : 'Network Error',
        time: elapsed,
        sizeBytes: 0,
        size: '—',
        headers: [],
        text: isTimeout
          ? 'Request timed out after 30 seconds.'
          : 'The browser could not complete this request. Cross-origin requests require Access-Control-Allow-Origin headers from the target server, or a CORS relay proxy.',
        contentType: '',
        isCorsError: !isTimeout,
        isTimeout,
      });

      if (isTimeout) {
        showToast('Request timed out', 'warning');
      }
    } finally {
      window.clearTimeout(timeoutId);
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setIsSending(false);
    }
  }, [current, settings.proxy, showToast]);

  const handleCopyCurl = useCallback(() => {
    const cmd = toCurl(current);
    navigator.clipboard
      .writeText(cmd)
      .then(() => {
        setCopiedCurl(true);
        showToast('Copied cURL command', 'success');
        window.setTimeout(() => setCopiedCurl(false), 1800);
      })
      .catch(() => {
        showToast('Clipboard copy failed', 'warning');
      });
  }, [current, showToast]);

  const handleFormatBody = useCallback(() => {
    const { result, format } = tryFormatBody(current.body);
    if (format !== 'none') {
      patchCurrent({ body: result });
      showToast(`Formatted ${format.toUpperCase()}`, 'success');
    } else {
      showToast('No valid JSON or XML to format', 'warning');
    }
  }, [current.body, patchCurrent, showToast]);

  const handleMinifyBody = useCallback(() => {
    const { result, format } = minifyBody(current.body);
    if (format !== 'none') {
      patchCurrent({ body: result });
      showToast(`Minified ${format.toUpperCase()}`, 'success');
    } else {
      showToast('No valid JSON or XML to minify', 'warning');
    }
  }, [current.body, patchCurrent, showToast]);

  const handleNewRest = useCallback(
    (collection?: string) => {
      const next = createRestRequest(collection || 'REST Samples');
      setCurrent(next);
      setResponse(null);
      setActiveTab('params');
    },
    []
  );

  const handleNewSoap = useCallback(
    (collection?: string) => {
      const next = createSoapRequest(collection || 'SOAP Services');
      setCurrent(next);
      setResponse(null);
      setActiveTab('body');
      showToast('SOAP 1.1 template ready', 'info');
    },
    [showToast]
  );

  const handleSelectRequest = useCallback((req: ApiRequest) => {
    setCurrent(normalizeRequest(cloneRequest(req)));
    setResponse(null);
    setResponseExpanded(false);
    setActiveTab(req.protocol === 'soap' ? 'body' : 'params');
  }, []);

  const handleSelectHistory = useCallback((entry: HistoryEntry) => {
    if (entry.snapshot) {
      setCurrent(normalizeRequest(cloneRequest(entry.snapshot)));
    } else {
      setCurrent({
        ...createRestRequest('History'),
        name: entry.name || entry.url,
        method: entry.method,
        protocol: entry.protocol || 'rest',
        url: entry.url,
      });
    }
    setResponse(null);
    setResponseExpanded(false);
  }, []);

  const handleDeleteRequest = useCallback(
    (id: string) => {
      setRequests((prev) => prev.filter((r) => r.id !== id));
      showToast('Request deleted', 'info');
    },
    [showToast]
  );

  const handleDeleteHistory = useCallback((id: string) => {
    setHistory((prev) => prev.filter((h) => h.id !== id));
  }, []);

  const handleClearHistory = useCallback(() => {
    setHistory([]);
    showToast('History cleared', 'info');
  }, [showToast]);

  const handleExport = useCallback(() => {
    const blob = new Blob([JSON.stringify(requests, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'soapkit-collection.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${requests.length} requests`, 'success');
  }, [requests, showToast]);

  const handleImportFile = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          if (!Array.isArray(parsed)) throw new Error('Expected array');
          const imported = parsed.map((item) =>
            normalizeRequest({ ...item, id: uid() })
          );
          setRequests((prev) => [...prev, ...imported]);
          showToast(`Imported ${imported.length} request(s)`, 'success');
        } catch {
          showToast('Invalid collection JSON file', 'error');
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    },
    [showToast]
  );

  // Draggable vertical split handler
  const startSplitDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const container = splitContainerRef.current;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    const onMove = (moveEvent: PointerEvent) => {
      const rawRatio = (moveEvent.clientY - rect.top) / rect.height;
      const clamped = Math.min(0.78, Math.max(0.24, rawRatio));
      setSettings((prev) => ({ ...prev, splitRatio: clamped }));
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      document.body.style.cursor = '';
    };

    document.body.style.cursor = 'row-resize';
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key === 'Enter') {
        e.preventDefault();
        handleSend();
      } else if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSave();
      } else if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSettings((prev) => ({ ...prev, sidebarOpen: true }));
        window.setTimeout(() => searchInputRef.current?.focus(), 0);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSend, handleSave]);

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-[#fafafa] text-[#141517] dark:bg-[#0e1012] dark:text-[#eceeef]">
      {/* Minimalist Top Bar */}
      <header className="h-12 px-4 flex items-center justify-between gap-6 border-b border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#111316] shrink-0">
        {/* Left: Sidebar Toggle + Wordmark */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() =>
              setSettings((prev) => ({ ...prev, sidebarOpen: !prev.sidebarOpen }))
            }
            title={settings.sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
            className="h-7 w-7 inline-flex items-center justify-center rounded-md text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer shrink-0"
          >
            <PanelLeft className="h-4 w-4" />
          </button>

          <span className="text-[15px] font-bold tracking-tight text-neutral-900 dark:text-white whitespace-nowrap shrink-0">
            SoapKit
          </span>

          <span
            aria-hidden="true"
            className="hidden md:inline text-neutral-300 dark:text-neutral-700"
          >
            /
          </span>

          <div className="hidden md:flex items-center gap-1.5 text-[12.5px] text-neutral-500 dark:text-neutral-400 min-w-0 truncate">
            <span className="truncate">{current.collection || 'General'}</span>
            <span
              aria-hidden="true"
              className="text-neutral-300 dark:text-neutral-700"
            >
              /
            </span>
            <span className="text-neutral-800 dark:text-neutral-200 font-medium truncate">
              {current.name || 'Untitled Request'}
            </span>
          </div>
        </div>

        {/* Right: Minimal utility controls */}
        <div className="flex items-center gap-2 shrink-0">
          <label className="hidden sm:inline-flex items-center gap-1.5 text-[12px] text-neutral-500 dark:text-neutral-400">
            <span className="whitespace-nowrap">Proxy</span>
            <select
              value={settings.proxy}
              onChange={(e) => {
                const proxy = e.target.value as ProxyMode;
                setSettings((prev) => ({ ...prev, proxy }));
                showToast(
                  proxy === 'none' ? 'Direct mode enabled' : `Proxy: ${proxy}`,
                  'info'
                );
              }}
              aria-label="CORS proxy mode"
              className="h-7 px-2 rounded-md border border-neutral-200 dark:border-white/[0.1] bg-neutral-50 dark:bg-[#17191d] text-[12px] text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-emerald-500 cursor-pointer"
            >
              {PROXY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Import collection JSON"
            className="h-7 px-2.5 inline-flex items-center gap-1.5 rounded-md border border-neutral-200 dark:border-white/[0.1] text-[12px] font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Import</span>
          </button>

          <button
            type="button"
            onClick={handleExport}
            title="Export collection JSON"
            className="h-7 px-2.5 inline-flex items-center gap-1.5 rounded-md border border-neutral-200 dark:border-white/[0.1] text-[12px] font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Export</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setSettings((prev) => ({
                ...prev,
                theme: prev.theme === 'dark' ? 'light' : 'dark',
              }))
            }
            title={`Switch to ${settings.theme === 'dark' ? 'light' : 'dark'} theme`}
            aria-label="Toggle color theme"
            className="h-7 w-7 inline-flex items-center justify-center rounded-md border border-neutral-200 dark:border-white/[0.1] text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer shrink-0"
          >
            {settings.theme === 'dark' ? (
              <Sun className="h-3.5 w-3.5" />
            ) : (
              <Moon className="h-3.5 w-3.5" />
            )}
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>
      </header>

      {/* Main Workbench */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {settings.sidebarOpen && (
          <Sidebar
            requests={requests}
            history={history}
            activeId={current.id}
            searchInputRef={searchInputRef}
            onSelectRequest={handleSelectRequest}
            onSelectHistory={handleSelectHistory}
            onNewRest={handleNewRest}
            onNewSoap={handleNewSoap}
            onDeleteRequest={handleDeleteRequest}
            onDeleteHistory={handleDeleteHistory}
            onClearHistory={handleClearHistory}
          />
        )}

        <main
          ref={splitContainerRef}
          className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden"
        >
          {/* Request Pane */}
          {!responseExpanded && (
            <section
              style={{ flexBasis: `${Math.round(settings.splitRatio * 100)}%` }}
              className="min-h-[180px] overflow-hidden shrink-0"
            >
              <RequestPane
                request={current}
                collections={collections}
                activeTab={activeTab}
                isSending={isSending}
                isDirty={isDirty}
                copiedCurl={copiedCurl}
                onTabChange={setActiveTab}
                onChange={patchCurrent}
                onSend={handleSend}
                onCancel={handleCancel}
                onSave={handleSave}
                onCopyCurl={handleCopyCurl}
                onFormatBody={handleFormatBody}
                onMinifyBody={handleMinifyBody}
              />
            </section>
          )}

          {/* Drag Resizer */}
          {!responseExpanded && (
            <div
              onPointerDown={startSplitDrag}
              onDoubleClick={() =>
                setSettings((prev) => ({ ...prev, splitRatio: 0.5 }))
              }
              title="Drag to resize · Double-click to reset"
              className="h-[5px] shrink-0 cursor-row-resize flex items-center justify-center bg-neutral-100 dark:bg-[#14161a] border-y border-neutral-200 dark:border-white/[0.08] hover:bg-emerald-500/15 transition-colors group"
            >
              <div className="w-10 h-[2px] rounded-full bg-neutral-300 dark:bg-white/[0.15] group-hover:bg-emerald-500/70 transition-colors" />
            </div>
          )}

          {/* Response Pane */}
          <section className="flex-1 min-h-[160px] overflow-hidden">
            <ResponsePane
              response={response}
              view={responseView}
              isSending={isSending}
              isExpanded={responseExpanded}
              proxyMode={settings.proxy}
              onViewChange={setResponseView}
              onToggleExpand={() => setResponseExpanded((v) => !v)}
              onSelectProxy={(proxy) =>
                setSettings((prev) => ({ ...prev, proxy }))
              }
              onResend={handleSend}
            />
          </section>
        </main>
      </div>

      <Toast toast={toast} />
    </div>
  );
}
