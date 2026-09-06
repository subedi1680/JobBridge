export const resolveTheme = (savedTheme) =>
  savedTheme === "light" || savedTheme === "dark"
    ? savedTheme
    : "light";

export const nextTheme = (theme) => (theme === "dark" ? "light" : "dark");
