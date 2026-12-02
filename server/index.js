import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { randomUUID } from "node:crypto";
import { hashPassword } from "./passwords.js";

const app = express();
const PORT = process.env.PORT || 3000;
const allowedOrigins = (process.env.CLIENT_ORIGIN || "http://127.0.0.1:5500,http://localhost:5500").split(",");

app.use(helmet());
app.use(cors({ origin: allowedOrigins }));
app.use(express.json({ limit: "10kb" }));

// Temporary storage. It disappears when the server restarts (PostgreSQL comes soon).
const pendingSchools = [];

const isText = (v, min, max) =>
  typeof v === "string" && v.trim().length >= min && v.trim().length <= max;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const registerLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: { error: "Too many attempts. Please try again in a few minutes." },
});

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", time: new Date().toISOString() });
});

app.post("/api/register", registerLimiter, async (req, res, next) => {
  try {
    const { school, type, admin, email, password } = req.body ?? {};
    const errors = {};

    if (!isText(school, 3, 100)) errors.school = "Enter your school's full name.";
    if (type !== "secondary") errors.type = "Choose a school type.";
    if (!isText(admin, 3, 100)) errors.admin = "Enter your full name.";
    if (!isText(email, 5, 200) || !emailPattern.test(email.trim())) {
      errors.email = "Enter a valid email address.";
    }
    if (typeof password !== "string" || password.length < 8 || password.length > 128) {
      errors.password = "Use between 8 and 128 characters.";
    }

    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ errors });
    }

    const cleanEmail = email.trim().toLowerCase();
    const exists = pendingSchools.some((s) => s.email === cleanEmail);

    // The reply is the same whether or not the email is already registered,
    // so nobody can use this form to find out who has an account.
    if (!exists) {
      pendingSchools.push({
        id: randomUUID(),
        school: school.trim(),
        type,
        admin: admin.trim(),
        email: cleanEmail,
        passwordHash: await hashPassword(password),
        verified: false,
        createdAt: new Date().toISOString(),
      });
      console.log("New registration:", cleanEmail, "(" + pendingSchools.length + " total)");
    }

    res.status(201).json({
      message: "Check your email for the verification code.",
    });
  } catch (err) {
    next(err);
  }
});

app.use((req, res) => {
  res.status(404).json({ error: "Not found" });
});

app.use((err, req, res, next) => {
  const status = err.status && err.status < 500 ? err.status : 500;
  if (status === 500) console.error(err);
  res.status(status).json({ error: status === 500 ? "Something went wrong." : "Bad request." });
});

app.listen(PORT, () => {
  console.log("Server running on http://localhost:" + PORT);
});