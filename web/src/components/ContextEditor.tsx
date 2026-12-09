import { useEffect, useMemo, useRef, useState } from "react";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import { FileHandler } from "@tiptap/extension-file-handler";
import { TableKit } from "@tiptap/extension-table";
import { Placeholder } from "@tiptap/extensions";

const ContextImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      failed: {
        default: null,
        parseHTML: (element: HTMLElement) => element.getAttribute("data-failed"),
        renderHTML: (attributes: { failed?: string | null; title?: string | null }) =>
          attributes.failed ? { "data-failed": "1", title: attributes.title || "Image not saved" } : {},
      },
    };
  },
}).configure({ allowBase64: true });

const editorProps = {
  attributes: { class: "outline-none" },
  transformPastedHTML: cleanPastedHTML,
};

function imageFiles(files: File[]) {
  return files.filter((file) => !file.type || file.type.startsWith("image/"));
}

function uploadable(src: string) {
  return src.startsWith("data:") || src.startsWith("blob:") || src.startsWith("http://") || src.startsWith("https://");
}

async function uploadFile(file: File): Promise<string> {
  const res = await fetch("/api/uploads", {
    method: "POST",
    headers: { "Content-Type": file.type || "application/octet-stream" },
    body: file,
  });
  if (!res.ok) throw new Error(await res.text());
  const data = (await res.json()) as { src?: string };
  if (!data.src) throw new Error("Bad upload response");
  return data.src;
}

async function uploadSrc(src: string): Promise<string> {
  if (src.startsWith("http://") || src.startsWith("https://")) {
    const res = await fetch("/api/uploads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: src }),
    });
    if (!res.ok) throw new Error(await res.text());
    const data = (await res.json()) as { src?: string };
    if (!data.src) throw new Error("Bad upload response");
    return data.src;
  }
  const blob = await fetch(src).then((r) => r.blob());
  return uploadFile(new File([blob], "paste", { type: blob.type || "image/png" }));
}

/** Swap image sources without creating an undo step back to the temporary data URL. */
function patchImages(editor: Editor, oldSrc: string, attrs: { src?: string; failed?: string | null }) {
  if (editor.isDestroyed) return;
  const positions: number[] = [];
  editor.state.doc.descendants((node, pos) => {
    if (node.type.name === "image" && node.attrs.src === oldSrc) positions.push(pos);
  });
  if (!positions.length) return;
  const tr = editor.state.tr;
  for (const pos of positions.sort((a, b) => b - a)) {
    const node = tr.doc.nodeAt(pos);
    if (node) tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...attrs });
  }
  if (!tr.docChanged) return;
  tr.setMeta("addToHistory", false);
  editor.view.dispatch(tr);
}

function unwrap(el: Element) {
  const parent = el.parentNode;
  if (!parent) return;
  while (el.firstChild) parent.insertBefore(el.firstChild, el);
  el.remove();
}

function wrapChildren(el: HTMLElement, tag: string) {
  const wrap = el.ownerDocument.createElement(tag);
  while (el.firstChild) wrap.appendChild(el.firstChild);
  el.appendChild(wrap);
}

function stripComments(node: Node) {
  for (const child of [...node.childNodes]) {
    if (child.nodeType === Node.COMMENT_NODE) child.remove();
    else stripComments(child);
  }
}

/** Google Docs wraps the whole paste in a bold tag and puts formatting in inline styles. */
export function cleanPastedHTML(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll("style, meta, script, link").forEach((el) => el.remove());
  stripComments(doc.body);
  doc.querySelectorAll("b[id^='docs-internal-guid']").forEach(unwrap);
  doc.querySelectorAll("b, strong").forEach((el) => {
    const weight = (el as HTMLElement).style.fontWeight;
    if (weight === "normal" || weight === "400") unwrap(el);
  });
  doc.querySelectorAll<HTMLElement>("[style]").forEach((el) => {
    const style = el.style;
    const weight = style.fontWeight;
    if (weight === "bold" || (weight !== "" && Number(weight) >= 600)) wrapChildren(el, "strong");
    if (style.fontStyle === "italic" || style.fontStyle === "oblique") wrapChildren(el, "em");
    const deco = `${style.textDecorationLine} ${style.textDecoration}`;
    if (deco.includes("underline")) wrapChildren(el, "u");
    if (deco.includes("line-through")) wrapChildren(el, "s");
    el.removeAttribute("style");
  });
  doc.querySelectorAll("img").forEach((img) => {
    if (!img.getAttribute("src")) {
      const fallback = img.getAttribute("data-src") || img.getAttribute("data-original");
      if (fallback) img.setAttribute("src", fallback);
    }
    img.removeAttribute("srcset");
  });
  return doc.body.innerHTML;
}

function dragHasPayload(dt: DataTransfer) {
  const types = [...dt.types];
  if (types.includes("application/x-prosemirror-slice")) return false;
  return types.includes("Files") || types.includes("text/uri-list");
}

export function ContextEditor({
  value,
  onChange,
  onPending,
}: {
  value: string;
  onChange: (html: string) => void;
  onPending?: (pending: boolean) => void;
}) {
  const onChangeRef = useRef(onChange);
  const onPendingRef = useRef(onPending);
  onChangeRef.current = onChange;
  onPendingRef.current = onPending;
  const emitted = useRef(value);
  const initial = useRef(value);
  const busy = useRef(new Set<string>());
  const failed = useRef(new Set<string>());
  const rehosting = useRef(false);
  const api = useRef({
    rehost: (_editor: Editor) => {},
    insertFiles: async (_editor: Editor, _files: File[], _pos?: number) => {},
  });
  const [over, setOver] = useState(false);
  const [pending, setPending] = useState(0);
  const pendingCount = useRef(0);

  function bump(delta: number) {
    pendingCount.current = Math.max(0, pendingCount.current + delta);
    onPendingRef.current?.(pendingCount.current > 0);
    setPending(pendingCount.current);
  }

  const extensions = useMemo(
    () => [
      StarterKit.configure({ link: { openOnClick: false } }),
      ContextImage,
      TableKit.configure({ table: { resizable: false } }),
      Placeholder.configure({ placeholder: "Paste notes, articles, Google Docs, screenshots…" }),
      FileHandler.configure({
        onPaste: (editor, files, html) => {
          const images = imageFiles(files);
          if (!images.length) return;
          if (html && /<img[\s>]/i.test(html)) return;
          void api.current.insertFiles(editor, images);
        },
        onDrop: (editor, files, pos) => {
          setOver(false);
          void api.current.insertFiles(editor, imageFiles(files), pos);
        },
      }),
    ],
    [],
  );

  const editor = useEditor({
    extensions,
    content: initial.current || "",
    editorProps,
    onUpdate: ({ editor: current }) => {
      const html = current.isEmpty ? "" : current.getHTML();
      emitted.current = html;
      onChangeRef.current(html);
      api.current.rehost(current);
    },
  });

  api.current.rehost = (current) => {
    if (rehosting.current || current.isDestroyed) return;
    rehosting.current = true;
    try {
      const jobs: string[] = [];
      const reject: string[] = [];
      current.state.doc.descendants((node) => {
        if (node.type.name !== "image") return;
        const src = String(node.attrs.src ?? "");
        if (!src || src.startsWith("/api/uploads/") || node.attrs.failed) return;
        if (busy.current.has(src) || failed.current.has(src) || jobs.includes(src) || reject.includes(src)) return;
        if (uploadable(src)) jobs.push(src);
        else reject.push(src);
      });
      for (const src of reject) {
        failed.current.add(src);
        patchImages(current, src, { failed: "1" });
      }
      for (const src of jobs) {
        busy.current.add(src);
        bump(1);
        uploadSrc(src)
          .then((local) => {
            failed.current.delete(src);
            patchImages(current, src, { src: local, failed: null });
          })
          .catch(() => {
            failed.current.add(src);
            patchImages(current, src, { failed: "1" });
          })
          .finally(() => {
            busy.current.delete(src);
            bump(-1);
          });
      }
    } finally {
      rehosting.current = false;
    }
  };

  api.current.insertFiles = async (current, files, pos) => {
    const images = imageFiles(files);
    let at = pos;
    for (const file of images) {
      bump(1);
      try {
        const src = await uploadFile(file);
        const node = { type: "image", attrs: { src } };
        // A selected image would be replaced by the next insert. Move the caret past it first.
        if (at == null) {
          const { selection } = current.state;
          if (!selection.empty) current.commands.setTextSelection(selection.to);
          current.chain().focus().insertContent(node).run();
        } else {
          current.chain().focus().insertContentAt(at, node).run();
          let found = at;
          current.state.doc.descendants((n, p) => {
            if (n.type.name === "image" && n.attrs.src === src) found = p;
          });
          at = found + (current.state.doc.nodeAt(found)?.nodeSize ?? 1);
        }
        const after = current.state.selection;
        if (!after.empty) current.commands.setTextSelection(after.to);
      } catch {
        // Leave the document unchanged when a file can't be stored.
      } finally {
        bump(-1);
      }
    }
  };

  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    if (value === emitted.current) return;
    const current = editor.isEmpty ? "" : editor.getHTML();
    if (value === current) {
      emitted.current = value;
      return;
    }
    editor.commands.setContent(value || "", { emitUpdate: false });
    const html = editor.isEmpty ? "" : editor.getHTML();
    emitted.current = html;
    if (html !== value) onChangeRef.current(html);
    api.current.rehost(editor);
  }, [editor, value]);

  return (
    <div
      data-context-editor
      data-pending={pending > 0 ? "1" : "0"}
      className={`context-editor rounded-md border border-input bg-transparent text-sm focus-within:ring-3 focus-within:ring-ring/50 ${over ? "ring-3 ring-ring/50" : ""}`}
      onDragEnter={(e) => {
        if (dragHasPayload(e.dataTransfer)) setOver(true);
      }}
      onDragOver={(e) => {
        if (dragHasPayload(e.dataTransfer)) e.preventDefault();
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false);
      }}
      onDrop={(e) => {
        setOver(false);
        if (e.target !== e.currentTarget || !editor) return;
        const files = imageFiles([...e.dataTransfer.files]);
        if (!files.length) return;
        e.preventDefault();
        void api.current.insertFiles(editor, files);
      }}
    >
      <EditorContent editor={editor} />
    </div>
  );
}
