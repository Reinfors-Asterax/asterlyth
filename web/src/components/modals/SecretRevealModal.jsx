import React, { useId } from 'react';
import { closeDialogWithAnimation } from '../../lib/topLayer';
import { useModalDialog } from './useModalDialog';

export function SecretRevealModal({ lang = 'en', config, onClose, onCopy }) {
  const titleId = useId();
  const descId = useId();
  const open = Boolean(config);
  const dialogRef = useModalDialog(open, onClose, false);
  const isId = lang === 'id';

  function copySecret(value, label) {
    if (!value) return;
    navigator.clipboard?.writeText(value);
    onCopy?.(isId ? `${label} disalin` : `${label} copied`);
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descId}
      className="asterlyth-dialog"
      style={{ '--dialog-max-w': '30rem' }}
    >
      {config && (
        <div className="bg-[#fffdf9] dark:bg-[#1c1916] rounded-[14px] border border-[#1c1814]/15 dark:border-[#f3ede2]/12 shadow-lg w-full p-6 space-y-4">
          <div>
            <h1 id={titleId} className="text-base font-bold text-neutral-900 dark:text-neutral-100">
              {config.title}
            </h1>
            <p id={descId} className="text-xs text-amber-700 dark:text-amber-300 mt-1.5 leading-relaxed">
              {config.subtitle}
            </p>
          </div>

          <div className="space-y-3">
            {config.apiKey && (
              <div>
                <div className="text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  API Key (Secret)
                </div>
                <div className="flex gap-1.5">
                  <input
                    readOnly
                    value={config.apiKey}
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 rounded-md"
                  />
                  <button
                    type="button"
                    onClick={() => copySecret(config.apiKey, 'API Key')}
                    className="px-3 py-1.5 rounded-md border border-neutral-200 dark:border-neutral-700 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
                  >
                    {isId ? 'Salin' : 'Copy'}
                  </button>
                </div>
              </div>
            )}

            {config.webhookSecret && (
              <div>
                <div className="text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  Webhook Secret (HMAC-SHA256)
                </div>
                <div className="flex gap-1.5">
                  <input
                    readOnly
                    value={config.webhookSecret}
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 rounded-md"
                  />
                  <button
                    type="button"
                    onClick={() => copySecret(config.webhookSecret, isId ? 'Secret webhook' : 'Webhook secret')}
                    className="px-3 py-1.5 rounded-md border border-neutral-200 dark:border-neutral-700 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
                  >
                    {isId ? 'Salin' : 'Copy'}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="button"
              autoFocus
              onClick={() => closeDialogWithAnimation(dialogRef.current)}
              className="px-4 py-2 rounded-lg bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-100 dark:hover:bg-neutral-200 text-white dark:text-neutral-900 text-xs font-semibold cursor-pointer"
            >
              {isId ? 'Selesai' : 'Done'}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
