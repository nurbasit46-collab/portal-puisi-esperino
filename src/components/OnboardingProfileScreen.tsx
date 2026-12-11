import { useState, type FormEvent } from 'react';
import { BookOpen, CheckCircle2, GraduationCap, LogOut, Users } from 'lucide-react';
import { usePoetry } from '../context/PoetryContext';
import {
  BLUEPRINT_LIMITS,
  STUDENT_CLASSES,
  TEACHER_SUBJECTS,
  type ParticipantRole,
} from '../types/poetry';

export function OnboardingProfileScreen() {
  const { user, profile, updateOwnProfile, logout } = usePoetry();

  const [category, setCategory] = useState<ParticipantRole>('siswa');
  const [displayName, setDisplayName] = useState(
    profile?.displayName || user?.displayName || ''
  );
  const [selectedClass, setSelectedClass] = useState<string>(STUDENT_CLASSES[0]);
  const [selectedSubject, setSelectedSubject] = useState<string>('Guru Bahasa Indonesia');
  const [customSubject, setCustomSubject] = useState('');
  const [nipOrNis, setNipOrNis] = useState(profile?.nipOrNis || '');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanName = displayName.trim();
    if (cleanName.length < BLUEPRINT_LIMITS.displayNameMin) {
      setErrorMsg('Nama lengkap minimal 2 karakter.');
      return;
    }

    const finalClassOrSubject =
      category === 'siswa'
        ? selectedClass
        : selectedSubject === '__custom__'
          ? customSubject.trim()
          : selectedSubject;

    if (!finalClassOrSubject) {
      setErrorMsg('Silakan pilih atau ketik kelas / mata pelajaran / jabatan Anda.');
      return;
    }

    setSaving(true);
    try {
      await updateOwnProfile({
        displayName: cleanName,
        classOrSubject: finalClassOrSubject,
        nipOrNis,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan identitas.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="max-w-xl w-full bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-blue-900 mb-1">
              <BookOpen className="w-4 h-4" />
              <span>Gema Pena · SMPN 1 Sukowono</span>
            </div>
            <h1 className="font-serif text-2xl font-semibold text-slate-900">
              Lengkapi Identitas Sekolah
            </h1>
            <p className="text-xs text-slate-600 mt-1">
              Pilih status serta kelas atau jabatan Anda agar tidak salah masuk kelompok.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200 shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="onb-name" className="block text-xs font-medium text-slate-700 mb-1.5">
              Nama Lengkap
            </label>
            <input
              id="onb-name"
              type="text"
              required
              maxLength={BLUEPRINT_LIMITS.displayNameMax}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Tuliskan nama lengkap Anda"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-700 mb-2">
              Saya Masuk Sebagai:
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setCategory('siswa')}
                className={`p-4 rounded-xl border text-left transition-colors ${
                  category === 'siswa'
                    ? 'border-blue-900 bg-blue-50/70 text-slate-900'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-2 font-semibold text-sm">
                  <GraduationCap className="w-4 h-4 text-blue-900" />
                  <span>Siswa SMPN 1 Sukowono</span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Mengumpulkan tugas puisi kelas 7, 8, atau 9.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setCategory('guru')}
                className={`p-4 rounded-xl border text-left transition-colors ${
                  category === 'guru'
                    ? 'border-blue-900 bg-blue-50/70 text-slate-900'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-2 font-semibold text-sm">
                  <Users className="w-4 h-4 text-blue-900" />
                  <span>Guru / Kepala Sekolah / Pengawas</span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Menyetor puisi antologi atau menilai karya siswa.
                </p>
              </button>
            </div>
          </div>

          {category === 'siswa' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="onb-class" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Pilih Kelas Anda
                </label>
                <select
                  id="onb-class"
                  value={selectedClass}
                  onChange={(e) => setSelectedClass(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
                >
                  {STUDENT_CLASSES.map((cls) => (
                    <option key={cls} value={cls}>
                      Kelas {cls}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="onb-nis" className="block text-xs font-medium text-slate-700 mb-1.5">
                  NIS (Opsional)
                </label>
                <input
                  id="onb-nis"
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.nipOrNisMax}
                  value={nipOrNis}
                  onChange={(e) => setNipOrNis(e.target.value)}
                  placeholder="Nomor Induk Siswa"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="onb-subj" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Pilih Jabatan / Mata Pelajaran
                  </label>
                  <select
                    id="onb-subj"
                    value={selectedSubject}
                    onChange={(e) => setSelectedSubject(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
                  >
                    {TEACHER_SUBJECTS.map((subj) => (
                      <option key={subj} value={subj}>
                        {subj}
                      </option>
                    ))}
                    <option value="__custom__">+ Jabatan / Mapel Lainnya...</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="onb-nip" className="block text-xs font-medium text-slate-700 mb-1.5">
                    NIP (Opsional)
                  </label>
                  <input
                    id="onb-nip"
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.nipOrNisMax}
                    value={nipOrNis}
                    onChange={(e) => setNipOrNis(e.target.value)}
                    placeholder="Nomor Induk Pegawai"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              {selectedSubject === '__custom__' && (
                <div>
                  <label htmlFor="onb-custom" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Tuliskan Jabatan / Mata Pelajaran
                  </label>
                  <input
                    id="onb-custom"
                    type="text"
                    required
                    maxLength={BLUEPRINT_LIMITS.classOrSubjectMax}
                    value={customSubject}
                    onChange={(e) => setCustomSubject(e.target.value)}
                    placeholder="Contoh: Waka Kurikulum / Guru Bimbingan Konseling"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                  />
                </div>
              )}

              <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3">
                Setelah menyimpan identitas guru/kepala sekolah ini, Admin tinggal menyetujui akses guru pada daftar pengguna tanpa perlu mengubah mapel secara manual.
              </p>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-800">
              {errorMsg}
            </div>
          )}

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-900 rounded-lg hover:bg-blue-800 transition-colors disabled:opacity-60"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{saving ? 'Menyimpan...' : 'Simpan & Masuk ke Portal'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
