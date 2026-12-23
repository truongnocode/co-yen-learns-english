import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import {
  browserLocalPersistence,
  getRedirectResult,
  onAuthStateChanged,
  setPersistence,
  signInAnonymously,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from "firebase/auth";
import { auth, googleProvider } from "@/lib/firebase";
import { getUserProfile, createUserProfile, setUserGrade, completeOnboarding as saveOnboarding, type UserProfile } from "@/lib/progress";
import { NoAnswerError, within } from "@/lib/within";

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  /** The profile could not be read: `profile` is null although the student may have one. */
  profileError: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  /** Saving rejects when the server does not answer in time. A save that gets through later still counts. */
  selectGrade: (grade: number) => Promise<void>;
  completeOnboarding: (data: { studentName: string; grade: number; phone: string }) => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
};

const readOrCreateProfile = async (u: User): Promise<UserProfile> =>
  await getUserProfile(u.uid) ?? await createUserProfile(u.uid, { displayName: u.displayName || "", photoURL: u.photoURL || "" });

/** A slow save can finish after the student signed out or changed account. */
const isCurrent = (u: User) => auth.currentUser?.uid === u.uid;

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileError, setProfileError] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const googleRedirectInFlight = useRef(false);

  const profileRequest = useRef(0);

  /**
   * Never rejects and stops waiting after SERVER_WAIT_MS, so no page waits forever. A profile that
   * arrives later is still used, unless a newer request or a change of account replaced this one.
   */
  const loadProfile = useCallback(async (u: User) => {
    const request = ++profileRequest.current;
    const show = (p: UserProfile | null) => {
      if (request !== profileRequest.current) return;
      setProfile(p);
      setProfileError(!p);
    };
    await within(readOrCreateProfile(u).then(show)).catch((err) => {
      console.warn("profile read failed:", err);
      show(null);
    });
  }, []);

  // One sign-up at a time: each call that starts before the first one is done would make another account.
  const guestSignIn = useRef<Promise<void> | null>(null);
  const signInGuest = useCallback(() => {
    guestSignIn.current ??= (async () => {
      try { await signInAnonymously(auth); } finally { guestSignIn.current = null; }
    })();
    return guestSignIn.current;
  }, []);

  useEffect(() => {
    let disposed = false;
    let unsub: (() => void) | undefined;
    const isAdminRoute = window.location.pathname.startsWith("/admin");

    const handleAuthState = async (u: User | null) => {
      if (!u) {
        if (googleRedirectInFlight.current) return;
        if (isAdminRoute) {
          setUser(null);
          setProfile(null);
          setLoading(false);
          return;
        }
        // Guest mode: any visitor without a Google session gets an anonymous Firebase
        // identity so progress, pet, etc. work device-locally without an explicit login.
        // The auth state listener will fire again once signInAnonymously completes.
        try {
          await signInGuest();
        } catch (err) {
          console.warn("anonymous sign-in failed:", err);
          setUser(null);
          setProfile(null);
          setLoading(false);
        }
        return;
      }
      if (disposed) return;
      setAuthError(null);
      setUser(u);
      await loadProfile(u);
      if (!disposed) setLoading(false);
    };

    (async () => {
      try {
        await setPersistence(auth, browserLocalPersistence);
        await getRedirectResult(auth);
      } catch (err) {
        setAuthError(firebaseErrorMessage(err));
        console.warn("getRedirectResult:", (err as { code?: string })?.code || err);
      }
      if (disposed) return;
      unsub = onAuthStateChanged(auth, handleAuthState);
    })();

    return () => {
      disposed = true;
      unsub?.();
    };
  }, [loadProfile, signInGuest]);

  // Back online: try again without making the open page wait.
  useEffect(() => {
    if (!user || !profileError) return;
    const retry = () => void loadProfile(user);
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [user, profileError, loadProfile]);

  /** The guest sign-in failed when the page opened. A success reaches `handleAuthState` as usual. */
  const retryGuest = useCallback(() => {
    if (loading || auth.currentUser || window.location.pathname.startsWith("/admin")) return;
    signInGuest().catch((err) => console.warn("anonymous sign-in failed:", err));
  }, [loading, signInGuest]);
  useEffect(() => {
    if (user || loading) return;
    window.addEventListener("online", retryGuest);
    return () => window.removeEventListener("online", retryGuest);
  }, [user, loading, retryGuest]);

  const signInWithGoogle = async () => {
    googleRedirectInFlight.current = true;
    setAuthError(null);
    try {
      await setPersistence(auth, browserLocalPersistence);
      const result = await signInWithPopup(auth, googleProvider);
      googleRedirectInFlight.current = false;
      setUser(result.user);
      await loadProfile(result.user);
      setLoading(false);
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (
        code === "auth/popup-blocked" ||
        code === "auth/operation-not-supported-in-this-environment"
      ) {
        await signInWithRedirect(auth, googleProvider);
        return;
      }
      googleRedirectInFlight.current = false;
      setAuthError(firebaseErrorMessage(err));
      throw err;
    }
  };

  const logout = async () => {
    await signOut(auth);
    profileRequest.current++;
    setProfile(null);
    setProfileError(false);
  };

  const selectGrade = async (grade: number) => {
    if (!user) { retryGuest(); throw new NoAnswerError(); }
    await within(setUserGrade(user.uid, grade).then(() => {
      if (isCurrent(user)) setProfile((prev) => prev ? { ...prev, grade } : null);
    }));
  };

  const completeOnboarding = async (data: { studentName: string; grade: number; phone: string }) => {
    if (!user) { retryGuest(); throw new NoAnswerError(); }
    const save = async () => {
      // Without a profile (it could not be read) make sure the document exists: saving only updates it.
      const current = profile ?? await readOrCreateProfile(user);
      await saveOnboarding(user.uid, data);
      if (!isCurrent(user)) return;
      profileRequest.current++;
      setProfile({ ...current, ...data });
      setProfileError(false);
    };
    await within(save());
  };

  const refreshProfile = async () => {
    if (user) await loadProfile(user);
  };

  return (
    <AuthContext.Provider value={{ user, profile, loading, profileError, authError, signInWithGoogle, logout, selectGrade, completeOnboarding, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
};

function firebaseErrorMessage(err: unknown): string {
  const code = (err as { code?: string })?.code;
  if (code === "auth/unauthorized-domain") {
    return "Domain hiện tại chưa được thêm vào Firebase Authentication > Authorized domains.";
  }
  if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
    return "Cửa sổ đăng nhập đã bị đóng trước khi hoàn tất.";
  }
  if (code === "auth/account-exists-with-different-credential") {
    return "Email này đã tồn tại với cách đăng nhập khác.";
  }
  return code ? `Lỗi đăng nhập Firebase: ${code}` : "Không hoàn tất được đăng nhập Google.";
}
