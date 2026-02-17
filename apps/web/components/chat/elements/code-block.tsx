"use client";

import { CheckIcon, CopyIcon } from "lucide-react";
import type { ComponentProps, HTMLAttributes, ReactNode } from "react";
import { createContext, useContext, useState } from "react";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Custom Theme matching globals.css dark mode
const codeTheme: { [key: string]: React.CSSProperties } = {
  'code[class*="language-"]': {
    color: "#edecec",
    background: "#1B1913",
    fontFamily: '"Geist Mono", Consolas, Monaco, "Andale Mono", monospace',
    textAlign: "left",
    whiteSpace: "pre",
    wordSpacing: "normal",
    wordBreak: "normal",
    wordWrap: "normal",
    lineHeight: "1.5",
    tabSize: 4,
    hyphens: "none",
  },
  'pre[class*="language-"]': {
    color: "#edecec",
    background: "#1B1913",
    fontFamily: '"Geist Mono", Consolas, Monaco, "Andale Mono", monospace',
    textAlign: "left",
    whiteSpace: "pre",
    wordSpacing: "normal",
    wordBreak: "normal",
    wordWrap: "normal",
    lineHeight: "1.5",
    tabSize: 4,
    hyphens: "none",
    padding: "1em",
    margin: "0",
    overflow: "auto",
  },
  comment: { color: "#969592" },
  prolog: { color: "#969592" },
  doctype: { color: "#969592" },
  cdata: { color: "#969592" },
  punctuation: { color: "#9b9b98" },
  namespace: { opacity: 0.7 },
  property: { color: "#f87171" },
  tag: { color: "#10b981" },
  boolean: { color: "#f59e0b" },
  number: { color: "#f59e0b" },
  constant: { color: "#50A5FF" },
  symbol: { color: "#50A5FF" },
  deleted: { color: "#f87171" },
  selector: { color: "#10b981" },
  "attr-name": { color: "#818cf8" },
  string: { color: "#10b981" },
  char: { color: "#10b981" },
  builtin: { color: "#50A5FF" },
  inserted: { color: "#10b981" },
  operator: { color: "#f87171" },
  entity: { color: "#edecec", cursor: "help" },
  url: { color: "#10b981" },
  ".language-css .token.string": { color: "#10b981" },
  ".style .token.string": { color: "#10b981" },
  atrule: { color: "#f87171" },
  "attr-value": { color: "#10b981" },
  keyword: { color: "#f87171" },
  function: { color: "#818cf8" },
  "class-name": { color: "#60a5fa" },
  regex: { color: "#10b981" },
  important: { color: "#f87171", fontWeight: "bold" },
  variable: { color: "#edecec" },
  bold: { fontWeight: "bold" },
  italic: { fontStyle: "italic" },
  "maybe-class-name": { color: "#60a5fa" },
  "template-string": { color: "#10b981" },
  "template-punctuation": { color: "#f87171" },
  interpolation: { color: "#f59e0b" },
  "interpolation-punctuation": { color: "#f87171" },
  parameter: { color: "#C2E0FF" },
  "literal-property": { color: "#edecec" },
  "property-access": { color: "#edecec" },
  imports: { color: "#50A5FF" },
  exports: { color: "#50A5FF" },
  "module": { color: "#f87171" },
  "control-flow": { color: "#f87171" },
  "known-class-name": { color: "#60a5fa" },
  "generic-function": { color: "#818cf8" },
  "function-variable": { color: "#818cf8" },
  "arrow": { color: "#f87171" },
  "spread": { color: "#f87171" },
  "dom": { color: "#50A5FF" },
  "console": { color: "#50A5FF" },
};

type CodeBlockContextType = {
  code: string;
};

const CodeBlockContext = createContext<CodeBlockContextType>({
  code: "",
});

export type CodeBlockProps = HTMLAttributes<HTMLDivElement> & {
  code: string;
  language: string;
  showLineNumbers?: boolean;
  children?: ReactNode;
};

export const CodeBlock = ({
  code,
  language,
  showLineNumbers = false,
  className,
  children,
  ...props
}: CodeBlockProps) => (
  <CodeBlockContext.Provider value={{ code }}>
    <div
      className={cn(
        "relative w-full overflow-hidden border-l-2 border-border rounded-md py-2",
        className
      )}
      style={{ backgroundColor: "#1B1913" }}
      {...props}
    >
      <div className="relative" style={{ backgroundColor: "#1B1913" }}>
        <SyntaxHighlighter
          className="overflow-hidden"
          codeTagProps={{
            className: "font-mono text-xs",
          }}
          customStyle={{
            margin: 0,
            padding: 0,
            fontSize: "10px",
            background: "#1B1913",
            color: "#edecec",
            overflowX: "auto",
            overflowWrap: "break-word",
            wordBreak: "break-all",
          }}
          language={language}
          lineNumberStyle={{
            color: "#969592",
            minWidth: "2.5rem",
          }}
          showLineNumbers={showLineNumbers}
          style={codeTheme}
        >
          {code}
        </SyntaxHighlighter>
        {children && (
          <div className="absolute top-2 right-2 flex items-center gap-2">
            {children}
          </div>
        )}
      </div>
    </div>
  </CodeBlockContext.Provider>
);

export type CodeBlockCopyButtonProps = ComponentProps<typeof Button> & {
  onCopy?: () => void;
  onError?: (error: Error) => void;
  timeout?: number;
};

export const CodeBlockCopyButton = ({
  onCopy,
  onError,
  timeout = 2000,
  children,
  className,
  ...props
}: CodeBlockCopyButtonProps) => {
  const [isCopied, setIsCopied] = useState(false);
  const { code } = useContext(CodeBlockContext);

  const copyToClipboard = async () => {
    if (typeof window === "undefined" || !navigator.clipboard.writeText) {
      onError?.(new Error("Clipboard API not available"));
      return;
    }

    try {
      await navigator.clipboard.writeText(code);
      setIsCopied(true);
      onCopy?.();
      setTimeout(() => setIsCopied(false), timeout);
    } catch (error) {
      onError?.(error as Error);
    }
  };

  const Icon = isCopied ? CheckIcon : CopyIcon;

  return (
    <Button
      className={cn("shrink-0", className)}
      onClick={copyToClipboard}
      size="icon"
      variant="ghost"
      {...props}
    >
      {children ?? <Icon size={14} />}
    </Button>
  );
};
