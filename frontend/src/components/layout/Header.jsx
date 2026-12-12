import { useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Moon, Sun } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { nextTheme } from "../../utils/theme";
import NotificationCenter from "../NotificationCenter";

function Header({ onLogout }) {
  const { user, avatarUpdateCounter, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [theme, setTheme] = useState(() =>
    document.documentElement.classList.contains("dark") ? "dark" : "light",
  );

  // Fetch unread notification count
  useEffect(() => {
    if (user) {
      fetchUnreadCount();
      // Set up polling for unread count every 30 seconds
      const interval = setInterval(fetchUnreadCount, 30000);
      return () => clearInterval(interval);
    }
  }, [user]);

  const fetchUnreadCount = async () => {
    try {
      const token = sessionStorage.getItem("jobbridge_token");
      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/notifications/unread-count`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      const data = await response.json();
      if (data.success) {
        setUnreadCount(data.data.count);
      }
    } catch (error) {
      console.error("Failed to fetch unread count:", error);
    }
  };

  // Get navigation items based on user type
  const getNavigationItems = () => {
    if (!user) {
      return [
        { label: "Browse jobs", path: "/job-listings" },
        { label: "Contact", path: "/contact" },
      ];
    } else if (user.userType === "admin") {
      return [{ label: "Dashboard", path: "/admin/dashboard" }];
    } else if (user.userType === "jobseeker") {
      return [
        { label: "Browse jobs", path: "/job-listings" },
        { label: "Applications", path: "/jobseeker/my-applications" },
        { label: "Saved", path: "/jobseeker/saved-jobs" },
        { label: "Messages", path: "/messages" },
      ];
    } else if (user.userType === "employer") {
      return [
        { label: "My jobs", path: "/employer/my-jobs" },
        { label: "Applications", path: "/employer/applications" },
        { label: "Messages", path: "/messages" },
      ];
    }
    return [];
  };

  const navigationItems = getNavigationItems();

  const routeFor = (path) => {
    if (path === "home") return user ? `/${user.userType}/dashboard` : "/";
    return { login: "/login", signup: "/signup", "profile-settings": "/profile-settings", "account-settings": "/account-settings" }[path] || path;
  };
  const closeMenus = () => { setIsMenuOpen(false); setIsUserMenuOpen(false); };

  const handleLogout = async () => {
    setIsMenuOpen(false);
    setIsUserMenuOpen(false);
    if (onLogout) {
      await onLogout();
    } else {
      await logout();
      navigate("/");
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
    <header className="fixed top-0 left-0 right-0 z-50 bg-dark-800/95 backdrop-blur-xl border-b border-dark-700/50 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo & Navigation */}
          <div className="flex items-center gap-8">
            <Link
              to={routeFor("home")} onClick={closeMenus}
              className="text-2xl font-bold gradient-text hover:opacity-80 transition-opacity"
            >
              JobBridge
            </Link>

            {/* Desktop Navigation */}
            <nav className="hidden md:flex items-center space-x-1" aria-label="Primary navigation">
              {navigationItems.map((item) => (
                <Link
                  key={item.path}
                  to={routeFor(item.path)} onClick={closeMenus}
                  aria-current={location.pathname === item.path ? "page" : undefined}
                  className={`px-3 py-2 text-sm font-semibold rounded-lg transition-colors ${
                    location.pathname === item.path
                      ? "bg-primary-500/10 text-primary-600"
                      : "text-slate-400 hover:text-slate-100 hover:bg-dark-700/50"
                  }`}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>

          {/* Desktop Auth Section */}
          <div className="hidden md:flex items-center gap-3">
            <button
              onClick={toggleTheme}
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-slate-400 hover:bg-dark-700/50 hover:text-slate-100 transition-colors"
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            >
              {theme === "dark" ? <Sun size={19} /> : <Moon size={19} />}
            </button>
            {user ? (
              <>
                {/* Notification Bell */}
                <div className="relative">
                  <button
                    onClick={() => setIsNotificationOpen(true)}
                    aria-label="Notifications"
                    className={`relative p-2 rounded-lg transition-all ${
                      unreadCount > 0
                        ? "text-primary-400 bg-primary-500/10 hover:bg-primary-500/20"
                        : "text-slate-400 hover:text-slate-200 hover:bg-dark-700/50"
                    }`}
                  >
                    <svg
                      className="w-5 h-5"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                      />
                    </svg>
                    {unreadCount > 0 && (
                      <>
                        <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center font-bold shadow-lg">
                          {unreadCount > 99 ? "99+" : unreadCount}
                        </span>
                        <span className="absolute -top-1 -right-1 bg-red-500 rounded-full w-5 h-5 animate-ping"></span>
                      </>
                    )}
                  </button>
                </div>

                {/* Quick Action Button - Post Job for Employers */}
                {user.userType === "employer" && (
                  <Link
                    to={routeFor("post-job")} onClick={closeMenus}
                    className="btn-primary px-4 py-2 text-sm flex items-center gap-2"
                  >
                    <svg
                      className="w-4 h-4"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 4v16m8-8H4"
                      />
                    </svg>
                    Post Job
                  </Link>
                )}

                {/* Admin Badge */}
                {user.userType === "admin" && (
                  <span className="px-3 py-1 bg-red-500/20 text-red-400 text-xs font-semibold rounded-full border border-red-500/30">
                    ADMIN
                  </span>
                )}

                {/* User Menu */}
                <div className="relative">
                  <button
                    onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                    className="flex items-center gap-3 px-3 py-2 hover:bg-dark-700/50 rounded-lg transition-all"
                  >
                    <div className="w-8 h-8 bg-gradient-to-br from-primary-500 to-primary-600 rounded-full flex items-center justify-center text-white font-semibold text-sm overflow-hidden">
                      {user.profile?.avatar ? (
                        <img
                          key={`${user.profile.avatar}-${avatarUpdateCounter}`} // Force re-render on URL change
                          src={`http://localhost:5000${user.profile.avatar}`}
                          alt="Profile"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <>
                          {user.firstName?.[0]}
                          {user.lastName?.[0]}
                        </>
                      )}
                    </div>
                    <div className="text-left">
                      <p className="text-sm font-medium text-slate-200">
                        {user.firstName} {user.lastName}
                      </p>
                      <p className="text-xs text-slate-400 capitalize">
                        {user.userType}
                      </p>
                    </div>
                    <svg
                      className={`w-4 h-4 text-slate-400 transition-transform ${
                        isUserMenuOpen ? "rotate-180" : ""
                      }`}
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M19 9l-7 7-7-7"
                      />
                    </svg>
                  </button>

                  {/* User Dropdown Menu */}
                  {isUserMenuOpen && (
                    <div className="absolute right-0 mt-2 w-56 bg-dark-800 border border-dark-700 rounded-lg shadow-xl py-2">
                      <Link
                        to={routeFor("profile-settings")} onClick={closeMenus}
                        className="w-full text-left px-4 py-2 text-sm text-slate-300 hover:bg-dark-700/50 hover:text-white transition-colors flex items-center gap-2"
                      >
                        <svg
                          className="w-4 h-4"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                          />
                        </svg>
                        Profile Settings
                      </Link>
                      <Link
                        to={routeFor("account-settings")} onClick={closeMenus}
                        className="w-full text-left px-4 py-2 text-sm text-slate-300 hover:bg-dark-700/50 hover:text-white transition-colors flex items-center gap-2"
                      >
                        <svg
                          className="w-4 h-4"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
                          />
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                          />
                        </svg>
                        Account Settings
                      </Link>
                      <div className="my-1 border-t border-dark-700"></div>
                      <button
                        onClick={handleLogout}
                        className="w-full text-left px-4 py-2 text-sm text-red-400 hover:bg-red-400/10 hover:text-red-300 transition-colors flex items-center gap-2"
                      >
                        <svg
                          className="w-4 h-4"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                          />
                        </svg>
                        Logout
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <>
                {!(import.meta.env.VITE_PORTFOLIO_GUEST === "true") && <Link
                  to={routeFor("login")} onClick={closeMenus}
                  className="px-4 py-2 text-sm font-medium text-slate-300 hover:text-white transition-colors"
                >
                  Sign In
                </Link>}
                <Link
                  to={routeFor("signup")} onClick={closeMenus}
                  className="btn-primary px-5 py-2 text-sm"
                >
                  {import.meta.env.VITE_PORTFOLIO_GUEST === "true" ? "Guest access" : "Get Started"}
                </Link>
              </>
            )}
          </div>

          {/* Mobile menu button */}
          <div className="flex items-center gap-1 md:hidden">
            <button
              onClick={toggleTheme}
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-slate-400 hover:bg-dark-700/50 hover:text-slate-100 transition-colors"
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            >
              {theme === "dark" ? <Sun size={19} /> : <Moon size={19} />}
            </button>
            <button
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="p-2 text-slate-300 hover:text-slate-100 hover:bg-dark-700/50 rounded-lg transition-all"
              aria-label={isMenuOpen ? "Close navigation" : "Open navigation"}
              aria-expanded={isMenuOpen}
            >
            <svg
              className="h-6 w-6"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              {isMenuOpen ? (
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              ) : (
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 6h16M4 12h16M4 18h16"
                />
              )}
            </svg>
            </button>
          </div>
        </div>

        {/* Mobile Navigation */}
        {isMenuOpen && (
          <div className="md:hidden py-4 border-t border-dark-700/50">
            <div className="flex flex-col space-y-1">
              {navigationItems.map((item) => (
                <Link
                  key={item.path}
                  to={routeFor(item.path)} onClick={closeMenus}
                  aria-current={location.pathname === item.path ? "page" : undefined}
                  className={`text-left px-4 py-2.5 text-sm font-semibold rounded-lg transition-colors ${
                    location.pathname === item.path
                      ? "bg-primary-500/10 text-primary-600"
                      : "text-slate-300 hover:text-slate-100 hover:bg-dark-700/50"
                  }`}
                >
                  {item.label}
                </Link>
              ))}

              {user ? (
                <>
                  <div className="pt-3 mt-3 border-t border-dark-700/50">
                    <div className="flex items-center gap-3 px-4 py-2.5 mb-1">
                      <div className="w-10 h-10 bg-gradient-to-br from-primary-500 to-primary-600 rounded-full flex items-center justify-center text-white font-semibold overflow-hidden">
                        {user.profile?.avatar ? (
                          <img
                            key={`${user.profile.avatar}-${avatarUpdateCounter}`} // Force re-render on URL change
                            src={`http://localhost:5000${user.profile.avatar}`}
                            alt="Profile"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <>
                            {user.firstName?.[0]}
                            {user.lastName?.[0]}
                          </>
                        )}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-slate-200">
                          {user.firstName} {user.lastName}
                        </p>
                        <p className="text-xs text-slate-400 capitalize">
                          {user.userType}
                        </p>
                      </div>
                    </div>
                    <Link
                      to={routeFor("profile-settings")} onClick={closeMenus}
                      className="w-full text-left px-4 py-2.5 text-sm font-medium text-slate-300 hover:text-white hover:bg-dark-700/50 rounded-lg transition-all"
                    >
                      Profile Settings
                    </Link>
                    <button
                      onClick={handleLogout}
                      className="w-full text-left px-4 py-2.5 text-sm font-medium text-red-400 hover:text-red-300 hover:bg-red-400/10 rounded-lg transition-all"
                    >
                      Logout
                    </button>
                  </div>
                </>
              ) : (
                <div className="pt-3 mt-3 border-t border-dark-700/50 space-y-1">
                  {!(import.meta.env.VITE_PORTFOLIO_GUEST === "true") && <Link
                    to={routeFor("login")} onClick={closeMenus}
                    className="w-full text-left px-4 py-2.5 text-sm font-medium text-slate-300 hover:text-white hover:bg-dark-700/50 rounded-lg transition-all"
                  >
                    Sign In
                  </Link>}
                  <Link
                    to={routeFor("signup")} onClick={closeMenus}
                    className="w-full btn-primary text-sm py-2.5"
                  >
                    {import.meta.env.VITE_PORTFOLIO_GUEST === "true" ? "Guest access" : "Get Started"}
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Notification Center */}
      <NotificationCenter
        isOpen={isNotificationOpen}
        onClose={() => setIsNotificationOpen(false)}
      />
    </header>
  );
}

export default Header;
