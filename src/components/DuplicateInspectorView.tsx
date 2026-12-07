import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { usePoetry } from '../context/PoetryContext';
import { comparePoemsDetailed } from '../utils/duplicateDetector';

export function DuplicateInspectorView() {
  const { poems, runFullDuplicateScan, updateDuplicateFlag, gradePoem, curatePoem } = usePoetry();

  const [scanning, setScanning] = useState(false);
  const [scanMsg, setScanMsg] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string>('');
  const [showAll, setShowAll] = useState(false);

  const flaggedPoems = useMemo(() => {
    const list = showAll
      ? poems
      : poems.filter((p) => p.duplicateStatus === 'duplikat' || p.duplicateStatus === 'mirip');
    return [...list].sort((a, b) => b.similarityScore - a.similarityScore);
  }, [poems, showAll]);

  const activePoem = useMemo(() => {
    if (selectedId) {
      const found = flaggedPoems.find((p) => p.poemId === selectedId);
      if (found) return found;
    }
    return flaggedPoems[0];
  }, [flaggedPoems, selectedId]);

  const matchedPoem = useMemo(() => {
    if (!activePoem || !activePoem.matchedPoemId) return undefined;
    return poems.find((p) => p.poemId === activePoem.matchedPoemId);
  }, [activePoem, poems]);

  const detailedDiff = useMemo(() => {
    if (!activePoem || !matchedPoem) return null;
    return comparePoemsDetailed(activePoem.content, matchedPoem.content);
  }, [activePoem, matchedPoem]);

  const handleScanAll = async () => {
    setScanning(true);
    setScanMsg(null);
    try {
      const updated = await runFullDuplicateScan();
      setScanMsg(
        updated > 0
          ? `Pemindaian selesai: ${updated} status kemiripan naskah diperbarui.`
          : 'Pemindaian selesai: seluruh data kemiripan sudah mutakhir.'
      );
    } finally {
      setScanning(false);
    }
  };

  const handleMarkUnique = async () => {
    if (!activePoem) return;
    await updateDuplicateFlag(activePoem.poemId, 'unik');
    setScanMsg(`"${activePoem.title}" ditandai sebagai karya unik.`);
  };

  const handleRejectDuplicate = async () => {
    if (!activePoem) return;
    await gradePoem({
      poemId: activePoem.poemId,
      rubricDiksi: activePoem.rubricDiksi,
      rubricTema: activePoem.rubricTema,
      rubricKeaslian: 0,
      rubricIrama: activePoem.rubricIrama,
      teacherFeedback: `Ditolak/Perlu revisi karena terdeteksi kemiripan ${activePoem.similarityScore}% dengan "${activePoem.matchedTitle}". Silakan buat puisi asli.`,
      reviewStatus: 'revisi',
      duplicateStatus: 'duplikat',
    });
    await curatePoem({
      poemId: activePoem.poemId,
      curationStatus: 'ditolak',
      anthologySection: '',
      anthologyOrder: 0,
    });
    setScanMsg(`"${activePoem.title}" ditandai revisi & dikeluarkan dari seleksi antologi.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-slate-900">
            Deteksi Puisi Duplikat Otomatis
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Periksa kesamaan baris dan frasa antar-naskah siswa maupun guru secara berdampingan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setShowAll(false)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                !showAll ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Terindikasi Mirip/Duplikat
            </button>
            <button
              type="button"
              onClick={() => setShowAll(true)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                showAll ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Semua Naskah
            </button>
          </div>

          <button
            type="button"
            onClick={handleScanAll}
            disabled={scanning}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-900 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${scanning ? 'animate-spin' : ''}`} />
            <span>{scanning ? 'Memindai...' : 'Pindai Ulang Semua'}</span>
          </button>
        </div>
      </div>

      {scanMsg && (
        <div className="p-3.5 rounded-xl border border-blue-200 bg-blue-50 text-xs text-blue-900">
          {scanMsg}
        </div>
      )}

      {flaggedPoems.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <ShieldCheck className="w-10 h-10 text-emerald-600 mx-auto mb-3" />
          <h2 className="text-base font-semibold text-slate-900">
            Tidak Ada Indikasi Duplikat
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Seluruh {poems.length} naskah puisi yang masuk saat ini lolos pemeriksaan keaslian otomatis.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Flagged List */}
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 max-h-[680px] overflow-y-auto">
            {flaggedPoems.map((poem) => (
              <button
                key={poem.poemId}
                type="button"
                onClick={() => setSelectedId(poem.poemId)}
                className={`w-full text-left p-4 transition-colors ${
                  activePoem?.poemId === poem.poemId ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-serif text-sm font-semibold text-slate-900 truncate">
                      {poem.title}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5 truncate">
                      {poem.authorName} · {poem.classOrSubject}
                    </p>
                  </div>
                  <span
                    className={`font-mono text-xs font-semibold tabular-nums shrink-0 ${
                      poem.duplicateStatus === 'duplikat'
                        ? 'text-red-700'
                        : poem.duplicateStatus === 'mirip'
                          ? 'text-amber-700'
                          : 'text-emerald-700'
                    }`}
                  >
                    {poem.similarityScore}%
                  </span>
                </div>
                {poem.matchedTitle && (
                  <p className="text-xs text-slate-500 mt-2 truncate">
                    Pembanding: {poem.matchedTitle}
                  </p>
                )}
              </button>
            ))}
          </div>

          {/* Side-by-Side Diff Panel */}
          {activePoem && (
            <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
                <div>
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    {activePoem.duplicateStatus === 'duplikat' ? (
                      <span className="inline-flex items-center gap-1.5 text-red-700">
                        <ShieldAlert className="w-4 h-4" />
                        <span>Duplikat Tinggi ({activePoem.similarityScore}%)</span>
                      </span>
                    ) : activePoem.duplicateStatus === 'mirip' ? (
                      <span className="inline-flex items-center gap-1.5 text-amber-700">
                        <AlertTriangle className="w-4 h-4" />
                        <span>Kemiripan Parsial ({activePoem.similarityScore}%)</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-emerald-700">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Ditandai Unik ({activePoem.similarityScore}%)</span>
                      </span>
                    )}
                  </div>
                  <h2 className="font-serif text-xl font-semibold text-slate-900 mt-1">
                    Perbandingan Naskah Berdampingan
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleMarkUnique()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Tandai Unik</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleRejectDuplicate()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 transition-colors"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Minta Revisi / Tolak</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Left Poem */}
                <div className="border border-slate-200 rounded-lg p-4 bg-slate-50/50">
                  <p className="text-xs font-medium text-slate-500">Naskah Diperiksa</p>
                  <p className="font-serif text-base font-semibold text-slate-900 mt-0.5">
                    {activePoem.title}
                  </p>
                  <p className="text-xs text-slate-600 mb-3">
                    {activePoem.authorName} · {activePoem.classOrSubject}
                  </p>
                  <div className="space-y-1 font-serif text-sm leading-relaxed">
                    {activePoem.content.split(/\r?\n/).map((line, idx) => {
                      const isMatch = detailedDiff?.matchedLinesA.has(idx);
                      return (
                        <p
                          key={idx}
                          className={`px-2 py-0.5 rounded ${
                            isMatch
                              ? 'bg-red-100/80 text-red-950 font-medium'
                              : 'text-slate-800'
                          }`}
                        >
                          {line || '\u00A0'}
                        </p>
                      );
                    })}
                  </div>
                </div>

                {/* Right Matched Poem */}
                <div className="border border-slate-200 rounded-lg p-4 bg-slate-50/50">
                  <p className="text-xs font-medium text-slate-500">Naskah Pembanding</p>
                  {matchedPoem ? (
                    <>
                      <p className="font-serif text-base font-semibold text-slate-900 mt-0.5">
                        {matchedPoem.title}
                      </p>
                      <p className="text-xs text-slate-600 mb-3">
                        {matchedPoem.authorName} · {matchedPoem.classOrSubject}
                      </p>
                      <div className="space-y-1 font-serif text-sm leading-relaxed">
                        {matchedPoem.content.split(/\r?\n/).map((line, idx) => {
                          const isMatch = detailedDiff?.matchedLinesB.has(idx);
                          return (
                            <p
                              key={idx}
                              className={`px-2 py-0.5 rounded ${
                                isMatch
                                  ? 'bg-amber-100/80 text-amber-950 font-medium'
                                  : 'text-slate-800'
                              }`}
                            >
                              {line || '\u00A0'}
                            </p>
                          );
                        })}
                      </div>
                    </>
                  ) : (
                    <p className="text-xs text-slate-500 py-8 text-center">
                      Tidak ada naskah pembanding yang terikat untuk karya ini.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
