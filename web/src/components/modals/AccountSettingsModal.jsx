import React, { useEffect, useId, useState } from 'react';
import { X } from 'lucide-react';
import { closeDialogWithAnimation } from '../../lib/topLayer';
import { useModalDialog } from './useModalDialog';

export function AccountSettingsModal({
  lang = 'en',
  open,
  onClose,
  developer,
  onUpdateProfile,
  onChangePassword,
  onScheduleDeletion,
  onCancelDeletion
}) {
  const isId = lang === 'id';
  const titleId = useId();
  const nameId = useId();
  const currentPwId = useId();
  const newPwId = useId();
  const deletePwId = useId();
  const dialogRef = useModalDialog(open, onClose, true);
  const [name, setName] = useState(developer?.name || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [showDeleteForm, setShowDeleteForm] = useState(false);
  const [deletionBusy, setDeletionBusy] = useState(false);

  useEffect(() => {
    if (developer) setName(developer.name || '');
    setCurrentPassword('');
    setNewPassword('');
    setDeletePassword('');
    setShowDeleteForm(false);
  }, [developer?.name, open]);

  async function handleSaveName(e) {
    e.preventDefault();
    await onUpdateProfile(name.trim());
  }

  async function handleSavePassword(e) {
    e.preventDefault();
    const ok = await onChangePassword(currentPassword, newPassword);
    if (ok) {
      setCurrentPassword('');
      setNewPassword('');
    }
  }

  async function handleRequestDeletion(e) {
    e.preventDefault();
    if (!onScheduleDeletion || !deletePassword) return;
    setDeletionBusy(true);
    try {
      const ok = await onScheduleDeletion(deletePassword);
      if (ok) {
        setDeletePassword('');
        setShowDeleteForm(false);
      }
    } finally {
      setDeletionBusy(false);
    }
  }

  async function handleCancelScheduled() {
    if (!onCancelDeletion) return;
    setDeletionBusy(true);
    try {
      await onCancelDeletion();
    } finally {
      setDeletionBusy(false);
    }
  }

  const deletionDateLabel = developer?.deleteScheduledAt
    ? new Date(developer.deleteScheduledAt).toLocaleString(isId ? 'id-ID' : undefined, {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      })
    : '';

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: 'any' })}
      className="asterlyth-dialog"
      style={{ '--dialog-max-w': '28rem' }}
    >
      {developer && (
        <div className="bg-[#fffdf9] dark:bg-[#1c1916] rounded-[14px] border border-[#1c1814]/15 dark:border-[#f3ede2]/12 shadow-lg w-full p-6 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 id={titleId} className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                {isId ? 'Pengaturan Akun' : 'Account Settings'}
              </h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">{developer.email}</p>
            </div>
            <button
              type="button"
              onClick={() => closeDialogWithAnimation(dialogRef.current)}
              aria-label={isId ? 'Tutup pengaturan akun' : 'Close account settings'}
              className="p-1.5 rounded-md hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSaveName} className="space-y-2.5">
            <label htmlFor={nameId} className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
              {isId ? 'Nama Tampilan / Organisasi' : 'Display / Organization Name'}
            </label>
            <div className="flex gap-2">
              <input
                id={nameId}
                type="text"
                required
                minLength={2}
                value={name}
                onChange={e => setName(e.target.value)}
                className="flex-1 px-3 py-1.5 text-xs bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 rounded-md"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold hover:bg-zinc-800 dark:hover:bg-white cursor-pointer"
              >
                {isId ? 'Simpan' : 'Save'}
              </button>
            </div>
          </form>

          <form onSubmit={handleSavePassword} className="space-y-3 pt-4 border-t border-zinc-200/70 dark:border-zinc-800">
            <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">{isId ? 'Ubah Kata Sandi' : 'Change Password'}</div>
            <div>
              <label htmlFor={currentPwId} className="block text-[11px] font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                {isId ? 'Kata Sandi Saat Ini' : 'Current Password'}
              </label>
              <input
                id={currentPwId}
                type="password"
                autoComplete="current-password"
                required
                value={currentPassword}
                onChange={e => setCurrentPassword(e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 rounded-md"
              />
            </div>
            <div>
              <label htmlFor={newPwId} className="block text-[11px] font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                {isId ? 'Kata Sandi Baru' : 'New Password'}
              </label>
              <input
                id={newPwId}
                type="password"
                autoComplete="new-password"
                minLength={6}
                required
                value={newPassword}
                onChange={e => setNewPassword(e.target.value)}
                placeholder={isId ? 'Minimal 6 karakter' : 'Minimum 6 characters'}
                className="w-full px-3 py-1.5 text-xs bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 rounded-md"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2 rounded-md border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-800 dark:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
            >
              {isId ? 'Perbarui Kata Sandi' : 'Update Password'}
            </button>
          </form>

          <div className="space-y-3 pt-4 border-t border-red-200/70 dark:border-red-900/40">
            <div className="text-xs font-semibold text-red-700 dark:text-red-400">{isId ? 'Hapus Akun' : 'Delete Account'}</div>

            {developer.deleteScheduledAt ? (
              <div className="p-3 rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50/70 dark:bg-red-950/30 space-y-2.5">
                <p className="text-xs text-red-800 dark:text-red-300 leading-relaxed">
                  {developer.deleteInitiatedBy === 'admin'
                    ? (isId
                        ? `Administrator menjadwalkan akun Anda untuk dihapus permanen pada ${deletionDateLabel}.`
                        : `An administrator scheduled your account for permanent deletion on ${deletionDateLabel}.`)
                    : (isId
                        ? `Akun Anda dijadwalkan untuk dihapus permanen pada ${deletionDateLabel}.`
                        : `Your account is scheduled for permanent deletion on ${deletionDateLabel}.`)}
                </p>
                {developer.deleteReason && (
                  <p className="text-[11px] text-red-700 dark:text-red-300/90">
                    {isId ? 'Alasan' : 'Reason'}: {developer.deleteReason}
                  </p>
                )}
                {developer.deleteInitiatedBy === 'admin' ? (
                  <p className="text-[11px] font-medium text-red-700 dark:text-red-400">
                    {isId
                      ? 'Penghapusan ini diinisiasi oleh administrator dan tidak dapat dibatalkan dari profil Anda.'
                      : 'This deletion was initiated by an administrator and cannot be cancelled from your profile.'}
                  </p>
                ) : (
                  <button
                    type="button"
                    disabled={deletionBusy}
                    onClick={handleCancelScheduled}
                    className="w-full py-2 rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
                  >
                    {deletionBusy ? (isId ? 'Membatalkan...' : 'Cancelling...') : (isId ? 'Batalkan Penghapusan Terjadwal' : 'Cancel Scheduled Deletion')}
                  </button>
                )}
              </div>
            ) : !showDeleteForm ? (
              <div className="space-y-2">
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
                  {isId
                    ? 'Hapus permanen akun, proyek, kunci API, dan log verifikasi Anda setelah masa tenggang 7 hari. Anda dapat membatalkannya kapan saja dalam 7 hari.'
                    : 'Permanently delete your account, projects, API keys, and verification logs after a 7-day grace period. You can cancel anytime within 7 days.'}
                </p>
                <button
                  type="button"
                  onClick={() => setShowDeleteForm(true)}
                  className="w-full py-2 rounded-md border border-red-300 dark:border-red-800/70 text-xs font-semibold text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                >
                  {isId ? 'Hapus Akun (Masa Tenggang 7 Hari)' : 'Delete Account (7-Day Grace Period)'}
                </button>
              </div>
            ) : (
              <form onSubmit={handleRequestDeletion} className="space-y-2.5 p-3 rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50/50 dark:bg-red-950/20">
                <label htmlFor={deletePwId} className="block text-[11px] font-medium text-red-800 dark:text-red-300">
                  {isId ? 'Konfirmasi kata sandi Anda untuk menjadwalkan penghapusan dalam 7 hari' : 'Confirm your password to schedule deletion in 7 days'}
                </label>
                <input
                  id={deletePwId}
                  type="password"
                  autoComplete="current-password"
                  required
                  value={deletePassword}
                  onChange={e => setDeletePassword(e.target.value)}
                  placeholder={isId ? 'Kata sandi saat ini' : 'Current password'}
                  className="w-full px-3 py-1.5 text-xs bg-white dark:bg-zinc-900 border border-red-300 dark:border-red-800 text-zinc-900 dark:text-zinc-100 rounded-md"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => { setShowDeleteForm(false); setDeletePassword(''); }}
                    className="flex-1 py-1.5 rounded-md border border-zinc-300 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-300 cursor-pointer"
                  >
                    {isId ? 'Kembali' : 'Back'}
                  </button>
                  <button
                    type="submit"
                    disabled={deletionBusy}
                    className="flex-1 py-1.5 rounded-md bg-red-700 hover:bg-red-800 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    {deletionBusy ? (isId ? 'Menjadwalkan...' : 'Scheduling...') : (isId ? 'Konfirmasi Penghapusan 7 Hari' : 'Confirm 7-Day Deletion')}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </dialog>
  );
}
