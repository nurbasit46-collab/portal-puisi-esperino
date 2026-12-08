import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  Link2,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import { usePoetry } from '../context/PoetryContext';
import {
  ANTHOLOGY_SECTIONS,
  BLUEPRINT_LIMITS,
  POEM_THEMES,
  STUDENT_CLASSES,
  TEACHER_SUBJECTS,
  type CurationStatus,
  type ParticipantRole,
  type PoemSubmission,
  type ReviewStatus,
} from '../types/poetry';

export function PoemGradingView() {
  const {
    user,
    isAdmin,
    isTeacher,
    poems,
    roster,
    rosterCompliance,
    ensureRosterLoaded,
    gradePoem,
    curatePoem,
    updateOwnPoem,
    linkPoemToRoster,
    deletePoem,
  } = usePoetry();

  useEffect(() => {
    if (isTeacher) {
      void ensureRosterLoaded();
    }
  }, [isTeacher, ensureRosterLoaded]);

  const [roleFilter, setRoleFilter] = useState<'semua' | 'siswa' | 'guru'>('semua');
  const [reviewFilter, setReviewFilter] = useState<'semua' | ReviewStatus>('semua');
  const [onlyMultiSubmitters, setOnlyMultiSubmitters] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedPoemId, setSelectedPoemId] = useState<string>('');

  // Grading state
  const [diksi, setDiksi] = useState(20);
  const [tema, setTema] = useState(20);
  const [keaslian, setKeaslian] = useState(20);
  const [irama, setIrama] = useState(20);
  const [feedback, setFeedback] = useState('');
  const [reviewStatus, setReviewStatus] = useState<ReviewStatus>('dinilai');
  const [savingGrade, setSavingGrade] = useState(false);
  const [gradeNotice, setGradeNotice] = useState<string | null>(null);

  // Student edit mode state
  const [editingOwn, setEditingOwn] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editNote, setEditNote] = useState('');

  // Teacher/Admin author & roster link editor
  const [editingLink, setEditingLink] = useState(false);
  const [linkRosterId, setLinkRosterId] = useState('');
  const [linkAuthorName, setLinkAuthorName] = useState('');
  const [linkAuthorRole, setLinkAuthorRole] = useState<ParticipantRole>('siswa');
  const [linkClassOrSubject, setLinkClassOrSubject] = useState('');
  const [linkRosterSearch, setLinkRosterSearch] = useState('');
  const [savingLink, setSavingLink] = useState(false);

  const multiSubmitterInfo = useMemo(() => {
    const groups = new Map<string, PoemSubmission[]>();
    for (const p of poems) {
      if (p.authorRole !== 'siswa') continue;
      const key = `${p.authorName.trim().toLowerCase()}::${p.classOrSubject.trim().toLowerCase()}`;
      const list = groups.get(key) || [];
      list.push(p);
      groups.set(key, list);
    }
    const duplicatePoemIds = new Set<string>();
    let studentCount = 0;
    for (const list of groups.values()) {
      if (list.length > 1) {
        studentCount += 1;
        list.forEach((p) => duplicatePoemIds.add(p.poemId));
      }
    }
    return { studentCount, duplicatePoemIds };
  }, [poems]);

  useEffect(() => {
    if (onlyMultiSubmitters && multiSubmitterInfo.duplicatePoemIds.size === 0) {
      setOnlyMultiSubmitters(false);
    }
  }, [onlyMultiSubmitters, multiSubmitterInfo.duplicatePoemIds.size]);

  const filteredPoems = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    return poems.filter((p) => {
      if (onlyMultiSubmitters && !multiSubmitterInfo.duplicatePoemIds.has(p.poemId)) return false;
      if (roleFilter !== 'semua' && p.authorRole !== roleFilter) return false;
      if (reviewFilter !== 'semua' && p.reviewStatus !== reviewFilter) return false;
      if (q) {
        const hay = `${p.title} ${p.authorName} ${p.classOrSubject} ${p.theme}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [poems, onlyMultiSubmitters, multiSubmitterInfo, roleFilter, reviewFilter, searchTerm]);

  const activePoem: PoemSubmission | undefined = useMemo(() => {
    if (selectedPoemId) {
      const found = filteredPoems.find((p) => p.poemId === selectedPoemId);
      if (found) return found;
    }
    return filteredPoems[0];
  }, [filteredPoems, selectedPoemId]);

  useEffect(() => {
    if (!activePoem) return;
    setDiksi(activePoem.reviewStatus === 'menunggu' ? 20 : activePoem.rubricDiksi);
    setTema(activePoem.reviewStatus === 'menunggu' ? 20 : activePoem.rubricTema);
    setKeaslian(
      activePoem.reviewStatus === 'menunggu'
        ? activePoem.duplicateStatus === 'duplikat'
          ? 5
          : 20
        : activePoem.rubricKeaslian
    );
    setIrama(activePoem.reviewStatus === 'menunggu' ? 20 : activePoem.rubricIrama);
    setFeedback(activePoem.teacherFeedback || '');
    setReviewStatus(activePoem.reviewStatus === 'menunggu' ? 'dinilai' : activePoem.reviewStatus);
    setGradeNotice(null);
    setEditingOwn(false);
    setEditingLink(false);
  }, [activePoem?.poemId]);

  const linkedRosterMember = useMemo(() => {
    if (!activePoem || rosterCompliance.length === 0) return null;
    const found = rosterCompliance.find((item) =>
      item.poems.some((p) => p.poemId === activePoem.poemId)
    );
    return found?.member ?? null;
  }, [activePoem, rosterCompliance]);

  const filteredRosterOptions = useMemo(() => {
    const q = linkRosterSearch.toLowerCase().trim();
    const submittedIds = new Set(
      rosterCompliance.filter((r) => r.submitted).map((r) => r.member.rosterId)
    );
    return roster
      .filter((r) => {
        if (!q) return true;
        return `${r.fullName} ${r.classOrSubject} ${r.nipOrNis}`.toLowerCase().includes(q);
      })
      .sort((a, b) => {
        const aMissing = submittedIds.has(a.rosterId) ? 1 : 0;
        const bMissing = submittedIds.has(b.rosterId) ? 1 : 0;
        if (aMissing !== bMissing) return aMissing - bMissing;
        return a.fullName.localeCompare(b.fullName);
      });
  }, [roster, rosterCompliance, linkRosterSearch]);

  const startEditLink = () => {
    if (!activePoem) return;
    setLinkRosterId(activePoem.rosterId || linkedRosterMember?.rosterId || '');
    setLinkAuthorName(activePoem.authorName);
    setLinkAuthorRole(activePoem.authorRole);
    setLinkClassOrSubject(activePoem.classOrSubject);
    setLinkRosterSearch('');
    setEditingLink(true);
    setGradeNotice(null);
  };

  const handleSelectRosterForLink = (rosterId: string) => {
    setLinkRosterId(rosterId);
    const member = roster.find((r) => r.rosterId === rosterId);
    if (member) {
      setLinkAuthorName(member.fullName);
      setLinkAuthorRole(member.participantRole);
      setLinkClassOrSubject(member.classOrSubject);
    }
  };

  const handleSaveLinkEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!activePoem) return;
    setSavingLink(true);
    setGradeNotice(null);
    try {
      await linkPoemToRoster(activePoem.poemId, {
        rosterId: linkRosterId,
        authorName: linkAuthorName,
        classOrSubject: linkClassOrSubject,
        authorRole: linkAuthorRole,
      });
      setEditingLink(false);
      setGradeNotice(
        `Identitas penulis "${linkAuthorName.trim()}" (${linkClassOrSubject.trim()}) berhasil disimpan & dihubungkan.`
      );
    } finally {
      setSavingLink(false);
    }
  };

  const liveTotal = diksi + tema + keaslian + irama;

  const handleSaveGrade = async (e: FormEvent) => {
    e.preventDefault();
    if (!activePoem) return;
    setSavingGrade(true);
    setGradeNotice(null);
    try {
      await gradePoem({
        poemId: activePoem.poemId,
        rubricDiksi: diksi,
        rubricTema: tema,
        rubricKeaslian: keaslian,
        rubricIrama: irama,
        teacherFeedback: feedback,
        reviewStatus,
      });
      setGradeNotice(`Nilai (${liveTotal}/100) dan catatan guru berhasil disimpan.`);
    } finally {
      setSavingGrade(false);
    }
  };

  const handleQuickCurate = async (status: CurationStatus) => {
    if (!activePoem) return;
    const defaultSection =
      activePoem.anthologySection ||
      (activePoem.authorRole === 'guru' ? ANTHOLOGY_SECTIONS[0] : ANTHOLOGY_SECTIONS[1]);
    await curatePoem({
      poemId: activePoem.poemId,
      curationStatus: status,
      anthologySection: defaultSection,
      anthologyOrder: activePoem.anthologyOrder || 1,
    });
    setGradeNotice(`Status kurasi diubah menjadi "${status}".`);
  };

  const startEditOwn = () => {
    if (!activePoem) return;
    setEditTitle(activePoem.title);
    setEditContent(activePoem.content);
    setEditNote(activePoem.authorNote);
    setEditingOwn(true);
  };

  const handleSaveOwnEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!activePoem) return;
    setSavingGrade(true);
    try {
      await updateOwnPoem(activePoem.poemId, {
        authorName: activePoem.authorName,
        authorRole: activePoem.authorRole,
        classOrSubject: activePoem.classOrSubject,
        rosterId: activePoem.rosterId,
        title: editTitle,
        theme: POEM_THEMES[0],
        content: editContent,
        authorNote: editNote,
      });
      setEditingOwn(false);
      setGradeNotice('Revisi puisi Anda berhasil disimpan dan dipindai ulang.');
    } finally {
      setSavingGrade(false);
    }
  };

  const handleExportGradesCsv = () => {
    const header = [
      'Judul Puisi',
      'Penulis',
      'Peran',
      'Kelas / Mapel',
      'Tema',
      'Status Duplikat',
      'Kemiripan (%)',
      'Diksi',
      'Tema',
      'Keaslian',
      'Irama',
      'Total Nilai',
      'Status Nilai',
      'Status Antologi',
      'Catatan Guru',
    ];
    const rows = filteredPoems.map((p) => [
      `"${p.title.replace(/"/g, '""')}"`,
      `"${p.authorName.replace(/"/g, '""')}"`,
      p.authorRole === 'guru' ? 'Guru' : 'Siswa',
      `"${p.classOrSubject.replace(/"/g, '""')}"`,
      `"${p.theme.replace(/"/g, '""')}"`,
      p.duplicateStatus,
      p.similarityScore,
      p.rubricDiksi,
      p.rubricTema,
      p.rubricKeaslian,
      p.rubricIrama,
      p.totalScore,
      p.reviewStatus,
      p.curationStatus,
      `"${p.teacherFeedback.replace(/"/g, '""')}"`,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'rekap-nilai-puisi-smpn1sukowono.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-slate-900">
            {isTeacher ? 'Daftar Karya & Penilaian Rubrik Guru' : 'Riwayat & Nilai Puisi Saya'}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {isTeacher
              ? 'Baca naskah puisi yang masuk, berikan penilaian 4 aspek rubrik, dan tandai kandidat buku antologi.'
              : 'Pantau hasil penilaian guru, catatan umpan balik, serta status seleksi antologi sekolah.'}
          </p>
        </div>

        {isTeacher && (
          <button
            type="button"
            onClick={handleExportGradesCsv}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 self-start"
          >
            <Download className="w-4 h-4" />
            <span>Unduh Rekap Nilai CSV</span>
          </button>
        )}
      </div>

      {isTeacher && multiSubmitterInfo.studentCount > 0 && (
        <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-amber-950">
            Terdeteksi <strong>{multiSubmitterInfo.studentCount} siswa</strong> yang mengirim lebih dari 1 puisi sebelumnya ({multiSubmitterInfo.duplicatePoemIds.size} total naskah). Pengiriman baru kini sudah dibatasi 1 puisi per siswa, dan Anda dapat menyaring naskah ganda tersebut untuk dibersihkan.
          </p>
          <button
            type="button"
            onClick={() => setOnlyMultiSubmitters((v) => !v)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              onlyMultiSubmitters
                ? 'bg-amber-900 text-white border-amber-900'
                : 'bg-white text-amber-900 border-amber-300 hover:bg-amber-100'
            }`}
          >
            {onlyMultiSubmitters
              ? 'Tampilkan Semua Karya'
              : `Saring Pengirim Ganda (${multiSubmitterInfo.duplicatePoemIds.size})`}
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {isTeacher && (
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['semua', 'siswa', 'guru'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRoleFilter(r)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    roleFilter === r
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {r === 'semua' ? 'Semua Karya' : r === 'siswa' ? 'Siswa' : 'Guru'}
                </button>
              ))}
            </div>
          )}

          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['semua', 'menunggu', 'dinilai', 'revisi'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setReviewFilter(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  reviewFilter === st
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st === 'semua'
                  ? 'Semua Status'
                  : st === 'menunggu'
                    ? 'Menunggu'
                    : st === 'dinilai'
                      ? 'Sudah Dinilai'
                      : 'Revisi'}
              </button>
            ))}
          </div>
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Cari judul, penulis, kelas..."
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20"
          />
        </div>
      </div>

      {filteredPoems.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <p className="text-sm font-medium text-slate-700">
            Belum ada karya puisi yang sesuai dengan filter ini.
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Silakan kumpulkan puisi baru atau ubah filter pencarian di atas.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Submission List */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 max-h-[720px] overflow-y-auto">
            {filteredPoems.map((poem) => {
              const selected = activePoem?.poemId === poem.poemId;
              return (
                <button
                  key={poem.poemId}
                  type="button"
                  onClick={() => setSelectedPoemId(poem.poemId)}
                  className={`w-full text-left p-4 transition-colors ${
                    selected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-serif text-base font-semibold text-slate-900 truncate">
                        {poem.title}
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5 truncate">
                        {poem.authorName} ·{' '}
                        {poem.authorRole === 'guru' ? poem.classOrSubject : `Kelas ${poem.classOrSubject}`}
                      </p>
                    </div>
                    <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums shrink-0">
                      {poem.reviewStatus === 'dinilai' ? `${poem.totalScore}` : '-'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 mt-2.5 text-xs">
                    {poem.reviewStatus === 'dinilai' ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Dinilai</span>
                      </span>
                    ) : poem.reviewStatus === 'revisi' ? (
                      <span className="inline-flex items-center gap-1 text-amber-700">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>Revisi</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-slate-500">
                        <Clock className="w-3.5 h-3.5" />
                        <span>Menunggu</span>
                      </span>
                    )}

                    <span aria-hidden="true" className="text-slate-300">·</span>

                    <span
                      className={
                        poem.duplicateStatus === 'duplikat'
                          ? 'text-red-700 font-medium'
                          : poem.duplicateStatus === 'mirip'
                            ? 'text-amber-700 font-medium'
                            : 'text-slate-500'
                      }
                    >
                      {poem.duplicateStatus === 'duplikat'
                        ? `Duplikat ${poem.similarityScore}%`
                        : poem.duplicateStatus === 'mirip'
                          ? `Mirip ${poem.similarityScore}%`
                          : 'Unik'}
                    </span>

                    <span aria-hidden="true" className="text-slate-300">·</span>

                    <span className="text-slate-600 capitalize">
                      Antologi: {poem.curationStatus}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: Reading Stage & Rubric Panel */}
          {activePoem && (
            <div className="lg:col-span-7 space-y-6">
              <div className="bg-white border border-slate-200 rounded-xl p-6">
                <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200">
                  <div>
                    <p className="text-xs text-slate-500 mb-1">
                      {activePoem.theme} ·{' '}
                      {activePoem.authorRole === 'guru' ? 'Karya Guru' : `Karya Siswa (${activePoem.classOrSubject})`}
                    </p>
                    <h2 className="font-serif text-2xl font-semibold text-slate-900">
                      {activePoem.title}
                    </h2>
                    <p className="text-sm text-slate-600 mt-1">
                      Oleh <span className="font-medium text-slate-900">{activePoem.authorName}</span> ·{' '}
                      <span className="font-mono text-xs tabular-nums">
                        {activePoem.lineCount} baris · {activePoem.wordCount} kata
                      </span>
                    </p>
                    {isTeacher && roster.length > 0 && (
                      <p className="text-xs mt-1.5">
                        {linkedRosterMember ? (
                          <span className="text-emerald-700 font-medium">
                            Tertaut ke data peserta: {linkedRosterMember.fullName} ({linkedRosterMember.classOrSubject})
                          </span>
                        ) : (
                          <span className="text-amber-700 font-medium">
                            Belum terhubung dengan data peserta (roster)
                          </span>
                        )}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {isTeacher && (
                      <button
                        type="button"
                        onClick={startEditLink}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-900 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors whitespace-nowrap shrink-0"
                      >
                        <Link2 className="w-3.5 h-3.5" />
                        <span>{linkedRosterMember ? 'Ubah Tautan Penulis' : 'Hubungkan ke Data Peserta'}</span>
                      </button>
                    )}
                    {activePoem.authorUid === user?.uid &&
                      activePoem.curationStatus !== 'terpilih' &&
                      !editingOwn && (
                        <button
                          type="button"
                          onClick={startEditOwn}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit Naskah</span>
                        </button>
                      )}
                    {(isAdmin ||
                      (activePoem.authorUid === user?.uid &&
                        activePoem.curationStatus === 'masuk' &&
                        activePoem.reviewStatus === 'menunggu')) && (
                      <button
                        type="button"
                        onClick={() => void deletePoem(activePoem.poemId)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 rounded-lg hover:bg-red-100 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                    )}
                  </div>
                </div>

                {isTeacher && editingLink && (
                  <form
                    onSubmit={handleSaveLinkEdit}
                    className="mt-4 p-4 rounded-lg border border-blue-200 bg-blue-50/60 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-900">
                        Edit Penulis &amp; Hubungkan ke Data Peserta (Roster)
                      </p>
                      <button
                        type="button"
                        onClick={() => setEditingLink(false)}
                        className="text-xs text-slate-500 hover:text-slate-800"
                      >
                        Tutup
                      </button>
                    </div>

                    {roster.length > 0 && (
                      <div className="space-y-2">
                        <input
                          type="text"
                          value={linkRosterSearch}
                          onChange={(e) => setLinkRosterSearch(e.target.value)}
                          placeholder="Cari nama peserta di daftar roster..."
                          className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                        />
                        <select
                          value={linkRosterId}
                          onChange={(e) => handleSelectRosterForLink(e.target.value)}
                          className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                        >
                          <option value="">-- Pilih dari daftar peserta (atau ketik manual di bawah) --</option>
                          {filteredRosterOptions.map((item) => {
                            const hasPoem = rosterCompliance.some(
                              (rc) => rc.member.rosterId === item.rosterId && rc.submitted
                            );
                            return (
                              <option key={item.rosterId} value={item.rosterId}>
                                {hasPoem ? '[Sudah] ' : '[Belum] '}
                                {item.fullName} ({item.classOrSubject})
                              </option>
                            );
                          })}
                        </select>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        type="text"
                        required
                        maxLength={BLUEPRINT_LIMITS.displayNameMax}
                        value={linkAuthorName}
                        onChange={(e) => setLinkAuthorName(e.target.value)}
                        placeholder="Nama Penulis"
                        className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                      />
                      <select
                        value={linkAuthorRole}
                        onChange={(e) => {
                          const r = e.target.value as ParticipantRole;
                          setLinkAuthorRole(r);
                          if (r === 'guru' && (STUDENT_CLASSES as readonly string[]).includes(linkClassOrSubject)) {
                            setLinkClassOrSubject(TEACHER_SUBJECTS[0]);
                          } else if (r === 'siswa' && !(STUDENT_CLASSES as readonly string[]).includes(linkClassOrSubject)) {
                            setLinkClassOrSubject(STUDENT_CLASSES[0]);
                          }
                        }}
                        className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                      >
                        <option value="siswa">Siswa</option>
                        <option value="guru">Guru</option>
                      </select>
                      {linkAuthorRole === 'guru' ? (
                        <select
                          value={linkClassOrSubject}
                          onChange={(e) => setLinkClassOrSubject(e.target.value)}
                          className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                        >
                          {!(TEACHER_SUBJECTS as readonly string[]).includes(linkClassOrSubject) &&
                            linkClassOrSubject && (
                              <option value={linkClassOrSubject}>{linkClassOrSubject}</option>
                            )}
                          {TEACHER_SUBJECTS.map((subj) => (
                            <option key={subj} value={subj}>
                              {subj}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <select
                          value={linkClassOrSubject}
                          onChange={(e) => setLinkClassOrSubject(e.target.value)}
                          className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                        >
                          {!(STUDENT_CLASSES as readonly string[]).includes(linkClassOrSubject) &&
                            linkClassOrSubject && (
                              <option value={linkClassOrSubject}>{linkClassOrSubject}</option>
                            )}
                          {STUDENT_CLASSES.map((cls) => (
                            <option key={cls} value={cls}>
                              Kelas {cls}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingLink(false)}
                        className="px-3 py-1.5 text-xs font-medium text-slate-600"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        disabled={savingLink}
                        className="px-3.5 py-1.5 text-xs font-medium text-white bg-blue-900 rounded-lg hover:bg-blue-800 disabled:opacity-60"
                      >
                        {savingLink ? 'Menyimpan...' : 'Simpan & Hubungkan'}
                      </button>
                    </div>
                  </form>
                )}

                {(activePoem.duplicateStatus === 'duplikat' ||
                  activePoem.duplicateStatus === 'mirip') && (
                  <div
                    className={`mt-4 p-3.5 rounded-lg border text-xs leading-relaxed flex items-start gap-2.5 ${
                      activePoem.duplicateStatus === 'duplikat'
                        ? 'border-red-200 bg-red-50 text-red-800'
                        : 'border-amber-200 bg-amber-50 text-amber-800'
                    }`}
                  >
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold">
                        Deteksi Kemiripan Otomatis: {activePoem.similarityScore}% (
                        {activePoem.duplicateStatus === 'duplikat' ? 'Indikasi Duplikat' : 'Kemiripan Parsial'})
                      </p>
                      {activePoem.matchedTitle && (
                        <p className="mt-0.5">
                          Mirip dengan "{activePoem.matchedTitle}" oleh {activePoem.matchedAuthorName}.
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {editingOwn ? (
                  <form onSubmit={handleSaveOwnEdit} className="mt-5 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        required
                        maxLength={BLUEPRINT_LIMITS.titleMax}
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                      <input
                        type="text"
                        readOnly
                        value={POEM_THEMES[0]}
                        className="px-3 py-2 text-sm font-medium text-slate-800 bg-slate-50 border border-slate-300 rounded-lg cursor-default"
                      />
                    </div>
                    <textarea
                      rows={10}
                      required
                      maxLength={BLUEPRINT_LIMITS.contentMax}
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      className="w-full px-4 py-3 font-serif text-base leading-relaxed border border-slate-300 rounded-lg"
                    />
                    <input
                      type="text"
                      maxLength={BLUEPRINT_LIMITS.authorNoteMax}
                      value={editNote}
                      onChange={(e) => setEditNote(e.target.value)}
                      placeholder="Catatan penulis"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingOwn(false)}
                        className="px-3.5 py-2 text-xs font-medium text-slate-600"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        disabled={savingGrade}
                        className="px-4 py-2 text-xs font-medium text-white bg-blue-900 rounded-lg hover:bg-blue-800"
                      >
                        Simpan Perubahan
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="mt-5 space-y-4">
                    <div className="bg-slate-50 border border-slate-200 rounded-lg p-5 font-serif text-base text-slate-900 leading-relaxed whitespace-pre-wrap">
                      {activePoem.content}
                    </div>
                    {activePoem.authorNote && (
                      <p className="text-xs text-slate-500 italic">
                        Catatan penulis: {activePoem.authorNote}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Teacher Rubric Grading Panel OR Student Read-only Score */}
              {isTeacher ? (
                <form
                  onSubmit={handleSaveGrade}
                  className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
                >
                  <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-200">
                    <div>
                      <h3 className="text-base font-semibold text-slate-900">
                        Rubrik Penilaian Guru
                      </h3>
                      <p className="text-xs text-slate-500">
                        Atur skor per aspek (maks. 25 per kriteria)
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-xs text-slate-500 block">Total Skor</span>
                      <span className="font-mono text-2xl font-semibold text-blue-900 tabular-nums">
                        {liveTotal}
                        <span className="text-sm font-normal text-slate-400"> / 100</span>
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {[
                      { label: 'Diksi & Gaya Bahasa', val: diksi, set: setDiksi },
                      { label: 'Kedalaman Tema & Amanat', val: tema, set: setTema },
                      { label: 'Keaslian & Kreativitas', val: keaslian, set: setKeaslian },
                      { label: 'Rima, Irama & Tipografi', val: irama, set: setIrama },
                    ].map((crit) => (
                      <div key={crit.label} className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70">
                        <div className="flex items-center justify-between text-xs font-medium text-slate-700 mb-2">
                          <span>{crit.label}</span>
                          <span className="font-mono font-semibold text-slate-900 tabular-nums">
                            {crit.val} / 25
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={25}
                          value={crit.val}
                          onChange={(e) => crit.set(Number(e.target.value))}
                          className="w-full accent-blue-900"
                        />
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="review-status" className="block text-xs font-medium text-slate-700 mb-1.5">
                        Status Penilaian
                      </label>
                      <select
                        id="review-status"
                        value={reviewStatus}
                        onChange={(e) => setReviewStatus(e.target.value as ReviewStatus)}
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                      >
                        <option value="dinilai">Sudah Dinilai</option>
                        <option value="revisi">Perlu Revisi Siswa</option>
                        <option value="menunggu">Menunggu Tinjauan</option>
                      </select>
                    </div>

                    <div>
                      <span className="block text-xs font-medium text-slate-700 mb-1.5">
                        Keputusan Kurasi Antologi
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleQuickCurate('kandidat')}
                          className={`px-2.5 py-2 text-xs font-medium rounded-lg border transition-colors ${
                            activePoem.curationStatus === 'kandidat'
                              ? 'bg-blue-900 text-white border-blue-900'
                              : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          Kandidat
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleQuickCurate('terpilih')}
                          className={`px-2.5 py-2 text-xs font-medium rounded-lg border transition-colors ${
                            activePoem.curationStatus === 'terpilih'
                              ? 'bg-emerald-700 text-white border-emerald-700'
                              : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          Terpilih Antologi
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleQuickCurate('ditolak')}
                          className={`px-2.5 py-2 text-xs font-medium rounded-lg border transition-colors ${
                            activePoem.curationStatus === 'ditolak'
                              ? 'bg-red-700 text-white border-red-700'
                              : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          Tolak
                        </button>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="teacher-feedback" className="block text-xs font-medium text-slate-700 mb-1.5">
                      Catatan &amp; Umpan Balik Guru
                    </label>
                    <textarea
                      id="teacher-feedback"
                      rows={3}
                      maxLength={BLUEPRINT_LIMITS.teacherFeedbackMax}
                      value={feedback}
                      onChange={(e) => setFeedback(e.target.value)}
                      placeholder="Berikan apresiasi atau saran perbaikan diksi, rima, dan keaslian..."
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                    />
                  </div>

                  {gradeNotice && (
                    <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50 text-xs text-emerald-900">
                      {gradeNotice}
                    </div>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingGrade}
                      className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-900 rounded-lg hover:bg-blue-800 transition-colors disabled:opacity-60"
                    >
                      <Award className="w-4 h-4" />
                      <span>{savingGrade ? 'Menyimpan...' : 'Simpan Nilai Guru'}</span>
                    </button>
                  </div>
                </form>
              ) : (
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-semibold text-slate-900">
                      Hasil Penilaian &amp; Seleksi Antologi
                    </h3>
                    <span className="font-mono text-2xl font-semibold text-blue-900 tabular-nums">
                      {activePoem.reviewStatus === 'dinilai' ? `${activePoem.totalScore} / 100` : 'Belum Dinilai'}
                    </span>
                  </div>

                  {activePoem.reviewStatus !== 'menunggu' ? (
                    <>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                          <span className="text-slate-500 block">Diksi &amp; Majas</span>
                          <span className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5 block">
                            {activePoem.rubricDiksi} / 25
                          </span>
                        </div>
                        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                          <span className="text-slate-500 block">Tema &amp; Amanat</span>
                          <span className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5 block">
                            {activePoem.rubricTema} / 25
                          </span>
                        </div>
                        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                          <span className="text-slate-500 block">Keaslian</span>
                          <span className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5 block">
                            {activePoem.rubricKeaslian} / 25
                          </span>
                        </div>
                        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                          <span className="text-slate-500 block">Rima &amp; Irama</span>
                          <span className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5 block">
                            {activePoem.rubricIrama} / 25
                          </span>
                        </div>
                      </div>

                      {activePoem.teacherFeedback && (
                        <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-700">
                          <p className="text-xs font-semibold text-slate-500 mb-1">
                            Catatan Penilai ({activePoem.gradedByName || 'Guru'}):
                          </p>
                          <p>{activePoem.teacherFeedback}</p>
                        </div>
                      )}
                    </>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Karya Anda sudah diterima sistem dan sedang menunggu giliran penilaian dari guru Bahasa Indonesia.
                    </p>
                  )}

                  <div className="pt-2 border-t border-slate-100 flex items-center gap-2 text-xs">
                    {activePoem.curationStatus === 'terpilih' ? (
                      <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Selamat! Puisi ini terpilih masuk Buku Antologi Sekolah.</span>
                      </span>
                    ) : activePoem.curationStatus === 'ditolak' ? (
                      <span className="inline-flex items-center gap-1.5 text-red-700 font-medium">
                        <XCircle className="w-4 h-4" />
                        <span>Belum lolos seleksi antologi. Periksa catatan guru untuk revisi.</span>
                      </span>
                    ) : (
                      <span className="text-slate-600">
                        Status Kurasi Antologi: <strong className="capitalize">{activePoem.curationStatus}</strong>
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
