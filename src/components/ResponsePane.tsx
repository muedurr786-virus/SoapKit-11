import { useState } from 'react';
import {
  Check,
  Copy,
  Maximize2,
  Minimize2,
  WrapText,
  AlertTriangle,
} from 'lucide-react';
import { ProxyMode, ResponseData, ResponseView } from '../types/api';
import { PROXY_OPTIONS } from '../lib/defaults';
import { statusColorClass } from '../lib/http';
import { SyntaxView } from './SyntaxView';

interface ResponsePaneProps {
  response: ResponseData | null;
  view: ResponseView;
  isSending: boolean;
  isExpanded: boolean;
  proxyMode: ProxyMode;
  onViewChange: (view: ResponseView) => void;
  onToggleExpand: () => void;
  onSelectProxy: (proxy: ProxyMode) => void;
  onResend: () => void;
}

export function ResponsePane({
  response,
  view,
  isSending,
  isExpanded,
  proxyMode,
  onViewChange,
  onToggleExpand,
  onSelectProxy,
  onResend,
}: ResponsePaneProps) {
  const [wrapLines, setWrapLines] = useState(true);
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    if (!response?.text) return;
    navigator.clipboard
      .writeText(response.text)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      })
      .catch(() => {});
  };

  return (
    <div className="h-full flex flex-col min-h-0 bg-neutral-50/40 dark:bg-[#0c0e10]">
      {/* Meta Bar */}
      <div className="h-10 px-4 flex items-center justify-between gap-4 border-b border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#111316] shrink-0">
        <div className="flex items-center gap-2.5 text-[12.5px] min-w-0 truncate">
          {isSending ? (
            <span className="text-neutral-500 dark:text-neutral-400">
              Sending request…
            </span>
          ) : !response ? (
            <span className="font-medium text-neutral-500 dark:text-neutral-400">
              Response
            </span>
          ) : (
            <div className="flex items-center gap-2 font-mono text-[12px] min-w-0">
              <span
                className={`font-semibold whitespace-nowrap ${statusColorClass(
                  response.status
                )}`}
              >
                {response.status === 0
                  ? response.isTimeout
                    ? 'TIMEOUT'
                    : 'ERROR'
                  : `${response.status}${
                      response.statusText ? ` ${response.statusText}` : ''
                    }`}
              </span>
              <span
                aria-hidden="true"
                className="text-neutral-300 dark:text-neutral-700"
              >
                ·
              </span>
              <span className="text-neutral-600 dark:text-neutral-400 whitespace-nowrap">
                {response.time} ms
              </span>
              <span
                aria-hidden="true"
                className="text-neutral-300 dark:text-neutral-700"
              >
                ·
              </span>
              <span className="text-neutral-600 dark:text-neutral-400 whitespace-nowrap">
                {response.size}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Segmented View Toggle */}
          <div className="flex items-center p-0.5 rounded-md bg-neutral-100 dark:bg-white/[0.05]">
            {(['pretty', 'raw', 'headers'] as ResponseView[]).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => onViewChange(v)}
                className={`h-6 px-2.5 rounded text-[11.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  view === v
                    ? 'bg-white dark:bg-[#1e2126] text-neutral-900 dark:text-neutral-100 shadow-xs'
                    : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200'
                }`}
              >
                {v === 'headers' && response
                  ? `Headers ${response.headers.length}`
                  : v.charAt(0).toUpperCase() + v.slice(1)}
              </button>
            ))}
          </div>

          {view !== 'headers' && response?.text && (
            <>
              <button
                type="button"
                onClick={() => setWrapLines((w) => !w)}
                title={wrapLines ? 'Disable line wrap' : 'Enable line wrap'}
                className={`h-7 w-7 inline-flex items-center justify-center rounded-md transition-colors cursor-pointer ${
                  wrapLines
                    ? 'text-neutral-900 dark:text-neutral-100 bg-neutral-100 dark:bg-white/[0.08]'
                    : 'text-neutral-500 hover:bg-neutral-100 dark:hover:bg-white/[0.05]'
                }`}
              >
                <WrapText className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleCopy}
                title="Copy response body"
                className="h-7 w-7 inline-flex items-center justify-center rounded-md text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-white/[0.05] transition-colors cursor-pointer"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onToggleExpand}
            title={isExpanded ? 'Restore split view' : 'Expand response pane'}
            className="h-7 w-7 inline-flex items-center justify-center rounded-md text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-white/[0.05] transition-colors cursor-pointer"
          >
            {isExpanded ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Loading Indicator */}
      {isSending && (
        <div className="h-[2px] w-full bg-neutral-100 dark:bg-white/[0.05] overflow-hidden shrink-0">
          <div className="h-full w-1/3 bg-emerald-500 animate-pulse" />
        </div>
      )}

      {/* Body Area */}
      <div className="flex-1 min-h-0 overflow-auto">
        {!response && !isSending ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-6 py-10">
            <p className="text-[13.5px] font-medium text-neutral-700 dark:text-neutral-300">
              Send a request to inspect the response
            </p>
            <p className="mt-1.5 text-[12px] text-neutral-500 dark:text-neutral-500">
              <kbd className="px-1.5 py-0.5 rounded border border-neutral-200 dark:border-white/[0.1] bg-white dark:bg-white/[0.04] font-mono text-[11px]">
                Ctrl+Enter
              </kbd>{' '}
              to send
              <span className="mx-2 text-neutral-300 dark:text-neutral-700">·</span>
              <kbd className="px-1.5 py-0.5 rounded border border-neutral-200 dark:border-white/[0.1] bg-white dark:bg-white/[0.04] font-mono text-[11px]">
                Ctrl+S
              </kbd>{' '}
              to save
            </p>
          </div>
        ) : isSending ? (
          <div className="p-4 space-y-2.5">
            {[72, 54, 88, 42, 66].map((w, i) => (
              <div
                key={i}
                style={{ width: `${w}%` }}
                className="h-3.5 rounded bg-neutral-200/70 dark:bg-white/[0.05] animate-pulse"
              />
            ))}
          </div>
        ) : response ? (
          <>
            {response.isCorsError && (
              <div className="mx-4 mt-3.5 p-3 rounded-md border border-amber-500/30 bg-amber-500/[0.06] flex items-start justify-between gap-4 flex-wrap">
                <div className="flex items-start gap-2.5 min-w-0">
                  <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div className="text-[12.5px] leading-relaxed text-amber-900 dark:text-amber-200">
                    Browser CORS policy blocked this cross-origin request. Choose a relay proxy or ensure the endpoint allows your origin.
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <select
                    value={proxyMode}
                    onChange={(e) => onSelectProxy(e.target.value as ProxyMode)}
                    className="h-7 px-2 rounded border border-amber-500/30 bg-white dark:bg-[#15181c] text-[12px] text-neutral-800 dark:text-neutral-200 focus:outline-none cursor-pointer"
                  >
                    {PROXY_OPTIONS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={onResend}
                    className="h-7 px-2.5 rounded bg-amber-600 hover:bg-amber-500 text-white text-[12px] font-medium cursor-pointer whitespace-nowrap"
                  >
                    Retry
                  </button>
                </div>
              </div>
            )}

            {view === 'headers' ? (
              response.headers.length === 0 ? (
                <div className="px-4 py-10 text-center text-[13px] text-neutral-500">
                  No response headers returned.
                </div>
              ) : (
                <table className="w-full border-collapse text-[12.5px]">
                  <tbody className="divide-y divide-neutral-200 dark:divide-white/[0.06]">
                    {response.headers.map(([k, v], i) => (
                      <tr
                        key={`${k}-${i}`}
                        className="hover:bg-neutral-100/70 dark:hover:bg-white/[0.02]"
                      >
                        <td className="py-2 pl-4 pr-3 font-mono text-sky-700 dark:text-sky-300 align-top whitespace-nowrap w-[220px]">
                          {k}
                        </td>
                        <td className="py-2 pr-4 font-mono text-neutral-800 dark:text-neutral-200 break-all">
                          {v}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )
            ) : !response.text.trim() ? (
              <div className="px-4 py-10 text-center text-[13px] text-neutral-500">
                Empty response body.
              </div>
            ) : (
              <SyntaxView
                text={response.text}
                mode={view === 'raw' ? 'raw' : 'pretty'}
                wrap={wrapLines}
              />
            )}
          </>
        ) : null}
      </div>
    </div>
  );
}
