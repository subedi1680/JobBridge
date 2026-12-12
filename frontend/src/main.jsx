// Keep account forms and administrative tools out of the public guest bundle.
if (import.meta.env.VITE_PORTFOLIO_GUEST === "true") {
  import("./guest.jsx")
} else {
  import("./standard.jsx")
}
