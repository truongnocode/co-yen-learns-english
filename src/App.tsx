import { lazy, Suspense, type ComponentType } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import PageShell from "@/components/PageShell";
import { AuthProvider } from "@/contexts/AuthContext";
import OnboardingGate from "@/components/OnboardingGate";
import { RouteErrorBoundary } from "@/components/ErrorBoundary";
import { Waiting } from "@/noel/ui";
import Index from "./pages/Index";

// Trang chủ nằm trong gói chính; mọi trang khác chỉ tải khi mở tới, nên học sinh
// không phải tải mã của khu cô giáo (biểu đồ, nhập đề…) và ngược lại.
const OnboardingPage = lazy(() => import("./pages/OnboardingPage"));
const DashboardPage = lazy(() => import("./pages/DashboardPage"));
const GradesPage = lazy(() => import("./pages/GradesPage"));
const GradePage = lazy(() => import("./pages/GradePage"));
const VocabPage = lazy(() => import("./pages/VocabPage"));
const GrammarPage = lazy(() => import("./pages/GrammarPage"));
const ExercisesPage = lazy(() => import("./pages/ExercisesPage"));
const CameraPage = lazy(() => import("./pages/CameraPage"));
const Grade6TestsPage = lazy(() => import("./pages/Grade6TestsPage"));
const Grade10VocabPage = lazy(() => import("./pages/Grade10VocabPage"));
const Grade10GrammarPage = lazy(() => import("./pages/Grade10GrammarPage"));
const Grade10ReadingPage = lazy(() => import("./pages/Grade10ReadingPage"));
const Grade10TestsPage = lazy(() => import("./pages/Grade10TestsPage"));
const Grade10WritingPage = lazy(() => import("./pages/Grade10WritingPage"));
const ProgressPage = lazy(() => import("./pages/ProgressPage"));
const LeaderboardPage = lazy(() => import("./pages/LeaderboardPage"));
const PracticePage = lazy(() => import("./pages/PracticePage"));
const WordMatchGame = lazy(() => import("./pages/games/WordMatchGame"));
const ListenChooseGame = lazy(() => import("./pages/games/ListenChooseGame"));
const SentencePuzzle = lazy(() => import("./pages/games/SentencePuzzle"));
const ShadowingPage = lazy(() => import("./pages/games/ShadowingPage"));
const FlashcardMatchGame = lazy(() => import("./pages/games/FlashcardMatchGame"));
const ListenChoosePicture = lazy(() => import("./pages/games/ListenChoosePicture"));
const SRSReviewPage = lazy(() => import("./pages/SRSReviewPage"));
const PhoneticsPage = lazy(() => import("./pages/PhoneticsPage"));
const VirtualPetPage = lazy(() => import("./pages/VirtualPetPage"));
const VideoLessonsPage = lazy(() => import("./pages/VideoLessonsPage"));
const VideoLessonPage = lazy(() => import("./pages/VideoLessonPage"));
const DynamicTestPage = lazy(() => import("./pages/DynamicTestPage"));
const NotFound = lazy(() => import("./pages/NotFound"));

const AdminArea = lazy(() => import("./pages/admin/AdminArea"));
const TeacherToday = lazy(() => import("./pages/admin/TeacherToday"));
const TeacherGrading = lazy(() => import("./pages/admin/TeacherGrading"));
const TeacherScores = lazy(() => import("./pages/admin/TeacherScores"));
const TeacherStudents = lazy(() => import("./pages/admin/TeacherStudents"));
const TeacherStudent = lazy(() => import("./pages/admin/TeacherStudent"));
const TeacherLibrary = lazy(() => import("./pages/admin/TeacherLibrary"));
const ImportExamPage = lazy(() => import("./pages/admin/ImportExam"));
const ExamListPage = lazy(() => import("./pages/admin/ExamList"));
const StudentResults = lazy(() => import("./pages/admin/StudentResults"));
const StudentResultDetail = lazy(() => import("./pages/admin/StudentResults").then(m => ({ default: m.StudentResultDetail })));
const AnalyticsPage = lazy(() => import("./pages/admin/Analytics"));
const VideoLessonsAdminPage = lazy(() => import("./pages/admin/VideoLessons"));
const VideoLessonReviewPage = lazy(() => import("./pages/admin/VideoLessonReview"));

/** Phần chạy ngầm, tải sau trang. Không tải được thì bỏ qua chứ không làm hỏng trang đang mở. */
const background = (load: () => Promise<ComponentType>) =>
  lazy(async () => ({ default: await load().catch((): ComponentType => () => null) }));
const Toaster = background(() => import("@/components/ui/toaster").then(m => m.Toaster));
const PendingExamSubmissions = background(() => import("@/components/ExamSubmission").then(m => m.PendingExamSubmissions));

/** Các bộ đề dùng chung một trang; mỗi bộ có đường dẫn danh sách và đường dẫn từng đề. */
const EXAM_ROUTES = [
  { path: "tests", grades: [6, 7, 8, 9], collection: undefined },
  { path: "de-thang-11-2026", grades: [6, 7, 8, 9], collection: "nov2026" },
  { path: "cki-ninh-binh", grades: [3, 4, 5], collection: "nbprimary" },
  { path: "cki-ninh-binh", grades: [6, 7, 8, 9], collection: "ninhbinh" },
] as const;

const examRoutes = EXAM_ROUTES.flatMap(({ path, grades, collection }) =>
  grades.flatMap(grade => ["", "/:examId"].map(suffix => {
    const full = `/grade/${grade}/${path}${suffix}`;
    return <Route key={full} path={full} element={<Grade6TestsPage grade={grade} collection={collection} />} />;
  })),
);

// Mất mạng mà để mặc định thì truy vấn bị treo, trang tưởng là "chưa có gì". Cứ chạy để biết là lỗi mạng.
const queryClient = new QueryClient({ defaultOptions: { queries: { networkMode: "always", refetchOnReconnect: true } } });

// Các trang có thanh điều hướng; trang làm bài, trò chơi và khu cô giáo thì không.
const WITH_NAVBAR = /^\/(dashboard|grades|grade\/\d+|practice|progress|leaderboard|pet|video-lessons)\/?$/;

/** Trong lúc tải mã của trang: giữ nền và thanh điều hướng để màn hình không nháy. */
function PageLoading() {
  const { pathname } = useLocation();
  return <PageShell withNavbar={WITH_NAVBAR.test(pathname)}><Waiting /></PageShell>;
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <Suspense fallback={null}><Toaster /></Suspense>
      <BrowserRouter>
        <RouteErrorBoundary>
          <OnboardingGate />
          <Suspense fallback={null}><PendingExamSubmissions /></Suspense>
          <Suspense fallback={<PageLoading />}>
            <Routes>
              <Route path="/" element={<Index />} />
              <Route path="/onboarding" element={<OnboardingPage />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/grades" element={<GradesPage />} />
              <Route path="/grade/10/vocab" element={<Grade10VocabPage />} />
              <Route path="/grade/10/grammar" element={<Grade10GrammarPage />} />
              <Route path="/grade/10/exercises" element={<Grade10ReadingPage />} />
              <Route path="/grade/10/tests" element={<Grade10TestsPage />} />
              <Route path="/grade/10/tests/:collection" element={<Grade10TestsPage />} />
              <Route path="/grade/10/writing" element={<Grade10WritingPage />} />
              {examRoutes}
              <Route path="/grade/:gradeId" element={<GradePage />} />
              <Route path="/grade/:gradeId/vocab/:unitKey" element={<VocabPage />} />
              <Route path="/grade/:gradeId/grammar/:unitKey" element={<GrammarPage />} />
              <Route path="/grade/:gradeId/exercises/:unitKey" element={<ExercisesPage />} />
              <Route path="/grade/:gradeId/camera" element={<CameraPage />} />
              <Route path="/practice/camera/:gradeId" element={<CameraPage />} />
              <Route path="/progress" element={<ProgressPage />} />
              <Route path="/leaderboard" element={<LeaderboardPage />} />
              <Route path="/practice" element={<PracticePage />} />
              <Route path="/practice/word-match/:gradeId" element={<WordMatchGame />} />
              <Route path="/practice/listen/:gradeId" element={<ListenChooseGame />} />
              <Route path="/practice/sentence-puzzle/:gradeId" element={<SentencePuzzle />} />
              <Route path="/practice/shadowing/:gradeId" element={<ShadowingPage />} />
              <Route path="/practice/flashcard-match/:gradeId" element={<FlashcardMatchGame />} />
              <Route path="/practice/listen-picture/:gradeId" element={<ListenChoosePicture />} />
              <Route path="/practice/srs-review" element={<SRSReviewPage />} />
              <Route path="/phonetics/:gradeId" element={<PhoneticsPage />} />
              <Route path="/pet" element={<VirtualPetPage />} />
              <Route path="/video-lessons" element={<VideoLessonsPage />} />
              <Route path="/video-lessons/:lessonId" element={<VideoLessonPage />} />
              <Route path="/test/custom" element={<DynamicTestPage />} />
              <Route path="/admin" element={<AdminArea />}>
                <Route index element={<TeacherToday />} />
                <Route path="grading" element={<TeacherGrading />} />
                <Route path="scores" element={<TeacherScores />} />
                <Route path="students" element={<TeacherStudents />} />
                <Route path="students/:key" element={<TeacherStudent />} />
                <Route path="library" element={<TeacherLibrary />} />
                <Route path="import" element={<ImportExamPage />} />
                <Route path="exams" element={<ExamListPage />} />
                <Route path="results" element={<StudentResults />} />
                <Route path="results/:resultId" element={<StudentResultDetail />} />
                <Route path="analytics" element={<AnalyticsPage />} />
                <Route path="video-lessons" element={<VideoLessonsAdminPage />} />
                <Route path="video-lessons/:lessonId" element={<VideoLessonReviewPage />} />
              </Route>
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </RouteErrorBoundary>
      </BrowserRouter>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
