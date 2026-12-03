"use client";
import { useRef } from "react";

export type TabItem = { id: string; label: string };

// Tabs with arrow-key movement. Panels are rendered by the caller with role="tabpanel".
export function Tabs({
  items,
  value,
  label,
  onChange,
}: {
  items: TabItem[];
  value: string;
  label: string;
  onChange: (id: string) => void;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const move = (index: number) => {
    const next = (index + items.length) % items.length;
    const item = items[next];
    if (!item) return;
    onChange(item.id);
    refs.current[next]?.focus();
  };
  return (
    <div className="tabs" role="tablist" aria-label={label}>
      {items.map((item, i) => (
        <button
          key={item.id}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="button"
          role="tab"
          id={`tab-${item.id}`}
          aria-selected={item.id === value}
          aria-controls={`panel-${item.id}`}
          tabIndex={item.id === value ? 0 : -1}
          onClick={() => onChange(item.id)}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") move(i + 1);
            else if (e.key === "ArrowLeft") move(i - 1);
            else if (e.key === "Home") move(0);
            else if (e.key === "End") move(items.length - 1);
            else return;
            e.preventDefault();
          }}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
