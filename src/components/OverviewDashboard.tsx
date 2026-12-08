import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookCheck,
  CheckCircle2,
  ClipboardList,
  Database,
  FileText,
  PenTool,
  Users,
} from 'lucide-react';
import { usePoetry } from '../context/PoetryContext';

export type NavTab =
  | 'overview'
  | 'submit'
  | 'poems'
  | 'duplicates'
  | 'compliance'
  | 'anthology'
  | 'settings';

interface OverviewDashboardProps {
  onNavigate: (tab: NavTab) => void;
}

export function OverviewDashboard({ onNavigate }: OverviewDashboardProps) {
  const {
    isAdmin,
    poems,
    rosterCompliance,
    selectedAnthologyPoems,
    anthologySettings,
    ensureRosterLoaded,
    seedSampleSchoolData,
  } = usePoetry();

  useEffect(() => {
    void ensureRosterLoaded();
  }, [ensureRosterLoaded]);

  const [seeding, setSeeding] = useState(false);
  const [seedMessage, setSeedMessage] = useState<string | null>(null);

  const studentPoems = poems.filter((p) => p.authorRole === 'siswa');
  const teacherPoems = poems.filter((p) => p.authorRole === 'guru');
  const gradedPoems = poems.filter((p) => p.reviewStatus === 'dinilai');
  const flaggedDuplicates = poems.filter(
    (p) => p.duplicateStatus === 'duplikat' || p.duplicateStatus === 'mirip'
  );
  const candidatePoems = poems.filter((p) => p.curationStatus === 'kandidat');

  const studentRoster = rosterCompliance.filter((r) => r.member.participantRole === 'siswa');
  const teacherRoster = rosterCompliance.filter((r) => r.member.participantRole === 'guru');
  const studentsSubmitted = studentRoster.filter((r) => r.submitted).length;
  const teachersSubmitted = teacherRoster.filter((r) => r.submitted).length;

  const studentRate =
    studentRoster.length > 0 ? Math.round((studentsSubmitted / studentRoster.length) * 100) : 0;
  const teacherRate =
    teacherRoster.length > 0 ? Math.round((teachersSubmitted / teacherRoster.length) * 100) : 0;

  // Group student roster by class
  const classBreakdownMap = new Map<string, { total: number; done: number }>();
  for (const item of studentRoster) {
    const cls = item.member.classOrSubject;
    const prev = classBreakdownMap.get(cls) || { total: 0, done: 0 };
    prev.total += 1;
    if (item.submitted) prev.done += 1;
    classBreakdownMap.set(cls, prev);
  }
  const classBreakdown = Array.from(classBreakdownMap.entries()).sort((a, b) =>
    a[0].localeCompare(b[0])
  );

  const handleSeed = async () => {
    setSeeding(true);
    setSeedMessage(null);
    try {
      await seedSampleSchoolData();
      setSeedMessage('Data contoh roster dan puisi SMPN 1 Sukowono berhasil dimuat.');
    } catch (err) {
      setSeedMessage(err instanceof Error ? err.message : 'Gagal memuat data contoh.');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-slate-900">
            Dashboard Pemantauan Literasi
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {anthologySettings?.bookTitle || 'Gema Pena Sukowono'} ·{' '}
            {anthologySettings?.academicYear || 'Tahun Pelajaran 2026/2027'} · Tenggat{' '}
            {anthologySettings?.submissionDeadline || '2026-12-20'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isAdmin && poems.length === 0 && (
            <button
              type="button"
              onClick={handleSeed}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <Database className="w-4 h-4" />
              <span>{seeding ? 'Memuat Contoh...' : 'Muat Data Contoh Sekolah'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('submit')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-900 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
          >
            <PenTool className="w-4 h-4" />
            <span>Kumpulkan Puisi</span>
          </button>
        </div>
      </div>

      {seedMessage && (
        <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50 text-sm text-emerald-900 flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{seedMessage}</span>
        </div>
      )}

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 mb-2">
            <span>Total Puisi Masuk</span>
            <FileText className="w-4 h-4 text-slate-400" />
          </div>
          <p className="font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {poems.length}
          </p>
          <p className="text-xs text-slate-600 mt-2 tabular-nums">
            {studentPoems.length} karya siswa · {teacherPoems.length} karya guru
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 mb-2">
            <span>Sudah Dinilai Guru</span>
            <ClipboardList className="w-4 h-4 text-slate-400" />
          </div>
          <p className="font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {gradedPoems.length}
            <span className="text-base font-normal text-slate-400"> / {poems.length}</span>
          </p>
          <p className="text-xs text-slate-600 mt-2 tabular-nums">
            {poems.length - gradedPoems.length} menunggu penilaian atau revisi
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 mb-2">
            <span>Peringatan Kemiripan</span>
            <AlertTriangle className="w-4 h-4 text-amber-600" />
          </div>
          <p className="font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {flaggedDuplicates.length}
          </p>
          <p className="text-xs text-slate-600 mt-2">
            {flaggedDuplicates.length > 0
              ? 'Perlu verifikasi keaslian naskah'
              : 'Seluruh naskah sementara unik'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 mb-2">
            <span>Terpilih Buku Antologi</span>
            <BookCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {selectedAnthologyPoems.length}
          </p>
          <p className="text-xs text-slate-600 mt-2 tabular-nums">
            {candidatePoems.length} kandidat siap seleksi final
          </p>
        </div>
      </div>

      {/* Compliance Progress Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Rekap Kepatuhan Pengumpulan
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Perbandingan peserta terdaftar yang sudah dan belum mengumpulkan puisi
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('compliance')}
              className="text-xs font-medium text-blue-900 hover:underline whitespace-nowrap shrink-0"
            >
              Lihat Daftar Lengkap
            </button>
          </div>

          {rosterCompliance.length === 0 ? (
            <div className="py-8 text-center border border-dashed border-slate-200 rounded-lg">
              <Users className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-700">
                Belum ada daftar target siswa &amp; guru
              </p>
              <p className="text-xs text-slate-500 mt-1 mb-4">
                Tambahkan daftar kelas atau muat data contoh untuk memantau kelengkapan.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('compliance')}
                className="px-3.5 py-2 text-xs font-medium text-white bg-blue-900 rounded-lg hover:bg-blue-800 transition-colors"
              >
                Kelola Daftar Peserta
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              <div>
                <div className="flex items-center justify-between text-sm mb-1.5">
                  <span className="font-medium text-slate-800">Karya Siswa (Semua Kelas)</span>
                  <span className="font-mono text-xs text-slate-600 tabular-nums">
                    {studentsSubmitted} / {studentRoster.length} sudah ({studentRate}%)
                  </span>
                </div>
                <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-900 transition-all"
                    style={{ width: `${studentRate}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-sm mb-1.5">
                  <span className="font-medium text-slate-800">Karya Guru (Antologi Sekolah)</span>
                  <span className="font-mono text-xs text-slate-600 tabular-nums">
                    {teachersSubmitted} / {teacherRoster.length} sudah ({teacherRate}%)
                  </span>
                </div>
                <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 transition-all"
                    style={{ width: `${teacherRate}%` }}
                  />
                </div>
              </div>

              {classBreakdown.length > 0 && (
                <div className="pt-4 border-t border-slate-200">
                  <p className="text-xs font-medium text-slate-500 mb-3">
                    Rincian Progres per Kelas
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {classBreakdown.map(([cls, stat]) => {
                      const pct = Math.round((stat.done / stat.total) * 100);
                      return (
                        <div
                          key={cls}
                          className="p-3 rounded-lg border border-slate-200 bg-slate-50/70"
                        >
                          <div className="flex items-center justify-between text-xs font-semibold text-slate-800">
                            <span>Kelas {cls}</span>
                            <span className="font-mono tabular-nums text-slate-600">
                              {stat.done}/{stat.total}
                            </span>
                          </div>
                          <div className="w-full h-1.5 bg-slate-200 rounded-full mt-2 overflow-hidden">
                            <div
                              className="h-full bg-blue-800"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Action Queue & Latest Submissions */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-4 mb-4">
              <h2 className="text-base font-semibold text-slate-900">
                Karya Terbaru Masuk
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('poems')}
                className="text-xs font-medium text-blue-900 hover:underline whitespace-nowrap shrink-0"
              >
                Buka Penilaian
              </button>
            </div>

            {poems.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">
                Belum ada naskah puisi yang dikumpulkan.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {poems.slice(0, 5).map((poem) => (
                  <div key={poem.poemId} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {poem.title}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5 truncate">
                          {poem.authorName} · {poem.authorRole === 'guru' ? 'Guru' : `Kelas ${poem.classOrSubject}`}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="font-mono text-xs font-medium text-slate-700 tabular-nums block">
                          {poem.reviewStatus === 'dinilai' ? `Nilai ${poem.totalScore}` : 'Menunggu'}
                        </span>
                        <span
                          className={`text-xs ${
                            poem.duplicateStatus === 'duplikat'
                              ? 'text-red-700 font-medium'
                              : poem.duplicateStatus === 'mirip'
                                ? 'text-amber-700 font-medium'
                                : 'text-emerald-700'
                          }`}
                        >
                          {poem.duplicateStatus === 'duplikat'
                            ? `Duplikat ${poem.similarityScore}%`
                            : poem.duplicateStatus === 'mirip'
                              ? `Mirip ${poem.similarityScore}%`
                              : 'Unik'}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-5 mt-5 border-t border-slate-200 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onNavigate('duplicates')}
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors text-center"
            >
              Periksa Duplikat
            </button>
            <button
              type="button"
              onClick={() => onNavigate('anthology')}
              className="px-3 py-2 text-xs font-medium text-blue-900 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors text-center"
            >
              Kurasi Antologi
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
