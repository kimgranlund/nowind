import { badge } from "./parts/badge.jsx";

const app = document.getElementById("app");
app.innerHTML = `<button class="inline-flex items-center h-8 px-4 rounded-sm state border border-transparent bg-accent-1-9 fg-accent-1-contrast text-base"><span>Save</span></button>${badge("success")}`;
app.style.setProperty("--x", "20%");
