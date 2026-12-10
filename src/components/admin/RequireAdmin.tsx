import { useEffect, useState, type ReactNode } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Link } from "react-router-dom";
import { isAdminEmail } from "@/lib/admin";
import { Emo, Waiting } from "@/noel/ui";

type AdminState = "checking" | "granted" | "denied";

export function RequireAdmin({ children }: { children: ReactNode }) {
  const { user, loading, authError, signInWithGoogle } = useAuth();
  const [state, setState] = useState<AdminState>("checking");

  useEffect(() => {
    if (loading) {
      setState("checking");
      return;
    }
    if (!user) {
      setState("denied");
      return;
    }

    let active = true;
    setState("checking");
    (async () => {
      try {
        const tokenResult = await user.getIdTokenResult(true);
        const email = typeof tokenResult.claims.email === "string" ? tokenResult.claims.email : user.email;
        if (active) setState(isAdminEmail(email) ? "granted" : "denied");
      } catch (err) {
        console.error("admin token check failed:", err);
        if (active) setState("denied");
      }
    })();

    return () => {
      active = false;
    };
  }, [user, loading]);

  if (loading || state === "checking") {
    return <div className="nx nx-page" data-scene="dim"><div className="scene" aria-hidden="true" /><div className="nx-body"><Waiting>Đang kiểm tra tài khoản của cô…</Waiting></div></div>;
  }

  if (state === "denied") {
    const needsGoogle = !user || user.isAnonymous;
    return (
      <div className="nx nx-page" data-scene="dim">
        <div className="scene" aria-hidden="true" />
        <main className="nx-body">
          <div className="nx-wait" style={{ minHeight: "100vh", color: "#fff" }}>
            <Emo name="bear" />
            <h1 className="nx-title">{needsGoogle ? "Khu của cô giáo" : "Tài khoản này chưa có quyền"}</h1>
            <p className="nx-lead" style={{ maxWidth: 420, color: "#E4E9FF" }}>
              {needsGoogle ? "Cô đăng nhập bằng tài khoản Google của cô để xem bài học sinh." : `${user.email ?? "Tài khoản hiện tại"} không phải tài khoản giáo viên. Cô chọn lại tài khoản khác nhé.`}
            </p>
            {authError && <p role="alert" className="mt-4 rounded-2xl bg-background px-4 py-3 text-destructive" style={{ maxWidth: 420 }}>{authError}</p>}
            <button type="button" className="go mt-6" onClick={() => signInWithGoogle().catch((err) => console.error("admin sign-in failed:", err))}>Đăng nhập bằng Google</button>
            <Link to="/" className="nx-back mt-4" style={{ color: "#E4E9FF" }}>Về trang học sinh</Link>
          </div>
        </main>
      </div>
    );
  }

  return <>{children}</>;
}
