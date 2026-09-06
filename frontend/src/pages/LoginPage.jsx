import { useState } from "react";
import { ArrowLeft, Eye, EyeOff, Moon, ShieldCheck, Sun } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { showToast } from "../utils/toast";
import { nextTheme } from "../utils/theme";

function LoginPage() {
  const { login, isLoading, error, clearError } = useAuth();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({ email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [theme, setTheme] = useState(() =>
    document.documentElement.classList.contains("dark") ? "dark" : "light",
  );

  const leaveAuthPage = (path) => {
    clearError();
    navigate(path);
  };

  const handleChange = (event) => {
    if (error) clearError();
    setFormData((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const result = await login(formData);

    if (result.success) {
      showToast("Signed in successfully.", "success");
      const userType = result.data.user.userType;
      navigate(
        userType === "employer"
          ? "/employer/dashboard"
          : userType === "jobseeker"
            ? "/jobseeker/dashboard"
            : userType === "admin"
              ? "/admin/dashboard"
              : "/",
      );
    }
  };

  const toggleTheme = () => {
    const updatedTheme = nextTheme(theme);
    document.documentElement.classList.toggle(
      "dark",
      updatedTheme === "dark",
    );
    document.documentElement.style.colorScheme = updatedTheme;
    localStorage.setItem("jobbridge_theme", updatedTheme);
    setTheme(updatedTheme);
  };

  return (
    <main className="grid min-h-[100dvh] bg-dark-950 lg:grid-cols-[0.9fr_1.1fr]">
      <aside className="relative hidden overflow-hidden bg-primary-900 lg:block">
        <img
          src="/jobbridge-career-conversation-960.webp"
          alt="Professionals reviewing a resume in a Kathmandu workspace"
          className="absolute inset-0 h-full w-full object-cover opacity-55 mix-blend-luminosity"
        />
        <div className="absolute inset-0 bg-primary-900/55" />
        <div className="relative flex h-full flex-col justify-between p-12 text-white xl:p-16">
          <button
            onClick={() => leaveAuthPage("/")}
            className="w-fit text-2xl font-extrabold tracking-[-0.03em] text-white"
          >
            JobBridge
          </button>
          <div className="max-w-lg">
            <ShieldCheck size={30} aria-hidden="true" />
            <h1 className="mt-6 text-4xl font-extrabold leading-tight tracking-[-0.04em] text-white xl:text-5xl">
              Your hiring work, in one clear place.
            </h1>
            <p className="mt-5 text-lg leading-8 text-primary-100">
              Continue your job search, review candidates, and manage the next
              decision without losing context.
            </p>
          </div>
          <p className="text-sm font-semibold text-primary-100">
            Secure access to your JobBridge workspace
          </p>
        </div>
      </aside>

      <section className="relative flex items-center justify-center px-4 py-16 sm:px-8">
        <div className="absolute right-4 top-4 flex items-center gap-2 sm:right-8 sm:top-6">
          <button
            onClick={toggleTheme}
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-dark-700/50 bg-dark-900 text-slate-400 transition-colors hover:text-slate-100"
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
          >
            {theme === "dark" ? <Sun size={19} /> : <Moon size={19} />}
          </button>
        </div>

        <div className="w-full max-w-md animate-fade-in">
          <button
            onClick={() => leaveAuthPage("/")}
            className="mb-10 inline-flex items-center gap-2 text-sm font-bold text-slate-400 hover:text-primary-600 lg:hidden"
          >
            <ArrowLeft size={17} aria-hidden="true" />
            Back to JobBridge
          </button>

          <div>
            <p className="text-sm font-bold text-primary-600">Welcome back</p>
            <h2 className="mt-3 text-3xl font-extrabold tracking-[-0.03em] text-slate-100 sm:text-4xl">
              Sign in to continue
            </h2>
            <p className="mt-3 leading-7 text-slate-400">
              Access your applications, jobs, messages, and account settings.
            </p>
          </div>

          {error && (
            <div
              className="mt-7 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm font-semibold text-red-600"
              role="alert"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            <div>
              <label
                htmlFor="email"
                className="mb-2 block text-sm font-bold text-slate-300"
              >
                Email address
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={formData.email}
                onChange={handleChange}
                className="input-field"
                placeholder="name@example.com"
                disabled={isLoading}
              />
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between gap-4">
                <label htmlFor="password" className="text-sm font-bold text-slate-300">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => leaveAuthPage("/forgot-password")}
                  className="text-sm font-bold text-primary-600 hover:text-primary-700"
                  disabled={isLoading}
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={formData.password}
                  onChange={handleChange}
                  className="input-field pr-12"
                  placeholder="Enter your password"
                  disabled={isLoading}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((current) => !current)}
                  className="absolute right-1 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:text-primary-600"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  disabled={isLoading}
                >
                  {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="btn-primary w-full disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isLoading ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <p className="mt-8 text-center text-sm text-slate-400">
            New to JobBridge?{" "}
            <button
              onClick={() => leaveAuthPage("/signup")}
              className="font-bold text-primary-600 hover:text-primary-700"
              disabled={isLoading}
            >
              Create an account
            </button>
          </p>
        </div>
      </section>
    </main>
  );
}

export default LoginPage;
