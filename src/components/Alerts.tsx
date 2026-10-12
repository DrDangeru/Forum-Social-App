import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router';
import { Button } from './ui/button';
import { Avatar, AvatarImage, AvatarFallback } from './ui/avatar';
import { useAuth } from '../hooks/useAuth';
import { api } from '../lib/api';
import { 
  Bell, 
  UserPlus, 
  Users, 
  MessageSquare, 
  Check, 
  X,
  RefreshCw,
  Zap
} from 'lucide-react';
import { AlertItem, AlertsResponse } from '../types/clientTypes';

import './Alerts.css';
const Alerts: React.FC = () => {
  const { user } = useAuth();
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [counts, setCounts] = useState({ friendRequests: 0, groupInvitations: 0, topicUpdates: 0, total: 0 });
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const fetchAlerts = useCallback(async () => {
    if (!user) return;
    
    try {
      setLoading(true);
      const data = await api.get<AlertsResponse>('/api/alerts');
      setAlerts(data.alerts);
      setCounts({
        friendRequests: data.counts.friendRequests,
        groupInvitations: data.counts.groupInvitations,
        topicUpdates: data.counts.topicUpdates || 0,
        total: data.counts.total
      });
    } catch (error) {
      console.error('Failed to fetch alerts:', error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchAlerts();
  }, [fetchAlerts]);

  const handleAcceptFriendRequest = async (requestId: string) => {
    try {
      setActionLoading(requestId);
      await api.post(`/api/alerts/friend-request/${requestId}/accept`);
      setAlerts(prev => prev.filter(a => a.id !== `fr_${requestId}`));
      setCounts(prev => ({ ...prev, friendRequests: prev.friendRequests - 1, total: prev.total - 1 }));
    } catch (error) {
      console.error('Failed to accept friend request:', error);
    } finally {
      setActionLoading(null);
    }
  };

  const handleDeclineFriendRequest = async (requestId: string) => {
    try {
      setActionLoading(requestId);
      await api.post(`/api/alerts/friend-request/${requestId}/decline`);
      setAlerts(prev => prev.filter(a => a.id !== `fr_${requestId}`));
      setCounts(prev => ({ ...prev, friendRequests: prev.friendRequests - 1, total: prev.total - 1 }));
    } catch (error) {
      console.error('Failed to decline friend request:', error);
    } finally {
      setActionLoading(null);
    }
  };

  const handleAcceptGroupInvitation = async (invitationId: string) => {
    try {
      setActionLoading(invitationId);
      await api.post(`/api/alerts/group-invitation/${invitationId}/accept`);
      setAlerts(prev => prev.filter(a => a.id !== `gi_${invitationId}`));
      setCounts(prev => ({ ...prev, groupInvitations: prev.groupInvitations - 1, total: prev.total - 1 }));
    } catch (error) {
      console.error('Failed to accept group invitation:', error);
    } finally {
      setActionLoading(null);
    }
  };

  const handleDeclineGroupInvitation = async (invitationId: string) => {
    try {
      setActionLoading(invitationId);
      await api.post(`/api/alerts/group-invitation/${invitationId}/decline`);
      setAlerts(prev => prev.filter(a => a.id !== `gi_${invitationId}`));
      setCounts(prev => ({ ...prev, groupInvitations: prev.groupInvitations - 1, total: prev.total - 1 }));
    } catch (error) {
      console.error('Failed to decline group invitation:', error);
    } finally {
      setActionLoading(null);
    }
  };

  const getAlertIcon = (type: string) => {
    switch (type) {
      case 'friend_request':
        return <UserPlus size={20} className="alerts__icon-friend" />;
      case 'group_invitation':
        return <Users size={20} className="alerts__icon-group" />;
      case 'topic_update':
        return <MessageSquare size={20} className="alerts__icon-topic" />;
      default:
        return <Bell size={20} className="alerts__icon-default" />;
    }
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    return `${diffDays}d ago`;
  };

  const renderAlertActions = (alert: AlertItem) => {
    const isLoading = actionLoading === alert.relatedId?.toString();
    
    if (alert.type === 'friend_request') {
      return (
        <div>
          <Button 
            size="sm" 
            onClick={() => handleAcceptFriendRequest(alert.relatedId!.toString())}
            disabled={isLoading}
          >
            <Check size={16} />
            Accept
          </Button>
          <Button 
            size="sm" 
            variant="outline"
            onClick={() => handleDeclineFriendRequest(alert.relatedId!.toString())}
            disabled={isLoading}
          >
            <X size={16} />
            Decline
          </Button>
        </div>
      );
    }

    if (alert.type === 'group_invitation') {
      return (
        <div>
          <Button 
            size="sm" 
            onClick={() => handleAcceptGroupInvitation(alert.relatedId!.toString())}
            disabled={isLoading}
          >
            <Check size={16} />
            Join
          </Button>
          <Button 
            size="sm" 
            variant="outline"
            onClick={() => handleDeclineGroupInvitation(alert.relatedId!.toString())}
            disabled={isLoading}
          >
            <X size={16} />
            Decline
          </Button>
        </div>
      );
    }

    if (alert.type === 'topic_update') {
      return (
        <Link to={`/topics/${alert.relatedId}`}>
          <Button size="sm" variant="outline">
            View Topic
          </Button>
        </Link>
      );
    }

    return null;
  };

  if (loading) {
    return (
      <div className="alerts__loading container">
        <RefreshCw size={48} className="alerts__loading-icon" />
        <p className="alerts__loading-text">Signals...Topics</p>
      </div>
    );
  }

  return (
    <div className="alerts__page container">
      <div className="page-header">
        <div className="corner-accent corner-accent--yellow" />
        <div>
          <h1 className="alerts__title">
            <Bell size={40} strokeWidth={3} />
            Alerts
          </h1>
          <p className="alerts__subtitle">Real-time intelligence and incoming protocols</p>
        </div>
        <Button 
          variant="outline" 
          size="lg" 
          onClick={fetchAlerts}
          className="alerts__sync-button"
        >
          <RefreshCw size={16} strokeWidth={3} className="alerts__sync-icon" />
          Sync
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="alerts__summary">
        {[
          { label: 'Recruits', count: counts.friendRequests, icon: UserPlus, color: 'alerts__summary-icon-box--recruits' },
          { label: 'Intel', count: counts.topicUpdates, icon: MessageSquare, color: 'alerts__summary-icon-box--intel' },
          { label: 'Ops', count: counts.groupInvitations, icon: Users, color: 'alerts__summary-icon-box--ops' }
        ].map((item, i) => (
          <div key={i} className="alerts__summary-card neo-brutal-card">
            <div className={`alerts__summary-icon-box ${item.color}`}>
              <item.icon className="alerts__summary-icon" />
            </div>
            <div>
              <div className="alerts__summary-count">{item.count}</div>
              <div className="alerts__summary-label">{item.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Alerts List */}
      <div className="alerts__feed neo-brutal-card">
        <div className="alerts__feed-header">
          <h2 className="alerts__feed-title">
            <Zap size={16} className="alerts__feed-title-icon" />
            Active Feed
          </h2>
          <span className="alerts__feed-count">{alerts.length} NOTIFICATIONS</span>
        </div>
        
        <div className="alerts__feed-list">
          {alerts.length === 0 ? (
            <div className="alerts__empty">
              <div className="empty-state__icon-box">
                <Bell size={40} className="alerts__empty-icon" />
              </div>
              <p className="alerts__empty-title">Static on all channels.</p>
              <p className="alerts__empty-text">You're fully up to date, operative.</p>
            </div>
          ) : (
            alerts.map((alert) => (
              <div key={alert.id} className="alerts__alert">
                <div className="alerts__alert-icon-wrap">
                  <div className="alerts__alert-icon-box">
                    {getAlertIcon(alert.type)}
                  </div>
                </div>
                
                <div className="alerts__alert-body">
                  <div className="alerts__alert-top">
                    <div className="alerts__alert-user">
                      {alert.fromAvatarUrl && (
                        <div className="alerts__avatar-frame">
                          <Avatar className="alerts__avatar">
                            <AvatarImage src={alert.fromAvatarUrl} />
                            <AvatarFallback className="alerts__avatar-fallback">
                              {alert.fromUsername?.[0]?.toUpperCase() || '?'}
                            </AvatarFallback>
                          </Avatar>
                        </div>
                      )}
                      <div>
                        <p className="alerts__message">{alert.message}</p>
                        <span className="alerts__time">{formatTime(alert.createdAt)}</span>
                      </div>
                    </div>
                  </div>
                  
                  {/* Action Area */}
                  <div className="alerts__alert-user">
                    {renderAlertActions(alert)}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default Alerts;
