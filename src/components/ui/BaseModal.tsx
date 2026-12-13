import React, { useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

const openModals: { token: symbol; overlay: HTMLDivElement }[] = [];

interface BaseModalProps {
  children: React.ReactNode;
  titleId: string;
  onClose: () => void;
  className?: string;
  overlayId?: string;
  id?: string;
  nested?: boolean;
  overlayClassName?: string;
}

export function BaseModal({ children, titleId, onClose, className = '', overlayId, id, nested = false, overlayClassName = 'p-4' }: BaseModalProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const mountedRef = useRef(false);
  const previousFocus = useRef(
    typeof document !== 'undefined' && document.activeElement instanceof HTMLElement ? document.activeElement : null,
  );
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useLayoutEffect(() => {
    const token = Symbol('modal');
    const overlay = overlayRef.current;
    if (!overlay) return;
    mountedRef.current = true;
    openModals.push({ token, overlay });
    if (!modalRef.current?.contains(document.activeElement)) {
      modalRef.current?.focus();
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      const topModal = openModals.reduce((top, modal) => {
        const topLayer = Number(getComputedStyle(top.overlay).zIndex);
        const layer = Number(getComputedStyle(modal.overlay).zIndex);
        return layer > topLayer || (layer === topLayer && !!(top.overlay.compareDocumentPosition(modal.overlay) & Node.DOCUMENT_POSITION_FOLLOWING))
          ? modal : top;
      }, openModals[0]);
      if (topModal?.token === token) {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      const index = openModals.findIndex((modal) => modal.token === token);
      if (index !== -1) openModals.splice(index, 1);
      mountedRef.current = false;
      queueMicrotask(() => {
        if (!mountedRef.current && previousFocus.current?.isConnected &&
            !openModals.some((modal) => modal.overlay.contains(document.activeElement))) {
          previousFocus.current.focus();
        }
      });
    };
  }, []);

  return createPortal(
    <div
      id={overlayId}
      ref={overlayRef}
      className={`fixed inset-0 flex items-center justify-center bg-[var(--bg-main)]/80 ${overlayClassName} ${nested ? 'z-[var(--z-modal-nested)]' : 'z-[var(--z-modal)]'}`}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        id={id}
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`relative bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-lg text-[var(--text-main)] outline-none ${className}`}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}
