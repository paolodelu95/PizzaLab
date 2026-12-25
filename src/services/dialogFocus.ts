import { useEffect, useRef } from "react";

const DIALOGS = '[role="dialog"], [role="alertdialog"]';
const FOCUSABLE = 'button, a[href], input, select, textarea, summary, [tabindex]:not([tabindex="-1"])';
/** Finestre aperte, dalla prima all’ultima: solo quella in cima trattiene il focus. */
let openDialogs: HTMLElement[] = [];

const focusableIn = (dialog: HTMLElement) =>
  [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => !el.matches(":disabled") && el.getClientRects().length > 0);

/**
 * Tastiera e lettori di schermo: finché la finestra è aperta Tab gira al suo interno,
 * e alla chiusura il focus torna al pulsante che l’aveva aperta.
 */
export function useDialogFocus(open: boolean) {
  const opener = useRef<Element | null>(null);
  const wasOpen = useRef(false);
  // Durante il render, perché «autoFocus» sposta il focus prima degli effetti.
  if (open && !wasOpen.current) opener.current = document.activeElement;
  wasOpen.current = open;

  useEffect(() => {
    if (!open) return;
    const dialog = [...document.querySelectorAll<HTMLElement>(DIALOGS)].filter((item) => !openDialogs.includes(item)).pop();
    if (!dialog) return;
    openDialogs = [...openDialogs, dialog];
    if (!dialog.contains(document.activeElement)) {
      dialog.tabIndex = -1;
      dialog.focus({ preventScroll: true });
    }
    const onTab = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || openDialogs[openDialogs.length - 1] !== dialog) return;
      const items = focusableIn(dialog);
      if (!items.length) return event.preventDefault();
      const first = items[0];
      const last = items[items.length - 1];
      const current = document.activeElement;
      const outside = !dialog.contains(current) || current === dialog;
      if (event.shiftKey ? outside || current === first : !dialog.contains(current) || current === last) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    };
    document.addEventListener("keydown", onTab);
    return () => {
      document.removeEventListener("keydown", onTab);
      openDialogs = openDialogs.filter((item) => item !== dialog);
      // Solo se la finestra è davvero sparita e nessun altro ha già preso il focus.
      setTimeout(() => {
        const target = opener.current;
        const free = !document.activeElement || document.activeElement === document.body;
        if (!dialog.isConnected && free && target instanceof HTMLElement && target.isConnected) target.focus({ preventScroll: true });
      }, 0);
    };
  }, [open]);
}
