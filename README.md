# 🦷 Dental Society Member Approval System

A full-stack web application for managing dental society memberships with a complete approval workflow.

## Tech Stack

| Layer      | Technology          |
|------------|---------------------|
| Frontend   | React.js (v18)      |
| Backend    | Python + FastAPI    |
| Database   | PostgreSQL          |
| Auth       | JWT (Bearer tokens) |
| Passwords  | bcrypt              |

---

## Setup Instructions

### Option A — Docker (Recommended, one command)

```bash
docker-compose up --build
```

- Frontend → http://localhost:3000  
- Backend API → http://localhost:8000  
- API Docs → http://localhost:8000/docs

### Option B — Manual Setup

**Prerequisites:** Python 3.11+, Node.js 18+, PostgreSQL 15

**1. Database**
```bash
psql -U postgres -c "CREATE DATABASE dental_society;"
```

**2. Backend**
```bash
cd backend
pip install -r requirements.txt
export DATABASE_URL="postgresql://postgres:password@localhost:5432/dental_society"
uvicorn main:app --reload --port 8000
```

**3. Frontend**
```bash
cd frontend
npm install
npm start
```

---

## API Endpoints

### Auth
| Method | Endpoint          | Description             | Auth     |
|--------|-------------------|-------------------------|----------|
| POST   | `/auth/register`  | Register new member     | None     |
| POST   | `/auth/login`     | Login (returns JWT)     | None     |

### Member
| Method | Endpoint          | Description                          | Auth     |
|--------|-------------------|--------------------------------------|----------|
| GET    | `/member/me`      | Get own profile + status             | Member   |
| PATCH  | `/member/me`      | Update name (APPROVED only)          | Member   |

### Admin
| Method | Endpoint                         | Description          | Auth   |
|--------|----------------------------------|----------------------|--------|
| GET    | `/admin/users`                   | List all members     | Admin  |
| PATCH  | `/admin/users/{id}/approve`      | Approve member       | Admin  |
| PATCH  | `/admin/users/{id}/reject`       | Reject member        | Admin  |

---

## Default Admin Credentials

```
Email:    admin@gmail.com
Password: Admin@123
```

---

## Design Decisions

### Status State Machine (enforced at API level)
```
PENDING ──► APPROVED
PENDING ──► REJECTED
APPROVED ──► (terminal — cannot change)
REJECTED ──► (terminal — cannot change)
```

Both transitions are **enforced in the backend** — the frontend cannot bypass these rules by calling the API directly. Invalid transitions return HTTP 400.

### Database Design

**`users` table:**
```
id              INTEGER     PRIMARY KEY
name            VARCHAR     NOT NULL
email           VARCHAR     UNIQUE NOT NULL
hashed_password VARCHAR     NOT NULL
status          ENUM        PENDING | APPROVED | REJECTED
is_admin        BOOLEAN     DEFAULT false
created_at      TIMESTAMP   DEFAULT now()
```

- Status is a PostgreSQL native ENUM — invalid values are rejected at the DB level too.
- `is_admin` separates admin from member without a separate table (YAGNI for this scope).
- Admin is seeded on startup, not registered through the API.

### Authentication
- Stateless JWT tokens (24-hour expiry).
- Passwords hashed with bcrypt (never stored in plaintext).
- Admin routes protected by dependency injection — any non-admin JWT is rejected with 403.

### Name-edit constraint
- `PATCH /member/me` checks `status == APPROVED` server-side before allowing the update.

---

## Project Structure

```
dental-society-portal/
├── backend/
│   ├── main.py          # FastAPI app, all routes
│   ├── models.py        # SQLAlchemy ORM models
│   ├── schemas.py       # Pydantic request/response schemas
│   ├── database.py      # DB engine & session
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── api/axios.js          # Axios instance with JWT interceptor
│   │   ├── context/AuthContext.js
│   │   ├── pages/
│   │   │   ├── Login.js
│   │   │   ├── Register.js
│   │   │   ├── MemberDashboard.js
│   │   │   └── AdminDashboard.js
│   │   ├── App.js               # Routes + protected route guard
│   │   └── index.css
│   ├── package.json
│   └── Dockerfile
└── docker-compose.yml
```
