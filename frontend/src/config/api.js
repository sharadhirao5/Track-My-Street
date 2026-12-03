
const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

const AI_BASE_URL = (
  import.meta.env.VITE_AI_API_URL || "http://localhost:5001"
).replace(/\/+$/, "");

export const API_ROOT = `${API_BASE_URL}/api`;

export { API_BASE_URL, AI_BASE_URL };
