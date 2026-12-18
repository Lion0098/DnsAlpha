import { useEffect, useRef, type ReactNode } from "react";

export function EditorDialog({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="w-full max-w-xl p-0"
      onClose={onClose}
      aria-labelledby="editor-title"
    >
      <div className="max-h-[85vh] overflow-y-auto p-5">
        <h2 id="editor-title" className="mb-4 text-2xl font-extrabold">
          {title}
        </h2>
        {children}
      </div>
    </dialog>
  );
}
