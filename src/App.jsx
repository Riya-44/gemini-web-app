import React, { useState, useRef } from 'react';
import ReactDOM from 'react-dom/client';
import { FileText, UploadCloud, Trash2, Send, Bot, User, Loader2, BookOpen, AlertCircle } from 'lucide-react';
import './App.css';

function App() {
  const [activeDoc, setActiveDoc] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [chatHistory, setChatHistory] = useState([]);
  const [error, setError] = useState('');

  const fileInputRef = useRef(null);
  const chatBottomRef = useRef(null);

  const handleFileUpload = async (file) => {
    if (file.type !== 'application/pdf') return setError('Please select a valid PDF.');
    setError('');
    setUploading(true);

    const formData = new FormData();
    formData.append('pdf', file);

    try {
      const res = await fetch('/api/upload', { method: 'POST', body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      
      setActiveDoc(data);
      setChatHistory([]);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleAskQuestion = async (e) => {
    e.preventDefault();
    if (!question.trim() || asking) return;

    const userQ = question.trim();
    setQuestion('');
    setChatHistory(prev => [...prev, { role: 'user', content: userQ }]);
    setAsking(true);

    try {
      const res = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ docId: activeDoc.docId, question: userQ }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      
      setChatHistory(prev => [...prev, { role: 'assistant', content: data.answer }]);
    } catch (err) {
      setChatHistory(prev => [...prev, { role: 'assistant', content: '⚠️ Error processing request.' }]);
    } finally {
      setAsking(false);
      setTimeout(() => chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    }
  };

  return (
    <div className="app-container">
      <header className="header">
        <div className="logo"><BookOpen /><h1>PDF Q&A</h1></div>
        <p>Ask questions about your study material.</p>
      </header>

      <main className="main-content">
        {error && <div className="error-banner"><AlertCircle size={18}/> {error}</div>}

        {!activeDoc ? (
          <div className="upload-zone" onClick={() => fileInputRef.current?.click()}>
            <input type="file" ref={fileInputRef} accept=".pdf" hidden onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0])} />
            {uploading ? (
              <div className="upload-loading"><Loader2 className="spinner" size={42} /><p>Extracting text...</p></div>
            ) : (
              <div className="upload-prompt">
                <UploadCloud size={54} color="#4f46e5" />
                <h3>Click to upload your PDF</h3>
              </div>
            )}
          </div>
        ) : (
          <div className="workspace">
            <div className="document-bar">
              <div className="doc-info">
                <FileText color="#4f46e5" />
                <div><strong>{activeDoc.filename}</strong><br/><small>{activeDoc.pageCount} Pages</small></div>
              </div>
              <button className="btn-danger" onClick={() => setActiveDoc(null)}>Remove PDF</button>
            </div>

            <div className="chat-window">
              {chatHistory.length === 0 && <p className="empty-chat">Ask anything about {activeDoc.filename} below!</p>}
              {chatHistory.map((msg, i) => (
                <div key={i} className={`chat-message ${msg.role}`}>
                  <div className="avatar">{msg.role === 'user' ? <User size={18}/> : <Bot size={18}/>}</div>
                  <div className="message-content">{msg.content}</div>
                </div>
              ))}
              {asking && <div className="chat-message assistant"><div className="avatar"><Bot size={18}/></div><div className="message-content"><Loader2 className="spinner" size={16}/></div></div>}
              <div ref={chatBottomRef} />
            </div>

            <form className="question-form" onSubmit={handleAskQuestion}>
              <input type="text" placeholder="Ask a question..." value={question} onChange={(e) => setQuestion(e.target.value)} disabled={asking} />
              <button type="submit" className="btn-primary" disabled={!question.trim() || asking}>
                {asking ? <Loader2 className="spinner" size={18}/> : <Send size={18}/>} Ask
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}

// Render the application
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);