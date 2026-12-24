"use client";

import { useEffect, useId, useRef, useState } from "react";

export default function IdeaDescription({ html }: { html: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  const [long, setLong] = useState(false);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const body = ref.current;
    if (!body) return;
    const observer = new ResizeObserver(() => {
      if (!expanded) setLong(body.scrollHeight > body.clientHeight + 1);
    });
    observer.observe(body);
    return () => observer.disconnect();
  }, [expanded, html]);

  return (
    <div>
      <div id={id} ref={ref} onFocus={() => setExpanded(true)}
        className={`ck-content doc-content ${expanded ? "" : "max-h-52 overflow-hidden"}`}
        dangerouslySetInnerHTML={{ __html: html }} />
      {long && <button type="button" aria-controls={id} aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)} className="min-h-11 text-sm font-semibold text-purple-800 hover:underline">
        {expanded ? "Show less" : "Read more"}
      </button>}
    </div>
  );
}
