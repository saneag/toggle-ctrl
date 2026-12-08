import { Copy } from "lucide-react";

import { copyText } from "../../utils/copy-text.js";
import { Button } from "../ui/button.js";
import type { CodeBlockProps } from "./docs.types.js";

export function DocsCodeBlock({ code, label }: CodeBlockProps) {
  return (
    <div className="bg-card relative rounded-xl border">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="absolute top-2 right-2"
        aria-label={`Copy ${label}`}
        onClick={() => void copyText(code, label)}
      >
        <Copy />
      </Button>
      <pre className="overflow-x-auto p-4 pr-14 text-sm">
        <code>{code}</code>
      </pre>
    </div>
  );
}
