import { Emo } from "@/noel/ui";

interface ExplanationBoxProps {
  explain?: string;
  isCorrect: boolean;
  correctAnswer: string;
  correctIndex: number;
  opts: string[];
  selectedIndex: number | null;
}

/** Gấu giải thích. Dùng màu Tailwind nên đọc được cả trên nền đêm lẫn nền sáng. */
const ExplanationBox = ({ explain }: ExplanationBoxProps) => {
  if (!explain) return null;

  return (
    <div className="mt-4 flex items-start animate-in fade-in-0 slide-in-from-bottom-2">
      <Emo name="bear" className="mr-2.5 w-11 shrink-0" />
      <div className="min-w-0 flex-1 rounded-[8px_24px_24px_24px] bg-card px-4 py-3 text-left text-card-foreground">
        <p className="font-display text-sm font-bold text-primary">Giải thích</p>
        <p className="mt-0.5 whitespace-pre-line break-words text-base leading-relaxed">{explain}</p>
      </div>
    </div>
  );
};

export default ExplanationBox;
