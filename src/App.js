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
  const [recordedTranscript, setRecordedTranscript] = useState(''); // Store transcript until user stops
  const [shouldKeepRecording, setShouldKeepRecording] = useState(false); // Flag to control continuous recording
  const [recognitionRestartCount, setRecognitionRestartCount] = useState(0); // Track restarts
  const chatboxRef = useRef(null);

  // Initialize speech recognition
  useEffect(() => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      const recognitionInstance = new SpeechRecognition();
      
      recognitionInstance.continuous = true; // Keep listening until manually stopped
      recognitionInstance.interimResults = true; // Get interim results
      recognitionInstance.lang = 'en-US';
      
      setRecognition(recognitionInstance);
    } else {
      console.warn('Speech recognition not supported in this browser');
    }
  }, []);

  // Initialize WebSocket connection when user joins chat
  useEffect(() => {
    if (currentPage === 'chat' && userName && !socket) {
      initWebSocket();
    }

    return () => {
      if (socket) {
        socket.close();
      }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage, userName]);

  // Auto-scroll chatbox to bottom when new messages arrive
  useEffect(() => {
    if (chatboxRef.current) {
      chatboxRef.current.scrollTop = chatboxRef.current.scrollHeight;
    }
  }, [messages]);

  const getWebSocketURL = () => {
    // Check if we're running locally or on Cloudflare
    const host = window.location.hostname;
    
    if (host === 'muse.momochi.me') {
      // Production - use secure WebSocket subdomain via HTTPS
      return 'wss://muse-ws.momochi.me';
    } else if (host === 'localhost' || host === '127.0.0.1') {
      // Local development
      return 'ws://localhost:8080';
    } else {
      // Local network (IP address)
      return `ws://${host}:8080`;
    }
  };

  const initWebSocket = () => {
    const wsURL = getWebSocketURL();
    console.log('Connecting to WebSocket:', wsURL);
    
    const ws = new WebSocket(wsURL);

    ws.onopen = () => {
      console.log('Connected to WebSocket server');
      setIsConnected(true);
      
      // Send user join message
      ws.send(JSON.stringify({
        type: 'user_join',
        user: userName,
        timestamp: new Date().toISOString()
      }));
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        console.log('Received WebSocket message:', data);

        switch (data.type) {
          case 'message':
            // Add new message from other users
            setMessages(prev => [...prev, data.message]);
            break;
          
          case 'user_list':
            // Update online users list
            setOnlineUsers(data.users);
            break;
          
          case 'user_joined':
            // Show user joined notification
            const joinMessage = {
              id: `join_${Date.now()}`,
              user: 'System',
              text: `${data.user} joined the discussion`,
              isSystemMessage: true,
              timestamp: new Date(data.timestamp).toLocaleTimeString()
            };
            setMessages(prev => [...prev, joinMessage]);
            break;
          
          case 'user_left':
            // Show user left notification
            const leftMessage = {
              id: `left_${Date.now()}`,
              user: 'System',
              text: `${data.user} left the discussion`,
              isSystemMessage: true,
              timestamp: new Date(data.timestamp).toLocaleTimeString()
            };
            setMessages(prev => [...prev, leftMessage]);
            break;

          default:
            console.log('Unknown message type:', data.type);
        }
      } catch (error) {
        console.error('Error parsing WebSocket message:', error);
      }
    };

    ws.onclose = () => {
      console.log('WebSocket connection closed');
      setIsConnected(false);
      setSocket(null);
      
      // Try to reconnect after 3 seconds
      setTimeout(() => {
        if (currentPage === 'chat') {
          console.log('Attempting to reconnect...');
          initWebSocket();
        }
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
    if (userName.trim()) {
      setCurrentPage('chat');
    }
  };

  const startRecording = async (buttonType) => {
    if (!recognition) {
      alert('Speech recognition is not supported in your browser. Please try Chrome or Edge.');
      return;
    }

    try {
      console.log('Starting recording for button:', buttonType);
      setIsRecording(buttonType);
      setIsTranscribing(false);
      setRecordedTranscript(''); // Clear previous transcript
      setShouldKeepRecording(true); // Set flag to keep recording
      setRecognitionRestartCount(0); // Reset restart counter

      recognition.onresult = (event) => {
        let currentSessionTranscript = '';
        
        // Only get the results from the current recognition session
        // Start from the last result index to avoid duplicating previous results
        for (let i = event.resultIndex; i < event.results.length; i++) {
          if (event.results[i].isFinal) {
            currentSessionTranscript += event.results[i][0].transcript;
          }
        }
        
        // console.log('Speech recognition result:', { 
        //   currentSessionTranscript, 
        //   resultIndex: event.resultIndex,
        //   totalResults: event.results.length,
        //   isFinal: event.results[event.results.length - 1]?.isFinal
        // });
        
        // Only add new transcript if we have new final results
        if (currentSessionTranscript.trim()) {
          // console.log('Adding new transcript chunk:', currentSessionTranscript);
          setRecordedTranscript(prev => {
            const newTranscript = prev + ' ' + currentSessionTranscript.trim();
            // console.log('Updated total transcript:', newTranscript);
            return newTranscript.trim();
          });
        }
      };

      recognition.onerror = (event) => {
        console.error('Speech recognition error:', event.error);
        console.error('Error details:', event);
        setIsRecording(null);
        setIsTranscribing(false);
        setRecordedTranscript('');
        setShouldKeepRecording(false);
        setRecognitionRestartCount(0);
        
        let errorMessage = 'Speech recognition error. ';
        switch(event.error) {
          case 'no-speech':
            errorMessage += 'No speech was detected. Please try again and speak more clearly.';
            break;
          case 'audio-capture':
            errorMessage += 'No microphone was found. Please check your microphone settings.';
            break;
          case 'not-allowed':
            errorMessage += 'Microphone permission was denied. Please allow microphone access and refresh the page.';
            break;
          case 'network':
            errorMessage += 'Network error occurred. Please check your internet connection.';
            break;
          default:
            errorMessage += `Error: ${event.error}. Please try again.`;
        }
        alert(errorMessage);
      };

      recognition.onstart = () => {
        console.log('Speech recognition started successfully');
      };

      recognition.onend = () => {
        console.log('Speech recognition ended, shouldKeepRecording:', shouldKeepRecording, 'isRecording:', isRecording);
        
        // Only restart if we should keep recording and we're still in recording mode
        // Also limit the number of restarts to prevent infinite loops
        if (shouldKeepRecording && isRecording && recognitionRestartCount < 10) {
          try {
            console.log('Restarting speech recognition... (restart #' + (recognitionRestartCount + 1) + ')');
            setRecognitionRestartCount(prev => prev + 1);
            
            // Small delay before restarting to avoid issues
            setTimeout(() => {
              if (shouldKeepRecording && isRecording) {
                recognition.start();
              }
            }, 100);
          } catch (error) {
            console.log('Could not restart recognition:', error);
            // If we can't restart, stop recording
            setShouldKeepRecording(false);
            setIsRecording(null);
            setRecognitionRestartCount(0);
          }
        } else if (recognitionRestartCount >= 20) {
          console.log('Maximum restart limit reached, stopping recording');
          setShouldKeepRecording(false);
          setIsRecording(null);
          setRecognitionRestartCount(0);
          alert('Recording session too long. Please try shorter recordings.');
        }
      };

      // Request microphone permission explicitly
      console.log('Requesting microphone permission...');
      await navigator.mediaDevices.getUserMedia({ audio: true });
      console.log('Microphone permission granted');

      console.log('Starting speech recognition...');
      recognition.start();
    } catch (error) {
      console.error('Error starting speech recognition:', error);
      alert('Error starting speech recognition. Please ensure you have granted microphone permission and try again.');
      setIsRecording(null);
      setIsTranscribing(false);
      setShouldKeepRecording(false);
      setRecognitionRestartCount(0);
    }
  };

  const stopRecording = (buttonType) => {
    if (recognition && isRecording) {
      setShouldKeepRecording(false); // Stop the continuous recording flag
      setIsRecording(null);
      
      console.log('Stopping recording, current transcript:', recordedTranscript);
      
      // Stop the recognition
      try {
        recognition.stop();
      } catch (error) {
        console.log('Error stopping recognition:', error);
      }
      
      // Process the recorded transcript after a short delay to ensure recognition has fully stopped
      setTimeout(() => {
        console.log('Processing transcript:', recordedTranscript.trim());
        if (recordedTranscript.trim()) {
          processTranscribedText(recordedTranscript.trim(), buttonType);
        } else {
          console.log('No speech detected - transcript is empty');
          alert('No speech was detected. Please try again.');
        }
        setRecordedTranscript('');
      }, 200);
    }
  };

  const processTranscribedText = async (transcribedText, buttonType) => {
    setIsTranscribing(true);
    
    try {
      const backendResponse = await sendToBackend(transcribedText, buttonType);
      
      // Extract punctuated text from backend response if available
      let displayText = transcribedText; // fallback to original
      let punctuatedText = transcribedText; // fallback to original
      let processedResponse = backendResponse;
      
      console.log('Backend response:', backendResponse); // Debug log
      
      if (backendResponse && typeof backendResponse === 'object') {
        // Check if we have punctuated_text in the response
        if (backendResponse.punctuated_text) {
          punctuatedText = backendResponse.punctuated_text;
          displayText = punctuatedText; // Use punctuated version for display
          console.log('Using punctuated text:', punctuatedText); // Debug log
        }
        
        // Extract the actual response text
        if (backendResponse.processed_response) {
          processedResponse = backendResponse.processed_response;
        }
      }
      
      const newMessage = {
        id: Date.now(),
        user: userName,
        text: displayText, // This will show the punctuated version
        rawText: transcribedText, // Keep original for reference
        punctuatedText: punctuatedText,
        response: processedResponse,
        timestamp: new Date().toLocaleTimeString(),
        buttonType: buttonType
      };
      
      console.log('New message object:', newMessage); // Debug log
      
      setMessages(prev => [...prev, newMessage]);
      
      if (socket && isConnected) {
        socket.send(JSON.stringify({
          type: 'message',
          message: newMessage
        }));
      }
      
    } catch (error) {
      console.error('Error in processTranscribedText:', error);
      
      // Fallback message in case of error
      const errorMessage = {
        id: Date.now(),
        user: userName,
        text: transcribedText,
        rawText: transcribedText,
        punctuatedText: transcribedText,
        response: 'Error processing speech. Please try again.',
        timestamp: new Date().toLocaleTimeString(),
        buttonType: buttonType
      };
      
      setMessages(prev => [...prev, errorMessage]);
      
      if (socket && isConnected) {
        socket.send(JSON.stringify({
          type: 'message',
          message: errorMessage
        }));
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
      
      console.log('Sending request to:', apiUrl); // Debug log
      console.log('Request payload:', { text: transcribedText, buttonType, environment: 'general conversation' }); // Debug log
      
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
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
      console.log('Raw API response:', data); // Debug log
      
      if (data.success) {
        // Return the full data object so we can access punctuated_text
        return data;
      } else {
        throw new Error(data.error || 'API processing failed');
      }
      
    } catch (error) {
      console.error('Backend API error:', error);
      
      const fallbackResponses = {
        'A': `ESL Rephrasing (API Unreachable): Cannot connect to AI server. Your message "${transcribedText}" was received but couldn't be processed.`,
        'B': `Speech Simplification (API Unreachable): Cannot reach the AI server. Your message "${transcribedText}" needs the AI service.`,
        'C': `Cross-Cultural Communication (API Unreachable): Cannot connect to AI processing. Your message "${transcribedText}" would be analyzed if the API was reachable.`
      };
      
      return fallbackResponses[buttonType] || 'Service temporarily unavailable. Please try again later.';
    }
  };

  const handleButtonClick = (buttonType) => {
    if (isRecording === buttonType) {
      // User clicked the same button - stop recording
      stopRecording(buttonType);
    } else if (!isRecording && !isTranscribing) {
      // Start recording
      startRecording(buttonType);
    }
  };

  const getButtonClass = (buttonType) => {
    let baseClass = 'control-button';
    
    if (isRecording === buttonType) {
      return `${baseClass} recording-button`;
    }
    
    return `${baseClass} button-${buttonType.toLowerCase()}`;
  };

  const getRecordingStatus = () => {
    if (isRecording) {
      return `Recording for Button ${isRecording}... Click the button again to stop.`;
    }
    if (isTranscribing) {
      return 'Processing your speech... Please wait.';
    }
    return '';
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
            
            <button
              onClick={handleLogin}
              className="login-button"
            >
              Join the Discussion
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="chat-container">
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
                <p>Start the discussion by recording a message!</p>
                <p style={{fontSize: '0.875rem', marginTop: '0.5rem', opacity: 0.7}}>
                  Note: Speech recognition works best in Chrome and Edge browsers
                </p>
              </div>
            </div>
          ) : (
            <div className="messages-container">
              {messages.map((message) => (
                <div key={message.id} className={`message ${message.isSystemMessage ? 'system-message' : ''} ${message.user === userName ? 'own-message' : 'other-message'}`}>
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
                      
                      {/* User's transcribed speech */}
                      <div className="user-message">
                        <p className="message-label">{message.user === userName ? 'You said:' : `${message.user} said:`}</p>
                        <p className="message-text">"{message.text}"</p>
                      </div>
                      
                      {/* Backend response */}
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
          {/* Recording/Processing Status */}
          {(isRecording || isTranscribing) && (
            <div className={`recording-status ${isTranscribing ? 'processing-status' : ''}`}>
              <div className={`recording-dot ${isTranscribing ? 'processing-dot' : ''}`}></div>
              <span className="recording-text">
                {getRecordingStatus()}
              </span>
            </div>
          )}

          {/* Control Buttons */}
          <div className="button-container">
            <button
              onClick={() => handleButtonClick('A')}
              className={getButtonClass('A')}
              disabled={(isRecording && isRecording !== 'A') || isTranscribing || !isConnected}
            >
              {isRecording === 'A' ? <Mic className="icon-sm" /> : <Mic className="icon-sm" />}
              Speech Rephrasing
            </button>
            
            <button
              onClick={() => handleButtonClick('B')}
              className={getButtonClass('B')}
              disabled={(isRecording && isRecording !== 'B') || isTranscribing || !isConnected}
            >
              {isRecording === 'B' ? <Mic className="icon-sm" /> : <Mic className="icon-sm" />}
              Speech Simplification
            </button>
            
            <button
              onClick={() => handleButtonClick('C')}
              className={getButtonClass('C')}
              disabled={(isRecording && isRecording !== 'C') || isTranscribing || !isConnected}
            >
              {isRecording === 'C' ? <Mic className="icon-sm" /> : <Mic className="icon-sm" />}
              Cross-Cultural Enhancement
            </button>
          </div>

          {/* Instructions */}
          <div className="instructions">
            <p>Click a button to start recording. Speak clearly and click the same button to stop.</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;