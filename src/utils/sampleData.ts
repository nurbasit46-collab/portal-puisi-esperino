import type { AnthologySettings, CurationStatus, ParticipantRole, ReviewStatus } from '../types/poetry';

export interface SampleRosterSeed {
  rosterId: string;
  fullName: string;
  participantRole: ParticipantRole;
  classOrSubject: string;
  nipOrNis: string;
}

export interface SamplePoemSeed {
  poemId: string;
  authorName: string;
  authorRole: ParticipantRole;
  classOrSubject: string;
  rosterId: string;
  title: string;
  theme: string;
  content: string;
  authorNote: string;
  reviewStatus: ReviewStatus;
  curationStatus: CurationStatus;
  rubricDiksi: number;
  rubricTema: number;
  rubricKeaslian: number;
  rubricIrama: number;
  teacherFeedback: string;
  anthologySection: string;
  anthologyOrder: number;
}

export const DEFAULT_ANTHOLOGY_SETTINGS: Omit<AnthologySettings, 'updatedBy' | 'updatedAt'> = {
  editionId: '2026-utama',
  bookTitle: 'Gema Pena Sukowono',
  subtitle: 'Antologi Puisi Guru dan Siswa SMPN 1 Sukowono',
  academicYear: 'Tahun Pelajaran 2026/2027',
  publisherName: 'Tim Gerakan Literasi Sekolah SMPN 1 Sukowono',
  forewordTitle: 'Kata Pengantar Redaksi Literasi',
  forewordText:
    'Puisi adalah ruang sunyi tempat siswa dan guru SMPN 1 Sukowono merawat kepekaan rasa, kejujuran nurani, dan keindahan bahasa Indonesia. Buku antologi ini dihimpun dari tugas pengumpulan karya digital dan diseleksi secara ketat melalui pemeriksaan keaslian serta penilaian rubrik sastra. Semoga setiap bait yang tercetak menyalakan budaya baca-tulis di lereng Sukowono.',
  forewordAuthor: 'Kepala SMPN 1 Sukowono & Tim Kurator Literasi',
  submissionDeadline: '2026-12-20',
};

export const SAMPLE_ROSTER: SampleRosterSeed[] = [
  { rosterId: 'siswa-7a-01', fullName: 'Aulia Rahmawati', participantRole: 'siswa', classOrSubject: '7A', nipOrNis: '20260701' },
  { rosterId: 'siswa-7a-02', fullName: 'Bagus Pratama Putra', participantRole: 'siswa', classOrSubject: '7A', nipOrNis: '20260702' },
  { rosterId: 'siswa-7b-01', fullName: 'Citra Dewi Lestari', participantRole: 'siswa', classOrSubject: '7B', nipOrNis: '20260715' },
  { rosterId: 'siswa-8a-01', fullName: 'Dimas Ardiansyah', participantRole: 'siswa', classOrSubject: '8A', nipOrNis: '20250804' },
  { rosterId: 'siswa-8b-01', fullName: 'Eka Putri Ramadhani', participantRole: 'siswa', classOrSubject: '8B', nipOrNis: '20250819' },
  { rosterId: 'siswa-9a-01', fullName: 'Fajar Hidayatullah', participantRole: 'siswa', classOrSubject: '9A', nipOrNis: '20240903' },
  { rosterId: 'siswa-9b-01', fullName: 'Gita Cahya Ningrum', participantRole: 'siswa', classOrSubject: '9B', nipOrNis: '20240918' },
  { rosterId: 'kepala-sekolah-tuka', fullName: 'Tuka', participantRole: 'guru', classOrSubject: 'Kepala Sekolah', nipOrNis: '' },
  { rosterId: 'guru-01', fullName: 'Dra. Siti Aminah, M.Pd.', participantRole: 'guru', classOrSubject: 'Guru Bahasa Indonesia', nipOrNis: '197804122005012008' },
  { rosterId: 'guru-02', fullName: 'Ahmad Fauzi, S.Pd.', participantRole: 'guru', classOrSubject: 'Guru IPA', nipOrNis: '198509192010011012' },
  { rosterId: 'guru-03', fullName: 'Rina Kusuma Wardani, S.Pd.', participantRole: 'guru', classOrSubject: 'Guru Seni Budaya', nipOrNis: '199002142019032009' },
];

export const SAMPLE_POEMS: SamplePoemSeed[] = [
  {
    poemId: 'poem-sample-01',
    authorName: 'Aulia Rahmawati',
    authorRole: 'siswa',
    classOrSubject: '7A',
    rosterId: 'siswa-7a-01',
    title: 'Embun Pagi di Halaman Sekolah',
    theme: 'Rukun dengan Teman',
    content: `Pagi menyapa lembut di gerbang Sukowono
Embun menggantung pada daun mangga tua
Langkah kecil kami menyusuri koridor tenang
Membawa buku dan harapan yang baru mekar

Di bawah tiang bendera putih merah berkibar
Angin pegunungan membisikkan semangat belajar
Dari ruang kelas sederhana kami merangkai mimpi
Menjadi pelita bagi hari esok negeri`,
    authorNote: 'Terinspirasi suasana pagi sebelum bel masuk pukul 07.00.',
    reviewStatus: 'dinilai',
    curationStatus: 'terpilih',
    rubricDiksi: 23,
    rubricTema: 24,
    rubricKeaslian: 24,
    rubricIrama: 22,
    teacherFeedback: 'Pilihan kata segar dan citraan visual pagi hari di lingkungan sekolah sangat hidup.',
    anthologySection: 'Bagian III: Harmoni Alam Sukowono',
    anthologyOrder: 3,
  },
  {
    poemId: 'poem-sample-02',
    authorName: 'Bagus Pratama Putra',
    authorRole: 'siswa',
    classOrSubject: '7A',
    rosterId: 'siswa-7a-02',
    title: 'Pagi Cerah di Gerbang Sekolah',
    theme: 'Rukun dengan Teman',
    content: `Pagi menyapa lembut di gerbang Sukowono
Embun menggantung pada daun mangga tua
Langkah kecil kami menyusuri koridor tenang
Membawa buku dan harapan yang baru mekar

Di bawah tiang bendera merah putih berkibar
Angin desa membisikkan semangat belajar
Dari ruang kelas kami merangkai mimpi`,
    authorNote: 'Tugas puisi Bahasa Indonesia kelas 7A.',
    reviewStatus: 'revisi',
    curationStatus: 'ditolak',
    rubricDiksi: 12,
    rubricTema: 15,
    rubricKeaslian: 5,
    rubricIrama: 14,
    teacherFeedback: 'Terdeteksi kemiripan tinggi dengan karya siswa lain. Silakan tulis ulang menggunakan pengalaman pribadimu sendiri.',
    anthologySection: '',
    anthologyOrder: 0,
  },
  {
    poemId: 'poem-sample-03',
    authorName: 'Dimas Ardiansyah',
    authorRole: 'siswa',
    classOrSubject: '8A',
    rosterId: 'siswa-8a-01',
    title: 'Sepatu Lusuh dan Jalan Berbatu',
    theme: 'Rukun dengan Teman',
    content: `Subuh belum lagi usai di dusun kami
Ibu menyalakan tungku, ayah menyiapkan cangkul
Sepatu kanvas yang mulai memudar warnanya
Menemaniku menapaki jalan setapak menuju ilmu

Hujan kadang turun tanpa memberi tanda
Namun basah seragam tak memadamkan tanya
Setiap rumus dan sajak yang kutulis di papan tulis
Adalah janji sunyi untuk membalas peluh orang tua`,
    authorNote: 'Didedikasikan untuk ayah dan ibu di rumah.',
    reviewStatus: 'dinilai',
    curationStatus: 'terpilih',
    rubricDiksi: 24,
    rubricTema: 25,
    rubricKeaslian: 24,
    rubricIrama: 23,
    teacherFeedback: 'Sangat kuat secara emosional, amanat tersampaikan tanpa kesan menggurui.',
    anthologySection: 'Bagian II: Jejak Cita Pelajar',
    anthologyOrder: 2,
  },
  {
    poemId: 'poem-sample-04',
    authorName: 'Fajar Hidayatullah',
    authorRole: 'siswa',
    classOrSubject: '9A',
    rosterId: 'siswa-9a-01',
    title: 'Surat untuk Bangku Kelas Sembilan',
    theme: 'Rukun dengan Teman',
    content: `Sebentar lagi bel perpisahan akan berdering
Meninggalkan guratan spidol di papan putih
Tawa di kantin saat istirahat singkat
Serta riuh diskusi menjelang ujian akhir

Kita pernah ragu menghadapi soal tersulit
Lalu saling menguatkan dengan canda sederhana
Kelak jika langkah membawa kita ke kota berbeda
Ingatlah pernah ada rumah bernama Sukowono`,
    authorNote: 'Kenangan kelas 9 sebelum kelulusan.',
    reviewStatus: 'dinilai',
    curationStatus: 'kandidat',
    rubricDiksi: 21,
    rubricTema: 22,
    rubricKeaslian: 22,
    rubricIrama: 21,
    teacherFeedback: 'Baik untuk kandidat antologi. Perkuat lagi metafora pada bait kedua.',
    anthologySection: 'Bagian II: Jejak Cita Pelajar',
    anthologyOrder: 4,
  },
  {
    poemId: 'poem-sample-05',
    authorName: 'Dra. Siti Aminah, M.Pd.',
    authorRole: 'guru',
    classOrSubject: 'Guru Bahasa Indonesia',
    rosterId: 'guru-01',
    title: 'Di Balik Meja Guru yang Redup',
    theme: 'Rukun dengan Teman',
    content: `Ketika koridor sekolah telah sepi oleh langkah
Kertas tugas masih terbentang di atas meja kayu
Membaca satu per satu suara hati anak-anak bangsa
Yang kadang malu terucap di muka kelas

Ada ejaan yang masih goyah mencari bentuknya
Ada pula harap yang berkilau di antara baris kalimat
Tugas kami bukan sekadar memberi angka merah atau biru
Melainkan menjaga agar nyala ingin tahu tak pernah padam`,
    authorNote: 'Karya guru untuk buku antologi sekolah 2026.',
    reviewStatus: 'dinilai',
    curationStatus: 'terpilih',
    rubricDiksi: 25,
    rubricTema: 25,
    rubricKeaslian: 25,
    rubricIrama: 24,
    teacherFeedback: 'Karya reflektif yang sangat layak membuka bagian suara pendidik.',
    anthologySection: 'Bagian I: Suara Pendidik',
    anthologyOrder: 1,
  },
  {
    poemId: 'poem-sample-06',
    authorName: 'Ahmad Fauzi, S.Pd.',
    authorRole: 'guru',
    classOrSubject: 'Guru IPA',
    rosterId: 'guru-02',
    title: 'Laboratorium Alam Lereng Argopuro',
    theme: 'Rukun dengan Teman',
    content: `Sebelum mikroskop menyingkap rahasia sel daun
Kaki-kaki muda telah mengenal tanah basah sawah
Di Sukowono, setiap tetes hujan adalah pelajaran fisika
Setiap mekar padi adalah bukti kesabaran semesta

Kami mengajak murid menatap langit tanpa kehilangan akar
Mengukur dunia dengan nalar sekaligus merawat rasa syukur`,
    authorNote: 'Puisi pengajar IPA SMPN 1 Sukowono.',
    reviewStatus: 'menunggu',
    curationStatus: 'kandidat',
    rubricDiksi: 0,
    rubricTema: 0,
    rubricKeaslian: 0,
    rubricIrama: 0,
    teacherFeedback: '',
    anthologySection: 'Bagian I: Suara Pendidik',
    anthologyOrder: 5,
  },
];
