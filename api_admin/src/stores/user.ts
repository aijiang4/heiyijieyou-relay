import { defineStore } from "pinia";
import { ref } from "vue";

export default defineStore(
  "user",
  () => {
    const token = ref(localStorage.getItem("token"));
    const clearToken = () => {
      token.value = null;
      localStorage.removeItem("token");
    };
    return { token, clearToken };
  },
  { persist: true },
);