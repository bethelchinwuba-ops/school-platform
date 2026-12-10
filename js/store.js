// ===== Live data layer =====
// Portal data comes from authenticated backend routes. Remove the old browser
// preview cache so it cannot be mistaken for school records.

import "./api-config.js";

const KEY = "sp_sample_data_v1";
try { localStorage.removeItem(KEY); } catch (error) { /* Storage may be unavailable. */ }

function load() {
  throw new Error("This section is not connected to live school data yet.");
}
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function liveAuthToken() {
  try {
    if (sessionStorage.getItem("demoMode") === "1") return "";
    return sessionStorage.getItem("authToken") || "";
  } catch (error) {
    return "";
  }
}

export function isLiveSession() {
  return Boolean(liveAuthToken());
}

async function schoolApi(path, options = {}) {
  const token = liveAuthToken();
  if (!token) throw new Error("Sign in to manage your school profile.");
  const response = await fetch(window.schoolApiUrl(path), {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = payload.error || Object.values(payload.errors || {})[0] || "Could not save the school profile.";
    throw new Error(message);
  }
  return payload;
}

function pushAdminActivity(data, title, detail, actor = "School admin") {
  data.adminActivity = Array.isArray(data.adminActivity) ? data.adminActivity : [];
  data.adminActivity.unshift({
    id: globalThis.crypto?.randomUUID?.() || `activity-${Date.now()}`,
    title,
    detail,
    actor: String(actor || "School team"),
    createdAt: new Date().toISOString(),
  });
  data.adminActivity = data.adminActivity.slice(0, 100);
}

function pushAdminNotification(data, title, detail, href, actor = "School admin") {
  data.adminNotifications = Array.isArray(data.adminNotifications) ? data.adminNotifications : [];
  data.adminNotifications.unshift({
    id: globalThis.crypto?.randomUUID?.() || `notification-${Date.now()}`,
    title,
    detail,
    href,
    createdAt: new Date().toISOString(),
    read: false,
  });
  data.adminNotifications = data.adminNotifications.slice(0, 40);
  pushAdminActivity(data, title, detail, actor);
}

export async function getAdminNotifications() {
  await pause(40);
  if (isLiveSession()) {
    const payload = await schoolApi("/api/school/notifications");
    return structuredClone({ items: payload.items || [], unread: Number(payload.unread) || 0 });
  }
  const items = [...(load().adminNotifications || [])]
    .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")))
    .slice(0, 15);
  return structuredClone({ items, unread: items.filter((item) => !item.read).length });
}

export async function markAdminNotificationsRead() {
  if (isLiveSession()) {
    await schoolApi("/api/school/notifications/read", { method: "PATCH" });
    return;
  }
  const data = load();
  data.adminNotifications = (data.adminNotifications || []).map((item) => ({ ...item, read: true }));
  localStorage.setItem(KEY, JSON.stringify(data));
}

export async function getPortalNotifications(role, userId) {
  await pause(35);
  if (role === "SCHOOL_ADMIN" && isLiveSession()) return getAdminNotifications();
  const data = load();
  let items = [];
  if (role === "SCHOOL_ADMIN") {
    items = data.adminNotifications || [];
  } else if (role === "SUPER_ADMIN") {
    items = (data.securityEvents || []).map((event) => ({
      id: event.id,
      title: event.title,
      detail: event.detail,
      createdAt: new Date().toISOString(),
      href: "/platform-admin/security.html",
    }));
  } else {
    const teacher = role === "TEACHER" ? data.teachers.find((item) => item.id === userId) : null;
    const student = role === "STUDENT" ? data.students.find((item) => item.id === userId) : null;
    const childIds = role === "PARENT" ? (data.parentLinks?.[userId] || []) : [];
    const linkedChildren = childIds.map((id) => data.students.find((item) => item.id === id)).filter(Boolean);
    const notices = (data.schoolNotices || []).filter((notice) => {
      if (notice.status !== "Published") return false;
      if (role === "TEACHER") return notice.audience === "All teachers" || notice.audience === "Teachers and families" || (notice.classId && teacher?.classIds.includes(notice.classId));
      if (role === "STUDENT") return ["All families", "Teachers and families"].includes(notice.audience) || notice.classId === student?.classId;
      if (role === "PARENT") return ["All families", "Teachers and families"].includes(notice.audience) || linkedChildren.some((child) => notice.classId === child.classId);
      return false;
    });
    items = notices.map((notice) => ({
      id: notice.id,
      title: notice.title,
      detail: `${notice.type} · ${notice.audience}`,
      createdAt: notice.publishedAt,
      kind: "notice",
      href: role === "PARENT" ? "/parent/dashboard.html#parent-notices" : role === "STUDENT" ? "/student/dashboard.html" : "/teacher/dashboard.html",
    }));
    items.push(...(data.portalNotifications || []).filter((item) => item.targetRole === role && item.targetId === userId));
    const preferences = data.userPreferences?.[userId] || {};
    items = items.filter((item) => item.kind === "result" ? preferences.resultAlerts !== false : item.kind !== "notice" || preferences.schoolNotices !== false);
  }
  const readIds = data.portalNotificationReads?.[`${role}:${userId}`] || [];
  const sorted = [...items].sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || ""))).slice(0, 15)
    .map((item) => ({ ...item, read: role === "SCHOOL_ADMIN" ? Boolean(item.read) : readIds.includes(item.id) }));
  return structuredClone({ items: sorted, unread: sorted.filter((item) => !item.read).length });
}

export async function markPortalNotificationsRead(role, userId) {
  if (role === "SCHOOL_ADMIN") return markAdminNotificationsRead();
  const data = load();
  const snapshot = await getPortalNotifications(role, userId);
  data.portalNotificationReads = data.portalNotificationReads || {};
  data.portalNotificationReads[`${role}:${userId}`] = snapshot.items.map((item) => item.id);
  localStorage.setItem(KEY, JSON.stringify(data));
}

// Real version later: return (await fetch("/api/admin/dashboard")).json()
export async function getAdminDashboard() {
  if (isLiveSession()) {
    const payload = await schoolApi("/api/school/dashboard");
    return structuredClone(payload.dashboard);
  }
  await pause(150); // imitates the network, so loading states are visible
  const data = load();
  syncDashboardStudents(data);
  syncDashboardTeachers(data);
  syncDashboardSubjects(data);
  return structuredClone(data.adminDashboard);
}

// Platform-wide reporting will populate from the platform API when that route is available.
export async function getPlatformOverview() {
  throw new Error("Platform reporting is not connected to live data yet.");
}
export async function getAdminResults() {
  await pause(110);
  if (isLiveSession()) {
    return structuredClone(await schoolApi("/api/school/results"));
  }
  const data = load();
  const reports = {};
  const students = data.students.map((student) => {
    const report = latestPublishedReport(data, student.id);
    const pending = (data.teacherResultSubmissions || []).some((item) => item.classId === student.classId && item.status === "Submitted");
    if (report) reports[student.id] = { term: report.termName, average: report.average, subjects: report.subjects };
    return {
      id: student.id,
      fullName: student.fullName,
      regNo: student.regNo,
      className: student.className,
      publishedTerm: report?.termName || "",
      status: report ? "Published" : pending ? "Submitted for review" : "Not published",
      average: report?.average ?? null,
      subjectCount: report?.subjects?.length || 0,
    };
  });
  return structuredClone({
    students,
    reports,
    teacherSubmissions: [...(data.teacherResultSubmissions || [])].map((item) => ({
      ...item,
      termStatus: data.academicSessions?.flatMap((session) => session.terms || []).find((term) => term.id === item.termId)?.status || "CURRENT",
    })).sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt))),
  });
}

export async function getAdminReports() {
  await pause(100);
  if (isLiveSession()) return structuredClone(await schoolApi("/api/school/reports"));
  const data = load();
  const attendanceWeek = data.adminDashboard.attendanceWeek || [];
  const attendanceAverage = attendanceWeek.length
    ? Math.round(attendanceWeek.reduce((sum, item) => sum + Number(item.percent || 0), 0) / attendanceWeek.length)
    : 0;
  const publishedSubjects = data.studentDashboard.reportResults || [];
  const classEnrollment = data.classes.map((schoolClass) => ({
    name: schoolClass.name,
    section: schoolClass.section,
    students: data.students.filter((student) => student.classId === schoolClass.id).length,
    teachers: data.teachers.filter((teacher) => teacher.classIds.includes(schoolClass.id)).length,
  }));
  return structuredClone({
    stats: {
      students: data.students.length,
      activeStudents: data.students.filter((student) => student.status === "Active").length,
      teachers: data.teachers.filter((teacher) => teacher.status === "Active").length,
      classes: data.classes.length,
      attendanceAverage,
      publishedAverage: data.studentDashboard.stats.average,
      publishedSubjects: publishedSubjects.length,
    },
    attendanceWeek,
    classEnrollment,
    gradeMix: [
      { grade: "A", count: publishedSubjects.filter((item) => item.grade === "A").length },
      { grade: "B", count: publishedSubjects.filter((item) => item.grade === "B").length },
      { grade: "C", count: publishedSubjects.filter((item) => item.grade === "C").length },
      { grade: "D or below", count: publishedSubjects.filter((item) => ["D", "E", "F"].includes(item.grade)).length },
    ],
  });
}

export async function getStudents() {
  await pause(120);
  if (isLiveSession()) {
    const payload = await schoolApi("/api/school/students");
    return structuredClone(payload.items || []);
  }
  return structuredClone(load().students);
}

export async function getAttendanceRegister(classId, date) {
  await pause(100);
  if (isLiveSession()) {
    const query = new URLSearchParams({ classId, date });
    const payload = await schoolApi(`/api/school/attendance/register?${query}`);
    return structuredClone(payload.items || []);
  }
  const data = load();
  const attendance = data.attendanceRecords.find((item) => item.classId === classId && item.date === date);
  return structuredClone(data.students
    .filter((student) => student.classId === classId)
    .map((student) => ({
      studentId: student.id,
      fullName: student.fullName,
      regNo: student.regNo,
      status: attendance?.entries.find((entry) => entry.studentId === student.id)?.status || "Unmarked",
    })));
}

export async function saveAttendanceRegister(classId, date, entries) {
  if (isLiveSession()) {
    return schoolApi("/api/school/attendance/register", {
      method: "PUT",
      body: JSON.stringify({ classId, date, entries }),
    });
  }
  const data = load();
  if (!data.classes.some((item) => item.id === classId)) throw new Error("Choose a class.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("Choose a valid attendance date.");
  if (!Array.isArray(entries) || !entries.length) throw new Error("This class has no students to mark.");
  const statuses = new Set(["Present", "Absent", "Late", "Excused"]);
  const classStudentIds = new Set(data.students.filter((student) => student.classId === classId).map((student) => student.id));
  if (entries.some((entry) => !classStudentIds.has(entry.studentId) || !statuses.has(entry.status))) {
    throw new Error("Mark every student with a valid attendance status.");
  }
  const existing = data.attendanceRecords.find((item) => item.classId === classId && item.date === date);
  if (existing) {
    existing.entries = entries.map((entry) => ({ studentId: entry.studentId, status: entry.status }));
  } else {
    data.attendanceRecords.push({
      id: globalThis.crypto?.randomUUID?.() || "attendance-" + Date.now(),
      classId,
      date,
      entries: entries.map((entry) => ({ studentId: entry.studentId, status: entry.status })),
    });
  }
  pushAdminNotification(data, "Class attendance saved", `${data.classes.find((item) => item.id === classId)?.name || "Class"} · ${date}`, "/admin/attendance.html");
  localStorage.setItem(KEY, JSON.stringify(data));
  return structuredClone({ classId, date, entries });
}

export async function getAttendanceEvents() {
  await pause(80);
  if (isLiveSession()) {
    const payload = await schoolApi("/api/school/attendance/events");
    return structuredClone(payload.items || []);
  }
  const data = load();
  return structuredClone([...(data.attendanceEvents || [])]
    .map((event) => ({
      ...event,
      assignments: (event.assignments || []).map((assignment) => ({
        ...assignment,
        className: data.classes.find((item) => item.id === assignment.classId)?.name || "Class removed",
        teacherName: data.teachers.find((item) => item.id === assignment.teacherId)?.fullName || "Teacher removed",
        marked: (event.registers || []).find((record) => record.classId === assignment.classId)?.entries.length || 0,
        total: data.students.filter((student) => student.classId === assignment.classId && student.status !== "Inactive").length,
      })),
    }))
    .sort((a, b) => String(b.date).localeCompare(String(a.date))));
}

export async function saveAttendanceEvent(event) {
  if (isLiveSession()) {
    const payload = await schoolApi("/api/school/attendance/events", {
      method: "POST",
      body: JSON.stringify(event),
    });
    return structuredClone(payload.event);
  }
  const data = load();
  const title = String(event.title || "").trim();
  const date = String(event.date || "");
  const type = event.type === "GENERAL" ? "GENERAL" : "CLASS";
  const assignments = [...new Map((event.assignments || []).map((assignment) => [assignment.classId, assignment])).values()]
    .filter((assignment) => data.classes.some((item) => item.id === assignment.classId) && data.teachers.some((item) => item.id === assignment.teacherId && item.status === "Active"))
    .map((assignment) => ({ classId: assignment.classId, teacherId: assignment.teacherId }));
  if (title.length < 3 || title.length > 100) throw new Error("Enter an event name between 3 and 100 characters.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("Choose a valid attendance date.");
  if (!assignments.length) throw new Error("Assign at least one class and teacher.");
  const existing = data.attendanceEvents.find((item) => item.id === event.id);
  const saved = {
    ...existing,
    id: existing?.id || globalThis.crypto?.randomUUID?.() || `event-${Date.now()}`,
    title,
    date,
    type,
    notes: String(event.notes || "").trim().slice(0, 300),
    assignments,
    registers: existing?.registers || [],
    createdAt: existing?.createdAt || new Date().toISOString(),
  };
  if (existing) data.attendanceEvents = data.attendanceEvents.map((item) => item.id === existing.id ? saved : item);
  else data.attendanceEvents.unshift(saved);
  pushAdminNotification(data, "Attendance event created", `${title} · ${assignments.length} class${assignments.length === 1 ? "" : "es"} assigned`, "/admin/attendance-events.html");
  localStorage.setItem(KEY, JSON.stringify(data));
  return structuredClone(saved);
}

export async function removeAttendanceEvent(id) {
  if (isLiveSession()) {
    await schoolApi(`/api/school/attendance/events/${encodeURIComponent(id)}`, { method: "DELETE" });
    return;
  }
  const data = load();
  data.attendanceEvents = (data.attendanceEvents || []).filter((item) => item.id !== id);
  localStorage.setItem(KEY, JSON.stringify(data));
}

export async function getTeacherAttendanceEvents(teacherId) {
  await pause(80);
  if (isLiveSession()) {
    const payload = await schoolApi("/api/teacher/attendance/events");
    return structuredClone(payload.items || []);
  }
  const data = load();
  return structuredClone((data.attendanceEvents || []).flatMap((event) =>
    (event.assignments || []).filter((assignment) => assignment.teacherId === teacherId).map((assignment) => {
      const classRecord = data.classes.find((item) => item.id === assignment.classId);
      const register = (event.registers || []).find((item) => item.classId === assignment.classId);
      const entries = data.students
        .filter((student) => student.classId === assignment.classId && student.status !== "Inactive")
        .map((student) => ({
          studentId: student.id,
          fullName: student.fullName,
          regNo: student.regNo,
          status: register?.entries.find((entry) => entry.studentId === student.id)?.status || "Unmarked",
        }));
      return {
        id: event.id,
        title: event.title,
        date: event.date,
        type: event.type,
        notes: event.notes,
        classId: assignment.classId,
        className: classRecord?.name || "Class removed",
        entries,
        completed: entries.length > 0 && entries.every((entry) => entry.status !== "Unmarked"),
      };
    })
  ).sort((a, b) => String(b.date).localeCompare(String(a.date))));
}

export async function saveTeacherEventAttendance(teacherId, eventId, classId, entries) {
  if (isLiveSession()) {
    return schoolApi(`/api/teacher/attendance/events/${encodeURIComponent(eventId)}/classes/${encodeURIComponent(classId)}`, {
      method: "PUT",
      body: JSON.stringify({ entries }),
    });
  }
  const data = load();
  const event = (data.attendanceEvents || []).find((item) => item.id === eventId);
  const assigned = event?.assignments.some((item) => item.classId === classId && item.teacherId === teacherId);
  if (!assigned) throw new Error("This class register is not assigned to your teacher account.");
  const roster = data.students.filter((student) => student.classId === classId && student.status !== "Inactive");
  const statuses = new Map((entries || []).map((entry) => [entry.studentId, entry.status]));
  if (!roster.length || roster.some((student) => !["Present", "Late", "Absent"].includes(statuses.get(student.id)))) {
    throw new Error("Mark every student present, late, or absent before saving.");
  }
  const record = {
    classId,
    teacherId,
    submittedAt: new Date().toISOString(),
    entries: roster.map((student) => ({ studentId: student.id, status: statuses.get(student.id) })),
  };
  event.registers = (event.registers || []).filter((item) => item.classId !== classId);
  event.registers.push(record);
  pushAdminNotification(data, "Teacher attendance submitted", `${event.title} · ${data.classes.find((item) => item.id === classId)?.name || "Class"}`, "/admin/attendance-events.html");
  localStorage.setItem(KEY, JSON.stringify(data));
  return structuredClone(record);
}

export async function getSchoolNotices() {
  await pause(90);
  if (isLiveSession()) {
    const payload = await schoolApi("/api/school/notices");
    return structuredClone(payload.items || []);
  }
  return structuredClone([...(load().schoolNotices || [])]
    .sort((a, b) => String(b.publishedAt || "").localeCompare(String(a.publishedAt || ""))));
}

export async function getSchoolSettings() {
  await pause(70);
  if (isLiveSession()) {
    const payload = await schoolApi("/api/school/profile");
    return structuredClone(payload.school);
  }
  return structuredClone(load().schoolSettings);
}

export async function saveSchoolSettings(settings) {
  const name = String(settings.name || "").trim();
  const abbreviation = String(settings.abbreviation || "").trim().toLowerCase();
  const city = String(settings.city || "").trim();
  const state = String(settings.state || "").trim();
  const type = String(settings.type || "").trim();
  if (name.length < 3 || name.length > 100) throw new Error("School name must be between 3 and 100 characters.");
  if (!/^[a-z0-9]{2,10}$/.test(abbreviation)) throw new Error("Use 2–10 letters or numbers for the school abbreviation.");
  if (!state) throw new Error("Choose the school state or FCT.");
  if (city.length < 2 || city.length > 80) throw new Error("Enter a city or local area between 2 and 80 characters.");
  if (!type) throw new Error("Choose the school type.");
  if (isLiveSession()) {
    const payload = await schoolApi("/api/school/profile", {
      method: "PATCH",
      body: JSON.stringify({ name, abbreviation, type, country: settings.country || "Nigeria", state, city }),
    });
    return structuredClone(payload.school);
  }
  const data = load();
  data.schoolSettings = { name, abbreviation, type, country: "Nigeria", state, city };
  pushAdminActivity(data, "School profile updated", `${name} · ${city}, ${state}`, "School admin");
  localStorage.setItem(KEY, JSON.stringify(data));
  return structuredClone(data.schoolSettings);
}

export async function getAdminInvitations() {
  await pause(50);
  if (isLiveSession()) {
    const payload = await schoolApi("/api/school/admin-invitations");
    return structuredClone(payload.items || []);
  }
  return structuredClone([...(load().adminInvitations || [])].map((item) =>
    item.status === "Pending" && new Date(item.expiresAt).getTime() < Date.now() ? { ...item, status: "Expired" } : item)
    .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || ""))));
}

export async function createAdminInvitation(invitation) {
  if (isLiveSession()) {
    const payload = await schoolApi("/api/school/admin-invitations", {
      method: "POST",
      body: JSON.stringify(invitation),
    });
    return structuredClone(payload.invitation);
  }
  const data = load();
  const email = String(invitation.email || "").trim().toLowerCase();
  const title = String(invitation.title || "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a valid email address.");
  if (!["Principal", "Vice Principal", "ICT Administrator", "Co-administrator"].includes(title)) throw new Error("Choose an admin role for this invitation.");
  const duplicate = (data.adminInvitations || []).some((item) => item.email === email &&
    (item.status === "Pending" || item.status === "Accepted"));
  if (duplicate) throw new Error("This email already has a pending invitation or accepted admin account.");
  if (!globalThis.crypto?.getRandomValues) throw new Error("This browser cannot create a secure invitation link.");
  const tokenBytes = globalThis.crypto.getRandomValues(new Uint8Array(32));
  const token = [...tokenBytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  const saved = {
    id: globalThis.crypto?.randomUUID?.() || `admin-invite-${Date.now()}`,
    token,
    email,
    title,
    status: "Pending",
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + Number(data.platformSecurity?.invitationExpiryDays || 7) * 24 * 60 * 60 * 1000).toISOString(),
  };
  data.adminInvitations.unshift(saved);
  pushAdminNotification(data, "Admin invitation created", `${email} · ${title}`, "/admin/roles.html");
  localStorage.setItem(KEY, JSON.stringify(data));
  return structuredClone(saved);
}

export async function getAdminInvitationByToken(token) {
  try {
    const response = await fetch(window.schoolApiUrl(`/api/auth/admin-invitations/${encodeURIComponent(token)}`));
    const payload = await response.json().catch(() => ({}));
    if (response.ok && payload.invitation) return structuredClone({ ...payload.invitation, source: "live" });
  } catch (error) {
    // Invitation lookup is only available from the live school API.
  }
  const invitation = (load().adminInvitations || []).find((item) => item.token === String(token || ""));
  if (!invitation || invitation.status !== "Pending" || new Date(invitation.expiresAt).getTime() < Date.now()) return null;
  return structuredClone(invitation);
}

export async function acceptAdminInvitation(token, fullName, live = false) {
  if (live) {
    const response = await fetch(window.schoolApiUrl(`/api/auth/admin-invitations/${encodeURIComponent(token)}/accept`), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fullName }),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || "Could not accept this invitation.");
    return structuredClone(payload.accepted);
  }
  const data = load();
  const invitation = (data.adminInvitations || []).find((item) => item.token === String(token || ""));
  if (!invitation || invitation.status !== "Pending" || new Date(invitation.expiresAt).getTime() < Date.now()) {
    throw new Error("This invitation has expired or has already been used. Ask your school admin for a new link.");
  }
  const name = String(fullName || "").trim();
  if (name.length < 3 || name.length > 100) throw new Error("Enter your full name.");
  invitation.status = "Accepted";
  invitation.acceptedAt = new Date().toISOString();
  invitation.fullName = name;
  pushAdminNotification(data, "Admin invitation accepted", `${name} joined as ${invitation.title}`, "/admin/roles.html");
  localStorage.setItem(KEY, JSON.stringify(data));
  return structuredClone({ email: invitation.email, title: invitation.title, fullName: name });
}

export async function revokeAdminInvitation(id) {
  if (isLiveSession()) {
    await schoolApi(`/api/school/admin-invitations/${encodeURIComponent(id)}`, { method: "DELETE" });
    return;
  }
  const data = load();
  const invitation = (data.adminInvitations || []).find((item) => item.id === id);
  if (invitation?.status === "Pending") invitation.status = "Revoked";
  localStorage.setItem(KEY, JSON.stringify(data));
}

export async function saveSchoolNotice(notice) {
  const data = load();
  const title = String(notice.title || "").trim();
  const message = String(notice.message || "").trim();
  const type = String(notice.type || "");
  const audience = String(notice.audience || "");
  if (title.length < 4 || title.length > 100) throw new Error("Use a notice title between 4 and 100 characters.");
  if (message.length < 12 || message.length > 1200) throw new Error("Write a message between 12 and 1,200 characters.");
  if (!["Announcement", "Meeting", "Performance"].includes(type)) throw new Error("Choose a notice type.");
  if (!["All families", "Selected class", "All teachers", "Everyone"].includes(audience)) throw new Error("Choose who should receive this notice.");
  if (audience === "Selected class" && !data.classes.some((item) => item.id === notice.classId)) {
    throw new Error("Choose a class for this notice.");
  }
  if (type === "Meeting" && (!/^\d{4}-\d{2}-\d{2}$/.test(notice.meetingDate) || !/^\d{2}:\d{2}$/.test(notice.meetingTime))) {
    throw new Error("Choose the meeting date and time.");
  }
  if (isLiveSession()) {
    const path = notice.authorRole === "TEACHER" ? "/api/teacher/notices" : "/api/school/notices";
    const payload = await schoolApi(path, {
      method: "POST",
      body: JSON.stringify({
        title,
        message,
        type,
        audience,
        classId: audience === "Selected class" ? notice.classId : "",
        meetingDate: type === "Meeting" ? notice.meetingDate : "",
        meetingTime: type === "Meeting" ? notice.meetingTime : "",
      }),
    });
    return structuredClone(payload.notice);
  }
  const saved = {
    id: notice.id || globalThis.crypto?.randomUUID?.() || "notice-" + Date.now(),
    title,
    message,
    type,
    audience: audience === "Selected class"
      ? (data.classes.find((item) => item.id === notice.classId)?.name || "Selected class") + " families"
      : audience === "Everyone" ? "Teachers and families" : audience,
    classId: audience === "Selected class" ? notice.classId : "",
    meetingDate: type === "Meeting" ? notice.meetingDate : "",
    meetingTime: type === "Meeting" ? notice.meetingTime : "",
    authorName: String(notice.authorName || "School Admin").trim(),
    authorRole: notice.authorRole === "TEACHER" ? "TEACHER" : "SCHOOL_ADMIN",
    status: "Published",
    publishedAt: new Date().toISOString(),
  };
  const index = data.schoolNotices.findIndex((item) => item.id === saved.id);
  if (index >= 0) data.schoolNotices[index] = saved;
  else data.schoolNotices.unshift(saved);
  pushAdminNotification(data, "School message published", `${title} · ${saved.audience}`, "/admin/notices.html", saved.authorName);
  localStorage.setItem(KEY, JSON.stringify(data));
  return structuredClone(saved);
}

export async function removeSchoolNotice(id) {
  if (isLiveSession()) {
    await schoolApi(`/api/school/notices/${encodeURIComponent(id)}`, { method: "DELETE" });
    return;
  }
  const data = load();
  data.schoolNotices = data.schoolNotices.filter((item) => item.id !== id);
  localStorage.setItem(KEY, JSON.stringify(data));
}

export async function getParentChildren(parentId) {
  await pause(80);
  if (isLiveSession()) {
    const payload = await schoolApi("/api/parent/children");
    return structuredClone(payload.items || []);
  }
  const data = load();
  const childIds = data.parentLinks?.[parentId] || [];
  return structuredClone(childIds
    .map((id) => data.students.find((student) => student.id === id))
    .filter(Boolean)
    .map((student) => ({
      id: student.id,
      fullName: student.fullName,
      regNo: student.regNo,
      className: student.className,
    })));
}

export async function addParentChildByCode(parentId, linkCode, parentName = "") {
  if (isLiveSession()) {
    const payload = await schoolApi("/api/parent/children", {
      method: "POST",
      body: JSON.stringify({ code: linkCode, parentName: String(parentName || "").trim() }),
    });
    return structuredClone(payload.child);
  }
  const data = load();
  const studentId = data.familyLinkCodes?.[String(linkCode || "").trim().toUpperCase()];
  const student = data.students.find((item) => item.id === studentId);
  if (!student || student.status !== "Active") throw new Error("That family link code could not be verified. Please check with the school.");
  data.parentLinks = data.parentLinks || {};
  data.parentLinks[parentId] = data.parentLinks[parentId] || [];
  if (data.parentLinks[parentId].includes(student.id)) throw new Error("This child is already linked to your family account.");
  data.parentLinks[parentId].push(student.id);
  localStorage.setItem(KEY, JSON.stringify(data));
  return structuredClone({
    id: student.id,
    fullName: student.fullName,
    regNo: student.regNo,
    className: student.className,
  });
}

export async function getFamilyAccessRecords() {
  await pause(70);
  if (isLiveSession()) {
    const payload = await schoolApi("/api/school/families");
    return structuredClone(payload.items || []);
  }
  const data = load();
  const codesByStudent = Object.entries(data.familyLinkCodes || {}).reduce((lookup, [code, studentId]) => {
    lookup[studentId] = code;
    return lookup;
  }, {});
  const parentCounts = Object.values(data.parentLinks || {}).reduce((counts, studentIds) => {
    studentIds.forEach((studentId) => { counts[studentId] = (counts[studentId] || 0) + 1; });
    return counts;
  }, {});
  return structuredClone(data.students.map((student) => ({
    id: student.id,
    fullName: student.fullName,
    regNo: student.regNo,
    className: student.className,
    guardianName: student.guardianName || "—",
    guardianPhone: student.guardianPhone || "—",
    status: student.status,
    familyCode: codesByStudent[student.id] || "",
    linkedAccounts: parentCounts[student.id] || 0,
  })).sort((a, b) => a.fullName.localeCompare(b.fullName)));
}

export async function createFamilyLinkCode(studentId, rotate = false) {
  if (isLiveSession()) {
    const payload = await schoolApi(`/api/school/families/${encodeURIComponent(studentId)}/code`, {
      method: "POST",
      body: JSON.stringify({ rotate }),
    });
    return payload.code;
  }
  const data = load();
  const student = data.students.find((item) => item.id === studentId);
  if (!student) throw new Error("This student record could not be found.");
  if (student.status !== "Active") throw new Error("Only active students can receive a family link code.");
  data.familyLinkCodes = data.familyLinkCodes || {};
  const existing = Object.entries(data.familyLinkCodes).find(([, linkedStudentId]) => linkedStudentId === studentId);
  if (existing && !rotate) return existing[0];
  if (existing) delete data.familyLinkCodes[existing[0]];

  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const bytes = new Uint8Array(8);
    if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(bytes);
    else bytes.forEach((_, index) => { bytes[index] = Math.floor(Math.random() * 256); });
    const candidate = `FAM-${[...bytes].map((byte) => alphabet[byte % alphabet.length]).join("")}`;
    if (!data.familyLinkCodes[candidate]) { code = candidate; break; }
  }
  if (!code) throw new Error("Could not create a unique family link code. Please try again.");
  data.familyLinkCodes[code] = student.id;
  pushAdminNotification(data, rotate ? "Family link code replaced" : "Family link code created", `${student.fullName} · ${student.className}`, "/admin/families.html");
  localStorage.setItem(KEY, JSON.stringify(data));
  return code;
}

export async function getParentDashboard(parentId, childId) {
  await pause(90);
  if (isLiveSession()) {
    return structuredClone(await schoolApi(`/api/parent/children/${encodeURIComponent(childId)}/dashboard`));
  }
  const data = load();
  if (!(data.parentLinks?.[parentId] || []).includes(childId)) return null;
  const student = data.students.find((item) => item.id === childId);
  if (!student) return null;
  const released = latestPublishedReport(data, childId);
  const subjectResults = released?.subjects || (childId === "student-1" ? data.studentDashboard.reportResults : []);
  const attendanceRecords = (data.attendanceRecords || [])
    .flatMap((record) => record.entries.filter((entry) => entry.studentId === childId));
  const attendance = childId === "student-1"
    ? data.studentDashboard.attendance
    : {
      present: attendanceRecords.filter((entry) => entry.status === "Present" || entry.status === "Late").length,
      absent: attendanceRecords.filter((entry) => entry.status === "Absent").length,
      days: attendanceRecords.filter((entry) => entry.status !== "Unmarked").length,
    };
  const notices = (data.schoolNotices || [])
    .filter((notice) => notice.status === "Published" &&
      (["All families", "Teachers and families"].includes(notice.audience) || notice.classId === student.classId))
    .sort((a, b) => String(b.publishedAt || "").localeCompare(String(a.publishedAt || "")));
  return structuredClone({
    child: { id: student.id, fullName: student.fullName, regNo: student.regNo, className: student.className },
    resultTerm: released?.termName || (childId === "student-1" ? data.studentDashboard.profile.resultTerm : ""),
    average: subjectResults.length
      ? Math.round(subjectResults.reduce((sum, item) => sum + item.total, 0) / subjectResults.length)
      : null,
    subjects: subjectResults,
    attendance,
    notices,
  });
}

export async function getClasses() {
  await pause(80);
  if (isLiveSession()) {
    const payload = await schoolApi("/api/school/classes");
    return structuredClone(payload.items || []);
  }
  return structuredClone(load().classes);
}

export async function getTeachers() {
  await pause(100);
  if (isLiveSession()) {
    const payload = await schoolApi("/api/school/teachers");
    return structuredClone(payload.items || []);
  }
  return structuredClone(load().teachers);
}

export async function getSubjects() {
  await pause(80);
  if (isLiveSession()) {
    const payload = await schoolApi("/api/school/subjects");
    return structuredClone(payload.items || []);
  }
  return structuredClone(load().subjects);
}

export async function getTimetableData() {
  await pause(70);
  if (isLiveSession()) {
    const payload = await schoolApi("/api/school/timetable");
    return structuredClone({
      classes: payload.classes || [],
      subjects: payload.subjects || [],
      teachers: payload.teachers || [],
      entries: payload.entries || [],
    });
  }
  const data = load();
  return structuredClone({
    classes: data.classes,
    subjects: data.subjects,
    teachers: data.teachers.filter((item) => item.status === "Active"),
    entries: (data.timetableEntries || []).map((entry) => ({
      ...entry,
      className: data.classes.find((item) => item.id === entry.classId)?.name || "Class removed",
      subjectName: data.subjects.find((item) => item.id === entry.subjectId)?.name || "Subject removed",
      teacherName: data.teachers.find((item) => item.id === entry.teacherId)?.fullName || "Teacher removed",
    })),
  });
}

export async function saveTimetableEntry(entry) {
  if (isLiveSession()) {
    const payload = await schoolApi(entry.id
      ? `/api/school/timetable/${encodeURIComponent(entry.id)}`
      : "/api/school/timetable", {
      method: entry.id ? "PATCH" : "POST",
      body: JSON.stringify(entry),
    });
    return structuredClone(payload.entry);
  }
  const data = load();
  const classRecord = data.classes.find((item) => item.id === entry.classId);
  const subject = data.subjects.find((item) => item.id === entry.subjectId);
  const teacher = data.teachers.find((item) => item.id === entry.teacherId && item.status === "Active");
  const day = String(entry.day || "");
  const startTime = String(entry.startTime || "");
  const endTime = String(entry.endTime || "");
  const room = String(entry.room || "").trim().slice(0, 60);
  if (!classRecord || !subject || !teacher) throw new Error("Choose a class, subject and active teacher.");
  if (!["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"].includes(day)) throw new Error("Choose a school day.");
  if (!/^\d{2}:\d{2}$/.test(startTime) || !/^\d{2}:\d{2}$/.test(endTime) || endTime <= startTime) {
    throw new Error("Choose a valid start and end time.");
  }
  if (!teacher.classIds.includes(classRecord.id)) throw new Error("Assign this teacher to the class before adding the lesson.");
  if (!teacher.subjectIds.includes(subject.id)) throw new Error("Assign this subject to the teacher before adding the lesson.");
  const overlaps = (data.timetableEntries || []).some((item) => item.id !== entry.id && item.day === day &&
    startTime < item.endTime && endTime > item.startTime &&
    (item.classId === classRecord.id || item.teacherId === teacher.id));
  if (overlaps) throw new Error("That time overlaps another lesson for this class or teacher.");
  const existing = (data.timetableEntries || []).find((item) => item.id === entry.id);
  const saved = {
    ...existing,
    id: existing?.id || globalThis.crypto?.randomUUID?.() || `lesson-${Date.now()}`,
    classId: classRecord.id,
    subjectId: subject.id,
    teacherId: teacher.id,
    day,
    startTime,
    endTime,
    room,
  };
  data.timetableEntries = (data.timetableEntries || []).filter((item) => item.id !== saved.id);
  data.timetableEntries.push(saved);
  pushAdminNotification(data, "Timetable updated", `${subject.name} · ${classRecord.name} · ${day}`, "/admin/timetable.html");
  localStorage.setItem(KEY, JSON.stringify(data));
  return structuredClone(saved);
}

export async function removeTimetableEntry(id) {
  if (isLiveSession()) {
    await schoolApi(`/api/school/timetable/${encodeURIComponent(id)}`, { method: "DELETE" });
    return;
  }
  const data = load();
  data.timetableEntries = (data.timetableEntries || []).filter((item) => item.id !== id);
  localStorage.setItem(KEY, JSON.stringify(data));
}

export async function getTeacherNotices(teacherId) {
  await pause(60);
  if (isLiveSession()) {
    const payload = await schoolApi("/api/teacher/notices");
    return structuredClone(payload.items || []);
  }
  const data = load();
  const teacher = data.teachers.find((item) => item.id === teacherId);
  if (!teacher) return [];
  return structuredClone((data.schoolNotices || [])
    .filter((notice) => notice.status === "Published" &&
      (notice.audience === "All teachers" || notice.audience === "Teachers and families" || (notice.classId && teacher.classIds.includes(notice.classId))))
    .sort((a, b) => String(b.publishedAt || "").localeCompare(String(a.publishedAt || ""))));
}

export async function getTeacherDashboard(teacherId) {
  await pause(110);
  if (isLiveSession()) {
    const payload = await schoolApi("/api/teacher/dashboard");
    return structuredClone(payload.dashboard || null);
  }
  const data = load();
  const teacher = data.teachers.find((item) => item.id === teacherId) || data.teachers.find((item) => item.status === "Active") || data.teachers[0];
  if (!teacher) return null;

  const assignedClasses = data.classes
    .filter((item) => teacher.classIds.includes(item.id))
    .map((item) => ({
      id: item.id,
      name: item.name,
      section: item.section,
      streamCode: item.streamCode,
      studentCount: data.students.filter((student) => student.classId === item.id).length,
    }));
  const assignedSubjects = data.subjects.filter((item) => teacher.subjectIds.includes(item.id));
  const studentCount = data.students.filter((student) => teacher.classIds.includes(student.classId)).length;
  const today = new Intl.DateTimeFormat("en-NG", { weekday: "long", timeZone: "Africa/Lagos" }).format(new Date());
  const timeLabel = (value) => {
    const [hour, minute] = value.split(":").map(Number);
    return new Date(2000, 0, 1, hour, minute).toLocaleTimeString("en-NG", { hour: "numeric", minute: "2-digit" });
  };
  const configuredLessons = (data.timetableEntries || []).filter((item) => item.teacherId === teacher.id && item.day === today);
  const schedule = teacher.status === "Active" ? (data.timetableEntries?.length
    ? configuredLessons.map((item) => ({
      time: timeLabel(item.startTime),
      className: data.classes.find((record) => record.id === item.classId)?.name || "Class",
      subjectName: data.subjects.find((record) => record.id === item.subjectId)?.name || "Subject",
      room: item.room || "Room to be assigned",
    }))
    : assignedClasses.map((item, index) => ({
      time: ["8:00 AM", "10:00 AM", "12:00 PM", "1:30 PM"][index % 4],
      className: item.name,
      subjectName: assignedSubjects[index % Math.max(assignedSubjects.length, 1)]?.name || "Class period",
      room: `Classroom ${index + 1}`,
    }))) : [];

  return structuredClone({
    teacher,
    classes: assignedClasses,
    subjects: assignedSubjects,
    schedule,
    stats: {
      classes: assignedClasses.length,
      subjects: assignedSubjects.length,
      students: studentCount,
      lessonsToday: schedule.length,
    },
    insights: { attendanceRate: 92, assessmentCompletion: 76, averageScore: 78 },
  });
}

export async function getAcademicSessions() {
  await pause(90);
  if (isLiveSession()) {
    const payload = await schoolApi("/api/school/academic-sessions");
    return structuredClone(payload.items || []);
  }
  return structuredClone(load().academicSessions || []);
}

export async function saveAcademicSession(session) {
  if (isLiveSession()) {
    const path = session.id ? `/api/school/academic-sessions/${encodeURIComponent(session.id)}` : "/api/school/academic-sessions";
    const payload = await schoolApi(path, { method: session.id ? "PATCH" : "POST", body: JSON.stringify(session) });
    return structuredClone(payload.session);
  }
  const data = load();
  const existing = data.academicSessions.find((item) => item.id === session.id);
  const name = String(session.name || "").trim();
  const startDate = String(session.startDate || "");
  const endDate = String(session.endDate || "");
  const years = name.match(/^(\d{4})\/(\d{4})$/);
  if (!years || Number(years[2]) !== Number(years[1]) + 1) {
    throw new Error("Use consecutive years, like 2026/2027.");
  }
  if (!validDateRange(startDate, endDate)) throw new Error("Choose valid session start and end dates.");
  if (data.academicSessions.some((item) => item.name.toLowerCase() === name.toLowerCase() && item.id !== session.id)) {
    throw new Error("That academic session already exists.");
  }
  if (existing?.terms.some((term) => term.startDate < startDate || term.endDate > endDate)) {
    throw new Error("The session dates must include all of its term dates.");
  }
  if (existing?.isCurrent && !session.isCurrent) {
    throw new Error("Make another academic session current before changing this one.");
  }
  const saved = {
    ...existing,
    id: existing?.id || globalThis.crypto?.randomUUID?.() || `session-${Date.now()}`,
    name,
    startDate,
    endDate,
    isCurrent: Boolean(session.isCurrent),
    terms: existing?.terms || [],
  };
  if (saved.isCurrent) {
    data.academicSessions = data.academicSessions.map((item) => ({
      ...item,
      isCurrent: false,
      terms: item.isCurrent
        ? item.terms.map((term) => term.status === "CURRENT" ? { ...term, status: "COMPLETED" } : term)
        : item.terms,
    }));
  }
  if (existing) data.academicSessions = data.academicSessions.map((item) => item.id === existing.id ? saved : item);
  else data.academicSessions.unshift(saved);
  localStorage.setItem(KEY, JSON.stringify(data));
  return structuredClone(saved);
}

export async function removeAcademicSession(id) {
  if (isLiveSession()) {
    await schoolApi(`/api/school/academic-sessions/${encodeURIComponent(id)}`, { method: "DELETE" });
    return;
  }
  const data = load();
  const session = data.academicSessions.find((item) => item.id === id);
  if (!session) return;
  if (session.isCurrent) throw new Error("Set another academic session as current before removing this one.");
  if (session.terms.length) throw new Error("Remove the session terms before removing this academic session.");
  data.academicSessions = data.academicSessions.filter((item) => item.id !== id);
  localStorage.setItem(KEY, JSON.stringify(data));
}

export async function saveAcademicTerm(term) {
  if (isLiveSession()) {
    const path = term.id ? `/api/school/academic-terms/${encodeURIComponent(term.id)}` : "/api/school/academic-terms";
    const payload = await schoolApi(path, { method: term.id ? "PATCH" : "POST", body: JSON.stringify(term) });
    return structuredClone(payload.term);
  }
  const data = load();
  const session = data.academicSessions.find((item) => item.id === term.sessionId);
  if (!session) throw new Error("Choose an academic session first.");
  const existing = session.terms.find((item) => item.id === term.id);
  const name = String(term.name || "").trim();
  const startDate = String(term.startDate || "");
  const endDate = String(term.endDate || "");
  const status = term.status;
  if (!["First term", "Second term", "Third term"].includes(name)) throw new Error("Choose a term name.");
  if (!validDateRange(startDate, endDate)) throw new Error("Choose valid term start and end dates.");
  if (startDate < session.startDate || endDate > session.endDate) {
    throw new Error("Term dates must fall within the academic session dates.");
  }
  if (!["CURRENT", "UPCOMING", "COMPLETED"].includes(status)) throw new Error("Choose a term status.");
  if (status === "CURRENT" && !session.isCurrent) throw new Error("Make this the current academic session before setting a current term.");
  if (session.isCurrent && existing?.status === "CURRENT" && status !== "CURRENT" &&
      !session.terms.some((item) => item.id !== existing.id && item.status === "CURRENT")) {
    throw new Error("Set another term as current before changing this one.");
  }
  if (session.terms.some((item) => item.name === name && item.id !== term.id)) throw new Error("That term already exists in this session.");
  const overlaps = session.terms.some((item) => item.id !== term.id && !(endDate < item.startDate || startDate > item.endDate));
  if (overlaps) throw new Error("Term dates cannot overlap another term in this session.");

  const saved = {
    ...existing,
    id: existing?.id || globalThis.crypto?.randomUUID?.() || `term-${Date.now()}`,
    name,
    startDate,
    endDate,
    status,
  };
  session.terms = session.terms.map((item) =>
    item.id === existing?.id ? saved : status === "CURRENT" && item.status === "CURRENT" ? { ...item, status: "UPCOMING" } : item
  );
  if (!existing) session.terms.push(saved);
  session.terms.sort((a, b) => a.startDate.localeCompare(b.startDate));
  localStorage.setItem(KEY, JSON.stringify(data));
  return structuredClone(saved);
}

export async function removeAcademicTerm(sessionId, termId) {
  if (isLiveSession()) {
    await schoolApi(`/api/school/academic-terms/${encodeURIComponent(termId)}`, { method: "DELETE" });
    return;
  }
  const data = load();
  const session = data.academicSessions.find((item) => item.id === sessionId);
  if (!session) return;
  const term = session.terms.find((item) => item.id === termId);
  if (session.isCurrent && term?.status === "CURRENT" &&
      !session.terms.some((item) => item.id !== termId && item.status === "CURRENT")) {
    throw new Error("Set another term as current before removing this one.");
  }
  session.terms = session.terms.filter((item) => item.id !== termId);
  localStorage.setItem(KEY, JSON.stringify(data));
}

export async function saveSubject(subject) {
  if (isLiveSession()) {
    const isUpdate = Boolean(subject.id);
    const path = isUpdate ? `/api/school/subjects/${encodeURIComponent(subject.id)}` : "/api/school/subjects";
    const payload = await schoolApi(path, {
      method: isUpdate ? "PATCH" : "POST",
      body: JSON.stringify(subject),
    });
    return structuredClone(payload.subject);
  }
  const data = load();
  const existing = data.subjects.find((item) => item.id === subject.id);
  const name = String(subject.name || "").trim().replace(/\s+/g, " ");
  const section = subject.section;
  if (name.length < 2 || name.length > 80) throw new Error("Enter a subject name between 2 and 80 characters.");
  if (!["JUNIOR", "SENIOR", "BOTH"].includes(section)) throw new Error("Choose which class group can use this subject.");
  if (data.subjects.some((item) => item.name.toLowerCase() === name.toLowerCase() && item.id !== subject.id)) {
    throw new Error("A subject with that name already exists.");
  }
  const saved = {
    ...existing,
    id: existing?.id || globalThis.crypto?.randomUUID?.() || `subject-${subjectSlug(name)}-${Date.now()}`,
    name,
    section,
  };
  if (existing) data.subjects = data.subjects.map((item) => item.id === existing.id ? saved : item);
  else data.subjects.push(saved);
  syncDashboardSubjects(data);
  localStorage.setItem(KEY, JSON.stringify(data));
  return structuredClone(saved);
}

export async function removeSubject(id) {
  if (isLiveSession()) {
    await schoolApi(`/api/school/subjects/${encodeURIComponent(id)}`, { method: "DELETE" });
    return;
  }
  const data = load();
  if (data.teachers.some((teacher) => teacher.subjectIds.includes(id))) {
    throw new Error("This subject is assigned to teachers. Reassign them before removing it.");
  }
  if ((data.timetableEntries || []).some((item) => item.subjectId === id)) {
    throw new Error("This subject appears in the timetable. Remove those lessons before removing the subject.");
  }
  data.subjects = data.subjects.filter((item) => item.id !== id);
  syncDashboardSubjects(data);
  localStorage.setItem(KEY, JSON.stringify(data));
}

export async function saveTeacher(teacher) {
  if (isLiveSession()) {
    const isUpdate = Boolean(teacher.id);
    const path = isUpdate ? `/api/school/teachers/${encodeURIComponent(teacher.id)}` : "/api/school/teachers";
    const payload = await schoolApi(path, {
      method: isUpdate ? "PATCH" : "POST",
      body: JSON.stringify(teacher),
    });
    return structuredClone(payload.teacher);
  }
  const data = load();
  const existing = data.teachers.find((item) => item.id === teacher.id);
  const firstName = String(teacher.firstName || "").trim();
  const otherNames = String(teacher.otherNames || "").trim();
  const surname = String(teacher.surname || "").trim();
  const email = String(teacher.email || "").trim().toLowerCase();
  const phone = String(teacher.phone || "").trim();
  const subjectIds = [...new Set((Array.isArray(teacher.subjectIds) ? teacher.subjectIds : [])
    .filter((id) => data.subjects.some((item) => item.id === id)))];
  const classIds = [...new Set((Array.isArray(teacher.classIds) ? teacher.classIds : [])
    .filter((id) => data.classes.some((item) => item.id === id)))];

  if (firstName.length < 2 || surname.length < 2) throw new Error("Enter the teacher’s first name and surname.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a valid email address.");
  if (!/^[+0-9() -]{7,30}$/.test(phone)) throw new Error("Enter a valid phone number.");
  if (!subjectIds.length) throw new Error("Choose at least one subject from the school list.");
  if (!classIds.length) throw new Error("Assign the teacher to at least one class.");
  if (data.teachers.some((item) => item.email.toLowerCase() === email && item.id !== teacher.id)) {
    throw new Error("A teacher with this email address already exists.");
  }

  const saved = {
    ...existing,
    ...teacher,
    id: existing?.id || globalThis.crypto?.randomUUID?.() || `teacher-${Date.now()}`,
    firstName,
    otherNames,
    surname,
    fullName: [firstName, otherNames, surname].filter(Boolean).join(" "),
    email,
    phone,
    subjectIds,
    classIds,
    status: ["Active", "On leave", "Inactive"].includes(teacher.status) ? teacher.status : "Active",
  };
  if (existing) data.teachers = data.teachers.map((item) => item.id === existing.id ? saved : item);
  else data.teachers.unshift(saved);

  syncDashboardTeachers(data);
  localStorage.setItem(KEY, JSON.stringify(data));
  return structuredClone(saved);
}

export async function removeTeacher(id) {
  if (isLiveSession()) {
    await schoolApi(`/api/school/teachers/${encodeURIComponent(id)}`, { method: "DELETE" });
    return;
  }
  const data = load();
  if ((data.attendanceEvents || []).some((event) => event.assignments?.some((item) => item.teacherId === id)) ||
      (data.timetableEntries || []).some((item) => item.teacherId === id)) {
    throw new Error("This teacher has attendance or timetable assignments. Reassign them before removing the teacher.");
  }
  data.teachers = data.teachers.filter((teacher) => teacher.id !== id);
  syncDashboardTeachers(data);
  localStorage.setItem(KEY, JSON.stringify(data));
}

export async function saveClass(classData) {
  if (isLiveSession()) {
    const isUpdate = Boolean(classData.id);
    const path = isUpdate ? `/api/school/classes/${encodeURIComponent(classData.id)}` : "/api/school/classes";
    const payload = await schoolApi(path, {
      method: isUpdate ? "PATCH" : "POST",
      body: JSON.stringify(classData),
    });
    return structuredClone(payload.class);
  }
  const data = load();
  const name = String(classData.name || "").trim();
  const section = classData.section;
  const streamCode = section === "SENIOR" ? classData.streamCode : null;
  if (name.length < 2 || name.length > 50) throw new Error("Enter a class name between 2 and 50 characters.");
  if (!["JUNIOR", "SENIOR"].includes(section)) throw new Error("Choose Junior or Senior.");
  if (section === "SENIOR" && !["SCI", "ART", "COM"].includes(streamCode)) {
    throw new Error("Choose the senior class stream.");
  }
  if (data.classes.some((item) => item.name.toLowerCase() === name.toLowerCase() && item.id !== classData.id)) {
    throw new Error("A class with that name already exists.");
  }
  const existing = data.classes.find((item) => item.id === classData.id);
  const assignedStudents = data.students.filter((student) => student.classId === classData.id);
  if (existing && assignedStudents.length &&
      (existing.section !== section || existing.streamCode !== streamCode)) {
    throw new Error("Move the students to another class before changing this class group or stream.");
  }
  const saved = {
    ...existing,
    id: existing?.id || globalThis.crypto?.randomUUID?.() || `class-${Date.now()}`,
    name,
    section,
    streamCode,
  };
  if (existing) data.classes = data.classes.map((item) => item.id === existing.id ? saved : item);
  else data.classes.push(saved);
  if (existing) {
    data.students = data.students.map((student) =>
      student.classId === existing.id ? { ...student, className: name } : student
    );
  }
  syncDashboardStudents(data);
  localStorage.setItem(KEY, JSON.stringify(data));
  return structuredClone(saved);
}

export async function removeClass(id) {
  if (isLiveSession()) {
    await schoolApi(`/api/school/classes/${encodeURIComponent(id)}`, { method: "DELETE" });
    return;
  }
  const data = load();
  if (data.students.some((student) => student.classId === id)) {
    throw new Error("This class still has students. Move them to another class before removing it.");
  }
  if (data.teachers.some((teacher) => teacher.classIds.includes(id))) {
    throw new Error("This class is assigned to teachers. Reassign them before removing it.");
  }
  if ((data.attendanceEvents || []).some((event) => event.assignments?.some((item) => item.classId === id)) ||
      (data.timetableEntries || []).some((item) => item.classId === id)) {
    throw new Error("This class appears in attendance events or the timetable. Remove those assignments first.");
  }
  data.classes = data.classes.filter((item) => item.id !== id);
  localStorage.setItem(KEY, JSON.stringify(data));
}

export async function getRegistrationPreview(entryYear, classId) {
  if (isLiveSession()) {
    const query = new URLSearchParams({ year: String(entryYear || ""), classId: String(classId || "") });
    const payload = await schoolApi(`/api/school/students/registration-preview?${query}`);
    return payload.preview || "—";
  }
  const data = load();
  const classRecord = data.classes.find((item) => item.id === classId);
  if (!/^\d{4}$/.test(String(entryYear)) || !classRecord) return "Choose an entry year and class";
  return nextRegistrationNumber(data, String(entryYear), classRecord);
}

export async function promoteStudents(studentIds, targetClassId) {
  const data = load();
  const target = data.classes.find((item) => item.id === targetClassId);
  const ids = [...new Set((studentIds || []).map(String))];
  if (!target) throw new Error("Choose a destination class.");
  if (!ids.length) throw new Error("Select at least one student to promote.");
  const selected = data.students.filter((student) => ids.includes(student.id));
  if (selected.length !== ids.length) throw new Error("One or more selected students could not be found.");
  if (selected.some((student) => student.classId === target.id)) throw new Error("The destination class is already selected for one of these students.");
  data.students = data.students.map((student) => ids.includes(student.id)
    ? { ...student, classId: target.id, className: target.name }
    : student);
  syncDashboardStudents(data);
  localStorage.setItem(KEY, JSON.stringify(data));
  return structuredClone({ count: selected.length, targetClass: target.name });
}

function latestPublishedReport(data, studentId) {
  const report = [...(data.publishedResults || [])]
    .filter((item) => item.studentId === studentId && item.subjects?.length)
    .sort((a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt)))[0];
  if (report) {
    const average = Math.round(report.subjects.reduce((sum, item) => sum + Number(item.total || 0), 0) / report.subjects.length);
    return { ...report, average };
  }
  if (studentId === "student-1") {
    const subjects = data.studentDashboard.reportResults;
    return {
      termName: data.studentDashboard.profile.resultTerm,
      subjects,
      average: subjects.length ? Math.round(subjects.reduce((sum, item) => sum + item.total, 0) / subjects.length) : null,
    };
  }
  return null;
}

export async function getStudentDashboard(studentId = "student-1") {
  await pause(120);
  if (isLiveSession()) {
    const payload = await schoolApi("/api/student/results");
    const base = {
      profile: { fullName: payload.profile?.fullName || "", className: payload.profile?.className || "", term: "", resultTerm: "" },
      stats: { attendance: null, average: null, position: "—" },
      progress: { assignmentsDone: null, assignmentsTotal: null },
      reportResults: [], timetable: [], reminders: [], attendance: { present: 0, absent: 0, days: 0 },
    };
    return structuredClone({
      ...base,
      profile: { ...payload.profile, term: "", resultTerm: payload.profile?.resultTerm || "" },
      stats: { attendance: null, average: payload.stats?.average ?? null, position: "—" },
      progress: { assignmentsDone: null, assignmentsTotal: null },
      reportResults: payload.results || [],
      timetable: [],
      reminders: [],
      attendance: { present: 0, absent: 0, days: 0 },
    });
  }
  const data = load();
  const base = data.studentDashboard;
  const student = data.students.find((item) => item.id === studentId);
  const released = latestPublishedReport(data, studentId);
  const reportResults = released?.subjects || [];
  return structuredClone({
    ...base,
    profile: {
      ...base.profile,
      fullName: student?.fullName || base.profile.fullName,
      className: student?.className || base.profile.className,
      resultTerm: released?.termName || "",
    },
    reportResults,
    stats: { ...base.stats, average: released?.average ?? null },
  });
}

export async function getStudentProgress(studentId = "student-1") {
  await pause(100);
  const dashboard = await getStudentDashboard(studentId);
  const data = dashboard;
  const subjects = data.reportResults.map((result) => ({
    subject: result.subject,
    score: result.total,
    change: result.total - data.stats.average,
  }));
  return structuredClone({ ...data.progress, subjects, profile: data.profile, attendance: data.attendance, stats: data.stats });
}

export async function getStudentResults(studentId = "student-1") {
  await pause(100);
  const data = await getStudentDashboard(studentId);
  return structuredClone({ profile: data.profile, stats: data.stats, results: data.reportResults });
}

export async function saveStudent(student) {
  if (isLiveSession()) {
    const isUpdate = Boolean(student.id);
    const path = isUpdate ? `/api/school/students/${encodeURIComponent(student.id)}` : "/api/school/students";
    const payload = await schoolApi(path, {
      method: isUpdate ? "PATCH" : "POST",
      body: JSON.stringify(student),
    });
    return structuredClone(payload.student);
  }
  const data = load();
  const existing = data.students.find((item) => item.id === student.id);
  const classRecord = data.classes.find((item) => item.id === student.classId);
  const firstName = String(student.firstName || "").trim();
  const otherNames = String(student.otherNames || "").trim();
  const surname = String(student.surname || "").trim();
  const entryYear = String(student.entryYear || "").trim();

  if (!firstName || !surname) throw new Error("Enter the student’s first name and surname.");
  if (!/^\d{4}$/.test(entryYear)) throw new Error("Enter a valid four-digit entry year.");
  if (!classRecord) throw new Error("Choose a class from the list.");
  if (classRecord.section === "SENIOR" && !["SCI", "ART", "COM"].includes(classRecord.streamCode)) {
    throw new Error("This senior class needs a valid stream before students can be enrolled.");
  }

  const fullName = [firstName, otherNames, surname].filter(Boolean).join(" ");
  const saved = {
    ...existing,
    ...student,
    firstName,
    otherNames,
    surname,
    fullName,
    entryYear: existing?.entryYear || entryYear,
    classId: classRecord.id,
    className: classRecord.name,
    dateOfBirth: String(student.dateOfBirth || ""),
    guardianName: String(student.guardianName || "").trim(),
    address: String(student.address || "").trim(),
    guardianPhone: String(student.guardianPhone || "").trim(),
    status: student.status || "Active",
  };

  if (existing) {
    // Admission IDs stay unchanged if a student later moves to another class.
    saved.regNo = existing.regNo;
    saved.divisionAtEntry = existing.divisionAtEntry;
    saved.streamCode = existing.streamCode;
    data.students = data.students.map((item) => item.id === existing.id ? saved : item);
  } else {
    saved.id = globalThis.crypto?.randomUUID?.() || `student-${Date.now()}`;
    saved.createdAt = new Date().toISOString();
    saved.divisionAtEntry = classRecord.section;
    saved.streamCode = classRecord.section === "SENIOR" ? classRecord.streamCode : null;
    saved.regNo = nextRegistrationNumber(data, entryYear, classRecord);
    data.students.unshift(saved);
    pushAdminNotification(data, "Student enrolled", `${fullName} · ${saved.regNo}`, "/admin/students.html");
  }

  syncDashboardStudents(data);
  localStorage.setItem(KEY, JSON.stringify(data));
  return structuredClone(saved);
}

export async function removeStudent(id) {
  if (isLiveSession()) {
    await schoolApi(`/api/school/students/${encodeURIComponent(id)}`, { method: "DELETE" });
    return;
  }
  const data = load();
  data.students = data.students.filter((student) => student.id !== id);
  syncDashboardStudents(data);
  localStorage.setItem(KEY, JSON.stringify(data));
}

function syncDashboardStudents(data) {
  const students = data.students || [];
  data.adminDashboard.stats.students = students.length;
  data.adminDashboard.latestStudents = students.slice(0, 4).map((student) => ({
    name: student.fullName,
    regNo: student.regNo,
    className: student.className,
    status: student.status,
  }));
  const studentStep = data.adminDashboard.setup.find((step) => step.id === "students");
  if (studentStep) studentStep.done = students.length > 0;
}

function syncDashboardTeachers(data) {
  data.adminDashboard.stats.teachers = data.teachers.length;
  const teacherStep = data.adminDashboard.setup.find((step) => step.id === "teachers");
  if (teacherStep) teacherStep.done = data.teachers.length > 0;
}

function syncDashboardSubjects(data) {
  const subjectStep = data.adminDashboard.setup.find((step) => step.id === "subjects");
  if (subjectStep) subjectStep.done = data.subjects.length > 0;
}

function normalizeSubject(subject) {
  return {
    ...subject,
    id: String(subject.id || `subject-${subjectSlug(subject.name)}`),
    name: String(subject.name || "").trim().replace(/\s+/g, " "),
    section: ["JUNIOR", "SENIOR", "BOTH"].includes(subject.section) ? subject.section : "BOTH",
  };
}

function subjectSlug(name) {
  return String(name || "subject").toLowerCase().normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "subject";
}

function validDateRange(startDate, endDate) {
  const validDate = (value) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  };
  return validDate(startDate) && validDate(endDate) && startDate <= endDate;
}

function normalizeTeacher(teacher, subjects) {
  const names = String(teacher.fullName || "").trim().split(/\s+/).filter(Boolean);
  const firstName = teacher.firstName || names[0] || "";
  const surname = teacher.surname || names.at(-1) || "";
  const otherNames = teacher.otherNames ?? (names.length > 2 ? names.slice(1, -1).join(" ") : "");
  const subjectIds = Array.isArray(teacher.subjectIds)
    ? teacher.subjectIds.filter((id) => subjects.some((subject) => subject.id === id))
    : (Array.isArray(teacher.subjects) ? teacher.subjects : []).map((name) =>
      subjects.find((subject) => subject.name.toLowerCase() === String(name).toLowerCase())?.id
    ).filter(Boolean);
  const normalized = {
    ...teacher,
    firstName,
    otherNames,
    surname,
    fullName: [firstName, otherNames, surname].filter(Boolean).join(" "),
    email: String(teacher.email || ""),
    phone: String(teacher.phone || ""),
    subjectIds,
    classIds: Array.isArray(teacher.classIds) ? teacher.classIds : [],
    status: teacher.status || "Active",
  };
  delete normalized.subjects;
  return normalized;
}

function normalizeStudent(student, classes) {
  const names = String(student.fullName || "").trim().split(/\s+/).filter(Boolean);
  const firstName = student.firstName || names[0] || "";
  const surname = student.surname || names.at(-1) || "";
  const otherNames = student.otherNames ?? (names.length > 2 ? names.slice(1, -1).join(" ") : "");
  const legacyClassIds = { "SS 1B": "ss1-science", "SS 3A": "ss3-arts" };
  const classId = student.classId || legacyClassIds[student.className] || "";
  const classRecord = classes.find((item) => item.id === classId || item.name === student.className);
  const format = String(student.regNo || "").split("/");
  const entryYear = String(student.entryYear || format[0] || new Date().getFullYear());
  return {
    ...student,
    firstName,
    otherNames,
    surname,
    fullName: [firstName, otherNames, surname].filter(Boolean).join(" "),
    classId: classRecord?.id || classId,
    className: classRecord?.name || student.className || "",
    entryYear,
    divisionAtEntry: student.divisionAtEntry || (format.length > 2 ? "SENIOR" : classRecord?.section || "JUNIOR"),
    streamCode: student.streamCode || (format.length > 2 ? format[1] : classRecord?.streamCode) || null,
    address: student.address || "",
    guardianName: student.guardianName || "",
    guardianPhone: student.guardianPhone || "",
  };
}

export async function getTeacherAssessments(teacherId) {
  await pause(90);
  if (isLiveSession()) {
    return structuredClone(await schoolApi("/api/teacher/assessments"));
  }
  const data = load();
  const teacher = data.teachers.find((item) => item.id === teacherId);
  if (!teacher) return { classes: [], subjects: [], assessments: [] };
  const classes = data.classes.filter((item) => teacher.classIds.includes(item.id));
  const subjects = data.subjects.filter((item) => teacher.subjectIds.includes(item.id));
  const assessments = (data.teacherAssessments || [])
    .filter((item) => item.teacherId === teacherId)
    .map((item) => ({
      ...item,
      className: data.classes.find((record) => record.id === item.classId)?.name || "Class",
      subjectName: data.subjects.find((record) => record.id === item.subjectId)?.name || "Subject",
      studentCount: data.students.filter((student) => student.classId === item.classId).length,
    }))
    .sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate)));
  return structuredClone({ classes, subjects, assessments });
}

export async function saveTeacherAssessment(teacherId, assessment) {
  if (isLiveSession()) {
    const path = assessment.id ? `/api/teacher/assessments/${encodeURIComponent(assessment.id)}` : "/api/teacher/assessments";
    const payload = await schoolApi(path, { method: assessment.id ? "PATCH" : "POST", body: JSON.stringify(assessment) });
    return structuredClone(payload.assessment);
  }
  const data = load();
  const teacher = data.teachers.find((item) => item.id === teacherId && item.status === "Active");
  const classRecord = data.classes.find((item) => item.id === assessment.classId);
  const subject = data.subjects.find((item) => item.id === assessment.subjectId);
  const title = String(assessment.title || "").trim();
  const points = Number(assessment.points);
  const dueDate = String(assessment.dueDate || "");
  if (!teacher || !classRecord || !teacher.classIds.includes(classRecord.id)) throw new Error("Choose one of your assigned classes.");
  if (!subject || !teacher.subjectIds.includes(subject.id)) throw new Error("Choose one of your assigned subjects.");
  if (title.length < 3 || title.length > 100) throw new Error("Use an assessment title between 3 and 100 characters.");
  if (!/^(Quiz|Classwork|Assignment|Test)$/.test(assessment.type)) throw new Error("Choose an assessment type.");
  if (!validDateRange(dueDate, dueDate)) throw new Error("Choose a valid due date.");
  if (!Number.isInteger(points) || points < 1 || points > 100) throw new Error("Set a maximum score from 1 to 100.");
  const existing = (data.teacherAssessments || []).find((item) => item.id === assessment.id && item.teacherId === teacherId);
  const saved = {
    ...existing,
    id: existing?.id || globalThis.crypto?.randomUUID?.() || `assessment-${Date.now()}`,
    teacherId,
    classId: classRecord.id,
    subjectId: subject.id,
    title,
    type: assessment.type,
    dueDate,
    points,
    status: assessment.status === "Completed" ? "Completed" : dueDate > new Date().toISOString().slice(0, 10) ? "Scheduled" : "Open",
    createdAt: existing?.createdAt || new Date().toISOString(),
  };
  data.teacherAssessments = data.teacherAssessments || [];
  const index = data.teacherAssessments.findIndex((item) => item.id === saved.id);
  if (index >= 0) data.teacherAssessments[index] = saved;
  else data.teacherAssessments.unshift(saved);
  pushAdminActivity(data, "Teacher assessment planned", `${title} · ${classRecord.name} · ${subject.name}`, teacher.fullName);
  localStorage.setItem(KEY, JSON.stringify(data));
  return structuredClone(saved);
}

export async function setTeacherAssessmentStatus(teacherId, assessmentId, status) {
  if (isLiveSession()) {
    const payload = await schoolApi(`/api/teacher/assessments/${encodeURIComponent(assessmentId)}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    return structuredClone(payload.assessment);
  }
  const data = load();
  const assessment = (data.teacherAssessments || []).find((item) => item.id === assessmentId && item.teacherId === teacherId);
  if (!assessment) throw new Error("This assessment could not be found.");
  if (!["Open", "Completed"].includes(status)) throw new Error("Choose a valid assessment status.");
  assessment.status = status;
  localStorage.setItem(KEY, JSON.stringify(data));
  return structuredClone(assessment);
}

function getCurrentTerm(data) {
  const session = (data.academicSessions || []).find((item) => item.isCurrent) || data.academicSessions?.[0];
  const term = session?.terms?.find((item) => item.status === "CURRENT") || session?.terms?.[0];
  return term ? { id: term.id, name: `${term.name} · ${session.name}` } : null;
}

export async function getTeacherResultWorkspace(teacherId) {
  await pause(80);
  if (isLiveSession()) {
    return structuredClone(await schoolApi("/api/teacher/results/workspace"));
  }
  const data = load();
  const teacher = data.teachers.find((item) => item.id === teacherId);
  if (!teacher) return { classes: [], subjects: [], term: getCurrentTerm(data), submissions: [] };
  return structuredClone({
    classes: data.classes.filter((item) => teacher.classIds.includes(item.id)),
    subjects: data.subjects.filter((item) => teacher.subjectIds.includes(item.id)),
    term: getCurrentTerm(data),
    submissions: (data.teacherResultSubmissions || []).filter((item) => item.teacherId === teacherId),
  });
}

export async function getTeacherResultRegister(teacherId, classId, subjectId, termId) {
  await pause(60);
  if (isLiveSession()) {
    const query = new URLSearchParams({ classId, subjectId, termId });
    return structuredClone(await schoolApi(`/api/teacher/results/register?${query}`));
  }
  const data = load();
  const teacher = data.teachers.find((item) => item.id === teacherId);
  const classRecord = data.classes.find((item) => item.id === classId);
  const subject = data.subjects.find((item) => item.id === subjectId);
  if (!teacher || !classRecord || !subject || !teacher.classIds.includes(classId) || !teacher.subjectIds.includes(subjectId)) {
    throw new Error("Choose a class and subject assigned to you.");
  }
  const submission = (data.teacherResultSubmissions || []).find((item) =>
    item.teacherId === teacherId && item.classId === classId && item.subjectId === subjectId && item.termId === termId
  );
  return structuredClone({
    className: classRecord.name,
    subjectName: subject.name,
    submission,
    students: data.students.filter((student) => student.classId === classId && student.status === "Active").map((student) => {
      const score = submission?.scores?.find((item) => item.studentId === student.id);
      return {
        id: student.id,
        fullName: student.fullName,
        regNo: student.regNo,
        coursework: score?.coursework ?? "",
        exam: score?.exam ?? "",
      };
    }),
  });
}

export async function saveTeacherResultSubmission(teacherId, input, nextStatus = "Draft") {
  if (isLiveSession()) {
    const payload = await schoolApi("/api/teacher/results/submission", {
      method: "PUT",
      body: JSON.stringify({ ...input, status: nextStatus }),
    });
    return structuredClone(payload.submission);
  }
  const data = load();
  const teacher = data.teachers.find((item) => item.id === teacherId && item.status === "Active");
  const classRecord = data.classes.find((item) => item.id === input.classId);
  const subject = data.subjects.find((item) => item.id === input.subjectId);
  const term = getCurrentTerm(data);
  if (!teacher || !classRecord || !subject || !teacher.classIds.includes(classRecord.id) || !teacher.subjectIds.includes(subject.id)) {
    throw new Error("Choose a class and subject assigned to you.");
  }
  if (!["Draft", "Submitted"].includes(nextStatus)) throw new Error("Choose draft or submit for review.");
  const students = data.students.filter((student) => student.classId === classRecord.id && student.status === "Active");
  const scores = students.map((student) => {
    const supplied = (input.scores || []).find((item) => item.studentId === student.id) || {};
    const coursework = supplied.coursework === "" || supplied.coursework == null ? null : Number(supplied.coursework);
    const exam = supplied.exam === "" || supplied.exam == null ? null : Number(supplied.exam);
    if (coursework !== null && (!Number.isInteger(coursework) || coursework < 0 || coursework > 40)) throw new Error(`Coursework for ${student.fullName} must be a whole number from 0 to 40.`);
    if (exam !== null && (!Number.isInteger(exam) || exam < 0 || exam > 60)) throw new Error(`Exam score for ${student.fullName} must be a whole number from 0 to 60.`);
    if (nextStatus === "Submitted" && (coursework === null || exam === null)) throw new Error("Enter coursework and exam scores for every student before submitting.");
    return { studentId: student.id, coursework, exam, total: coursework === null || exam === null ? null : coursework + exam };
  });
  const existing = (data.teacherResultSubmissions || []).find((item) => item.id === input.id ||
    (item.teacherId === teacherId && item.classId === classRecord.id && item.subjectId === subject.id && item.termId === term.id));
  if (existing && existing.status !== "Draft") throw new Error("This result has already been submitted and is locked for review.");
  const saved = {
    ...existing,
    id: existing?.id || globalThis.crypto?.randomUUID?.() || `result-${Date.now()}`,
    teacherId,
    teacherName: teacher.fullName,
    classId: classRecord.id,
    className: classRecord.name,
    subjectId: subject.id,
    subjectName: subject.name,
    termId: term.id,
    termName: term.name,
    scores,
    status: nextStatus,
    createdAt: existing?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  data.teacherResultSubmissions = data.teacherResultSubmissions || [];
  const index = data.teacherResultSubmissions.findIndex((item) => item.id === saved.id);
  if (index >= 0) data.teacherResultSubmissions[index] = saved;
  else data.teacherResultSubmissions.unshift(saved);
  if (nextStatus === "Submitted") pushAdminNotification(data, "Teacher results submitted", `${subject.name} · ${classRecord.name}`, "/admin/results.html", teacher.fullName);
  localStorage.setItem(KEY, JSON.stringify(data));
  return structuredClone(saved);
}

export async function publishTeacherResultSubmission(submissionId) {
  if (isLiveSession()) {
    return structuredClone(await schoolApi(`/api/school/results/${encodeURIComponent(submissionId)}/publish`, { method: "POST" }));
  }
  const data = load();
  const submission = (data.teacherResultSubmissions || []).find((item) => item.id === submissionId);
  if (!submission || submission.status !== "Submitted") throw new Error("Only submitted results can be published.");
  const termStatus = data.academicSessions?.flatMap((session) => session.terms || []).find((term) => term.id === submission.termId)?.status;
  if (termStatus !== "COMPLETED") throw new Error("This term is still in progress. Close the term before publishing these results.");
  const subjectResults = submission.scores.map((score) => {
    const total = score.coursework + score.exam;
    const grade = total >= 80 ? "A" : total >= 70 ? "B" : total >= 60 ? "C" : total >= 50 ? "D" : total >= 40 ? "E" : "F";
    const remark = ({ A: "Excellent", B: "Very good", C: "Good", D: "Fair", E: "Pass", F: "Needs support" })[grade];
    const report = data.publishedResults.find((item) => item.studentId === score.studentId && item.termId === submission.termId);
    const result = { subjectId: submission.subjectId, subject: submission.subjectName, coursework: score.coursework, exam: score.exam, total, grade, remark };
    if (report) {
      report.subjects = report.subjects.filter((item) => item.subjectId !== submission.subjectId);
      report.subjects.push(result);
      report.publishedAt = new Date().toISOString();
    } else {
      data.publishedResults.push({ studentId: score.studentId, termId: submission.termId, termName: submission.termName, subjects: [result], publishedAt: new Date().toISOString() });
    }
    const student = data.students.find((item) => item.id === score.studentId);
    const targets = [{ role: "STUDENT", id: score.studentId, href: "/student/results.html" }];
    Object.entries(data.parentLinks || {}).forEach(([parentId, childIds]) => {
      if (childIds.includes(score.studentId)) targets.push({ role: "PARENT", id: parentId, href: "/parent/dashboard.html#child-progress" });
    });
    data.portalNotifications = data.portalNotifications || [];
    targets.forEach((target) => data.portalNotifications.unshift({
      id: globalThis.crypto?.randomUUID?.() || `result-alert-${Date.now()}-${target.id}`,
      targetRole: target.role,
      targetId: target.id,
      kind: "result",
      title: "A new report is available",
      detail: `${student?.fullName || "Student"} · ${submission.subjectName} · ${submission.termName}`,
      createdAt: new Date().toISOString(),
      href: target.href,
    }));
  });
  submission.status = "Published";
  submission.publishedAt = new Date().toISOString();
  pushAdminNotification(data, "Student results published", `${submission.subjectName} · ${submission.className}`, "/admin/results.html");
  localStorage.setItem(KEY, JSON.stringify(data));
  return structuredClone({ ...submission, publishedCount: subjectResults.length });
}

export async function getAdminChangeRequests() {
  await pause(70);
  return structuredClone([...(load().adminChangeRequests || [])].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))));
}

export async function reviewAdminChangeRequest(requestId, decision, note = "") {
  const data = load();
  const request = (data.adminChangeRequests || []).find((item) => item.id === requestId);
  if (!request || request.status !== "Pending") throw new Error("This request is no longer waiting for review.");
  if (!["Approved", "Declined"].includes(decision)) throw new Error("Choose an approval decision.");
  request.status = decision;
  request.reviewNote = String(note || "").trim().slice(0, 300);
  request.reviewedAt = new Date().toISOString();
  pushAdminNotification(data, `Change request ${decision.toLowerCase()}`, request.title, "/admin/requests.html");
  localStorage.setItem(KEY, JSON.stringify(data));
  return structuredClone(request);
}

export async function getAdminActivity() {
  await pause(60);
  return structuredClone([...(load().adminActivity || [])].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))));
}

export async function getAccountSettings(userId, role) {
  await pause(40);
  if (isLiveSession()) {
    const payload = await schoolApi("/api/auth/settings");
    return structuredClone({ ...payload.settings, role });
  }
  const data = load();
  const preferences = data.userPreferences?.[userId] || {};
  const user = JSON.parse(sessionStorage.getItem("authUser") || "{}");
  const teacher = data.teachers.find((item) => item.id === userId);
  const student = data.students.find((item) => item.id === userId);
  return structuredClone({
    fullName: preferences.fullName || user.fullName || teacher?.fullName || student?.fullName || "",
    email: preferences.email || user.email || teacher?.email || "",
    phone: preferences.phone || teacher?.phone || student?.guardianPhone || "",
    emailUpdates: preferences.emailUpdates ?? true,
    schoolNotices: preferences.schoolNotices ?? true,
    resultAlerts: preferences.resultAlerts ?? true,
    role,
  });
}

export async function saveAccountSettings(userId, role, settings) {
  const fullName = String(settings.fullName || "").trim();
  const phone = String(settings.phone || "").trim();
  if (role === "PARENT" && (fullName.length < 2 || fullName.length > 100)) throw new Error("Enter a name between 2 and 100 characters.");
  if (phone.length > 30) throw new Error("Use a phone number with no more than 30 characters.");
  if (isLiveSession()) {
    const payload = await schoolApi("/api/auth/settings", {
      method: "PATCH",
      body: JSON.stringify({
        fullName,
        phone,
        emailUpdates: Boolean(settings.emailUpdates),
        schoolNotices: Boolean(settings.schoolNotices),
        resultAlerts: Boolean(settings.resultAlerts),
      }),
    });
    const user = JSON.parse(sessionStorage.getItem("authUser") || "{}");
    user.fullName = payload.settings.fullName;
    sessionStorage.setItem("authUser", JSON.stringify(user));
    return structuredClone({ ...payload.settings, role });
  }
  const data = load();
  data.userPreferences = data.userPreferences || {};
  data.userPreferences[userId] = {
    ...(data.userPreferences[userId] || {}),
    fullName: role === "PARENT" ? fullName : undefined,
    phone,
    emailUpdates: Boolean(settings.emailUpdates),
    schoolNotices: Boolean(settings.schoolNotices),
    resultAlerts: Boolean(settings.resultAlerts),
    updatedAt: new Date().toISOString(),
  };
  localStorage.setItem(KEY, JSON.stringify(data));
  if (role === "PARENT") {
    try {
      const user = JSON.parse(sessionStorage.getItem("authUser") || "{}");
      user.fullName = fullName;
      sessionStorage.setItem("authUser", JSON.stringify(user));
    } catch (error) { /* The saved account preferences remain on the server. */ }
  }
  return getAccountSettings(userId, role);
}

export async function getPlatformSecurity() {
  throw new Error("Platform security settings are not connected to live data yet.");
}

export async function savePlatformSecurity(settings) {
  const data = load();
  const invitationExpiryDays = Number(settings.invitationExpiryDays);
  const sessionTimeoutMinutes = Number(settings.sessionTimeoutMinutes);
  if (!Number.isInteger(invitationExpiryDays) || invitationExpiryDays < 1 || invitationExpiryDays > 30) throw new Error("Set invitation expiry from 1 to 30 days.");
  if (!Number.isInteger(sessionTimeoutMinutes) || sessionTimeoutMinutes < 15 || sessionTimeoutMinutes > 480) throw new Error("Set session timeout from 15 to 480 minutes.");
  data.platformSecurity = {
    adminOtpEveryLogin: Boolean(settings.adminOtpEveryLogin),
    staffOtpNewDevice: Boolean(settings.staffOtpNewDevice),
    parentOtpNewDevice: Boolean(settings.parentOtpNewDevice),
    invitationExpiryDays,
    sessionTimeoutMinutes,
  };
  localStorage.setItem(KEY, JSON.stringify(data));
  return structuredClone(data.platformSecurity);
}

function nextRegistrationNumber(data, entryYear, classRecord) {
  const junior = classRecord.section === "JUNIOR";
  const streamCode = classRecord.streamCode;
  const matching = data.students.filter((student) =>
    String(student.entryYear) === String(entryYear) &&
    student.divisionAtEntry === (junior ? "JUNIOR" : "SENIOR") &&
    (junior || student.streamCode === streamCode)
  );
  const highest = matching.reduce((max, student) => {
    const sequence = Number(String(student.regNo || "").split("/").at(-1));
    return Number.isFinite(sequence) ? Math.max(max, sequence) : max;
  }, 0);
  const number = String(highest + 1).padStart(3, "0");
  if (junior) return `${entryYear}/${number}`;
  return `${entryYear}/${streamCode}/${number}`;
}
