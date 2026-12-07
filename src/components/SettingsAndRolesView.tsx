import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Save, Shield, UserCheck } from 'lucide-react';
import { usePoetry } from '../context/PoetryContext';
import {
  BLUEPRINT_LIMITS,
  BOOTSTRAPPED_ADMIN_EMAIL,
  STUDENT_CLASSES,
  TEACHER_SUBJECTS,
  type UserRole,
} from '../types/poetry';
import { DEFAULT_ANTHOLOGY_SETTINGS } from '../utils/sampleData';

export function SettingsAndRolesView() {
  const {
    profile,
    isAdmin,
    usersList,
    anthologySettings,
    updateOwnProfile,
    updateUserRole,
    saveAnthologySettings,
  } = usePoetry();

  // Own profile form
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [classOrSubject, setClassOrSubject] = useState(profile?.classOrSubject || '7A');
  const [nipOrNis, setNipOrNis] = useState(profile?.nipOrNis || '');
  const [profileNotice, setProfileNotice] = useState<string | null>(null);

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
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-blue-900" />
              <h2 className="text-base font-semibold text-slate-900">
                Manajemen Peran Pengguna Login
              </h2>
            </div>
            <p className="text-xs text-slate-500">
              Setiap pengguna baru yang masuk otomatis berstatus Siswa. Ubah peran Guru yang telah login agar dapat mengakses fitur penilaian dan kurasi.
            </p>

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-4">Nama</th>
                    <th className="py-2.5 px-4">Email</th>
                    <th className="py-2.5 px-4">Kelas / Mapel</th>
                    <th className="py-2.5 px-4">Peran Akses</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {usersList.map((u) => {
                    const isPrimaryAdmin = u.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;
                    return (
                      <tr key={u.uid}>
                        <td className="py-2.5 px-4 font-medium text-slate-900">
                          {u.displayName}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-slate-600">{u.email}</td>
                        <td className="py-2.5 px-4 text-slate-600">{u.classOrSubject}</td>
                        <td className="py-2.5 px-4">
                          <select
                            value={u.role}
                            disabled={isPrimaryAdmin}
                            onChange={(e) => void updateUserRole(u.uid, e.target.value as UserRole)}
                            className="px-2.5 py-1 bg-white border border-slate-300 rounded-md disabled:opacity-60"
                          >
                            <option value="siswa">Siswa</option>
                            <option value="guru">Guru</option>
                            <option value="admin">Admin</option>
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
