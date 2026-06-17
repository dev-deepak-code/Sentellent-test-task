import React, { useState, useRef, useEffect } from 'react';
import { 
  Bot, 
  User as UserIcon, 
  Mail, 
  Calendar as CalendarIcon, 
  Menu,
  Sparkles,
  ArrowUp
} from 'lucide-react';
import type { Message, Integration } from '../types/chat';

interface ChatAreaProps {
  messages: Message[];
  onSendMessage: (content: string) => void;
  integrations: Integration[];
  onOpenSidebar: () => void;
  isSidebarOpen: boolean;
  isWaitingResponse: boolean;
}

export default function ChatArea({
  messages,
  onSendMessage,
  integrations,
  onOpenSidebar,
  isWaitingResponse
}: ChatAreaProps) {
  const [inputText, setInputText] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  // Auto-scroll to the bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isWaitingResponse]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputText.trim()) {
      onSendMessage(inputText.trim());
      setInputText('');
    }
  };

  // Pre-configured suggestions based on active integrations
  const getSuggestions = () => {
    const isGmailConnected = integrations.find(i => i.id === 'gmail')?.connected;
    const isCalendarConnected = integrations.find(i => i.id === 'calendar')?.connected;
    
    const list = [
      {
        text: "Introduce yourself and explain what you can do.",
        icon: <Sparkles size={16} />,
        action: "Explain your features and integrations."
      }
    ];

    if (isGmailConnected) {
      list.push({
        text: "Draft an email reply to my latest message.",
        icon: <Mail size={16} style={{ color: 'hsl(var(--accent))' }} />,
        action: "Check my Gmail and draft an email response to my last unread email."
      });
    } else {
      list.push({
        text: "How do I connect my Gmail workspace?",
        icon: <Mail size={16} style={{ color: 'hsl(var(--text-muted))' }} />,
        action: "How do I connect my Gmail integration?"
      });
    }

    if (isCalendarConnected) {
      list.push({
        text: "Check my calendar schedule for today.",
        icon: <CalendarIcon size={16} style={{ color: 'hsl(var(--primary))' }} />,
        action: "List my scheduled meetings for today."
      });
    } else {
      list.push({
        text: "What calendar assistant features do you have?",
        icon: <CalendarIcon size={16} style={{ color: 'hsl(var(--text-muted))' }} />,
        action: "What calendar assistant features do you have?"
      });
    }

    return list;
  };

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', height: '100%', position: 'relative' }}>
      
      {/* Header bar */}
      <div 
        style={{ 
          height: '64px', 
          borderBottom: '1px solid hsl(var(--card-border))', 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'space-between',
          padding: '0 20px',
          background: 'rgba(9, 13, 23, 0.4)',
          backdropFilter: 'blur(8px)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {/* Mobile hamburger menu toggle */}
          <button 
            onClick={onOpenSidebar}
            className="mobile-only-btn"
            style={{ 
              background: 'none', 
              border: 'none', 
              color: 'hsl(var(--text-primary))', 
              cursor: 'pointer',
              padding: '6px',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <Menu size={20} />
          </button>

          <span style={{ fontWeight: 600, fontSize: '0.95rem' }}>Workspace Assistant Chat</span>
        </div>

        {/* Integration Status Badges */}
        <div style={{ display: 'flex', gap: '8px' }}>
          {integrations.map(integration => (
            <div 
              key={integration.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '4px 10px',
                borderRadius: '20px',
                fontSize: '0.7rem',
                fontWeight: 500,
                background: integration.connected ? 'rgba(16, 185, 129, 0.1)' : 'rgba(255, 255, 255, 0.05)',
                border: '1.5px solid',
                borderColor: integration.connected ? 'rgba(16, 185, 129, 0.2)' : 'hsl(var(--card-border))',
                color: integration.connected ? '#34d399' : 'hsl(var(--text-muted))',
                transition: 'all 0.3s ease'
              }}
            >
              {integration.id === 'gmail' ? <Mail size={12} /> : <CalendarIcon size={12} />}
              <span>{integration.name}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Messages area */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '24px 20px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
        
        {/* EMPTY STATE / WELCOME CARD */}
        {messages.length === 0 ? (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', maxWidth: '600px', margin: '0 auto', textAlign: 'center', padding: '40px 0' }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '64px', height: '64px', borderRadius: '16px', background: 'linear-gradient(135deg, hsl(var(--primary)/0.2), hsl(var(--accent)/0.2))', border: '1.5px solid hsl(var(--primary)/0.3)', marginBottom: '24px' }}>
              <Bot size={32} style={{ color: 'hsl(var(--accent))' }} />
            </div>
            <h2 style={{ fontSize: '1.75rem', fontWeight: 700, color: 'white', marginBottom: '8px' }}>
              How can I assist your workflow today?
            </h2>
            <p style={{ fontSize: '0.95rem', color: 'hsl(var(--text-secondary))', marginBottom: '36px' }}>
              Ask me to draft emails, query calendar events, or check schedules using integrated workspace apps.
            </p>

            {/* Quick Action Suggestions Cards */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '16px', width: '100%' }}>
              {getSuggestions().map((suggestion, idx) => (
                <button
                  key={idx}
                  onClick={() => onSendMessage(suggestion.action)}
                  style={{
                    background: 'hsl(var(--card-bg))',
                    border: '1px solid hsl(var(--card-border))',
                    borderRadius: '14px',
                    padding: '16px',
                    textAlign: 'left',
                    cursor: 'pointer',
                    transition: 'all 0.25s ease',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px',
                    alignItems: 'flex-start'
                  }}
                  className="suggestion-card"
                >
                  <div style={{ padding: '8px', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: 'white' }}>
                    {suggestion.icon}
                  </div>
                  <span style={{ fontSize: '0.85rem', color: 'hsl(var(--text-secondary))', fontWeight: 500, lineHeight: 1.4 }}>
                    {suggestion.text}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          /* CONVERSATION LISTING */
          <div style={{ maxWidth: '720px', width: '100%', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {messages.map(message => {
              const isAssistant = message.role === 'assistant';
              return (
                <div 
                  key={message.id}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: isAssistant ? 'flex-start' : 'flex-end',
                    gap: '6px',
                    width: '100%'
                  }}
                >
                  {/* Message Bubble container */}
                  <div style={{ display: 'flex', gap: '12px', maxWidth: '85%', flexDirection: isAssistant ? 'row' : 'row-reverse' }}>
                    
                    {/* Role Avatar */}
                    <div style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '8px',
                      background: isAssistant ? 'linear-gradient(135deg, hsl(var(--primary)), hsl(var(--accent)))' : 'hsl(var(--bg-secondary))',
                      border: '1px solid',
                      borderColor: isAssistant ? 'hsl(var(--primary)/0.5)' : 'hsl(var(--card-border))',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      color: 'white'
                    }}>
                      {isAssistant ? <Bot size={16} /> : <UserIcon size={16} />}
                    </div>

                    {/* Bubble */}
                    <div 
                      style={{
                        padding: '14px 18px',
                        borderRadius: '16px',
                        background: isAssistant ? 'hsl(var(--card-bg))' : 'linear-gradient(135deg, hsl(var(--primary)/0.15), hsl(var(--primary)/0.05))',
                        border: '1px solid',
                        borderColor: isAssistant ? 'hsl(var(--card-border))' : 'hsl(var(--primary)/0.25)',
                        color: 'white',
                        fontSize: '0.9rem',
                        lineHeight: '1.6',
                        whiteSpace: 'pre-wrap',
                        boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
                      }}
                    >
                      {message.content}
                    </div>
                  </div>

                  {/* Timestamp */}
                  <span style={{ fontSize: '0.7rem', color: 'hsl(var(--text-muted))', padding: '0 44px' }}>
                    {message.timestamp}
                  </span>
                </div>
              );
            })}

            {/* Waiting response loading bubble */}
            {isWaitingResponse && (
              <div style={{ display: 'flex', gap: '12px', alignSelf: 'flex-start' }}>
                <div style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '8px',
                  background: 'linear-gradient(135deg, hsl(var(--primary)), hsl(var(--accent)))',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'white'
                }}>
                  <Bot size={16} />
                </div>
                <div style={{
                  padding: '14px 20px',
                  borderRadius: '16px',
                  background: 'hsl(var(--card-bg))',
                  border: '1px solid hsl(var(--card-border))',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px'
                }}>
                  <span className="dot animate-pulse" style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'white' }}></span>
                  <span className="dot animate-pulse" style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'white', animationDelay: '0.2s' }}></span>
                  <span className="dot animate-pulse" style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'white', animationDelay: '0.4s' }}></span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Input box section */}
      <div 
        style={{ 
          padding: '20px', 
          borderTop: '1px solid hsl(var(--card-border))', 
          background: 'rgba(9, 13, 23, 0.4)',
          backdropFilter: 'blur(8px)'
        }}
      >
        <form onSubmit={handleSubmit} style={{ maxWidth: '720px', margin: '0 auto', display: 'flex', gap: '10px', position: 'relative' }}>
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Type a message or task (e.g. Draft an email to my colleague...)"
            disabled={isWaitingResponse}
            style={{
              flex: 1,
              padding: '16px 52px 16px 18px',
              borderRadius: '14px',
              background: 'hsl(var(--bg-secondary))',
              border: '1px solid hsl(var(--card-border))',
              color: 'white',
              fontSize: '0.9rem',
              outline: 'none',
              transition: 'border-color 0.2s ease',
              fontFamily: 'inherit'
            }}
            className="chat-input-field"
          />
          <button
            type="submit"
            disabled={!inputText.trim() || isWaitingResponse}
            style={{
              position: 'absolute',
              right: '8px',
              top: '50%',
              transform: 'translateY(-50%)',
              width: '40px',
              height: '40px',
              borderRadius: '10px',
              background: inputText.trim() && !isWaitingResponse ? 'linear-gradient(135deg, hsl(var(--primary)), hsl(var(--accent)))' : 'rgba(255,255,255,0.05)',
              border: 'none',
              color: inputText.trim() && !isWaitingResponse ? 'white' : 'hsl(var(--text-muted))',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: inputText.trim() && !isWaitingResponse ? 'pointer' : 'default',
              transition: 'all 0.25s ease'
            }}
          >
            <ArrowUp size={20} />
          </button>
        </form>
        <span style={{ display: 'block', textAlign: 'center', fontSize: '0.7rem', color: 'hsl(var(--text-muted))', marginTop: '8px' }}>
          Sentellent AI Assistant can search emails and schedule calendars using Composio integrations.
        </span>
      </div>

    </div>
  );
}
