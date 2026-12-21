import { lazy, Suspense } from 'react'
import LoadingSpinner from './components/ui/LoadingSpinner'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import PublicLayout from './layouts/PublicLayout'
import LandingPage from './pages/LandingPage'
import ProtectedRoute from './components/auth/ProtectedRoute'

const DashboardLayout = lazy(() => import('./layouts/DashboardLayout'))

// Public pages
const LoginPage = lazy(() => import('./pages/LoginPage'))
const RegisterPage = lazy(() => import('./pages/RegisterPage'))
const OnboardingPage = lazy(() => import('./pages/OnboardingPage'))
const OAuthCallbackPage = lazy(() => import('./pages/OAuthCallbackPage'))

// Dashboard pages
const DashboardPage = lazy(() => import('./pages/DashboardPage'))
const CareerTwinPage = lazy(() => import('./pages/CareerTwinPage'))
const CareerRoadmapPage = lazy(() => import('./pages/CareerRoadmapPage'))
const ResumeAnalyzerPage = lazy(() => import('./pages/ResumeAnalyzerPage'))
const JobMatchPage = lazy(() => import('./pages/JobMatchPage'))
const MockInterviewPage = lazy(() => import('./pages/MockInterviewPage'))
const MentorPage = lazy(() => import('./pages/MentorPage'))
const PlannerPage = lazy(() => import('./pages/PlannerPage'))
const ProgressPage = lazy(() => import('./pages/ProgressPage'))
const ProfilePage = lazy(() => import('./pages/ProfilePage'))
const SettingsPage = lazy(() => import('./pages/SettingsPage'))
const CareerSimulatorPage = lazy(() => import('./pages/CareerSimulatorPage'))
const HelpPage = lazy(() => import('./pages/HelpPage'))

// Utility
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'))

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<LoadingSpinner fullScreen label="Loading page…" />}>
        <Routes>
          {/* ─── Public Routes ─── */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/onboarding" element={<OnboardingPage />} />
          </Route>

          {/* ─── Dashboard Routes ─── */}
          <Route
            element={
              <ProtectedRoute>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/career-twin" element={<CareerTwinPage />} />
            <Route path="/simulator" element={<CareerSimulatorPage />} />
            <Route path="/career-roadmap" element={<CareerRoadmapPage />} />
            <Route path="/resume-analyzer" element={<ResumeAnalyzerPage />} />
            <Route path="/job-match" element={<JobMatchPage />} />
            <Route path="/mock-interview" element={<MockInterviewPage />} />
            <Route path="/mentor" element={<MentorPage />} />
            <Route path="/planner" element={<PlannerPage />} />
            <Route path="/progress" element={<ProgressPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/help" element={<HelpPage />} />
          </Route>

          {/* ─── Auth Callbacks ─── */}
          <Route path="/auth/callback" element={<OAuthCallbackPage />} />

          {/* ─── Fallbacks ─── */}
          <Route path="/404" element={<NotFoundPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}