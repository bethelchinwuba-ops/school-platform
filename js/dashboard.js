// After signing in, everyone lands on /dashboard.html. This script sends each
// person to the portal that matches their role. Portals that are not built
// yet show a short message instead.

const token = sessionStorage.getItem("authToken");

if (!token) {
  window.location.replace("/signin.html");
} else {
  const user = JSON.parse(sessionStorage.getItem("authUser") || "{}");
  const memberships = Array.isArray(user.memberships) ? user.memberships : [];
  const roles = [...new Set(memberships.map((membership) => membership.role).filter(Boolean))];

  if (user.mustChangePassword) {
    window.location.replace("/change-password.html");
  } else {

  // Add a line here each time a portal is built.
  const portalFor = {
    SUPER_ADMIN: "/platform-admin/dashboard.html",
    SCHOOL_ADMIN: "/admin/dashboard.html",
    TEACHER: "/teacher/dashboard.html",
    STUDENT: "/student/dashboard.html",
    PARENT: "/parent/dashboard.html",
  };

  if (!roles.length) {
    window.location.replace("/parent/link.html");
  } else if (roles.length === 1 && portalFor[roles[0]]) {
    window.location.replace(portalFor[roles[0]]);
  } else {
    document.getElementById("who").textContent =
      user.fullName || user.name || user.email || "there";
    document.getElementById("dashboard-message").textContent = roles.length > 1
       ? "This account is connected to more than one portal role. For your security, ask the school to correct the account before signing in."
      : "This account does not have a supported school portal yet. Contact your school administrator.";

    document.getElementById("logout").addEventListener("click", () => {
      sessionStorage.removeItem("authToken");
      sessionStorage.removeItem("authUser");
      sessionStorage.removeItem("demoMode");
      window.location.href = "/signin.html";
    });
  }
  }
}
