import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Download,
  Printer,
  Sparkles,
} from 'lucide-react';
import { usePoetry } from '../context/PoetryContext';
import {
  ANTHOLOGY_SECTIONS,
  type CurationStatus,
  type PoemSubmission,
} from '../types/poetry';

const COVER_IMG = '/src/assets/images/anthology_book_cover_1796662184734.jpg';

export function AnthologyCurationView() {
  const {
    isTeacher,
    poems,
    selectedAnthologyPoems,
    anthologySettings,
    ensureAnthologyLoaded,
    curatePoem,
  } = usePoetry();

  useEffect(() => {
    if (!isTeacher) {
      void ensureAnthologyLoaded();
    }
  }, [isTeacher, ensureAnthologyLoaded]);

  const [tab, setTab] = useState<'curation' | 'preview'>(isTeacher ? 'curation' : 'preview');
  const [roleFilter, setRoleFilter] = useState<'semua' | 'guru' | 'siswa'>('semua');
  const [curationFilter, setCurationFilter] = useState<'semua' | CurationStatus>('semua');
  const [coverError, setCoverError] = useState(false);

  const curationPool = useMemo(() => {
    return poems
      .filter((p) => {
        if (roleFilter !== 'semua' && p.authorRole !== roleFilter) return false;
        if (curationFilter !== 'semua' && p.curationStatus !== curationFilter) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.curationStatus === 'terpilih' && b.curationStatus !== 'terpilih') return -1;
        if (b.curationStatus === 'terpilih' && a.curationStatus !== 'terpilih') return 1;
        return b.totalScore - a.totalScore;
      });
  }, [poems, roleFilter, curationFilter]);

  // Group selected poems by anthologySection for book preview
  const groupedSections = useMemo(() => {
    const map = new Map<string, PoemSubmission[]>();
    for (const sec of ANTHOLOGY_SECTIONS) {
      map.set(sec, []);
    }
    for (const p of selectedAnthologyPoems) {
      const sec =
        p.anthologySection && p.anthologySection.trim().length > 0
          ? p.anthologySection
          : p.authorRole === 'guru'
            ? ANTHOLOGY_SECTIONS[0]
            : ANTHOLOGY_SECTIONS[1];
      const list = map.get(sec) || [];
      list.push(p);
      map.set(sec, list);
    }
    return Array.from(map.entries()).filter(([, list]) => list.length > 0);
  }, [selectedAnthologyPoems]);

  const handleUpdateCuration = async (
    poem: PoemSubmission,
    status: CurationStatus,
    section?: string,
    order?: number
  ) => {
    const nextSection =
      section ??
      (poem.anthologySection ||
        (poem.authorRole === 'guru' ? ANTHOLOGY_SECTIONS[0] : ANTHOLOGY_SECTIONS[1]));
    const nextOrder =
      order ?? (poem.anthologyOrder > 0 ? poem.anthologyOrder : selectedAnthologyPoems.length + 1);

    await curatePoem({
      poemId: poem.poemId,
      curationStatus: status,
      anthologySection: nextSection,
      anthologyOrder: nextOrder,
    });
  };

  const handlePrintPdf = () => {
    setTab('preview');
    setTimeout(() => {
      window.print();
    }, 150);
  };

  const handleDownloadManuscriptDoc = () => {
    const title = anthologySettings?.bookTitle || 'Gema Pena Sukowono';
    const subtitle =
      anthologySettings?.subtitle || 'Antologi Puisi Guru dan Siswa SMPN 1 Sukowono';
    const foreword = anthologySettings?.forewordText || '';

    const htmlSections = groupedSections
      .map(([sectionName, list]) => {
        const poemsHtml = list
          .map(
            (p) => `
            <div style="page-break-inside: avoid; margin-bottom: 28pt;">
              <h3 style="font-family: Georgia, serif; font-size: 15pt; margin-bottom: 4pt;">${p.title}</h3>
              <p style="font-size: 10pt; color: #475569; margin-bottom: 12pt;">Karya: ${p.authorName} (${p.authorRole === 'guru' ? p.classOrSubject : `Kelas ${p.classOrSubject}`})</p>
              <div style="font-family: Georgia, serif; font-size: 11.5pt; line-height: 1.65; white-space: pre-wrap;">${p.content}</div>
            </div>`
          )
          .join('');
        return `<h2 style="font-family: Georgia, serif; font-size: 17pt; border-bottom: 1px solid #cbd5e1; padding-bottom: 4pt; margin-top: 24pt;">${sectionName}</h2>${poemsHtml}`;
      })
      .join('');

    const docHtml = `<!DOCTYPE html>
<html lang="id">
<head><meta charset="utf-8"><title>${title}</title></head>
<body style="font-family: Georgia, serif; max-width: 640px; margin: 40px auto; color: #0f172a;">
  <div style="text-align: center; margin-bottom: 48pt;">
    <p style="font-size: 11pt; text-transform: uppercase; letter-spacing: 2px;">SMPN 1 Sukowono</p>
    <h1 style="font-size: 26pt; margin: 8pt 0;">${title}</h1>
    <p style="font-size: 12pt; color: #475569;">${subtitle}</p>
    <p style="font-size: 10pt; color: #64748b;">${anthologySettings?.academicYear || '2026/2027'}</p>
  </div>
  <div style="margin-bottom: 36pt;">
    <h2 style="font-size: 15pt;">${anthologySettings?.forewordTitle || 'Kata Pengantar'}</h2>
    <p style="font-size: 11pt; line-height: 1.7;">${foreword}</p>
    <p style="font-size: 10pt; font-weight: bold; margin-top: 12pt;">${anthologySettings?.forewordAuthor || 'Redaksi Literasi SMPN 1 Sukowono'}</p>
  </div>
  ${htmlSections}
</body>
</html>`;

    const blob = new Blob([`\uFEFF${docHtml}`], { type: 'application/msword;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'naskah-buku-antologi-smpn1sukowono.doc';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-slate-900">
            Kurasi &amp; Penerbitan Buku Antologi
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Seleksi puisi terbaik guru dan siswa, susun urutan bab buku, dan ekspor naskah siap cetak.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isTeacher && (
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setTab('curation')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  tab === 'curation'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Meja Kurasi ({poems.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('preview')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  tab === 'preview'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Pratinjau Buku ({selectedAnthologyPoems.length})
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={handleDownloadManuscriptDoc}
            disabled={selectedAnthologyPoems.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            <span>Unduh Naskah (.doc)</span>
          </button>

          <button
            type="button"
            onClick={handlePrintPdf}
            disabled={selectedAnthologyPoems.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-900 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <Printer className="w-4 h-4" />
            <span>Cetak / PDF Buku</span>
          </button>
        </div>
      </div>

      {tab === 'curation' && isTeacher ? (
        <div className="no-print space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {(['semua', 'guru', 'siswa'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRoleFilter(r)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                      roleFilter === r
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {r === 'semua' ? 'Guru & Siswa' : r === 'guru' ? 'Karya Guru' : 'Karya Siswa'}
                  </button>
                ))}
              </div>

              <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {(['semua', 'terpilih', 'kandidat', 'masuk', 'ditolak'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setCurationFilter(st)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors capitalize ${
                      curationFilter === st
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <span className="font-mono text-xs text-slate-600 tabular-nums">
              {selectedAnthologyPoems.length} naskah siap terbit
            </span>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Judul &amp; Penulis</th>
                    <th className="py-3 px-4">Keaslian</th>
                    <th className="py-3 px-4">Nilai</th>
                    <th className="py-3 px-4">Status Kurasi</th>
                    <th className="py-3 px-4">Bab Buku Antologi</th>
                    <th className="py-3 px-4">Urutan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {curationPool.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 px-4 text-center text-slate-500">
                        Belum ada karya pada kategori kurasi ini.
                      </td>
                    </tr>
                  ) : (
                    curationPool.map((poem) => (
                      <tr key={poem.poemId} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <p className="font-serif font-semibold text-slate-900">{poem.title}</p>
                          <p className="text-xs text-slate-500">
                            {poem.authorName} ·{' '}
                            {poem.authorRole === 'guru' ? poem.classOrSubject : `Kelas ${poem.classOrSubject}`}
                          </p>
                        </td>
                        <td className="py-3 px-4 text-xs">
                          <span
                            className={
                              poem.duplicateStatus === 'duplikat'
                                ? 'text-red-700 font-medium'
                                : poem.duplicateStatus === 'mirip'
                                  ? 'text-amber-700 font-medium'
                                  : 'text-emerald-700'
                            }
                          >
                            {poem.duplicateStatus === 'unik'
                              ? 'Unik'
                              : `${poem.duplicateStatus} (${poem.similarityScore}%)`}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 tabular-nums">
                          {poem.reviewStatus === 'dinilai' ? poem.totalScore : '-'}
                        </td>
                        <td className="py-3 px-4">
                          <select
                            value={poem.curationStatus}
                            onChange={(e) =>
                              void handleUpdateCuration(poem, e.target.value as CurationStatus)
                            }
                            className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                          >
                            <option value="masuk">Masuk</option>
                            <option value="kandidat">Kandidat</option>
                            <option value="terpilih">Terpilih Antologi</option>
                            <option value="ditolak">Ditolak</option>
                          </select>
                        </td>
                        <td className="py-3 px-4">
                          <select
                            value={poem.anthologySection || ANTHOLOGY_SECTIONS[0]}
                            onChange={(e) =>
                              void handleUpdateCuration(
                                poem,
                                poem.curationStatus,
                                e.target.value,
                                poem.anthologyOrder
                              )
                            }
                            disabled={poem.curationStatus === 'ditolak'}
                            className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg disabled:opacity-50"
                          >
                            {ANTHOLOGY_SECTIONS.map((sec) => (
                              <option key={sec} value={sec}>
                                {sec}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3 px-4">
                          <input
                            type="number"
                            min={0}
                            max={999}
                            value={poem.anthologyOrder}
                            onChange={(e) =>
                              void handleUpdateCuration(
                                poem,
                                poem.curationStatus,
                                poem.anthologySection,
                                Number(e.target.value)
                              )
                            }
                            className="w-16 px-2 py-1 text-xs font-mono tabular-nums border border-slate-300 rounded-lg"
                          />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        /* Book Layout Preview & Print Mode */
        <div className="space-y-8">
          {/* Book Cover & Foreword Spread */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center print-page-break">
            <div className="lg:col-span-5 flex justify-center">
              <div className="w-64 sm:w-72 aspect-[3/4] rounded-lg border border-slate-300 overflow-hidden bg-slate-900 relative">
                {!coverError ? (
                  <img
                    src={COVER_IMG}
                    alt="Sampul Buku Antologi Puisi SMPN 1 Sukowono"
                    referrerPolicy="no-referrer"
                    onError={() => setCoverError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-white">
                    <BookOpen className="w-10 h-10 mb-3 text-amber-300" />
                    <p className="font-serif text-lg font-semibold">
                      {anthologySettings?.bookTitle || 'Gema Pena Sukowono'}
                    </p>
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-slate-950/40 p-6 flex flex-col justify-between text-center">
                  <p className="text-[11px] font-medium tracking-widest uppercase text-amber-200">
                    SMPN 1 Sukowono
                  </p>
                  <div>
                    <h2 className="font-serif text-2xl font-bold text-white leading-snug">
                      {anthologySettings?.bookTitle || 'Gema Pena Sukowono'}
                    </h2>
                    <p className="text-xs text-slate-200 mt-1.5">
                      {anthologySettings?.academicYear || 'Tahun Pelajaran 2026/2027'}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-4">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-900">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Draf Naskah Siap Terbit</span>
              </div>
              <h2 className="font-serif text-3xl font-semibold text-slate-900">
                {anthologySettings?.bookTitle || 'Gema Pena Sukowono'}
              </h2>
              <p className="text-sm text-slate-600">
                {anthologySettings?.subtitle ||
                  'Antologi Puisi Guru dan Siswa SMPN 1 Sukowono'}
              </p>

              <div className="pt-4 border-t border-slate-200 space-y-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  {anthologySettings?.forewordTitle || 'Kata Pengantar Redaksi Literasi'}
                </h3>
                <p className="font-serif text-sm text-slate-700 leading-relaxed">
                  {anthologySettings?.forewordText}
                </p>
                <p className="text-xs font-medium text-slate-600 pt-1">
                  — {anthologySettings?.forewordAuthor}
                </p>
              </div>
            </div>
          </div>

          {selectedAnthologyPoems.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
              <p className="text-sm font-medium text-slate-700">
                Belum ada puisi berstatus "Terpilih Antologi".
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Pilih karya guru dan siswa di tab Meja Kurasi untuk menyusun halaman buku.
              </p>
            </div>
          ) : (
            <>
              {/* Daftar Isi */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-10 print-page-break">
                <h3 className="font-serif text-xl font-semibold text-slate-900 mb-6 pb-3 border-b border-slate-200">
                  Daftar Isi Antologi
                </h3>
                <div className="space-y-6">
                  {groupedSections.map(([sectionName, list]) => (
                    <div key={sectionName}>
                      <h4 className="text-sm font-semibold text-blue-900 mb-2">
                        {sectionName}
                      </h4>
                      <div className="divide-y divide-slate-100">
                        {list.map((p, idx) => (
                          <div
                            key={p.poemId}
                            className="py-2 flex items-center justify-between gap-4 text-sm"
                          >
                            <span className="font-serif text-slate-900">
                              {idx + 1}. {p.title}
                            </span>
                            <span className="text-xs text-slate-500 shrink-0">
                              {p.authorName} ·{' '}
                              {p.authorRole === 'guru' ? p.classOrSubject : `Kelas ${p.classOrSubject}`}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Anthology Pages */}
              <div className="space-y-6">
                {groupedSections.map(([sectionName, list]) => (
                  <div key={sectionName} className="space-y-6">
                    <div className="px-2 pt-4">
                      <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                        Bab Buku
                      </p>
                      <h3 className="font-serif text-2xl font-semibold text-slate-900">
                        {sectionName}
                      </h3>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {list.map((poem) => (
                        <article
                          key={poem.poemId}
                          className="bg-white border border-slate-200 rounded-xl p-7 print-page-break"
                        >
                          <div className="flex items-center justify-between gap-3 text-xs text-slate-500 mb-3">
                            <span>{poem.theme}</span>
                            <span className="inline-flex items-center gap-1 text-emerald-700 no-print">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Terpilih</span>
                            </span>
                          </div>
                          <h4 className="font-serif text-xl font-semibold text-slate-900 mb-1">
                            {poem.title}
                          </h4>
                          <p className="text-xs text-slate-600 mb-5 pb-3 border-b border-slate-100">
                            Karya {poem.authorName} ·{' '}
                            {poem.authorRole === 'guru'
                              ? poem.classOrSubject
                              : `Kelas ${poem.classOrSubject}`}
                          </p>
                          <div className="font-serif text-base text-slate-800 leading-relaxed whitespace-pre-wrap">
                            {poem.content}
                          </div>
                        </article>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
