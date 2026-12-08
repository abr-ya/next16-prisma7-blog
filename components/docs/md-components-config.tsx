import { Children, isValidElement, ReactNode, type CSSProperties } from "react";

import { cn } from "@/lib/utils";

import { CodeBlock } from "./code-block";
import { MermaidDiagram } from "./mermaid-diagram";

function getCodeString(children: ReactNode): string {
  return Children.toArray(children)
    .map((child) => {
      if (typeof child === "string") return child;
      if (isValidElement<{ children?: ReactNode }>(child)) {
        return getCodeString(child.props.children);
      }
      return "";
    })
    .join("");
}

export const components = {
  h1: ({ children }: { children: ReactNode }) => <h1 className="text-2xl font-bold mt-6 mb-4">{children}</h1>,
  h2: ({ children }: { children: ReactNode }) => <h2 className="text-xl font-bold mt-5 mb-3">{children}</h2>,
  h3: ({ children }: { children: ReactNode }) => <h3 className="text-lg font-semibold mt-4 mb-2">{children}</h3>,
  p: ({ children }: { children: ReactNode }) => <p className="mb-4 leading-relaxed">{children}</p>,
  ul: ({ children }: { children: ReactNode }) => <ul className="list-disc pl-6 mb-4">{children}</ul>,
  ol: ({ children }: { children: ReactNode }) => <ol className="list-decimal pl-6 mb-4">{children}</ol>,
  li: ({ children }: { children: ReactNode }) => <li className="mb-1">{children}</li>,
  code: ({ children, className }: { children: ReactNode; className?: string }) => {
    const language = /language-(\w+)/.exec(className ?? "")?.[1];

    if (language === "mermaid") {
      return <MermaidDiagram chart={getCodeString(children).replace(/\n$/, "")} />;
    }

    const isInline = !className;
    if (isInline) {
      return <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-sm">{children}</code>;
    }

    const code = getCodeString(children).replace(/\n$/, "");
    if (language) {
      return <CodeBlock code={code} language={language} />;
    }

    return (
      <pre className="mb-4 overflow-x-auto rounded-lg bg-muted p-4 font-mono text-sm">
        <code className="whitespace-pre">{code}</code>
      </pre>
    );
  },
  pre: ({ children }: { children: ReactNode }) => <>{children}</>,
  // fix-003: GFM tables need presentation and a scroll container; `react-markdown`
  // has no wrapper hook, so the table override supplies it. `th`/`td` forward
  // only DOM-usable props — spreading `node` would reach the element as an
  // unknown attribute.
  table: ({ children }: { children?: ReactNode }) => (
    <div
      className="border-border my-4 overflow-x-auto rounded-lg border"
      tabIndex={0}
      role="region"
      aria-label="Table, scroll horizontally"
    >
      <table className="w-full border-collapse text-sm">{children}</table>
    </div>
  ),
  thead: ({ children }: { children?: ReactNode }) => <thead className="bg-muted/60">{children}</thead>,
  tbody: ({ children }: { children?: ReactNode }) => <tbody>{children}</tbody>,
  tr: ({ children }: { children?: ReactNode }) => <tr>{children}</tr>,
  th: ({ style, className, children }: { style?: CSSProperties; className?: string; children?: ReactNode }) => (
    <th style={style} className={cn("border-border border px-3 py-2 text-left font-semibold", className)}>
      {children}
    </th>
  ),
  td: ({ style, className, children }: { style?: CSSProperties; className?: string; children?: ReactNode }) => (
    <td style={style} className={cn("border-border border px-3 py-2 align-top", className)}>
      {children}
    </td>
  ),
  blockquote: ({ children }: { children: ReactNode }) => (
    <blockquote className="border-l-4 border-border pl-4 italic my-4">{children}</blockquote>
  ),
  a: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href} className="text-primary hover:underline" target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  ),
};
