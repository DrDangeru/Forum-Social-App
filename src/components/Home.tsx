import React, { useEffect, useRef, useState } from 'react';
import { Link } from "react-router";
import { useAuth } from '../hooks/useAuth';
import { useProfile } from '../hooks/useProfile';
import { useTopics } from '../hooks/useTopics';
import { api } from '../lib/api';
import WelcomeModal from './WelcomeModal';
import LocalFeed from './LocalFeed';
import AdBanner from './ui/AdBanner';
import { FileText, Layout, Users, User, MapPin, Star, MessageSquare } from 'lucide-react';
import { Button } from './ui/button';
import './Home.css';
import type { RegionalTopicItem, RegionalTopicsSseData } from '../types/clientTypes';

const Home: React.FC = () => {
  const { user } = useAuth();
  const { profile, setCurrentProfile } = useProfile();
  const {
    userTopics,
    userTopicsLoading,
    followedTopics,
    followedTopicsLoading,
    followedTopicsError,
    followedTopicsNextCursor,
    loadMoreFollowedTopics,
    refreshFollowedTopics
  } = useTopics();
  const [showWelcomeModal, setShowWelcomeModal] = useState(false);
  const [showAllFollowedTopics, setShowAllFollowedTopics] = useState(false);

  const [regionalTopics, setRegionalTopics] = useState<RegionalTopicItem[]>([]);
  const [region, setRegion] = useState<string | null>(null);
  const [regionalMessage, setRegionalMessage] = useState<string | null>(null);
  const regionalEventSource = useRef<EventSource | null>(null);
  
  const [userRegion, setUserRegion] = useState<string | null>(null);

  // Check if we should show welcome modal (on login)
  // Pre-fetch region so modal knows whether to show region chooser
  useEffect(() => {
    const hasSeenWelcome = sessionStorage.getItem('hasSeenWelcome');
    if (user && !hasSeenWelcome) {
      api.get<{ region?: string | null }>('/api/regional/activity')
        .then(data => {
          setUserRegion(data.region || null);
          setShowWelcomeModal(true);
          sessionStorage.setItem('hasSeenWelcome', 'true');
        })
        .catch(() => {
          setShowWelcomeModal(true);
          sessionStorage.setItem('hasSeenWelcome', 'true');
        });
    }
  }, [user]);
  
  // Set current profile to the logged-in user's profile
  useEffect(() => {
    if (user?.userId) {
      setCurrentProfile(user.userId);
    }
  }, [user, setCurrentProfile]);

  useEffect(() => {
    if (!user?.userId) return;

    regionalEventSource.current = new EventSource('/api/sse/regional-topics', {
      withCredentials: true
    });

    regionalEventSource.current.addEventListener('regional-topics', (event) => {
      const data: RegionalTopicsSseData = JSON.parse((event as MessageEvent).data);
      setRegionalTopics(data.topics || []);
      setRegion(data.region || null);
      setRegionalMessage(data.message || null);
    });

    regionalEventSource.current.onerror = () => {
      console.error('Regional SSE connection error');
    };

    return () => {
      regionalEventSource.current?.close();
    };
  }, [user?.userId]);
  
  // Rotate through gallery images every 5 seconds
  // Removed - maybe in a display or slideshow mode... maybe
  // when in gallery mode... but not here.
  // Get current gallery image or placeholder
  // const currentImage = profile?.galleryImages?.length 
  //   ? profile.galleryImages[currentImageIndex] 
  //   : null;
  
  return (
    <div className="home__page container">
      <WelcomeModal 
        isOpen={showWelcomeModal} 
        onClose={() => setShowWelcomeModal(false)}
        userName={user?.firstName || user?.username || ''}
        userRegion={userRegion}
      />
      <div className="home__layout">
        {/* Left Sidebar - Local Feed */}
        <div className="home__sidebar">
          <div className="home__local-card neo-brutal-card">
            <div className="home__local-body">
              <h3 className="home__local-title">
                <MapPin size={20} />
                Local Pulse
              </h3>
              <LocalFeed
                regionalTopics={regionalTopics}
                region={region}
                regionalMessage={regionalMessage}
              />
            </div>
          </div>
          <AdBanner placement="sidebar" />
        </div>
        
        {/* Main Content - Followed Topics & Regional News */}
        <div className="home__main">
          <div className="home__header">
            <div>
              <h2 className="home__title">Your Feed</h2>
              <p className="home__subtitle">Fresh updates from your network</p>
            </div>
            <Button size="lg" className="home__new-button">
              <Link to="/topics">Start Topic</Link>
            </Button>
          </div>
          
          {/* Followed Topics Section */}
          <div className="home__feed-card neo-brutal-card">
            <div className="home__feed-header-followed">
              <Star size={24} className="home__feed-icon-followed" />
              <h2 className="home__feed-title">Followed Topics</h2>
            </div>
            <div className="home__feed-body">
              {followedTopicsLoading && followedTopics.length === 0 ? (
                <div className="home__skeleton-list">
                  <div className="home__skeleton-row" />
                  <div className="home__skeleton-row" />
                </div>
              ) : followedTopics.length > 0 ? (
                <div className="home__topic-list">
                  {(showAllFollowedTopics ? followedTopics : followedTopics.slice(0, 5)).map((topic) => (
                    <Link 
                      key={topic.id} 
                      to={`/topics/${topic.id}`}
                      className="home__topic-link"
                    >
                      <div className="home__topic-row">
                        <div className="home__topic-icon-box">
                          <FileText size={20} className="home__icon" />
                        </div>
                        <div className="home__topic-text">
                          <h3 className="home__topic-title">{topic.title}</h3>
                          <p className="home__topic-description">{topic.description}</p>
                        </div>
                        <div className="home__topic-stats">
                          <div className="home__topic-count">
                            <MessageSquare size={12} />
                            <span className="home__topic-count-value">{topic.postCount ?? 0}</span>
                          </div>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="home__empty">
                  <Star size={64} strokeWidth={1.5} className="home__empty-icon" />
                  <p className="home__empty-text">Silence is golden, but following is better.</p>
                  <Button variant="outline" className="home__empty-button">
                    <Link to="/topics">Find Something to Follow</Link>
                  </Button>
                </div>
              )}
              
              {!showAllFollowedTopics && followedTopics.length > 5 && (
                <Button
                  variant="outline"
                  onClick={() => setShowAllFollowedTopics(true)}
                >
                  Show more followed topics
                </Button>
              )}

              {showAllFollowedTopics && followedTopicsNextCursor && (
                <Button
                  variant="outline"
                  onClick={loadMoreFollowedTopics}
                  disabled={followedTopicsLoading}
                >
                  {followedTopicsLoading ? 'Loading...' : 'Load more followed topics'}
                </Button>
              )}

              {followedTopicsError && (
                <div className="home__feed-error">
                  <p className="home__feed-error-text">{followedTopicsError}</p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => (
                      showAllFollowedTopics && followedTopicsNextCursor
                        ? loadMoreFollowedTopics()
                        : refreshFollowedTopics()
                    )}
                    disabled={followedTopicsLoading}
                  >
                    Retry
                  </Button>
                </div>
              )}
            </div>
          </div>

          <AdBanner placement="feed" />

          {/* Regional News Section */}
          <div className="home__feed-card neo-brutal-card">
            <div className="home__feed-header-regional">
              <MapPin size={24} className="home__feed-icon-regional" />
              <h2 className="home__feed-title">Regional Pulse: {region || 'Global'}</h2>
            </div>
            <div className="home__panel-body">
              {regionalMessage ? (
                <div className="home__region-message">
                  {regionalMessage}
                </div>
              ) : regionalTopics.length === 0 ? (
                <div className="home__scanning">
                  <p className="home__scanning-text">Scanning the airwaves...</p>
                </div>
              ) : (
                <div className="home__topic-list">
                  {regionalTopics.map((topic, index) => (
                    <React.Fragment key={topic.id}>
                      <Link
                        to={`/topics/${topic.id}`}
                        className="home__regional-link"
                      >
                        <div className="home__topic-row">
                          <div className="home__topic-text">
                            <div className="home__regional-meta">
                              <span className="home__regional-badge">Trending</span>
                              {topic.creatorUsername && (
                                <span className="home__regional-author">by @{topic.creatorUsername}</span>
                              )}
                            </div>
                            <h3 className="home__regional-title">{topic.title}</h3>
                            <p className="home__regional-description">{topic.description}</p>
                          </div>
                          <div className="home__regional-icon-box">
                            <MessageSquare size={20} className="home__icon" />
                          </div>
                        </div>
                      </Link>
                      {(index + 1) % 4 === 0 && <AdBanner placement="feed" />}
                    </React.Fragment>
                  ))}
                </div>
              )}

              <Link to="/regional" className="home__go-beyond">
                Go beyond your region →
              </Link>
            </div>
          </div>
        </div>

        {/* Right Sidebar - Quick Actions */}
        <div className="home__sidebar">
          <div className="neo-brutal-card">
            <div className="home__quick-header">
              <Layout size={20} />
              <h2 className="home__quick-title">Quick Access</h2>
            </div>
            <div className="home__quick-list">
              <Link to={`/profile/${profile?.userId}`} className="home__quick-link">
                <Button variant="outline" className="home__quick-button-profile">
                  <User size={16} strokeWidth={3} className="home__quick-icon" />
                  My Command Center
                </Button>
              </Link>
              <Link to="/topics" className="home__quick-link">
                <Button variant="outline" className="home__quick-button-topics">
                  <FileText size={16} strokeWidth={3} className="home__quick-icon" />
                  Deep Dives
                </Button>
              </Link>
              <Link to="/friends" className="home__quick-link">
                <Button variant="outline" className="home__quick-button-squad">
                  <Users size={16} strokeWidth={3} className="home__quick-icon" />
                  The Squad
                </Button>
              </Link>
            </div>
          </div>

          <div className="home__stats-card neo-glass-card">
            <h3 className="home__stats-title">Member Since</h3>
            <p className="home__stats-value">2026</p>
            <div className="home__stats-footer">
              <div className="home__stats-row">
                <span>Reputation</span>
                <span className="home__icon">High</span>
              </div>
              <div className="home__stats-track">
                <div className="home__stats-bar" />
              </div>
            </div>
          </div>
        </div>
      </div>
      
      {/* Your Topics Section (kept for managing owned content) */}
      <div className="home__archives">
        <div className="home__archives-header">
          <h2 className="home__archives-title">Your Archives</h2>
          <div className="section-rule" />
          <Button variant="default" className="home__archives-button">
            <Link to="/topics">Archive Topic</Link> 
          </Button>
        </div>
        
        <div className="home__archives-grid">
          {userTopicsLoading ? (
            Array(3).fill(0).map((_, i) => (
              <div key={i} className="home__archive-skeleton neo-brutal-card" />
            ))
          ) : userTopics.length > 0 ? (
            userTopics.map(topic => (
              <div key={topic.id} className="home__archive-card neo-brutal-card">
                <div className="home__panel-body">
                  <Link to={`/topics/${topic.id}`} className="home__archive-link">
                    <div className="home__archive-top">
                      <FileText size={32} strokeWidth={2.5} className="home__icon" />
                      <span className="home__archive-id">Topic ID: {topic.id}</span>
                    </div>
                    <h3 className="home__archive-title">
                      {topic.title}
                    </h3>
                    <p className="home__archive-description">
                      "{topic.description}"
                    </p>
                  </Link>
                </div>
              </div>
            ))
          ) : (
            <div className="home__archives-empty neo-brutal-card">
              <p className="home__archives-empty-title">Empty Archives</p>
              <p className="home__archives-empty-text">Start a legacy today.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Home;
