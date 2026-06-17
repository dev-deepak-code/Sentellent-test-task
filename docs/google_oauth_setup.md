# 🔑 Google OAuth 2.0 Credentials Setup Guide

This guide walks you through setting up Google Sign-In for the Sentellent platform, configuring your local environment variables, and generating a secure JWT secret key.

---

## 🏛️ Part 1: Configure Google Cloud Platform (GCP) Project

To allow users to log in securely using their Google workspace accounts, you must create a project in the GCP Console and obtain OAuth credentials.

### 1. Create a New GCP Project
1. Open the [Google Cloud Console](https://console.cloud.google.com/).
2. Click the project dropdown in the top navigation bar and select **New Project**.
3. Set the project name (e.g., `Sentellent AI Portal`) and click **Create**.

### 2. Configure the OAuth Consent Screen
1. Navigate to **APIs & Services** > **OAuth consent screen** from the left-hand navigation pane.
2. Select **External** as the user type (unless your workspace organization restricts it to Internal) and click **Create**.
3. Under **App Information**:
   * **App name**: `Sentellent`
   * **User support email**: Choose your email.
   * **Developer contact information**: Enter your email address.
4. Click **Save and Continue**.
5. Under **Scopes**, click **Add or Remove Scopes**. Add the following baseline OAuth scopes:
   * `openid`
   * `.../auth/userinfo.email` (View your email address)
   * `.../auth/userinfo.profile` (See your personal info, including personal info you have made publicly available)
6. Under **Test Users (CRITICAL STEP)**:
   * Google OAuth projects initially run in "Testing" mode. Only registered test users can authenticate.
   * Click **+ Add Users** and register your test accounts (e.g., **`harisankar@sentellent.com`** or any other test account you plan to log in with).
   * Click **Save and Continue**.

### 3. Create OAuth Client Credentials
1. Navigate to **APIs & Services** > **Credentials**.
2. Click **+ Create Credentials** at the top of the page and select **OAuth client ID**.
3. Set the **Application type** to **Web application**.
4. In the **Authorized JavaScript origins** section, add the URLs where your frontend runs:
   * `http://localhost:3000` (Local frontend Docker container)
   * `http://localhost:5173` (Local frontend Vite dev server)
5. In the **Authorized redirect URIs** section, add the exact URLs Google redirects users to after successful authentication:
   * `http://localhost:3000/api/auth/callback/google`
   * `http://localhost:5173/api/auth/callback/google`
6. Click **Create**.
7. Copy the generated **Client ID** and **Client Secret** values.

---

## ⚙️ Part 2: Update Environment Variables

Update the backend configurations in your `backend/.env` file with your credentials:

```ini
# Google OAuth Credentials
AUTH_GOOGLE_ID="your-copied-client-id.apps.googleusercontent.com"
AUTH_GOOGLE_SECRET="GOCSPX-your-copied-client-secret"
GOOGLE_REDIRECT_URI="http://localhost:3000/api/auth/callback/google"
```

> [!NOTE]
> If you are running the frontend natively using `npm run dev` (which runs on port 5173), change `GOOGLE_REDIRECT_URI` to `http://localhost:5173/api/auth/callback/google`. If running in Docker compose (port 3000), leave it as `http://localhost:3000/api/auth/callback/google`.

---

## 🔒 Part 3: Generate a Secure JWT Secret Token

The Sentellent backend uses a symmetric HS256 JWT signature scheme to sign session auth tokens. You must generate a cryptographically secure, random secret key for the `AUTH_SECRET` environment variable.

You can generate this key using one of the following commands:

### Option A: Using Python (Recommended)
Run this command in your terminal to output a URL-safe, 32-byte secure token:
```bash
python3 -c "import secrets; print(secrets.token_urlsafe(32))"
```

### Option B: Using OpenSSL
If you have OpenSSL installed on your system, run:
```bash
openssl rand -hex 32
```

### Option C: Using Bash/urandom
```bash
head -c 32 /dev/urandom | base64
```

Copy the generated output string and save it to your `backend/.env` file:
```ini
# Core API Settings
AUTH_SECRET="<paste-your-generated-secret-here>"
```
