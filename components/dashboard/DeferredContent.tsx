"use client";

import { useEffect, useState, type ReactNode } from "react";

/** Reuse an opened panel until the server supplies a fresh dashboard. */
export default function DeferredContent<T>({
  url, active, snapshot, label, children,
}: {
  url: string;
  active: boolean;
  snapshot: object;
  label: string;
  children: (value: T) => ReactNode;
}) {
  const [result, setResult] = useState<{ snapshot: object; value?: T }>();
  const current = result?.snapshot === snapshot ? result : undefined;

  useEffect(() => {
    if (!active || current) return;
    const controller = new AbortController();
    fetch(url, { cache: "no-store", signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("Request failed");
        return response.json();
      })
      .then((value: T) => {
        if (!controller.signal.aborted) setResult({ snapshot, value });
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ snapshot });
      });
    return () => controller.abort();
  }, [url, active, snapshot, current]);

  if (current?.value !== undefined) return children(current.value);
  if (!active) return null;
  if (!current) return <p role="status" className="text-sm text-slate-500">Loading {label}…</p>;
  return (
    <p role="alert" className="text-sm text-red-700">
      Could not load {label}.{" "}
      <button type="button" className="underline" onClick={() => setResult(undefined)}>
        Retry
      </button>
    </p>
  );
}
