/** API origin, without a trailing slash. Socket.io connects to the same origin. */
export const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/+$/, "");

export const CONTACT_EMAIL = import.meta.env.VITE_CONTACT_EMAIL || "hello@task-manager.app";
