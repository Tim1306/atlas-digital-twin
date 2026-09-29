import { defineStore } from "pinia";
export type Role = "admin" | "operator" | "viewer";
const sessionKey = "atlas-session-role";
function restoreRole(): Role | null {
  try {
    const role = sessionStorage.getItem(sessionKey);
    return role === "admin" || role === "operator" || role === "viewer"
      ? role
      : null;
  } catch {
    return null;
  }
}
export const useAuthStore = defineStore("auth", {
  state: () => {
    const role = restoreRole();
    return { role, session: role ? `demo-${role}` : "" };
  },
  actions: {
    login(role: Role) {
      try {
        sessionStorage.setItem(sessionKey, role);
      } catch {
        // Storage restrictions leave this session in memory only.
      }
      this.role = role;
      this.session = `demo-${role}`;
    },
    logout() {
      try {
        sessionStorage.removeItem(sessionKey);
      } catch {
        // Always clear the active session when browser storage is unavailable.
      }
      this.role = null;
      this.session = "";
    },
    allows(roles: Role[]) {
      return this.role !== null && roles.includes(this.role);
    },
  },
});
