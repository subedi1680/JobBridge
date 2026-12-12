import { Link, Navigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";

export default function GuestLogin() {
  const { login, isAuthenticated, error } = useAuth();
  if (isAuthenticated) return <Navigate to="/job-listings" replace />;
  return (
    <main className="grid min-h-screen place-items-center bg-dark-950 p-5 text-slate-100">
      <section className="max-w-md rounded-2xl border border-slate-700 p-8">
        <h1 className="text-3xl font-bold tracking-tight">Explore JobBridge</h1>
        <p className="my-5 leading-7 text-slate-300">
          Search fictional openings and save your favorites. Guests share a temporary shortlist. Applications, messages and uploads are disabled.
        </p>
        <button className="btn-primary w-full" onClick={() => login({})}>Continue as guest</button>
        <p role="status" className="my-4 text-sm text-slate-400">{error ? "Couldn’t open the demo. Please try again." : "No account needed. The first visit may take a minute."}</p>
        <Link to="/" className="underline">Back to JobBridge</Link>
      </section>
    </main>
  );
}
