import React, { useState } from 'react';
import { useNavigate } from 'react-router';
import { MapPin, Users, Star, X, Globe } from 'lucide-react';
import type { WelcomeModalProps } from '../types/clientTypes';

import './WelcomeModal.css';
const WelcomeModal: React.FC<WelcomeModalProps> = ({ isOpen, onClose, userName, userRegion }) => {
  const navigate = useNavigate();
  const [newRegion, setNewRegion] = useState('');
  const [regionSet, setRegionSet] = useState(!!userRegion);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const goTo = (path: string) => {
    onClose();
    navigate(path);
  };

  const handleSetRegion = async () => {
    if (!newRegion.trim()) return;
    try {
      const res = await fetch('/api/regional/set-region', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ region: newRegion.trim() })
      });
      if (res.ok) {
        setRegionSet(true);
        setNewRegion('');
        setError(null);
      } else {
        setError('Failed to set region');
      }
    } catch {
      setError('Failed to set region');
    }
  };

  return (
    <div className="welcome-modal__overlay">
      <div className="welcome-modal__dialog">
        <div className="welcome-modal__header">
          <h2 className="welcome-modal__title">
            Welcome back, {userName}!
          </h2>
          <button
            onClick={onClose}
            className="welcome-modal__close-button"
          >
            <X size={16} />
          </button>
        </div>

        <div className="welcome-modal__body">
          {!regionSet && (
            <div className="welcome-modal__region-box">
              <div className="welcome-modal__region-heading">
                <Globe size={16} className="welcome-modal__region-icon" />
                <p className="welcome-modal__region-title">Set Your Region</p>
              </div>
              <p className="welcome-modal__region-hint">Country code or city (e.g. US, EU, NYC)</p>
              <div className="welcome-modal__region-form">
                <input
                  type="text"
                  value={newRegion}
                  onChange={(e) => setNewRegion(e.target.value.toUpperCase())}
                  placeholder="REGION..."
                  className="welcome-modal__region-input"
                />
                <button
                  onClick={handleSetRegion}
                  disabled={!newRegion.trim()}
                  className="welcome-modal__region-submit"
                >
                  Set
                </button>
              </div>
              {error && <p className="welcome-modal__region-error">{error}</p>}
            </div>
          )}

          <p className="welcome-modal__browse-label">
            Browse:
          </p>

          <button
            onClick={() => goTo('/followed')}
            className="welcome-modal__option-followed"
          >
            <Star size={24} className="welcome-modal__option-icon-followed" />
            <div>
              <h3 className="welcome-modal__option-title">Followed Topics</h3>
              <p className="welcome-modal__option-text">Your subscribed discussions</p>
            </div>
          </button>

          <button
            onClick={() => goTo('/regional')}
            className="welcome-modal__option-regional"
          >
            <MapPin size={24} className="welcome-modal__option-icon-regional" />
            <div>
              <h3 className="welcome-modal__option-title">Regional Feed</h3>
              <p className="welcome-modal__option-text">What's happening in your area</p>
            </div>
          </button>

          <button
            onClick={() => goTo('/friends')}
            className="welcome-modal__option-friends"
          >
            <Users size={24} className="welcome-modal__option-icon-friends" />
            <div>
              <h3 className="welcome-modal__option-title">Friend Updates</h3>
              <p className="welcome-modal__option-text">See what your squad is up to</p>
            </div>
          </button>

          <button
            onClick={onClose}
            className="welcome-modal__dismiss"
          >
            Stay on Home
          </button>
        </div>
      </div>
    </div>
  );
};

export default WelcomeModal;
