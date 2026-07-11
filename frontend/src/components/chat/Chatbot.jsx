import React, { useState, useRef, useEffect } from 'react';
import { Bot, X, Send, RotateCcw, MessageSquare, AlertCircle } from 'lucide-react';
import api from '@/utils/axiosInstance';
import { toast } from 'sonner';
import { ConfirmModal } from '@/components/common/SharedComponents';

export default function Chatbot() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: 'Hello! I am your AI Expense Assistant. How can I help you manage your finances today? You can ask me to view your accounts, query transactions, check your total debt, or add a new expense (e.g. "Add expense 500 for lunch in CASH").',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [requiresApiKey, setRequiresApiKey] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  
  const messagesEndRef = useRef(null);

  // Auto-scroll to the bottom of message list
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, isOpen]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!input.trim() || loading) return;

    const userMessage = input.trim();
    setInput('');
    
    // Add user message to state
    const newMessages = [...messages, { role: 'user', content: userMessage }];
    setMessages(newMessages);
    setLoading(true);

    try {
      // Format history to send to backend (excluding system-level messages if any)
      // Send only content and role
      const historyPayload = messages.map(msg => ({
        role: msg.role,
        content: msg.content
      }));

      const { data } = await api.post('/chat', {
        message: userMessage,
        history: historyPayload
      });

      if (data.data.requiresApiKey) {
        setRequiresApiKey(true);
      }

      setMessages(prev => [
        ...prev,
        { role: 'assistant', content: data.data.response }
      ]);
    } catch (err) {
      console.error(err);
      toast.error('Failed to get response from AI Assistant.');
      setMessages(prev => [
        ...prev,
        { role: 'assistant', content: 'Sorry, I encountered an error. Please try again later.' }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setMessages([
      {
        role: 'assistant',
        content: 'Conversation history cleared. How can I help you manage your finances today?',
      },
    ]);
    setRequiresApiKey(false);
    toast.success('Conversation history reset.');
  };

  // Simple formatter to convert markdown-like syntax (**bold**, *italic*, bullets) to HTML/React elements safely
  const formatMessage = (text) => {
    if (!text) return '';
    
    // Split text by lines
    const lines = text.split('\n');
    return lines.map((line, idx) => {
      let content = line;
      
      // Handle Bold (**text**)
      const boldRegex = /\*\*(.*?)\*\*/g;
      const parts = [];
      let lastIndex = 0;
      let match;
      
      while ((match = boldRegex.exec(content)) !== null) {
        if (match.index > lastIndex) {
          parts.push(content.substring(lastIndex, match.index));
        }
        parts.push(<strong key={match.index} className="font-semibold text-[var(--text-primary)]">{match[1]}</strong>);
        lastIndex = boldRegex.lastIndex;
      }
      
      if (lastIndex < content.length) {
        parts.push(content.substring(lastIndex));
      }
      
      const parsedContent = parts.length > 0 ? parts : content;
      
      // Handle list items (starting with - or * followed by space)
      if (line.trim().startsWith('- ') || line.trim().startsWith('* ')) {
        const cleanLine = line.trim().substring(2);
        return (
          <li key={idx} className="ml-4 list-disc text-sm my-1 leading-relaxed">
            {parsedContent}
          </li>
        );
      }
      
      // Empty line renders as a line break spacer
      if (!line.trim()) {
        return <div key={idx} className="h-2" />;
      }
      
      return (
        <p key={idx} className="text-sm my-1 leading-relaxed break-words">
          {parsedContent}
        </p>
      );
    });
  };

  return (
    <div className="chatbot-container fixed bottom-6 left-4 md:left-auto md:right-6 z-50 font-sans">
      {/* Floating Action Button (FAB) */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="flex items-center justify-center w-14 h-14 rounded-full shadow-lg transition-all duration-300 hover:scale-110 hover:shadow-xl active:scale-95 text-white"
          style={{
            background: 'var(--accent-gradient, var(--accent, #3b82f6))',
          }}
          aria-label="Open AI Assistant"
        >
          <Bot className="w-7 h-7 animate-pulse" />
        </button>
      )}

      {/* Chat Window */}
      {isOpen && (
        <div 
          className="flex flex-col w-96 max-w-[90vw] h-[550px] max-h-[80vh] rounded-2xl shadow-2xl border border-[var(--border)] bg-[var(--bg2)] overflow-hidden transition-all duration-300 transform scale-100 origin-bottom-left md:origin-bottom-right"
        >
          {/* Header */}
          <div 
            className="flex items-center justify-between px-4 py-3 text-white"
            style={{
              background: 'var(--accent-gradient, var(--accent, #3b82f6))',
            }}
          >
            <div className="flex items-center space-x-2.5">
              <div className="relative">
                <Bot className="w-6 h-6" />
                <span className="absolute bottom-0 right-0 w-2 h-2 bg-emerald-400 border border-white rounded-full"></span>
              </div>
              <div>
                <h3 className="font-semibold text-sm leading-tight">AI Expense Assistant</h3>
                <span className="text-[10px] text-white/80">Online</span>
              </div>
            </div>
            
            <div className="flex items-center space-x-1.5">
              <button
                onClick={() => setIsConfirmOpen(true)}
                title="Reset conversation"
                className="p-1.5 hover:bg-white/10 rounded-lg transition-colors"
                aria-label="Reset chat"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                onClick={() => setIsOpen(false)}
                className="p-1.5 hover:bg-white/10 rounded-lg transition-colors"
                aria-label="Close chat"
              >
                <X className="w-4.5 h-4.5" />
              </button>
            </div>
          </div>

          {/* Missing API Key Warning */}
          {requiresApiKey && (
            <div className="flex items-start space-x-2 bg-amber-50 dark:bg-amber-950/20 border-b border-amber-200 dark:border-amber-900/30 p-3 text-xs text-amber-800 dark:text-amber-300">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <div>
                <strong>API Key Missing:</strong> Please configure <code>GEMINI_API_KEY</code> in the backend <code>.env</code> file.
              </div>
            </div>
          )}

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[var(--bg)]">
            {messages.map((msg, index) => {
              const isAssistant = msg.role === 'assistant';
              return (
                <div
                  key={index}
                  className={`flex ${isAssistant ? 'justify-start' : 'justify-end'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-2.5 shadow-sm text-sm ${
                      isAssistant
                        ? 'bg-[var(--bg2)] text-[var(--text)] border border-[var(--border)] rounded-tl-none'
                        : 'text-white rounded-tr-none'
                    }`}
                    style={
                      !isAssistant
                        ? { background: 'var(--accent-gradient, var(--accent, #3b82f6))' }
                        : {}
                    }
                  >
                    {isAssistant ? (
                      <div className="space-y-1">{formatMessage(msg.content)}</div>
                    ) : (
                      <p className="leading-relaxed break-words">{msg.content}</p>
                    )}
                  </div>
                </div>
              );
            })}
            
            {/* Loading / Typing State */}
            {loading && (
              <div className="flex justify-start">
                <div className="bg-[var(--bg2)] text-[var(--text)] border border-[var(--border)] rounded-2xl rounded-tl-none px-4 py-3 shadow-sm flex items-center space-x-1.5">
                  <span className="w-2 h-2 bg-[var(--text3)] rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></span>
                  <span className="w-2 h-2 bg-[var(--text3)] rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
                  <span className="w-2 h-2 bg-[var(--text3)] rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
                </div>
              </div>
            )}
            
            <div ref={messagesEndRef} />
          </div>

          {/* Input Area */}
          <form 
            onSubmit={handleSend}
            className="flex items-center px-3 py-2 border-t border-[var(--border)] bg-[var(--bg-card)]"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about expenses, debt..."
              disabled={loading}
              className="flex-1 px-3 py-2 text-sm bg-[var(--bg3)] text-[var(--text)] border border-[var(--border)] rounded-xl focus:outline-none focus:border-[var(--accent)] transition-colors disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              className="ml-2 p-2 rounded-xl transition-all duration-200 text-white disabled:opacity-40 disabled:scale-100 active:scale-95"
              style={{
                background: input.trim() && !loading ? 'var(--accent-gradient, var(--accent, #3b82f6))' : 'var(--bg5, #cbd5e1)',
              }}
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
      
      {isConfirmOpen && (
        <ConfirmModal
          title="Clear Conversation"
          description="Are you sure you want to clear the conversation history? This cannot be undone."
          confirmLabel="Clear Chat"
          variant="default"
          onConfirm={() => {
            handleReset();
            setIsConfirmOpen(false);
          }}
          onCancel={() => setIsConfirmOpen(false)}
        />
      )}
    </div>
  );
}
