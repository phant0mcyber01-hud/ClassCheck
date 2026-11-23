import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import type { Profile, School } from "./types";

interface AuthState {
  loading: boolean;
  session: Session | null;
  profile: Profile | null;
  school: School | null;
  reloadSchool: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [school, setSchool] = useState<School | null>(null);

  async function loadProfile(s: Session | null) {
    if (!s) {
      setProfile(null);
      setSchool(null);
      setLoading(false);
      return;
    }
    try {
      const { data: p } = await supabase.from("users").select("*").eq("id", s.user.id).maybeSingle();
      setProfile(p as Profile | null);
      if (p?.school_id) {
        const { data: sc } = await supabase.from("schools").select("*").eq("id", p.school_id).maybeSingle();
        setSchool(sc as School | null);
      } else {
        setSchool(null);
      }
    } catch {
      setProfile(null);
      setSchool(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      loadProfile(data.session);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === "SIGNED_IN" || event === "SIGNED_OUT") {
        setLoading(true);
        loadProfile(s);
      }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const value: AuthState = {
    loading,
    session,
    profile,
    school,
    reloadSchool: async () => {
      if (!profile?.school_id) return;
      const { data } = await supabase.from("schools").select("*").eq("id", profile.school_id).maybeSingle();
      setSchool(data as School | null);
    },
    signOut: async () => {
      try {
        sessionStorage.removeItem("classcheck_pending_login_errors");
      } catch {
        // ignore storage errors
      }
      await supabase.auth.signOut();
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth outside AuthProvider");
  return ctx;
}
