import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import firebaseConfig from '../../firebase-applet-config.json';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'Terjadi kesalahan sistem yang tidak terduga.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('ErrorBoundary caught error:', error, errorInfo);
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.reload();
  };

  public render(): ReactNode {
    if (this.state.hasError) {
      let friendlyDetail = this.state.errorMessage;
      let rawErrorText = this.state.errorMessage;
      try {
        const parsed = JSON.parse(this.state.errorMessage) as {
          error?: string;
          operationType?: string;
          path?: string;
        };
        if (parsed && parsed.error) {
          rawErrorText = parsed.error;
          friendlyDetail = `Akses basis data (${parsed.operationType || 'operasi'} pada ${parsed.path || 'dokumen'}): ${parsed.error}`;
        }
      } catch {
        // Keep raw message if not JSON
      }

      const isQuotaError =
        rawErrorText.toLowerCase().includes('quota exceeded') ||
        rawErrorText.toLowerCase().includes('resource-exhausted');

      const upgradeUrl = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/firestore/databases/${firebaseConfig.firestoreDatabaseId}/data?openUpgradeDialog=true`;

      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-slate-200 rounded-xl p-8">
            <div className="flex items-center gap-3 text-red-700 mb-4">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h1 className="text-lg font-semibold text-slate-900">
                {isQuotaError ? 'Kuota Harian Database Sementara Penuh' : 'Terjadi Gangguan Memuat Data'}
              </h1>
            </div>
            {isQuotaError ? (
              <div className="text-sm text-slate-600 leading-relaxed space-y-3 mb-5">
                <p>
                  Batas kuota baca/tulis gratis harian Firestore telah tercapai. Kuota gratis akan otomatis pulih keesokan harinya pada <strong>pukul 15.00 WIB</strong> (00.00 waktu Pasifik).
                </p>
                <p className="text-xs text-slate-500">
                  Admin sekolah dapat melihat rincian kuota atau meningkatkan batas harian di Firebase Console.
                </p>
                <a
                  href={upgradeUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block text-xs font-medium text-blue-900 underline"
                >
                  Buka Pengaturan Kuota Firebase Console
                </a>
              </div>
            ) : (
              <p className="text-sm text-slate-600 leading-relaxed mb-5">
                {friendlyDetail}
              </p>
            )}
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-900 rounded-lg hover:bg-blue-800 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Muat Ulang Aplikasi</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
