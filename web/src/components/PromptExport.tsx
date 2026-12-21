import { lazy, Suspense, useState } from "react";
import { PixelIcon } from "@/components/PixelIcon";

const PromptDialog = lazy(() => import("./PromptDialog"));

/**
 * The nav's "AI prompt" button, on every page. The dialog (and the schemas it carries) loads the
 * first time it opens, then stays mounted so the choices survive closing it.
 */
export function PromptExport() {
  const [open, setOpen] = useState(false);
  const [opened, setOpened] = useState(false);
  return (
    <>
      <button
        type="button"
        className="tj-nav-btn"
        aria-haspopup="dialog"
        onClick={() => {
          setOpened(true);
          setOpen(true);
        }}
      >
        <span className="tj-nav-ico"><PixelIcon name="doc" /></span>
        <span>AI prompt</span>
      </button>
      {opened && (
        <Suspense fallback={null}>
          <PromptDialog open={open} setOpen={setOpen} />
        </Suspense>
      )}
    </>
  );
}
