import React, { useState } from 'react';
import { verifyAdminCredentials } from '../utils/adminAuth';
import { soundFX } from '../utils/sound';

interface AdminLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const AdminLoginModal: React.FC<AdminLoginModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (verifyAdminCredentials(username, password)) {
      soundFX.click();
      setUsername('');
      setPassword('');
      setError('');
      onSuccess();
    } else {
      setError('帳號或密碼錯誤，請重新確認。');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm bg-white text-[#16241B] rounded-2xl border border-slate-200 p-6 space-y-4 shadow-xl"
      >
        <div className="space-y-1">
          <h2 className="font-display text-xl font-bold">管理者登入</h2>
          <p className="text-xs text-slate-600">
            輸入管理者帳號與密碼後，即可開啟懸浮「上帝視角檢視器」查看所有角色分配與存活狀態。
          </p>
        </div>

        <div className="space-y-3">
          <div className="space-y-1">
            <label
              htmlFor="admin-username-input"
              className="block text-xs font-semibold text-slate-700"
            >
              管理者帳號
            </label>
            <input
              id="admin-username-input"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="請輸入管理者帳號"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-700"
              autoFocus
            />
          </div>
          <div className="space-y-1">
            <label
              htmlFor="admin-password-input"
              className="block text-xs font-semibold text-slate-700"
            >
              管理者密碼
            </label>
            <input
              id="admin-password-input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="請輸入管理者密碼"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-700"
            />
          </div>
          {error && <p className="text-xs font-medium text-rose-700">{error}</p>}
        </div>

        <div className="flex gap-2 pt-1">
          <button
            type="submit"
            className="flex-1 py-2.5 px-4 rounded-xl bg-[#174E36] hover:bg-[#113B29] text-white font-bold text-sm cursor-pointer"
          >
            登入並開啟上帝視角
          </button>
          <button
            type="button"
            onClick={() => {
              setError('');
              onClose();
            }}
            className="py-2.5 px-4 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-medium cursor-pointer"
          >
            取消
          </button>
        </div>
      </form>
    </div>
  );
};
