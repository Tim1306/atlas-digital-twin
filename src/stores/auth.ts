import { defineStore } from "pinia";
export type Role = "admin" | "operator" | "viewer";
export const useAuthStore = defineStore("auth", {
  state: () => ({ role: null as Role | null, session: "" }),
  actions: {
    login(role: Role) {
      this.role = role;
      this.session = `demo-${role}`;
    },
    logout() {
      this.$reset();
    },
    allows(roles: Role[]) {
      return this.role !== null && roles.includes(this.role);
    },
  },
});
