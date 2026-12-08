import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  BLUEPRINT_LIMITS,
  BOOTSTRAPPED_ADMIN_EMAIL,
  DEFAULT_EDITION_ID,
  type AnthologySettings,
  type CurationStatus,
  type DuplicateStatus,
  type ParticipantRole,
  type PoemFingerprint,
  type PoemSubmission,
  type ReviewStatus,
  type RosterComplianceItem,
  type RosterMember,
  type UserProfile,
  type UserRole,
} from '../types/poetry';
import {
  checkAgainstFingerprints,
  extractPoemFingerprint,
} from '../utils/duplicateDetector';
import {
  DEFAULT_ANTHOLOGY_SETTINGS,
  SAMPLE_POEMS,
  SAMPLE_ROSTER,
} from '../utils/sampleData';

interface SubmitPoemInput {
  authorName: string;
  authorRole: ParticipantRole;
  classOrSubject: string;
  rosterId?: string;
  title: string;
  theme: string;
  content: string;
  authorNote: string;
}

interface GradePoemInput {
  poemId: string;
  rubricDiksi: number;
  rubricTema: number;
  rubricKeaslian: number;
  rubricIrama: number;
  teacherFeedback: string;
  reviewStatus: ReviewStatus;
  duplicateStatus?: DuplicateStatus;
}

interface CuratePoemInput {
  poemId: string;
  curationStatus: CurationStatus;
  anthologySection: string;
  anthologyOrder: number;
}

interface RosterInput {
  fullName: string;
  participantRole: ParticipantRole;
  classOrSubject: string;
  nipOrNis: string;
}

interface PoetryContextValue {
  authReady: boolean;
  user: User | null;
  profile: UserProfile | null;
  loadingData: boolean;
  refreshing: boolean;
  authError: string | null;
  isAdmin: boolean;
  isTeacher: boolean;
  poems: PoemSubmission[];
  selectedAnthologyPoems: PoemSubmission[];
  fingerprints: PoemFingerprint[];
  roster: RosterMember[];
  rosterCompliance: RosterComplianceItem[];
  usersList: UserProfile[];
  anthologySettings: AnthologySettings | null;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  refreshData: () => Promise<void>;
  ensureRosterLoaded: () => Promise<void>;
  ensureUsersLoaded: () => Promise<void>;
  ensureAnthologyLoaded: () => Promise<void>;
  updateOwnProfile: (data: { displayName: string; classOrSubject: string; nipOrNis: string }) => Promise<void>;
  submitPoem: (input: SubmitPoemInput) => Promise<PoemSubmission>;
  updateOwnPoem: (poemId: string, input: SubmitPoemInput) => Promise<void>;
  linkPoemToRoster: (
    poemId: string,
    data: {
      rosterId: string;
      authorName: string;
      classOrSubject: string;
      authorRole: ParticipantRole;
    }
  ) => Promise<void>;
  deletePoem: (poemId: string) => Promise<void>;
  gradePoem: (input: GradePoemInput) => Promise<void>;
  curatePoem: (input: CuratePoemInput) => Promise<void>;
  updateDuplicateFlag: (poemId: string, status: DuplicateStatus) => Promise<void>;
  addRosterMember: (input: RosterInput) => Promise<void>;
  importRosterBatch: (items: RosterInput[]) => Promise<number>;
  deleteRosterMember: (rosterId: string) => Promise<void>;
  updateUserRole: (uid: string, role: UserRole) => Promise<void>;
  updateUserProfileByAdmin: (
    uid: string,
    updates: { role?: UserRole; classOrSubject?: string; displayName?: string }
  ) => Promise<void>;
  batchActivateTeachers: (uids: string[]) => Promise<number>;
  saveAnthologySettings: (settings: Omit<AnthologySettings, 'editionId' | 'updatedBy' | 'updatedAt'>) => Promise<void>;
  seedSampleSchoolData: () => Promise<void>;
  runFullDuplicateScan: () => Promise<number>;
}

const PoetryContext = createContext<PoetryContextValue | null>(null);

function makeCleanId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function normalizeNameKey(name: string, classOrSubject: string): string {
  const cleanName = name
    .toLowerCase()
    .replace(/[.,'"]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const cleanClass = classOrSubject
    .toLowerCase()
    .replace(/[.,'"]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return `${cleanName}::${cleanClass}`;
}

export function isQuotaExceededError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  return lower.includes('quota exceeded') || lower.includes('resource-exhausted');
}

function sortPoemsList(list: PoemSubmission[]): PoemSubmission[] {
  return [...list].sort((a, b) => {
    const tA = a.createdAt && 'seconds' in a.createdAt ? a.createdAt.seconds : 0;
    const tB = b.createdAt && 'seconds' in b.createdAt ? b.createdAt.seconds : 0;
    return tB - tA;
  });
}

function sortRosterList(list: RosterMember[]): RosterMember[] {
  return [...list].sort((a, b) => {
    if (a.participantRole !== b.participantRole) {
      return a.participantRole === 'guru' ? -1 : 1;
    }
    if (a.classOrSubject !== b.classOrSubject) {
      return a.classOrSubject.localeCompare(b.classOrSubject);
    }
    return a.fullName.localeCompare(b.fullName);
  });
}

export function PoetryProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [asyncError, setAsyncError] = useState<Error | null>(null);

  const [poems, setPoems] = useState<PoemSubmission[]>([]);
  const [studentAnthologyPoems, setStudentAnthologyPoems] = useState<PoemSubmission[]>([]);
  const [roster, setRoster] = useState<RosterMember[]>([]);
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [anthologySettings, setAnthologySettings] = useState<AnthologySettings | null>(null);

  const rosterLoadedRef = useRef(false);
  const usersLoadedRef = useRef(false);
  const anthologyLoadedRef = useRef(false);

  if (asyncError) {
    throw asyncError;
  }

  const isBootstrappedAdmin =
    Boolean(user?.emailVerified) && user?.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;
  const profileRole = profile?.role;
  const isAdmin = isBootstrappedAdmin || profileRole === 'admin';
  const isTeacher = isAdmin || profileRole === 'guru';

  // Ensure user profile exists on sign-in (single getDoc, no live onSnapshot)
  const ensureUserProfile = useCallback(async (firebaseUser: User) => {
    const userPath = `users/${firebaseUser.uid}`;
    try {
      const ref = doc(db, 'users', firebaseUser.uid);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        setProfile(snap.data() as UserProfile);
        return;
      }

      const initialRole: UserRole =
        firebaseUser.emailVerified &&
        firebaseUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL
          ? 'admin'
          : 'siswa';

      const displayName = (firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Pengguna Sekolah')
        .trim()
        .slice(0, BLUEPRINT_LIMITS.displayNameMax);

      const newProfile = {
        uid: firebaseUser.uid,
        displayName: displayName.length >= 2 ? displayName : 'Pengguna Sekolah',
        email: firebaseUser.email || 'pengguna@smpn1sukowono.sch.id',
        role: initialRole,
        classOrSubject: initialRole === 'admin' ? 'Admin Literasi Sekolah' : '',
        nipOrNis: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      await setDoc(ref, newProfile);
      setProfile({
        ...newProfile,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, userPath);
      } catch (wrapped) {
        setAsyncError(wrapped as Error);
      }
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      rosterLoadedRef.current = false;
      usersLoadedRef.current = false;
      anthologyLoadedRef.current = false;

      if (firebaseUser) {
        setLoadingData(true);
        await ensureUserProfile(firebaseUser);
      } else {
        setProfile(null);
        setPoems([]);
        setStudentAnthologyPoems([]);
        setRoster([]);
        setUsersList([]);
        setAnthologySettings(null);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [ensureUserProfile]);

  // One-time anthology settings fetch per signed-in session
  useEffect(() => {
    const uid = user?.uid;
    if (!authReady || !uid) return;
    let cancelled = false;

    const loadSettings = async () => {
      try {
        const snap = await getDoc(doc(db, 'anthology_settings', DEFAULT_EDITION_ID));
        if (cancelled) return;
        if (snap.exists()) {
          setAnthologySettings(snap.data() as AnthologySettings);
        } else {
          setAnthologySettings({
            ...DEFAULT_ANTHOLOGY_SETTINGS,
            updatedBy: uid,
          });
        }
      } catch (err) {
        if (cancelled) return;
        try {
          handleFirestoreError(err, OperationType.GET, `anthology_settings/${DEFAULT_EDITION_ID}`);
        } catch (wrapped) {
          setAsyncError(wrapped as Error);
        }
      }
    };

    void loadSettings();
    return () => {
      cancelled = true;
    };
  }, [authReady, user?.uid]);

  const fetchPoems = useCallback(async (uid: string, roleIsPrivileged: boolean) => {
    const poemsQuery = roleIsPrivileged
      ? query(collection(db, 'poems'), limit(2000))
      : query(collection(db, 'poems'), where('authorUid', '==', uid), limit(20));

    try {
      const snap = await getDocs(poemsQuery);
      const list = snap.docs.map((d) => d.data() as PoemSubmission);
      setPoems(sortPoemsList(list));
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.LIST, 'poems');
      } catch (wrapped) {
        setAsyncError(wrapped as Error);
      }
    } finally {
      setLoadingData(false);
    }
  }, []);

  // Load poems once per user + role (primitive dependencies so profile edits do not refetch)
  useEffect(() => {
    const uid = user?.uid;
    if (!authReady || !uid || !profileRole) return;
    const roleIsPrivileged = isBootstrappedAdmin || profileRole === 'admin' || profileRole === 'guru';
    void fetchPoems(uid, roleIsPrivileged);
  }, [authReady, user?.uid, profileRole, isBootstrappedAdmin, fetchPoems]);

  // Lazy loaders to avoid bulk reading roster/users/anthology unless that tab is opened
  const ensureRosterLoaded = useCallback(async () => {
    if (!authReady || !user || !isTeacher || rosterLoadedRef.current) return;
    rosterLoadedRef.current = true;
    try {
      const snap = await getDocs(query(collection(db, 'roster'), limit(2000)));
      const list = snap.docs.map((d) => d.data() as RosterMember);
      setRoster(sortRosterList(list));
    } catch (err) {
      rosterLoadedRef.current = false;
      try {
        handleFirestoreError(err, OperationType.LIST, 'roster');
      } catch (wrapped) {
        setAsyncError(wrapped as Error);
      }
    }
  }, [authReady, user, isTeacher]);

  const ensureUsersLoaded = useCallback(async () => {
    if (!authReady || !user || !isAdmin || usersLoadedRef.current) return;
    usersLoadedRef.current = true;
    try {
      const snap = await getDocs(query(collection(db, 'users'), limit(2000)));
      const list = snap.docs.map((d) => d.data() as UserProfile);
      list.sort((a, b) => a.displayName.localeCompare(b.displayName));
      setUsersList(list);
    } catch (err) {
      usersLoadedRef.current = false;
      try {
        handleFirestoreError(err, OperationType.LIST, 'users');
      } catch (wrapped) {
        setAsyncError(wrapped as Error);
      }
    }
  }, [authReady, user, isAdmin]);

  const ensureAnthologyLoaded = useCallback(async () => {
    if (!authReady || !user || isTeacher || anthologyLoadedRef.current) return;
    anthologyLoadedRef.current = true;
    try {
      const anthologyQuery = query(
        collection(db, 'poems'),
        where('curationStatus', '==', 'terpilih'),
        limit(500)
      );
      const snap = await getDocs(anthologyQuery);
      const list = snap.docs.map((d) => d.data() as PoemSubmission);
      list.sort((a, b) => (a.anthologyOrder || 999) - (b.anthologyOrder || 999));
      setStudentAnthologyPoems(list);
    } catch (err) {
      anthologyLoadedRef.current = false;
      try {
        handleFirestoreError(err, OperationType.LIST, 'poems');
      } catch (wrapped) {
        setAsyncError(wrapped as Error);
      }
    }
  }, [authReady, user, isTeacher]);

  const refreshData = useCallback(async () => {
    if (!user) return;
    setRefreshing(true);
    try {
      await fetchPoems(user.uid, isTeacher);
      if (isTeacher && rosterLoadedRef.current) {
        rosterLoadedRef.current = false;
        await ensureRosterLoaded();
      }
      if (isAdmin && usersLoadedRef.current) {
        usersLoadedRef.current = false;
        await ensureUsersLoaded();
      }
      if (!isTeacher && anthologyLoadedRef.current) {
        anthologyLoadedRef.current = false;
        await ensureAnthologyLoaded();
      }
    } finally {
      setRefreshing(false);
    }
  }, [user, isTeacher, isAdmin, fetchPoems, ensureRosterLoaded, ensureUsersLoaded, ensureAnthologyLoaded]);

  // Derive anthology list in-memory for teachers (0 extra reads); students use lazy-loaded list
  const selectedAnthologyPoems = useMemo(() => {
    if (isTeacher) {
      return poems
        .filter((p) => p.curationStatus === 'terpilih')
        .sort((a, b) => (a.anthologyOrder || 999) - (b.anthologyOrder || 999));
    }
    return studentAnthologyPoems;
  }, [isTeacher, poems, studentAnthologyPoems]);

  // Derive fingerprints in-memory from loaded poems (eliminates 400-doc listener per student!)
  const fingerprints = useMemo<PoemFingerprint[]>(() => {
    if (!isTeacher) return [];
    return poems.map((p) => {
      const fp = extractPoemFingerprint(p.content);
      return {
        poemId: p.poemId,
        schoolCode: 'SMPN1SUKOWONO',
        authorUid: p.authorUid,
        normalizedHash: fp.normalizedHash,
        lineHashes: fp.lineHashes,
        shingleHashes: fp.shingleHashes,
      };
    });
  }, [isTeacher, poems]);

  // Compute live compliance between roster and poems
  const rosterCompliance = useMemo<RosterComplianceItem[]>(() => {
    return roster.map((member) => {
      const targetKey = normalizeNameKey(member.fullName, member.classOrSubject);
      const matchedPoems = poems.filter((p) => {
        if (p.rosterId && p.rosterId === member.rosterId) return true;
        return normalizeNameKey(p.authorName, p.classOrSubject) === targetKey;
      });
      return {
        member,
        submitted: matchedPoems.length > 0,
        poems: matchedPoems,
      };
    });
  }, [roster, poems]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk dengan Google.';
      if (msg.includes('auth/unauthorized-domain')) {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'domain ini';
        setAuthError(
          `Domain "${host}" belum didaftarkan di Firebase Authentication. Buka Firebase Console → Authentication → Settings → Authorized domains, lalu tambahkan "${host}".`
        );
      } else if (msg.includes('auth/popup-closed-by-user')) {
        setAuthError('Jendela login Google ditutup sebelum proses selesai.');
      } else {
        setAuthError(msg);
      }
    }
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
  }, []);

  const updateOwnProfile = useCallback(
    async (data: { displayName: string; classOrSubject: string; nipOrNis: string }) => {
      if (!user) return;
      const cleanName = data.displayName.trim().slice(0, BLUEPRINT_LIMITS.displayNameMax);
      const cleanClass = data.classOrSubject.trim().slice(0, BLUEPRINT_LIMITS.classOrSubjectMax);
      const cleanNip = data.nipOrNis.trim().slice(0, BLUEPRINT_LIMITS.nipOrNisMax);
      if (cleanName.length < BLUEPRINT_LIMITS.displayNameMin) {
        throw new Error('Nama minimal 2 karakter.');
      }
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          displayName: cleanName,
          classOrSubject: cleanClass,
          nipOrNis: cleanNip,
          updatedAt: serverTimestamp(),
        });
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                displayName: cleanName,
                classOrSubject: cleanClass,
                nipOrNis: cleanNip,
              }
            : prev
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
      }
    },
    [user]
  );

  const submitPoem = useCallback(
    async (input: SubmitPoemInput): Promise<PoemSubmission> => {
      if (!user) throw new Error('Silakan masuk terlebih dahulu.');

      const title = input.title.trim().slice(0, BLUEPRINT_LIMITS.titleMax);
      const content = input.content.trim().slice(0, BLUEPRINT_LIMITS.contentMax);
      const authorName = input.authorName.trim().slice(0, BLUEPRINT_LIMITS.displayNameMax);
      const classOrSubject = input.classOrSubject.trim().slice(0, BLUEPRINT_LIMITS.classOrSubjectMax);
      const theme = input.theme.trim().slice(0, BLUEPRINT_LIMITS.themeMax);
      const authorNote = input.authorNote.trim().slice(0, BLUEPRINT_LIMITS.authorNoteMax);

      if (title.length < BLUEPRINT_LIMITS.titleMin) throw new Error('Judul puisi minimal 2 karakter.');
      if (content.length < BLUEPRINT_LIMITS.contentMin) throw new Error('Isi puisi minimal 10 karakter.');
      if (authorName.length < BLUEPRINT_LIMITS.displayNameMin) throw new Error('Nama penulis minimal 2 karakter.');

      if (!isTeacher && poems.some((p) => p.authorUid === user.uid)) {
        throw new Error(
          'Anda sudah mengumpulkan 1 puisi. Setiap siswa hanya diperbolehkan mengirim 1 puisi. Gunakan menu Riwayat & Nilai jika ingin mengedit naskah Anda.'
        );
      }

      const poemId = isTeacher ? makeCleanId('poem') : `poem_${user.uid}`;
      const fp = extractPoemFingerprint(content);
      const dupCheck = isTeacher
        ? checkAgainstFingerprints(content, fingerprints, poems)
        : {
            duplicateStatus: 'unik' as DuplicateStatus,
            similarityScore: 0,
            matchedPoemId: '',
            matchedTitle: '',
            matchedAuthorName: '',
          };

      const safeAuthorRole: ParticipantRole =
        isTeacher && input.authorRole === 'guru' ? 'guru' : 'siswa';

      const payload: PoemSubmission = {
        poemId,
        authorUid: user.uid,
        authorName,
        authorRole: safeAuthorRole,
        classOrSubject,
        rosterId: (input.rosterId || '').slice(0, BLUEPRINT_LIMITS.idMaxLength),
        title,
        theme,
        content,
        authorNote,
        wordCount: fp.wordCount,
        lineCount: fp.lineCount,
        normalizedHash: fp.normalizedHash,
        duplicateStatus: dupCheck.duplicateStatus,
        similarityScore: dupCheck.similarityScore,
        matchedPoemId: dupCheck.matchedPoemId.slice(0, BLUEPRINT_LIMITS.idMaxLength),
        matchedTitle: dupCheck.matchedTitle.slice(0, BLUEPRINT_LIMITS.titleMax),
        matchedAuthorName: dupCheck.matchedAuthorName.slice(0, BLUEPRINT_LIMITS.displayNameMax),
        reviewStatus: 'menunggu',
        curationStatus: 'masuk',
        rubricDiksi: 0,
        rubricTema: 0,
        rubricKeaslian: 0,
        rubricIrama: 0,
        totalScore: 0,
        teacherFeedback: '',
        gradedByUid: '',
        gradedByName: '',
        anthologySection: '',
        anthologyOrder: 0,
      };

      const batch = writeBatch(db);
      batch.set(doc(db, 'poems', poemId), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'poem_fingerprints', poemId), {
        poemId,
        schoolCode: 'SMPN1SUKOWONO',
        authorUid: user.uid,
        normalizedHash: fp.normalizedHash,
        lineHashes: fp.lineHashes,
        shingleHashes: fp.shingleHashes,
        createdAt: serverTimestamp(),
      });

      try {
        await batch.commit();
        const savedPayload: PoemSubmission = {
          ...payload,
          createdAt: Timestamp.now(),
          updatedAt: Timestamp.now(),
        };
        setPoems((prev) => sortPoemsList([savedPayload, ...prev.filter((p) => p.poemId !== poemId)]));
        return savedPayload;
      } catch (err) {
        if (isQuotaExceededError(err)) {
          throw new Error(
            'Kuota harian gratis database sedang penuh. Kuota akan otomatis terisi ulang pukul 15.00 WIB (00.00 waktu Pasifik) atau admin dapat meningkatkan kuota di Firebase Console.'
          );
        }
        handleFirestoreError(err, OperationType.WRITE, `poems/${poemId}`);
      }
    },
    [user, fingerprints, poems, isTeacher]
  );

  const updateOwnPoem = useCallback(
    async (poemId: string, input: SubmitPoemInput) => {
      if (!user) throw new Error('Silakan masuk terlebih dahulu.');

      const title = input.title.trim().slice(0, BLUEPRINT_LIMITS.titleMax);
      const content = input.content.trim().slice(0, BLUEPRINT_LIMITS.contentMax);
      const authorName = input.authorName.trim().slice(0, BLUEPRINT_LIMITS.displayNameMax);
      const classOrSubject = input.classOrSubject.trim().slice(0, BLUEPRINT_LIMITS.classOrSubjectMax);
      const theme = input.theme.trim().slice(0, BLUEPRINT_LIMITS.themeMax);
      const authorNote = input.authorNote.trim().slice(0, BLUEPRINT_LIMITS.authorNoteMax);

      const fp = extractPoemFingerprint(content);
      const dupCheck = isTeacher
        ? checkAgainstFingerprints(content, fingerprints, poems, poemId)
        : {
            duplicateStatus: 'unik' as DuplicateStatus,
            similarityScore: 0,
            matchedPoemId: '',
            matchedTitle: '',
            matchedAuthorName: '',
          };

      const batch = writeBatch(db);
      batch.update(doc(db, 'poems', poemId), {
        authorName,
        classOrSubject,
        rosterId: (input.rosterId || '').slice(0, BLUEPRINT_LIMITS.idMaxLength),
        title,
        theme,
        content,
        authorNote,
        wordCount: fp.wordCount,
        lineCount: fp.lineCount,
        normalizedHash: fp.normalizedHash,
        duplicateStatus: dupCheck.duplicateStatus,
        similarityScore: dupCheck.similarityScore,
        matchedPoemId: dupCheck.matchedPoemId.slice(0, BLUEPRINT_LIMITS.idMaxLength),
        matchedTitle: dupCheck.matchedTitle.slice(0, BLUEPRINT_LIMITS.titleMax),
        matchedAuthorName: dupCheck.matchedAuthorName.slice(0, BLUEPRINT_LIMITS.displayNameMax),
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'poem_fingerprints', poemId), {
        normalizedHash: fp.normalizedHash,
        lineHashes: fp.lineHashes,
        shingleHashes: fp.shingleHashes,
      });

      try {
        await batch.commit();
        setPoems((prev) =>
          prev.map((p) =>
            p.poemId === poemId
              ? {
                  ...p,
                  authorName,
                  classOrSubject,
                  title,
                  theme,
                  content,
                  authorNote,
                  wordCount: fp.wordCount,
                  lineCount: fp.lineCount,
                  normalizedHash: fp.normalizedHash,
                  duplicateStatus: dupCheck.duplicateStatus,
                  similarityScore: dupCheck.similarityScore,
                  matchedPoemId: dupCheck.matchedPoemId,
                  matchedTitle: dupCheck.matchedTitle,
                  matchedAuthorName: dupCheck.matchedAuthorName,
                }
              : p
          )
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `poems/${poemId}`);
      }
    },
    [user, fingerprints, poems, isTeacher]
  );

  const linkPoemToRoster = useCallback(
    async (
      poemId: string,
      data: {
        rosterId: string;
        authorName: string;
        classOrSubject: string;
        authorRole: ParticipantRole;
      }
    ) => {
      const cleanRosterId = data.rosterId.trim().slice(0, BLUEPRINT_LIMITS.idMaxLength);
      const cleanAuthorName = data.authorName.trim().slice(0, BLUEPRINT_LIMITS.displayNameMax);
      const cleanClass = data.classOrSubject.trim().slice(0, BLUEPRINT_LIMITS.classOrSubjectMax);
      if (cleanAuthorName.length < BLUEPRINT_LIMITS.displayNameMin) {
        throw new Error('Nama penulis minimal 2 karakter.');
      }
      if (!cleanClass) {
        throw new Error('Kelas atau mata pelajaran wajib diisi.');
      }
      try {
        await updateDoc(doc(db, 'poems', poemId), {
          rosterId: cleanRosterId,
          authorName: cleanAuthorName,
          classOrSubject: cleanClass,
          authorRole: data.authorRole,
          updatedAt: serverTimestamp(),
        });
        setPoems((prev) =>
          prev.map((p) =>
            p.poemId === poemId
              ? {
                  ...p,
                  rosterId: cleanRosterId,
                  authorName: cleanAuthorName,
                  classOrSubject: cleanClass,
                  authorRole: data.authorRole,
                }
              : p
          )
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `poems/${poemId}`);
      }
    },
    []
  );

  const deletePoem = useCallback(async (poemId: string) => {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'poems', poemId));
    batch.delete(doc(db, 'poem_fingerprints', poemId));
    try {
      await batch.commit();
      setPoems((prev) => prev.filter((p) => p.poemId !== poemId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `poems/${poemId}`);
    }
  }, []);

  const gradePoem = useCallback(
    async (input: GradePoemInput) => {
      if (!user || !profile) throw new Error('Anda belum masuk.');
      const diksi = Math.max(0, Math.min(25, Math.round(input.rubricDiksi)));
      const tema = Math.max(0, Math.min(25, Math.round(input.rubricTema)));
      const keaslian = Math.max(0, Math.min(25, Math.round(input.rubricKeaslian)));
      const irama = Math.max(0, Math.min(25, Math.round(input.rubricIrama)));
      const totalScore = diksi + tema + keaslian + irama;
      const teacherFeedback = input.teacherFeedback.trim().slice(0, BLUEPRINT_LIMITS.teacherFeedbackMax);
      const gradedByName = profile.displayName.slice(0, BLUEPRINT_LIMITS.displayNameMax);

      const updatePayload: Record<string, unknown> = {
        reviewStatus: input.reviewStatus,
        rubricDiksi: diksi,
        rubricTema: tema,
        rubricKeaslian: keaslian,
        rubricIrama: irama,
        totalScore,
        teacherFeedback,
        gradedByUid: user.uid,
        gradedByName,
        updatedAt: serverTimestamp(),
      };

      if (input.duplicateStatus) {
        updatePayload.duplicateStatus = input.duplicateStatus;
      }

      try {
        await updateDoc(doc(db, 'poems', input.poemId), updatePayload);
        setPoems((prev) =>
          prev.map((p) =>
            p.poemId === input.poemId
              ? {
                  ...p,
                  reviewStatus: input.reviewStatus,
                  rubricDiksi: diksi,
                  rubricTema: tema,
                  rubricKeaslian: keaslian,
                  rubricIrama: irama,
                  totalScore,
                  teacherFeedback,
                  gradedByUid: user.uid,
                  gradedByName,
                  duplicateStatus: input.duplicateStatus ?? p.duplicateStatus,
                }
              : p
          )
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `poems/${input.poemId}`);
      }
    },
    [user, profile]
  );

  const curatePoem = useCallback(async (input: CuratePoemInput) => {
    const anthologySection = input.anthologySection.trim().slice(0, BLUEPRINT_LIMITS.anthologySectionMax);
    const anthologyOrder = Math.max(0, Math.min(10000, Math.round(input.anthologyOrder)));
    try {
      await updateDoc(doc(db, 'poems', input.poemId), {
        curationStatus: input.curationStatus,
        anthologySection,
        anthologyOrder,
        updatedAt: serverTimestamp(),
      });
      setPoems((prev) =>
        prev.map((p) =>
          p.poemId === input.poemId
            ? {
                ...p,
                curationStatus: input.curationStatus,
                anthologySection,
                anthologyOrder,
              }
            : p
        )
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `poems/${input.poemId}`);
    }
  }, []);

  const updateDuplicateFlag = useCallback(
    async (poemId: string, status: DuplicateStatus) => {
      try {
        await updateDoc(doc(db, 'poems', poemId), {
          duplicateStatus: status,
          updatedAt: serverTimestamp(),
        });
        setPoems((prev) =>
          prev.map((p) => (p.poemId === poemId ? { ...p, duplicateStatus: status } : p))
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `poems/${poemId}`);
      }
    },
    []
  );

  const addRosterMember = useCallback(
    async (input: RosterInput) => {
      if (!user) throw new Error('Anda belum masuk.');
      const rosterId = makeCleanId(input.participantRole);
      const memberDoc: RosterMember = {
        rosterId,
        fullName: input.fullName.trim().slice(0, BLUEPRINT_LIMITS.displayNameMax),
        participantRole: input.participantRole,
        classOrSubject: input.classOrSubject.trim().slice(0, BLUEPRINT_LIMITS.classOrSubjectMax),
        nipOrNis: input.nipOrNis.trim().slice(0, BLUEPRINT_LIMITS.nipOrNisMax),
        createdBy: user.uid,
      };
      try {
        await setDoc(doc(db, 'roster', rosterId), {
          ...memberDoc,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setRoster((prev) => sortRosterList([...prev, memberDoc]));
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `roster/${rosterId}`);
      }
    },
    [user]
  );

  const importRosterBatch = useCallback(
    async (items: RosterInput[]): Promise<number> => {
      if (!user) throw new Error('Anda belum masuk.');
      const validItems = items
        .filter((item) => item.fullName.trim().length >= 2 && item.classOrSubject.trim().length >= 1)
        .slice(0, 2000);
      if (validItems.length === 0) return 0;

      const chunkSize = 400;
      const inserted: RosterMember[] = [];
      try {
        for (let offset = 0; offset < validItems.length; offset += chunkSize) {
          const slice = validItems.slice(offset, offset + chunkSize);
          const batch = writeBatch(db);
          slice.forEach((item, idx) => {
            const rosterId = makeCleanId(`${item.participantRole}-${offset + idx}`);
            const memberDoc: RosterMember = {
              rosterId,
              fullName: item.fullName.trim().slice(0, BLUEPRINT_LIMITS.displayNameMax),
              participantRole: item.participantRole,
              classOrSubject: item.classOrSubject.trim().slice(0, BLUEPRINT_LIMITS.classOrSubjectMax),
              nipOrNis: item.nipOrNis.trim().slice(0, BLUEPRINT_LIMITS.nipOrNisMax),
              createdBy: user.uid,
            };
            inserted.push(memberDoc);
            batch.set(doc(db, 'roster', rosterId), {
              ...memberDoc,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          });
          await batch.commit();
        }
        setRoster((prev) => sortRosterList([...prev, ...inserted]));
        return validItems.length;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'roster');
      }
    },
    [user]
  );

  const deleteRosterMember = useCallback(async (rosterId: string) => {
    try {
      await deleteDoc(doc(db, 'roster', rosterId));
      setRoster((prev) => prev.filter((r) => r.rosterId !== rosterId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `roster/${rosterId}`);
    }
  }, []);

  const updateUserRole = useCallback(async (uid: string, role: UserRole) => {
    try {
      await updateDoc(doc(db, 'users', uid), {
        role,
        updatedAt: serverTimestamp(),
      });
      setUsersList((prev) => prev.map((u) => (u.uid === uid ? { ...u, role } : u)));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
    }
  }, []);

  const updateUserProfileByAdmin = useCallback(
    async (
      uid: string,
      updates: { role?: UserRole; classOrSubject?: string; displayName?: string }
    ) => {
      const payload: Record<string, unknown> = {
        updatedAt: serverTimestamp(),
      };
      const localUpdates: Partial<UserProfile> = {};

      if (updates.role !== undefined) {
        payload.role = updates.role;
        localUpdates.role = updates.role;
      }
      if (updates.classOrSubject !== undefined) {
        const cleanClass = updates.classOrSubject.trim().slice(0, BLUEPRINT_LIMITS.classOrSubjectMax);
        payload.classOrSubject = cleanClass;
        localUpdates.classOrSubject = cleanClass;
      }
      if (updates.displayName !== undefined) {
        const cleanName = updates.displayName.trim().slice(0, BLUEPRINT_LIMITS.displayNameMax);
        if (cleanName.length >= BLUEPRINT_LIMITS.displayNameMin) {
          payload.displayName = cleanName;
          localUpdates.displayName = cleanName;
        }
      }
      try {
        await updateDoc(doc(db, 'users', uid), payload);
        setUsersList((prev) =>
          prev.map((u) => (u.uid === uid ? { ...u, ...localUpdates } : u))
        );
        if (user?.uid === uid) {
          setProfile((prev) => (prev ? { ...prev, ...localUpdates } : prev));
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
      }
    },
    [user?.uid]
  );

  const batchActivateTeachers = useCallback(async (uids: string[]): Promise<number> => {
    if (uids.length === 0) return 0;
    const uidSet = new Set(uids);
    const chunkSize = 400;
    try {
      for (let offset = 0; offset < uids.length; offset += chunkSize) {
        const slice = uids.slice(offset, offset + chunkSize);
        const batch = writeBatch(db);
        slice.forEach((uid) => {
          batch.update(doc(db, 'users', uid), {
            role: 'guru',
            updatedAt: serverTimestamp(),
          });
        });
        await batch.commit();
      }
      setUsersList((prev) =>
        prev.map((u) => (uidSet.has(u.uid) ? { ...u, role: 'guru' } : u))
      );
      return uids.length;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'users');
    }
  }, []);

  const saveAnthologySettings = useCallback(
    async (settings: Omit<AnthologySettings, 'editionId' | 'updatedBy' | 'updatedAt'>) => {
      if (!user) throw new Error('Anda belum masuk.');
      const nextSettings: AnthologySettings = {
        editionId: DEFAULT_EDITION_ID,
        bookTitle: settings.bookTitle.trim().slice(0, BLUEPRINT_LIMITS.bookTitleMax),
        subtitle: settings.subtitle.trim().slice(0, BLUEPRINT_LIMITS.subtitleMax),
        academicYear: settings.academicYear.trim().slice(0, BLUEPRINT_LIMITS.academicYearMax),
        publisherName: settings.publisherName.trim().slice(0, BLUEPRINT_LIMITS.publisherNameMax),
        forewordTitle: settings.forewordTitle.trim().slice(0, BLUEPRINT_LIMITS.forewordTitleMax),
        forewordText: settings.forewordText.trim().slice(0, BLUEPRINT_LIMITS.forewordTextMax),
        forewordAuthor: settings.forewordAuthor.trim().slice(0, BLUEPRINT_LIMITS.forewordAuthorMax),
        submissionDeadline: settings.submissionDeadline.trim().slice(0, BLUEPRINT_LIMITS.deadlineMax),
        updatedBy: user.uid,
      };
      try {
        await setDoc(doc(db, 'anthology_settings', DEFAULT_EDITION_ID), {
          ...nextSettings,
          updatedAt: serverTimestamp(),
        });
        setAnthologySettings(nextSettings);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `anthology_settings/${DEFAULT_EDITION_ID}`);
      }
    },
    [user]
  );

  const runFullDuplicateScan = useCallback(async (): Promise<number> => {
    if (!isTeacher || poems.length < 2) return 0;

    const allFingerprints: PoemFingerprint[] = poems.map((p) => {
      const fp = extractPoemFingerprint(p.content);
      return {
        poemId: p.poemId,
        schoolCode: 'SMPN1SUKOWONO',
        authorUid: p.authorUid,
        normalizedHash: fp.normalizedHash,
        lineHashes: fp.lineHashes,
        shingleHashes: fp.shingleHashes,
      };
    });

    const updates: {
      poemId: string;
      duplicateStatus: DuplicateStatus;
      similarityScore: number;
      matchedPoemId: string;
      matchedTitle: string;
      matchedAuthorName: string;
    }[] = [];

    for (const poem of poems) {
      const res = checkAgainstFingerprints(poem.content, allFingerprints, poems, poem.poemId);
      if (
        res.duplicateStatus !== poem.duplicateStatus ||
        res.similarityScore !== poem.similarityScore ||
        res.matchedPoemId !== poem.matchedPoemId
      ) {
        updates.push({
          poemId: poem.poemId,
          duplicateStatus: res.duplicateStatus,
          similarityScore: res.similarityScore,
          matchedPoemId: res.matchedPoemId,
          matchedTitle: res.matchedTitle,
          matchedAuthorName: res.matchedAuthorName,
        });
      }
    }

    if (updates.length > 0) {
      const chunkSize = 400;
      try {
        for (let offset = 0; offset < updates.length; offset += chunkSize) {
          const slice = updates.slice(offset, offset + chunkSize);
          const batch = writeBatch(db);
          for (const upd of slice) {
            batch.update(doc(db, 'poems', upd.poemId), {
              duplicateStatus: upd.duplicateStatus,
              similarityScore: upd.similarityScore,
              matchedPoemId: upd.matchedPoemId,
              matchedTitle: upd.matchedTitle,
              matchedAuthorName: upd.matchedAuthorName,
              updatedAt: serverTimestamp(),
            });
          }
          await batch.commit();
        }
        const updateMap = new Map(updates.map((u) => [u.poemId, u]));
        setPoems((prev) =>
          prev.map((p) => {
            const u = updateMap.get(p.poemId);
            return u ? { ...p, ...u } : p;
          })
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, 'poems');
      }
    }
    return updates.length;
  }, [isTeacher, poems]);

  const seedSampleSchoolData = useCallback(async () => {
    if (!user || !isAdmin) throw new Error('Hanya Admin yang dapat memuat data contoh.');
    const batch = writeBatch(db);

    const nextSettings: AnthologySettings = {
      ...DEFAULT_ANTHOLOGY_SETTINGS,
      updatedBy: user.uid,
    };
    batch.set(doc(db, 'anthology_settings', DEFAULT_EDITION_ID), {
      ...nextSettings,
      updatedAt: serverTimestamp(),
    });

    const seededRoster: RosterMember[] = [];
    for (const member of SAMPLE_ROSTER) {
      const m: RosterMember = { ...member, createdBy: user.uid };
      seededRoster.push(m);
      batch.set(doc(db, 'roster', member.rosterId), {
        ...m,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const tempFingerprints: PoemFingerprint[] = [];
    const tempPoems: PoemSubmission[] = [];

    for (const sample of SAMPLE_POEMS) {
      const fp = extractPoemFingerprint(sample.content);
      const dupCheck = checkAgainstFingerprints(sample.content, tempFingerprints, tempPoems);

      const poemDoc: PoemSubmission = {
        poemId: sample.poemId,
        authorUid: user.uid,
        authorName: sample.authorName,
        authorRole: sample.authorRole,
        classOrSubject: sample.classOrSubject,
        rosterId: sample.rosterId,
        title: sample.title,
        theme: sample.theme,
        content: sample.content,
        authorNote: sample.authorNote,
        wordCount: fp.wordCount,
        lineCount: fp.lineCount,
        normalizedHash: fp.normalizedHash,
        duplicateStatus: dupCheck.duplicateStatus,
        similarityScore: dupCheck.similarityScore,
        matchedPoemId: dupCheck.matchedPoemId,
        matchedTitle: dupCheck.matchedTitle,
        matchedAuthorName: dupCheck.matchedAuthorName,
        reviewStatus: sample.reviewStatus,
        curationStatus: sample.curationStatus,
        rubricDiksi: sample.rubricDiksi,
        rubricTema: sample.rubricTema,
        rubricKeaslian: sample.rubricKeaslian,
        rubricIrama: sample.rubricIrama,
        totalScore:
          sample.rubricDiksi + sample.rubricTema + sample.rubricKeaslian + sample.rubricIrama,
        teacherFeedback: sample.teacherFeedback,
        gradedByUid: sample.reviewStatus === 'menunggu' ? '' : user.uid,
        gradedByName: sample.reviewStatus === 'menunggu' ? '' : (profile?.displayName || 'Admin Kurator'),
        anthologySection: sample.anthologySection,
        anthologyOrder: sample.anthologyOrder,
      };

      const fpDoc: PoemFingerprint = {
        poemId: sample.poemId,
        schoolCode: 'SMPN1SUKOWONO',
        authorUid: user.uid,
        normalizedHash: fp.normalizedHash,
        lineHashes: fp.lineHashes,
        shingleHashes: fp.shingleHashes,
      };

      tempPoems.push(poemDoc);
      tempFingerprints.push(fpDoc);

      batch.set(doc(db, 'poems', sample.poemId), {
        ...poemDoc,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'poem_fingerprints', sample.poemId), {
        ...fpDoc,
        createdAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
      setAnthologySettings(nextSettings);
      setRoster((prev) => sortRosterList([...prev, ...seededRoster]));
      setPoems((prev) => sortPoemsList([...tempPoems, ...prev]));
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'sample_seed');
    }
  }, [user, isAdmin, profile?.displayName]);

  const value: PoetryContextValue = {
    authReady,
    user,
    profile,
    loadingData,
    refreshing,
    authError,
    isAdmin,
    isTeacher,
    poems,
    selectedAnthologyPoems,
    fingerprints,
    roster,
    rosterCompliance,
    usersList,
    anthologySettings,
    signInWithGoogle,
    logout,
    refreshData,
    ensureRosterLoaded,
    ensureUsersLoaded,
    ensureAnthologyLoaded,
    updateOwnProfile,
    submitPoem,
    updateOwnPoem,
    linkPoemToRoster,
    deletePoem,
    gradePoem,
    curatePoem,
    updateDuplicateFlag,
    addRosterMember,
    importRosterBatch,
    deleteRosterMember,
    updateUserRole,
    updateUserProfileByAdmin,
    batchActivateTeachers,
    saveAnthologySettings,
    seedSampleSchoolData,
    runFullDuplicateScan,
  };

  return <PoetryContext.Provider value={value}>{children}</PoetryContext.Provider>;
}

export function usePoetry(): PoetryContextValue {
  const ctx = useContext(PoetryContext);
  if (!ctx) throw new Error('usePoetry must be used within PoetryProvider');
  return ctx;
}
