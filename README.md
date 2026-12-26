# WISAL | Volunteer & Shelter Needs Coordination

A lightweight cloud-based Arabic platform designed to coordinate shelter needs and volunteer skills in Gaza.

## Live Demo

https://volunteer-cloud-az35.onrender.com/

## Project Team

- Dina Mahmoud Salem Daoud — 220230280
- Kawthar Shadi Attia Temraz — 220230046
- Amal Mohammed Hamouda Baraka — 220235802

**University:** University College of Applied Sciences (UCAS)  
**Course:** Cloud Computing  
**Instructor:** Dr. Esraa Ferwana

## Project Features

- Responsive Arabic user interface.
- 50 synthetic shelter need records.
- Filtering by area, specialization, status and priority.
- Role-based access control.
- Create, read, update and delete operations.
- Cloud database integration.
- Encrypted database backup.

## Cloud Architecture

- Frontend: HTML, CSS and JavaScript.
- Backend: Node.js REST API.
- Cloud Database: Google Cloud Firestore.
- Application Hosting: Render.
- Source Control: GitHub.
- Backup Automation: GitHub Actions.
- Encryption: AES-256-GCM.

## Running Locally

Requirements: Node.js 22 LTS.

Clone the repository:

```bash
git clone https://github.com/abaraka19-bit/volunteer-cloud.git
cd volunteer-cloud
npm install
```

Create a local `.env` file using the following template:

```env
PORT=3000
STORAGE=local
COORDINATOR_KEY=YOUR_UNIQUE_SECRET
VOLUNTEER_KEY=YOUR_OTHER_UNIQUE_SECRET
```

Replace the placeholders with two distinct private keys of at least 24 characters. Never commit the `.env` file or private credentials.

Start the application:

```bash
npm start
```

Open http://localhost:3000 in your browser.

## REST API

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /api/health | Service health |
| GET | /api/needs | View and filter needs |
| POST | /api/needs | Create a need |
| PUT | /api/needs/:id | Update a need |
| DELETE | /api/needs/:id | Delete a need |
| GET | /api/meta | Filter options |
| GET | /api/session | Verify role |
| GET | /api/backup | Authorized backup export |
| POST | /api/volunteers | Register fictional volunteer |
| GET | /api/volunteers | View registrations |

Write operations require appropriate role authorization.

## Testing and Deployment Results

- Render deployment: successful.
- Firestore integration: verified.
- Sample need records: 50.
- Automated local tests: 14 passed.
- Live CRUD operations: verified.
- Mobile interface: verified.
- Manual encrypted backup: successful.
- Backup workflow duration: 17 seconds.
- Encrypted backup artifacts: 1.

Run automated tests:

```bash
npm test
```

## Security and Privacy

The application uses HTTPS, backend validation, protected role keys and encrypted backups.

All records are synthetic. Do not enter real personal or humanitarian beneficiary information.

## Limitations and Future Work

- Render compute requires instructor approval.
- Daily backup is configured, but scheduled execution and restoration still require verification.
- A cloud budget alert has not been configured.
- Firestore usage metrics were unavailable during testing.
- Individual authentication and scalability testing are future improvements.

## Project Status

Deployed academic prototype, version 2.1.

This project demonstrates the practical application of cloud computing to volunteer and shelter needs coordination in Gaza.
