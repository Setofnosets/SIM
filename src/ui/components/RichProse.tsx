import type { ReactNode } from "react";

/**
 * Safely formats simple inline bold (**text**) and italic (*text*) Markdown
 * inside narrative paragraphs without dangerouslySetInnerHTML.
 */
function formatInline(line: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let partIdx = 0;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(line.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push(
        <strong key={`${keyPrefix}-b-${partIdx}`} className="font-semibold text-ink">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      nodes.push(
        <em key={`${keyPrefix}-i-${partIdx}`} className="italic text-amber-glow/90">
          {token.slice(1, -1)}
        </em>,
      );
    }
    partIdx += 1;
    lastIndex = match.index + token.length;
  }

  if (lastIndex < line.length) {
    nodes.push(line.slice(lastIndex));
  }
  return nodes;
}

export function RichProse({ text, className = "" }: { text: string; className?: string }) {
  const paragraphs = text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div className={`font-prose space-y-3.5 text-[17px] leading-[1.72] text-ink/95 ${className}`}>
      {paragraphs.map((para, idx) => (
        <p key={idx}>
          {para.split("\n").map((line, lineIdx, arr) => (
            <span key={lineIdx}>
              {formatInline(line, `${idx}-${lineIdx}`)}
              {lineIdx < arr.length - 1 && <br />}
            </span>
          ))}
        </p>
      ))}
    </div>
  );
}
