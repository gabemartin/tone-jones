import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export interface Segment<T extends string> {
  value: T;
  label: string;
  /** Optional count shown after the label, e.g. how many saved tones match. */
  count?: number;
}

/**
 * A row of mutually exclusive choices drawn with the themed tab styles (.tj-tabs / .tj-tab), so every
 * theme styles it with no extra CSS. Used for the part picker and the Saved tones filter.
 */
export function SegmentedTabs<T extends string>({ value, onChange, options, label, className }: { value: T; onChange: (value: T) => void; options: Segment<T>[]; label: string; className?: string }) {
  return (
    <Tabs value={value} onValueChange={(v) => onChange(v as T)} className={`tj-tabs-root tj-segmented ${className ?? ""}`.trim()}>
      <TabsList className="tj-tabs" aria-label={label}>
        {options.map((o) => (
          <TabsTrigger key={o.value} value={o.value} className="tj-tab">
            {o.label}
            {o.count !== undefined && <span className="tj-tab-count">{o.count}</span>}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
