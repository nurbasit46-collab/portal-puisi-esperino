import { useState } from 'react';
import { BookOpen, CheckCircle2, FileCheck2, ShieldAlert, Sparkles } from 'lucide-react';
import { usePoetry } from '../context/PoetryContext';

const BANNER_IMG = '/src/assets/images/school_literacy_banner_1796662186626.jpg';

export function LoginScreen() {
  const { signInWithGoogle, authError } = usePoetry();
  const [imgError, setImgError] = useState(false);
  const [signingIn, setSigningIn] = useState(false);

  const handleLogin = async () => {
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between">
      <header className="w-full border-b border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <span className="font-serif text-lg font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            Gema Pena SMPN 1 Sukowono
          </span>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#alur" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Alur Pengumpulan
            </a>
            <a href="#fitur" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Fitur Utama
            </a>
            <a href="#antologi" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Antologi Sekolah
            </a>
          </nav>
          <button
            type="button"
            onClick={handleLogin}
            disabled={signingIn}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-900 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            {signingIn ? 'Menghubungkan...' : 'Masuk Portal'}
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-12 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-sm font-medium text-blue-900 mb-3">
              Gerakan Literasi Sekolah · SMPN 1 Sukowono
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl lg:text-[42px] font-semibold text-slate-900 leading-tight mb-5">
              Portal Pengumpulan Puisi, Penilaian Guru, dan Kurasi Buku Antologi
            </h1>
            <p className="text-base text-slate-600 leading-relaxed mb-8 max-w-xl">
              Wadah digital resmi untuk menghimpun tugas puisi siswa dan karya guru secara terstruktur, memeriksa kemiripan naskah otomatis, menilai dengan rubrik sastra, serta menyiapkan buku antologi sekolah siap cetak.
            </p>

            <div className="flex flex-wrap items-center gap-4 mb-6">
              <button
                type="button"
                onClick={handleLogin}
                disabled={signingIn}
                className="inline-flex items-center justify-center gap-2.5 px-5 py-3 text-sm font-semibold text-white bg-blue-900 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <BookOpen className="w-4 h-4" />
                <span>{signingIn ? 'Membuka Google Login...' : 'Masuk dengan Akun Google Belajar.id'}</span>
              </button>
            </div>

            {authError && (
              <div className="p-3.5 rounded-lg border border-red-200 bg-red-50 text-sm text-red-800 mb-4">
                {authError}
              </div>
            )}

            <p className="text-xs text-slate-500 leading-relaxed">
              Gunakan akun Google sekolah atau akun Google pribadi terverifikasi. Akun administrator sekolah dikenali otomatis sesuai konfigurasi sekolah.
            </p>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[300px] lg:min-h-[420px] rounded-xl border border-slate-200 bg-white overflow-hidden relative">
              {!imgError ? (
                <img
                  src={BANNER_IMG}
                  alt="Meja perpustakaan sekolah SMPN 1 Sukowono dengan buku catatan puisi dan pena"
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-slate-100 to-blue-50 flex flex-col items-center justify-center p-8 text-center">
                  <BookOpen className="w-12 h-12 text-blue-900 mb-3" />
                  <p className="font-serif text-xl font-semibold text-slate-900">
                    SMPN 1 Sukowono
                  </p>
                  <p className="text-sm text-slate-600 mt-1">
                    Arsip Digital Sastra &amp; Antologi Sekolah
                  </p>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/45 to-transparent p-6">
                <p className="text-xs font-medium text-slate-200 mb-1">
                  Edisi Antologi 2026/2027
                </p>
                <p className="font-serif text-lg font-medium text-white">
                  Gema Pena Sukowono: Menghimpun Suara Guru &amp; Imaji Pelajar
                </p>
              </div>
            </div>
          </div>
        </div>

        <section id="fitur" className="mt-14 pt-10 border-t border-slate-200">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div id="alur" className="bg-white border border-slate-200 rounded-xl p-6">
              <ShieldAlert className="w-5 h-5 text-blue-900 mb-3" />
              <h2 className="text-base font-semibold text-slate-900 mb-2">
                Deteksi Duplikat Otomatis
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Setiap puisi yang masuk dipindai otomatis terhadap seluruh arsip sekolah untuk mendeteksi kesamaan baris, frasa, maupun jiplakan antarpeserta.
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <FileCheck2 className="w-5 h-5 text-blue-900 mb-3" />
              <h2 className="text-base font-semibold text-slate-900 mb-2">
                Penilaian Rubrik &amp; Pantauan Roster
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Guru menilai empat aspek puisi secara terukur sekaligus memantau daftar siswa dan guru yang sudah maupun belum mengumpulkan karya.
              </p>
            </div>
            <div id="antologi" className="bg-white border border-slate-200 rounded-xl p-6">
              <Sparkles className="w-5 h-5 text-blue-900 mb-3" />
              <h2 className="text-base font-semibold text-slate-900 mb-2">
                Kurasi &amp; Naskah Buku Antologi
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Karya terbaik guru dan siswa diseleksi ke dalam bab buku antologi, ditata urutannya, dan diekspor siap cetak dalam format PDF maupun Word.
              </p>
            </div>
          </div>
        </section>

        <div className="mt-8 flex flex-wrap items-center gap-6 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>Terintegrasi dengan basis data sekolah secara waktu nyata</span>
          </span>
          <span aria-hidden="true">·</span>
          <span>Mendukung peran Admin, Guru, dan Siswa</span>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>SMPN 1 Sukowono · Tim Gerakan Literasi Sekolah</span>
          <span>Portal Pengumpulan Puisi &amp; Kurasi Antologi</span>
        </div>
      </footer>
    </div>
  );
}
