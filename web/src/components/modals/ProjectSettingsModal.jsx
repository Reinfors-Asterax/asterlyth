import React, { useEffect, useId, useState } from 'react';
import { X } from 'lucide-react';
import { closeDialogWithAnimation } from '../../lib/topLayer';
import { useModalDialog } from './useModalDialog';

export function ProjectSettingsModal({ lang = 'en', open, onClose, project, onSave, onDelete }) {
  const titleId = useId();
  const nameId = useId();
  const dialogRef = useModalDialog(open, onClose, true);
  const isId = lang === 'id';
  const [siteName, setSiteName] = useState(project?.siteName || '');
  const [status, setStatus] = useState(project?.status || 'active');

  useEffect(() => {
    if (project) {
      setSiteName(project.siteName || '');
      setStatus(project.status || 'active');
    }
  }, [project?.id, open]);

  async function handleSubmit(e) {
    e.preventDefault();
    const ok = await onSave({ siteName: siteName.trim(), status });
    if (ok) closeDialogWithAnimation(dialogRef.current);
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: 'any' })}
      className="asterlyth-dialog"
      style={{ '--dialog-max-w': '28rem' }}
    >
      {project && (
        <div className="bg-[#fffdf9] dark:bg-[#1c1916] rounded-[14px] border border-[#1c1814]/15 dark:border-[#f3ede2]/12 shadow-lg w-full p-6 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 id={titleId} className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                {isId ? 'Pengaturan Proyek' : 'Project Settings'}
              </h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 font-mono">{project.siteKey}</p>
            </div>
            <button
              type="button"
              onClick={() => closeDialogWithAnimation(dialogRef.current)}
              aria-label={isId ? 'Tutup pengaturan proyek' : 'Close project settings'}
              className="p-1.5 rounded-md hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor={nameId} className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                {isId ? 'Nama Situs Web' : 'Website Name'}
              </label>
              <input
                id={nameId}
                type="text"
                required
                minLength={2}
                value={siteName}
                onChange={e => setSiteName(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 rounded-md"
              />
            </div>

            <div className="flex items-center justify-between gap-3 p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60">
              <div>
                <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100">{isId ? 'Status API' : 'API Status'}</div>
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {status === 'active'
                    ? (isId ? 'Menerima permintaan verifikasi' : 'Accepting verification requests')
                    : (isId ? 'Dijeda — kunci API ditolak sementara' : 'Paused — API keys temporarily rejected')}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setStatus(s => (s === 'active' ? 'revoked' : 'active'))}
                className="px-3 py-1.5 rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                {status === 'active' ? (isId ? 'Jeda Kunci' : 'Pause Keys') : (isId ? 'Aktifkan Kunci' : 'Resume Keys')}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-200/70 dark:border-zinc-800">
              <button
                type="button"
                onClick={onDelete}
                className="px-3 py-1.5 rounded-md border border-red-200 dark:border-red-900/60 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
              >
                {isId ? 'Hapus Proyek' : 'Delete Project'}
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => closeDialogWithAnimation(dialogRef.current)}
                  className="px-3 py-1.5 rounded-md border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  {isId ? 'Batal' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-3.5 py-1.5 rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold hover:bg-zinc-800 dark:hover:bg-white cursor-pointer"
                >
                  {isId ? 'Simpan' : 'Save'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </dialog>
  );
}
