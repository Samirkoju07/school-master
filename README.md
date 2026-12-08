# EduOS — Complete Education Operating System

> **Multi-Tenant SaaS Platform for Educational Institutions**

EduOS is a comprehensive school management platform designed to help educational institutions manage their academic, administrative, financial, and operational activities from one centralized system.

## Project Structure

```text
school-master/
├── backend/          # FastAPI backend
├── frontend/         # Flutter mobile application
├── web/              # Next.js web portal
├── admin/            # Superadmin administration portal
├── schoolaccounting/ # Accounting module
├── docker/           # Docker configurations
└── docker-compose.yml
```

## Technology Stack

| Layer | Technology |
|---|---|
| Backend | FastAPI, Python |
| Mobile Application | Flutter |
| Web Portal | Next.js, React |
| Admin Portal | Next.js, React |
| Database | PostgreSQL |
| ORM | SQLAlchemy |
| Cache | Redis |
| Infrastructure | Docker |

## Core Modules

- Authentication and Authorization
- Multi-Tenant School Management
- Student and Staff Management
- Attendance Management
- Academic Sessions
- Classes and Sections
- Timetable Management
- Assignments and Homework
- Examinations and Results
- Fee Management and Invoicing
- Finance and Accounting
- Notifications
- Dashboard and Analytics
- School Branding
- Workflow Automation
- AI Integration
- Platform Administration

## Development Environment

### Backend

```powershell
cd backend
```

Activate the virtual environment:

```powershell
.\.venv\Scripts\Activate.ps1
```

Start the API:

```powershell
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### Admin Portal

```powershell
cd admin
npm install
npm run dev
```

### Web Portal

```powershell
cd web
npm install
npm run dev
```

### Flutter Application

```powershell
cd frontend
flutter pub get
flutter run
```

## Docker

Start services:

```powershell
docker compose up -d
```

Stop services:

```powershell
docker compose down
```

## API Documentation

When the backend is running:

- OpenAPI JSON: `http://localhost:8000/api/openapi.json`
- Health Check: `http://localhost:8000/health`

## Project Status

EduOS is under active development.

## License

All rights reserved. Unauthorized copying, distribution, or commercial use is prohibited without permission from the project owners.
