import { useState, useEffect } from 'react';
import {
  LogIn,
  CheckCircle,
  Copy,
  Check,
  AlertCircle,
  RefreshCw,
  ShieldCheck
} from 'lucide-react';
import Sidebar from './components/Sidebar';
import ChatArea from './components/ChatArea';
import type { ChatSession, Integration, Message } from './types/chat';

interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  picture: string;
}

export default function App() {
  // Authentication & Server Probing States
  const [token, setToken] = useState<string | null>(localStorage.getItem('jwt_token'));
  const [user, setUser] = useState<UserProfile | null>(() => {
    const saved = localStorage.getItem('user_info');
    return saved ? JSON.parse(saved) : null;
  });

  const [apiUrl] = useState<string>(() => {
    return import.meta.env.VITE_API_URL || 'http://localhost:8000';
  });
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  // Developer Token Modal state
  const [showTokenModal, setShowTokenModal] = useState<boolean>(false);

  // Chat Space States
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(false);
  const [isWaitingResponse, setIsWaitingResponse] = useState<boolean>(false);

  // Integrations state (Gmail and Calendar)
  const [integrations, setIntegrations] = useState<Integration[]>(() => {
    const saved = localStorage.getItem('integrations_state');
    return saved ? JSON.parse(saved) : [
      { id: 'gmail', name: 'Gmail Workspace', connected: false, description: 'Integrate Compsio tools to read/write emails.' },
      { id: 'calendar', name: 'Google Calendar', connected: false, description: 'Integrate Composio tools to check/book events.' }
    ];
  });

  // Helper to add debug logs to console
  const logDebug = (message: string, data?: any) => {
    const timestamp = new Date().toLocaleTimeString();
    const logStr = `[${timestamp}] ${message}`;
    console.log(logStr, data || '');
  };

  // Fetch sessions and connectors from backend on login/load
  useEffect(() => {
    const fetchSessionsAndConnectors = async () => {
      if (!token) return;
      const targetUrl = apiUrl;

      try {
        const res = await fetch(`${targetUrl}/api/v1/chats/sessions`, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        if (res.ok) {
          const data = await res.json();
          const mappedSessions: ChatSession[] = data.map((s: any) => ({
            id: s.id,
            title: s.title,
            createdAt: new Date(s.created_at).toLocaleDateString(),
            messages: []
          }));
          setSessions(mappedSessions);

          const savedActiveId = localStorage.getItem('active_session_id');
          if (savedActiveId && mappedSessions.some(s => s.id === savedActiveId)) {
            setActiveSessionId(savedActiveId);
          } else if (mappedSessions.length > 0) {
            setActiveSessionId(mappedSessions[0].id);
          }
        }
      } catch (e) {
        logDebug('Error fetching sessions:', e);
      }

      try {
        const res = await fetch(`${targetUrl}/api/v1/connectors`, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        if (res.ok) {
          const data = await res.json();
          setIntegrations([
            { id: 'gmail', name: 'Gmail Workspace', connected: data.gmail, description: 'Integrate Composio tools to read/write emails.' },
            { id: 'calendar', name: 'Google Calendar', connected: data.calendar, description: 'Integrate Composio tools to check/book events.' }
          ]);
        }
      } catch (e) {
        logDebug('Error fetching connectors:', e);
      }
    };

    fetchSessionsAndConnectors();
  }, [token, apiUrl]);

  // Fetch messages for active session when activeSessionId changes
  useEffect(() => {
    const fetchMessages = async () => {
      if (!token || !activeSessionId) return;

      const currentSession = sessions.find(s => s.id === activeSessionId);
      if (currentSession && currentSession.messages.length > 0) return;

      try {
        const targetUrl = apiUrl;
        const res = await fetch(`${targetUrl}/api/v1/chats/sessions/${activeSessionId}/messages`, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        if (res.ok) {
          const data = await res.json();
          const messages: Message[] = data.map((m: any) => ({
            id: m.id,
            role: m.role as 'user' | 'assistant',
            content: m.content,
            timestamp: new Date(m.created_at).toLocaleTimeString()
          }));

          setSessions(prev => prev.map(s => {
            if (s.id === activeSessionId) {
              return { ...s, messages };
            }
            return s;
          }));
        }
      } catch (e) {
        logDebug('Error fetching messages:', e);
      }
    };

    fetchMessages();
  }, [activeSessionId, token, apiUrl, sessions.length]);

  // Sync active session ID to localstorage
  useEffect(() => {
    if (activeSessionId) {
      localStorage.setItem('active_session_id', activeSessionId);
    } else {
      localStorage.removeItem('active_session_id');
    }
  }, [activeSessionId]);

  // Sync integrations state to localstorage
  useEffect(() => {
    localStorage.setItem('integrations_state', JSON.stringify(integrations));
  }, [integrations]);

  // Probe backend ports (8000 & 8001) to automatically connect on startup
  useEffect(() => {
    const checkBackend = async () => {
      logDebug(`Checking backend connection at ${apiUrl}...`);
      try {
        const res = await fetch(apiUrl + '/');
        if (res.ok) {
          logDebug(`Successfully connected to backend at ${apiUrl}`);
        }
      } catch (e: any) {
        logDebug(`Failed to connect to backend at ${apiUrl}: ${e.message}`);
      }
    };

    checkBackend();
  }, [apiUrl]);

  // Handle Google OAuth redirect callback (?code=...)
  useEffect(() => {
    const handleCallback = async () => {
      const searchParams = new URLSearchParams(window.location.search);
      const code = searchParams.get('code');

      if (code) {
        logDebug('Detected OAuth code in redirect URL. Processing callback...');
        setLoading(true);
        setError(null);

        // Clean URL immediately for visual elegance
        window.history.replaceState({}, document.title, '/');

        try {
          const targetUrl = apiUrl;
          const res = await fetch(`${targetUrl}/api/v1/auth/google/callback`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({ code })
          });

          if (!res.ok) {
            const data = await res.json();
            throw new Error(data.detail || 'Authorization failed during callback code exchange.');
          }

          const payload = await res.json();
          const jwtToken = payload.access_token;
          const userProfile = payload.user;

          logDebug('Token exchange successful. Saving user session.', userProfile.email);
          localStorage.setItem('jwt_token', jwtToken);
          localStorage.setItem('user_info', JSON.stringify(userProfile));
          setToken(jwtToken);
          setUser(userProfile);

        } catch (e: any) {
          logDebug('Error during callback processing', e.message);
          setError(e.message || 'An unexpected error occurred during Google Sign-in.');
        } finally {
          setLoading(false);
        }
      }
    };

    handleCallback();
  }, [apiUrl]);



  // Triggers Google OAuth login flow
  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${apiUrl}/api/v1/auth/google/login`);
      if (!res.ok) {
        throw new Error('Could not fetch OAuth login details from backend.');
      }
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        throw new Error('Google OAuth redirect URL was empty.');
      }
    } catch (e: any) {
      setError(e.message || 'Failed to connect to Google OAuth service.');
      setLoading(false);
    }
  };

  // Log out by clearing tokens and states
  const handleLogout = () => {
    localStorage.removeItem('jwt_token');
    localStorage.removeItem('user_info');
    localStorage.removeItem('chat_sessions');
    localStorage.removeItem('active_session_id');
    setToken(null);
    setUser(null);
    setSessions([]);
    setActiveSessionId(null);
  };

  // Copy JWT token to clipboard
  const copyToClipboard = () => {
    if (token) {
      navigator.clipboard.writeText(token);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  // Toggle Gmail/Calendar integration
  const handleToggleIntegration = async (id: 'gmail' | 'calendar') => {
    const integration = integrations.find(i => i.id === id);
    if (!integration) return;

    const nextState = !integration.connected;
    logDebug(`Toggling ${integration.name} connection state to: ${nextState}`);

    // Pre-emptively update local state
    setIntegrations(prev => prev.map(item => {
      if (item.id === id) {
        return { ...item, connected: nextState };
      }
      return item;
    }));

    // Send updated state to backend
    if (token) {
      try {
        const targetUrl = apiUrl;
        const newGmailState = id === 'gmail' ? nextState : integrations.find(i => i.id === 'gmail')?.connected || false;
        const newCalendarState = id === 'calendar' ? nextState : integrations.find(i => i.id === 'calendar')?.connected || false;

        const res = await fetch(`${targetUrl}/api/v1/connectors`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            gmail_enabled: newGmailState,
            calendar_enabled: newCalendarState,
            redirect_url: window.location.origin
          })
        });

        if (!res.ok) {
          throw new Error('Failed to update connector status on backend.');
        }

        const data = await res.json();

        // Open redirect authorization link in new window if provided
        if (id === 'gmail' && data.gmail_auth_url) {
          logDebug(`Opening Gmail authorization URL: ${data.gmail_auth_url}`);
          window.open(data.gmail_auth_url, '_blank');
        } else if (id === 'calendar' && data.calendar_auth_url) {
          logDebug(`Opening Google Calendar authorization URL: ${data.calendar_auth_url}`);
          window.open(data.calendar_auth_url, '_blank');
        }

        // Sync local integrations state with backend returned states
        setIntegrations([
          { id: 'gmail', name: 'Gmail Workspace', connected: data.gmail, description: 'Integrate Composio tools to read/write emails.' },
          { id: 'calendar', name: 'Google Calendar', connected: data.calendar, description: 'Integrate Composio tools to check/book events.' }
        ]);
      } catch (e) {
        logDebug('Error saving connector state on backend:', e);
        // Rollback local state on error
        setIntegrations(prev => prev.map(item => {
          if (item.id === id) {
            return { ...item, connected: !nextState };
          }
          return item;
        }));
        return; // Exit early so notification isn't printed
      }
    }

    // 2. Add system notification message to chat history
    if (activeSessionId) {
      const newSysMsg: Message = {
        id: (Date.now() + Math.random()).toString(),
        role: 'assistant',
        content: nextState
          ? `${integration.name} has been integrated successfully. You can now use tools to interact with it!`
          : `${integration.name} integration has been disabled.`,
        timestamp: new Date().toLocaleTimeString()
      };

      setSessions(prevSessions => prevSessions.map(session => {
        if (session.id === activeSessionId) {
          return {
            ...session,
            messages: [...session.messages, newSysMsg]
          };
        }
        return session;
      }));
    }
  };

  // Create a new chat session
  const handleNewChat = async () => {
    if (!token) return;
    try {
      const targetUrl = apiUrl;
      const res = await fetch(`${targetUrl}/api/v1/chats/sessions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ title: 'New Chat Workspace' })
      });

      if (res.ok) {
        const data = await res.json();
        const newSession: ChatSession = {
          id: data.id,
          title: data.title,
          createdAt: new Date(data.created_at).toLocaleDateString(),
          messages: []
        };
        setSessions(prev => [newSession, ...prev]);
        setActiveSessionId(newSession.id);
      }
    } catch (e) {
      logDebug('Error creating new session:', e);
    }
  };

  // Delete a chat session
  const handleDeleteSession = async (sessionId: string) => {
    if (!token) return;
    try {
      const targetUrl = apiUrl;
      const res = await fetch(`${targetUrl}/api/v1/chats/sessions/${sessionId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (res.ok) {
        logDebug(`Session ${sessionId} deleted successfully.`);

        // Remove from local sessions state
        setSessions(prev => {
          const updated = prev.filter(s => s.id !== sessionId);

          // If the deleted session was the active one, auto-select another session
          if (activeSessionId === sessionId) {
            if (updated.length > 0) {
              setActiveSessionId(updated[0].id);
            } else {
              setActiveSessionId(null);
            }
          }
          return updated;
        });
      }
    } catch (e) {
      logDebug('Error deleting session:', e);
    }
  };

  // Send a message and fetch response from backend database
  const handleSendMessage = async (content: string) => {
    if (!activeSessionId || !token) return;

    // Pre-emptively append user message in UI for snappy experience
    const tempUserMessage: Message = {
      id: 'temp-' + Date.now().toString(),
      role: 'user',
      content: content,
      timestamp: new Date().toLocaleTimeString()
    };

    setSessions(prev => prev.map(s => {
      if (s.id === activeSessionId) {
        return {
          ...s,
          messages: [...s.messages, tempUserMessage]
        };
      }
      return s;
    }));

    setIsWaitingResponse(true);

    try {
      const targetUrl = apiUrl;
      const res = await fetch(`${targetUrl}/api/v1/chats/sessions/${activeSessionId}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ content })
      });

      if (res.ok) {
        const data = await res.json();

        const userMsg: Message = {
          id: data.user_message.id,
          role: data.user_message.role,
          content: data.user_message.content,
          timestamp: new Date(data.user_message.created_at).toLocaleTimeString()
        };

        const assistantMsg: Message = {
          id: data.assistant_message.id,
          role: data.assistant_message.role,
          content: data.assistant_message.content,
          timestamp: new Date(data.assistant_message.created_at).toLocaleTimeString()
        };

        setSessions(prev => prev.map(s => {
          if (s.id === activeSessionId) {
            const filtered = s.messages.filter(m => !m.id.startsWith('temp-'));
            return {
              ...s,
              title: data.session_title,
              messages: [...filtered, userMsg, assistantMsg]
            };
          }
          return s;
        }));
      }
    } catch (e) {
      logDebug('Error sending message:', e);
    } finally {
      setIsWaitingResponse(false);
    }
  };

  // Get active session
  const activeSession = sessions.find(s => s.id === activeSessionId) || null;

  // Auto-create a session if logged in but no session exists
  useEffect(() => {
    if (token && sessions.length === 0) {
      handleNewChat();
    }
  }, [token]);

  // LOGIN SCREEN
  if (!token) {
    return (
      <div style={{ position: 'relative', width: '100%', minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>

        {/* Decorative Orbs */}
        <div className="glow-orb orb-primary"></div>
        <div className="glow-orb orb-accent"></div>

        {/* Main Wrapper */}
        <div className="animate-fade-in glass-panel login-card" style={{ width: '100%', maxWidth: '480px', padding: '36px', position: 'relative' }}>

          {/* Loading Overlay */}
          {loading && (
            <div style={{ position: 'absolute', inset: 0, background: 'rgba(9, 13, 23, 0.85)', borderRadius: '20px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', zIndex: 10 }}>
              <RefreshCw className="animate-spin" size={42} style={{ color: 'hsl(var(--primary))', marginBottom: '16px' }} />
              <p style={{ fontWeight: 500, color: 'white' }}>Authenticating with Google...</p>
              <p style={{ fontSize: '0.85rem', color: 'hsl(var(--text-secondary))', marginTop: '4px' }}>Exchanging secure tokens</p>
            </div>
          )}

          {/* Brand Header */}
          <div style={{ textAlign: 'center', marginBottom: '32px' }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '56px', height: '56px', borderRadius: '14px', background: 'linear-gradient(135deg, hsl(var(--primary)/0.2), hsl(var(--accent)/0.2))', border: '1px solid hsl(var(--primary)/0.3)', marginBottom: '16px' }}>
              <ShieldCheck size={28} style={{ color: 'hsl(var(--accent))' }} />
            </div>
            <h1>Sentellent</h1>
            <p style={{ fontSize: '0.9rem', color: 'hsl(var(--text-secondary))', marginTop: '6px' }}>
              Chief of Staff Agent Security Portal
            </p>
          </div>

          {/* Error Alert */}
          {error && (
            <div style={{ display: 'flex', gap: '10px', background: 'rgba(239, 68, 68, 0.15)', border: '1px solid rgba(239, 68, 68, 0.3)', borderRadius: '12px', padding: '14px', marginBottom: '24px' }}>
              <AlertCircle size={20} style={{ color: '#f87171', flexShrink: 0, marginTop: '2px' }} />
              <div>
                <p style={{ fontSize: '0.85rem', color: '#f87171', fontWeight: 600 }}>Authorization Error</p>
                <p style={{ fontSize: '0.8rem', color: '#fca5a5', marginTop: '2px' }}>{error}</p>
              </div>
            </div>
          )}

          <div>
            <div style={{ textAlign: 'center', marginBottom: '32px' }}>
              <p style={{ fontSize: '0.95rem', color: 'hsl(var(--text-secondary))' }}>
                Connect using your Google workspace account.
              </p>
            </div>

            <button
              className="btn-primary"
              style={{ width: '100%', position: 'relative', zIndex: 2 }}
              onClick={handleGoogleSignIn}
            >
              <LogIn size={20} />
              Sign in with Google
            </button>
          </div>

          {/* Sinusoidal Wave Backdrop in the Card */}
          <div style={{ position: 'absolute', bottom: 0, left: 0, width: '100%', height: '80px', overflow: 'hidden', pointerEvents: 'none', zIndex: 1, borderBottomLeftRadius: '20px', borderBottomRightRadius: '20px' }}>
            <svg viewBox="0 0 120 28" preserveAspectRatio="none" style={{ width: '100%', height: '100%', position: 'absolute', bottom: 0 }}>
              <defs>
                <linearGradient id="waveGrad1" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="hsl(var(--primary)/0.2)" />
                  <stop offset="100%" stopColor="hsl(var(--accent)/0.2)" />
                </linearGradient>
                <linearGradient id="waveGrad2" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="hsl(var(--primary)/0.1)" />
                  <stop offset="100%" stopColor="hsl(var(--accent)/0.1)" />
                </linearGradient>
              </defs>
              <path className="wave-layer-1" d="M0,15 C30,5 90,25 120,15 L120,28 L0,28 Z" fill="url(#waveGrad1)" />
              <path className="wave-layer-2" d="M0,18 C40,28 80,8 120,18 L120,28 L0,28 Z" fill="url(#waveGrad2)" />
            </svg>
          </div>

        </div>
      </div>
    );
  }

  // LOGGED-IN CHAT SPACE
  return (
    <div style={{ display: 'flex', width: '100%', height: '100vh', background: 'hsl(var(--bg-primary))', overflow: 'hidden', position: 'relative' }}>

      {/* Decorative Background Orbs */}
      <div className="glow-orb orb-primary"></div>
      <div className="glow-orb orb-accent"></div>

      {/* Sidebar navigation */}
      <Sidebar
        sessions={sessions}
        activeSessionId={activeSessionId}
        onSelectSession={setActiveSessionId}
        onNewChat={handleNewChat}
        integrations={integrations}
        onToggleIntegration={handleToggleIntegration}
        user={user}
        onLogout={handleLogout}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        onDeleteSession={handleDeleteSession}
      />

      {/* Mobile sidebar overlay backdrop */}
      {isSidebarOpen && (
        <div className="sidebar-backdrop" onClick={() => setIsSidebarOpen(false)}></div>
      )}

      {/* Chat workspace area */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', height: '100%', position: 'relative' }}>



        <ChatArea
          messages={activeSession?.messages || []}
          onSendMessage={handleSendMessage}
          integrations={integrations}
          onOpenSidebar={() => setIsSidebarOpen(true)}
          isSidebarOpen={isSidebarOpen}
          isWaitingResponse={isWaitingResponse}
        />
      </div>

      {/* DEVELOPER CREDENTIALS MODAL OVERLAY */}
      {showTokenModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(9, 13, 23, 0.8)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, padding: '20px' }}>
          <div className="glass-panel animate-fade-in" style={{ width: '100%', maxWidth: '480px', padding: '36px', position: 'relative' }}>

            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: '24px' }}>
              <div style={{ position: 'relative', marginBottom: '14px' }}>
                <img
                  src={user?.picture || ''}
                  alt="Profile"
                  style={{ width: '80px', height: '80px', borderRadius: '50%', border: '2px solid hsl(var(--primary))', objectFit: 'cover' }}
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = 'https://via.placeholder.com/80';
                  }}
                />
                <div style={{ position: 'absolute', bottom: '0', right: '0', background: 'hsl(var(--success))', width: '22px', height: '22px', borderRadius: '50%', border: '3px solid hsl(var(--bg-primary))', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <CheckCircle size={10} style={{ color: 'white' }} />
                </div>
              </div>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 600, color: 'white' }}>{user?.full_name}</h2>
              <p style={{ fontSize: '0.85rem', color: 'hsl(var(--text-secondary))', marginTop: '2px' }}>{user?.email}</p>
            </div>

            <div className="glass-panel" style={{ background: 'rgba(16, 185, 129, 0.05)', borderColor: 'rgba(16, 185, 129, 0.2)', padding: '14px', borderRadius: '12px', marginBottom: '20px', textAlign: 'center' }}>
              <p style={{ fontSize: '0.8rem', color: '#34d399', fontWeight: 500 }}>
                Google Workspace Verified
              </p>
              <p style={{ fontSize: '0.7rem', color: '#a7f3d0', marginTop: '2px' }}>
                User registered and active in Postgres.
              </p>
            </div>

            {/* JWT Token View Card */}
            <div style={{ marginBottom: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'hsl(var(--text-secondary))' }}>
                  Access JWT Token
                </span>
                <button
                  onClick={copyToClipboard}
                  style={{ background: 'none', border: 'none', color: copied ? 'hsl(var(--success))' : 'hsl(var(--primary))', display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer', fontSize: '0.75rem', fontWeight: 500 }}
                >
                  {copied ? <Check size={12} /> : <Copy size={12} />}
                  {copied ? 'Copied!' : 'Copy Token'}
                </button>
              </div>

              <div style={{ background: 'hsl(var(--bg-secondary))', border: '1px solid hsl(var(--card-border))', borderRadius: '8px', padding: '12px', overflowX: 'auto', maxWidth: '100%' }}>
                <code style={{ fontSize: '0.75rem', color: 'hsl(var(--text-secondary))', whiteSpace: 'nowrap', fontFamily: 'monospace' }}>
                  {token}
                </code>
              </div>
            </div>

            <button
              className="btn-secondary"
              style={{ width: '100%', borderRadius: '10px' }}
              onClick={() => setShowTokenModal(false)}
            >
              Close Credentials View
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
