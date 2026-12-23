import { useParams, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { loadSGKData } from "@/data/loader";
import { type SGKUnit } from "@/data/types";
import PageShell from "@/components/PageShell";
import PageBack from "@/components/PageBack";
import { LoadingPage, LostPage } from "./learnParts";

/** Bài ghi một đoạn dài: xuống dòng trước mỗi nhãn «Cấu trúc:», «Ví dụ:»… cho dễ đọc. */
const splitLabels = (notes: string) =>
  notes.includes("\n") ? notes : notes.replace(/([.?!)])\s+(?=\p{Lu}[^.?!:]{1,45}:\s)/gu, "$1\n");

/** In đậm nhãn đầu dòng. */
const withLabel = (line: string) => {
  const m = /^([^.?!:"]{2,60}:)(\s.+)$/.exec(line);
  return m ? <><b>{m[1]}</b>{m[2]}</> : line;
};

const GrammarPage = () => {
  const { gradeId, unitKey } = useParams();
  const navigate = useNavigate();
  const grade = Number(gradeId);
  const [unit, setUnit] = useState<SGKUnit | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadSGKData(grade).then(data => setUnit(data.units[unitKey!] || null)).catch(() => { /* báo «Không tìm thấy bài học» */ }).finally(() => setLoading(false));
  }, [grade, unitKey]);

  if (loading) return <LoadingPage />;
  if (!unit) return <LostPage title="Không tìm thấy bài học" />;

  const parseNotes = (notes: string) => {
    // Split by newline sections for detailed grammar notes
    const lines = notes.split("\n").filter(l => l.trim());
    const sections: { heading: string | null; body: string }[] = [];
    let currentBody: string[] = [];
    let currentHeading: string | null = null;

    for (const line of lines) {
      const trimmed = line.trim();
      // Detect section headings (numbered sections like "1.", "2.", or ALL CAPS, or lines ending with ":")
      const isHeading = /^(\d+\.\s+[A-Z])/.test(trimmed) ||
        (trimmed === trimmed.toUpperCase() && trimmed.length > 3 && trimmed.length < 80) ||
        (/^[a-z]\)/.test(trimmed) && trimmed.length < 60);

      if (isHeading && currentBody.length > 0) {
        sections.push({ heading: currentHeading, body: currentBody.join("\n") });
        currentBody = [];
        currentHeading = trimmed;
      } else if (isHeading) {
        currentHeading = trimmed;
      } else {
        currentBody.push(trimmed);
      }
    }
    if (currentBody.length > 0 || currentHeading) {
      sections.push({ heading: currentHeading, body: currentBody.join("\n") });
    }

    // Fallback for old-style single-line notes
    if (sections.length === 0) {
      const parts = notes.split(". ").filter(Boolean);
      return parts.map(p => {
        const colonIdx = p.indexOf(":");
        if (colonIdx > 0 && colonIdx < 40 && p.substring(0, colonIdx).split(" ").length <= 8) {
          return { heading: p.substring(0, colonIdx), body: p.substring(colonIdx + 1).trim() };
        }
        return { heading: null, body: p };
      });
    }
    return sections;
  };

  const notes = parseNotes(splitLabels(unit.grammar_notes));

  return (
    <PageShell withNavbar={false}>
      <main className="lp">
        <PageBack className="self-start" />
        <p className="nx-lead" style={{ margin: "14px 0 6px" }}>Unit {unitKey} · {unit.title}</p>
        <h1 className="nx-title">Ngữ pháp</h1>
        <ul className="lp-points">
          {unit.grammar.map((g, i) => <li key={i}>{g}</li>)}
        </ul>

        <div className="lp-sheet lp-read nx-light">
          {notes.map((n, i) => (
            <section key={i}>
              {n.heading && <h2>{n.heading}</h2>}
              {n.body.split("\n").map((line, j) => {
                const trimmed = line.trim();
                if (!trimmed) return null;
                // Highlight examples (lines starting with - or Ví dụ or Ex:)
                const isExample = /^[-–•]/.test(trimmed) || /^(Ví dụ|Ex|E\.g)/i.test(trimmed);
                // Highlight formulas (lines with + or →)
                const isFormula = /^(S\s*\+|If\s*\+|\(\+\)|\(-\)|\(\?\))/.test(trimmed);
                return <p key={j} className={isFormula ? "rule" : isExample ? "eg" : undefined}>{withLabel(trimmed)}</p>;
              })}
            </section>
          ))}
        </div>

        <div className="lp-center" style={{ marginTop: 30 }}>
          <button type="button" className="go" onClick={() => navigate(`/grade/${gradeId}/exercises/${unitKey}`)}>Làm {unit.exercises.length} câu bài tập</button>
        </div>
      </main>
    </PageShell>
  );
};

export default GrammarPage;
