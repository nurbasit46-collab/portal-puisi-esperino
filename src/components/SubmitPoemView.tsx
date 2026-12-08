import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, CheckCircle2, Edit3, FileSearch, Lock, Send, ShieldCheck } from 'lucide-react';
import { usePoetry } from '../context/PoetryContext';
import {
  BLUEPRINT_LIMITS,
  POEM_THEMES,
  STUDENT_CLASSES,
  TEACHER_SUBJECTS,
  type ParticipantRole,
} from '../types/poetry';
import { checkAgainstFingerprints, extractPoemFingerprint } from '../utils/duplicateDetector';

interface SubmitPoemViewProps {
  onSubmitted?: () => void;
  onGoToPoems?: () => void;
}

export function SubmitPoemView({ onSubmitted, onGoToPoems }: SubmitPoemViewProps) {
  const {
    user,
    profile,
    isAdmin,
    isTeacher,
    fingerprints,
    poems,
    roster,
    ensureRosterLoaded,
    submitPoem,
  } = usePoetry();

  useEffect(() => {
    if (isTeacher) {
      void ensureRosterLoaded();
    }
  }, [isTeacher, ensureRosterLoaded]);

  const [authorRole, setAuthorRole] = useState<ParticipantRole>(
    profile?.role === 'guru' ? 'guru' : 'siswa'
  );
  const [selectedRosterId, setSelectedRosterId] = useState('');
  const [authorName, setAuthorName] = useState(profile?.displayName || '');
  const [classOrSubject, setClassOrSubject] = useState(
    profile?.role === 'guru'
      ? profile.classOrSubject || TEACHER_SUBJECTS[0]
      : profile?.classOrSubject && (STUDENT_CLASSES as readonly string[]).includes(profile.classOrSubject)
        ? profile.classOrSubject
        : STUDENT_CLASSES[0]
  );
  const [title, setTitle] = useState('');
  const theme = POEM_THEMES[0];
  const [content, setContent] = useState('');
  const [authorNote, setAuthorNote] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const liveMetrics = useMemo(() => {
    if (!content.trim()) {
      return { wordCount: 0, lineCount: 0 };
    }
    const fp = extractPoemFingerprint(content);
    return { wordCount: fp.wordCount, lineCount: fp.lineCount };
  }, [content]);

  const liveDuplicateCheck = useMemo(() => {
    if (!isTeacher || content.trim().length < 20) return null;
    return checkAgainstFingerprints(content, fingerprints, poems);
  }, [isTeacher, content, fingerprints, poems]);

  const handleRosterSelect = (rosterId: string) => {
    setSelectedRosterId(rosterId);
    const found = roster.find((r) => r.rosterId === rosterId);
    if (found) {
      setAuthorName(found.fullName);
      setAuthorRole(found.participantRole);
      setClassOrSubject(found.classOrSubject);
    }
  };

  const handleRoleChange = (role: ParticipantRole) => {
    setAuthorRole(role);
    setSelectedRosterId('');
    if (role === 'guru') {
      setClassOrSubject(TEACHER_SUBJECTS[0]);
    } else {
      setClassOrSubject(STUDENT_CLASSES[0]);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (title.trim().length < BLUEPRINT_LIMITS.titleMin) {
      setErrorMsg('Judul puisi minimal 2 karakter.');
      return;
    }
    if (content.trim().length < BLUEPRINT_LIMITS.contentMin) {
      setErrorMsg('Isi puisi minimal 10 karakter.');
      return;
    }
    if (authorName.trim().length < BLUEPRINT_LIMITS.displayNameMin) {
      setErrorMsg('Nama penulis minimal 2 karakter.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await submitPoem({
        authorName,
        authorRole: isTeacher ? authorRole : 'siswa',
        classOrSubject,
        rosterId: selectedRosterId,
        title,
        theme,
        content,
        authorNote,
      });

      const dupNotice =
        created.duplicateStatus === 'duplikat'
          ? ` Peringatan: sistem mendeteksi kemiripan tinggi (${created.similarityScore}%) dengan karya lain.`
          : created.duplicateStatus === 'mirip'
            ? ` Catatan: terdeteksi kemiripan parsial (${created.similarityScore}%).`
            : ' Pemeriksaan otomatis menyatakan naskah unik.';

      setSuccessMsg(`Puisi "${created.title}" berhasil dikumpulkan.${dupNotice}`);
      setTitle('');
      setContent('');
      setAuthorNote('');
      setSelectedRosterId('');
      if (onSubmitted) {
        onSubmitted();
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengirim puisi.');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredRoster = roster.filter((r) => r.participantRole === authorRole);

  const ownExistingPoems = useMemo(() => {
    if (!user || isTeacher) return [];
    return poems.filter((p) => p.authorUid === user.uid);
  }, [poems, user, isTeacher]);

  if (!isTeacher && ownExistingPoems.length > 0) {
    const firstPoem = ownExistingPoems[0];
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-slate-900">
            Status Pengumpulan Puisi
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Setiap akun siswa dibatasi maksimal 1 karya puisi untuk menjaga ketertiban arsip dan penilaian.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 max-w-3xl space-y-5">
          <div className="flex items-start gap-3.5">
            <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Anda Sudah Mengumpulkan Puisi
              </h2>
              <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                Pengiriman puisi baru sudah dikunci karena karya Anda telah tercatat di sistem. Jika ingin memperbaiki judul atau isi bait puisi, silakan edit karya yang sudah ada melalui menu <strong>Riwayat &amp; Nilai</strong>.
              </p>
            </div>
          </div>

          <div className="border border-slate-200 rounded-lg bg-slate-50 p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-serif text-lg font-semibold text-slate-900">
                {firstPoem.title}
              </p>
              <span className="font-mono text-xs font-medium text-blue-900 tabular-nums">
                {firstPoem.reviewStatus === 'dinilai'
                  ? `Nilai: ${firstPoem.totalScore} / 100`
                  : firstPoem.reviewStatus === 'revisi'
                    ? 'Perlu Revisi'
                    : 'Menunggu Penilaian'}
              </span>
            </div>
            <p className="text-xs text-slate-600">
              Penulis: {firstPoem.authorName} · Kelas {firstPoem.classOrSubject} · Tema: {firstPoem.theme}
            </p>
            <p className="text-xs text-slate-500 font-mono tabular-nums">
              {firstPoem.lineCount} baris · {firstPoem.wordCount} kata · Status Antologi: {firstPoem.curationStatus}
            </p>
            {ownExistingPoems.length > 1 && (
              <p className="text-xs text-amber-800 pt-1">
                Tercatat ada {ownExistingPoems.length} naskah pada akun Anda sebelumnya. Guru/Admin dapat membantu menghapus naskah ganda yang tidak terpakai.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => (onGoToPoems ? onGoToPoems() : onSubmitted?.())}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-900 rounded-lg hover:bg-blue-800 transition-colors"
            >
              <Edit3 className="w-4 h-4" />
              <span>Lihat &amp; Edit Puisi Saya</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-slate-900">
          Formulir Pengumpulan Puisi
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Kirimkan karya puisi siswa atau guru. Sistem otomatis memeriksa kemiripan naskah sebelum puisi disimpan.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-5"
        >
          {isTeacher && (
            <div className="pb-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-slate-900">Kategori Pengumpul</p>
                <p className="text-xs text-slate-500">
                  Pilih Guru untuk karya antologi pendidik, atau Siswa untuk input/tugas kelas
                </p>
              </div>
              <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
                <button
                  type="button"
                  onClick={() => handleRoleChange('siswa')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                    authorRole === 'siswa'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Karya Siswa
                </button>
                <button
                  type="button"
                  onClick={() => handleRoleChange('guru')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                    authorRole === 'guru'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Karya Guru
                </button>
              </div>
            </div>
          )}

          {isTeacher && filteredRoster.length > 0 && (
            <div>
              <label
                htmlFor="roster-picker"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Pilih dari Daftar Peserta (Opsional untuk menautkan otomatis)
              </label>
              <select
                id="roster-picker"
                value={selectedRosterId}
                onChange={(e) => handleRosterSelect(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
              >
                <option value="">-- Ketik manual atau pilih nama dari roster --</option>
                {filteredRoster.map((item) => (
                  <option key={item.rosterId} value={item.rosterId}>
                    {item.fullName} ({item.classOrSubject})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="author-name" className="block text-xs font-medium text-slate-700 mb-1.5">
                Nama Lengkap Penulis
              </label>
              <input
                id="author-name"
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.displayNameMax}
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder="Contoh: Aulia Rahmawati"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
              />
            </div>

            <div>
              <label htmlFor="class-subject" className="block text-xs font-medium text-slate-700 mb-1.5">
                {authorRole === 'guru' ? 'Mata Pelajaran / Jabatan' : 'Kelas'}
              </label>
              {authorRole === 'guru' ? (
                <select
                  id="class-subject"
                  value={classOrSubject}
                  onChange={(e) => setClassOrSubject(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
                >
                  {!TEACHER_SUBJECTS.includes(classOrSubject as (typeof TEACHER_SUBJECTS)[number]) &&
                    classOrSubject && (
                      <option value={classOrSubject}>{classOrSubject}</option>
                    )}
                  {TEACHER_SUBJECTS.map((subj) => (
                    <option key={subj} value={subj}>
                      {subj}
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  id="class-subject"
                  value={classOrSubject}
                  onChange={(e) => setClassOrSubject(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
                >
                  {STUDENT_CLASSES.map((cls) => (
                    <option key={cls} value={cls}>
                      Kelas {cls}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="poem-title" className="block text-xs font-medium text-slate-700 mb-1.5">
                Judul Puisi
              </label>
              <input
                id="poem-title"
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.titleMax}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Masukkan judul puisi"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
              />
            </div>

            <div>
              <label htmlFor="poem-theme" className="block text-xs font-medium text-slate-700 mb-1.5">
                Tema Puisi (Tema Resmi)
              </label>
              <input
                id="poem-theme"
                type="text"
                readOnly
                value={theme}
                className="w-full px-3 py-2 text-sm font-medium text-slate-800 bg-slate-50 border border-slate-300 rounded-lg cursor-default focus:outline-none"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="poem-content" className="block text-xs font-medium text-slate-700">
                Isi Puisi Lengkap
              </label>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {liveMetrics.lineCount} baris · {liveMetrics.wordCount} kata
              </span>
            </div>
            <textarea
              id="poem-content"
              required
              rows={11}
              maxLength={BLUEPRINT_LIMITS.contentMax}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Tuliskan bait-bait puisi Anda di sini. Gunakan Enter untuk memisahkan baris dan baris kosong untuk memisahkan bait..."
              className="w-full px-4 py-3 font-serif text-base leading-relaxed bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
            />
          </div>

          <div>
            <label htmlFor="author-note" className="block text-xs font-medium text-slate-700 mb-1.5">
              Catatan Penulis / Sumber Inspirasi (Opsional)
            </label>
            <input
              id="author-note"
              type="text"
              maxLength={BLUEPRINT_LIMITS.authorNoteMax}
              value={authorNote}
              onChange={(e) => setAuthorNote(e.target.value)}
              placeholder="Contoh: Terinspirasi suasana pagi di halaman SMPN 1 Sukowono"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
            />
          </div>

          {errorMsg && (
            <div className="p-3.5 rounded-lg border border-red-200 bg-red-50 text-sm text-red-800">
              {errorMsg}
            </div>
          )}

          {successMsg && (
            <div className="p-3.5 rounded-lg border border-emerald-200 bg-emerald-50 text-sm text-emerald-900 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-900 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <Send className="w-4 h-4" />
              <span>{submitting ? 'Menyimpan Puisi...' : 'Kumpulkan Puisi Sekarang'}</span>
            </button>
          </div>
        </form>

        {/* Live Duplicate Check & Guidelines */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-3">
              <FileSearch className="w-4 h-4 text-blue-900" />
              <span>Pemeriksa Keaslian Otomatis</span>
            </div>

            {!isTeacher ? (
              <p className="text-xs text-slate-600 leading-relaxed">
                Tuliskan karya puisi asli Anda. Setelah dikumpulkan, guru Bahasa Indonesia dan sistem sekolah akan memindai keaslian naskah terhadap arsip SMPN 1 Sukowono.
              </p>
            ) : !liveDuplicateCheck ? (
              <p className="text-xs text-slate-500 leading-relaxed">
                Mulai mengetik isi puisi (minimal 20 karakter) untuk menjalankan pemindaian sidik jari naskah terhadap {fingerprints.length} puisi di arsip SMPN 1 Sukowono.
              </p>
            ) : liveDuplicateCheck.duplicateStatus === 'duplikat' ? (
              <div className="p-3.5 rounded-lg border border-red-200 bg-red-50 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-red-800">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>Terindikasi Duplikat ({liveDuplicateCheck.similarityScore}%)</span>
                </div>
                <p className="text-xs text-red-700 leading-relaxed">
                  Terdapat kemiripan baris/frasa sangat tinggi dengan puisi yang sudah masuk
                  {liveDuplicateCheck.matchedTitle
                    ? ` ("${liveDuplicateCheck.matchedTitle}" oleh ${liveDuplicateCheck.matchedAuthorName})`
                    : ''}
                  . Pastikan karya ini murni tulisan Anda sendiri.
                </p>
              </div>
            ) : liveDuplicateCheck.duplicateStatus === 'mirip' ? (
              <div className="p-3.5 rounded-lg border border-amber-200 bg-amber-50 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>Kemiripan Parsial ({liveDuplicateCheck.similarityScore}%)</span>
                </div>
                <p className="text-xs text-amber-800 leading-relaxed">
                  Beberapa frasa mirip dengan karya terdahulu. Admin dan Guru penilai akan meninjau keasliannya.
                </p>
              </div>
            ) : (
              <div className="p-3.5 rounded-lg border border-emerald-200 bg-emerald-50 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>Naskah Terverifikasi Unik ({liveDuplicateCheck.similarityScore}%)</span>
                </div>
                <p className="text-xs text-emerald-800 leading-relaxed">
                  Tidak ditemukan kesamaan signifikan terhadap {fingerprints.length} naskah lain di arsip sekolah.
                </p>
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Kriteria Penilaian &amp; Seleksi Antologi
            </h3>
            <ul className="space-y-2 text-xs text-slate-600 leading-relaxed">
              <li>1. Diksi &amp; Gaya Bahasa / Majas (maks. 25 poin)</li>
              <li>2. Kedalaman Tema &amp; Amanat (maks. 25 poin)</li>
              <li>3. Keaslian &amp; Kreativitas Gagasan (maks. 25 poin)</li>
              <li>4. Rima, Irama &amp; Tipografi Bait (maks. 25 poin)</li>
            </ul>
            {!isTeacher && (
              <p className="text-xs text-slate-500 pt-2 border-t border-slate-100">
                Ketentuan: Setiap siswa hanya dapat mengirim 1 karya puisi. Perubahan naskah selanjutnya dilakukan melalui menu Riwayat &amp; Nilai.
              </p>
            )}
            {isAdmin && (
              <p className="text-xs text-slate-500 pt-2 border-t border-slate-100">
                Mode Admin aktif: Anda juga dapat menginputkan karya siswa/guru secara kolektif melalui formulir ini.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
