// Utility function to show toasts from anywhere in the app
export const showToast = (message, type = "success", duration = 4000) => {
  const event = new CustomEvent("showToast", {
    detail: { message, type, duration },
  });
  window.dispatchEvent(event);
};

