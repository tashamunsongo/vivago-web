'use client';
import { useEffect, useState } from 'react';

export default function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => setDark(document.documentElement.dataset.theme === 'dark'), []);

  function flip() {
    const next = dark ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('vivago-theme', next); } catch (e) {}
    setDark(!dark);
  }

  return (
    <button type="button" onClick={flip} role="switch" aria-checked={dark} aria-label="Dark mode"
      style={{ display: 'flex', alignItems: 'center', gap: 14, width: '100%', background: 'none', border: 'none', borderTop: '1px solid var(--pf-line)', color: 'var(--pf-text)', padding: '10px 0', textAlign: 'left', boxShadow: 'none' }}>
      <span style={{ fontSize: '1.3rem', width: 22, textAlign: 'center' }}>{dark ? '🌙' : '☀️'}</span>
      <span style={{ flex: 1 }}>
        <strong style={{ display: 'block' }}>Appearance</strong>
        <span style={{ color: 'var(--pf-muted)', fontSize: '0.92rem' }}>{dark ? 'Dark mode' : 'Light mode'}</span>
      </span>
      <span style={{ width: 46, height: 26, borderRadius: 999, background: dark ? '#ff8a3d' : '#9a9aa6', position: 'relative', transition: 'background 0.2s' }}>
        <span style={{ position: 'absolute', top: 3, left: dark ? 23 : 3, width: 20, height: 20, borderRadius: '50%', background: '#fff', transition: 'left 0.2s' }} />
      </span>
    </button>
  );
}
