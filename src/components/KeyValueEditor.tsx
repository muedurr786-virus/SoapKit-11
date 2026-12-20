import { Plus, X } from 'lucide-react';
import { KeyValueRow } from '../types/api';
import { createKvRow } from '../lib/defaults';

interface KeyValueEditorProps {
  rows: KeyValueRow[];
  onChange: (rows: KeyValueRow[]) => void;
  keyPlaceholder?: string;
  valuePlaceholder?: string;
  addLabel?: string;
  hint?: string;
  showEnabledToggle?: boolean;
}

export function KeyValueEditor({
  rows,
  onChange,
  keyPlaceholder = 'Key',
  valuePlaceholder = 'Value',
  addLabel = 'Add row',
  hint,
  showEnabledToggle = true,
}: KeyValueEditorProps) {
  const updateRow = (id: string, patch: Partial<KeyValueRow>) => {
    onChange(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const removeRow = (id: string) => {
    const next = rows.filter((r) => r.id !== id);
    onChange(next.length > 0 ? next : [createKvRow()]);
  };

  const addRow = () => {
    onChange([...rows, createKvRow()]);
  };

  return (
    <div className="space-y-3">
      <div className="border-t border-b border-neutral-200 dark:border-white/[0.08] divide-y divide-neutral-200 dark:divide-white/[0.06]">
        <div
          className={`grid ${
            showEnabledToggle
              ? 'grid-cols-[36px_minmax(0,1fr)_minmax(0,1.4fr)_36px]'
              : 'grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_36px]'
          } items-center bg-neutral-50/70 dark:bg-white/[0.02] text-[12px] font-medium text-neutral-500 dark:text-neutral-400`}
        >
          {showEnabledToggle && <div className="h-8" />}
          <div className="h-8 px-2.5 flex items-center">{keyPlaceholder}</div>
          <div className="h-8 px-2.5 flex items-center border-l border-neutral-200 dark:border-white/[0.06]">
            {valuePlaceholder}
          </div>
          <div className="h-8" />
        </div>

        {rows.map((row) => (
          <div
            key={row.id}
            className={`group grid ${
              showEnabledToggle
                ? 'grid-cols-[36px_minmax(0,1fr)_minmax(0,1.4fr)_36px]'
                : 'grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_36px]'
            } items-center transition-colors hover:bg-neutral-50 dark:hover:bg-white/[0.02] ${
              row.enabled ? '' : 'opacity-50'
            }`}
          >
            {showEnabledToggle && (
              <div className="flex items-center justify-center h-9">
                <input
                  type="checkbox"
                  checked={row.enabled}
                  onChange={(e) => updateRow(row.id, { enabled: e.target.checked })}
                  aria-label="Enable row"
                  className="h-3.5 w-3.5 rounded border-neutral-300 dark:border-neutral-600 accent-emerald-600 cursor-pointer"
                />
              </div>
            )}

            <input
              type="text"
              value={row.key}
              onChange={(e) => updateRow(row.id, { key: e.target.value })}
              placeholder={keyPlaceholder}
              spellCheck={false}
              autoComplete="off"
              className="h-9 w-full bg-transparent px-2.5 font-mono text-[12.5px] text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-600 focus:outline-none focus:bg-neutral-100/70 dark:focus:bg-white/[0.04]"
            />

            <input
              type="text"
              value={row.value}
              onChange={(e) => updateRow(row.id, { value: e.target.value })}
              placeholder={valuePlaceholder}
              spellCheck={false}
              autoComplete="off"
              className="h-9 w-full bg-transparent px-2.5 border-l border-neutral-200 dark:border-white/[0.06] font-mono text-[12.5px] text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-600 focus:outline-none focus:bg-neutral-100/70 dark:focus:bg-white/[0.04]"
            />

            <div className="flex items-center justify-center h-9">
              <button
                type="button"
                onClick={() => removeRow(row.id)}
                title="Remove row"
                className="p-1 text-neutral-400 opacity-60 hover:opacity-100 hover:text-rose-500 transition-colors cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={addRow}
          className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{addLabel}</span>
        </button>

        {hint && (
          <p className="text-[12px] text-neutral-500 dark:text-neutral-500 text-right">
            {hint}
          </p>
        )}
      </div>
    </div>
  );
}
