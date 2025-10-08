import React, { useState, useEffect, useRef } from 'react';
import { Mic, Send, Users, Wifi, WifiOff } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import './App.css';

const App = () => {
  const [currentPage, setCurrentPage] = useState('login');
  const [userName, setUserName] = useState('');
  const [messages, setMessages] = useState([]);
  const [isRecording, setIsRecording] = useState(null);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [recognition, setRecognition] = useState(null);
  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState([]);
  const recordedTranscriptRef = useRef('');
  const [shouldKeepRecording, setShouldKeepRecording] = useState(false);
  const [recognitionRestartCount, setRecognitionRestartCount] = useState(0);
  const chatboxRef = useRef(null);

  // NEW: state for Button B text input
  const [isBInputOpen, setIsBInputOpen] = useState(false);
  const [bInput, setBInput] = useState('');

  // Initialize speech recognition
  useEffect(() => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      const recognitionInstance = new SpeechRecognition();
      recognitionInstance.continuous = true;
      recognitionInstance.interimResults = true;
      recognitionInstance.lang = 'en-US';
      setRecognition(recognitionInstance);
    } else {
      console.warn('Speech recognition not supported in this browser');
    }
  }, []);

  // Initialize WebSocket when user joins chat
  useEffect(() => {
    if (currentPage === 'chat' && userName && !socket) {
      initWebSocket();
    }
    return () => {
      if (socket) socket.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage, userName]);

  // Auto-scroll chatbox
  useEffect(() => {
    if (chatboxRef.current) {
      chatboxRef.current.scrollTop = chatboxRef.current.scrollHeight;
    }
  }, [messages]);

  const getWebSocketURL = () => {
    const host = window.location.hostname;
    if (host === 'muse.momochi.me') return 'wss://muse-ws.momochi.me';
    if (host === 'localhost' || host === '127.0.0.1') return 'ws://localhost:8080';
    return `ws://${host}:8080`;
  };

  const initWebSocket = () => {
    const wsURL = getWebSocketURL();
    const ws = new WebSocket(wsURL);

    ws.onopen = () => {
      setIsConnected(true);
      ws.send(JSON.stringify({
        type: 'user_join',
        user: userName,
        timestamp: new Date().toISOString()
      }));
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        switch (data.type) {
          case 'message':
            setMessages(prev => [...prev, data.message]);
            break;
          case 'user_list':
            setOnlineUsers(data.users);
            break;
          case 'user_joined': {
            const joinMessage = {
              id: `join_${Date.now()}`,
              user: 'System',
              text: `${data.user} joined the discussion`,
              isSystemMessage: true,
              timestamp: new Date(data.timestamp).toLocaleTimeString()
            };
            setMessages(prev => [...prev, joinMessage]);
            break;
          }
          case 'user_left': {
            const leftMessage = {
              id: `left_${Date.now()}`,
              user: 'System',
              text: `${data.user} left the discussion`,
              isSystemMessage: true,
              timestamp: new Date(data.timestamp).toLocaleTimeString()
            };
            setMessages(prev => [...prev, leftMessage]);
            break;
          }
          default:
            // no-op
        }
      } catch (error) {
        console.error('Error parsing WebSocket message:', error);
      }
    };

    ws.onclose = () => {
      setIsConnected(false);
      setSocket(null);
      setTimeout(() => {
        if (currentPage === 'chat') initWebSocket();
      }, 3000);
    };

    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
      setIsConnected(false);
    };

    setSocket(ws);
  };

  const handleLogin = (e) => {
    if (e) e.preventDefault();
    if (userName.trim()) setCurrentPage('chat');
  };

  const startRecording = async (buttonType) => {
    try {
      await navigator.mediaDevices.getUserMedia({ audio: true });
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      const recognitionInstance = new SpeechRecognition();
      recognitionInstance.continuous = true;
      recognitionInstance.interimResults = true;
      recognitionInstance.lang = 'en-US';

      setIsRecording(buttonType);
      setIsTranscribing(false);
      recordedTranscriptRef.current = '';
      setShouldKeepRecording(true);
      setRecognitionRestartCount(0);

      recognitionInstance.onresult = (event) => {
        let currentSessionTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          if (event.results[i].isFinal) {
            currentSessionTranscript += event.results[i][0].transcript;
          }
        }
        if (currentSessionTranscript.trim()) {
          recordedTranscriptRef.current += ' ' + currentSessionTranscript.trim();
        }
      };

      recognitionInstance.onerror = (event) => {
        console.error('Speech recognition error:', event.error);
        setIsRecording(null);
        setIsTranscribing(false);
        setShouldKeepRecording(false);
        setRecognitionRestartCount(0);
        alert('Speech recognition error: ' + event.error);
      };

      recognitionInstance.onend = () => {
        if (shouldKeepRecording && isRecording && recognitionRestartCount < 10) {
          setRecognitionRestartCount(prev => prev + 1);
          setTimeout(() => {
            if (shouldKeepRecording && isRecording) recognitionInstance.start();
          }, 100);
        }
      };

      setRecognition(recognitionInstance);
      recognitionInstance.start();
    } catch (error) {
      console.error('Error starting speech recognition:', error);
      alert('Please allow microphone access and try again.');
      setIsRecording(null);
      setIsTranscribing(false);
      setShouldKeepRecording(false);
      setRecognitionRestartCount(0);
    }
  };

  const stopRecording = (buttonType) => {
    if (recognition && isRecording) {
      setShouldKeepRecording(false);
      setIsRecording(null);
      try {
        recognition.stop();
      } catch (error) {
        console.log('Error stopping recognition:', error);
      }
      setTimeout(() => {
        const finalText = recordedTranscriptRef.current.trim();
        if (finalText) {
          processTranscribedText(finalText, buttonType);
        } else {
          alert('No speech was detected. Please try again.');
        }
        recordedTranscriptRef.current = '';
      }, 200);
    }
  };

  const processTranscribedText = async (transcribedText, buttonType) => {
    setIsTranscribing(true);
    try {
      const backendResponse = await sendToBackend(transcribedText, buttonType);

      let displayText = transcribedText;
      let punctuatedText = transcribedText;
      let processedResponse = backendResponse;

      if (backendResponse && typeof backendResponse === 'object') {
        if (backendResponse.punctuated_text) {
          punctuatedText = backendResponse.punctuated_text;
          displayText = punctuatedText;
        }
        if (backendResponse.processed_response) {
          processedResponse = backendResponse.processed_response;
        }
      }

      const newMessage = {
        id: Date.now(),
        user: userName,
        text: displayText,
        rawText: transcribedText,
        punctuatedText: punctuatedText,
        response: processedResponse,
        timestamp: new Date().toLocaleTimeString(),
        buttonType: buttonType
      };

      setMessages(prev => [...prev, newMessage]);

      if (socket && isConnected) {
        socket.send(JSON.stringify({ type: 'message', message: newMessage }));
      }

    } catch (error) {
      console.error('Error in processTranscribedText:', error);
      const errorMessage = {
        id: Date.now(),
        user: userName,
        text: transcribedText,
        rawText: transcribedText,
        punctuatedText: transcribedText,
        response: 'Error processing input. Please try again.',
        timestamp: new Date().toLocaleTimeString(),
        buttonType: buttonType
      };

      setMessages(prev => [...prev, errorMessage]);
      if (socket && isConnected) {
        socket.send(JSON.stringify({ type: 'message', message: errorMessage }));
      }
    } finally {
      setIsTranscribing(false);
    }
  };

  const sendToBackend = async (transcribedText, buttonType) => {
    try {
      const host = window.location.hostname;
      let apiUrl;
      if (host === 'muse.momochi.me') {
        apiUrl = 'https://muse-api.momochi.me/process-speech';
      } else if (host === 'localhost' || host === '127.0.0.1') {
        apiUrl = 'http://localhost:5001/process-speech';
      } else {
        apiUrl = `http://${host}:5001/process-speech`;
      }

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: transcribedText,
          buttonType: buttonType,
          environment: 'general conversation',
          user: userName
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`API request failed: ${response.status} - ${errorText}`);
      }

      const data = await response.json();
      if (data.success) return data;
      throw new Error(data.error || 'API processing failed');

    } catch (error) {
      console.error('Backend API error:', error);
      const fallbackResponses = {
        'A': `ESL Rephrasing (API Unreachable): Cannot connect. Your message "${transcribedText}" was received but couldn't be processed.`,
        'B': `Text Simplification (API Unreachable): Cannot reach AI server. Your message "${transcribedText}" needs the AI service.`,
        'C': `Cross-Cultural Enhancement (API Unreachable): Cannot connect to AI processing. Your message "${transcribedText}" would be analyzed if reachable.`
      };
      return fallbackResponses[buttonType] || 'Service temporarily unavailable. Please try again later.';
    }
  };

  // UPDATED: handle clicks; B opens text input instead of recording
  const handleButtonClick = (buttonType) => {
    if (buttonType === 'B') {
      // Toggle the input UI; make sure no recording is active
      if (isRecording) {
        setShouldKeepRecording(false);
        try { recognition?.stop(); } catch {}
        setIsRecording(null);
      }
      setIsTranscribing(false);
      setIsBInputOpen(prev => !prev);
      return;
    }

    // A/C keep the original record/stop behavior
    if (isRecording === buttonType) {
      stopRecording(buttonType);
    } else if (!isRecording && !isTranscribing) {
      startRecording(buttonType);
    }
  };

  const getButtonClass = (buttonType) => {
    let baseClass = 'control-button';
    if (isRecording === buttonType && buttonType !== 'B') {
      return `${baseClass} recording-button`;
    }
    return `${baseClass} button-${buttonType.toLowerCase()}`;
  };

  const getRecordingStatus = () => {
    if (isRecording) {
      return `Recording for Button ${isRecording}... Click the button again to stop.`;
    }
    if (isTranscribing) {
      return 'Processing your input... Please wait.';
    }
    return '';
  };

  // NEW: submit typed text for Button B
  const submitBInput = async () => {
    const text = bInput.trim();
    if (!text) return;
    setIsBInputOpen(false);
    setBInput('');
    await processTranscribedText(text, 'B');
  };

  const handleBKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submitBInput();
    }
  };

  if (currentPage === 'login') {
    return (
      <div className="login-container">
        <div className="login-card">
          <div className="login-header">
            <Users className="login-icon" />
            <h1 className="login-title">MUSE Discussion Room</h1>
            <p className="login-subtitle">Enter your name to join the conversation</p>
          </div>

          <div>
            <div className="form-group">
              <label htmlFor="userName" className="form-label">
                Your Name
              </label>
              <input
                type="text"
                id="userName"
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                className="form-input"
                placeholder="Enter your name..."
                onKeyPress={(e) => e.key === 'Enter' && handleLogin(e)}
              />
            </div>

            <button onClick={handleLogin} className="login-button">
              Join the Discussion
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`chat-container ${isBInputOpen ? 'has-b-input' : ''}`}>
      {/* Header */}
      <div className="chat-header">
        <div className="header-content">
          <h1 className="header-title">MUSE Discussion Room</h1>
          <div className="header-info">
            <div className="connection-status">
              {isConnected ? (
                <div className="connected">
                  <Wifi className="icon-sm" />
                  <span>Connected</span>
                </div>
              ) : (
                <div className="disconnected">
                  <WifiOff className="icon-sm" />
                  <span>Connecting...</span>
                </div>
              )}
            </div>
            <div className="user-info">
              <Users className="icon-sm" />
              <span>Welcome, {userName}</span>
              {onlineUsers.length > 0 && (
                <span className="user-count">({onlineUsers.length} online)</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Chat Container */}
      <div className="chat-main">
        {/* Chatbox */}
        <div ref={chatboxRef} className="chatbox">
          {messages.length === 0 ? (
            <div className="empty-chat">
              <div>
                <Send className="empty-icon" />
                <p>Start the discussion by recording (A or C) or typing with Button B!</p>
                <p style={{ fontSize: '0.875rem', marginTop: '0.5rem', opacity: 0.7 }}>
                  Note: Speech recognition works best in Chrome and Edge browsers
                </p>
              </div>
            </div>
          ) : (
            <div className="messages-container">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`message ${message.isSystemMessage ? 'system-message' : ''} ${message.user === userName ? 'own-message' : 'other-message'}`}
                >
                  {message.isSystemMessage ? (
                    <div className="system-message-content">
                      <span className="system-text">{message.text}</span>
                      <span className="message-timestamp">{message.timestamp}</span>
                    </div>
                  ) : (
                    <>
                      <div className="message-header">
                        <span className="message-user">{message.user}</span>
                        {message.buttonType && (
                          <span className={`button-badge button-badge-${message.buttonType.toLowerCase()}`}>
                            Button {message.buttonType}
                          </span>
                        )}
                        <span className="message-timestamp">{message.timestamp}</span>
                      </div>

                      <div className="user-message">
                        <p className="message-label">{message.user === userName ? 'You said:' : `${message.user} said:`}</p>
                        <p className="message-text">"{message.text}"</p>
                      </div>

                      {message.response && (
                        <div className="message-response">
                          <p className="response-label">MUSE Response:</p>
                          <div className="response-text markdown-body">
                            <ReactMarkdown>
                              {typeof message.response === 'object'
                                ? message.response.processed_response
                                : message.response}
                            </ReactMarkdown>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Fixed Bottom Controls */}
      <div className="bottom-controls">
        <div className="bottom-content">
          {(isRecording || isTranscribing) && (
            <div className={`recording-status ${isTranscribing ? 'processing-status' : ''}`}>
              <div className={`recording-dot ${isTranscribing ? 'processing-dot' : ''}`}></div>
              <span className="recording-text">{getRecordingStatus()}</span>
            </div>
          )}

          {/* Control Buttons */}
          <div className="button-container">
            <button
              onClick={() => handleButtonClick('A')}
              className={getButtonClass('A')}
              disabled={(isRecording && isRecording !== 'A') || isTranscribing || !isConnected}
              title="Record speech for rephrasing"
            >
              <Mic className="icon-sm" />
              Speech Rephrasing
            </button>

            <button
              onClick={() => handleButtonClick('B')}
              className={getButtonClass('B')}
              disabled={isTranscribing || !isConnected}
              title="Type text to simplify"
            >
              <Send className="icon-sm" />
              Text Simplification
            </button>

            <button
              onClick={() => handleButtonClick('C')}
              className={getButtonClass('C')}
              disabled={(isRecording && isRecording !== 'C') || isTranscribing || !isConnected}
              title="Record speech for cross-cultural enhancement"
            >
              <Mic className="icon-sm" />
              Cross-Cultural Enhancement
            </button>
          </div>

          {/* NEW: Inline input for Button B */}
          {isBInputOpen && (
            <div className="b-input-row">
              <textarea
                className="b-input-textarea"
                placeholder="Type your text here for simplification..."
                value={bInput}
                onChange={(e) => setBInput(e.target.value)}
                onKeyDown={handleBKeyDown}
                rows={3}
                autoFocus
              />
              <button
                className="b-input-send"
                onClick={submitBInput}
                disabled={!bInput.trim() || isTranscribing || !isConnected}
              >
                <Send className="icon-sm" />
                Send
              </button>
            </div>
          )}

          {/* Instructions */}
          <div className="instructions">
            <p>
              Click A or C to start/stop recording speech. For B, click once to open the input,
              type your text, then press <strong>Send</strong> or <strong>Enter</strong>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;
