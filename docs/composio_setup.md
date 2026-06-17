# 🔌 Composio Integration & Workspace Tools Setup Guide

Sentellent uses the **Composio** integration engine to execute agent actions securely against the Google Workspace suite (Gmail and Google Calendar). This guide details how to obtain your Composio API keys, activate toolkits, and link user accounts.

---

## 🔑 Part 1: Generate Composio API Key

To authorize the Sentellent backend to query and interact with the Composio service, you must generate an API key.

1. Navigate to the [Composio Dashboard](https://app.composio.dev/) and sign in using your account.
2. In the bottom-left sidebar, click on **Settings** or **API Keys**.
3. Click **Generate New Key**.
4. Give the key a descriptive name (e.g., `Sentellent Development Key`).
5. Copy the generated API key (it will look like `ak_...`).

Save this API key to your `backend/.env` file:
```ini
# LLM & AI Integrations
COMPOSIO_API_KEY="ak_your-copied-composio-api-key"
```

---

## 🛠️ Part 2: Activate App Toolkits on Composio

Before your agent can load and execute Gmail or Calendar actions, the corresponding app integrations must be enabled in your Composio workspace.

1. Go to the **Integrations** tab in the left-hand navigation pane of the Composio Dashboard.
2. Search for **Gmail** and verify it is enabled/active.
3. Search for **Google Calendar** (slug `googlecalendar`) and verify it is enabled/active.

---

## 🚀 Part 3: Connecting User Accounts via the Web Client

Sentellent handles user-specific OAuth mapping dynamically via the UI dashboard.

### ⚠️ CRITICAL: Wait for Connection Popups
When enabling workspace connectors inside the Sentellent interface:
1. Click the toggle switch next to **Gmail** or **Google Calendar** on the **Integrations** page.
2. **Wait 2 to 3 seconds**. The Sentellent backend automatically communicates with Composio's API to initiate a secure connection request.
3. A new browser popup window/tab will open automatically, directing you to Google's OAuth login screen.
4. **Important**: Ensure your web browser does not block popups from `http://localhost:3000` (or your domain). If blocked, allow popups for the site and toggle the connector again.
5. Complete the Google Workspace authentication. Upon success, the popup will close, and your account will be fully linked!

---

## 🔍 Part 4: How Composio Works under the Hood

When a user triggers an action (e.g., "list my last 5 email subjects"), the backend loads active tools using:
```python
composio = Composio(provider=LangchainProvider())
tools = composio.tools.get(
    user_id=user.email,
    toolkits=["GMAIL", "googlecalendar"]
)
```
*   **User Isolation**: Connections are tied to `user.email`. Every user gets their own sandboxed OAuth token mapping inside Composio.
*   **Tool Execution**: When the agent wants to perform an action, the tools are fetched and executed dynamically.
