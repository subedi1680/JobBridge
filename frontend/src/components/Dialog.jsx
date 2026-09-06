import { useEffect, useRef } from "react";
export default function Dialog({ children, onClose, label, className = "" }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      dialog.close();
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, []);
  return <dialog ref={ref} aria-label={label} onCancel={(event) => { event.preventDefault(); onClose(); }} className={`m-auto max-h-[95dvh] max-w-[100vw] border-0 bg-transparent p-4 text-inherit backdrop:bg-black/60 backdrop:backdrop-blur-sm ${className}`}><div className="flex justify-center">{children}</div></dialog>;
}
