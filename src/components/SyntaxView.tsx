import { ReactNode, useMemo } from 'react';
import { formatXml } from '../lib/http';

interface SyntaxViewProps {
  text: string;
  mode: 'pretty' | 'raw';
  wrap: boolean;
}

function tokenizeJsonLine(line: string, lineIdx: number): ReactNode[] {
  const regex =
    /("(?:\\u[0-9a-fA-F]{4}|\\[^u]|[^\\"])*"(?:\s*:)?|\b(?:true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+\-]?\d+)?)/g;
  const parts: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let tokenIdx = 0;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push(line.slice(lastIndex, match.index));
    }

    const token = match[0];
    let cls = 'text-amber-600 dark:text-amber-300';

    if (token.startsWith('"')) {
      if (token.trimEnd().endsWith(':')) {
        const colonIdx = token.lastIndexOf(':');
        parts.push(
          <span
            key={`${lineIdx}-${tokenIdx++}`}
            className="text-sky-700 dark:text-sky-300"
          >
            {token.slice(0, colonIdx)}
          </span>
        );
        parts.push(token.slice(colonIdx));
        lastIndex = regex.lastIndex;
        continue;
      }
      cls = 'text-emerald-700 dark:text-emerald-300';
    } else if (token === 'true' || token === 'false' || token === 'null') {
      cls = 'text-rose-600 dark:text-rose-300';
    }

    parts.push(
      <span key={`${lineIdx}-${tokenIdx++}`} className={cls}>
        {token}
      </span>
    );
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < line.length) {
    parts.push(line.slice(lastIndex));
  }

  return parts.length > 0 ? parts : [' '];
}

function tokenizeXmlLine(line: string, lineIdx: number): ReactNode[] {
  const tagRegex = /(<\/?[\w:.\-]+(?:\s+[^<>]*?)?\/?>|<\?[^?]*\?>|<!--[\s\S]*?-->)/g;
  const parts: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let tokenIdx = 0;

  while ((match = tagRegex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push(
        <span
          key={`${lineIdx}-t-${tokenIdx++}`}
          className="text-neutral-900 dark:text-neutral-100"
        >
          {line.slice(lastIndex, match.index)}
        </span>
      );
    }

    const segment = match[0];
    if (segment.startsWith('<!--')) {
      parts.push(
        <span
          key={`${lineIdx}-c-${tokenIdx++}`}
          className="text-neutral-400 dark:text-neutral-500 italic"
        >
          {segment}
        </span>
      );
    } else if (segment.startsWith('<?')) {
      parts.push(
        <span
          key={`${lineIdx}-p-${tokenIdx++}`}
          className="text-neutral-500 dark:text-neutral-400"
        >
          {segment}
        </span>
      );
    } else {
      const openMatch = segment.match(/^(<\/?)([\w:.\-]+)([\s\S]*?)(\/?>)$/);
      if (openMatch) {
        const [, openBracket, tagName, attrs, closeBracket] = openMatch;
        parts.push(
          <span
            key={`${lineIdx}-ob-${tokenIdx++}`}
            className="text-neutral-500 dark:text-neutral-500"
          >
            {openBracket}
          </span>
        );
        parts.push(
          <span
            key={`${lineIdx}-tn-${tokenIdx++}`}
            className="text-sky-700 dark:text-sky-300"
          >
            {tagName}
          </span>
        );

        if (attrs) {
          const attrRegex = /([\w:.\-]+)(=)("[^"]*"|'[^']*')/g;
          let aLast = 0;
          let aMatch: RegExpExecArray | null;
          while ((aMatch = attrRegex.exec(attrs)) !== null) {
            if (aMatch.index > aLast) {
              parts.push(attrs.slice(aLast, aMatch.index));
            }
            parts.push(
              <span
                key={`${lineIdx}-ak-${tokenIdx++}`}
                className="text-violet-600 dark:text-violet-300"
              >
                {aMatch[1]}
              </span>
            );
            parts.push(
              <span
                key={`${lineIdx}-ae-${tokenIdx++}`}
                className="text-neutral-400 dark:text-neutral-500"
              >
                {aMatch[2]}
              </span>
            );
            parts.push(
              <span
                key={`${lineIdx}-av-${tokenIdx++}`}
                className="text-emerald-700 dark:text-emerald-300"
              >
                {aMatch[3]}
              </span>
            );
            aLast = attrRegex.lastIndex;
          }
          if (aLast < attrs.length) {
            parts.push(attrs.slice(aLast));
          }
        }

        parts.push(
          <span
            key={`${lineIdx}-cb-${tokenIdx++}`}
            className="text-neutral-500 dark:text-neutral-500"
          >
            {closeBracket}
          </span>
        );
      } else {
        parts.push(segment);
      }
    }

    lastIndex = tagRegex.lastIndex;
  }

  if (lastIndex < line.length) {
    parts.push(line.slice(lastIndex));
  }

  return parts.length > 0 ? parts : [' '];
}

export function SyntaxView({ text, mode, wrap }: SyntaxViewProps) {
  const parsed = useMemo(() => {
    if (mode === 'raw') {
      return { kind: 'plain' as const, content: text };
    }

    const trimmed = text.trim();
    if (!trimmed) return { kind: 'plain' as const, content: '' };

    try {
      const formatted = JSON.stringify(JSON.parse(trimmed), null, 2);
      return { kind: 'json' as const, content: formatted };
    } catch {
      if (trimmed.startsWith('<')) {
        return { kind: 'xml' as const, content: formatXml(trimmed) };
      }
    }

    return { kind: 'plain' as const, content: text };
  }, [text, mode]);

  const lines = useMemo(() => parsed.content.split('\n'), [parsed.content]);

  return (
    <div
      className={`font-mono text-[12.5px] leading-[1.65] py-3 ${
        wrap ? 'whitespace-pre-wrap break-words' : 'whitespace-pre'
      }`}
    >
      {lines.map((line, i) => (
        <div key={i} className="flex min-w-0 hover:bg-neutral-100/70 dark:hover:bg-white/[0.02] px-4">
          <span
            aria-hidden="true"
            className="w-9 shrink-0 pr-3 text-right text-[11.5px] text-neutral-400 dark:text-neutral-600 select-none"
          >
            {i + 1}
          </span>
          <span className="flex-1 min-w-0 text-neutral-800 dark:text-neutral-200">
            {parsed.kind === 'json'
              ? tokenizeJsonLine(line, i)
              : parsed.kind === 'xml'
              ? tokenizeXmlLine(line, i)
              : line || ' '}
          </span>
        </div>
      ))}
    </div>
  );
}
