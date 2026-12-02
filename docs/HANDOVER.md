# COMPLETE PROJECT HANDOVER — SCHOOL PLATFORM

## 1. PROJECT IDENTITY AND OBJECTIVE

Project name: **School Platform**

Main local project directories:

- Frontend: `C:\Projects\school-platform`
- Main backend: `C:\Projects\backend`

GitHub repository:
https://github.com/bethelchinwuba-ops/school-platform/tree/main

The project is a multi-school management platform intended to support:

- Primary schools
- Secondary schools
- Combined primary and secondary schools
- Eventually universities and other educational institutions

The platform should support four main user categories:

1. School administrators
2. Teachers
3. Students
4. Parents

The goal is to build a complete, professional, production-ready school management system, not just a demonstration website.

### Main product features

- School registration and onboarding
- Administrator account creation
- Email verification using six-digit OTP codes
- Secure login and authentication
- Password recovery and reset
- School administration dashboard
- Teacher management
- Student management
- Parent management
- Attendance management
- Academic results and grades
- School records and profiles
- Role-based permissions
- Secure database storage
- Responsive web interface

The frontend is still under development. Continue from the existing design and code rather than rebuilding everything unnecessarily.

---

# 2. DEVELOPMENT ENVIRONMENT

The development environment is:

- Operating system: Windows 11
- Terminal: PowerShell
- Editor: Visual Studio Code
- Node.js: v26.14.0
- PostgreSQL: Version 19
- Prisma: 7.10.1
- Express: 5.3.0
- Frontend: HTML, CSS and JavaScript

### Important directory distinction

There are two separate directories.

**Main backend:**

`C:\Projects\backend`

This is the active backend implementation. It contains the Prisma configuration, database integration, controllers, services, routes and utilities.

**Frontend:**

`C:\Projects\school-platform`

This contains the HTML pages, CSS, JavaScript, assets and website interface.

There was an older backend implementation under:

`C:\Projects\school-platform\server`

That older implementation initially used in-memory school data and a demonstration OTP flow. The newer backend in `C:\Projects\backend` is intended to replace that implementation.

Do not accidentally modify the old backend instead of the main backend.

---

# 3. FRONTEND WORK COMPLETED

The frontend already has an existing design system.

### Existing HTML pages

Inside `C:\Projects\school-platform`:

- `index.html` — homepage
- `register.html` — school registration
- `verify.html` — email verification
- `forgot.html` — forgot-password page

Important: There is currently no confirmed `signin.html` page.

### Existing CSS files

Inside `css`:

- `tokens.css`
- `base.css`
- `landing.css`
- `auth.css`

The authentication pages use the existing CSS files:

- `tokens.css`
- `base.css`
- `auth.css`

The registration page uses the following layout classes:

- `auth`
- `auth--reverse`
- `auth__welcome`
- `auth__form`
- `auth__switch`
- `field`
- `btn`
- `form-note`

Reuse these classes when building new authentication pages.

Do not introduce an unrelated design system.

### Existing JavaScript files

Inside `js`:

- `landing.js`
- `register.js`
- `verify.js`
- `forgot.js`
- `theme.js`

The registration and verification JavaScript files have been updated to communicate with the new backend.

### Registration page

`register.html` contains:

- School name
- School type
- Administrator's full name
- Email
- Password
- Confirm password
- Terms and privacy agreement
- Create school button
- Sign-in link

The school type options include primary and secondary school, with university indicated as coming soon.

The registration page includes the School Platform logo and a welcome section explaining the platform's purpose.

Its current sign-in link points to `signin.html`, which does not exist yet.

### Registration JavaScript

File:

`C:\Projects\school-platform\js\register.js`

The file was replaced with a backend-connected implementation.

Its important API configuration is:

`http://127.0.0.1:5000`

It performs frontend validation and sends registration data to:

`POST /api/auth/register`

It validates:

- School name
- Administrator name
- Email
- Password length
- Password confirmation
- School type

It also includes password visibility functionality.

It stores the pending email in `sessionStorage` and redirects to `verify.html` after registration.

It does not store the user's password in browser storage.

### Email verification page

File:

`verify.html`

It contains six OTP input fields.

Important element IDs include:

- `otp-form`
- `email-masked`
- `otp`
- `otp-error`
- `timer`
- `verify`
- `resend`
- `resend-wait`
- `done`
- `demo`

The page loads `js/verify.js`.

### Verification JavaScript

File:

`js/verify.js`

This file was replaced with a backend-connected implementation.

It:

- Retrieves the pending email from `sessionStorage`.
- Displays a masked email address.
- Accepts a six-digit verification code.
- Supports entering and pasting the code.
- Supports keyboard navigation between OTP fields.
- Calls the backend verification endpoint.
- Provides a five-minute countdown.
- Provides a 30-second resend cooldown.
- Calls the resend endpoint.
- Removes the pending email after successful verification.

The frontend countdown is only a user-interface aid. The backend controls actual OTP expiration.

### Forgot-password page

File:

`forgot.html`

Existing JavaScript:

`js/forgot.js`

The password recovery frontend was originally incomplete and needs inspection.

Do not assume password-reset functionality is fully implemented in the backend.

---

# 4. BACKEND ARCHITECTURE

The active backend is:

`C:\Projects\backend`

It uses:

- Express 5
- PostgreSQL 19
- Prisma 7.10.1
- Prisma PostgreSQL adapter
- JWT
- Nodemailer
- scrypt password hashing
- HMAC-based OTP hashing
- Helmet
- CORS (in the earlier separate-origin configuration)
- express-rate-limit

### Installed dependencies

The backend has these important dependencies:

- `@prisma/adapter-pg`
- `@prisma/client`
- `bcrypt`
- `cors`
- `dotenv`
- `express`
- `express-rate-limit`
- `helmet`
- `jsonwebtoken`
- `nodemailer`
- `pg`
- `prisma`
- `zod`

The project uses ES modules:

`"type": "module"`

Important scripts:

- `npm run dev`
- `npm start`

Development server command:

`npm run dev`

---

# 5. DATABASE AND PRISMA

PostgreSQL is installed and the Windows service is:

`postgresql-x64-19`

The service was confirmed running.

Database name:

`school_platform`

Database connection was tested successfully using `test-db.js`.

The test returned:

`DATABASE CONNECTION SUCCESSFUL`

Prisma validation and generation succeeded.

Commands previously executed successfully:

`npx prisma validate`

`npx prisma generate`

The database migrations applied include:

- `20261202122336_init`
- `20261202141155_add_otp_attempts`

### Prisma configuration

File:

`prisma7.config.ts`

The project uses Prisma 7 configuration with:

- Schema path: `prisma/schema.prisma`
- Migrations path: `prisma/migrations`
- Database URL loaded from environment variables

### Prisma client

File:

`src/config/prisma.js`

It uses:

- `PrismaPg`
- `PrismaClient`
- `DATABASE_URL`

The database client is exported as:

`prisma`

### Current database models

The schema includes these models:

**School**

Fields include:

- id
- name
- type
- email
- phone
- address
- status
- createdAt
- updatedAt
- memberships

**User**

Fields include:

- id
- fullName
- email
- passwordHash
- emailVerified
- status
- createdAt
- updatedAt
- memberships
- verifications
- passwordResets

**SchoolMembership**

Connects users to schools and assigns roles.

Fields include:

- id
- userId
- schoolId
- role
- createdAt

It has a unique constraint on userId and schoolId.

**EmailVerification**

Fields include:

- id
- userId
- codeHash
- expiresAt
- usedAt
- attempts
- createdAt

**PasswordReset**

Fields include:

- id
- userId
- tokenHash
- expiresAt
- usedAt
- createdAt

### Enums

UserRole:

- SUPER_ADMIN
- SCHOOL_ADMIN
- TEACHER
- STUDENT
- PARENT

SchoolType:

- PRIMARY
- SECONDARY
- BOTH

AccountStatus:

- PENDING
- ACTIVE
- SUSPENDED

The schema uses PostgreSQL and UUID identifiers.

---

# 6. BACKEND FILES IMPLEMENTED

The following backend files have been created or updated.

### `src/server.js`

This is the main Express server.

It includes:

- Environment configuration
- Express initialization
- Helmet security middleware
- JSON body parsing
- Global rate limiting
- Authentication routes
- Database health check
- Static frontend hosting
- 404 handling
- Error handling
- Graceful shutdown
- Prisma disconnection on shutdown

### Important: single-port configuration

Originally, the frontend and backend ran separately.

The frontend used port 5500 and the backend used port 5000.

This caused confusion and connection problems.

We changed the architecture so Express serves the frontend directly.

The current server uses:

`path.resolve(__dirname, "../../school-platform")`

to resolve the frontend directory.

It serves the frontend using:

`app.use(express.static(frontendPath))`

The server now runs on port:

`5000`

The frontend and backend share the same origin.

Current server startup output:

`School Platform running at http://127.0.0.1:5000`

`Serving frontend from: C:\Projects\school-platform`

This configuration was tested successfully. The registration page loaded through the Express server.

### Current URLs

Homepage:

`http://127.0.0.1:5000/`

Registration:

`http://127.0.0.1:5000/register.html`

Verification:

`http://127.0.0.1:5000/verify.html`

Health check:

`http://127.0.0.1:5000/api/health`

Do not return to the separate Python server or port 5501 setup unless there is a specific reason.

### `src/utils/passwords.js`

Password hashing uses Node.js `crypto.scrypt`.

Functions:

- `hashPassword(password)`
- `verifyPassword(password, stored)`

The implementation uses random salts and timing-safe comparison.

The password is never stored as plaintext.

### `src/utils/otp.js`

OTP functionality uses:

- `randomInt`
- `createHmac`
- `timingSafeEqual`

Functions:

- `generateOtp()`
- `hashOtp(code)`
- `verifyOtp(code, storedHash)`

OTP codes are six digits.

Only the HMAC hash is stored in the database.

The HMAC uses the application's JWT secret.

### `src/utils/email.js`

Email delivery uses Nodemailer with Gmail SMTP.

SMTP configuration:

- Host: `smtp.gmail.com`
- Port: `465`
- Secure connection: enabled
- Authentication: environment variables

Environment variable names:

- `MAIL_USER`
- `MAIL_APP_PASSWORD`

The email contains a six-digit verification code and an expiry notice.

Do not ask the user to expose the actual environment variable values.

### `src/services/emailVerification.js`

This service handles server-side OTP generation, storage, email delivery and verification.

Current settings:

- OTP expiry: 5 minutes
- Resend wait: 30 seconds
- Maximum verification attempts: 5

The service:

1. Checks for an existing active verification.
2. Enforces the resend cooldown.
3. Generates a new six-digit OTP.
4. Stores its HMAC hash.
5. Invalidates earlier unused codes.
6. Sends the email.
7. Invalidates the new code if email delivery fails.
8. Checks the submitted code against the stored hash.
9. Increments failed attempts.
10. Marks a successful code as used.
11. Activates the user account.

### `src/controllers/authController.js`

The original implementation included:

- `register`
- `verifyEmail`
- `resendVerification`

Registration creates the school, user and school membership inside a Prisma transaction.

The school administrator is assigned the role:

`SCHOOL_ADMIN`

Both school and user begin with:

`PENDING`

Email verification activates the user, and the controller activates the associated school.

Duplicate school/user email errors are handled using Prisma error `P2002`.

### `src/routes/authRoutes.js`

Original authentication routes:

- `POST /register`
- `POST /verify-email`
- `POST /resend-verification`

Rate limiters were added for registration and verification.

---

# 7. LOGIN IMPLEMENTATION — CURRENT STATUS

We discovered that login was not implemented in the original backend.

There was no:

- `signin.html`
- `js/signin.js`
- `/api/auth/login` route

The registration page linked to `signin.html`, but the file did not exist.

A complete replacement for `authController.js` was subsequently provided, adding a `login` function.

The proposed login function:

1. Validates email and password.
2. Finds the user in PostgreSQL.
3. Loads school memberships.
4. Verifies the password with `verifyPassword`.
5. Rejects incorrect credentials.
6. Rejects accounts that have not verified their email.
7. Rejects inactive accounts.
8. Generates a JWT with a one-hour expiry.
9. Returns the token and user information.

A replacement for `authRoutes.js` was also provided, adding:

`POST /api/auth/login`

with a login rate limiter.

**Important:** The user has not confirmed that the replacement controller and routes passed syntax checks or that login works. Inspect the actual local files before assuming this implementation is complete.

The frontend login page and JavaScript have NOT been created.

---

# 8. REGISTRATION AND EMAIL VERIFICATION — ACTUAL TEST RESULTS

These are important findings from the development session.

### Database connection

Confirmed working.

### Prisma

- Validation succeeded.
- Client generation succeeded.
- Migrations were applied.
- Database connection succeeded.

### API health check

This endpoint worked:

`http://127.0.0.1:5000/api/health`

It returned:

- status: `ok`
- database: `connected`
- timestamp

### Registration endpoint

The registration endpoint was tested directly with PowerShell.

An early test returned HTTP 503:

`Your account was created, but the verification email could not be sent. Please try requesting another code.`

This showed that the school and user could be created, but SMTP delivery had failed during that test.

### Email delivery

Later, a real verification email successfully arrived in the user's email inbox.

The user entered the code and confirmed that email verification succeeded.

This is important: email delivery worked at least once.

However, subsequent attempts have been inconsistent.

The user later reported that the registration page said a verification code had been sent, but no email arrived.

Therefore, email delivery must NOT be treated as fully resolved.

### Important resend bug

The current `resendVerification` controller catches errors from `createVerification()` and logs them, but still returns HTTP 200 with a generic success message.

This means the frontend can display a message suggesting that a code was sent even when the SMTP operation failed.

This needs to be corrected or redesigned carefully.

The application should provide an honest and useful delivery status while avoiding account-enumeration vulnerabilities.

### Spam-folder concern

The user also asked why verification emails might land in Spam.

Potential improvements include:

- SPF
- DKIM
- DMARC
- Better sender reputation
- Consistent sender identity
- Professional email templates

The project currently uses Gmail SMTP, not a confirmed domain-based transactional email service.

---

# 9. CURRENT MOST IMPORTANT PROBLEMS

Please address these in order.

## Priority 1: Stabilize registration and email delivery

Registration was previously successful and email verification worked once.

But the latest reports indicate that new registration attempts sometimes display a sent message without an email arriving.

Inspect:

- `src/utils/email.js`
- `src/services/emailVerification.js`
- `src/controllers/authController.js`
- `src/routes/authRoutes.js`
- The registration frontend JavaScript
- The verification frontend JavaScript

Check whether the SMTP operation actually succeeds.

Add safe, useful diagnostics that do not expose credentials.

Do not print `.env` contents.

Make the resend endpoint accurately handle SMTP errors and cooldowns.

Check whether an existing PENDING account is preventing another registration.

Do not tell the user to repeatedly create accounts with the same email.

## Priority 2: Finish login

Create:

- `signin.html`
- `js/signin.js`

Use the existing authentication CSS and visual design.

Login should connect to:

`POST /api/auth/login`

It should:

- Validate email and password.
- Show/hide password.
- Show clear error messages.
- Provide a forgot-password link.
- Store authentication state safely.
- Redirect successfully authenticated users to the appropriate dashboard.

Do not create a fake login flow.

The backend must authenticate the user.

## Priority 3: Complete authentication security

Implement and test:

- JWT authentication middleware
- Protected API routes
- Role-based access control
- School membership validation
- Token expiry handling
- Logout behavior
- Secure frontend authentication state

Do not assume that merely issuing a JWT protects the application's API.

## Priority 4: Complete password recovery

Inspect the existing `forgot.html` and `js/forgot.js`.

Implement the missing backend functionality if necessary:

- Request password reset
- Generate secure reset tokens
- Store token hashes
- Expire reset tokens
- Send reset emails
- Verify reset tokens
- Update password hashes
- Invalidate used tokens

Use the existing PasswordReset Prisma model if suitable.

## Priority 5: Build the actual school management system

After authentication is stable, continue developing:

- School administrator dashboard
- Teacher management
- Student management
- Parent management
- Attendance
- Results and grades
- School settings
- User profiles
- Role-based dashboards

All important data must be stored in PostgreSQL.

---

# 10. SECURITY AND DEVELOPMENT RULES

Follow these rules throughout development:

1. Never store plaintext passwords.
2. Never store plaintext OTP codes.
3. Never expose database credentials.
4. Never expose JWT secrets.
5. Never expose Gmail App Passwords.
6. Validate all input on the backend.
7. Protect authentication routes with rate limiting.
8. Use proper authorization, not just frontend role checks.
9. Do not allow one school to access another school's private data.
10. Use Prisma transactions for related database operations.
11. Do not silently swallow email delivery errors.
12. Do not fabricate successful API responses.
13. Preserve working functionality when modifying files.
14. Do not delete existing pages or CSS without a reason.
15. Keep the application responsive on desktop, tablet and mobile.

Some credentials were previously exposed during development conversations. Recommend rotating the database password, JWT secret and Gmail App Password before using real accounts or deploying publicly.

Never request that the user paste their `.env` file into the conversation.

---

# 11. IMPORTANT DEVELOPMENT WORKFLOW

The user is developing on Windows using VS Code and PowerShell.

Give clear instructions with exact file paths.

When changing a file, preferably provide the complete replacement code when requested.

Work incrementally.

Do not change ten unrelated files at once.

For every implementation:

1. Explain what the change does.
2. Identify the exact file.
3. Provide the complete code if replacing a file.
4. Provide the command to validate it.
5. Wait for the user's output.
6. Fix errors before moving to the next task.

Do not assume that code has been saved merely because it was supplied.

Inspect the actual repository and local files first.

### Useful validation commands

Backend controller syntax:

`node --check .\src\controllers\authController.js`

Route syntax:

`node --check .\src\routes\authRoutes.js`

Prisma validation:

`npx prisma validate`

Prisma client generation:

`npx prisma generate`

Start backend:

`npm run dev`

Database health test:

`Invoke-RestMethod http://127.0.0.1:5000/api/health`

### Starting the backend

```powershell
cd C:\Projects\backend
npm run dev
```

Keep the backend terminal open.

Frontend and backend now share port 5000.

---

# 12. WHAT I EXPECT YOU TO DO NEXT

You are taking over the project as a senior full-stack engineer.

Start by inspecting the current local code and repository.

Do not immediately rewrite the project.

First, report:

1. What files currently exist.
2. Which backend features are actually implemented.
3. Which frontend pages are complete.
4. Whether the login implementation was saved correctly.
5. Whether registration is still functional.
6. Why email delivery is inconsistent.
7. Whether the resend endpoint falsely reports success.
8. Which security features are still missing.

Then give me a prioritized development plan.

### Immediate task

The first task should be to stabilize registration and email verification because the user has already successfully registered and verified an account once, but subsequent email delivery is inconsistent.

Next, finish the login page and connect it to the real backend.

After that, continue the remaining frontend and dashboard development.

### Final instruction

Treat the existing project as an ongoing development project.

Preserve the existing branding, CSS, frontend structure, backend architecture, PostgreSQL database and working authentication components.

Do not restart from scratch unless you can demonstrate that the existing implementation is unusable.

I want a complete, secure, professional school management platform that can eventually be deployed and used by real schools.
