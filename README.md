# Nighters Cyber Academy

Red team training platform (TryHackMe-style). Node 22 + Express + built-in SQLite. No build step.

## Run locally
    npm install
    ADMIN_PASS=ChangeMe12345 npm start     # http://localhost:3000  | admin: /admin

## Deploy on Render
1. Push this folder to a GitHub repo.
2. Render > New > Blueprint (uses render.yaml), or New Web Service: build `npm install`, start `npm start`.
3. Set env vars: SESSION_SECRET (random), ADMIN_USER, ADMIN_PASS, NODE_ENV=production.
4. IMPORTANT: add a Persistent Disk mounted at /var/data and set DATA_DIR=/var/data. Without a disk (free plan) the database resets on every deploy.
5. Log in at /admin, change your password, add your vulnerable-lab URLs under "Labs".

## Admin: adding content forever (Level Infinity)
Levels, Modules (phone/pc/both), Challenges (flags stored hashed), Quizzes, weekly/monthly assessments with open/close times, Labs, Announcements, Users.
