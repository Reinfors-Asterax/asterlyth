import React, { useId } from 'react';
import { X } from 'lucide-react';
import { closeDialogWithAnimation } from '../../lib/topLayer';
import { useModalDialog } from './useModalDialog';

export function NewProjectModal({ lang = 'en', open, onClose, newProj, setNewProj, onSubmit }) {
  const titleId = useId();
  const siteNameId = useId();
  const webhookId = useId();
  const dialogRef = useModalDialog(open, onClose, true);
  const isId = lang === 'id';

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: 'any' })}
      className="asterlyth-dialog"
      style={{ '--dialog-max-w': '28rem' }}
    >
      <div className="bg-[#fffdf9] dark:bg-[#1c1916] rounded-[14px] border border-[#1c1814]/15 dark:border-[#f3ede2]/12 shadow-lg w-full p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 id={titleId} className="text-base font-bold text-neutral-900 dark:text-neutral-100">
              {isId ? 'Proyek Situs Baru' : 'New Website Project'}
            </h1>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 mb-4">
              {isId
                ? 'Setiap situs mendapat database jejak perangkat, kunci API, dan aturan skor terpisah.'
                : 'Each website gets an isolated fingerprint database, API key, and scoring policy.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => closeDialogWithAnimation(dialogRef.current)}
            aria-label={isId ? 'Tutup dialog' : 'Close dialog'}
            className="p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500 dark:text-neutral-400 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-3.5">
          <div>
            <label htmlFor={siteNameId} className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
              {isId ? 'Nama Situs / Aplikasi' : 'Website / App Name'}
            </label>
            <input
              id={siteNameId}
              name="siteName"
              type="text"
              required
              autoFocus
              value={newProj.siteName}
              onChange={e => setNewProj({ ...newProj, siteName: e.target.value })}
              placeholder={isId ? 'Aplikasi SaaS Saya' : 'My SaaS App'}
              className="w-full px-3 py-2 text-sm bg-white dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 dark:placeholder-neutral-500 rounded-lg"
            />
          </div>
          <div>
            <label htmlFor={webhookId} className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
              {isId ? 'URL Webhook (Opsional)' : 'Webhook URL (Optional)'}
            </label>
            <input
              id={webhookId}
              name="webhookUrl"
              type="url"
              value={newProj.webhookUrl}
              onChange={e => setNewProj({ ...newProj, webhookUrl: e.target.value })}
              placeholder="https://myapp.com/webhooks/asterlyth"
              className="w-full px-3 py-2 text-sm bg-white dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 dark:placeholder-neutral-500 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => closeDialogWithAnimation(dialogRef.current)}
              className="px-3.5 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
            >
              {isId ? 'Batal' : 'Cancel'}
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-neutral-900 dark:bg-emerald-600 hover:bg-neutral-800 dark:hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
            >
              {isId ? 'Buat Proyek' : 'Create Project'}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
