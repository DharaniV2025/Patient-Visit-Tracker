# Patient Visit Tracker

A full-stack healthcare dashboard for managing clinicians, patients, and patient visits. The frontend is built with React and Vite; the backend uses Express and SQLite.

## Features

- Create, view, update, and delete clinician, patient, and visit records.
- Support Indian and foreign clinician and patient records, including country-aware identity documents and international phone numbers.
- Store clinician DOB, specialty, optional gender, contact details, experience, and optional medical registration details; clinicians must be at least 21 and experience cannot be negative.
- Store patient DOB, gender, identity and contact details, and view a patient's complete record from the patient table.
- Show the associated clinician's specialty in each patient visit row.
- Search and sort records in the frontend.
- Display stable hospital-style IDs: `CLI-1001`, `PAT-2001`, and `VIS-3001`.
- View dashboard counts for clinicians, patients, and visits.
- Use responsive tables, add/edit modals, delete confirmations, and automatic success/error notifications.

Hospital-style IDs are display-only. API operations continue to use the original numeric database IDs.
Clinician registration details are informational and do not establish authorization to practice.

## Tech Stack

- React
- Vite
- Node.js and Express
- SQLite via `better-sqlite3`
- Axios
- `libphonenumber-js` for international phone-number validation

## Prerequisites

- Node.js
- npm

## Setup and Run

Run the backend and frontend in separate terminals from the project directory.

### Backend

```bash
cd backend
npm install
node index.js
```

The API listens on `http://localhost:5000`.

On startup, SQLite creates the database file and required tables if they do not already exist. Existing databases are migrated additively to add clinician gender, experience, record type, nationality, identity-document, mobile-country, mobile-country-code, and clinician registration columns. Existing records are preserved and legacy Indian Aadhaar/mobile values are backfilled where possible; valid stored phone numbers are normalized while invalid values are left unchanged. The database is not reset. Normalized unique indexes protect email, mobile, and identity values when existing data has no conflicts. If legacy duplicates are present, startup logs a warning and the API still rejects new duplicates.

### Frontend

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the Vite URL shown in the terminal, usually `http://localhost:5173`.

The frontend API client is configured to use `http://localhost:5000/api`.

## API Routes

| Resource | Collection Endpoint | Operations |
|---|---|---|
| Clinicians | `/api/clinicians` | `GET`, `POST` |
| Clinician by ID | `/api/clinicians/:id` | `GET`, `PUT`, `DELETE` |
| Patients | `/api/patients` | `GET`, `POST` |
| Patient by ID | `/api/patients/:id` | `GET`, `PUT`, `DELETE` |
| Visits | `/api/visits` | `GET`, `POST` |
| Visit by ID | `/api/visits/:id` | `PUT`, `DELETE` |

## Frontend Scripts

Run these commands from the `frontend` directory.

### Development

```bash
npm run dev
```

### Production Build

```bash
npm run build
```

### Lint

```bash
npm run lint
```

### Preview Production Build

```bash
npm run preview
```

## Repository

GitHub Repository: https://github.com/DharaniV2025/Patient-Visit-Tracker