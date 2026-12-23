/**
 * Admin: upload a PDF/DOCX → Worker extracts structured JSON → teacher previews
 * and saves to Firestore.
 */

import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Upload } from "lucide-react";
import { TeacherBar } from "@/components/admin/teacherUi";
import { useToast } from "@/hooks/use-toast";
import {
  importExam,
  importSgkUnit,
  saveImportResult,
} from "@/lib/api-client";
import type { Exam, ImportResult, SgkUnit } from "@/lib/content-schema";
import { saveProblem, within } from "@/lib/within";

type Mode = "exam" | "sgk_unit";

interface Preview {
  result: ImportResult;
  attempts: number;
}

export default function ImportExamPage() {
  const { toast } = useToast();
  const [mode, setMode] = useState<Mode>("exam");
  const [file, setFile] = useState<File | null>(null);
  const [grade, setGrade] = useState<number>(10);
  const [unitKey, setUnitKey] = useState<string>("0");
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [overwrite, setOverwrite] = useState(false);
  const shown = useRef(preview);
  useEffect(() => { shown.current = preview; }, [preview]);

  const canSubmit = !!file && !busy && (mode === "exam" || (!!unitKey && grade >= 3));

  async function onExtract() {
    if (!file) return;
    setBusy(true);
    setPreview(null);
    try {
      if (mode === "exam") {
        const res = await importExam(file, grade);
        setPreview({
          result: { kind: "exam", exam: res.exam },
          attempts: res.attempts,
        });
      } else {
        const res = await importSgkUnit(file, grade, unitKey);
        setPreview({
          result: {
            kind: "sgk_unit",
            grade: res.grade as 3 | 4 | 5 | 6 | 7 | 8 | 9,
            unitKey: res.unitKey,
            unit: res.unit,
          },
          attempts: res.attempts,
        });
      }
      toast({ title: "Đã đọc xong file", description: "Cô xem lại rồi bấm lưu." });
    } catch (e) {
      toast({
        variant: "destructive",
        title: "Chưa đọc được file",
        description: (e as Error).message,
      });
    } finally {
      setBusy(false);
    }
  }

  async function onSave() {
    if (!preview) return;
    setSaving(true);
    // Lưu xong muộn cũng báo; nếu cô đã sửa thêm hoặc mở đề khác thì giữ nguyên phần đang hiện.
    const saved = saveImportResult(preview.result, overwrite).then(() => {
      if (shown.current !== preview) {
        toast({ title: "Đã lưu bản trước khi cô sửa", description: "Muốn lưu phần vừa sửa, cô đánh dấu «Thay bản cũ» rồi bấm lưu." });
        return;
      }
      toast({ title: "Đã lưu đề" });
      setPreview(null);
      setFile(null);
    });
    try {
      await within(saved);
    } catch (e) {
      const err = e as Error & { status?: number };
      if (err.status === 409) {
        toast({
          variant: "destructive",
          title: "Đề này đã có",
          description: "Cô đánh dấu «Thay bản cũ» nếu muốn thay.",
        });
      } else {
        toast({
          variant: "destructive",
          title: "Chưa lưu được",
          description: saveProblem(err),
        });
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <TeacherBar title="Thêm đề" sub="từ file PDF hoặc Word">
        <Link className="ghost adm-btn" to="/admin/exams">Đề đã thêm</Link>
      </TeacherBar>
      <div className="adm-page">
        <div className="adm-fields">
          <label className="adm-field">
            Đây là
            <select className="adm-input" value={mode} onChange={(e) => setMode(e.target.value as Mode)}>
              <option value="exam">Đề thi</option>
              <option value="sgk_unit">Bài trong sách giáo khoa</option>
            </select>
          </label>
          <label className="adm-field">
            Lớp
            <select className="adm-input" value={grade} onChange={(e) => setGrade(parseInt(e.target.value, 10))}>
              {[3, 4, 5, 6, 7, 8, 9, 10].map((g) => (
                <option key={g} value={g}>Lớp {g}</option>
              ))}
            </select>
          </label>
          {mode === "sgk_unit" && (
            <label className="adm-field">
              Số thứ tự bài (Unit)
              <input className="adm-input" value={unitKey} onChange={(e) => setUnitKey(e.target.value)} placeholder="Ví dụ: 0, 1, 2" />
            </label>
          )}
        </div>

        <div>
          <label className="adm-file">
            <input
              type="file"
              accept=".pdf,.docx,.doc,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
            <span className="ghost"><Upload aria-hidden />{file ? "Chọn file khác" : "Chọn file"}</span>
          </label>
          <p className="nx-lead adm-pre">{file ? `${file.name} · ${(file.size / 1024 / 1024).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} MB` : "File PDF hoặc Word, tối đa 20 MB."}</p>
        </div>

        <div>
          <button type="button" className="go" onClick={onExtract} disabled={!canSubmit}>
            {busy ? "Đang đọc file…" : "Đọc file"}
          </button>
          {busy && <p className="nx-lead" role="status">Máy đang đọc và tách câu hỏi, mất khoảng 30 đến 90 giây.</p>}
        </div>

        {preview && (
          <PreviewPanel
            preview={preview}
            overwrite={overwrite}
            setOverwrite={setOverwrite}
            onSave={onSave}
            saving={saving}
            onChange={(result) => setPreview({ ...preview, result })}
          />
        )}
      </div>
    </>
  );
}

interface PreviewPanelProps {
  preview: Preview;
  overwrite: boolean;
  setOverwrite: (v: boolean) => void;
  onSave: () => void;
  saving: boolean;
  onChange: (result: ImportResult) => void;
}

function PreviewPanel({
  preview,
  overwrite,
  setOverwrite,
  onSave,
  saving,
  onChange,
}: PreviewPanelProps) {
  const [jsonText, setJsonText] = useState(() =>
    JSON.stringify(preview.result, null, 2),
  );
  const [jsonError, setJsonError] = useState<string | null>(null);

  function onJsonEdit(v: string) {
    setJsonText(v);
    try {
      const parsed = JSON.parse(v) as ImportResult;
      setJsonError(null);
      onChange(parsed);
    } catch (e) {
      setJsonError((e as Error).message);
    }
  }

  const summary = summarize(preview.result);

  return (
    <section className="adm-set" style={{ paddingTop: 22 }}>
      <h2>Cô xem lại rồi lưu</h2>
      <p className="nx-lead">{summary}</p>
      <label className="mt-4 flex items-center" style={{ minHeight: 44 }}>
        <input type="checkbox" checked={overwrite} onChange={(e) => setOverwrite(e.target.checked)} style={{ width: 22, height: 22, marginRight: 10 }} />
        Thay bản cũ nếu đề này đã có
      </label>
      <button type="button" className="go mt-4" onClick={onSave} disabled={saving || !!jsonError}>
        {saving ? "Đang lưu…" : "Lưu đề"}
      </button>
      {jsonError && <p role="alert" className="adm-alert">Nội dung sửa tay bị sai chỗ: {jsonError}</p>}
      <details className="fold">
        <summary>Xem và sửa chi tiết</summary>
        <textarea aria-label="Nội dung chi tiết của đề" value={jsonText} onChange={(e) => onJsonEdit(e.target.value)} className="adm-input font-mono" style={{ height: 380, fontWeight: 400 }} />
      </details>
    </section>
  );
}

function summarize(r: ImportResult): string {
  switch (r.kind) {
    case "exam": {
      const e: Exam = r.exam;
      const aCount = e.partA.questions.length;
      const bCloze = e.partB.cloze?.questions.length ?? 0;
      const bSigns = e.partB.signs?.length ?? 0;
      const bRead =
        (e.partB.reading1?.questions.length ?? 0) +
        (e.partB.reading2?.questions.length ?? 0);
      return `«${e.title}» · lớp ${e.grade} · ${aCount} câu ngữ pháp, ${bCloze} câu điền từ, ${bSigns} câu biển báo, ${bRead} câu đọc hiểu`;
    }
    case "sgk_unit": {
      const u: SgkUnit = r.unit;
      return `«${u.title}» · lớp ${r.grade}, bài ${r.unitKey} · ${u.vocabulary.length} từ vựng, ${u.exercises.length} câu hỏi`;
    }
    case "grade10_vocab":
      return `Từ vựng lớp 10 · ${r.topic.name} · ${r.topic.questions.length} câu`;
    case "grade10_grammar":
      return `Ngữ pháp lớp 10 · ${r.topic.name}`;
  }
}
