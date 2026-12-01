const saved = localStorage.getItem("theme");
const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;

document.documentElement.setAttribute(
  "data-theme",
  saved || (prefersDark ? "dark" : "light"),
);
document.documentElement.classList.add("js");

document.addEventListener("DOMContentLoaded", function () {
  const toggle = document.getElementById("theme-toggle");

  toggle.addEventListener("click", function () {
    const current = document.documentElement.getAttribute("data-theme");
    const next = current === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("theme", next);
  });
});
