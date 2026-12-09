import type { ElementType, ReactNode } from "react";
import { cn } from "cn";
import { PixelIcon, type PixelIconName } from "./PixelIcon";

export type Tone = "olive" | "rose" | "slate";

/**
 * A titled box. Every surface in the app is one of these, so a theme only has to
 * draw module chrome once: the title strip, the optional tab row, the body, the footer.
 */
export function Module({
  tone = "olive",
  title,
  icon,
  aside,
  tabs,
  footer,
  children,
  className,
  bodyClassName,
  as: Tag = "section",
  titleAs: TitleTag = "h2",
}: {
  tone?: Tone;
  title: ReactNode;
  icon?: PixelIconName;
  aside?: ReactNode;
  tabs?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  as?: ElementType;
  titleAs?: ElementType;
}) {
  return (
    <Tag className={cn("tj-module", className)} data-tone={tone}>
      <header className="tj-module-head">
        {icon && (
          <span className="tj-module-icon">
            <PixelIcon name={icon} />
          </span>
        )}
        <TitleTag className="tj-module-title">{title}</TitleTag>
        {aside && <span className="tj-module-aside">{aside}</span>}
      </header>
      {tabs}
      <div className={cn("tj-module-body", bodyClassName)}>{children}</div>
      {footer && <footer className="tj-module-foot">{footer}</footer>}
    </Tag>
  );
}

/** A thin strip inside a module body, like K10k's "ISSUE DESCRIPTION" label. */
export function Strip({ children, aside, className }: { children: ReactNode; aside?: ReactNode; className?: string }) {
  return (
    <div className={cn("tj-strip", className)}>
      <span>{children}</span>
      {aside && <span className="tj-strip-aside">{aside}</span>}
    </div>
  );
}

/** Column heading drawn large. Themes decide how loud it is. */
export function Band({ tone = "olive", children, aside, as: Tag = "h2", className }: { tone?: Tone; children: ReactNode; aside?: ReactNode; as?: ElementType; className?: string }) {
  return (
    <Tag className={cn("tj-band", className)} data-tone={tone}>
      <span className="tj-band-text">{children}</span>
      {aside}
    </Tag>
  );
}

/** Ten-segment meter, like K10k's issue ratings. `value` is 0..1. */
export function Meter({ value, label }: { value: number; label: string }) {
  const filled = Math.max(0, Math.min(10, Math.round(value * 10)));
  return (
    <span className="tj-meter" role="img" aria-label={label} style={{ "--meter-fill": filled } as React.CSSProperties}>
      {Array.from({ length: 10 }, (_, i) => (
        <i key={i} data-on={i < filled || undefined} />
      ))}
    </span>
  );
}
