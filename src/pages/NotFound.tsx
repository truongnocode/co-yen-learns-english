import { Link, useLocation } from "react-router-dom";
import { useEffect } from "react";
import PageShell from "@/components/PageShell";
import { Bear } from "@/noel/ui";
import "./learn.css";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <PageShell withNavbar={false} scene="full">
      <main className="lp-lost">
        <Bear />
        <h1>Gấu không tìm thấy trang này</h1>
        <Link to="/" className="go">Về trang đầu</Link>
      </main>
    </PageShell>
  );
};

export default NotFound;
