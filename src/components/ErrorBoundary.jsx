import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { console.error('GREENMATE application render error:', error, info); }
  render() {
    if (this.state.error) return (
      <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, background: '#f7f8f3', color: '#243d31', fontFamily: 'Arial, sans-serif' }}>
        <section style={{ width: 'min(720px, 100%)', padding: 28, borderRadius: 16, background: '#fff', boxShadow: '0 12px 40px rgba(20,50,35,.12)' }}>
          <h1 style={{ marginTop: 0 }}>GREENMATE AI could not load</h1>
          <p>The page encountered a JavaScript error. This message helps identify the problem instead of showing a blank screen.</p>
          <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', padding: 16, borderRadius: 8, background: '#f4f1ec', color: '#7b2632' }}>{String(this.state.error?.message || this.state.error)}</pre>
          <p>Open Chrome DevTools with F12 and check Console for the full error.</p>
          <button onClick={() => window.location.reload()} style={{ padding: '11px 18px', border: 0, borderRadius: 8, background: '#245b40', color: '#fff', cursor: 'pointer' }}>Reload GREENMATE</button>
        </section>
      </main>
    );
    return this.props.children;
  }
}
