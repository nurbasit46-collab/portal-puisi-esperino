import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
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
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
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
  updateOwnProfile: (data: { displayName: string; classOrSubject: string; nipOrNis: string }) => Promise<void>;
  submitPoem: (input: SubmitPoemInput) => Promise<PoemSubmission>;
  updateOwnPoem: (poemId: string, input: SubmitPoemInput) => Promise<void>;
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
  return `${name.toLowerCase().replace(/\s+/g, ' ').trim()}::${classOrSubject
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()}`;
}

export function PoetryProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [asyncError, setAsyncError] = useState<Error | null>(null);

  const [poems, setPoems] = useState<PoemSubmission[]>([]);
  const [selectedAnthologyPoems, setSelectedAnthologyPoems] = useState<PoemSubmission[]>([]);
  const [fingerprints, setFingerprints] = useState<PoemFingerprint[]>([]);
  const [roster, setRoster] = useState<RosterMember[]>([]);
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [anthologySettings, setAnthologySettings] = useState<AnthologySettings | null>(null);

  if (asyncError) {
    throw asyncError;
  }

  const isBootstrappedAdmin =
    Boolean(user?.emailVerified) && user?.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;
  const isAdmin = isBootstrappedAdmin || profile?.role === 'admin';
  const isTeacher = isAdmin || profile?.role === 'guru';

  // Ensure user profile exists on sign-in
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
      const createdSnap = await getDoc(ref);
      if (createdSnap.exists()) {
        setProfile(createdSnap.data() as UserProfile);
      }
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
      if (firebaseUser) {
        setLoadingData(true);
        await ensureUserProfile(firebaseUser);
      } else {
        setProfile(null);
        setPoems([]);
        setSelectedAnthologyPoems([]);
        setFingerprints([]);
        setRoster([]);
        setUsersList([]);
        setAnthologySettings(null);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [ensureUserProfile]);

  // Subscribe to own user profile changes
  useEffect(() => {
    if (!authReady || !user) return;
    const unsub = onSnapshot(
      doc(db, 'users', user.uid),
      (snap) => {
        if (snap.exists()) {
          setProfile(snap.data() as UserProfile);
        }
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
        } catch (wrapped) {
          setAsyncError(wrapped as Error);
        }
      }
    );
    return unsub;
  }, [authReady, user]);

  // Subscribe to anthology settings
  useEffect(() => {
    if (!authReady || !user) return;
    const unsub = onSnapshot(
      doc(db, 'anthology_settings', DEFAULT_EDITION_ID),
      (snap) => {
        if (snap.exists()) {
          setAnthologySettings(snap.data() as AnthologySettings);
        } else {
          setAnthologySettings({
            ...DEFAULT_ANTHOLOGY_SETTINGS,
            updatedBy: user.uid,
          });
        }
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.GET, `anthology_settings/${DEFAULT_EDITION_ID}`);
        } catch (wrapped) {
          setAsyncError(wrapped as Error);
        }
      }
    );
    return unsub;
  }, [authReady, user]);

  // Subscribe to poem_fingerprints for automatic duplicate pre-checks
  useEffect(() => {
    if (!authReady || !user) return;
    const fpQuery = query(
      collection(db, 'poem_fingerprints'),
      where('schoolCode', '==', 'SMPN1SUKOWONO'),
      limit(2000)
    );
    const unsub = onSnapshot(
      fpQuery,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as PoemFingerprint);
        setFingerprints(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'poem_fingerprints');
        } catch (wrapped) {
          setAsyncError(wrapped as Error);
        }
      }
    );
    return unsub;
  }, [authReady, user]);

  // Subscribe to poems based on verified role
  useEffect(() => {
    if (!authReady || !user || !profile) return;

    const roleIsPrivileged = isBootstrappedAdmin || profile.role === 'admin' || profile.role === 'guru';

    const poemsQuery = roleIsPrivileged
      ? query(collection(db, 'poems'), limit(2000))
      : query(collection(db, 'poems'), where('authorUid', '==', user.uid), limit(200));

    const unsubPoems = onSnapshot(
      poemsQuery,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as PoemSubmission);
        list.sort((a, b) => {
          const tA = a.createdAt && 'seconds' in a.createdAt ? a.createdAt.seconds : 0;
          const tB = b.createdAt && 'seconds' in b.createdAt ? b.createdAt.seconds : 0;
          return tB - tA;
        });
        setPoems(list);
        setLoadingData(false);
      },
      (err) => {
        setLoadingData(false);
        try {
          handleFirestoreError(err, OperationType.LIST, 'poems');
        } catch (wrapped) {
          setAsyncError(wrapped as Error);
        }
      }
    );

    // Selected anthology poems readable by all signed-in school members
    const anthologyQuery = query(
      collection(db, 'poems'),
      where('curationStatus', '==', 'terpilih'),
      limit(500)
    );
    const unsubAnthology = onSnapshot(
      anthologyQuery,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as PoemSubmission);
        list.sort((a, b) => (a.anthologyOrder || 999) - (b.anthologyOrder || 999));
        setSelectedAnthologyPoems(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'poems');
        } catch (wrapped) {
          setAsyncError(wrapped as Error);
        }
      }
    );

    return () => {
      unsubPoems();
      unsubAnthology();
    };
  }, [authReady, user, profile, isBootstrappedAdmin]);

  // Subscribe to roster (for Admin & Guru)
  useEffect(() => {
    if (!authReady || !user || !profile) return;
    if (!isBootstrappedAdmin && profile.role !== 'admin' && profile.role !== 'guru') {
      setRoster([]);
      return;
    }

    const rosterQuery = query(collection(db, 'roster'), limit(2000));
    const unsub = onSnapshot(
      rosterQuery,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as RosterMember);
        list.sort((a, b) => {
          if (a.participantRole !== b.participantRole) {
            return a.participantRole === 'guru' ? -1 : 1;
          }
          if (a.classOrSubject !== b.classOrSubject) {
            return a.classOrSubject.localeCompare(b.classOrSubject);
          }
          return a.fullName.localeCompare(b.fullName);
        });
        setRoster(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'roster');
        } catch (wrapped) {
          setAsyncError(wrapped as Error);
        }
      }
    );
    return unsub;
  }, [authReady, user, profile, isBootstrappedAdmin]);

  // Subscribe to users list (for Admin role management)
  useEffect(() => {
    if (!authReady || !user || !profile) return;
    if (!isBootstrappedAdmin && profile.role !== 'admin') {
      setUsersList([]);
      return;
    }

    const usersQuery = query(collection(db, 'users'), limit(2000));
    const unsub = onSnapshot(
      usersQuery,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as UserProfile);
        list.sort((a, b) => a.displayName.localeCompare(b.displayName));
        setUsersList(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'users');
        } catch (wrapped) {
          setAsyncError(wrapped as Error);
        }
      }
    );
    return unsub;
  }, [authReady, user, profile, isBootstrappedAdmin]);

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
      if (cleanName.length < BLUEPRINT_LIMITS.displayNameMin) {
        throw new Error('Nama minimal 2 karakter.');
      }
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          displayName: cleanName,
          classOrSubject: data.classOrSubject.trim().slice(0, BLUEPRINT_LIMITS.classOrSubjectMax),
          nipOrNis: data.nipOrNis.trim().slice(0, BLUEPRINT_LIMITS.nipOrNisMax),
          updatedAt: serverTimestamp(),
        });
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

      if (!isTeacher) {
        const alreadyInState = poems.some((p) => p.authorUid === user.uid);
        if (alreadyInState) {
          throw new Error(
            'Anda sudah mengumpulkan 1 puisi. Setiap siswa hanya diperbolehkan mengirim 1 puisi. Gunakan menu Riwayat & Nilai jika ingin mengedit naskah Anda.'
          );
        }
        const existingSnap = await getDocs(
          query(collection(db, 'poems'), where('authorUid', '==', user.uid), limit(1))
        );
        if (!existingSnap.empty) {
          throw new Error(
            'Anda sudah mengumpulkan 1 puisi. Setiap siswa hanya diperbolehkan mengirim 1 puisi. Gunakan menu Riwayat & Nilai jika ingin mengedit naskah Anda.'
          );
        }
      }

      const poemId = isTeacher ? makeCleanId('poem') : `poem_${user.uid}`;
      const fp = extractPoemFingerprint(content);
      const dupCheck = checkAgainstFingerprints(content, fingerprints, poems);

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
        return payload;
      } catch (err) {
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
      const dupCheck = checkAgainstFingerprints(content, fingerprints, poems, poemId);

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
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `poems/${poemId}`);
      }
    },
    [user, fingerprints, poems]
  );

  const deletePoem = useCallback(async (poemId: string) => {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'poems', poemId));
    batch.delete(doc(db, 'poem_fingerprints', poemId));
    try {
      await batch.commit();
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

      const updatePayload: Record<string, unknown> = {
        reviewStatus: input.reviewStatus,
        rubricDiksi: diksi,
        rubricTema: tema,
        rubricKeaslian: keaslian,
        rubricIrama: irama,
        totalScore,
        teacherFeedback: input.teacherFeedback.trim().slice(0, BLUEPRINT_LIMITS.teacherFeedbackMax),
        gradedByUid: user.uid,
        gradedByName: profile.displayName.slice(0, BLUEPRINT_LIMITS.displayNameMax),
        updatedAt: serverTimestamp(),
      };

      if (input.duplicateStatus) {
        updatePayload.duplicateStatus = input.duplicateStatus;
      }

      try {
        await updateDoc(doc(db, 'poems', input.poemId), updatePayload);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `poems/${input.poemId}`);
      }
    },
    [user, profile]
  );

  const curatePoem = useCallback(async (input: CuratePoemInput) => {
    try {
      await updateDoc(doc(db, 'poems', input.poemId), {
        curationStatus: input.curationStatus,
        anthologySection: input.anthologySection.trim().slice(0, BLUEPRINT_LIMITS.anthologySectionMax),
        anthologyOrder: Math.max(0, Math.min(10000, Math.round(input.anthologyOrder))),
        updatedAt: serverTimestamp(),
      });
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
      try {
        await setDoc(doc(db, 'roster', rosterId), {
          rosterId,
          fullName: input.fullName.trim().slice(0, BLUEPRINT_LIMITS.displayNameMax),
          participantRole: input.participantRole,
          classOrSubject: input.classOrSubject.trim().slice(0, BLUEPRINT_LIMITS.classOrSubjectMax),
          nipOrNis: input.nipOrNis.trim().slice(0, BLUEPRINT_LIMITS.nipOrNisMax),
          createdBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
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
      try {
        for (let offset = 0; offset < validItems.length; offset += chunkSize) {
          const slice = validItems.slice(offset, offset + chunkSize);
          const batch = writeBatch(db);
          slice.forEach((item, idx) => {
            const rosterId = makeCleanId(`${item.participantRole}-${offset + idx}`);
            batch.set(doc(db, 'roster', rosterId), {
              rosterId,
              fullName: item.fullName.trim().slice(0, BLUEPRINT_LIMITS.displayNameMax),
              participantRole: item.participantRole,
              classOrSubject: item.classOrSubject.trim().slice(0, BLUEPRINT_LIMITS.classOrSubjectMax),
              nipOrNis: item.nipOrNis.trim().slice(0, BLUEPRINT_LIMITS.nipOrNisMax),
              createdBy: user.uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          });
          await batch.commit();
        }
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
      if (updates.role !== undefined) {
        payload.role = updates.role;
      }
      if (updates.classOrSubject !== undefined) {
        payload.classOrSubject = updates.classOrSubject
          .trim()
          .slice(0, BLUEPRINT_LIMITS.classOrSubjectMax);
      }
      if (updates.displayName !== undefined) {
        const cleanName = updates.displayName.trim().slice(0, BLUEPRINT_LIMITS.displayNameMax);
        if (cleanName.length >= BLUEPRINT_LIMITS.displayNameMin) {
          payload.displayName = cleanName;
        }
      }
      try {
        await updateDoc(doc(db, 'users', uid), payload);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
      }
    },
    []
  );

  const batchActivateTeachers = useCallback(async (uids: string[]): Promise<number> => {
    if (uids.length === 0) return 0;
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
      return uids.length;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'users');
    }
  }, []);

  const saveAnthologySettings = useCallback(
    async (settings: Omit<AnthologySettings, 'editionId' | 'updatedBy' | 'updatedAt'>) => {
      if (!user) throw new Error('Anda belum masuk.');
      try {
        await setDoc(doc(db, 'anthology_settings', DEFAULT_EDITION_ID), {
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
          updatedAt: serverTimestamp(),
        });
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

    const batch = writeBatch(db);
    let updatedCount = 0;

    for (const poem of poems) {
      const res = checkAgainstFingerprints(poem.content, allFingerprints, poems, poem.poemId);
      if (
        res.duplicateStatus !== poem.duplicateStatus ||
        res.similarityScore !== poem.similarityScore ||
        res.matchedPoemId !== poem.matchedPoemId
      ) {
        batch.update(doc(db, 'poems', poem.poemId), {
          duplicateStatus: res.duplicateStatus,
          similarityScore: res.similarityScore,
          matchedPoemId: res.matchedPoemId,
          matchedTitle: res.matchedTitle,
          matchedAuthorName: res.matchedAuthorName,
          updatedAt: serverTimestamp(),
        });
        updatedCount += 1;
      }
    }

    if (updatedCount > 0) {
      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, 'poems');
      }
    }
    return updatedCount;
  }, [isTeacher, poems]);

  const seedSampleSchoolData = useCallback(async () => {
    if (!user || !isAdmin) throw new Error('Hanya Admin yang dapat memuat data contoh.');
    const batch = writeBatch(db);

    batch.set(doc(db, 'anthology_settings', DEFAULT_EDITION_ID), {
      ...DEFAULT_ANTHOLOGY_SETTINGS,
      updatedBy: user.uid,
      updatedAt: serverTimestamp(),
    });

    for (const member of SAMPLE_ROSTER) {
      batch.set(doc(db, 'roster', member.rosterId), {
        ...member,
        createdBy: user.uid,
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
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'sample_seed');
    }
  }, [user, isAdmin, profile]);

  const value: PoetryContextValue = {
    authReady,
    user,
    profile,
    loadingData,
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
    updateOwnProfile,
    submitPoem,
    updateOwnPoem,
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
