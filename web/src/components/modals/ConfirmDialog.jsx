import React, { useId } from 'react';
import { closeDialogWithAnimation } from '../../lib/topLayer';
import { useModalDialog } from './useModalDialog';

export function ConfirmDialog({ lang = 'en', config, onClose }) {
  const titleId = useId();
  const descId = useId();
  const open = Boolean(config);
  const dialogRef = useModalDialog(open, onClose, false);
  const isId = lang === 'id';

  function handleConfirm() {
    const action = config?.onConfirm;
    closeDialogWithAnimation(dialogRef.current);
    action?.();
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descId}
      className="asterlyth-dialog"
      style={{ '--dialog-max-w': '26rem' }}
    >
      {config && (
        <div className="bg-[#fffdf9] dark:bg-[#1c1916] rounded-[14px] border border-[#1c1814]/15 dark:border-[#f3ede2]/12 shadow-lg w-full p-6 space-y-4">
          <div>
            <h1 id={titleId} className="text-base font-bold text-neutral-900 dark:text-neutral-100">
              {config.title}
            </h1>
            <p id={descId} className="text-xs text-neutral-600 dark:text-neutral-300 mt-1.5 leading-relaxed">
              {config.message}
            </p>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              autoFocus
              onClick={() => closeDialogWithAnimation(dialogRef.current)}
              className="px-3.5 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
            >
              {isId ? 'Batal' : 'Cancel'}
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 dark:bg-red-600 dark:hover:bg-red-500 text-white text-xs font-semibold cursor-pointer"
            >
              {config.confirmLabel || (isId ? 'Konfirmasi' : 'Confirm')}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
