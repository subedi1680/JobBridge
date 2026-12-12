import {
  ArrowRight,
  BadgeCheck,
  BriefcaseBusiness,
  Building2,
  Check,
  Search,
  ShieldCheck,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import Header from "../components/layout/Header";
import Footer from "../components/layout/Footer";

function HomePage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  return (
    <div className="min-h-screen bg-dark-950 text-slate-100">
      <Header onLogout={handleLogout} />

      <main>
        <section className="px-4 pb-20 pt-28 sm:px-6 lg:px-8 lg:pb-28 lg:pt-32">
          <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-[1.02fr_0.98fr] lg:gap-16">
            <div className="max-w-2xl animate-fade-in">
              <p className="mb-5 text-sm font-bold text-primary-600">
                A clearer path through hiring
              </p>
              <h1 className="text-4xl font-extrabold leading-[1.08] tracking-[-0.04em] text-slate-100 sm:text-5xl lg:text-6xl">
                Find work that fits. Hire people who do.
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-8 text-slate-400">
                JobBridge connects job seekers and employers through focused
                search, complete profiles, and faster application workflows.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <button
                  onClick={() => navigate("/job-listings")}
                  className="btn-primary px-6"
                >
                  Browse open roles
                  <ArrowRight size={18} aria-hidden="true" />
                </button>
                <button
                  onClick={() =>
                    navigate(
                      user?.userType === "employer"
                        ? "/employer/post-job"
                        : "/signup",
                    )
                  }
                  className="btn-secondary px-6"
                >
                  {user?.userType === "employer"
                    ? "Post a job"
                    : import.meta.env.VITE_PORTFOLIO_GUEST === "true" ? "Explore as guest" : "Hire with JobBridge"}
                </button>
              </div>

              <div className="mt-9 grid max-w-xl grid-cols-1 gap-3 text-sm font-semibold text-slate-400 sm:grid-cols-3">
                {[
                  "Relevant job search",
                  "Clear application status",
                  "Structured hiring tools",
                ].map((item) => (
                  <span key={item} className="flex items-center gap-2">
                    <Check
                      size={17}
                      className="text-primary-600"
                      aria-hidden="true"
                    />
                    {item}
                  </span>
                ))}
              </div>
            </div>

            <figure className="relative animate-slide-up">
              <div className="absolute -inset-4 -z-10 rounded-[2rem] bg-primary-500/8" />
              <img
                src="/jobbridge-career-conversation-1280.webp" srcSet="/jobbridge-career-conversation-640.webp 640w, /jobbridge-career-conversation-960.webp 960w, /jobbridge-career-conversation-1280.webp 1280w" sizes="(min-width: 1024px) 50vw, 100vw" fetchPriority="high"
                alt="Two professionals reviewing a resume together in a Kathmandu workspace"
                width="1536"
                height="1024"
                className="aspect-[3/2] w-full rounded-2xl border border-dark-700/50 object-cover shadow-[0_24px_60px_rgb(15_23_42/0.14)]"
              />
              <figcaption className="mt-3 text-sm text-slate-400">
                Better conversations start with better information.
              </figcaption>
            </figure>
          </div>
        </section>

        <section className="border-y border-dark-700/50 bg-dark-900 px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
          <div className="mx-auto max-w-7xl">
            <div className="max-w-2xl">
              <h2 className="text-3xl font-extrabold tracking-[-0.03em] text-slate-100 sm:text-4xl">
                Built for both sides of hiring
              </h2>
              <p className="mt-4 text-lg leading-8 text-slate-400">
                Each workspace keeps the next important action visible without
                burying users in dashboards and decoration.
              </p>
            </div>

            <div className="mt-12 grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
              <article className="glass-card p-7 sm:p-9">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary-500/10 text-primary-600">
                  <Search size={24} aria-hidden="true" />
                </div>
                <h3 className="mt-7 text-2xl font-bold text-slate-100">
                  For job seekers
                </h3>
                <p className="mt-3 max-w-xl leading-7 text-slate-400">
                  Search relevant roles, compare the details that matter, save
                  opportunities, and follow every application from one place.
                </p>
                <button
                  onClick={() => navigate("/job-listings")}
                  className="mt-7 inline-flex items-center gap-2 font-bold text-primary-600 hover:text-primary-700"
                >
                  Explore jobs <ArrowRight size={17} aria-hidden="true" />
                </button>
              </article>

              <article className="rounded-2xl bg-primary-900 p-7 text-white shadow-[0_20px_50px_rgb(12_61_91/0.18)] sm:p-9">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/10 text-white">
                  <Building2 size={24} aria-hidden="true" />
                </div>
                <h3 className="mt-7 text-2xl font-bold text-white">
                  For employers
                </h3>
                <p className="mt-3 leading-7 text-slate-300">
                  Publish roles, review candidates, compare fit, and move
                  applications forward with less administrative work.
                </p>
                <button
                  onClick={() => navigate("/signup")}
                  className="mt-7 inline-flex items-center gap-2 font-bold text-white hover:text-primary-200"
                >
                  {import.meta.env.VITE_PORTFOLIO_GUEST === "true" ? "Try the demo" : "Start hiring"} <ArrowRight size={17} aria-hidden="true" />
                </button>
              </article>
            </div>
          </div>
        </section>

        <section className="px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
          <div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
            <div>
              <h2 className="text-3xl font-extrabold tracking-[-0.03em] text-slate-100 sm:text-4xl">
                Hiring information you can act on
              </h2>
              <p className="mt-4 text-lg leading-8 text-slate-400">
                JobBridge organizes the process around decisions, not vanity
                metrics.
              </p>
            </div>

            <div className="divide-y divide-dark-700/50 border-y border-dark-700/50">
              {[
                {
                  icon: <BriefcaseBusiness size={22} aria-hidden="true" />,
                  title: "Focused role discovery",
                  body: "Filter by location, work mode, experience, and category without losing context.",
                },
                {
                  icon: <BadgeCheck size={22} aria-hidden="true" />,
                  title: "Comparable candidate profiles",
                  body: "Review experience, skills, documents, and application history in a consistent structure.",
                },
                {
                  icon: <ShieldCheck size={22} aria-hidden="true" />,
                  title: "Clear account and privacy controls",
                  body: "Keep profile, communication, and account settings visible and understandable.",
                },
              ].map(({ icon, title, body }) => (
                <article key={title} className="grid gap-4 py-7 sm:grid-cols-[48px_1fr]">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-500/10 text-primary-600">
                    {icon}
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-slate-100">{title}</h3>
                    <p className="mt-2 max-w-2xl leading-7 text-slate-400">
                      {body}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="px-4 pb-20 sm:px-6 lg:px-8 lg:pb-28">
          <div className="mx-auto flex max-w-7xl flex-col justify-between gap-8 rounded-2xl bg-primary-900 px-7 py-10 text-white sm:px-10 lg:flex-row lg:items-center lg:px-12">
            <div className="max-w-2xl">
              <h2 className="text-3xl font-extrabold tracking-[-0.03em] text-white">
                Make the next career move clearer.
              </h2>
              <p className="mt-3 text-lg text-slate-300">
                {import.meta.env.VITE_PORTFOLIO_GUEST === "true" ? "Browse fictional listings and save jobs as a guest." : "Create a focused profile or publish your next role."}
              </p>
            </div>
            <button
              onClick={() => navigate(user ? "/job-listings" : "/signup")}
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-white px-6 font-bold text-primary-900 transition-colors hover:bg-primary-50"
            >
              {user ? "Browse jobs" : import.meta.env.VITE_PORTFOLIO_GUEST === "true" ? "Guest access" : "Create an account"}
              <ArrowRight size={18} aria-hidden="true" />
            </button>
          </div>
        </section>
      </main>

      <Footer user={user} />
    </div>
  );
}

export default HomePage;
