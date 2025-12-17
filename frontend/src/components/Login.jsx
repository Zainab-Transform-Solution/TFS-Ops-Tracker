import React, { useState, useEffect, useCallback } from 'react';
import { Lock, User as UserIcon, LogIn, Mail, Shield, AlertCircle } from 'lucide-react';
import db from '../db.js';

const Login = ({ users = [], onLogin }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showForgot, setShowForgot] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotMessage, setForgotMessage] = useState('');
  const [isDemoMode, setIsDemoMode] = useState(true); // Toggle for demo mode

  // Production Flag: Set to false to hide demo buttons
  const SHOW_DEMO_BUTTONS = true; 
  const DEMO_USERS = [
    { username: 'ashfaq', password: '01Dec2025', role: 'ADMIN', name: 'Ashfaq' },
    { username: 'sriman', password: '123', role: 'PROJECT_MANAGER', name: 'Sriman' },
    { username: 'yahya', password: '123', role: 'FINANCE_HR', name: 'Yahya' },
    { username: 'mohsin', password: '123', role: 'AGENT', name: 'Mohsin', designation: 'Asst. Project Manager' },
    { username: 'jimil', password: '123', role: 'AGENT', name: 'Jimil', designation: 'QA' },
    { username: 'bhumin', password: '123', role: 'AGENT', name: 'Bhumin', designation: 'Agent' }
  ];

  // Auto-focus username input on mount
  useEffect(() => {
    const usernameInput = document.querySelector('input[type="text"]');
    if (usernameInput && !showForgot) {
      usernameInput.focus();
    }
  }, [showForgot]);

  const handleLogin = useCallback(async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      // Simulate network delay for better UX
      await new Promise(resolve => setTimeout(resolve, 300));

      const user = users.find(u => 
        u.username.toLowerCase() === username.toLowerCase() && 
        u.password === password
      );
      
      if (user) {
        onLogin(user);
      } else {
        setError('Invalid username or password');
      }
    } catch (err) {
      setError('An error occurred during login. Please try again.');
      console.error('Login error:', err);
    } finally {
      setIsLoading(false);
    }
  }, [username, password, users, onLogin]);

  const handleForgotPasswordSubmit = useCallback(async (e) => {
    e.preventDefault();
    setForgotMessage('');

    try {
      const user = users.find(u => 
        u.email === forgotEmail || 
        u.username.toLowerCase() === forgotEmail.toLowerCase()
      );
      
      if (user) {
        // Create Request
        db.addPasswordRequest({
          id: crypto.randomUUID(),
          userId: user.id,
          username: user.username,
          email: user.email || forgotEmail,
          timestamp: Date.now(),
          status: 'PENDING'
        });
        setForgotMessage('Request sent to Administrator. You will receive a reset link shortly.');
      } else {
        // Show generic message even if user doesn't exist (security best practice)
        setForgotMessage('If this account exists, a request has been sent to the admin.');
      }
      
      // Reset form after delay
      setTimeout(() => {
        setForgotMessage('');
        setShowForgot(false);
        setForgotEmail('');
      }, 5000);
    } catch (err) {
      setForgotMessage('Failed to process request. Please try again.');
      console.error('Forgot password error:', err);
    }
  }, [forgotEmail, users]);

  // Helper to demo credentials
  const fillCredentials = useCallback((username) => {
    const demoUser = DEMO_USERS.find(u => u.username === username);
    if (demoUser) {
      setUsername(demoUser.username);
      setPassword(demoUser.password);
      setError('');
    }
  }, []);

  const handleKeyPress = useCallback((e) => {
    if (e.key === 'Enter' && !showForgot) {
      handleLogin(e);
    }
  }, [handleLogin, showForgot]);

  const toggleForgotPassword = useCallback(() => {
    setShowForgot(prev => !prev);
    setForgotMessage('');
    setForgotEmail('');
  }, []);

  const handleClearForm = useCallback(() => {
    setUsername('');
    setPassword('');
    setError('');
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200/50">
        <div className="bg-gradient-to-r from-blue-700 to-blue-900 p-8 text-center relative overflow-hidden">
          <div className="absolute top-0 right-0 w-24 h-24 bg-white/10 rounded-full -translate-y-12 translate-x-12"></div>
          <div className="absolute bottom-0 left-0 w-16 h-16 bg-white/10 rounded-full translate-y-8 -translate-x-8"></div>
          
          <div className="relative z-10">
            <div className="inline-block p-3 bg-white/20 rounded-full backdrop-blur-sm mb-4">
              <Shield className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-3xl font-bold text-white mb-2">TFS Ops Tracker</h1>
            <p className="text-blue-200/80 text-sm">Secure Operations Management Platform</p>
          </div>
        </div>
        
        <div className="p-8">
          {!showForgot ? (
            <form onSubmit={handleLogin} className="space-y-6">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">
                  Username
                </label>
                <div className="relative group">
                  <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
                  <input 
                    type="text" 
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      setError('');
                    }}
                    onKeyPress={handleKeyPress}
                    className="w-full pl-10 pr-10 py-3 bg-slate-50/70 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all hover:border-slate-300"
                    placeholder="Enter username"
                    disabled={isLoading}
                    autoComplete="username"
                  />
                  {username && (
                    <button
                      type="button"
                      onClick={handleClearForm}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>
              
              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="block text-sm font-semibold text-slate-700">Password</label>
                  <button 
                    type="button" 
                    onClick={toggleForgotPassword}
                    className="text-xs text-blue-600 hover:text-blue-800 font-medium transition-colors"
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="relative group">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
                  <input 
                    type="password" 
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setError('');
                    }}
                    onKeyPress={handleKeyPress}
                    className="w-full pl-10 pr-4 py-3 bg-slate-50/70 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all hover:border-slate-300"
                    placeholder="••••••••"
                    disabled={isLoading}
                    autoComplete="current-password"
                  />
                </div>
              </div>

              {error && (
                <div className="flex items-center gap-2 bg-red-50 text-red-600 p-3 rounded-lg text-sm font-medium border border-red-100 animate-fade-in">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <button 
                type="submit"
                disabled={isLoading || !username || !password}
                className="w-full bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white font-bold py-3 px-4 rounded-lg transition-all duration-300 flex items-center justify-center gap-2 shadow-lg shadow-blue-200 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoading ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                    Signing In...
                  </>
                ) : (
                  <>
                    <LogIn className="w-5 h-5" />
                    Sign In
                  </>
                )}
              </button>

              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => setIsDemoMode(!isDemoMode)}
                  className="text-xs text-slate-400 hover:text-slate-600"
                >
                  {isDemoMode ? 'Hide Demo Users' : 'Show Demo Users'}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleForgotPasswordSubmit} className="space-y-6 animate-fade-in">
              <div className="text-center mb-4">
                <div className="inline-block p-3 bg-blue-50 rounded-full text-blue-600 mb-2">
                  <Mail className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-slate-800">Reset Password</h3>
                <p className="text-sm text-slate-500">
                  Enter your email or username to request a reset link from the administrator.
                </p>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">
                  Email or Username
                </label>
                <input 
                  type="text" 
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50/70 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all hover:border-slate-300"
                  placeholder="user@company.com or username"
                  required
                  autoFocus
                />
              </div>

              {forgotMessage && (
                <div className={`p-3 rounded-lg text-sm text-center font-medium border animate-fade-in ${
                  forgotMessage.includes('Failed') 
                    ? 'bg-red-50 text-red-700 border-red-100'
                    : 'bg-green-50 text-green-700 border-green-100'
                }`}>
                  {forgotMessage}
                </div>
              )}

              <div className="flex gap-2">
                <button 
                  type="button"
                  onClick={toggleForgotPassword}
                  className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold rounded-lg transition-colors"
                  disabled={isLoading}
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  disabled={!forgotEmail || isLoading}
                  className="flex-1 py-3 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white font-bold rounded-lg transition-colors shadow-lg shadow-blue-200 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isLoading ? 'Sending...' : 'Send Request'}
                </button>
              </div>
            </form>
          )}

          {SHOW_DEMO_BUTTONS && !showForgot && isDemoMode && (
            <div className="mt-8 pt-6 border-t border-slate-100">
              <p className="text-xs text-slate-400 text-center mb-4 uppercase font-bold tracking-wider">
                Demo Accounts (Development Mode)
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {DEMO_USERS.map((user) => (
                  <button 
                    key={user.username}
                    type="button"
                    onClick={() => fillCredentials(user.username)}
                    className="text-xs bg-slate-50 hover:bg-slate-100 p-2 rounded text-slate-600 border border-slate-200 hover:border-slate-300 transition-all hover:shadow-sm flex flex-col items-center justify-center h-16"
                    title={`${user.name} - ${user.designation || user.role}`}
                  >
                    <span className="font-medium truncate w-full">{user.name}</span>
                    <span className="text-[10px] text-slate-400 truncate w-full">
                      {user.designation || user.role.replace('_', ' ')}
                    </span>
                  </button>
                ))}
              </div>
              <div className="mt-3 text-center">
                <div className="inline-flex items-center gap-1 text-[10px] text-slate-400 bg-slate-50 px-2 py-1 rounded-full">
                  <AlertCircle className="w-3 h-3" />
                  <span>Development environment only</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Login;