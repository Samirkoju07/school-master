# EduOS — Complete Education Operating System

> 🎓 **Production-Ready Multi-Tenant SaaS Platform for 1,000+ Educational Institutions**

---

## Project Structure

```
eduos/
├── backend/          # FastAPI (Python 3.12) — API Server
├── frontend/         # Flutter — Mobile App (Android/iOS/Web)
├── web/              # Next.js 15 — Web Portal + Admin Portal
├── docker/           # Docker service configs
│   ├── postgres/     # PostgreSQL init scripts
│   ├── prometheus/   # Prometheus config
│   └── grafana/      # Grafana dashboards
└── docker-compose.yml
```

## Quick Start

### 1. Start Infrastructure (Docker)

```bash
docker-compose up -d
```

This starts:
| Service | Port | URL |
|---|---|---|
| PostgreSQL 16 | 5432 | — |
| PgBouncer | 6432 | — |
| Redis 7 | 6379 | — |
| MinIO | 9000/9001 | http://localhost:9001 |
| MailHog | 1025/8025 | http://localhost:8025 |
| Elasticsearch | 9200 | http://localhost:9200 |
| Prometheus | 9090 | http://localhost:9090 |
| Grafana | 3100 | http://localhost:3100 (admin/admin) |

### 2. Backend (FastAPI)

```bash
cd backend

# Create .env from template
copy .env.example .env

# Activate virtual environment
.\venv\Scripts\activate          # Windows
source venv/bin/activate         # Mac/Linux

# Run development server
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

API Docs: http://localhost:8000/api/docs

### 3. Web Portal (Next.js)

```bash
cd web
npm run dev
```

Portal: http://localhost:3000

### 4. Mobile App (Flutter)

```bash
cd frontend
flutter pub get
flutter run
```

---

## Technology Stack

| Layer | Technology |
|---|---|
| Backend API | FastAPI (Python 3.12) + SQLAlchemy 2.0 (async) |
| Mobile | Flutter + Riverpod + GoRouter |
| Web | Next.js 15 + TanStack Query + Zustand |
| Primary DB | PostgreSQL 16 (schema-per-tenant) |
| Cache/Queue | Redis 7 |
| Task Queue | Celery + Flower |
| Storage | MinIO (S3-compatible) |
| Search | Elasticsearch 8 |
| Monitoring | Prometheus + Grafana |
| Proxy | Nginx |

## Development Phases

- [x] Phase 1 — Project Setup & Infrastructure
- [ ] Phase 2 — Authentication Engine
- [ ] Phase 3 — Tenant & Organization Engine
- [ ] Phase 4 — User, Role & Permission Engine
- [ ] Phase 5 — Metadata Engine
- [ ] Phase 6 — Dynamic UI & Form Engine
- [ ] Phase 7 — Notification & Chat Engine
- [ ] Phase 8-9 — Core Business Modules
- [ ] Phase 10 — Finance & Accounting
- [ ] Phase 11 — Examination & Report Cards
- [ ] Phase 12 — Library, Transport, Hostel
- [ ] Phase 13 — Workflow & Automation Engine
- [ ] Phase 14 — Report & Certificate Builder
- [ ] Phase 15 — Dashboard & Analytics Engine
- [ ] Phase 16 — AI Integration Layer
- [ ] Phase 17 — White-Label & Branding Engine
- [ ] Phase 18 — Performance & Optimization
- [ ] Phase 19 — Testing & QA
- [ ] Phase 20 — Production Deployment
