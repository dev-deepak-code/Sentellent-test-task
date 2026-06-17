import { 
  Plus, 
  MessageSquare, 
  LogOut, 
  Mail, 
  Calendar as CalendarIcon, 
  X,
  Trash2
} from 'lucide-react';
import type { ChatSession, Integration } from '../types/chat';

interface SidebarProps {
  sessions: ChatSession[];
  activeSessionId: string | null;
  onSelectSession: (id: string) => void;
  onNewChat: () => void;
  integrations: Integration[];
  onToggleIntegration: (id: 'gmail' | 'calendar') => void;
  user: any;
  onLogout: () => void;
  isOpen: boolean;
  onClose: () => void;
  onDeleteSession: (id: string) => void;
}

export default function Sidebar({
  sessions,
  activeSessionId,
  onSelectSession,
  onNewChat,
  integrations,
  onToggleIntegration,
  user,
  onLogout,
  isOpen,
  onClose,
  onDeleteSession
}: SidebarProps) {
  return (
    <div 
      className={`glass-panel sidebar ${isOpen ? 'open' : ''}`}
      style={{
        width: '280px',
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        borderRadius: '0px 20px 20px 0px',
        borderLeft: 'none',
        transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
        zIndex: 50,
      }}
    >
      {/* Sidebar Header */}
      <div style={{ padding: '24px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid hsl(var(--card-border))' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'linear-gradient(135deg, hsl(var(--primary)), hsl(var(--accent)))', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', fontSize: '0.9rem' }}>
            S
          </div>
          <span style={{ fontWeight: 700, fontSize: '1.1rem', letterSpacing: '-0.02em', background: 'linear-gradient(135deg, #fff, hsl(var(--text-secondary)))', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
            Sentellent AI
          </span>
        </div>
        
        {/* Mobile close button */}
        <button 
          onClick={onClose} 
          className="mobile-only-btn"
          style={{ background: 'none', border: 'none', color: 'hsl(var(--text-secondary))', cursor: 'pointer' }}
        >
          <X size={20} />
        </button>
      </div>

      {/* New Chat Button */}
      <div style={{ padding: '20px 16px 10px 16px' }}>
        <button 
          className="btn-primary" 
          onClick={() => {
            onNewChat();
            onClose(); // Close mobile sidebar on select
          }}
          style={{ width: '100%', padding: '12px', fontSize: '0.9rem', borderRadius: '10px', gap: '8px' }}
        >
          <Plus size={18} />
          New Chat
        </button>
      </div>

      {/* Sessions History List */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '10px 16px' }}>
        <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'hsl(var(--text-muted))', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'block', marginBottom: '8px', paddingLeft: '8px' }}>
          Chat History
        </span>
        
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          {sessions.length === 0 ? (
            <div style={{ padding: '12px 8px', fontSize: '0.8rem', color: 'hsl(var(--text-muted))', textAlign: 'center', fontStyle: 'italic' }}>
              No previous chats
            </div>
          ) : (
            sessions.map(session => {
              const isActive = session.id === activeSessionId;
              return (
                <div
                  key={session.id}
                  onClick={() => {
                    onSelectSession(session.id);
                    onClose(); // Close mobile sidebar
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    background: isActive ? 'hsl(var(--card-border))' : 'transparent',
                    border: '1px solid transparent',
                    borderColor: isActive ? 'hsl(var(--card-border))' : 'transparent',
                    color: isActive ? 'white' : 'hsl(var(--text-secondary))',
                    cursor: 'pointer',
                    fontSize: '0.85rem',
                    transition: 'all 0.2s ease',
                  }}
                  className="sidebar-session-item"
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: 0 }}>
                    <MessageSquare size={16} style={{ color: isActive ? 'hsl(var(--accent))' : 'inherit', flexShrink: 0 }} />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: isActive ? 500 : 400, flex: 1 }}>
                      {session.title}
                    </span>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation(); // Avoid selecting session on delete click
                      onDeleteSession(session.id);
                    }}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      padding: '4px',
                      borderRadius: '4px',
                      cursor: 'pointer',
                      color: 'hsl(var(--text-muted))',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      transition: 'all 0.2s ease',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.color = '#ef4444';
                      e.currentTarget.style.background = 'rgba(239, 68, 68, 0.1)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.color = 'hsl(var(--text-muted))';
                      e.currentTarget.style.background = 'transparent';
                    }}
                    title="Delete Chat"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Integrations Section */}
      <div style={{ padding: '16px', borderTop: '1px solid hsl(var(--card-border))', background: 'rgba(0,0,0,0.1)' }}>
        <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'hsl(var(--text-muted))', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'block', marginBottom: '12px', paddingLeft: '4px' }}>
          Integrations
        </span>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {integrations.map(integration => {
            const isGmail = integration.id === 'gmail';
            return (
              <div 
                key={integration.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 12px',
                  borderRadius: '10px',
                  background: 'hsl(var(--bg-secondary))',
                  border: '1px solid hsl(var(--card-border))',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '8px',
                    background: integration.connected ? 'rgba(16, 185, 129, 0.1)' : 'rgba(255,255,255,0.05)',
                    border: '1px solid',
                    borderColor: integration.connected ? 'rgba(16, 185, 129, 0.2)' : 'hsl(var(--card-border))',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: integration.connected ? 'hsl(var(--success))' : 'hsl(var(--text-secondary))'
                  }}>
                    {isGmail ? <Mail size={16} /> : <CalendarIcon size={16} />}
                  </div>
                  <div>
                    <span style={{ fontSize: '0.85rem', fontWeight: 500, display: 'block', color: 'white' }}>
                      {integration.name}
                    </span>
                    <span style={{ fontSize: '0.7rem', color: 'hsl(var(--text-muted))' }}>
                      {integration.connected ? 'Connected' : 'Disconnected'}
                    </span>
                  </div>
                </div>
                
                {/* Integration Toggle Switch */}
                <button
                  onClick={() => onToggleIntegration(integration.id)}
                  style={{
                    width: '36px',
                    height: '20px',
                    borderRadius: '10px',
                    background: integration.connected ? 'hsl(var(--success))' : 'rgba(255,255,255,0.1)',
                    border: 'none',
                    position: 'relative',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    padding: '2px',
                  }}
                >
                  <div style={{
                    width: '16px',
                    height: '16px',
                    borderRadius: '50%',
                    background: 'white',
                    position: 'absolute',
                    top: '2px',
                    left: integration.connected ? '18px' : '2px',
                    transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                  }}></div>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* User Session and Settings Section */}
      <div 
        style={{
          padding: '16px 20px',
          borderTop: '1px solid hsl(var(--card-border))',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
          <img 
            src={user?.picture || ''} 
            alt="Avatar" 
            style={{ width: '36px', height: '36px', borderRadius: '50%', border: '1.5px solid hsl(var(--accent))', objectFit: 'cover', flexShrink: 0 }}
            onError={(e) => {
              (e.target as HTMLImageElement).src = 'https://via.placeholder.com/36';
            }}
          />
          <div style={{ minWidth: 0 }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'white', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {user?.full_name || 'Active User'}
            </span>
            <span style={{ fontSize: '0.7rem', color: 'hsl(var(--text-muted))', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {user?.email}
            </span>
          </div>
        </div>
        
        <button 
          onClick={onLogout}
          style={{
            background: 'none',
            border: 'none',
            color: 'hsl(var(--text-secondary))',
            cursor: 'pointer',
            padding: '6px',
            borderRadius: '8px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'all 0.2s ease'
          }}
          className="logout-icon-btn"
          title="Logout"
        >
          <LogOut size={18} />
        </button>
      </div>
    </div>
  );
}
