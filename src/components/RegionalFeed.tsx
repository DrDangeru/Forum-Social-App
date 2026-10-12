import React, { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea';
import { Avatar, AvatarImage, AvatarFallback } from './ui/avatar';
import { MapPin, Plus, MessageSquare, Settings, Globe, ShieldAlert, Zap } from 'lucide-react';
import type { RegionalTopic } from '../types/clientTypes';

import './RegionalFeed.css';
const RegionalFeed: React.FC = () => {
  const [topics, setTopics] = useState<RegionalTopic[]>([]);
  const [region, setRegion] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // New topic form
  const [showNewTopic, setShowNewTopic] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [creating, setCreating] = useState(false);
  
  // Region setting
  const [showRegionSetting, setShowRegionSetting] = useState(false);
  const [newRegion, setNewRegion] = useState('');

  useEffect(() => {
    fetchRegionalTopics();
  }, []);

  const fetchRegionalTopics = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/regional/topics', { credentials: 'include' });
      if (response.ok) {
        const data = await response.json();
        setTopics(data.topics || []);
        setRegion(data.region);
        if (!data.region) {
          setShowRegionSetting(true);
        }
      } else {
        setError('Failed to fetch regional topics');
      }
    } catch (err) {
      console.error('Error fetching regional topics:', err);
      setError('Failed to fetch regional topics');
    } finally {
      setLoading(false);
    }
  };

  const handleSetRegion = async () => {
    if (!newRegion.trim()) return;
    
    try {
      const response = await fetch('/api/regional/set-region', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ region: newRegion.trim() })
      });

      if (response.ok) {
        const data = await response.json();
        setRegion(data.region);
        setShowRegionSetting(false);
        setNewRegion('');
        fetchRegionalTopics();
      } else {
        setError('Failed to set region');
      }
    } catch (err) {
      setError('Failed to set region');
    }
  };

  const handleCreateTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newDescription.trim()) return;

    setCreating(true);
    try {
      const response = await fetch('/api/regional/topics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          title: newTitle.trim(),
          description: newDescription.trim()
        })
      });

      if (response.ok) {
        const data = await response.json();
        setTopics(prev => [data.topic, ...prev]);
        setNewTitle('');
        setNewDescription('');
        setShowNewTopic(false);
      } else {
        const data = await response.json();
        setError(data.error || 'Failed to create topic');
      }
    } catch (err) {
      setError('Failed to create topic');
    } finally {
      setCreating(false);
    }
  };

  if (loading) {
    return (
      <div className="regional-feed__loading container">
        <div className="loading-state__spinner loading-state__spinner--blue" />
        <p className="loading-state__text">Scanning Frequencies...</p>
      </div>
    );
  }

  return (
    <div className="regional-feed__page container">
      <div className="page-header">
        <div className="corner-accent corner-accent--blue" />
        <div className="page-header__text">
          <div className="regional-feed__title-row">
            <MapPin size={40} strokeWidth={3} className="regional-feed__accent-icon" />
            <h1 className="regional-feed__title">Regional Feed</h1>
          </div>
          {region ? (
            <div className="regional-feed__sector-badge">
              <Globe size={12} />
              Sector: {region}
            </div>
          ) : (
            <p className="regional-feed__subtitle">Accessing localized intelligence streams</p>
          )}
        </div>
        <div className="regional-feed__header-actions">
          <Button
            variant="outline"
            size="lg"
            onClick={() => setShowRegionSetting(!showRegionSetting)}
            className="regional-feed__relocate-button"
          >
            <Settings size={16} strokeWidth={3} className="regional-feed__button-icon" />
            Relocate
          </Button>
          {region && (
            <Button 
              onClick={() => setShowNewTopic(!showNewTopic)}
              size="lg"
              className="regional-feed__new-button"
            >
              <Plus size={16} strokeWidth={3} className="regional-feed__button-icon" />
              New Intel
            </Button>
          )}
        </div>
      </div>

      {error && (
        <div className="regional-feed__error neo-brutal-card">
          <div className="regional-feed__row">
            <ShieldAlert size={20} className="regional-feed__error-icon" />
            <span className="regional-feed__error-text">BREACH: {error}</span>
          </div>
          <button onClick={() => setError(null)} className="regional-feed__error-close">×</button>
        </div>
      )}

      {/* Region Setting */}
      {showRegionSetting && (
        <div className="regional-feed__sector-card neo-brutal-card">
          <div className="regional-feed__sector-header">
            <h2 className="regional-feed__section-title">Set Operational Sector</h2>
          </div>
          <div className="regional-feed__section-body">
            <p className="regional-feed__sector-hint">
              IDENTIFY YOUR GRID COORDINATES (COUNTRY CODE, CITY, OR HUB NAME)
            </p>
            <div className="regional-feed__sector-form">
              <Input
                value={newRegion}
                onChange={(e) => setNewRegion(e.target.value)}
                placeholder="E.G. US, NYC, LONDON_UNDERGROUND"
                className="regional-feed__sector-input"
              />
              <Button onClick={handleSetRegion} disabled={!newRegion.trim()} className="regional-feed__sector-submit">
                Lock Coordinates
              </Button>
              {region && (
                <Button variant="ghost" onClick={() => setShowRegionSetting(false)} className="regional-feed__sector-cancel">
                  Abort
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* New Topic Form */}
      {showNewTopic && region && (
        <div className="regional-feed__form-card neo-brutal-card">
          <div className="regional-feed__form-header">
            <h2 className="regional-feed__section-title">Broadcast New Regional Intel: {region}</h2>
          </div>
          <div className="regional-feed__section-body">
            <form onSubmit={handleCreateTopic} className="regional-feed__form">
              <div className="regional-feed__field">
                <Label htmlFor="title" className="form-label">Intel Subject</Label>
                <Input
                  id="title"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="WHAT'S THE SITUATION?"
                  required
                  className="regional-feed__subject-input"
                />
              </div>
              <div className="regional-feed__field">
                <Label htmlFor="description" className="form-label">Operational Briefing</Label>
                <Textarea
                  id="description"
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="PROVIDE ALL NECESSARY DETAILS..."
                  rows={4}
                  required
                  className="regional-feed__briefing-input"
                />
              </div>
              <div className="regional-feed__form-actions">
                <Button type="submit" disabled={creating} className="regional-feed__submit-button">
                  {creating ? 'TRANSMITTING...' : 'POST INTEL'}
                </Button>
                <Button type="button" variant="ghost" onClick={() => setShowNewTopic(false)} className="regional-feed__cancel-button">
                  CANCEL_OP
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Topics List */}
      {!region ? (
        <div className="regional-feed__empty neo-brutal-card">
          <MapPin size={80} strokeWidth={1} className="empty-state__icon" />
          <div>
            <p className="empty-state__title">Sector Unidentified</p>
            <p className="empty-state__text">Initialize your coordinates to access the local frequency.</p>
          </div>
          <Button onClick={() => setShowRegionSetting(true)} className="dark-button">
            Identify Sector
          </Button>
        </div>
      ) : topics.length === 0 ? (
        <div className="regional-feed__empty neo-brutal-card">
          <MessageSquare size={80} strokeWidth={1} className="empty-state__icon" />
          <div>
            <p className="empty-state__title">Static Airwaves</p>
            <p className="empty-state__text">No regional intel detected for {region}.</p>
          </div>
          <Button onClick={() => setShowNewTopic(true)} className="regional-feed__empty-button-post">
            Broadcast First Signal
          </Button>
        </div>
      ) : (
        <div className="regional-feed__feed">
          <div className="regional-feed__feed-header">
            <h2 className="regional-feed__feed-title">Latest Intel</h2>
            <div className="section-rule" />
          </div>
          {topics.map((topic) => (
            <div key={topic.id} className="regional-feed__topic-card neo-brutal-card">
              <Link to={`/topics/${topic.id}`} className="regional-feed__topic-link">
                <div className="regional-feed__topic-layout">
                  <div className="regional-feed__topic-side">
                    <div className="regional-feed__avatar-frame">
                      <Avatar className="regional-feed__avatar">
                        <AvatarImage src={topic.creatorAvatarUrl || undefined} />
                        <AvatarFallback className="regional-feed__avatar-fallback">
                          {topic.creatorUsername?.[0]?.toUpperCase() || '?'}
                        </AvatarFallback>
                      </Avatar>
                    </div>
                    <span className="regional-feed__side-username">
                      @{topic.creatorUsername}
                    </span>
                  </div>
                  
                  <div className="regional-feed__topic-main">
                    <div className="regional-feed__topic-info">
                      <div className="regional-feed__row">
                        <div className="regional-feed__topic-badge">REGIONAL_INTEL</div>
                        {topic.lastPostAt && (
                          <span className="regional-feed__topic-signal">
                            SIGNAL_DETECTED: {new Date(topic.lastPostAt).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                      <h3 className="regional-feed__topic-title">
                        {topic.title}
                      </h3>
                      <p className="regional-feed__topic-description">
                        "{topic.description}"
                      </p>
                    </div>

                    <div className="regional-feed__topic-stats">
                      <div className="regional-feed__stat">
                        <MessageSquare size={20} strokeWidth={2.5} />
                        <span className="regional-feed__stat-count">{topic.postCount || 0} LOGS</span>
                      </div>
                      <div className="regional-feed__stat">
                        <MapPin size={20} strokeWidth={2.5} className="regional-feed__accent-icon" />
                        <span className="regional-feed__stat-region">{topic.region}</span>
                      </div>
                      <div className="regional-feed__topic-cta">
                        Access Feed <Zap size={16} className="regional-feed__topic-cta-icon" />
                      </div>
                    </div>
                  </div>
                </div>
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default RegionalFeed;
