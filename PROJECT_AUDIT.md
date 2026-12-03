# VibeChat Project Audit Report

**Audit date:** 2026-12-04
**Scope:** Frontend, backend, REST API, Socket.IO signaling, data models, configuration, dependencies, and deployment configuration

## Remediation Status

The security and quality fixes listed in this report have been applied. Final validation:

- Frontend production build: **passed**
- Backend JavaScript syntax: **passed**
- Frontend lint: **0 errors, 9 dependency warnings**
- Postman collection: **42 requests validated**

## API Verification Status

- `GET /` — 200, API health response verified.
- `POST /api/auth/send-register-otp` — 200 success and EmailJS delivery verified locally.
- `POST /api/auth/login` — 400 response for invalid credentials; 200 for valid credentials.
- `GET /api/auth/check` — 401 when no bearer token or JWT cookie is present.
- `GET /api/chats` — 401 when no bearer token or JWT cookie is present.
- `POST /api/public/contact` — 201 for a valid contact submission.
- Malformed JSON requests — 400 with a clear parser error.
- Protected route families require JWT bearer or HTTP-only JWT cookie authentication.

## 1. Executive Summary

VibeChat builds successfully, but the current project has one critical authentication weakness, several high-impact authorization gaps, and substantial frontend lint debt. The most urgent work is to remove the unauthenticated Socket.IO fallback, enforce chat membership on message and chat-state operations, restrict CORS, and add server-side input validation.

| Area | Rating | Summary |
|---|---|---|
| REST API security | High risk | Missing membership and object-ownership checks on multiple endpoints |
| Authentication | High risk | Socket fallback accepts a caller-supplied user ID |
| Frontend | Needs work | 163 lint errors, 9 lint warnings |
| Production build | Passing | Vite production build succeeds |
| API coverage | Complete | 42 HTTP routes documented in Postman |
| Testing | Weak | No meaningful automated test suite identified |

## 2. Validation Performed

- Reviewed the React/Vite frontend and all Zustand stores.
- Reviewed all Express routers and controllers.
- Reviewed all Mongoose models and Socket.IO handlers.
- Reviewed Vercel and environment configuration.
- Ran `npm run build` in `client`; it passed.
- Ran `npm run lint` in `client`; it failed with **172 problems: 163 errors and 9 warnings**.

## 3. Critical Findings

### AUD-001: Socket.IO connections can impersonate arbitrary users

**Severity:** Critical
**Locations:** `server/src/socket/socket.js`

The authentication middleware accepts `handshake.auth.userId` as a fallback even when no valid JWT is present. The `setup` event also trusts a caller-provided user ID and calls `registerUserSocket`. An unauthenticated or malicious client can join another user's personal room, receive private messages and status updates, and emit events as that user.

**Required fix:**
- Require valid JWT authentication for every Socket.IO connection.
- Remove `handshake.auth.userId` fallback.
- Derive the socket identity only from the verified token.
- Do not allow `setup` to override a verified identity.
- Add membership checks before joining arbitrary chat rooms.

### AUD-002: Socket and REST identity are not consistently protected

**Severity:** High
**Locations:** `server/src/socket/socket.js`, `server/src/middleware/authMiddleware.js`

Socket middleware contains a hardcoded fallback JWT secret, while REST authentication requires `JWT_SECRET`. If the environment variable is absent, socket authentication uses a known public string. This creates a predictable credential validation path.

**Required fix:**
- Remove the hardcoded secret.
- Fail startup if `JWT_SECRET` is missing.
- Share one authentication implementation for HTTP and WebSocket transports.

## 4. High Findings

### AUD-003: Chat membership is not checked on message operations

**Severity:** High
**Locations:** `server/src/controllers/messageController.js`

The following operations do not verify that the caller belongs to the target chat:
- Search messages
- Mark messages as read
- React to messages
- Star/unstar messages

Any authenticated user with a chat, message, or chat ID can affect or inspect the target resource.

**Required fix:** Load the chat and enforce `chat.users` membership before any of these operations.

### AUD-004: Delete-message authorization is incomplete

**Severity:** High
**Locations:** `server/src/controllers/messageController.js`

If `forEveryone` is true but the caller is not the sender, the endpoint falls through to “delete for me.” This is not a “delete for everyone” violation, but it provides no membership check and allows users to write arbitrary message IDs to `deletedFor`. Since a client can delete a message for themselves, the endpoint should still require membership and should return an explicit forbidden response for invalid `forEveryone` use by a non-owner.

**Required fix:** Validate membership and sender ownership explicitly; avoid ambiguous fallback behavior.

### AUD-005: Arbitrary users can mutate chat state

**Severity:** High
**Locations:** `server/src/controllers/chatController.js`

`PUT /api/chats/:chatId/state` loads a chat and modifies a per-user state entry without checking whether the caller is a member. It can expose or alter state for known chat IDs.

**Required fix:** Return 403 for any non-member and return 404 for hidden chat IDs where appropriate.

### AUD-006: Group administration endpoints lack several object-existence checks

**Severity:** High
**Locations:** `server/src/controllers/chatController.js`

Group add, remove, and admin endpoints validate the chat and chat admin, but do not consistently verify:
- The target user exists.
- The target is currently a group member before removal/admin assignment.
- Duplicate memberships are prevented.
- A removed admin or member is not granted stale state.

**Required fix:** Validate IDs, use `$addToSet`, verify membership, and perform group operations atomically.

### AUD-007: CORS configuration trusts every origin

**Severity:** High
**Locations:** `server/server.js`

The REST CORS and Socket.IO CORS callbacks accept every origin, while credentials are enabled. An allow-all credential policy is unsafe and should be replaced with an explicit allowlist of trusted frontend origins.

**Required fix:** Use `FRONTEND_URL`/an origin allowlist and reject unknown origins.

### AUD-008: Status viewing has weak authorization

**Severity:** High
**Locations:** `server/src/controllers/statusController.js`

`POST /api/status/:statusId/view` does not verify that the status is active or that the viewer is an accepted contact of the owner. A known status ID can be viewed and the view recorded by unrelated authenticated users.

**Required fix:** Check status expiration and relationship/membership before recording a view.

### AUD-009: Direct chat creation does not validate the target or blocked relationship

**Severity:** High
**Locations:** `server/src/controllers/chatController.js`

`POST /api/chats` accepts any `userId` and creates or returns a chat without verifying that the target user exists or that blocking rules allow the interaction.

**Required fix:** Validate user existence and one-on-one chat authorization, including block state.

## 5. Medium Findings

### AUD-010: Public contact endpoint has no abuse protection

**Severity:** Medium
**Locations:** `server/src/routes/publicRouter.js`, `server/src/controllers/publicController.js`

The contact endpoint has no dedicated rate limit and only checks presence. It can be used for spam or unbounded database writes.

**Required fix:** Add route-specific limits, length limits, and server-side email validation.

### AUD-011: Password-reset flow lacks reset-attempt state

**Severity:** Medium
**Locations:** `server/src/controllers/authController.js`

The password reset OTP has an expiration time but no failed-attempt counter or lockout. The OTP remains usable until success or expiry.

**Required fix:** Track failed reset attempts and invalidate the OTP after a small limit.

### AUD-012: Registration and forgot-password endpoints can disclose account state

**Severity:** Medium
**Locations:** `server/src/controllers/authController.js`

- Registration and resend endpoints reveal whether an email is registered or pending.
- Forgot-password returns a different result for existing and missing accounts.

**Required fix:** Use generic responses where account enumeration is not required, while retaining separate UX state only if operationally necessary.

### AUD-013: Uploaded file MIME types are not independently validated

**Severity:** Medium
**Locations:** `server/src/routes/userRouter.js`, `server/src/routes/messageRouter.js`, `server/src/controllers/userController.js`, `server/src/controllers/messageController.js`

The profile and attachment endpoints rely on client MIME metadata and size limits. Profile image upload does not require `req.file.mimetype` to start with `image/`.

**Required fix:** Validate magic bytes/MIME types, limit accepted types, and reject mixed or executable uploads.

### AUD-014: Profile fields accept unbounded or invalid values

**Severity:** Medium
**Locations:** `server/src/controllers/userController.js`

`fullName`, `phone`, `about`, and settings values are not length- or enum-validated. Invalid theme values can break UI behavior and excessively large strings increase database and response cost.

**Required fix:** Add schema validation and explicit limits.

### AUD-015: Search inputs are inserted into MongoDB regexes

**Severity:** Medium
**Locations:** `server/src/controllers/userController.js`, `server/src/controllers/messageController.js`

User, global, and message search use caller text as `$regex`/Mongoose regex input. While MongoDB drivers avoid JavaScript injection, unbounded patterns can create slow or expensive regular-expression queries.

**Required fix:** Escape regex metacharacters or use text indexes for search.

### AUD-016: Google login trust does not validate `email_verified`

**Severity:** Medium
**Locations:** `server/src/middleware/googleMiddleware.js`

The middleware compares email and subject with the client payload but does not check `payload.email_verified === true`.

**Required fix:** Require `email_verified`, verify the issuer/audience, and ignore caller-controlled display values when creating/updating accounts.

### AUD-017: Static assets are cached too aggressively

**Severity:** Medium
**Locations:** `server/server.js`

`express.static` applies `maxAge: "1y"` and `immutable: true` to the entire frontend output, including `index.html`.

**Required fix:** Let Vite-hashed assets remain immutable; configure `index.html` with `no-cache` and set shorter/no cache on unhashed HTML.

### AUD-018: Production deployment may return the backend on root asset paths

**Severity:** Medium
**Locations:** `vercel.json`

The catch-all rewrite sends every non-`/api` path to `/`, and the backend Rewrite sends `/api/*` to Render. This is workable for a SPA but can hide 404 behavior and may double-proxy API requests depending on deployment topology.

**Required fix:** Define a complete route allowlist and verify that Vercel asset paths and Socket.IO/WebSocket traffic are not incorrectly rewritten.

### AUD-019: Express error responses expose internals inconsistently

**Severity:** Medium
**Locations:** `server/server.js`, `server/src/controllers/*`

Several error handlers echo `error.message`, and some catch blocks return 500 bodies that may contain Cloudinary or infrastructure details.

**Required fix:** Return stable public errors and log technical details only in server logs.

## 6. Low and Quality Findings

### AUD-020: Frontend has extensive lint debt

**Severity:** Low/Quality
**Locations:** `client/src`

The lint run reports 163 errors and 9 warnings. Major categories include unused imports, unused variables, empty catch blocks, `setState` inside effects, hook dependency warnings, and React import modernization issues.

**Required fix:** Prioritize functional warnings, then enable CI lint gating after correcting existing issues.

### AUD-021: Logging is noisy and uses `console.*`

**Severity:** Low
**Locations:** Backend and frontend

The project has no structured logging, log level, request ID, or correlation support.

**Required fix:** Adopt a logger and redact secrets, credentials, OTPs, and PII.

### AUD-022: No automated test suite

**Severity:** Low/Quality
**Locations:** Root, client, server

No test scripts or meaningful test files were identified.

**Required fix:** Add API integration tests for auth, authorization, message/chat membership, uploads, and password reset; add frontend store/component tests.

### AUD-023: Environment documentation omits frontend and Google variables

**Severity:** Low
**Locations:** `server/.env.example`, `Google_Login_Guide.md`

The backend example omits `GOOGLE_CLIENT_ID` and frontend variables such as `VITE_GOOGLE_CLIENT_ID`, `VITE_API_URL`, and `VITE_DEV_API_URL`.

**Required fix:** Add a complete environment matrix for local and production deployments.

### AUD-024: Database retry and DNS behavior can be platform-specific

**Severity:** Low
**Locations:** `server/src/config/db.js`

The process forcibly replaces DNS servers with public resolvers. This is not necessary on every platform and can conflict with enterprise DNS/VPN environments.

**Required fix:** Remove global DNS overrides or make them opt-in.

### AUD-025: General API limiter is permissive

**Severity:** Low
**Locations:** `server/server.js`

The global limiter allows 1000 requests per 15 minutes. It is not a meaningful anti-abuse limit for expensive endpoints.

**Required fix:** Add endpoint-specific limits for login, OTP, reset, uploads, contact submission, search, and message creation.

## 7. Positive Findings

- Password registration uses bcrypt for stored passwords and OTPs.
- JWTs are HTTP-only cookies with a bearer fallback.
- Protected REST routes use middleware to verify JWTs.
- Group administration checks chat admins for rename/add/remove/admin operations.
- Message editing requires sender ownership.
- Status deletion requires sender ownership.
- Delete chat verifies chat membership.
- Send message verifies chat membership.
- Production frontend build succeeds.
- Chat and message queries include several MongoDB indexes.
- Environment files are ignored in Git in both frontend and backend.

## 8. Recommended Remediation Priority

1. Repair Socket.IO authentication and remove all caller-supplied identity fallbacks.
2. Add membership checks to messages, chat state, status view, and group operations.
3. Add an explicit CORS origin allowlist.
4. Validate uploads and text/settings input server-side.
5. Add OTP and password-reset attempt limits.
6. Prevent account/email enumeration.
7. Reduce frontend lint debt and add automated tests.
8. Fix cache and deployment route behavior.

## 9. API Inventory

The complete REST inventory is available in `VibeChat_Postman.postman_collection.json`:

- Authentication: 10 routes
- Users: 8 routes
- Messages: 9 routes
- Chats: 10 routes
- Status: 4 routes
- Public: 1 route

Total: 42 HTTP routes.
