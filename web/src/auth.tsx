import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import type { Profile, School, SchoolBranch } from "./types";

interface AuthState {
  loading: boolean;
  session: Session | null;
  profile: Profile | null;
  school: School | null;
  branches: SchoolBranch[];
  reloadSchool: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [school, setSchool] = useState<School | null>(null);
  const [branches, setBranches] = useState<SchoolBranch[]>([]);

  const loadBranches = useCallback(async (sid: string | null) => {
    if (!sid) {
      setBranches([]);
      return;
    }
    const { data } = await supabase
      .from("school_branches")
      .select("*")
      .eq("school_id", sid)
      .order("created_at", { ascending: true });
    setBranches((data ?? []) as SchoolBranch[]);
  }, []);

  const loadProfile = useCallback(async (s: Session | null) => {
    if (!s) {
      setProfile(null);
      setSchool(null);
      setBranches([]);
      setLoading(false);
      return;
    }
    try {
      // Загружаем профиль и школу одним запросом без последовательного waterfall
      const { data: joined } = await supabase
        .from("users")
        .select("*, school:schools(*)")
        .eq("id", s.user.id)
        .maybeSingle();

      if (joined) {
        const { school: embeddedSchool, ...profileFields } = joined as Profile & {
          school?: School | School[] | null;
        };
        const resolvedSchool = Array.isArray(embeddedSchool)
          ? (embeddedSchool[0] ?? null)
          : (embeddedSchool ?? null);
        setProfile(profileFields);
        if (resolvedSchool) {
          setSchool(resolvedSchool);
          await loadBranches(resolvedSchool.id);
        } else if (profileFields.school_id) {
          const { data: sc } = await supabase
            .from("schools")
            .select("*")
            .eq("id", profileFields.school_id)
            .maybeSingle();
          setSchool(sc as School | null);
          await loadBranches(profileFields.school_id);
        } else {
          setSchool(null);
          setBranches([]);
        }
      } else {
        setProfile(null);
        setSchool(null);
        setBranches([]);
      }
    } catch {
      setProfile(null);
      setSchool(null);
      setBranches([]);
    } finally {
      setLoading(false);
    }
  }, [loadBranches]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      void loadProfile(data.session);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === "SIGNED_IN" || event === "SIGNED_OUT") {
        setLoading(true);
        void loadProfile(s);
      }
    });
    return () => sub.subscription.unsubscribe();
  }, [loadProfile]);

  const schoolId = profile?.school_id ?? null;

  const reloadSchool = useCallback(async () => {
    if (!schoolId) return;
    const [{ data }, _] = await Promise.all([
      supabase.from("schools").select("*").eq("id", schoolId).maybeSingle(),
      loadBranches(schoolId),
    ]);
    setSchool(data as School | null);
  }, [schoolId, loadBranches]);

  const signOut = useCallback(async () => {
    try {
      sessionStorage.removeItem("classcheck_pending_login_errors");
    } catch {
      // ignore storage errors
    }
    await supabase.auth.signOut();
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      loading,
      session,
      profile,
      school,
      branches,
      reloadSchool,
      signOut,
    }),
    [loading, session, profile, school, branches, reloadSchool, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth outside AuthProvider");
  return ctx;
}
