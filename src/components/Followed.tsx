import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import { Button } from './ui/button';
import { useEffect, useState } from 'react';
import { User, Topic } from '../types/clientTypes';
import { useAuth } from '@/hooks/useAuth';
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
  const [followedTopics, setFollowedTopics] = useState<Topic[]>([]);
  const [userTopics, setUserTopics] = useState<Topic[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const fetchFollowData = async () => {
    if (!currentUserId) {
      return;
    }

    try {
      const [friendsRes, friendsTopicsRes, userTopicsRes] = await Promise.all([
        // Fetch friends
        fetch(`http://localhost:3001/api/friends/${currentUserId}`, {
          credentials: 'include',
        }),
        // Fetch friends' public topics
        fetch(`http://localhost:3001/api/topics/friends/${currentUserId}`, {
          credentials: 'include',
        }),
        // Fetch user's own topics
        fetch(`http://localhost:3001/api/topics/user/${currentUserId}`, {
          credentials: 'include',
        }),
      ]);

      if (!friendsRes.ok || !friendsTopicsRes.ok || !userTopicsRes.ok) {
        // Log specific errors
        if (!friendsRes.ok) console.error('Failed to fetch friends:', friendsRes.status,
           await friendsRes.text());
        if (!friendsTopicsRes.ok) console.error('Failed to fetch friends topics:',
           friendsTopicsRes.status, await friendsTopicsRes.text());
        if (!userTopicsRes.ok) console.error('Failed to fetch user topics:', 
          userTopicsRes.status, await userTopicsRes.text());
        throw new Error("Failed to fetch data");
      }

      const friendsData = await friendsRes.json();
      const friendsTopicsData = await friendsTopicsRes.json();
      const userTopicsData = await userTopicsRes.json();

      console.log("API Response - Friends:", friendsData); // Log friends
      console.log("API Response - Friends' Topics:", friendsTopicsData); // Log friends' topics
      console.log("API Response - User topics:", userTopicsData);

      setFollowedUsers(friendsData); // Update state with friends data
      setFollowedTopics(friendsTopicsData); // Update state with friends' topics data
      setUserTopics(userTopicsData);
    } catch (error) {
      console.error('Error fetching follow data:', error);
    } finally {
      setLoading(false);
    }
  };

  // const handleUnfollow = async (targetUserId: number) => {
  //   try {
  //     await axios.delete('http://localhost:3001/api/follow', {
  //       data: {
  //         followerId: currentUserId,
  //         followingId: targetUserId
  //       }
  //     });
  //     fetchFollowData(); // Refresh the lists
  //   } catch (error) {
  //     console.error('Error unfollowing user:', error);
  //   }
  // };

  useEffect(() => {
    fetchFollowData();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUserId ]);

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
                {followedTopics.length} ACTIVE_CHANNELS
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
          </div>

          {/* User's Own Topics Section */}
          <div className="followed__section">
            <div className="followed__section-header">
              <h2 className="followed__section-title">Your Archives</h2>
              <div className="section-rule" />
              <div className="followed__archive-count">
                {userTopics.length} RECORDS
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
                        <p className="followed__squad-email">{followedUser.email}</p>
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
