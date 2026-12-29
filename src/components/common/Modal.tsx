import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  maxWidth?: number | string;
  closeOnBackdrop?: boolean;
  ariaLabel?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  maxWidth = 580,
  closeOnBackdrop = true,
  ariaLabel,
  footer,
  children,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel || (typeof title === 'string' ? title : 'Dialog')}
      onMouseDown={(e) => {
        if (closeOnBackdrop && e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="modal-card"
        style={{ width: `min(${typeof maxWidth === 'number' ? `${maxWidth}px` : maxWidth}, 100%)` }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        {(title || subtitle) && (
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              gap: 12,
              marginBottom: 16,
            }}
          >
            <div style={{ minWidth: 0 }}>
              {title && (
                <h2 style={{ fontSize: 22, lineHeight: 1.2 }}>{title}</h2>
              )}
              {subtitle && (
                <p className="mut sm" style={{ marginTop: 4 }}>
                  {subtitle}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="btn ghost sm"
              style={{
                minWidth: 36,
                minHeight: 36,
                padding: 0,
                borderRadius: 999,
                flexShrink: 0,
              }}
            >
              <X size={18} />
            </button>
          </div>
        )}

        <div>{children}</div>

        {footer && (
          <div
            style={{
              marginTop: 20,
              paddingTop: 14,
              borderTop: '1px solid var(--line)',
              display: 'flex',
              justifyContent: 'flex-end',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
