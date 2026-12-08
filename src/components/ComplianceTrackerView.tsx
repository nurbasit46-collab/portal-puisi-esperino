import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  Link2,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { usePoetry } from '../context/PoetryContext';
import {
  BLUEPRINT_LIMITS,
  STUDENT_CLASSES,
  TEACHER_SUBJECTS,
  type ParticipantRole,
  type RosterMember,
} from '../types/poetry';

export function ComplianceTrackerView() {
  const {
    isAdmin,
    poems,
    rosterCompliance,
    ensureRosterLoaded,
    addRosterMember,
    importRosterBatch,
    deleteRosterMember,
    linkPoemToRoster,
  } = usePoetry();

  useEffect(() => {
    void ensureRosterLoaded();
  }, [ensureRosterLoaded]);

  const [roleFilter, setRoleFilter] = useState<'semua' | 'siswa' | 'guru'>('semua');
  const [statusFilter, setStatusFilter] = useState<'semua' | 'sudah' | 'belum'>('semua');
  const [classFilter, setClassFilter] = useState<string>('semua');
  const [searchTerm, setSearchTerm] = useState('');
  const [linkingMember, setLinkingMember] = useState<RosterMember | null>(null);
  const [linkSearch, setLinkSearch] = useState('');
  const [linkingSavingId, setLinkingSavingId] = useState<string | null>(null);
  const [linkNotice, setLinkNotice] = useState<string | null>(null);

  // Add single roster form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newRole, setNewRole] = useState<ParticipantRole>('siswa');
  const [newName, setNewName] = useState('');
  const [newClassOrSubject, setNewClassOrSubject] = useState<string>(STUDENT_CLASSES[0]);
  const [newNipOrNis, setNewNipOrNis] = useState('');
  const [saving, setSaving] = useState(false);

  // Batch import form
  const [showBatchForm, setShowBatchForm] = useState(false);
  const [batchRole, setBatchRole] = useState<ParticipantRole>('siswa');
  const [batchText, setBatchText] = useState('');
  const [batchResult, setBatchResult] = useState<string | null>(null);

  const uniqueClasses = useMemo(() => {
    const set = new Set<string>();
    rosterCompliance.forEach((r) => set.add(r.member.classOrSubject));
    return Array.from(set).sort();
  }, [rosterCompliance]);

  const filteredList = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    return rosterCompliance.filter((item) => {
      if (roleFilter !== 'semua' && item.member.participantRole !== roleFilter) return false;
      if (statusFilter === 'sudah' && !item.submitted) return false;
      if (statusFilter === 'belum' && item.submitted) return false;
      if (classFilter !== 'semua' && item.member.classOrSubject !== classFilter) return false;
      if (q) {
        const hay = `${item.member.fullName} ${item.member.classOrSubject} ${item.member.nipOrNis}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rosterCompliance, roleFilter, statusFilter, classFilter, searchTerm]);

  const matchedPoemIds = useMemo(() => {
    const ids = new Set<string>();
    rosterCompliance.forEach((item) => {
      item.poems.forEach((p) => ids.add(p.poemId));
    });
    return ids;
  }, [rosterCompliance]);

  const unlinkedPoems = useMemo(
    () => poems.filter((p) => !matchedPoemIds.has(p.poemId)),
    [poems, matchedPoemIds]
  );

  const linkCandidates = useMemo(() => {
    if (!linkingMember) return [];
    const q = linkSearch.toLowerCase().trim();
    const targetCls = linkingMember.classOrSubject.toLowerCase().trim();
    const list = poems.filter((p) => {
      if (q) {
        const hay = `${p.title} ${p.authorName} ${p.classOrSubject}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    // Sort unlinked poems & matching class first for instant discovery
    return [...list].sort((a, b) => {
      const aUnlinked = !matchedPoemIds.has(a.poemId) ? 0 : 1;
      const bUnlinked = !matchedPoemIds.has(b.poemId) ? 0 : 1;
      if (aUnlinked !== bUnlinked) return aUnlinked - bUnlinked;
      const aSameClass = a.classOrSubject.toLowerCase().trim() === targetCls ? 0 : 1;
      const bSameClass = b.classOrSubject.toLowerCase().trim() === targetCls ? 0 : 1;
      return aSameClass - bSameClass;
    });
  }, [linkingMember, linkSearch, poems, matchedPoemIds]);

  const handleConfirmLinkPoem = async (poemId: string) => {
    if (!linkingMember) return;
    setLinkingSavingId(poemId);
    setLinkNotice(null);
    try {
      await linkPoemToRoster(poemId, {
        rosterId: linkingMember.rosterId,
        authorName: linkingMember.fullName,
        classOrSubject: linkingMember.classOrSubject,
        authorRole: linkingMember.participantRole,
      });
      setLinkNotice(
        `Puisi berhasil dihubungkan ke "${linkingMember.fullName}" (${linkingMember.classOrSubject}).`
      );
      setLinkingMember(null);
      setLinkSearch('');
    } finally {
      setLinkingSavingId(null);
    }
  };

  const totalStudents = rosterCompliance.filter((r) => r.member.participantRole === 'siswa');
  const doneStudents = totalStudents.filter((r) => r.submitted).length;
  const totalTeachers = rosterCompliance.filter((r) => r.member.participantRole === 'guru');
  const doneTeachers = totalTeachers.filter((r) => r.submitted).length;

  const handleAddMember = async (e: FormEvent) => {
    e.preventDefault();
    if (newName.trim().length < 2) return;
    setSaving(true);
    try {
      await addRosterMember({
        fullName: newName,
        participantRole: newRole,
        classOrSubject: newClassOrSubject,
        nipOrNis: newNipOrNis,
      });
      setNewName('');
      setNewNipOrNis('');
      setShowAddForm(false);
    } finally {
      setSaving(false);
    }
  };

  const handleBatchImport = async (e: FormEvent) => {
    e.preventDefault();
    setBatchResult(null);
    const lines = batchText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    const parsed = lines.map((line) => {
      const parts = line.split(/[,\t;]/).map((p) => p.trim());
      return {
        fullName: parts[0] || '',
        classOrSubject: parts[1] || (batchRole === 'guru' ? 'Guru Mapel' : '7A'),
        nipOrNis: parts[2] || '',
        participantRole: batchRole,
      };
    });

    setSaving(true);
    try {
      const count = await importRosterBatch(parsed);
      setBatchResult(`Berhasil menambahkan ${count} peserta ke daftar pantauan.`);
      setBatchText('');
    } finally {
      setSaving(false);
    }
  };

  const handleExportCsv = () => {
    const header = ['Nama Lengkap', 'Peran', 'Kelas / Mapel', 'NIS / NIP', 'Status Pengumpulan', 'Judul Puisi'];
    const rows = filteredList.map((item) => [
      `"${item.member.fullName.replace(/"/g, '""')}"`,
      item.member.participantRole === 'guru' ? 'Guru' : 'Siswa',
      `"${item.member.classOrSubject.replace(/"/g, '""')}"`,
      `"${item.member.nipOrNis || '-'}"`,
      item.submitted ? 'Sudah Mengumpulkan' : 'Belum Mengumpulkan',
      `"${item.poems.map((p) => p.title).join('; ').replace(/"/g, '""')}"`,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `rekap-pengumpulan-puisi-smpn1sukowono.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-slate-900">
            Pantau Pengumpulan Guru &amp; Siswa
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Lacak daftar peserta yang sudah mengumpulkan dan yang belum mengumpulkan karya puisi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            <span>Ekspor CSV</span>
          </button>
          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => {
                  setShowBatchForm((v) => !v);
                  setShowAddForm(false);
                }}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
              >
                <Upload className="w-4 h-4" />
                <span>Import Massal</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowAddForm((v) => !v);
                  setShowBatchForm(false);
                }}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-blue-900 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Peserta</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500">Kepatuhan Siswa</p>
            <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-1">
              {doneStudents} Sudah · {totalStudents.length - doneStudents} Belum
            </p>
            <p className="text-xs text-slate-500 mt-1 tabular-nums">
              Total {totalStudents.length} siswa terdaftar
            </p>
          </div>
          <div className="font-mono text-xl font-semibold text-blue-900 tabular-nums">
            {totalStudents.length > 0 ? Math.round((doneStudents / totalStudents.length) * 100) : 0}%
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500">Kepatuhan Guru (Antologi)</p>
            <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-1">
              {doneTeachers} Sudah · {totalTeachers.length - doneTeachers} Belum
            </p>
            <p className="text-xs text-slate-500 mt-1 tabular-nums">
              Total {totalTeachers.length} guru terdaftar
            </p>
          </div>
          <div className="font-mono text-xl font-semibold text-emerald-700 tabular-nums">
            {totalTeachers.length > 0 ? Math.round((doneTeachers / totalTeachers.length) * 100) : 0}%
          </div>
        </div>
      </div>

      {/* Admin Add Single Member */}
      {isAdmin && showAddForm && (
        <form
          onSubmit={handleAddMember}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <h2 className="text-sm font-semibold text-slate-900">
            Tambah Peserta Wajib Pengumpulan
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <select
              value={newRole}
              onChange={(e) => {
                const r = e.target.value as ParticipantRole;
                setNewRole(r);
                setNewClassOrSubject(r === 'guru' ? TEACHER_SUBJECTS[0] : STUDENT_CLASSES[0]);
              }}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            >
              <option value="siswa">Siswa</option>
              <option value="guru">Guru</option>
            </select>

            <input
              type="text"
              required
              maxLength={BLUEPRINT_LIMITS.displayNameMax}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Nama Lengkap"
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            />

            {newRole === 'guru' ? (
              <select
                value={newClassOrSubject}
                onChange={(e) => setNewClassOrSubject(e.target.value)}
                className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
              >
                {TEACHER_SUBJECTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            ) : (
              <select
                value={newClassOrSubject}
                onChange={(e) => setNewClassOrSubject(e.target.value)}
                className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
              >
                {STUDENT_CLASSES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            )}

            <input
              type="text"
              maxLength={BLUEPRINT_LIMITS.nipOrNisMax}
              value={newNipOrNis}
              onChange={(e) => setNewNipOrNis(e.target.value)}
              placeholder={newRole === 'guru' ? 'NIP (Opsional)' : 'NIS (Opsional)'}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-3.5 py-2 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-medium text-white bg-blue-900 rounded-lg hover:bg-blue-800 disabled:opacity-60"
            >
              {saving ? 'Menyimpan...' : 'Simpan ke Daftar'}
            </button>
          </div>
        </form>
      )}

      {/* Admin Batch Import */}
      {isAdmin && showBatchForm && (
        <form
          onSubmit={handleBatchImport}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Import Daftar Peserta dari Excel / CSV
              </h2>
              <p className="text-xs text-slate-500">
                Satu baris per peserta dengan format: Nama Lengkap, Kelas/Mapel, NIS/NIP (opsional)
              </p>
            </div>
            <select
              value={batchRole}
              onChange={(e) => setBatchRole(e.target.value as ParticipantRole)}
              className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
            >
              <option value="siswa">Kelompok Siswa</option>
              <option value="guru">Kelompok Guru</option>
            </select>
          </div>

          <textarea
            rows={5}
            value={batchText}
            onChange={(e) => setBatchText(e.target.value)}
            placeholder={`Contoh:\nSiti Nurhaliza, 7A, 20260711\nBudi Santoso, 7B, 20260712`}
            className="w-full px-3 py-2 font-mono text-xs bg-white border border-slate-300 rounded-lg"
          />

          {batchResult && (
            <p className="text-xs font-medium text-emerald-700">{batchResult}</p>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowBatchForm(false)}
              className="px-3.5 py-2 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Tutup
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-medium text-white bg-blue-900 rounded-lg hover:bg-blue-800 disabled:opacity-60"
            >
              {saving ? 'Mengimpor...' : 'Import Daftar'}
            </button>
          </div>
        </form>
      )}

      {/* Filters Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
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
                {r === 'semua' ? 'Semua Peran' : r === 'siswa' ? 'Siswa' : 'Guru'}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['semua', 'sudah', 'belum'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === s
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {s === 'semua' ? 'Semua Status' : s === 'sudah' ? 'Sudah Mengumpulkan' : 'Belum Mengumpulkan'}
              </button>
            ))}
          </div>

          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
          >
            <option value="semua">Semua Kelas / Mapel</option>
            {uniqueClasses.map((cls) => (
              <option key={cls} value={cls}>
                {cls}
              </option>
            ))}
          </select>
        </div>

        <div className="relative w-full lg:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Cari nama atau NIS/NIP..."
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20"
          />
        </div>
      </div>

      {unlinkedPoems.length > 0 && (
        <div className="p-3.5 rounded-xl border border-blue-200 bg-blue-50 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-blue-950 leading-relaxed">
            Terdapat <strong>{unlinkedPoems.length} puisi masuk</strong> yang nama akun Google / kelas pengirimnya belum cocok dengan data peserta (sehingga peserta terkait masih berstatus <em>Belum Mengumpulkan</em>). Klik <strong>Tautkan Puisi</strong> pada baris peserta yang belum mengumpulkan untuk menghubungkannya.
          </p>
        </div>
      )}

      {linkNotice && (
        <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50 text-xs text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{linkNotice}</span>
        </div>
      )}

      {linkingMember && (
        <div className="bg-white border border-blue-300 rounded-xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Hubungkan Puisi ke: {linkingMember.fullName} ({linkingMember.classOrSubject})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Pilih karya puisi yang dikirim anak tersebut (misal lewat nama akun Google lain). Nama penulis &amp; kelas pada puisi akan disesuaikan dengan data peserta ini.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setLinkingMember(null);
                setLinkSearch('');
              }}
              className="p-1.5 text-slate-400 hover:text-slate-700"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={linkSearch}
              onChange={(e) => setLinkSearch(e.target.value)}
              placeholder="Cari judul puisi, nama akun pengirim, atau kelas..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20"
            />
          </div>

          <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-lg">
            {linkCandidates.length === 0 ? (
              <p className="p-4 text-xs text-center text-slate-500">
                Tidak ada puisi yang cocok dengan pencarian.
              </p>
            ) : (
              linkCandidates.slice(0, 40).map((poem) => {
                const alreadyLinked = matchedPoemIds.has(poem.poemId);
                return (
                  <div
                    key={poem.poemId}
                    className="p-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 truncate">
                        {poem.title}{' '}
                        {!alreadyLinked ? (
                          <span className="text-amber-700 font-normal">(Belum tertaut)</span>
                        ) : (
                          <span className="text-slate-400 font-normal">(Sudah tertaut)</span>
                        )}
                      </p>
                      <p className="text-slate-500 truncate mt-0.5">
                        Pengirim: {poem.authorName} · {poem.classOrSubject}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={linkingSavingId === poem.poemId}
                      onClick={() => void handleConfirmLinkPoem(poem.poemId)}
                      className="px-3 py-1.5 text-xs font-medium text-white bg-blue-900 rounded-md hover:bg-blue-800 whitespace-nowrap shrink-0 disabled:opacity-60"
                    >
                      {linkingSavingId === poem.poemId ? 'Menghubungkan...' : 'Hubungkan'}
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Compliance Data Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Nama Peserta</th>
                <th className="py-3 px-4">Peran</th>
                <th className="py-3 px-4">Kelas / Mapel</th>
                <th className="py-3 px-4">NIS / NIP</th>
                <th className="py-3 px-4">Status Pengumpulan</th>
                <th className="py-3 px-4">Karya Terkirim</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredList.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 px-4 text-center text-sm text-slate-500">
                    Tidak ada data peserta yang sesuai dengan filter saat ini.
                  </td>
                </tr>
              ) : (
                filteredList.map(({ member, submitted, poems: matchedPoems }) => (
                  <tr key={member.rosterId} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 font-medium text-slate-900">
                      {member.fullName}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {member.participantRole === 'guru' ? 'Guru' : 'Siswa'}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700">
                      {member.classOrSubject}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-500 tabular-nums">
                      {member.nipOrNis || '-'}
                    </td>
                    <td className="py-3 px-4">
                      {submitted ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>Sudah Mengumpulkan</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
                          <Clock className="w-3.5 h-3.5 shrink-0" />
                          <span>Belum Mengumpulkan</span>
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {submitted ? (
                        <span>
                          {matchedPoems.map((p) => p.title).join(', ')}
                        </span>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {!submitted && (
                          <button
                            type="button"
                            onClick={() => {
                              setLinkingMember(member);
                              setLinkSearch('');
                              setLinkNotice(null);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-900 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100 transition-colors whitespace-nowrap shrink-0"
                          >
                            <Link2 className="w-3 h-3" />
                            <span>Tautkan Puisi</span>
                          </button>
                        )}
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => void deleteRosterMember(member.rosterId)}
                            title="Hapus dari daftar pantauan"
                            className="p-1.5 text-slate-400 hover:text-red-700 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
