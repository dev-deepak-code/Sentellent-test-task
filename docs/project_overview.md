# Sentellent Project Overview & Local Docker Guide

Sentellent is a secure, containerized, multi-tenant agentic AI assistant ("Chief of Staff") designed to help team members automate actions across workspace tools (Gmail, Google Calendar) and manage institutional knowledge.

---

## 🏛️ System Architecture

Sentellent is designed around a decoupled, three-tier service-oriented architecture:

```
+-----------------------------------------------------------------+
|                                                                 |
|                      React Web Client (Vite)                    |
|                        (Port 3000 / Port 80)                    |
|                                                                 |
+-------------------------------|---------------------------------+
                                |
                   HTTPS / JSON Web Tokens (JWT)
                                |
                                v
+-----------------------------------------------------------------+
|                                                                 |
|                       FastAPI API Backend                       |
|                            (Port 8000)                          |
|                                                                 |
+--------|----------------------|-----------------------|---------+
         |                      |                       |
         |                      |                       |
         v                      v                       v
+------------------+  +------------------+  +---------------------+
|                  |  |                  |  |                     |
|    PostgreSQL    |  |  LangGraph Agent |  | Composio API Engine |
|    (Port 5432)   |  |   State Graph    |  | (Gmail & Calendar)  |
|                  |  |                  |  |                     |
+------------------+  +------------------+  +---------------------+
```

### 1. Frontend Client (React + TypeScript + Vite)
*   **Purpose**: Serves as a single-page chat application interface.
*   **Features**:
    *   Dynamic session-switching sidebar with workspace creation/deletion.
    *   Interactive Google Sign-in login screen.
    *   Fluid, real-time keyframe-morphing sinusoidal wave animations.
    *   Integration toggles to grant/revoke Composio tools.
*   **Environment Config**: Configures the target backend using `VITE_API_URL` without hardcoding server endpoints.

### 2. Backend Server (FastAPI + SQLModel + Uvicorn)
*   **Purpose**: Exposes REST API endpoints and orchestrates the AI agent execution.
*   **Features**:
    *   Secure OAuth callback endpoints to exchange authorization codes.
    *   Pydantic-configured strict validation schema for environment parameters.
    *   Alembic migration pipeline integration.
    *   Multi-tenant data isolation by binding all chat sessions, messages, and memories to the authenticated user ID.

### 3. Agentic Execution Layer (LangGraph + PostgreSQL Store)
*   **State Graph**: Implements a cyclic conversation graph (`StateGraph`) using LangGraph.
*   **Short-term memory**: Saves conversation checkpoints in the PostgreSQL database using `AsyncPostgresSaver` for thread state resumption.
*   **Long-term memory**: Stores user preferences extracted by the agent using `AsyncPostgresStore` for persistent memory access across threads.

---

## 🗃️ Database Schema

All database interactions leverage **SQLModel** (SQLAlchemy + Pydantic) mapped to PostgreSQL:

### `users`
Represents platform members. Mapped to the `"users"` table.
*   `id` (UUID, Primary Key): Unique user ID.
*   `email` (String, Unique Index, Not Null): Google Workspace email address.
*   `full_name` (String, Nullable): User display name.
*   `picture` (String, Nullable): Profile photo URL.
*   `is_active` (Boolean, Default True): Status flag.
*   `gmail_enabled` (Boolean, Default False): Gmail connector state.
*   `calendar_enabled` (Boolean, Default False): Google Calendar connector state.
*   `long_term_memory` (String, Nullable): Deprecated memory cache field (replaced by Postgres Store namespace query).
*   `created_at` (DateTime, Not Null): Timestamp when registered.

### `chat_sessions`
Represents distinct chat workspaces. Mapped to the `"chat_sessions"` table.
*   `id` (UUID, Primary Key): Session ID.
*   `title` (String, Default "New Chat Workspace"): Title of the workspace.
*   `user_id` (UUID, Foreign Key to `users.id`): ID of the owner user.
*   `created_at` (DateTime, Not Null): Timestamp when created.

### `chat_messages`
Represents conversation histories inside sessions. Mapped to the `"chat_messages"` table.
*   `id` (UUID, Primary Key): Message ID.
*   `session_id` (UUID, Foreign Key to `chat_sessions.id`): Associated workspace ID.
*   `role` (String, Not Null): Sender role (`'user'` or `'assistant'`).
*   `content` (String, Not Null): Markdown content of the message.
*   `created_at` (DateTime, Not Null): Timestamp when sent.

### `memories`
Custom memory tracking table. Mapped to the `"memories"` table.
*   `id` (UUID, Primary Key): Memory ID.
*   `user_id` (UUID, Not Null): ID of the target user.
*   `type` (String, Not Null): Memory categorization tag.
*   `data` (JSON, Not Null): Structured memory keys/values.
*   `created_at` (DateTime, Not Null): Creation timestamp.
*   `updated_at` (DateTime, Not Null): Update timestamp.

---

## 📦 Containerization & Docker Orchestration

Sentellent is configured to run in production-ready containerized environments.

### 🐳 Dockerfiles

#### FastAPI Backend Dockerfile (`backend/Dockerfile`)
Uses a multi-stage compilation to keep the runner image light and secure:
1.  **Stage 1: Builder**: Installs building tools, copies `requirements.txt`, and compiles wheel files to speed up installs.
2.  **Stage 2: Runner**: Uses `python:3.12-slim` to copy wheels and execute migrations (`alembic upgrade head`) before starting the FastAPI server using `uvicorn` on port `8000`.

#### React Frontend Dockerfile (`frontend/Dockerfile`)
Employs a multi-stage pipeline:
1.  **Stage 1: Build**: Copies static source code, declares the `VITE_API_URL` build argument, builds static compiled JS/CSS artifacts via Vite into `dist/`.
2.  **Stage 2: Serve**: Copies compiled files from the builder stage into an Nginx base image, loading custom path rewrites from `nginx.conf` for React routing fallback, and exposes port `80` (mapped to host port `3000`).

---

## 🚀 Local Deployment with Docker Compose

Running the entire stack locally requires a single command.

### Step 1: Copy Environment Files
Make sure to create `.env` files based on the templates in `backend/` and `frontend/`:
```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

### Step 2: Spin Up Services
Run the following in the repository root directory:
```bash
docker-compose up --build
```
This builds and starts:
*   **Database**: Postgres container on host port `5433` (internal port `5432`).
*   **Backend**: FastAPI container on host port `8000`.
*   **Frontend**: React client on host port `3000`.

### Step 3: Access
Go to [http://localhost:3000](http://localhost:3000) in your web browser.
