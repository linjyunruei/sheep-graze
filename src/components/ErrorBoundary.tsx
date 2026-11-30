import React from 'react';
import { firebaseConfig } from '../firebase';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  isQuotaError: boolean;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      isQuotaError: false,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const raw = error?.message || String(error);
    const isQuota =
      raw.includes('Quota exceeded') ||
      raw.includes('Free daily read units per project');
    return {
      hasError: true,
      errorMessage: raw,
      isQuotaError: isQuota,
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const upgradeUrl = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/firestore/databases/${firebaseConfig.firestoreDatabaseId}/data?openUpgradeDialog=true`;

    return (
      <div className="min-h-screen bg-[#F4F6F0] flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white border border-rose-200 rounded-2xl p-6 sm:p-8 shadow-sm space-y-4">
          <div className="text-xs font-bold text-rose-700">連線與系統異常</div>
          <h1 className="font-display text-2xl font-bold text-[#16241B]">
            牧場連線暫時中斷
          </h1>
          {this.state.isQuotaError ? (
            <div className="text-sm text-slate-700 space-y-2 leading-relaxed">
              <p>
                目前 Firestore 免費方案的每日讀取配額已達上限，配額將於明日重置。
              </p>
              <a
                href={upgradeUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-block text-emerald-700 font-semibold underline"
              >
                前往 Firebase 主控台查看資料庫方案
              </a>
            </div>
          ) : (
            <p className="text-sm text-slate-600 leading-relaxed">
              執行連線操作時發生未預期的錯誤，請重新整理頁面或返回大廳再試一次。
            </p>
          )}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-500 break-all max-h-32 overflow-y-auto">
            {this.state.errorMessage}
          </div>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="w-full py-2.5 px-4 rounded-xl bg-[#174E36] hover:bg-[#113B29] text-white font-bold text-sm cursor-pointer"
          >
            重新載入牧場
          </button>
        </div>
      </div>
    );
  }
}
