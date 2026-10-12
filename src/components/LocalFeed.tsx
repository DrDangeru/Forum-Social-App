import React, { useEffect, useState, useRef } from 'react';
import { Link } from 'react-router';
import { MapPin, Star, MessageSquare, TrendingUp } from 'lucide-react';
import type {
  RegionalTopicItem,
  FollowedTopicItem,
  RegionalTopicsSseData,
  FollowedTopicsSseData
} from '../types/clientTypes';

import './LocalFeed.css';
const LocalFeed: React.FC = () => {
  const [regionalTopics, setRegionalTopics] = useState<RegionalTopicItem[]>([]);
  const [followedTopics, setFollowedTopics] = useState<FollowedTopicItem[]>([]);
  const [region, setRegion] = useState<string | null>(null);
  const [regionalMessage, setRegionalMessage] = useState<string | null>(null);
  
  const regionalEventSource = useRef<EventSource | null>(null);
  const followedEventSource = useRef<EventSource | null>(null);

  useEffect(() => {
    // Connect to regional topics SSE
    regionalEventSource.current = new EventSource('/api/sse/regional-topics', {
      withCredentials: true
    });

    regionalEventSource.current.addEventListener('regional-topics', (event) => {
      const data: RegionalTopicsSseData = JSON.parse(event.data);
      setRegionalTopics(data.topics);
      setRegion(data.region);
      setRegionalMessage(data.message || null);
    });

    regionalEventSource.current.onerror = () => {
      console.error('Regional SSE connection error');
    };

    // Connect to followed topics SSE
    followedEventSource.current = new EventSource('/api/sse/followed-topics', {
      withCredentials: true
    });

    followedEventSource.current.addEventListener('followed-topics', (event) => {
      const data: FollowedTopicsSseData = JSON.parse(event.data);
      setFollowedTopics(data.topics);
    });

    followedEventSource.current.onerror = () => {
      console.error('Followed SSE connection error');
    };

    // Cleanup on unmount
    return () => {
      regionalEventSource.current?.close();
      followedEventSource.current?.close();
    };
  }, []);

  return (
    <div className="local-feed__root">
      {/* Regional Top Topics - Neo Glass */}
      <div className="local-feed__card neo-glass-card">
        <div className="local-feed__header-regional">
          <MapPin size={16} className="local-feed__header-icon-regional" />
          <h2 className="local-feed__header-title">Local Pulse: {region || 'Global'}</h2>
        </div>
        <div className="local-feed__body">
          {regionalMessage ? (
            <p className="local-feed__region-message">{regionalMessage}</p>
          ) : regionalTopics.length === 0 ? (
            <p className="local-feed__scanning">Scanning frequencies...</p>
          ) : (
            <ul className="local-feed__list">
              {regionalTopics.map((topic, index) => (
                <li key={topic.id} className="local-feed__entry">
                  <Link 
                    to={`/topics/${topic.id}`}
                    className="local-feed__entry-link"
                  >
                    <span className="local-feed__rank-regional">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <div className="local-feed__entry-info">
                      <p className="local-feed__entry-title">
                        {topic.title}
                      </p>
                      <div className="local-feed__entry-meta">
                        <div className="local-feed__meta-item">
                          <MessageSquare size={12} />
                          {topic.postCount}
                        </div>
                        {topic.postCount > 5 && (
                          <div className="local-feed__hot-badge">
                            <TrendingUp size={8} className="local-feed__hot-icon" />
                            <span className="local-feed__hot-label">Hot</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {region && (
            <Link 
              to="/regional" 
              className="local-feed__more-regional"
            >
              Expand Search Radius →
            </Link>
          )}
        </div>
      </div>

      {/* Followed Topics - Neo Glass */}
      <div className="local-feed__card neo-glass-card">
        <div className="local-feed__header-followed">
          <Star size={16} className="local-feed__header-icon-followed" />
          <h2 className="local-feed__header-title">Watching</h2>
        </div>
        <div className="local-feed__body">
          {followedTopics.length === 0 ? (
            <div className="local-feed__empty">
              <p className="local-feed__empty-text">No active surveillance.</p>
            </div>
          ) : (
            <ul className="local-feed__list">
              {followedTopics.map((topic, index) => (
                <li key={topic.id} className="local-feed__entry">
                  <Link 
                    to={`/topics/${topic.id}`}
                    className="local-feed__entry-link"
                  >
                    <span className="local-feed__rank-followed">
                      #{index + 1}
                    </span>
                    <div className="local-feed__entry-info">
                      <p className="local-feed__entry-title">
                        {topic.title}
                      </p>
                      <div className="local-feed__entry-meta-followed">
                        <div className="local-feed__meta-item">
                          <MessageSquare size={12} />
                          {topic.postCount}
                        </div>
                        {topic.newPosts && topic.newPosts > 0 && (
                          <span className="local-feed__new-badge">
                            {topic.newPosts} NEW
                          </span>
                        )}
                      </div>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link 
            to="/topics" 
            className="local-feed__more-followed"
          >
            Access All Topics →
          </Link>
        </div>
      </div>
    </div>
  );
};

export default LocalFeed;
