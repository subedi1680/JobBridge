const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// Helper function to get auth token from sessionStorage (clears when browser closes)
const getAuthToken = () => {
  return sessionStorage.getItem("jobbridge_token");
};

// Helper function to set auth token in sessionStorage (clears when browser closes)
const setAuthToken = (token) => {
  // Always use sessionStorage for better security
  sessionStorage.setItem("jobbridge_token", token);
  // Clear any existing localStorage token for cleanup
  localStorage.removeItem("jobbridge_token");
};

// Helper function to remove auth token from sessionStorage
const removeAuthToken = () => {
  sessionStorage.removeItem("jobbridge_token");
  // Also clear localStorage for cleanup
  localStorage.removeItem("jobbridge_token");
};

// Helper function to make API requests
const apiRequest = async (endpoint, options = {}) => {
  const url = `${API_BASE_URL}${endpoint}`;
  const token = getAuthToken();

  const config = {
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
    ...options,
  };

  // Add auth token if available
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  try {
    const response = await fetch(url, config);
    const data = await response.json();

    if (!response.ok) {
      // Handle token expiration
      if (response.status === 401 && data.code === "TOKEN_EXPIRED") {
        removeAuthToken();
        window.location.href = "/login";
        throw new Error("Session expired. Please login again.");
      }

      throw new Error(data.message || "An error occurred");
    }

    return data;
  } catch (error) {
    console.error("API Request Error:", error);
    throw error;
  }
};

// Auth API functions
export const authAPI = {
  // Register new user (sends PIN to email)
  signup: async (userData) => {
    const response = await apiRequest("/auth/signup", {
      method: "POST",
      body: JSON.stringify(userData),
    });

    // Note: No token on signup, only after email verification
    return response;
  },

  // Verify email with PIN
  verifyEmail: async (verificationData) => {
    const response = await apiRequest("/auth/verify-email", {
      method: "POST",
      body: JSON.stringify(verificationData),
    });

    if (response.success && response.data.token) {
      setAuthToken(response.data.token);
    }

    return response;
  },

  // Resend verification PIN
  resendPin: async (emailData) => {
    const response = await apiRequest("/auth/resend-pin", {
      method: "POST",
      body: JSON.stringify(emailData),
    });

    return response;
  },

  // Login user
  login: async (credentials) => {
    const guest = import.meta.env.VITE_PORTFOLIO_GUEST === "true";
    const response = await apiRequest(guest ? "/auth/guest" : "/auth/login", {
      method: "POST",
      body: JSON.stringify(guest ? {} : credentials),
    });

    if (response.success && response.data.token) {
      setAuthToken(response.data.token);
    }

    return response;
  },

  // Logout user
  logout: async () => {
    try {
      await apiRequest("/auth/logout", {
        method: "POST",
      });
    } catch (error) {
      console.error("Logout error:", error);
    } finally {
      removeAuthToken();
    }
  },

  // Get current user profile
  getProfile: async () => {
    return await apiRequest("/auth/me");
  },

  // Refresh token
  refreshToken: async () => {
    const response = await apiRequest("/auth/refresh", {
      method: "POST",
    });

    if (response.success && response.data.token) {
      setAuthToken(response.data.token);
    }

    return response;
  },

  // Forgot password - request reset link
  forgotPassword: async (emailData) => {
    return await apiRequest("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify(emailData),
    });
  },

  // Reset password with token
  resetPassword: async (resetData) => {
    return await apiRequest("/auth/reset-password", {
      method: "POST",
      body: JSON.stringify(resetData),
    });
  },

  // Verify reset token
  verifyResetToken: async (token) => {
    return await apiRequest(`/auth/verify-reset-token/${token}`);
  },
};

// User API functions
export const userAPI = {
  // Get user profile
  getProfile: async () => {
    return await apiRequest("/users/profile");
  },

  // Update user profile
  updateProfile: async (profileData) => {
    return await apiRequest("/users/profile", {
      method: "PUT",
      body: JSON.stringify(profileData),
    });
  },

  // Change password
  changePassword: async (passwordData) => {
    return await apiRequest("/users/change-password", {
      method: "PUT",
      body: JSON.stringify(passwordData),
    });
  },

  // Deactivate account
  deactivateAccount: async () => {
    return await apiRequest("/users/account", {
      method: "DELETE",
    });
  },
};

// Job API functions
export const jobAPI = {
  // Get all jobs with filters
  getJobs: async (filters = {}) => {
    const queryParams = new URLSearchParams(filters);
    return await apiRequest(`/jobs?${queryParams}`);
  },

  // Get single job
  getJob: async (jobId) => {
    return await apiRequest(`/jobs/${jobId}`);
  },

  // Create job (employer only)
  createJob: async (jobData) => {
    return await apiRequest("/jobs", {
      method: "POST",
      body: JSON.stringify(jobData),
    });
  },

  // Update job (employer only)
  updateJob: async (jobId, jobData) => {
    return await apiRequest(`/jobs/${jobId}`, {
      method: "PUT",
      body: JSON.stringify(jobData),
    });
  },

  // Delete job (employer only)
  deleteJob: async (jobId) => {
    return await apiRequest(`/jobs/${jobId}`, {
      method: "DELETE",
    });
  },

  // Get employer's jobs
  getMyJobs: async (filters = {}) => {
    const queryParams = new URLSearchParams(filters);
    return await apiRequest(`/jobs/employer/my-jobs?${queryParams}`);
  },
};

// Application API functions
export const applicationAPI = {
  // Apply for a job
  apply: async (applicationData) => {
    return await apiRequest("/applications", {
      method: "POST",
      body: JSON.stringify(applicationData),
    });
  },

  // Get job seeker's applications
  getMyApplications: async (filters = {}) => {
    const queryParams = new URLSearchParams(filters);
    return await apiRequest(`/applications/my-applications?${queryParams}`);
  },

  // Get employer's received applications
  getReceivedApplications: async (filters = {}) => {
    const queryParams = new URLSearchParams(filters);
    return await apiRequest(`/applications/employer/received?${queryParams}`);
  },

  // Get single application
  getApplication: async (applicationId) => {
    return await apiRequest(`/applications/${applicationId}`);
  },

  // Update application status (employer only)
  updateStatus: async (applicationId, statusData) => {
    return await apiRequest(`/applications/${applicationId}/status`, {
      method: "PUT",
      body: JSON.stringify(statusData),
    });
  },

  // Withdraw application (job seeker only)
  withdraw: async (applicationId) => {
    return await apiRequest(`/applications/${applicationId}/withdraw`, {
      method: "PUT",
    });
  },

  // Get application stats (employer only)
  getStats: async () => {
    return await apiRequest("/applications/stats/employer");
  },
};

// Utility functions
export const authUtils = {
  isAuthenticated: () => {
    return !!getAuthToken();
  },

  getToken: getAuthToken,
  setToken: setAuthToken,
  removeToken: removeAuthToken,

  // Get user data from token (basic decode - not secure, just for UI)
  getUserFromToken: () => {
    const token = getAuthToken();
    if (!token) return null;

    try {
      const payload = JSON.parse(atob(token.split(".")[1]));
      return payload;
    } catch (error) {
      console.error("Error decoding token:", error);
      return null;
    }
  },
};

// Conversation API functions
export const conversationAPI = {
  // Create a new conversation for an application
  createConversation: async (applicationId) => {
    return await apiRequest("/conversations", {
      method: "POST",
      body: JSON.stringify({ applicationId }),
    });
  },

  // Get all conversations for the current user
  getConversations: async (filters = {}) => {
    const queryParams = new URLSearchParams(filters).toString();
    return await apiRequest(
      `/conversations${queryParams ? `?${queryParams}` : ""}`,
    );
  },

  // Get a specific conversation
  getConversation: async (conversationId) => {
    return await apiRequest(`/conversations/${conversationId}`);
  },

  // Archive a conversation
  archiveConversation: async (conversationId) => {
    return await apiRequest(`/conversations/${conversationId}/archive`, {
      method: "PUT",
    });
  },

  // Unarchive a conversation
  unarchiveConversation: async (conversationId) => {
    return await apiRequest(`/conversations/${conversationId}/unarchive`, {
      method: "PUT",
    });
  },
};

// Message API functions
export const messageAPI = {
  // Get messages for a conversation
  getMessages: async (conversationId, params = {}) => {
    const queryParams = new URLSearchParams(params).toString();
    return await apiRequest(
      `/conversations/${conversationId}/messages${queryParams ? `?${queryParams}` : ""}`,
    );
  },

  // Send a message (fallback for WebSocket)
  sendMessage: async (conversationId, messageData) => {
    return await apiRequest(`/conversations/${conversationId}/messages`, {
      method: "POST",
      body: JSON.stringify(messageData),
    });
  },

  // Search messages
  searchMessages: async (query) => {
    return await apiRequest(`/messages/search?q=${encodeURIComponent(query)}`);
  },
};

// Attachment API functions
export const attachmentAPI = {
  // Upload an attachment
  uploadAttachment: async (file, conversationId) => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("conversationId", conversationId);

    return await apiRequest("/attachments", {
      method: "POST",
      headers: {}, // Let browser set Content-Type for FormData
      body: formData,
    });
  },

  // Get allowed file types
  getAllowedFileTypes: async () => {
    return await apiRequest("/attachments/types/allowed");
  },
};

export default {
  authAPI,
  userAPI,
  jobAPI,
  applicationAPI,
  conversationAPI,
  messageAPI,
  attachmentAPI,
  authUtils,
};
