# Sentellent Chief of Staff AI Platform

Sentellent is a production-grade, multi-tenant agentic AI assistant ("Chief of Staff") designed to help team members manage emails, calendar events, tasks, and institutional knowledge securely.

Built on a state-of-the-art **FastAPI + React** stack, Sentellent uses **LangGraph** for resilient short-term conversation state tracking, **PostgreSQL (`AsyncPostgresStore`)** for long-term memory graph persistence, and **Composio** to execute user-authorized workspace actions (Gmail & Google Calendar).

---

## 🏛️ Architecture Overview

```mermaid
graph TD
    User[Web Client / React] <-->|HTTPS / JSON Web Tokens| Backend[FastAPI Server]
    Backend <-->|Short-term Checkpoints| PG_Saver[(PostgreSQL Saver)]
    Backend <-->|Long-term Memories| PG_Store[(PostgreSQL Store)]
    Backend <-->|Auth & Tool Execution| Composio[Composio Integration Engine]
    Composio <-->|Authorized OAuth Scopes| GWorkspace[Google Workspace: Gmail / Calendar]
    Backend <-->|Model Inference| LLM[OpenAI / GPT-4.1-Nano]
```

---

## 🚀 Quickstart (Docker Compose)

The easiest way to spin up the entire application stack locally (including PostgreSQL database, FastAPI backend, and React frontend) is via Docker Compose.

### 1. Configure local environment
Create a `.env` file in the `backend/` directory by copying the example template:
```bash
cp backend/.env.example backend/.env
```
Fill in the required keys (`OPENAI_API_KEY`, `COMPOSIO_API_KEY`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `AUTH_SECRET`). See the setup guides below for instructions on obtaining these values.

### 2. Build and run containers
Run the following command in the project root:
```bash
docker-compose up --build
```
This command will spin up:
-   **PostgreSQL Database** on port `5432`
-   **FastAPI Backend** on port `8000`
-   **React Frontend** on port `3000`

Go to `http://localhost:3000` in your browser to access the login portal.

---

## ⚙️ Manual Local Development Setup

If you wish to run the backend and frontend servers natively on your host machine:

### 1. Backend Setup
Navigate to the `backend/` directory:
```bash
cd backend
```
Create a Python virtual environment and install dependencies:
```bash
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```
Make sure a local PostgreSQL instance is running with the credentials specified in your `backend/.env`. Apply database migrations:
```bash
alembic upgrade head
```
Start the backend development server:
```bash
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend Setup
Navigate to the `frontend/` directory:
```bash
cd frontend
```
Install dependencies and start the Vite dev server:
```bash
npm install
npm run dev
```
The frontend automatically connects to the backend server using the `VITE_API_URL` environment variable.

---

## 🛠️ Step-by-Step Setup Guides

### 🔑 Guide 1: Google Cloud Platform (GCP) OAuth Setup
To enable users to sign in with Google and authenticate Gmail/Calendar scopes:

1.  **Create a GCP Project**:
    -   Go to the [Google Cloud Console](https://console.cloud.google.com/).
    -   Click the project dropdown at the top and select **New Project**. Name it `Sentellent AI`.
2.  **Configure OAuth Consent Screen**:
    -   In the left sidebar, navigate to **APIs & Services** > **OAuth consent screen**.
    -   Choose **External** user type and click **Create**.
    -   Fill in the App Information (App Name: `Sentellent`, User Support Email, Developer contact information). Click **Save and Continue**.
    -   Add the following scopes:
        -   `openid`
        -   `https://www.googleapis.com/auth/userinfo.email`
        -   `https://www.googleapis.com/auth/userinfo.profile`
    -   **Add Test Users (CRITICAL)**: Under the Test Users section, register **`harisankar@sentellent.com`** and any other accounts you want to test with. Only registered test users can sign in during GCP OAuth publishing sandbox mode.
3.  **Create Credentials**:
    -   Go to the **Credentials** tab on the left.
    -   Click **+ Create Credentials** at the top and select **OAuth client ID**.
    -   Choose **Web application** as the application type.
    -   Under **Authorized JavaScript origins**, add:
        -   `http://localhost:3000` (for local frontend container)
        -   `http://localhost:5173` (for local Vite dev mode)
    -   Under **Authorized redirect URIs**, add:
        -   `http://localhost:3000/api/auth/callback/google`
        -   `http://localhost:5173/api/auth/callback/google`
    -   Click **Create** and copy the resulting **Client ID** and **Client Secret**.
4.  **Save to `.env`**:
    -   Set `AUTH_GOOGLE_ID="your-client-id"`
    -   Set `AUTH_GOOGLE_SECRET="your-client-secret"`

---

### 🔌 Guide 2: Composio Workspace API Key Integration
Sentellent leverages Composio to execute complex, secure tool-based operations on Google Workspace:

1.  **Sign Up / Log In**:
    -   Navigate to [Composio Dashboard](https://app.composio.dev/).
    -   Sign in using your developer credentials or Google Account.
2.  **Generate API Key**:
    -   Go to the **Settings** or **API Keys** panel in the bottom-left sidebar.
    -   Click **Generate New Key**. Copy the token (e.g. `ak_...`).
3.  **Activate Toolkits**:
    -   Go to the **Integrations** tab in the Composio dashboard.
    -   Search for **Gmail** and **Google Calendar** and ensure they are active.
4.  **Wait for connection popup (CRITICAL)**:
    -   After toggling the Gmail or Calendar connector ON in the Sentellent web interface, wait a couple of seconds. A new browser window/tab popup will automatically open, directing you to Google OAuth to authorize the connection.
    -   *Make sure your browser allows popups for this site and complete the Google login to activate the Composio connection successfully.*
5.  **Save to `.env`**:
    -   Set `COMPOSIO_API_KEY="your-composio-api-key"` in the backend environment variables.

---

## 🗃️ Database Migrations (Alembic)

Sentellent uses Alembic for SQLModel schema migration tracking. Migrations exclude dynamic checkpointer and saver tables utilized internally by LangGraph:

*   **Generate an autogenerated sequential migration**:
    ```bash
    cd backend
    alembic revision --autogenerate --rev-id 0002 -m "Describe your changes"
    ```
*   **Apply migrations to the database**:
    ```bash
    alembic upgrade head
    ```

---

## ☁️ Infrastructure & CI/CD Deployment

### 1. Terraform Deployment (Infrastructure as Code)
Deploying AWS infrastructure from scratch:
```bash
cd terraform
terraform init
terraform plan -out=tfplan.binary
terraform apply tfplan.binary
```
Provide the required sensitive variables (`db_password`, `openai_api_key`, `composio_api_key`, `auth_secret`, etc.) when prompted, or configure a `terraform.tfvars` file (ensure it remains git-ignored).

### 2. GitHub Actions CI/CD Pipeline
Every push to the `main` branch initiates the automated deployment workflow defined in `.github/workflows/deploy.yml`:
1.  **Migrate**: Automatically runs Alembic schema migrations directly against the target RDS Postgres database.
2.  **Deploy Backend**: Builds the FastAPI container, pushes it to AWS ECR, and reloads the ECS Fargate service tasks.
3.  **Deploy Frontend**: Compiles static React assets, syncs them to S3, and triggers a CloudFront CDN invalidation.

To activate, add the following secrets in your GitHub repository's **Settings** > **Secrets and variables** > **Actions**:
-   `AWS_ACCESS_KEY_ID` & `AWS_SECRET_ACCESS_KEY`
-   `AWS_REGION` (e.g. `us-east-1`)
-   `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_PORT`
-   `ECR_BACKEND_REPO_NAME` (ECR repository name)
-   `ECS_CLUSTER_NAME` & `ECS_SERVICE_NAME`
-   `ECS_TASK_FAMILY`
-   `S3_FRONTEND_BUCKET_NAME`
-   `CLOUDFRONT_DIST_ID`
