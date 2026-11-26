'use client';
import { useEffect, useState } from 'react';

const DISMISS_KEY = 'vivago-install-dismissed';
const HIDE_DAYS = 14;

function dismissedRecently() {
  try {
    const t = Number(localStorage.getItem(DISMISS_KEY) || 0);
    return Date.now() - t < HIDE_DAYS * 86400000;
  } catch {
    return false;
  }
}

// Registers the service worker on the live site and offers to install VivaGo on the home screen.
export default function PwaSetup() {
  const [promptEvent, setPromptEvent] = useState(null);
  const [showIos, setShowIos] = useState(false);

  useEffect(() => {
    // Only on the live (production) site, so local development is never cached.
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }

    const standalone =
      window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    if (standalone || dismissedRecently()) return;

    const onPrompt = (e) => {
      e.preventDefault();
      setPromptEvent(e);
    };
    const onInstalled = () => setPromptEvent(null);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);

    // iPhones and iPads have no install button for websites, so show the steps instead.
    const ua = window.navigator.userAgent;
    const isIos = /iphone|ipad|ipod/i.test(ua);
    const isSafari = /safari/i.test(ua) && !/crios|fxios|edgios/i.test(ua);
    if (isIos && isSafari) setShowIos(true);

    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  function dismiss() {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {}
    setPromptEvent(null);
    setShowIos(false);
  }

  async function install() {
    if (!promptEvent) return;
    promptEvent.prompt();
    await promptEvent.userChoice;
    setPromptEvent(null);
  }

  if (!promptEvent && !showIos) return null;

  return (
    <div className="install-banner" role="dialog" aria-label="Install VivaGo">
      <img src="/icons/icon-192.png" alt="" width="40" height="40" className="install-icon" />
      <div className="install-text">
        <strong>Install VivaGo</strong>
        <div>
          <small>
            {promptEvent
              ? 'Add it to your home screen for faster ordering.'
              : 'Tap the Share button, then "Add to Home Screen".'}
          </small>
        </div>
      </div>
      {promptEvent && <button onClick={install}>Install</button>}
      <button className="btn-ghost" onClick={dismiss}>{promptEvent ? 'Not now' : 'Got it'}</button>
    </div>
  );
}
