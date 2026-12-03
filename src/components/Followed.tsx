import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import { Button } from './ui/button';
import { useEffect, useState } from 'react';
import { User } from '../types/clientTypes';
import { useAuth } from '@/hooks/useAuth';
import { useTopicPage } from '@/hooks/useTopicPage';
import { api } from '../lib/api';
import { useNavigate } from 'react-router';
import { 
  Users, 
  MessageSquare, 
  Zap, 
  Terminal,
  Calendar,
  ChevronRight,
  ShieldCheck,
  ArrowLeft
} from 'lucide-react';

import './Followed.css';
const Followed = () => {
  const { user } = useAuth();
  const currentUserId = user?.userId;
  const [followedUsers, setFollowedUsers] = useState<User[]>([]);
  const [usersLoading, setUsersLoading] = useState(true);
  const {
    topics: followedTopics,
    loading: friendTopicsLoading,
    error: friendTopicsError,
    nextCursor: friendTopicsNextCursor,
    loadMore: loadMoreFriendTopics,
    refresh: refreshFriendTopics
  } = useTopicPage(currentUserId ? `/api/topics/friends/${currentUserId}` : undefined);
  const {
    topics: userTopics,
    loading: userTopicsLoading,
    error: userTopicsError,
    nextCursor: userTopicsNextCursor,
    loadMore: loadMoreUserTopics,
    refresh: refreshUserTopics
  } = useTopicPage(currentUserId ? `/api/topics/user/${currentUserId}` : undefined);
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;

    const fetchFriends = async () => {
      if (!currentUserId) {
        setUsersLoading(false);
        return;
      }

      try {
        const friendsData = await api.get<User[]>(`/api/friends/${currentUserId}`);
        if (!cancelled) {
          setFollowedUsers(friendsData);
        }
      } catch (error) {
        if (!cancelled) {
          console.error('Error fetching friends:', error);
        }
      } finally {
        if (!cancelled) {
          setUsersLoading(false);
        }
      }
    };

    void fetchFriends();
    return () => {
      cancelled = true;
    };
  }, [currentUserId]);

  const loading = usersLoading
    || (friendTopicsLoading && followedTopics.length === 0)
    || (userTopicsLoading && userTopics.length === 0);

  if (loading) {
    return (
      <div className="loading-state">
        <div className="loading-state__spinner" />
        <p className="loading-state__text">Syncing Frequencies...</p>
      </div>
    );
  }

  return (
    <div className="followed__page container">
      <div className="page-header">
        <div className="corner-accent corner-accent--purple" />
        <div className="page-header__text">
          <h1 className="followed__title">
            <Zap size={40} strokeWidth={3} className="followed__title-icon" />
            Signals
          </h1>
          <p className="followed__subtitle">Subscribed intelligence and squad communications</p>
        </div>
        <div className="followed__header-actions">
          <Button 
            variant="outline" 
            onClick={() => navigate('/')}
            className="followed__back-button"
          >
            <ArrowLeft size={16} strokeWidth={3} />
            Return HQ
          </Button>
        </div>
      </div>

      <div className="followed__layout">
        {/* Main Feed Content */}
        <div className="followed__main">
          {/* Friends' Topics Section */}
          <div className="followed__section">
            <div className="followed__section-header">
              <h2 className="followed__section-title">Squad Intel</h2>
              <div className="section-rule" />
              <div className="followed__section-count">
                {followedTopics.length} SIGNALS_SHOWN
              </div>
            </div>

            {followedTopics.length === 0 ? (
              <div className="followed__empty neo-brutal-card">
                <div className="empty-state__icon-box">
                  <MessageSquare size={40} className="followed__empty-icon" />
                </div>
                <p className="followed__empty-text">No incoming transmissions from your squad.</p>
                <Button onClick={() => navigate('/search')} className="followed__empty-button">
                  Recruit Operatives
                </Button>
              </div>
            ) : (
              <div className="followed__topic-list">
                {followedTopics.map(topic => (
                  <div 
                    key={topic.id}
                    className="followed__topic-card neo-brutal-card"
                    onClick={() => navigate(`/topics/${topic.id}`)}
                  >
                    <div className="followed__topic-body">
                      <div className="followed__topic-meta">
                        <div className="followed__inline-group">
                          <span className="followed__topic-tag">SQUAD_INTEL</span>
                          <span className="followed__topic-date">
                            <Calendar size={12} />
                            {new Date(topic.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        <div className="followed__topic-id">
                          ID_{topic.id.toString().padStart(4, '0')}
                        </div>
                      </div>
                      
                      <h3 className="followed__topic-title">
                        {topic.title}
                      </h3>
                      <p className="followed__topic-description">
                        "{topic.description || 'No briefing available.'}"
                      </p>
                      
                      <div className="followed__topic-footer">
                        <div className="followed__inline-group">
                          <div className="followed__owner-avatar-frame">
                            <Avatar className="followed__avatar">
                              <AvatarFallback className="followed__owner-fallback">?</AvatarFallback>
                            </Avatar>
                          </div>
                          <span className="followed__owner-label">OPERATIVE_COMMAND</span>
                        </div>
                        <div className="followed__topic-link">
                          Access Intel <ChevronRight size={16} strokeWidth={3} />
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {friendTopicsError && (
              <div className="followed__list-error">
                <p className="followed__list-error-text">{friendTopicsError}</p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={refreshFriendTopics}
                  disabled={friendTopicsLoading}
                >
                  Retry
                </Button>
              </div>
            )}

            {friendTopicsNextCursor && (
              <div className="followed__load-more">
                <Button
                  variant="outline"
                  onClick={loadMoreFriendTopics}
                  disabled={friendTopicsLoading}
                >
                  {friendTopicsLoading ? 'Loading...' : 'Load more topics'}
                </Button>
              </div>
            )}
          </div>

          {/* User's Own Topics Section */}
          <div className="followed__section">
            <div className="followed__section-header">
              <h2 className="followed__section-title">Your Archives</h2>
              <div className="section-rule" />
              <div className="followed__archive-count">
                {userTopics.length} RECORDS_SHOWN
              </div>
            </div>

            {userTopics.length === 0 ? (
              <div className="followed__empty neo-brutal-card">
                <Terminal size={48} className="empty-state__icon" />
                <p className="followed__archive-empty-text">You haven't initialized any protocols.</p>
                <Button onClick={() => navigate('/topics/new')} className="followed__empty-button">
                  New Protocol
                </Button>
              </div>
            ) : (
              <div className="followed__archive-list">
                {userTopics.map(topic => (
                  <div
                    key={topic.id}
                    className="followed__archive-card neo-brutal-card"
                    onClick={() => navigate(`/topics/${topic.id}`)}
                  >
                    <div className="followed__stack">
                      <div className="followed__archive-label">PERSONAL_ARCHIVE // {topic.id}</div>
                      <h3 className="followed__archive-title">{topic.title}</h3>
                      <p className="followed__archive-description">
                        {topic.description || 'No data recorded.'}
                      </p>
                      <div className="followed__archive-meta">
                        <span className="followed__archive-status">STABLE_SIGNAL</span>
                        <span className="followed__archive-date">{new Date(topic.createdAt).toLocaleDateString()}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {userTopicsError && (
              <div className="followed__list-error">
                <p className="followed__list-error-text">{userTopicsError}</p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={refreshUserTopics}
                  disabled={userTopicsLoading}
                >
                  Retry
                </Button>
              </div>
            )}

            {userTopicsNextCursor && (
              <div className="followed__load-more">
                <Button
                  variant="outline"
                  onClick={loadMoreUserTopics}
                  disabled={userTopicsLoading}
                >
                  {userTopicsLoading ? 'Loading...' : 'Load more topics'}
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Sidebar - Squad Contacts */}
        <div className="followed__aside">
          <div className="followed__aside-sticky">
            <div className="followed__squad-card neo-brutal-card">
              <div className="followed__squad-header">
                <h2 className="followed__squad-title">
                  <Users size={16} strokeWidth={3} />
                  Squad Grid
                </h2>
                <span className="followed__squad-count">{followedUsers.length} UNITS</span>
              </div>
              
              <div className="followed__squad-list">
                {followedUsers.length === 0 ? (
                  <div className="followed__squad-empty">
                    <p className="followed__squad-empty-text">No active squad detected.</p>
                  </div>
                ) : (
                  followedUsers.map(followedUser => (
                    <div
                      key={followedUser.userId}
                      className="followed__squad-member neo-brutal-card"
                      onClick={() => navigate(`/profile/${followedUser.userId}`)}
                    >
                      <div className="followed__squad-avatar-frame">
                        <Avatar className="followed__avatar">
                          <AvatarImage src={followedUser.avatarUrl || undefined} />
                          <AvatarFallback className="followed__squad-fallback">
                            {followedUser.username.substring(0, 2).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                      </div>
                      <div className="followed__squad-text">
                        <p className="followed__squad-name">@{followedUser.username}</p>
                        <p className="followed__squad-email">
                          {`${followedUser.firstName || ''} ${followedUser.lastName || ''}`.trim() || followedUser.email}
                        </p>
                      </div>
                      <div className="followed__squad-status">
                        <div className="followed__squad-status-dot" />
                      </div>
                    </div>
                  ))
                )}
              </div>
              
              <div className="followed__squad-footer">
                <Button onClick={() => navigate('/friends')} className="followed__manage-button">
                  Network Management
                </Button>
                <div className="followed__squad-footnote">
                  <span>Encryption Active</span>
                  <ShieldCheck size={12} />
                </div>
              </div>
            </div>

            <div className="followed__metrics-card neo-glass-card">
              <h3 className="followed__metrics-title">
                <Terminal size={20} /> Transmission Metrics
              </h3>
              <div className="followed__stack">
                <div className="followed__metric-row">
                  <span className="followed__metric-label">Incoming Logs</span>
                  <span className="followed__metric-highlight">+14</span>
                </div>
                <div className="followed__metric-row">
                  <span className="followed__metric-label-muted">Active Links</span>
                  <span className="followed__metric-value">{followedUsers.length} Units</span>
                </div>
                <div className="followed__saturation">
                  <div className="followed__saturation-track">
                    <div className="followed__saturation-bar" />
                  </div>
                  <span className="followed__saturation-label">Network Saturation: 65%</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Followed;
