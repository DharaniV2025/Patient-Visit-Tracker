# Patient Visit Tracker

A full-stack healthcare dashboard for managing clinicians, patients, and patient visits. The frontend is built with React and Vite; the backend uses Express and SQLite.

## Features

- Create, view, update, and delete clinician, patient, and visit records.
- Search and sort records in the frontend.
- Display stable hospital-style IDs: `CLI-1001`, `PAT-2001`, and `VIS-3001`.
- View dashboard counts for clinicians, patients, and visits.
- Use responsive tables, add/edit modals, delete confirmations, and automatic success/error notifications.

Hospital-style IDs are display-only. API operations continue to use the original numeric database IDs.

## Tech Stack

- React
- Vite
- Node.js and Express
- SQLite via `better-sqlite3`
- Axios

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

On startup, SQLite creates the database file and required tables if they do not already exist.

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
| Clinician by ID | `/api/clinicians/:id` | `PUT`, `DELETE` |
| Patients | `/api/patients` | `GET`, `POST` |
| Patient by ID | `/api/patients/:id` | `PUT`, `DELETE` |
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