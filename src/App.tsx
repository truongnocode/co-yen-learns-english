import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "framer-motion";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import Index from "./pages/Index";
import GradesPage from "./pages/GradesPage";
import GradePage from "./pages/GradePage";
import VocabPage from "./pages/VocabPage";
import GrammarPage from "./pages/GrammarPage";
import ExercisesPage from "./pages/ExercisesPage";
import Grade10VocabPage from "./pages/Grade10VocabPage";
import Grade10GrammarPage from "./pages/Grade10GrammarPage";
import Grade10ReadingPage from "./pages/Grade10ReadingPage";
import Grade10TestsPage from "./pages/Grade10TestsPage";
import Grade6TestsPage from "./pages/Grade6TestsPage";
import Grade10WritingPage from "./pages/Grade10WritingPage";
import ProgressPage from "./pages/ProgressPage";
import LeaderboardPage from './pages/LeaderboardPage';
import PracticePage from "./pages/PracticePage";
import DashboardPage from "./pages/DashboardPage";
import OnboardingPage from "./pages/OnboardingPage";
import OnboardingGate from "@/components/OnboardingGate";
import CameraPage from "./pages/CameraPage";
import WordMatchGame from "./pages/games/WordMatchGame";
import ListenChooseGame from "./pages/games/ListenChooseGame";
import SentencePuzzle from "./pages/games/SentencePuzzle";
import ShadowingPage from "./pages/games/ShadowingPage";
import SRSReviewPage from "./pages/SRSReviewPage";
import PhoneticsPage from "./pages/PhoneticsPage";
import DynamicTestPage from "./pages/DynamicTestPage";
import FlashcardMatchGame from "./pages/games/FlashcardMatchGame";
import ListenChoosePicture from "./pages/games/ListenChoosePicture";
import VirtualPetPage from "./pages/VirtualPetPage";
import VideoLessonsPage from "./pages/VideoLessonsPage";
import VideoLessonPage from "./pages/VideoLessonPage";
import NotFound from "./pages/NotFound";
import { RequireAdmin } from "@/components/admin/RequireAdmin";
import { AdminLayout } from "@/components/admin/AdminLayout";
import ImportExamPage from "./pages/admin/ImportExam";
import ExamListPage from "./pages/admin/ExamList";
import AnalyticsPage from "./pages/admin/Analytics";
import VideoLessonsAdminPage from "./pages/admin/VideoLessons";
import VideoLessonReviewPage from "./pages/admin/VideoLessonReview";
import TeacherToday from './pages/admin/TeacherToday';
import TeacherGrading from './pages/admin/TeacherGrading';
import TeacherScores from './pages/admin/TeacherScores';
import TeacherStudents from './pages/admin/TeacherStudents';
import TeacherStudent from './pages/admin/TeacherStudent';
import TeacherLibrary from './pages/admin/TeacherLibrary';
import StudentResults, { StudentResultDetail } from './pages/admin/StudentResults';
import { PendingExamSubmissions } from './components/ExamSubmission';
import { RouteErrorBoundary } from './components/ErrorBoundary';

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
    <TooltipProvider>
    <MotionConfig reducedMotion="user">
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <RouteErrorBoundary>
        <OnboardingGate />
        <PendingExamSubmissions />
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
          <Route path="/grade/6/tests" element={<Grade6TestsPage />} />
          <Route path="/grade/6/tests/:examId" element={<Grade6TestsPage />} />
          <Route path="/grade/7/tests" element={<Grade6TestsPage grade={7} />} />
          <Route path="/grade/7/tests/:examId" element={<Grade6TestsPage grade={7} />} />
          <Route path="/grade/8/tests" element={<Grade6TestsPage grade={8} />} />
          <Route path="/grade/8/tests/:examId" element={<Grade6TestsPage grade={8} />} />
          <Route path="/grade/9/tests" element={<Grade6TestsPage grade={9} />} />
          <Route path="/grade/9/tests/:examId" element={<Grade6TestsPage grade={9} />} />
          <Route path="/grade/6/de-thang-11-2026" element={<Grade6TestsPage grade={6} collection="nov2026" />} />
          <Route path="/grade/6/de-thang-11-2026/:examId" element={<Grade6TestsPage grade={6} collection="nov2026" />} />
          <Route path="/grade/7/de-thang-11-2026" element={<Grade6TestsPage grade={7} collection="nov2026" />} />
          <Route path="/grade/7/de-thang-11-2026/:examId" element={<Grade6TestsPage grade={7} collection="nov2026" />} />
          <Route path="/grade/8/de-thang-11-2026" element={<Grade6TestsPage grade={8} collection="nov2026" />} />
          <Route path="/grade/8/de-thang-11-2026/:examId" element={<Grade6TestsPage grade={8} collection="nov2026" />} />
          <Route path="/grade/9/de-thang-11-2026" element={<Grade6TestsPage grade={9} collection="nov2026" />} />
          <Route path="/grade/9/de-thang-11-2026/:examId" element={<Grade6TestsPage grade={9} collection="nov2026" />} />
          <Route path="/grade/3/cki-ninh-binh" element={<Grade6TestsPage grade={3} collection="nbprimary" />} />
          <Route path="/grade/3/cki-ninh-binh/:examId" element={<Grade6TestsPage grade={3} collection="nbprimary" />} />
          <Route path="/grade/4/cki-ninh-binh" element={<Grade6TestsPage grade={4} collection="nbprimary" />} />
          <Route path="/grade/4/cki-ninh-binh/:examId" element={<Grade6TestsPage grade={4} collection="nbprimary" />} />
          <Route path="/grade/5/cki-ninh-binh" element={<Grade6TestsPage grade={5} collection="nbprimary" />} />
          <Route path="/grade/5/cki-ninh-binh/:examId" element={<Grade6TestsPage grade={5} collection="nbprimary" />} />
          <Route path="/grade/6/cki-ninh-binh" element={<Grade6TestsPage grade={6} collection="ninhbinh" />} />
          <Route path="/grade/6/cki-ninh-binh/:examId" element={<Grade6TestsPage grade={6} collection="ninhbinh" />} />
          <Route path="/grade/7/cki-ninh-binh" element={<Grade6TestsPage grade={7} collection="ninhbinh" />} />
          <Route path="/grade/7/cki-ninh-binh/:examId" element={<Grade6TestsPage grade={7} collection="ninhbinh" />} />
          <Route path="/grade/8/cki-ninh-binh" element={<Grade6TestsPage grade={8} collection="ninhbinh" />} />
          <Route path="/grade/8/cki-ninh-binh/:examId" element={<Grade6TestsPage grade={8} collection="ninhbinh" />} />
          <Route path="/grade/9/cki-ninh-binh" element={<Grade6TestsPage grade={9} collection="ninhbinh" />} />
          <Route path="/grade/9/cki-ninh-binh/:examId" element={<Grade6TestsPage grade={9} collection="ninhbinh" />} />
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
          <Route
            path="/admin"
            element={
              <RequireAdmin>
                <AdminLayout />
              </RequireAdmin>
            }
          >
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
        </RouteErrorBoundary>
      </BrowserRouter>
    </MotionConfig>
    </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
