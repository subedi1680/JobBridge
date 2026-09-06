import { useState } from "react";
import { Link } from "react-router-dom";
import LegalModal from "../LegalModal";

function Footer({ user }) {
  const [legalModal, setLegalModal] = useState({ isOpen: false, type: null });
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-dark-700/50 bg-dark-900 text-slate-100">
      <div
        className={`mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 ${
          user ? "py-7" : "py-12 lg:py-14"
        }`}
      >
        <div
          className={`flex gap-8 ${
            user
              ? "flex-col items-start justify-between sm:flex-row sm:items-center"
              : "flex-col justify-between md:flex-row md:items-start"
          }`}
        >
          <div className={user ? "" : "max-w-sm"}>
            <Link to="/"
              className="text-lg font-extrabold tracking-[-0.02em] text-primary-600"
            >
              JobBridge
            </Link>
            {!user && (
              <p className="mt-3 leading-7 text-slate-400">
                Focused tools for finding work, reviewing candidates, and
                moving hiring decisions forward.
              </p>
            )}
          </div>

          <nav
            className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm font-semibold text-slate-400"
            aria-label="Footer navigation"
          >
            {!user && (
              <Link to="/job-listings">Browse jobs</Link>
            )}
            <Link to="/contact">Contact</Link>
            <button
              onClick={() => setLegalModal({ isOpen: true, type: "privacy" })}
            >
              Privacy
            </button>
            <button
              onClick={() => setLegalModal({ isOpen: true, type: "terms" })}
            >
              Terms
            </button>
          </nav>
        </div>

        <p className={`text-sm text-slate-500 ${user ? "mt-0" : "mt-10"}`}>
          © {year} JobBridge. All rights reserved.
        </p>
      </div>

      <LegalModal
        isOpen={legalModal.isOpen}
        onClose={() => setLegalModal({ isOpen: false, type: null })}
        type={legalModal.type}
      />
    </footer>
  );
}

export default Footer;
