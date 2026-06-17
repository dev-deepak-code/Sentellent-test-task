export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface ChatSession {
  id: string;
  title: string;
  createdAt: string;
  messages: Message[];
}

export interface Integration {
  id: 'gmail' | 'calendar';
  name: string;
  connected: boolean;
  description: string;
}
