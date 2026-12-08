// ===== Shared portal shell =====
// Every portal page (admin, teacher, student, parent) calls initPortal().
// The page says which portal it is with two attributes on <body>:
//   <body data-role="SCHOOL_ADMIN" data-page="dashboard">

import { getPortalNotifications, markPortalNotificationsRead } from "/js/store.js";

const ROLE_LABEL = {
  SUPER_ADMIN: "Platform admin",
  SCHOOL_ADMIN: "School admin",
  TEACHER: "Teacher",
  STUDENT: "Student",
  PARENT: "Parent",
};

// ready: false shows the item as "Soon". When a page is built, change it to true.
const MENUS = {
  SUPER_ADMIN: [
    { title: "Platform", items: [
      { key: "dashboard", label: "Overview", href: "/platform-admin/dashboard.html", icon: "home", ready: true },
      { key: "schools", label: "Schools", href: "/platform-admin/schools.html", icon: "classes", ready: true },
      { key: "usage", label: "Usage and logins", href: "/platform-admin/usage.html", icon: "reports", ready: true },
    ] },
    { title: "Management", items: [
      { key: "security", label: "Security", href: "/platform-admin/security.html", icon: "settings", ready: true },
    ] },
  ],

  SCHOOL_ADMIN: [
    { title: "Overview", items: [
      { key: "dashboard", label: "Dashboard", href: "/admin/dashboard.html", icon: "home", ready: true },
    ] },
    { title: "People", items: [
      { key: "students", label: "Students", href: "/admin/students.html", icon: "students", ready: true },
      { key: "families", label: "Family access", href: "/admin/families.html", icon: "inbox", ready: true },
      { key: "teachers", label: "Teachers", href: "/admin/teachers.html", icon: "teachers", ready: true },
      { key: "roles", label: "Admin roles", href: "/admin/roles.html", icon: "settings", ready: true },
    ] },
    { title: "Academics", items: [
      { key: "classes", label: "Classes", href: "/admin/classes.html", icon: "classes", ready: true },
      { key: "subjects", label: "Subjects", href: "/admin/subjects.html", icon: "subjects", ready: true },
      { key: "calendar", label: "Academic calendar", href: "/admin/calendar.html", icon: "calendar", ready: true },
      { key: "timetable", label: "Class timetable", href: "/admin/timetable.html", icon: "calendar", ready: true },
      { key: "attendance", label: "Attendance", href: "/admin/attendance.html", icon: "attendance", ready: true },
      { key: "attendance-events", label: "Attendance events", href: "/admin/attendance-events.html", icon: "calendar", ready: true },
      { key: "results", label: "Results", href: "/admin/results.html", icon: "results", ready: true },
      { key: "promotion", label: "Promotion", href: "/admin/promotion.html", icon: "promotion", ready: true },
    ] },
    { title: "Insights", items: [
      { key: "reports", label: "Reports", href: "/admin/reports.html", icon: "reports", ready: true },
    ] },
    { title: "School", items: [
      { key: "notices", label: "Notices and meetings", href: "/admin/notices.html", icon: "bell", ready: true },
      { key: "requests", label: "Change requests", href: "/admin/requests.html", icon: "inbox", ready: true },
      { key: "activity", label: "Activity log", href: "/admin/activity.html", icon: "list", ready: true },
      { key: "settings", label: "Settings", href: "/admin/settings.html", icon: "settings", ready: true },
    ] },
  ],

  TEACHER: [
    { title: "Teaching", items: [
      { key: "dashboard", label: "Dashboard", href: "/teacher/dashboard.html", icon: "home", ready: true },
      { key: "attendance", label: "Attendance sessions", href: "/teacher/attendance.html", icon: "attendance", ready: true },
      { key: "assessments", label: "Assessments", href: "/teacher/assessments.html", icon: "assessments", ready: true },
      { key: "compile", label: "Compile results", href: "/teacher/results.html", icon: "results", ready: true },
      { key: "settings", label: "Settings", href: "/teacher/settings.html", icon: "settings", ready: true },
    ] },
  ],

  STUDENT: [
    { title: "My school", items: [
      { key: "dashboard", label: "Dashboard", href: "/student/dashboard.html", icon: "home", ready: true },
      { key: "progress", label: "My progress", href: "/student/progress.html", icon: "reports", ready: true },
      { key: "results", label: "Results", href: "/student/results.html", icon: "results", ready: true },
      { key: "settings", label: "Settings", href: "/student/settings.html", icon: "settings", ready: true },
    ] },
  ],

  PARENT: [
    { title: "My children", items: [
      { key: "dashboard", label: "Family dashboard", href: "/parent/dashboard.html", icon: "home", ready: true },
      { key: "notices", label: "Notices and meetings", href: "/parent/dashboard.html#parent-notices", icon: "bell", ready: true },
      { key: "progress", label: "Child progress", href: "/parent/dashboard.html#child-progress", icon: "reports", ready: true },
      { key: "settings", label: "Settings", href: "/parent/settings.html", icon: "settings", ready: true },
    ] },
  ],
};

// Simple line icons, 24x24. These strings are fixed text written here,
// never user data, so it is safe to place them with innerHTML below.
const ICON_PATHS = {
  home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5 10.5V20h14v-9.5"/>',
  students: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16 5.2a3 3 0 0 1 0 5.6"/><path d="M18 14.4c2 .8 3.5 2.8 3.5 5.6"/>',
  teachers: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-3.9 3.1-7 7-7s7 3.1 7 7"/>',
  classes: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  subjects: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  attendance: '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.8 2.8 5.7-5.8"/>',
  results: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  assessments: '<path d="M9 4h6v3H9z"/><path d="M7 5.5H6a2 2 0 0 0-2 2V20a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5a2 2 0 0 0-2-2h-1"/><path d="M8 13h8M8 17h5"/>',
  reports: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  promotion: '<circle cx="12" cy="12" r="9"/><path d="M12 16V8M8.5 11.5 12 8l3.5 3.5"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  inbox: '<path d="M4 13V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v7"/><path d="M4 13h5l1 2h4l1-2h5v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
  settings: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
};

// ---------- Small helpers (also used by the page scripts) ----------

// Make an element. Text is added with textContent, so it can never run as code.
export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function initials(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0].charAt(0);
  const last = parts.length > 1 ? parts[parts.length - 1].charAt(0) : "";
  return (first + last).toUpperCase();
}

export function animateNumber(node, target, suffix = "") {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (reduce || target === 0) {
    node.textContent = target + suffix;
    return;
  }

  const duration = 900;
  const start = performance.now();

  function frame(now) {
    const progress = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    node.textContent = Math.round(target * eased) + suffix;
    if (progress < 1) requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

function svgIcon(name) {
  const wrap = el("span", "ico");
  wrap.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    (ICON_PATHS[name] || "") +
    "</svg>";
  return wrap;
}

let toastTimer;

export function toast(message) {
  let node = document.getElementById("toast");

  if (!node) {
    node = el("div", "toast");
    node.id = "toast";
    node.setAttribute("role", "status");
    node.setAttribute("aria-live", "polite");
    document.body.appendChild(node);
  }

  node.textContent = message;
  node.classList.add("toast--show");

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.remove("toast--show"), 2600);
}

export function signOut() {
  ["authToken", "authUser", "demoMode"].forEach((key) => sessionStorage.removeItem(key));
  window.location.href = "/signin.html";
}

// ---------- Session and role check ----------
// TEMPORARY: the session is the one saved by signin.js. The final version
// asks the server who the user is. A check in the browser is only for
// convenience: real protection must always be done by the server.

function readSession() {
  try {
    if (sessionStorage.getItem("demoMode") === "1") {
      ["authToken", "authUser", "demoMode"].forEach((key) => sessionStorage.removeItem(key));
      return null;
    }
    const token = sessionStorage.getItem("authToken");
    const user = JSON.parse(sessionStorage.getItem("authUser") || "null");
    return token && user ? { token, user } : null;
  } catch (error) {
    return null;
  }
}

function requireRole(role) {
  const session = readSession();
  const membership = session?.user?.memberships?.[0];

  if (!session || !membership) {
    window.location.replace("/signin.html");
    return null;
  }

  if (membership.role !== role) {
    window.location.replace("/dashboard.html");
    return null;
  }

  return { user: session.user, membership };
}

// ---------- Building the shell ----------

function buildSidebar(role, page, session) {
  const nav = document.getElementById("sidebar-nav");
  nav.replaceChildren();

  (MENUS[role] || []).forEach((group) => {
    const section = el("div", "nav-group");
    section.append(el("p", "nav-group__title", group.title));

    group.items.forEach((item) => {
      const link = el("a", "nav-link");
      link.append(svgIcon(item.icon), el("span", "", item.label));

      if (item.ready) {
        link.href = item.href;
        if (item.key === page) link.setAttribute("aria-current", "page");
      } else {
        link.href = "#";
        link.classList.add("nav-link--soon");
        link.dataset.soon = item.label;
        link.append(el("span", "nav-link__tag", "Soon"));
      }

      section.append(link);
    });

    nav.append(section);
  });

  const chip = document.getElementById("school-chip");
  const school = session.membership.school;

  chip.replaceChildren(
    el("strong", "", role === "SUPER_ADMIN" ? "School Platform" : school?.name || "Your school"),
    el("span", "", role === "SUPER_ADMIN" ? "Global operations" : school?.type
      ? (/school$/i.test(school.type) ? school.type : school.type.charAt(0) + school.type.slice(1).toLowerCase() + " school")
      : "")
  );
}

function buildUser(session) {
  const name = session.user.fullName || session.user.email || "User";

  document.getElementById("avatar").textContent = initials(name);
  document.getElementById("user-name").textContent = name;
  document.getElementById("user-role").textContent = session.membership.title || ROLE_LABEL[session.membership.role] || "";

  const profile = document.querySelector('.menu [data-soon="Profile"]');
  const profileRoute = {
    SUPER_ADMIN: "/platform-admin/security.html",
    SCHOOL_ADMIN: "/admin/settings.html",
    TEACHER: "/teacher/settings.html",
    STUDENT: "/student/settings.html",
    PARENT: "/parent/settings.html",
  }[session.membership.role];
  if (profile && profileRoute) {
    profile.removeAttribute("data-soon");
    profile.addEventListener("click", () => { window.location.href = profileRoute; });
  }

}

function wireInteractions() {
  const portal = document.getElementById("portal");
  const menuBtn = document.getElementById("menu-btn");
  const userBtn = document.getElementById("user-btn");
  const userMenu = document.getElementById("user-menu");

  function setSidebar(open) {
    portal.classList.toggle("portal--menu-open", open);
    menuBtn.setAttribute("aria-expanded", String(open));
  }

  function setUserMenu(open) {
    userMenu.dataset.open = String(open);
    userBtn.setAttribute("aria-expanded", String(open));
  }

  menuBtn.addEventListener("click", () => setSidebar(!portal.classList.contains("portal--menu-open")));
  document.getElementById("scrim").addEventListener("click", () => setSidebar(false));
  document.getElementById("sidebar-nav").addEventListener("click", () => setSidebar(false));

  userBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    setUserMenu(userMenu.dataset.open !== "true");
  });

  document.addEventListener("click", (event) => {
    if (!userMenu.contains(event.target)) setUserMenu(false);

    // Anything marked data-soon shows a friendly message instead of a dead link.
    const soon = event.target.closest("[data-soon]");
    if (soon) {
      event.preventDefault();
      setUserMenu(false);
      toast(soon.dataset.soon + " is coming soon.");
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      setSidebar(false);
      setUserMenu(false);
    }
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 900) setSidebar(false);
  });

  document.getElementById("signout").addEventListener("click", signOut);
  wirePageSearch();
}

function wirePageSearch() {
  const input = document.querySelector(".topbar .search input:disabled");
  const content = document.querySelector("main.content");
  if (!input || !content) return;
  input.disabled = false;
  input.placeholder = "Search this page";
  input.setAttribute("aria-label", "Search this page");
  const heading = content.querySelector(":scope > .page-head");
  const searchable = [...content.children].filter((item) => item !== heading && !item.hidden && !item.matches(".search-empty-notice"));
  const empty = el("p", "search-empty-notice notice", "No matching content on this page.");
  empty.hidden = true;
  empty.setAttribute("role", "status");
  if (heading?.nextSibling) content.insertBefore(empty, heading.nextSibling);
  else content.prepend(empty);
  input.addEventListener("input", () => {
    const query = input.value.trim().toLowerCase();
    let matches = 0;
    searchable.forEach((item) => {
      const visible = !query || item.textContent.toLowerCase().includes(query);
      item.hidden = !visible;
      if (visible) matches += 1;
    });
    empty.hidden = !query || matches > 0;
  });
}

function addIcons() {
  document.querySelectorAll("[data-icon]").forEach((node) => {
    node.prepend(svgIcon(node.dataset.icon));
  });
}

// Call this once from each portal page. Returns the session, or null when
// the visitor is being sent elsewhere.
export function initPortal() {
  const role = document.body.dataset.role;
  const page = document.body.dataset.page;

  const session = requireRole(role);
  if (!session) return null;

  buildSidebar(role, page, session);
  buildUser(session);
  addIcons();
  wireInteractions();
  setupPortalNotifications(session);

  return session;
}

function setupPortalNotifications(session) {
  const button = document.querySelector('button[data-icon="bell"]');
  const topbar = button?.closest(".topbar");
  if (!button || !topbar) return;
  button.removeAttribute("data-soon");
  button.setAttribute("aria-label", "Notifications");
  button.setAttribute("aria-haspopup", "dialog");
  button.setAttribute("aria-expanded", "false");
  const center = el("div", "notification-center");
  const panel = el("section", "notification-popover");
  panel.hidden = true;
  panel.setAttribute("aria-label", "Portal notifications");
  panel.setAttribute("role", "dialog");
  panel.innerHTML = '<div class="notification-popover__head"><div><strong>Notifications</strong><span class="notification-popover__caption">Recent updates for your account</span></div><button class="notification-mark-read" type="button">Mark all read</button></div><div class="notification-list"></div>';
  const badge = el("span", "notification-count");
  badge.hidden = true;
  button.append(badge);
  button.parentNode.insertBefore(center, button);
  center.append(button, panel);

  async function render() {
    const role = session.membership.role;
    const data = await getPortalNotifications(role, session.user.id);
    badge.textContent = data.unread > 9 ? "9+" : String(data.unread);
    badge.hidden = !data.unread;
    button.setAttribute("aria-label", data.unread ? `Notifications, ${data.unread} unread` : "Notifications");
    const list = panel.querySelector(".notification-list");
    list.replaceChildren();
    if (!data.items.length) {
      list.append(el("p", "notification-empty", "You’re all caught up. New school updates will appear here."));
      return;
    }
    data.items.forEach((item) => {
      const link = el("a", `notification-item${item.read ? "" : " notification-item--unread"}`);
      const allowedPrefix = {
        SUPER_ADMIN: "/platform-admin/",
        SCHOOL_ADMIN: "/admin/",
        TEACHER: "/teacher/",
        STUDENT: "/student/",
        PARENT: "/parent/",
      }[role];
      const target = typeof item.href === "string" && item.href.startsWith(allowedPrefix) ? item.href : `${allowedPrefix}dashboard.html`;
      link.href = target;
      const date = item.createdAt ? new Date(item.createdAt).toLocaleString("en-NG", {
        day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Africa/Lagos",
      }) : "Just now";
      link.append(el("strong", "", item.title), el("span", "", item.detail), el("time", "", date));
      list.append(link);
    });
  }

  button.addEventListener("click", async (event) => {
    event.stopPropagation();
    const open = panel.hidden;
    panel.hidden = !open;
    button.setAttribute("aria-expanded", String(open));
    if (open) await render();
  });
  panel.addEventListener("click", async (event) => {
    event.stopPropagation();
    if (event.target.closest(".notification-mark-read")) {
      await markPortalNotificationsRead(session.membership.role, session.user.id);
      await render();
    }
  });
  document.addEventListener("click", (event) => {
    if (!center.contains(event.target)) {
      panel.hidden = true;
      button.setAttribute("aria-expanded", "false");
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      panel.hidden = true;
      button.setAttribute("aria-expanded", "false");
    }
  });
  render();
}
