// 1. Phone menu
const menuBtn = document.getElementById("menu-toggle");
const nav = document.querySelector(".nav");

menuBtn.addEventListener("click", function () {
  const isOpen = nav.classList.toggle("nav--open");
  menuBtn.setAttribute("aria-expanded", isOpen);
});

document.querySelectorAll(".links a").forEach(function (link) {
  link.addEventListener("click", function () {
    nav.classList.remove("nav--open");
    menuBtn.setAttribute("aria-expanded", "false");
  });
});

// 2. Fade in sections as they scroll into view
const observer = new IntersectionObserver(
  function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        observer.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.15 },
);

document.querySelectorAll(".reveal").forEach(function (section) {
  observer.observe(section);
});

// 3. Contact form (front end only for now)
const form = document.getElementById("contact-form");
const note = document.getElementById("form-note");

form.addEventListener("submit", function (event) {
  event.preventDefault();

  note.textContent = "Thank you! We will get back to you soon.";
  note.classList.add("form-note--success");
  form.reset();

  setTimeout(function () {
    note.textContent = "";
    note.classList.remove("form-note--success");
  }, 5000);
});
