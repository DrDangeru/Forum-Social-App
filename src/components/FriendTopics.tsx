import { Button } from './ui/button';
import { useTopics } from '../hooks/useTopics';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import { useNavigate } from 'react-router';
import { 
  Users, 
  MessageSquare, 
  ArrowLeft, 
  ChevronRight, 
  Zap, 
  Calendar,
  Terminal
} from 'lucide-react';

import './FriendTopics.css';
export default function FriendTopics() {
  const {
    friendTopics,
    friendTopicsLoading: loading,
    friendTopicsError: error,
    friendTopicsNextCursor,
    loadMoreFriendTopics,
    refreshFriendTopics
  } = useTopics();
  const navigate = useNavigate();

  if (loading && friendTopics.length === 0) {
    return (
      <div className="loading-state">
        <div className="loading-state__spinner" />
        <p className="loading-state__text">Syncing Squad Frequencies...</p>
      </div>
    );
  }

  if (error && friendTopics.length === 0) {
    return (
      <div className="friend-topics__error container">
        <div className="friend-topics__error-card neo-brutal-card">
          <Terminal size={64} className="error-state__icon" />
          <h2 className="friend-topics__error-title">Signal Interrupted</h2>
          <p className="friend-topics__error-text">{error}</p>
          <Button onClick={() => navigate('/')} className="friend-topics__error-button">
            Return HQ
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="friend-topics__page container">
      <div className="page-header">
        <div className="corner-accent corner-accent--yellow" />
        <div className="page-header__text">
          <h1 className="friend-topics__title">
            <Users size={40} strokeWidth={3} />
            Squad Intel
          </h1>
          <p className="friend-topics__subtitle">Public transmissions from your active network operatives</p>
        </div>
        <Button 
          variant="outline" 
          onClick={() => navigate(-1)}
          className="friend-topics__back-button"
        >
          <ArrowLeft size={16} strokeWidth={3} />
          Return
        </Button>
      </div>

      {friendTopics.length === 0 ? (
        <div className="friend-topics__empty neo-brutal-card">
          <MessageSquare size={80} strokeWidth={1} className="empty-state__icon" />
          <div>
            <p className="friend-topics__empty-title">Static Airwaves</p>
            <p className="empty-state__text">Your squad hasn't initiated any public protocols yet.</p>
          </div>
          <Button onClick={() => navigate('/search')} className="friend-topics__empty-button">
            Find Operatives
          </Button>
        </div>
      ) : (
        <div className="friend-topics__channels">
          <div className="friend-topics__channels-header">
            <h2 className="friend-topics__channels-title">Active Channels</h2>
            <div className="section-rule" />
            <div className="friend-topics__channels-count">
              {friendTopics.length} SIGNALS_SHOWN
            </div>
          </div>

          <div className="friend-topics__topics">
            {friendTopics.map((topic) => (
              <div 
                key={topic.id}
                className="friend-topics__topic-card neo-brutal-card"
                onClick={() => navigate(`/topics/${topic.id}`)}
              >
                <div className="friend-topics__topic-header">
                  <div className="friend-topics__live">
                    <Zap size={16} className="friend-topics__live-icon" />
                    <span className="friend-topics__live-text">LIVE_SIGNAL</span>
                  </div>
                  <span className="friend-topics__topic-id">ID_{topic.id.toString().padStart(4, '0')}</span>
                </div>

                <div className="friend-topics__topic-body">
                  <h3 className="friend-topics__topic-title">
                    {topic.title}
                  </h3>
                  <p className="friend-topics__topic-description">
                    "{topic.description || 'No briefing recorded.'}"
                  </p>
                  
                  <div className="friend-topics__creator">
                    <div className="friend-topics__creator-avatar-frame">
                      <Avatar className="friend-topics__creator-avatar">
                        <AvatarImage src={topic.creatorAvatarUrl || undefined} />
                        <AvatarFallback className="friend-topics__creator-fallback">
                          {topic.creatorUsername?.[0]?.toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                    </div>
                    <div>
                      <span className="friend-topics__creator-label">Operative</span>
                      <span className="friend-topics__creator-name">@{topic.creatorUsername}</span>
                    </div>
                  </div>
                </div>

                {topic.posts && topic.posts.length > 0 && (
                  <div className="friend-topics__latest">
                    <div className="friend-topics__latest-header">
                      <Terminal size={12} className="friend-topics__latest-icon" />
                      <span className="friend-topics__latest-label">Last Intel Log</span>
                    </div>
                    <div className="friend-topics__latest-quote">
                      <div className="friend-topics__latest-bar" />
                      <p className="friend-topics__latest-text">
                        {topic.posts[0].content}
                      </p>
                    </div>
                  </div>
                )}

                <div className="friend-topics__topic-footer">
                  <div className="friend-topics__date">
                    <Calendar size={12} />
                    {new Date(topic.createdAt).toLocaleDateString()}
                  </div>
                  <div className="friend-topics__footer-link">
                    Topics and Stuff <ChevronRight size={12} strokeWidth={3} />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {error && (
            <div className="friend-topics__list-error">
              <p className="friend-topics__list-error-text">{error}</p>
              <Button
                variant="outline"
                size="sm"
                onClick={refreshFriendTopics}
                disabled={loading}
              >
                Retry
              </Button>
            </div>
          )}

          {friendTopicsNextCursor && (
            <div className="friend-topics__load-more">
              <Button
                variant="outline"
                onClick={loadMoreFriendTopics}
                disabled={loading}
              >
                {loading ? 'Loading...' : 'Load more topics'}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
