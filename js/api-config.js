// Use the local backend during development and Render for the deployed site.
(function configureSchoolApi() {
  const isLocalHost = ["localhost", "127.0.0.1"].includes(window.location.hostname);
  const apiBase = isLocalHost
    ? (window.location.port === "5000" ? window.location.origin : "http://127.0.0.1:5000")
    : "https://school-platform-backend-05mb.onrender.com";

  window.SCHOOL_API_BASE_URL = apiBase;
  window.schoolApiUrl = (path) => `${apiBase}${path.startsWith("/") ? path : `/${path}`}`;
})();
