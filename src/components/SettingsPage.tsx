import React, { useEffect, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { Button } from './ui/button';
import type { LoginHistory, IpRestrictionSettings } from '../types/clientTypes';
import { 
  Shield, 
  History, 
  Lock, 
  Unlock, 
  Smartphone, 
  Monitor, 
  AlertTriangle,
  ArrowLeft,
  Settings as SettingsIcon,
  Zap,
  Globe
} from 'lucide-react';
import { useNavigate } from 'react-router';

import './SettingsPage.css';
const SettingsPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loginHistory, setLoginHistory] = useState<LoginHistory[]>([]);
  const [ipSettings, setIpSettings] = useState<IpRestrictionSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    if (user) {
      fetchData();
    }
  }, [user]);

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [historyRes, settingsRes] = await Promise.all([
        fetch('/api/settings/login-history', { credentials: 'include' }),
        fetch('/api/settings/ip-restriction', { credentials: 'include' })
      ]);

      if (!historyRes.ok || !settingsRes.ok) {
        throw new Error('Failed to fetch settings');
      }

      const historyData = await historyRes.json();
      const settingsData = await settingsRes.json();

      setLoginHistory(historyData.history || []);
      setIpSettings(settingsData);
    } catch (err) {
      setError('Failed to load settings');
      console.error('Error fetching settings:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleIpRestriction = async () => {
    if (!ipSettings) return;
    
    setActionLoading(true);
    setError(null);
    
    try {
      const endpoint = ipSettings.ipRestricted 
        ? '/api/settings/ip-restriction/disable'
        : '/api/settings/ip-restriction/enable';
      
      const response = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include'
      });

      if (!response.ok) {
        throw new Error('Failed to update IP restriction');
      }

      const data = await response.json();
      setIpSettings({
        ...ipSettings,
        ipRestricted: data.ipRestricted,
        allowedIp: data.allowedIp
      });
    } catch (err) {
      setError('Failed to update IP restriction');
      console.error('Error updating IP restriction:', err);
    } finally {
      setActionLoading(false);
    }
  };

  const parseUserAgent = (ua: string | null) => {
    if (!ua) return { name: 'Unknown device', icon: Monitor };
    if (ua.includes('Windows') || ua.includes('Mac') || ua.includes('Linux')) 
      return { name: ua.includes('Windows') ? 'Windows' : ua.includes('Mac') ? 'macOS' : 'Linux', icon: Monitor };
    if (ua.includes('Android') || ua.includes('iPhone') || ua.includes('iPad')) 
      return { name: ua.includes('Android') ? 'Android' : 'iOS', icon: Smartphone };
    return { name: 'Unknown device', icon: Monitor };
  };

  if (!user) {
    return (
      <div className="error-state">
        <div className="settings-page__denied-card neo-brutal-card">
          <Lock size={64} className="settings-page__denied-icon" />
          <h2 className="settings-page__denied-title">Authentication Required</h2>
          <p className="settings-page__denied-text">Access to security parameters requires a valid session.</p>
          <Button onClick={() => navigate('/login')} className="settings-page__denied-button">
            Authenticate
          </Button>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="loading-state">
        <div className="loading-state__spinner loading-state__spinner--yellow" />
        <p className="loading-state__text">Accessing Core Security...</p>
      </div>
    );
  }

  return (
    <div className="settings-page__page container">
      <div className="settings-page__back">
        <Button 
          variant="outline" 
          onClick={() => navigate(-1)}
          className="settings-page__back-button"
        >
          <ArrowLeft size={16} strokeWidth={3} />
          HQ Overview
        </Button>
      </div>

      <div className="page-header">
        <div className="corner-accent corner-accent--purple" />
        <div className="page-header__text">
          <h1 className="settings-page__title">
            <SettingsIcon size={40} strokeWidth={3} />
            Config
          </h1>
          <p className="settings-page__subtitle">Security protocols and session management</p>
        </div>
      </div>

      {error && (
        <div className="settings-page__error">
          <AlertTriangle size={20} />
          PROTOCOL_ERROR: {error}
        </div>
      )}

      <div className="settings-page__layout">
        {/* IP Security Section */}
        <div className="settings-page__security">
          <div className="settings-page__security-card neo-brutal-card">
            <div className="settings-page__security-header">
              <h2 className="settings-page__section-title">Security Grid</h2>
              <Shield size={24} strokeWidth={3} />
            </div>
            <div className="settings-page__security-body">
              <div className="settings-page__ip-grid">
                <div className="settings-page__ip-box">
                  <span className="settings-page__ip-label">Current IP</span>
                  <div className="settings-page__inline-group">
                    <Globe size={16} className="settings-page__ip-icon-current" />
                    <span className="settings-page__ip-value">{ipSettings?.currentIp || 'DETECTING...'}</span>
                  </div>
                </div>
                {ipSettings?.ipRestricted && (
                  <div className="settings-page__ip-box-allowed">
                    <span className="settings-page__ip-label">Whitelisted IP</span>
                    <div className="settings-page__inline-group">
                      <Lock size={16} className="settings-page__ip-icon-allowed" />
                      <span className="settings-page__ip-value">{ipSettings.allowedIp}</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="settings-page__lock-card neo-glass-card">
                <div className="settings-page__lock-info">
                  <div className="settings-page__lock-title-row">
                    {ipSettings?.ipRestricted ? <Lock size={20} strokeWidth={3} className="settings-page__lock-icon" /> : <Unlock size={20} strokeWidth={3} className="settings-page__ip-icon-allowed" />}
                    <h3 className="settings-page__lock-title">Location Lock</h3>
                  </div>
                  <p className="settings-page__lock-text">
                    {ipSettings?.ipRestricted 
                      ? 'ACESS RESTRICTED: Authentication is only permitted from your whitelisted coordinate.'
                      : 'ACESS OPEN: Authentication is permitted from any grid coordinate. Security level: Standard.'}
                  </p>
                </div>
                <Button
                  onClick={handleToggleIpRestriction}
                  disabled={actionLoading}
                  className={`settings-page__lock-button ${ipSettings?.ipRestricted
                    ? 'settings-page__lock-button-disable'
                    : 'settings-page__lock-button-enable'}`}
                >
                  {actionLoading 
                    ? 'PROCESSING...' 
                    : ipSettings?.ipRestricted 
                      ? 'DEACTIVATE LOCK' 
                      : 'ACTIVATE LOCK'}
                </Button>
              </div>

              {ipSettings?.ipRestricted && (
                <div className="settings-page__warning">
                  <AlertTriangle size={24} className="settings-page__warning-icon" />
                  <p className="settings-page__warning-text">
                    CRITICAL: If your network coordinate changes, you will lose access to this terminal. 
                    Ensure your connection point is static before proceeding.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Login History Section */}
        <div className="settings-page__history">
          <div className="settings-page__history-card neo-brutal-card">
            <div className="settings-page__history-header">
              <h2 className="settings-page__section-title">Access Log</h2>
              <History size={24} strokeWidth={3} />
            </div>
            <div className="settings-page__history-body">
              <div className="settings-page__history-list">
                <div className="settings-page__history-top">
                  <span className="settings-page__history-label">Recent Activity</span>
                  <span className="settings-page__history-count">Last 20 Logins</span>
                </div>

                {loginHistory.length === 0 ? (
                  <div className="settings-page__history-empty">
                    <p className="settings-page__history-empty-text">No log data found.</p>
                  </div>
                ) : (
                  <div className="settings-page__entries">
                    {loginHistory.map((entry) => {
                      const device = parseUserAgent(entry.userAgent);
                      const isCurrent = ipSettings?.currentIp === entry.ipAddress;
                      return (
                        <div key={entry.id} className={`settings-page__entry neo-brutal-card ${isCurrent ? "settings-page__entry-current" : "settings-page__entry-past"}`}>
                          <div className="settings-page__entry-device">
                            <div className={`settings-page__entry-icon-box ${isCurrent ? "settings-page__entry-icon-current" : "settings-page__entry-icon-past"}`}>
                              <device.icon className="settings-page__entry-icon" />
                            </div>
                            <div className="settings-page__entry-info">
                              <div className="settings-page__inline-group">
                                <span className="settings-page__entry-name">{device.name} Terminal</span>
                                {isCurrent && <span className="settings-page__entry-badge">Active</span>}
                              </div>
                              <p className="settings-page__entry-ip">{entry.ipAddress}</p>
                            </div>
                          </div>
                          <div className="settings-page__entry-time">
                            <p className="settings-page__entry-time-label">TIMESTAMP</p>
                            <p className="settings-page__entry-date">{new Date(entry.createdAt).toLocaleDateString()}</p>
                            <p className="settings-page__entry-clock">{new Date(entry.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
            <div className="settings-page__footer">
              <span className="settings-page__footer-text">System Monitoring Active</span>
              <Zap size={12} className="settings-page__footer-icon" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SettingsPage;
