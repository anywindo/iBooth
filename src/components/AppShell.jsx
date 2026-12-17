import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation, useNavigationType } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useStore } from '../core/useStore';
import { Sun, Moon, RefreshCcw, ChevronLeft, ChevronRight } from 'lucide-react';
import defaultLogo from '../assets/ibootlogo-cb.png';
import whiteLogo from '../assets/ibootlogo-cw.png';
import iconLogo from '../assets/favicon.png';
import { isElectron } from '../core/platform.js';
import Dialog from './Dialog.jsx';
import { Button } from './Button.jsx';

let furthestHistoryIndex = null;

export function AppShell({ title, subtitle, actions, menu, statusBar, statusBarRight, statusLabel = 'Clear', children, showBackButton = false, onBack, onLogoClick, onNavigateAttempt, hideAuthButton = false, hideAppearance = false }) {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const navigationType = useNavigationType();
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showSyncDialog, setShowSyncDialog] = useState(false);
  const currentHistoryIndex = window.history.state?.idx ?? 0;
  const menuRef = useRef(null);

  if (furthestHistoryIndex === null || navigationType !== 'POP') {
    // New navigation replaces the forward stack; POP moves within the existing
    // stack, so keep its furthest known index when going Back or Forward.
    furthestHistoryIndex = currentHistoryIndex;
  }

  const theme = useStore((store) => store.theme);
  const setTheme = useStore((store) => store.setTheme);
  const historyIndex = window.history.state?.idx ?? 0;

  if (furthestHistoryIndex === null || navigationType !== 'POP') {
    furthestHistoryIndex = historyIndex;
  } else {
    furthestHistoryIndex = Math.max(furthestHistoryIndex, historyIndex);
  }

  const canNavigateForward = historyIndex < furthestHistoryIndex;

  useEffect(() => {
    function handleClickOutside(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setShowProfileMenu(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate('/', { replace: true });
  };

  const canGoForward = currentHistoryIndex < furthestHistoryIndex;

  const attemptNavigation = (action) => {
    if (onNavigateAttempt) {
      onNavigateAttempt(action);
    } else {
      action();
    }
  };

  return (
    <div className="app-shell">
      <header className="topbar" style={{ paddingLeft: isElectron() ? '72px' : undefined, WebkitAppRegion: isElectron() ? 'drag' : 'auto' }}>
        <div className="brand" style={{ WebkitAppRegion: 'no-drag', borderRight: isElectron() ? 'none' : undefined, width: isElectron() ? 'auto' : undefined, paddingRight: isElectron() ? '16px' : undefined }}>
          <button
            type="button"
            onClick={() => { if (onLogoClick) onLogoClick(); else attemptNavigation(() => navigate('/')); }}
            aria-label="Go to homepage"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '11px',
              padding: 0,
              border: 'none',
              background: 'transparent',
              boxShadow: 'none',
              minHeight: 'auto',
              color: 'inherit',
            }}
          >
            <img src={iconLogo} alt="iBooth Icon" style={{ width: '30px', height: '30px', borderRadius: '8px', objectFit: 'contain' }} />
            <img src={theme === 'dark' ? whiteLogo : defaultLogo} alt="iBooth Branding" style={{ width: 'auto', height: '24px', objectFit: 'contain' }} />
          </button>
          {isElectron() && (
            <div style={{ display: 'flex', gap: '4px', marginLeft: '12px', WebkitAppRegion: 'no-drag' }}>
              <button 
                onClick={() => { if (onBack) onBack(); else if (location.pathname !== '/') attemptNavigation(() => navigate(-1)); }} 
                aria-label="Go back"
                title="Back"
                style={{ background: 'transparent', border: 'none', width: '40px', height: '40px', minHeight: '40px', padding: 0, borderRadius: '10px', cursor: location.pathname === '/' ? 'default' : 'pointer', color: 'var(--ink)', opacity: location.pathname === '/' ? 0.3 : 1, display: 'flex', alignItems: 'center', justifyContent: 'center', touchAction: 'manipulation' }}
              >
                <ChevronLeft size={22} />
              </button>
              <button 
                type="button"
                onClick={() => { if (canNavigateForward) attemptNavigation(() => navigate(1)); }}
                disabled={!canNavigateForward}
                aria-label="Go forward"
                title="Forward"
                style={{ background: 'transparent', border: 'none', width: '40px', height: '40px', minHeight: '40px', padding: 0, borderRadius: '10px', cursor: canNavigateForward ? 'pointer' : 'default', color: 'var(--ink)', opacity: canNavigateForward ? 1 : 0.3, display: 'flex', alignItems: 'center', justifyContent: 'center', touchAction: 'manipulation' }}
              >
                <ChevronRight size={22} />
              </button>
            </div>
          )}
          {isElectron() && menu && (
            <div style={{ display: 'flex', marginLeft: '16px', WebkitAppRegion: 'no-drag' }}>
              {menu}
            </div>
          )}
        </div>
        <div className="menu-bar" style={{ display: 'flex', alignItems: 'center', gap: '16px', flex: 1 }}>
          {subtitle && <span style={{ fontSize: '15px', fontWeight: 800 }}>{subtitle}</span>}
          {!isElectron() && (
            <div style={{ WebkitAppRegion: 'no-drag' }}>
              {menu}
            </div>
          )}
        </div>
        <div className="toolbar-group" style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: '8px', WebkitAppRegion: 'no-drag' }}>
          {actions}
          {!hideAuthButton && (
            <div style={{ position: 'relative' }} ref={menuRef}>
              <button 
                onClick={() => {
                  if (user) {
                    setShowProfileMenu(!showProfileMenu);
                  } else {
                    attemptNavigation(() => navigate('/auth'));
                  }
                }} 
                className="auth-button"
              >
                {user ? user.name || 'Account' : 'Login'}
              </button>
              {user && showProfileMenu && (
                <div className="menu-dropdown-content" style={{ position: 'absolute', top: '100%', right: 0, left: 'auto', marginTop: '8px' }}>
                  {user.id !== 'local' ? (
                    <>
                      <button 
                        className="menu-dropdown-item"
                        onClick={() => { setShowProfileMenu(false); attemptNavigation(() => navigate('/profile')); }}
                      >
                        Profile
                      </button>
                      {isElectron() && (
                        <button 
                          className="menu-dropdown-item"
                          onClick={() => { setShowProfileMenu(false); attemptNavigation(() => navigate('/profile?tab=printer')); }}
                        >
                          Printer Settings
                        </button>
                      )}
                      <button 
                        className="menu-dropdown-item"
                        style={{ color: '#ff4d4f' }}
                        onClick={() => { setShowProfileMenu(false); attemptNavigation(() => handleLogout()); }}
                      >
                        Log Out
                      </button>
                    </>
                  ) : (
                    <>
                      {isElectron() && (
                        <button 
                          className="menu-dropdown-item"
                          onClick={() => { setShowProfileMenu(false); attemptNavigation(() => navigate('/profile?tab=printer')); }}
                        >
                          Printer Settings
                        </button>
                      )}
                      <button 
                        className="menu-dropdown-item"
                        onClick={() => { setShowProfileMenu(false); attemptNavigation(() => navigate('/auth')); }}
                      >
                        Login to Cloud
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
          {!hideAppearance && (
            <button 
              className="menu-dropdown-button icon" 
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              style={{ 
                minHeight: '40px', 
                width: '40px', 
                height: '40px',
                padding: 0, 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'center',
                border: 'none',
                borderRadius: '10px',
                background: 'transparent',
                boxShadow: 'none',
                touchAction: 'manipulation'
              }}
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          )}
        </div>
      </header>
      {children}
    </div>
  );
}
