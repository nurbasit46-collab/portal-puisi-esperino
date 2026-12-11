import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { CheckCircle2, Edit3, Save, Search, Shield, UserCheck } from 'lucide-react';
import { usePoetry } from '../context/PoetryContext';
import {
  BLUEPRINT_LIMITS,
  BOOTSTRAPPED_ADMIN_EMAIL,
  STUDENT_CLASSES,
  TEACHER_SUBJECTS,
  type UserProfile,
  type UserRole,
} from '../types/poetry';
import { DEFAULT_ANTHOLOGY_SETTINGS } from '../utils/sampleData';

type UserFilterTab = 'semua' | 'pending_guru' | 'belum_pilih' | 'siswa' | 'guru' | 'admin';

function isTeacherSubjectLabel(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if ((TEACHER_SUBJECTS as readonly string[]).includes(trimmed)) return true;
  if (trimmed === 'Admin Literasi Sekolah') return true;
  const lower = trimmed.toLowerCase();
  return lower.includes('guru') || lower.includes('kepala') || lower.includes('pengawas');
}

export function SettingsAndRolesView() {
  const {
    profile,
    isAdmin,
    usersList,
    anthologySettings,
    ensureUsersLoaded,
    updateOwnProfile,
    updateUserProfileByAdmin,
    batchActivateTeachers,
    saveAnthologySettings,
  } = usePoetry();

  useEffect(() => {
    if (isAdmin) {
      void ensureUsersLoaded();
    }
  }, [isAdmin, ensureUsersLoaded]);

  // Own profile form
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [classOrSubject, setClassOrSubject] = useState(profile?.classOrSubject || '');
  const [nipOrNis, setNipOrNis] = useState(profile?.nipOrNis || '');
  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [roleNotice, setRoleNotice] = useState<string | null>(null);
  const [customEditUid, setCustomEditUid] = useState<string | null>(null);
  const [customSubjectText, setCustomSubjectText] = useState('');
  const [nameEditUid, setNameEditUid] = useState<string | null>(null);
  const [nameEditValue, setNameEditValue] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [userFilter, setUserFilter] = useState<UserFilterTab>('semua');
  const [activatingBatch, setActivatingBatch] = useState(false);

  // Anthology settings form (Admin)
  const [bookTitle, setBookTitle] = useState(
    anthologySettings?.bookTitle || DEFAULT_ANTHOLOGY_SETTINGS.bookTitle
  );
  const [subtitle, setSubtitle] = useState(
    anthologySettings?.subtitle || DEFAULT_ANTHOLOGY_SETTINGS.subtitle
  );
  const [academicYear, setAcademicYear] = useState(
    anthologySettings?.academicYear || DEFAULT_ANTHOLOGY_SETTINGS.academicYear
  );
  const [publisherName, setPublisherName] = useState(
    anthologySettings?.publisherName || DEFAULT_ANTHOLOGY_SETTINGS.publisherName
  );
  const [forewordTitle, setForewordTitle] = useState(
    anthologySettings?.forewordTitle || DEFAULT_ANTHOLOGY_SETTINGS.forewordTitle
  );
  const [forewordText, setForewordText] = useState(
    anthologySettings?.forewordText || DEFAULT_ANTHOLOGY_SETTINGS.forewordText
  );
  const [forewordAuthor, setForewordAuthor] = useState(
    anthologySettings?.forewordAuthor || DEFAULT_ANTHOLOGY_SETTINGS.forewordAuthor
  );
  const [submissionDeadline, setSubmissionDeadline] = useState(
    anthologySettings?.submissionDeadline || DEFAULT_ANTHOLOGY_SETTINGS.submissionDeadline
  );
  const [anthologyNotice, setAnthologyNotice] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setClassOrSubject(profile.classOrSubject);
      setNipOrNis(profile.nipOrNis);
    }
  }, [profile]);

  useEffect(() => {
    if (anthologySettings) {
      setBookTitle(anthologySettings.bookTitle);
      setSubtitle(anthologySettings.subtitle);
      setAcademicYear(anthologySettings.academicYear);
      setPublisherName(anthologySettings.publisherName);
      setForewordTitle(anthologySettings.forewordTitle);
      setForewordText(anthologySettings.forewordText);
      setForewordAuthor(anthologySettings.forewordAuthor);
      setSubmissionDeadline(anthologySettings.submissionDeadline);
    }
  }, [anthologySettings]);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfileNotice(null);
    await updateOwnProfile({ displayName, classOrSubject, nipOrNis });
    setProfileNotice('Profil sekolah Anda berhasil diperbarui.');
  };

  const handleSaveAnthology = async (e: FormEvent) => {
    e.preventDefault();
    setAnthologyNotice(null);
    await saveAnthologySettings({
      bookTitle,
      subtitle,
      academicYear,
      publisherName,
      forewordTitle,
      forewordText,
      forewordAuthor,
      submissionDeadline,
    });
    setAnthologyNotice('Pengaturan edisi buku antologi berhasil disimpan.');
  };

  const pendingTeachers = useMemo(
    () =>
      usersList.filter(
        (u) => u.role === 'siswa' && isTeacherSubjectLabel(u.classOrSubject)
      ),
    [usersList]
  );

  const unchosenUsersCount = useMemo(
    () => usersList.filter((u) => !u.classOrSubject.trim()).length,
    [usersList]
  );

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return usersList.filter((u) => {
      if (userFilter === 'pending_guru') {
        if (!(u.role === 'siswa' && isTeacherSubjectLabel(u.classOrSubject))) return false;
      } else if (userFilter === 'belum_pilih') {
        if (u.classOrSubject.trim()) return false;
      } else if (userFilter !== 'semua' && u.role !== userFilter) {
        return false;
      }

      if (q) {
        const hay = `${u.displayName} ${u.email} ${u.classOrSubject}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [usersList, userFilter, userSearch]);

  const handleBatchActivateTeachers = async () => {
    if (pendingTeachers.length === 0) return;
    setActivatingBatch(true);
    setRoleNotice(null);
    try {
      const updated = await batchActivateTeachers(pendingTeachers.map((u) => u.uid));
      setRoleNotice(
        `Berhasil mengaktifkan ${updated} akun guru/kepala sekolah sekaligus.`
      );
      if (userFilter === 'pending_guru') {
        setUserFilter('guru');
      }
    } finally {
      setActivatingBatch(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-slate-900">
          {isAdmin ? 'Pengaturan Buku Antologi & Peran Akun' : 'Profil Peserta Sekolah'}
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Kelola identitas Anda di sekolah{isAdmin ? ', metadata buku antologi, serta hak akses guru dan siswa.' : '.'}
        </p>
      </div>

      {/* Own Profile */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
      >
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <UserCheck className="w-4 h-4 text-blue-900" />
          <span>Identitas Akun Saya</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label htmlFor="prof-name" className="block text-xs font-medium text-slate-700 mb-1.5">
              Nama Lengkap
            </label>
            <input
              id="prof-name"
              type="text"
              required
              maxLength={BLUEPRINT_LIMITS.displayNameMax}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label htmlFor="prof-class" className="block text-xs font-medium text-slate-700 mb-1.5">
              Kelas / Mata Pelajaran
            </label>
            {profile?.role === 'siswa' ? (
              <select
                id="prof-class"
                value={classOrSubject}
                onChange={(e) => setClassOrSubject(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                {STUDENT_CLASSES.map((c) => (
                  <option key={c} value={c}>
                    Kelas {c}
                  </option>
                ))}
              </select>
            ) : (
              <input
                id="prof-class"
                type="text"
                maxLength={BLUEPRINT_LIMITS.classOrSubjectMax}
                value={classOrSubject}
                onChange={(e) => setClassOrSubject(e.target.value)}
                list="teacher-subjects-list"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            )}
            <datalist id="teacher-subjects-list">
              {TEACHER_SUBJECTS.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </div>

          <div>
            <label htmlFor="prof-nis" className="block text-xs font-medium text-slate-700 mb-1.5">
              NIS / NIP
            </label>
            <input
              id="prof-nis"
              type="text"
              maxLength={BLUEPRINT_LIMITS.nipOrNisMax}
              value={nipOrNis}
              onChange={(e) => setNipOrNis(e.target.value)}
              placeholder="Nomor induk"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        {profileNotice && (
          <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50 text-xs text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700" />
            <span>{profileNotice}</span>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-900 rounded-lg hover:bg-blue-800"
          >
            <Save className="w-4 h-4" />
            <span>Simpan Profil</span>
          </button>
        </div>
      </form>

      {isAdmin && (
        <>
          {/* Anthology Metadata */}
          <form
            onSubmit={handleSaveAnthology}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <h2 className="text-base font-semibold text-slate-900">
              Identitas Buku Antologi Sekolah
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Judul Buku Antologi
                </label>
                <input
                  type="text"
                  required
                  maxLength={BLUEPRINT_LIMITS.bookTitleMax}
                  value={bookTitle}
                  onChange={(e) => setBookTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Subjudul
                </label>
                <input
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.subtitleMax}
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Tahun Pelajaran
                </label>
                <input
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.academicYearMax}
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Tenggat Pengumpulan
                </label>
                <input
                  type="date"
                  value={submissionDeadline}
                  onChange={(e) => setSubmissionDeadline(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Judul Kata Pengantar
                </label>
                <input
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.forewordTitleMax}
                  value={forewordTitle}
                  onChange={(e) => setForewordTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Penulis Kata Pengantar
                </label>
                <input
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.forewordAuthorMax}
                  value={forewordAuthor}
                  onChange={(e) => setForewordAuthor(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Isi Kata Pengantar
              </label>
              <textarea
                rows={4}
                maxLength={BLUEPRINT_LIMITS.forewordTextMax}
                value={forewordText}
                onChange={(e) => setForewordText(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            {anthologyNotice && (
              <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50 text-xs text-emerald-900">
                {anthologyNotice}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-900 rounded-lg hover:bg-blue-800"
              >
                <Save className="w-4 h-4" />
                <span>Simpan Pengaturan Buku</span>
              </button>
            </div>
          </form>

          {/* Role Management */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Shield className="w-4 h-4 text-blue-900" />
                  <h2 className="text-base font-semibold text-slate-900">
                    Manajemen Peran &amp; Jabatan Pengguna Login
                  </h2>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Pengguna baru memilih sendiri status Siswa (kelas) atau Guru / Kepala Sekolah saat login pertama. Admin tetap dapat mencari, mengedit kelas jika ada kesalahan input, atau mengaktifkan akses guru sekaligus di bawah ini.
                </p>
              </div>
              <div className="text-xs font-mono text-slate-500 tabular-nums whitespace-nowrap shrink-0">
                Menampilkan {filteredUsers.length} dari {usersList.length} akun
              </div>
            </div>

            {pendingTeachers.length > 0 && (
              <div className="p-3.5 rounded-lg border border-amber-200 bg-amber-50 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-amber-950">
                  <strong>{pendingTeachers.length} akun Guru / Kepala Sekolah</strong> sudah memilih mapel/jabatan dan menunggu aktivasi peran akses Guru.
                </div>
                <button
                  type="button"
                  disabled={activatingBatch}
                  onClick={() => void handleBatchActivateTeachers()}
                  className="px-3.5 py-1.5 text-xs font-medium text-white bg-blue-900 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
                >
                  {activatingBatch
                    ? 'Mengaktifkan...'
                    : `Aktifkan Semua Guru Terdaftar (${pendingTeachers.length})`}
                </button>
              </div>
            )}

            {usersList.some(
              (u) =>
                u.displayName.toLowerCase().includes('tuka') &&
                (u.classOrSubject !== 'Kepala Sekolah' || u.role === 'siswa')
            ) && (
              <div className="p-3.5 rounded-lg border border-blue-200 bg-blue-50 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-blue-950">
                  Akun atas nama <strong>Tuka</strong> terdeteksi belum berjabatan Kepala Sekolah.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const tukaUser = usersList.find((u) =>
                      u.displayName.toLowerCase().includes('tuka')
                    );
                    if (tukaUser) {
                      void updateUserProfileByAdmin(tukaUser.uid, {
                        role: tukaUser.role === 'admin' ? 'admin' : 'guru',
                        classOrSubject: 'Kepala Sekolah',
                      }).then(() => {
                        setRoleNotice(
                          `Jabatan "${tukaUser.displayName}" berhasil diubah menjadi Kepala Sekolah.`
                        );
                      });
                    }
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-blue-900 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
                >
                  Tetapkan Tuka sebagai Kepala Sekolah
                </button>
              </div>
            )}

            {/* Filter & Search Bar */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'semua', label: `Semua (${usersList.length})` },
                    { id: 'pending_guru', label: `Menunggu Aktivasi Guru (${pendingTeachers.length})` },
                    { id: 'belum_pilih', label: `Belum Pilih (${unchosenUsersCount})` },
                    { id: 'siswa', label: 'Siswa' },
                    { id: 'guru', label: 'Guru' },
                    { id: 'admin', label: 'Admin' },
                  ] as const
                ).map((tab) => {
                  const active = userFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setUserFilter(tab.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-blue-900 text-white border-blue-900'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div className="relative w-full lg:w-72">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Cari nama, email, kelas/mapel..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20"
                />
              </div>
            </div>

            {roleNotice && (
              <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50 text-xs text-emerald-900 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>{roleNotice}</span>
              </div>
            )}

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-4">Nama</th>
                    <th className="py-2.5 px-4">Email</th>
                    <th className="py-2.5 px-4">Kelas / Mapel / Jabatan</th>
                    <th className="py-2.5 px-4">Peran Akses</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 px-4 text-center text-slate-500">
                        Tidak ada akun yang sesuai dengan filter atau pencarian saat ini.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u: UserProfile) => {
                      const isPrimaryAdmin = u.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;
                      const isStudentClass = (STUDENT_CLASSES as readonly string[]).includes(
                        u.classOrSubject
                      );
                      const isTeacherPreset = (TEACHER_SUBJECTS as readonly string[]).includes(
                        u.classOrSubject
                      );
                      const isPendingTeacher =
                        u.role === 'siswa' && isTeacherSubjectLabel(u.classOrSubject);
                      const isEditingCustom = customEditUid === u.uid;
                      const isEditingName = nameEditUid === u.uid;

                      const handleRoleChange = async (nextRole: UserRole) => {
                        let nextClassOrSubject = u.classOrSubject;
                        if ((nextRole === 'guru' || nextRole === 'admin') && (isStudentClass || !u.classOrSubject.trim())) {
                          nextClassOrSubject = u.displayName.toLowerCase().includes('tuka')
                            ? 'Kepala Sekolah'
                            : 'Guru Bahasa Indonesia';
                        } else if (nextRole === 'siswa' && !isStudentClass && u.classOrSubject.trim()) {
                          nextClassOrSubject = STUDENT_CLASSES[0];
                        }

                        await updateUserProfileByAdmin(u.uid, {
                          role: nextRole,
                          classOrSubject: nextClassOrSubject,
                        });
                        setRoleNotice(
                          `Peran "${u.displayName}" diperbarui menjadi ${nextRole.toUpperCase()} (${nextClassOrSubject || 'Belum pilih'}).`
                        );
                      };

                      const handleSubjectSelect = async (val: string) => {
                        if (!val) return;
                        if (val === '__custom__') {
                          setCustomEditUid(u.uid);
                          setCustomSubjectText(u.classOrSubject);
                          return;
                        }
                        setCustomEditUid(null);
                        await updateUserProfileByAdmin(u.uid, {
                          classOrSubject: val,
                        });
                        setRoleNotice(
                          `Mapel/Kelas "${u.displayName}" diperbarui menjadi ${val}.`
                        );
                      };

                      const handleSaveCustomSubject = async () => {
                        if (!customSubjectText.trim()) return;
                        await updateUserProfileByAdmin(u.uid, {
                          classOrSubject: customSubjectText,
                        });
                        setRoleNotice(
                          `Mapel/Jabatan "${u.displayName}" diperbarui menjadi ${customSubjectText.trim()}.`
                        );
                        setCustomEditUid(null);
                      };

                      const handleSaveName = async () => {
                        if (nameEditValue.trim().length < 2) return;
                        await updateUserProfileByAdmin(u.uid, {
                          displayName: nameEditValue,
                        });
                        setRoleNotice(`Nama pengguna diperbarui menjadi "${nameEditValue.trim()}".`);
                        setNameEditUid(null);
                      };

                      return (
                        <tr key={u.uid}>
                          <td className="py-2.5 px-4 font-medium text-slate-900">
                            {isEditingName ? (
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  maxLength={BLUEPRINT_LIMITS.displayNameMax}
                                  value={nameEditValue}
                                  onChange={(e) => setNameEditValue(e.target.value)}
                                  className="px-2 py-1 text-xs bg-white border border-slate-300 rounded-md w-40"
                                />
                                <button
                                  type="button"
                                  onClick={() => void handleSaveName()}
                                  className="px-2 py-1 text-xs font-medium text-white bg-blue-900 rounded-md"
                                >
                                  Simpan
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setNameEditUid(null)}
                                  className="px-1.5 py-1 text-xs text-slate-500"
                                >
                                  Batal
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center gap-1.5">
                                <span>{u.displayName}</span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setNameEditUid(u.uid);
                                    setNameEditValue(u.displayName);
                                  }}
                                  title="Edit nama pengguna"
                                  className="p-1 text-slate-400 hover:text-slate-700"
                                >
                                  <Edit3 className="w-3 h-3" />
                                </button>
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-4 font-mono text-slate-600">{u.email}</td>
                          <td className="py-2.5 px-4">
                            {isEditingCustom ? (
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  maxLength={BLUEPRINT_LIMITS.classOrSubjectMax}
                                  value={customSubjectText}
                                  onChange={(e) => setCustomSubjectText(e.target.value)}
                                  placeholder="Contoh: Kepala Sekolah"
                                  className="px-2 py-1 text-xs bg-white border border-slate-300 rounded-md w-44"
                                />
                                <button
                                  type="button"
                                  onClick={() => void handleSaveCustomSubject()}
                                  className="px-2 py-1 text-xs font-medium text-white bg-blue-900 rounded-md"
                                >
                                  Simpan
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setCustomEditUid(null)}
                                  className="px-1.5 py-1 text-xs text-slate-500"
                                >
                                  Batal
                                </button>
                              </div>
                            ) : (
                              <div className="space-y-1">
                                <select
                                  value={u.classOrSubject}
                                  onChange={(e) => void handleSubjectSelect(e.target.value)}
                                  className="px-2.5 py-1 bg-white border border-slate-300 rounded-md text-slate-800"
                                >
                                  {!u.classOrSubject && (
                                    <option value="">-- Belum Memilih Kelas / Mapel --</option>
                                  )}
                                  {!isTeacherPreset &&
                                    !isStudentClass &&
                                    u.classOrSubject &&
                                    u.classOrSubject !== 'Admin Literasi Sekolah' && (
                                      <option value={u.classOrSubject}>{u.classOrSubject}</option>
                                    )}
                                  <optgroup label="Jabatan &amp; Mata Pelajaran Guru">
                                    {TEACHER_SUBJECTS.map((subj) => (
                                      <option key={subj} value={subj}>
                                        {subj}
                                      </option>
                                    ))}
                                    <option value="Admin Literasi Sekolah">
                                      Admin Literasi Sekolah
                                    </option>
                                  </optgroup>
                                  <optgroup label="Kelas Siswa">
                                    {STUDENT_CLASSES.map((cls) => (
                                      <option key={cls} value={cls}>
                                        Kelas {cls}
                                      </option>
                                    ))}
                                  </optgroup>
                                  <option value="__custom__">+ Ketik Jabatan/Mapel Lain...</option>
                                </select>
                                {u.role === 'guru' && isStudentClass && (
                                  <p className="text-[11px] text-amber-700">
                                    Status masih kelas siswa — ubah ke Mapel atau Kepala Sekolah
                                  </p>
                                )}
                                {isPendingTeacher && (
                                  <p className="text-[11px] text-blue-800">
                                    Terdaftar sebagai guru/kepala sekolah — menunggu aktivasi peran Guru
                                  </p>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-4">
                            <div className="flex flex-wrap items-center gap-2">
                              <select
                                value={u.role}
                                disabled={isPrimaryAdmin}
                                onChange={(e) => void handleRoleChange(e.target.value as UserRole)}
                                className="px-2.5 py-1 bg-white border border-slate-300 rounded-md disabled:opacity-60"
                              >
                                <option value="siswa">Siswa</option>
                                <option value="guru">Guru</option>
                                <option value="admin">Admin</option>
                              </select>
                              {isPendingTeacher && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void updateUserProfileByAdmin(u.uid, { role: 'guru' }).then(() => {
                                      setRoleNotice(
                                        `Akses Guru untuk "${u.displayName}" (${u.classOrSubject}) telah diaktifkan.`
                                      );
                                    })
                                  }
                                  className="px-2.5 py-1 text-xs font-medium text-white bg-blue-900 rounded-md hover:bg-blue-800 whitespace-nowrap shrink-0"
                                >
                                  Aktifkan Guru
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
