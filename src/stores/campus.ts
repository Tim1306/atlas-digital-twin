import { defineStore } from "pinia";
export const useCampusStore = defineStore("campus", {
  state: () => ({ deviceCount: 0, alarmCount: 0, story: "" }),
});
