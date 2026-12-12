import { lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./contexts/AuthProvider";
import { useAuth } from "./contexts/AuthContext";
import ToastContainer from "./components/ToastContainer";

import GuestLogin from "./pages/GuestLogin";

const HomePage = lazy(() => import("./pages/HomePage"));
const LoginPage = lazy(() => import("./pages/LoginPage"));
const SignUpPage = lazy(() => import("./pages/SignUpPage"));
const EmailVerificationPage = lazy(() => import("./pages/EmailVerificationPage"));
const ForgotPasswordPage = lazy(() => import("./pages/ForgotPasswordPage"));
const ResetPasswordPage = lazy(() => import("./pages/ResetPasswordPage"));
const JobSeekerDashboard = lazy(() => import("./pages/JobSeekerDashboard"));
const EmployerDashboard = lazy(() => import("./pages/EmployerDashboard"));
const PostJobPage = lazy(() => import("./pages/PostJobPage"));
const EditJobPage = lazy(() => import("./pages/EditJobPage"));
const JobListingsPage = lazy(() => import("./pages/JobListingsPage"));
const MyJobsPage = lazy(() => import("./pages/MyJobsPage"));
const MyApplicationsPage = lazy(() => import("./pages/MyApplicationsPage"));
const ApplicationsPage = lazy(() => import("./pages/ApplicationsPage"));
const SavedJobsPage = lazy(() => import("./pages/SavedJobsPage"));
const ProfileSettings = lazy(() => import("./pages/ProfileSettings"));
const AccountSettings = lazy(() => import("./pages/AccountSettings"));
const ContactPage = lazy(() => import("./pages/ContactPage"));
const CandidateProfilePage = lazy(() => import("./pages/CandidateProfilePage"));
const CompanyProfilePage = lazy(() => import("./pages/CompanyProfilePage"));
const ApplicationReviewPage = lazy(() => import("./pages/ApplicationReviewPage"));
const CandidateRankingPage = lazy(() => import("./pages/CandidateRankingPage"));
const JobDetailsPage = lazy(() => import("./pages/JobDetailsPage"));
const MessageCenterPage = lazy(() => import("./pages/MessageCenterPage"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));

// Protected Route Component for Admin
function AdminRoute({ children }) {
  const { user, isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-dark-950 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin h-12 w-12 border-4 border-primary-500 border-t-transparent rounded-full mx-auto mb-4"></div>
          <p className="text-slate-300 text-lg">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || user?.userType !== "admin") {
    return <Navigate to="/" replace />;
  }

  return children;
}

// Protected Route Component for Employers
function EmployerRoute({ children }) {
  const { user, isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-dark-950 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin h-12 w-12 border-4 border-primary-500 border-t-transparent rounded-full mx-auto mb-4"></div>
          <p className="text-slate-300 text-lg">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || user?.userType !== "employer") {
    return <Navigate to="/" replace />;
  }

  return children;
}

// Protected Route Component for Job Seekers
function JobSeekerRoute({ children }) {
  const { user, isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-dark-950 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin h-12 w-12 border-4 border-primary-500 border-t-transparent rounded-full mx-auto mb-4"></div>
          <p className="text-slate-300 text-lg">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || user?.userType !== "jobseeker") {
    return <Navigate to="/" replace />;
  }

  return children;
}

// Protected Route Component for Any Authenticated User
function ProtectedRoute({ children }) {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-dark-950 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin h-12 w-12 border-4 border-primary-500 border-t-transparent rounded-full mx-auto mb-4"></div>
          <p className="text-slate-300 text-lg">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

// Redirect authenticated users away from auth pages
function GuestRoute({ children }) {
  const { user, isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-dark-950 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin h-12 w-12 border-4 border-primary-500 border-t-transparent rounded-full mx-auto mb-4"></div>
          <p className="text-slate-300 text-lg">Loading...</p>
        </div>
      </div>
    );
  }

  if (isAuthenticated && user) {
    // Redirect to appropriate dashboard
    if (user.userType === "admin") {
      return <Navigate to="/admin/dashboard" replace />;
    } else if (user.userType === "employer") {
      return <Navigate to="/employer/dashboard" replace />;
    } else if (user.userType === "jobseeker") {
      return <Navigate to="/jobseeker/dashboard" replace />;
    }
  }

  return children;
}

function AppContent() {
  const { isLoading } = useAuth();

  // Show loading screen while checking authentication
  if (isLoading) {
    return (
      <div className="min-h-screen bg-dark-950 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin h-12 w-12 border-4 border-primary-500 border-t-transparent rounded-full mx-auto mb-4"></div>
          <p className="text-slate-300 text-lg">{import.meta.env.VITE_PORTFOLIO_GUEST === "true" ? "Opening JobBridge… This can take a minute." : "Loading JobBridge..."}</p>
        </div>
      </div>
    );
  }

  return (
    <Suspense
      fallback={
        <div className="min-h-[100dvh] bg-dark-950 px-4 pt-28">
          <div className="mx-auto max-w-7xl animate-pulse space-y-6">
            <div className="h-9 w-56 rounded-lg bg-dark-700/50" />
            <div className="h-4 w-80 max-w-full rounded bg-dark-700/50" />
            <div className="grid gap-5 pt-6 md:grid-cols-3">
              {[0, 1, 2].map((item) => (
                <div key={item} className="h-36 rounded-2xl bg-dark-700/50" />
              ))}
            </div>
          </div>
        </div>
      }
    >
      {import.meta.env.VITE_PORTFOLIO_GUEST === "true" ? (
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/job-listings" element={<JobListingsPage />} />
          <Route path="/job-details/:jobId" element={<JobDetailsPage />} />
          <Route path="/jobseeker/saved-jobs" element={<JobSeekerRoute><SavedJobsPage /></JobSeekerRoute>} />
          <Route path="/jobseeker/dashboard" element={<JobSeekerRoute><JobSeekerDashboard /></JobSeekerRoute>} />
          <Route path="*" element={<GuestLogin />} />
        </Routes>
      ) : <Routes>
      {/* Public Routes */}
      <Route path="/" element={<HomePage />} />
      <Route
        path="/login"
        element={
          <GuestRoute>
            <LoginPage />
          </GuestRoute>
        }
      />
      <Route
        path="/signup"
        element={
          <GuestRoute>
            <SignUpPage />
          </GuestRoute>
        }
      />
      <Route path="/verify-email" element={<EmailVerificationPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/job-listings" element={<JobListingsPage />} />
      <Route path="/job-details/:jobId" element={<JobDetailsPage />} />
      <Route path="/contact" element={<ContactPage />} />

      {/* Employer Routes */}
      <Route
        path="/employer/dashboard"
        element={
          <EmployerRoute>
            <EmployerDashboard />
          </EmployerRoute>
        }
      />
      <Route
        path="/employer/post-job"
        element={
          <EmployerRoute>
            <PostJobPage />
          </EmployerRoute>
        }
      />
      <Route
        path="/employer/my-jobs"
        element={
          <EmployerRoute>
            <MyJobsPage />
          </EmployerRoute>
        }
      />
      <Route
        path="/employer/applications"
        element={
          <EmployerRoute>
            <ApplicationsPage />
          </EmployerRoute>
        }
      />
      <Route
        path="/employer/edit-job/:jobId"
        element={
          <EmployerRoute>
            <EditJobPage />
          </EmployerRoute>
        }
      />
      <Route
        path="/employer/candidate-profile/:candidateId"
        element={
          <EmployerRoute>
            <CandidateProfilePage />
          </EmployerRoute>
        }
      />
      <Route
        path="/employer/application-review/:applicationId"
        element={
          <EmployerRoute>
            <ApplicationReviewPage />
          </EmployerRoute>
        }
      />
      <Route
        path="/employer/candidate-ranking/:jobId"
        element={
          <EmployerRoute>
            <CandidateRankingPage />
          </EmployerRoute>
        }
      />

      {/* Job Seeker Routes */}
      <Route
        path="/jobseeker/dashboard"
        element={
          <JobSeekerRoute>
            <JobSeekerDashboard />
          </JobSeekerRoute>
        }
      />
      <Route
        path="/jobseeker/my-applications"
        element={
          <JobSeekerRoute>
            <MyApplicationsPage />
          </JobSeekerRoute>
        }
      />
      <Route
        path="/jobseeker/saved-jobs"
        element={
          <JobSeekerRoute>
            <SavedJobsPage />
          </JobSeekerRoute>
        }
      />
      <Route
        path="/jobseeker/company-profile/:companyId"
        element={
          <JobSeekerRoute>
            <CompanyProfilePage />
          </JobSeekerRoute>
        }
      />

      {/* Admin Routes */}
      <Route
        path="/admin/dashboard"
        element={
          <AdminRoute>
            <AdminDashboard />
          </AdminRoute>
        }
      />

      {/* Common Protected Routes */}
      <Route
        path="/messages"
        element={
          <ProtectedRoute>
            <MessageCenterPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/messages/:conversationId"
        element={
          <ProtectedRoute>
            <MessageCenterPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile-settings"
        element={
          <ProtectedRoute>
            <ProfileSettings />
          </ProtectedRoute>
        }
      />
      <Route
        path="/account-settings"
        element={
          <ProtectedRoute>
            <AccountSettings />
          </ProtectedRoute>
        }
      />

      {/* Catch all - redirect to home */}
      <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>}
    </Suspense>
  );
}

function App() {
  return (
    <AuthProvider>
      <a
        href="#main-content"
        onClick={(event) => {
          const content = document.querySelector('main, h1');
          if (content) {
            event.preventDefault();
            content.setAttribute('tabindex', '-1');
            content.focus();
            content.scrollIntoView();
          }
        }}
        className="fixed left-4 top-3 z-[100] -translate-y-20 rounded-lg bg-primary-600 px-4 py-2 font-bold text-white transition-transform focus:translate-y-0"
      >
        Skip to content
      </a>
      <div id="main-content" tabIndex="-1">
        <AppContent />
      </div>
      <ToastContainer />
    </AuthProvider>
  );
}

export default App;
