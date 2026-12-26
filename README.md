# وِصال | Volunteer & Shelter Needs Coordination (volunteer-cloud)
A lightweight Arabic RTL academic prototype for coordinating fictional shelter needs and volunteer skills in Gaza. This is a revision of the original volunteer-cloud prototype. All records are synthetic; do not enter real names, addresses, contact, health or beneficiary information.

## Team
- Dina Mahmoud Salem Daoud — 220230280
- Kawthar Shadi Attia Temraz — 220230046
- Amal Mohammed Hamouda Baraka — 220235802

Course: Cloud Computing | Instructor: Dr. Esraa Ferwana | UCAS

## Project status
V2.1 passed 14 automated local tests. The original Render app is live; the revised code, Firestore integration, scheduled encrypted backup and cloud monitoring still require deployment and verification. The course specifies AWS, Azure or Google Cloud for compute; Render as a compute provider requires instructor approval. Firestore is a Google Cloud database.

## What the prototype does
- Public browsing: filter by area, skills, priority, status; 10 results per page.
- Coordinator: verify access with an assigned role key and create, read, update and delete needs.
- Volunteer: use an authorized volunteer role key, register a fictional alias/area/skill and see matching open needs.
- Coordinator can view fictional volunteer registrations.
- 50 sample needs seeded once, covering five categories and five regions, with varied descriptions and statuses.
- No default credentials or embedded access keys; backend validation, role authorization and output rendered using textContent.
- Local development uses JSON; deployment must use Google Cloud Firestore.

## Running locally
Requirements: Node.js 22 or later; use a supported LTS version.
1. Copy .env.example to .env.
2. Generate two independent secrets: run `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` twice. Put the distinct values in COORDINATOR_KEY and VOLUNTEER_KEY in .env. Never commit .env.
3. Leave STORAGE=local for local development. Run `npm start`. Install the cloud dependency with `npm install` when internet access is available; the local mode has no external runtime dependency.
4. Open http://localhost:3000 in your browser. Use the coordinator or volunteer secret in the role login.
5. Run `npm test` to execute the fourteen tests using an isolated temporary store, not the cloud database.
The local JSON file is generated automatically in data/ and is excluded from Git.

## API
| Method | Endpoint | Authorization | Purpose |
|---|---|---|---|
| GET | /api/health | Public | Process health |
| GET | /api/backup | Backup key | Read synthetic records for encrypted scheduled export |
| GET | /api/meta | Public | Supported filter values |
| GET | /api/needs | Public | List + filter + pagination |
| GET | /api/session | Valid role | Verify role key |
| POST | /api/needs | Coordinator | Create a need |
| PUT | /api/needs/:id | Coordinator | Update details or status |
| DELETE | /api/needs/:id | Coordinator | Delete a need |
| POST | /api/volunteers | Volunteer | Register a fictional volunteer |
| GET | /api/volunteers | Coordinator | View registrations |

Use `Authorization: Bearer YOUR_ROLE_KEY` for authorized endpoints. This is role-key authentication for a student prototype, not a full individual identity management solution. No access keys should be shared in screenshots, video, GitHub or the report.

### Example request
POST /api/needs (coordinator; JSON):
```json
{"shelter":"مركز إيواء تجريبي 11","area":"غزة","skill":"تعليمي","description":"جلسة مراجعة تعليمية","priority":"مرتفع"}
```
GET /api/needs?area=غزة&skill=تعليمي&status=مفتوح&page=1&pageSize=10
HTTP returns 201 for create, 200 for success, 400 for invalid input, 401 for unknown credentials, 403 for the wrong role, and 404 for unknown resources.

## Render and Firestore deployment
Follow [docs/RENDER-FIRESTORE-DEPLOYMENT.md](docs/RENDER-FIRESTORE-DEPLOYMENT.md). The existing Render web service remains the Node.js runtime. Firestore stores needs and volunteers in managed cloud collections. Production refuses to start without FIRESTORE_PROJECT_ID, GOOGLE_APPLICATION_CREDENTIALS and distinct role keys. The GitHub Actions workflow schedules a daily encrypted data export via a separate BACKUP_KEY, keeping the encrypted artifact for seven days. The workflow must be enabled and verified after deployment; this is not Google's managed backup service. The instructor must approve the use of Render and the backup approach.
Existing app URL (V2.1 not yet deployed): https://volunteer-cloud-az35.onrender.com/
GitHub: https://github.com/abaraka19-bit/volunteer-cloud
## Limitations
Shared role keys require rotation and cannot distinguish individuals. A future production release should use individual identities, scoped cloud credentials, audit trails, request rate limiting, Firestore-side query pagination/index strategy, and tested disaster recovery. Render free instances can sleep and have no managed autoscaling. Managed provider backup and Cloud Billing budget alerts may require a billed account; document the limitations honestly. Current sample filtering is performed server-side over the small dataset before pagination; this keeps browser responses light but must be optimized for heavy load. Tests are local until Render/Firestore deployment is complete.
