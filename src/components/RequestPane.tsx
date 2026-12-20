import { useMemo, useRef } from 'react';
import {
  Check,
  Copy,
  Loader2,
  Play,
  Save,
  Square,
  AlignLeft,
  Minimize2,
  FolderOpen,
} from 'lucide-react';
import {
  ApiRequest,
  AuthType,
  BodyType,
  EditorTab,
  HttpMethod,
  RequestProtocol,
} from '../types/api';
import {
  HTTP_METHODS,
  SOAP_11_ENVELOPE,
  SOAP_12_ENVELOPE,
  WS_SECURITY_HEADER,
} from '../lib/defaults';
import { methodColorClass } from '../lib/http';
import { KeyValueEditor } from './KeyValueEditor';

interface RequestPaneProps {
  request: ApiRequest;
  collections: string[];
  activeTab: EditorTab;
  isSending: boolean;
  isDirty: boolean;
  copiedCurl: boolean;
  onTabChange: (tab: EditorTab) => void;
  onChange: (patch: Partial<ApiRequest>) => void;
  onSend: () => void;
  onCancel: () => void;
  onSave: () => void;
  onCopyCurl: () => void;
  onFormatBody: () => void;
  onMinifyBody: () => void;
}

export function RequestPane({
  request,
  collections,
  activeTab,
  isSending,
  isDirty,
  copiedCurl,
  onTabChange,
  onChange,
  onSend,
  onCancel,
  onSave,
  onCopyCurl,
  onFormatBody,
  onMinifyBody,
}: RequestPaneProps) {
  const gutterRef = useRef<HTMLDivElement | null>(null);

  const paramCount = useMemo(
    () => request.params.filter((p) => p.enabled && p.key.trim()).length,
    [request.params]
  );

  const headerCount = useMemo(
    () => request.headers.filter((h) => h.enabled && h.key.trim()).length,
    [request.headers]
  );

  const isFormBody =
    request.bodyType === 'urlencoded' || request.bodyType === 'formdata';
  const lineCount = useMemo(
    () => Math.max(1, (request.body || '').split('\n').length),
    [request.body]
  );

  const switchProtocol = (protocol: RequestProtocol) => {
    if (protocol === request.protocol) return;
    if (protocol === 'soap') {
      const hasSoapAction = request.headers.some(
        (h) => h.key.toLowerCase() === 'soapaction'
      );
      onChange({
        protocol: 'soap',
        method: 'POST',
        bodyType: 'xml',
        body: request.body.trim().startsWith('<') ? request.body : SOAP_11_ENVELOPE,
        headers: hasSoapAction
          ? request.headers
          : [
              ...request.headers.filter((h) => h.key.trim()),
              {
                id: `${Date.now()}-ct`,
                key: 'Content-Type',
                value: 'text/xml; charset=utf-8',
                enabled: true,
              },
              {
                id: `${Date.now()}-sa`,
                key: 'SOAPAction',
                value: '"urn:OperationName"',
                enabled: true,
              },
            ],
      });
    } else {
      onChange({ protocol: 'rest' });
    }
  };

  const applySoapTemplate = (version: '1.1' | '1.2' | 'wsse') => {
    if (version === '1.1') {
      onChange({
        protocol: 'soap',
        method: 'POST',
        bodyType: 'xml',
        body: SOAP_11_ENVELOPE,
        headers: request.headers.map((h) =>
          h.key.toLowerCase() === 'content-type'
            ? { ...h, value: 'text/xml; charset=utf-8' }
            : h
        ),
      });
    } else if (version === '1.2') {
      onChange({
        protocol: 'soap',
        method: 'POST',
        bodyType: 'xml',
        body: SOAP_12_ENVELOPE,
        headers: request.headers.map((h) =>
          h.key.toLowerCase() === 'content-type'
            ? { ...h, value: 'application/soap+xml; charset=utf-8' }
            : h
        ),
      });
    } else {
      const body = request.body || SOAP_11_ENVELOPE;
      if (body.includes('wsse:Security')) return;
      const updated = body.replace(
        /(<soap(?:12)?:Envelope[^>]*>)/i,
        `$1\n${WS_SECURITY_HEADER}`
      );
      onChange({ body: updated });
    }
  };

  const soapActionHeader = request.headers.find(
    (h) => h.key.toLowerCase() === 'soapaction'
  );

  const updateSoapAction = (value: string) => {
    if (soapActionHeader) {
      onChange({
        headers: request.headers.map((h) =>
          h.id === soapActionHeader.id ? { ...h, value, enabled: true } : h
        ),
      });
    } else {
      onChange({
        headers: [
          ...request.headers,
          { id: `${Date.now()}-sa`, key: 'SOAPAction', value, enabled: true },
        ],
      });
    }
  };

  return (
    <div className="h-full flex flex-col min-h-0 bg-white dark:bg-[#0e1012]">
      {/* Identity & Actions Strip */}
      <div className="px-4 pt-3 pb-2 flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <input
            type="text"
            value={request.name}
            onChange={(e) => onChange({ name: e.target.value })}
            placeholder="Request name"
            spellCheck={false}
            aria-label="Request name"
            className="min-w-[140px] max-w-[320px] flex-1 h-7 px-1.5 -ml-1.5 rounded bg-transparent text-[14px] font-semibold tracking-tight text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-white/[0.04] focus:bg-neutral-100 dark:focus:bg-white/[0.05] focus:outline-none transition-colors"
          />
          {isDirty && (
            <span className="text-[11px] font-medium text-neutral-400 dark:text-neutral-500 whitespace-nowrap">
              Unsaved
            </span>
          )}
        </div>

        {/* Collection selector */}
        <label className="hidden sm:inline-flex items-center gap-1.5 text-[12px] text-neutral-500 dark:text-neutral-400">
          <FolderOpen className="h-3.5 w-3.5 shrink-0" />
          <input
            list="soapkit-collections"
            value={request.collection}
            onChange={(e) => onChange({ collection: e.target.value })}
            placeholder="Collection"
            className="w-32 h-7 px-1.5 rounded bg-transparent text-[12px] text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/[0.04] focus:bg-neutral-100 dark:focus:bg-white/[0.05] focus:outline-none"
          />
          <datalist id="soapkit-collections">
            {collections.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </label>

        {/* Protocol segmented toggle */}
        <div className="flex items-center p-0.5 rounded-md bg-neutral-100 dark:bg-white/[0.05] shrink-0">
          {(['rest', 'soap'] as RequestProtocol[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => switchProtocol(p)}
              className={`h-6 px-2.5 rounded text-[11.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                request.protocol === p
                  ? 'bg-white dark:bg-[#1c1f24] text-neutral-900 dark:text-neutral-100 shadow-xs'
                  : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200'
              }`}
            >
              {p.toUpperCase()}
            </button>
          ))}
        </div>

        {/* Save / cURL */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onSave}
            title="Save request (Ctrl+S)"
            className="h-7 px-2.5 inline-flex items-center gap-1.5 rounded-md border border-neutral-200 dark:border-white/[0.1] text-[12px] font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/[0.05] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Save</span>
          </button>
          <button
            type="button"
            onClick={onCopyCurl}
            title="Copy as cURL"
            className="h-7 px-2.5 inline-flex items-center gap-1.5 rounded-md border border-neutral-200 dark:border-white/[0.1] text-[12px] font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/[0.05] transition-colors cursor-pointer whitespace-nowrap"
          >
            {copiedCurl ? (
              <Check className="h-3.5 w-3.5 text-emerald-500" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            <span>{copiedCurl ? 'Copied' : 'cURL'}</span>
          </button>
        </div>
      </div>

      {/* Unified URL Command Bar */}
      <div className="px-4 pb-3">
        <div className="flex items-center rounded-md border border-neutral-200 dark:border-white/[0.12] bg-neutral-50/50 dark:bg-[#131519] focus-within:border-emerald-500/80 transition-colors overflow-hidden">
          <select
            value={request.method}
            onChange={(e) => onChange({ method: e.target.value as HttpMethod })}
            aria-label="HTTP method"
            className={`h-10 pl-3 pr-2 bg-transparent border-r border-neutral-200 dark:border-white/[0.08] font-mono text-[12.5px] font-semibold focus:outline-none cursor-pointer shrink-0 ${methodColorClass(
              request.method
            )}`}
          >
            {HTTP_METHODS.map((m) => (
              <option
                key={m}
                value={m}
                className="bg-white dark:bg-[#16191e] text-neutral-900 dark:text-neutral-100"
              >
                {m}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={request.url}
            onChange={(e) => onChange({ url: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                onSend();
              }
            }}
            placeholder={
              request.protocol === 'soap'
                ? 'https://service.example.com/soap/endpoint.asmx'
                : 'https://api.example.com/v1/resource'
            }
            spellCheck={false}
            autoComplete="off"
            aria-label="Request URL"
            className="flex-1 min-w-0 h-10 px-3 bg-transparent font-mono text-[13px] text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-600 focus:outline-none"
          />

          {isSending ? (
            <button
              type="button"
              onClick={onCancel}
              className="h-10 px-4 inline-flex items-center gap-2 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-[13px] font-semibold hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
            >
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <Square className="h-2.5 w-2.5 fill-current" />
              <span>Cancel</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSend}
              title="Send request (Ctrl+Enter)"
              className="h-10 px-5 inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Send</span>
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="px-4 flex items-center gap-5 border-b border-neutral-200 dark:border-white/[0.08]">
        {(
          [
            { id: 'params', label: 'Params', count: paramCount },
            { id: 'headers', label: 'Headers', count: headerCount },
            {
              id: 'body',
              label: request.protocol === 'soap' ? 'SOAP Body' : 'Body',
              marker: request.bodyType !== 'none',
            },
            {
              id: 'auth',
              label: 'Auth',
              marker: request.auth.type !== 'none',
            },
          ] as {
            id: EditorTab;
            label: string;
            count?: number;
            marker?: boolean;
          }[]
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={`relative h-9 inline-flex items-center gap-1.5 text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'text-neutral-900 dark:text-neutral-50'
                  : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200'
              }`}
            >
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && tab.count > 0 && (
                <span className="font-mono text-[11px] text-neutral-400 dark:text-neutral-500">
                  {tab.count}
                </span>
              )}
              {tab.marker && (
                <span className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400">
                  ·
                </span>
              )}
              {active && (
                <span className="absolute inset-x-0 bottom-0 h-[2px] bg-emerald-600 dark:bg-emerald-500" />
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3.5">
        {activeTab === 'params' && (
          <KeyValueEditor
            rows={request.params}
            onChange={(params) => onChange({ params })}
            keyPlaceholder="Parameter"
            valuePlaceholder="Value"
            addLabel="Add parameter"
            hint="Enabled parameters are appended to the URL query string."
          />
        )}

        {activeTab === 'headers' && (
          <KeyValueEditor
            rows={request.headers}
            onChange={(headers) => onChange({ headers })}
            keyPlaceholder="Header"
            valuePlaceholder="Value"
            addLabel="Add header"
            hint="Content-Type is added automatically from the body type when omitted."
          />
        )}

        {activeTab === 'body' && (
          <div className="h-full flex flex-col min-h-[160px] gap-3">
            {/* Body Toolbar */}
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2 flex-wrap">
                <select
                  value={request.bodyType}
                  onChange={(e) => onChange({ bodyType: e.target.value as BodyType })}
                  aria-label="Body type"
                  className="h-8 px-2.5 rounded-md border border-neutral-200 dark:border-white/[0.1] bg-white dark:bg-[#14171b] text-[12.5px] text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-emerald-500 cursor-pointer"
                >
                  <option value="none">None</option>
                  <option value="json">JSON</option>
                  <option value="xml">XML (SOAP)</option>
                  <option value="text">Plain text</option>
                  <option value="urlencoded">x-www-form-urlencoded</option>
                  <option value="formdata">form-data</option>
                </select>

                {(request.bodyType === 'xml' || request.protocol === 'soap') && (
                  <div className="flex items-center gap-1.5 text-[12px]">
                    <span className="text-neutral-400 dark:text-neutral-600">|</span>
                    <button
                      type="button"
                      onClick={() => applySoapTemplate('1.1')}
                      className="px-2 h-7 rounded text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-white/[0.06] hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      SOAP 1.1
                    </button>
                    <button
                      type="button"
                      onClick={() => applySoapTemplate('1.2')}
                      className="px-2 h-7 rounded text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-white/[0.06] hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      SOAP 1.2
                    </button>
                    <button
                      type="button"
                      onClick={() => applySoapTemplate('wsse')}
                      className="px-2 h-7 rounded text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-white/[0.06] hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      + WS-Security
                    </button>
                  </div>
                )}
              </div>

              {!isFormBody && request.bodyType !== 'none' && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onFormatBody}
                    className="h-7 px-2.5 inline-flex items-center gap-1.5 rounded text-[12px] font-medium text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-white/[0.06] hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <AlignLeft className="h-3.5 w-3.5" />
                    <span>Format</span>
                  </button>
                  <button
                    type="button"
                    onClick={onMinifyBody}
                    className="h-7 px-2.5 inline-flex items-center gap-1.5 rounded text-[12px] font-medium text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-white/[0.06] hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Minimize2 className="h-3.5 w-3.5" />
                    <span>Minify</span>
                  </button>
                </div>
              )}
            </div>

            {/* Inline SOAPAction bar for quick editing */}
            {(request.bodyType === 'xml' || request.protocol === 'soap') && (
              <div className="flex items-center gap-2">
                <label className="text-[12px] font-mono text-neutral-500 dark:text-neutral-400 whitespace-nowrap">
                  SOAPAction
                </label>
                <input
                  type="text"
                  value={soapActionHeader?.value ?? ''}
                  onChange={(e) => updateSoapAction(e.target.value)}
                  placeholder='"https://service.example.com/Operation"'
                  spellCheck={false}
                  className="flex-1 h-8 px-2.5 rounded-md border border-neutral-200 dark:border-white/[0.08] bg-neutral-50/70 dark:bg-[#131519] font-mono text-[12px] text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-600 focus:outline-none focus:border-emerald-500"
                />
              </div>
            )}

            {/* Editor surface */}
            {request.bodyType === 'none' ? (
              <div className="flex-1 flex items-center justify-center rounded-md border border-dashed border-neutral-200 dark:border-white/[0.08] text-[13px] text-neutral-500 dark:text-neutral-500 py-8">
                No request body. Choose JSON, XML (SOAP), or form data above.
              </div>
            ) : isFormBody ? (
              <KeyValueEditor
                rows={request.form}
                onChange={(form) => onChange({ form })}
                keyPlaceholder="Field"
                valuePlaceholder="Value"
                addLabel="Add field"
                hint={
                  request.bodyType === 'formdata'
                    ? 'Sent as multipart/form-data.'
                    : 'Sent as application/x-www-form-urlencoded.'
                }
              />
            ) : (
              <div className="flex-1 min-h-[140px] flex rounded-md border border-neutral-200 dark:border-white/[0.08] bg-neutral-50/60 dark:bg-[#121417] overflow-hidden focus-within:border-emerald-500/70 transition-colors">
                <div
                  ref={gutterRef}
                  aria-hidden="true"
                  className="w-10 py-3 pr-2.5 text-right font-mono text-[12px] leading-[1.6] text-neutral-400 dark:text-neutral-600 select-none border-r border-neutral-200 dark:border-white/[0.06] bg-neutral-100/50 dark:bg-white/[0.015] overflow-hidden shrink-0"
                >
                  {Array.from({ length: lineCount }, (_, idx) => (
                    <div key={idx}>{idx + 1}</div>
                  ))}
                </div>
                <textarea
                  value={request.body}
                  onChange={(e) => onChange({ body: e.target.value })}
                  onScroll={(e) => {
                    if (gutterRef.current) {
                      gutterRef.current.scrollTop = e.currentTarget.scrollTop;
                    }
                  }}
                  spellCheck={false}
                  placeholder={
                    request.bodyType === 'json'
                      ? '{\n  "key": "value"\n}'
                      : request.bodyType === 'xml'
                      ? SOAP_11_ENVELOPE
                      : 'Enter request body…'
                  }
                  className="flex-1 w-full h-full min-h-[140px] p-3 bg-transparent font-mono text-[12.5px] leading-[1.6] text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-600 focus:outline-none resize-none"
                />
              </div>
            )}
          </div>
        )}

        {activeTab === 'auth' && (
          <div className="max-w-lg space-y-4">
            <div className="space-y-1.5">
              <label className="block text-[12px] font-medium text-neutral-600 dark:text-neutral-400">
                Authentication type
              </label>
              <select
                value={request.auth.type}
                onChange={(e) =>
                  onChange({
                    auth: { ...request.auth, type: e.target.value as AuthType },
                  })
                }
                className="w-56 h-9 px-2.5 rounded-md border border-neutral-200 dark:border-white/[0.1] bg-white dark:bg-[#14171b] text-[13px] text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-emerald-500 cursor-pointer"
              >
                <option value="none">No auth</option>
                <option value="bearer">Bearer token</option>
                <option value="basic">Basic auth</option>
                <option value="apikey">API key</option>
              </select>
            </div>

            {request.auth.type === 'none' && (
              <p className="text-[12.5px] text-neutral-500 dark:text-neutral-500 leading-relaxed">
                This request does not attach authentication credentials automatically. Add custom headers directly in the Headers tab if needed.
              </p>
            )}

            {request.auth.type === 'bearer' && (
              <div className="space-y-1.5">
                <label className="block text-[12px] font-medium text-neutral-600 dark:text-neutral-400">
                  Token
                </label>
                <input
                  type="text"
                  value={request.auth.token}
                  onChange={(e) =>
                    onChange({ auth: { ...request.auth, token: e.target.value } })
                  }
                  placeholder="eyJhbGciOiJIUzI1NiIs..."
                  spellCheck={false}
                  className="w-full h-9 px-3 rounded-md border border-neutral-200 dark:border-white/[0.1] bg-neutral-50/70 dark:bg-[#131519] font-mono text-[12.5px] text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:border-emerald-500"
                />
                <p className="text-[12px] text-neutral-500 dark:text-neutral-500">
                  Added as <code className="text-neutral-700 dark:text-neutral-300">Authorization: Bearer &lt;token&gt;</code>
                </p>
              </div>
            )}

            {request.auth.type === 'basic' && (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label className="block text-[12px] font-medium text-neutral-600 dark:text-neutral-400">
                    Username
                  </label>
                  <input
                    type="text"
                    value={request.auth.username}
                    onChange={(e) =>
                      onChange({
                        auth: { ...request.auth, username: e.target.value },
                      })
                    }
                    className="w-full h-9 px-3 rounded-md border border-neutral-200 dark:border-white/[0.1] bg-neutral-50/70 dark:bg-[#131519] font-mono text-[12.5px] text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[12px] font-medium text-neutral-600 dark:text-neutral-400">
                    Password
                  </label>
                  <input
                    type="password"
                    value={request.auth.password}
                    onChange={(e) =>
                      onChange({
                        auth: { ...request.auth, password: e.target.value },
                      })
                    }
                    className="w-full h-9 px-3 rounded-md border border-neutral-200 dark:border-white/[0.1] bg-neutral-50/70 dark:bg-[#131519] font-mono text-[12.5px] text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <p className="text-[12px] text-neutral-500 dark:text-neutral-500">
                  Encoded and sent via <code className="text-neutral-700 dark:text-neutral-300">Authorization: Basic</code>
                </p>
              </div>
            )}

            {request.auth.type === 'apikey' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="block text-[12px] font-medium text-neutral-600 dark:text-neutral-400">
                      Key name
                    </label>
                    <input
                      type="text"
                      value={request.auth.apiKeyName}
                      onChange={(e) =>
                        onChange({
                          auth: { ...request.auth, apiKeyName: e.target.value },
                        })
                      }
                      placeholder="X-API-Key"
                      className="w-full h-9 px-3 rounded-md border border-neutral-200 dark:border-white/[0.1] bg-neutral-50/70 dark:bg-[#131519] font-mono text-[12.5px] text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-[12px] font-medium text-neutral-600 dark:text-neutral-400">
                      Add to
                    </label>
                    <select
                      value={request.auth.apiKeyIn}
                      onChange={(e) =>
                        onChange({
                          auth: {
                            ...request.auth,
                            apiKeyIn: e.target.value as 'header' | 'query',
                          },
                        })
                      }
                      className="w-full h-9 px-2.5 rounded-md border border-neutral-200 dark:border-white/[0.1] bg-white dark:bg-[#14171b] text-[13px] text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-emerald-500 cursor-pointer"
                    >
                      <option value="header">Header</option>
                      <option value="query">Query parameter</option>
                    </select>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[12px] font-medium text-neutral-600 dark:text-neutral-400">
                    Key value
                  </label>
                  <input
                    type="text"
                    value={request.auth.apiKeyValue}
                    onChange={(e) =>
                      onChange({
                        auth: { ...request.auth, apiKeyValue: e.target.value },
                      })
                    }
                    spellCheck={false}
                    className="w-full h-9 px-3 rounded-md border border-neutral-200 dark:border-white/[0.1] bg-neutral-50/70 dark:bg-[#131519] font-mono text-[12.5px] text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
