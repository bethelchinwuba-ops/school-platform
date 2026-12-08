// After signing in, everyone lands on /dashboard.html. This script sends each
// person to the portal that matches their role. Portals that are not built
// yet show a short message instead.

const token = sessionStorage.getItem("authToken");

if (!token) {
  window.location.replace("/signin.html");
} else {
  const user = JSON.parse(sessionStorage.getItem("authUser") || "{}");
  const role = user.memberships?.[0]?.role;

  // Add a line here each time a portal is built.
  const portalFor = {
    SUPER_ADMIN: "/platform-admin/dashboard.html",
    SCHOOL_ADMIN: "/admin/dashboard.html",
    TEACHER: "/teacher/dashboard.html",
    STUDENT: "/student/dashboard.html",
    PARENT: "/parent/dashboard.html",
  };

  if (portalFor[role]) {
    window.location.replace(portalFor[role]);
  } else if (!user.memberships?.length) {
    window.location.replace("/parent/link.html");
  } else {
    document.getElementById("who").textContent =
      user.fullName || user.name || user.email || "there";

    document.getElementById("logout").addEventListener("click", () => {
      sessionStorage.removeItem("authToken");
      sessionStorage.removeItem("authUser");
      sessionStorage.removeItem("demoMode");
      window.location.href = "/signin.html";
    });
  }
}
