import React, { Suspense, lazy } from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { initializeSupabase } from './lib/supabase.js';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import { ProtectedRoute, PublicOnly } from './components/RouteGuards.jsx';
import './styles/index.css';

const App = lazy(() => import('./App.jsx'));
const AuthPage = lazy(() => import('./pages/AuthPage.jsx'));
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage.jsx'));
function LoadingScreen() { return <div className="app-loading"><span className="loading-leaf">✳</span><p>Growing your space…</p></div>; }

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('GREENMATE startup failed: #root element was not found in index.html.');

async function startApplication() {
  // Wait for the public Supabase settings before AuthProvider and route guards mount.
  await initializeSupabase();
  ReactDOM.createRoot(rootElement).render(
    <React.StrictMode><ErrorBoundary><BrowserRouter><AuthProvider><Suspense fallback={<LoadingScreen/>}><Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<PublicOnly><AuthPage /></PublicOnly>} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/welcome" element={<App />} />
      <Route path="/dashboard/*" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes></Suspense></AuthProvider></BrowserRouter></ErrorBoundary></React.StrictMode>
  );
}

startApplication().catch((error) => {
  console.error('GREENMATE startup error:', error);
  ReactDOM.createRoot(rootElement).render(
    <div role="alert" style={{ padding: 24, fontFamily: 'sans-serif' }}>
      GREENMATE could not start. Refresh the page and check the browser console.
    </div>
  );
});
