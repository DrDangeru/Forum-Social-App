import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router';
import { Button } from './ui/button';
import { Group, GroupMember } from '../types/clientTypes';
import { useAuth } from '../hooks/useAuth';
import { Input } from './ui/input';
import { api, apiErrorMessage } from '../lib/api';
import { Avatar, AvatarImage, AvatarFallback } from './ui/avatar';
import { Users, Lock, Globe, ArrowLeft, UserPlus, Crown, Shield, Zap, Terminal, Search, ShieldAlert } from 'lucide-react';

import './GroupView.css';
export default function GroupView() {
  const { groupId } = useParams<{ groupId: string }>();
  const [group, setGroup] = useState<Group | null>(null);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [, setShowInviteForm] = useState(false);
  const [inviteUsername, setInviteUsername] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const { user } = useAuth();
  const navigate = useNavigate();

  const fetchGroup = useCallback(async () => {
    if (!groupId || !user) return;
    
    try {
      setLoading(true);
      const [groupData, membersData] = await Promise.all([
        api.get(`/api/groups/${groupId}?userId=${user.userId}`),
        api.get(`/api/groups/${groupId}/members`)
      ]);
      
      setGroup(groupData);
      setMembers(membersData);
    } catch (error) {
      console.error('Failed to fetch group:', error);
    } finally {
      setLoading(false);
    }
  }, [groupId, user]);

  useEffect(() => {
    fetchGroup();
  }, [fetchGroup]);

  const handleJoinGroup = async () => {
    try {
      if (!user || !groupId) return;
      
      await api.post(`/api/groups/${groupId}/join`, {
        userId: user.userId
      });
      
      fetchGroup();
    } catch (error) {
      console.error('Failed to join group:', error);
      alert(apiErrorMessage(error, 'Failed to join group'));
    }
  };

  const handleLeaveGroup = async () => {
    try {
      if (!user || !groupId) return;
      
      await api.delete(`/api/groups/${groupId}/leave`, { userId: user.userId });
      
      navigate('/groups');
    } catch (error) {
      console.error('Failed to leave group:', error);
      alert(apiErrorMessage(error, 'Failed to leave group'));
    }
  };

  const searchUsers = async (query: string) => {
    if (!query.trim()) {
      setSearchResults([]);
      return;
    }
    
    try {
      const users = await api.get(`/api/users/search?q=${encodeURIComponent(query)}`);
      // Filter out existing members
      const memberIds = members.map(m => m.userId);
      setSearchResults(users.filter((u: any) => !memberIds.includes(u.userId)));
    } catch (error) {
      console.error('Failed to search users:', error);
    }
  };

  const handleInviteUser = async (inviteeId: string) => {
    try {
      if (!user || !groupId) return;
      
      await api.post(`/api/groups/${groupId}/invite`, {
        inviterId: user.userId,
        inviteeId
      });
      
      alert('Invitation sent successfully');
      setInviteUsername('');
      setSearchResults([]);
      setShowInviteForm(false);
    } catch (error) {
      console.error('Failed to invite user:', error);
      alert(apiErrorMessage(error, 'Failed to send invitation'));
    }
  };

  const getRoleIcon = (role: string) => {
    switch (role) {
      case 'owner':
        return <Crown size={16} className="group-view__role-icon-owner" />;
      case 'admin':
        return <Shield size={16} className="group-view__role-icon-admin" />;
      default:
        return null;
    }
  };

  const canInvite = group?.isMember && 
    (group?.userRole === 'owner' || group?.userRole === 'admin');

  if (loading) {
    return (
      <div className="loading-state">
        <div className="loading-state__spinner" />
        <p className="loading-state__text">Decrypting Coalition Data...</p>
      </div>
    );
  }

  if (!group) {
    return (
      <div className="error-state">
        <div className="error-state__card neo-brutal-card">
          <ShieldAlert size={64} className="error-state__icon" />
          <h2 className="error-state__title">Coalition Not Found</h2>
          <p className="error-state__text">The requested sector is either non-existent or heavily encrypted.</p>
          <Button onClick={() => navigate('/groups')} className="group-view__missing-button">
            Back to Command
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="group-view__page container">
      <Button 
        variant="outline" 
        onClick={() => navigate('/groups')}
        className="group-view__back-button"
      >
        <ArrowLeft size={16} strokeWidth={3} />
        Sector Overview
      </Button>

      <div className="group-view__card neo-brutal-card">
        <div className="group-view__corner" />
        
        <div className="group-view__card-body">
          <div className="group-view__summary">
            <div className="group-view__summary-info">
              <div className="group-view__row">
                <div className="group-view__id-badge">
                  Coalition ID: {group.id}
                </div>
                <div className="group-view__access-badge">
                  {group.accessType === 'invitation' ? <Lock size={12} /> : <Globe size={12} />}
                  {group.accessType === 'invitation' ? 'Secure Line' : 'Open Frequency'}
                </div>
              </div>
              
              <h1 className="group-view__title">
                {group.name}
              </h1>
            </div>
            
            <div className="group-view__member-actions">
              {group.isMember ? (
                <>
                  <div className="group-view__member-badge">
                    Active Operative: {group.userRole?.toUpperCase()}
                  </div>
                  {group.userRole !== 'owner' && (
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={handleLeaveGroup}
                      className="group-view__withdraw-button"
                    >
                      Withdraw
                    </Button>
                  )}
                </>
              ) : (
                group.accessType === 'open' && (
                  <Button 
                    className="group-view__join-button"
                    onClick={handleJoinGroup}
                  >
                    Initialize Join Protocol
                  </Button>
                )
              )}
            </div>
          </div>

          <div className="group-view__directive">
            <div className="group-view__directive-label">Mission Directive</div>
            <p className="group-view__directive-text">{group.description}</p>
          </div>
          
          <div className="group-view__meta">
            <div className="group-view__row">
              <div className="group-view__founder-avatar-frame">
                <Avatar className="group-view__founder-avatar">
                  <AvatarImage src={group.creatorAvatarUrl || undefined} />
                  <AvatarFallback className="group-view__avatar-fallback">
                    {group.creatorUsername?.[0]?.toUpperCase() || '?'}
                  </AvatarFallback>
                </Avatar>
              </div>
              <div>
                <span className="group-view__founder-label">Founder</span>
                <Link to={`/profile/${group.createdBy}`} className="group-view__founder-name">
                  @{group.creatorUsername}
                </Link>
              </div>
            </div>

            <div className="group-view__meta-item">
              <Users size={20} strokeWidth={3} className="group-view__meta-icon" />
              <span className="group-view__meta-value">{group.memberCount || members.length} Units Recruited</span>
            </div>

            <div className="group-view__meta-item">
              <Terminal size={20} strokeWidth={3} className="group-view__meta-icon" />
              <span className="group-view__meta-value-italic">Est. {new Date(group.createdAt).toLocaleDateString()}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="group-view__layout">
        <div className="group-view__main">
          <div className="group-view__section-header">
            <h2 className="group-view__section-title">
              <Users size={32} strokeWidth={3} />
              Operatives
            </h2>
            <div className="section-rule" />
            <div className="group-view__member-count">
              {members.length} LOGGED
            </div>
          </div>

          <div className="group-view__members">
            {members.map((member) => (
              <div 
                key={member.id}
                className="group-view__member-card neo-brutal-card"
              >
                <div className="group-view__member-info">
                  <div className="group-view__member-avatar-frame">
                    <Avatar className="group-view__member-avatar">
                      <AvatarImage src={member.avatarUrl || undefined} />
                      <AvatarFallback className="group-view__avatar-fallback">
                        {member.username?.[0]?.toUpperCase() || '?'}
                      </AvatarFallback>
                    </Avatar>
                  </div>
                  <div className="group-view__member-text">
                    <div className="group-view__meta-item">
                      <Link to={`/profile/${member.userId}`} className="group-view__member-name">
                        {member.username}
                      </Link>
                      {getRoleIcon(member.role)}
                    </div>
                    <p className="group-view__member-fullname">
                      {member.firstName} {member.lastName}
                    </p>
                  </div>
                </div>
                <div className="group-view__member-joined">
                  Joined<br/>{new Date(member.joinedAt).toLocaleDateString()}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="group-view__aside">
          <div className="group-view__section-header">
            <h2 className="group-view__aside-title">Resources</h2>
            <div className="section-rule" />
          </div>

          <div className="group-view__aside-stack">
            {canInvite && (
              <div className="group-view__invite-card neo-brutal-card">
                <div className="group-view__invite-header">
                  <h3 className="group-view__invite-title">Recruitment Protocol</h3>
                  <UserPlus size={16} />
                </div>
                <div className="group-view__invite-body">
                  <div className="group-view__invite-search">
                    <Search size={16} className="group-view__invite-search-icon" />
                    <Input
                      value={inviteUsername}
                      onChange={(e) => {
                        setInviteUsername(e.target.value);
                        searchUsers(e.target.value);
                      }}
                      placeholder="SCAN_BY_CALLSIGN..."
                      className="group-view__invite-input"
                    />
                  </div>
                  
                  {searchResults.length > 0 && (
                    <div className="group-view__invite-results">
                      {searchResults.map((searchUser) => (
                        <div 
                          key={searchUser.userId}
                          className="group-view__invite-result"
                          onClick={() => handleInviteUser(searchUser.userId)}
                        >
                          <div className="group-view__row">
                            <div className="group-view__invite-avatar-frame">
                              <Avatar className="group-view__invite-avatar">
                                <AvatarImage src={searchUser.avatarUrl || undefined} />
                                <AvatarFallback className="group-view__invite-fallback">
                                  {searchUser.username?.[0]?.toUpperCase()}
                                </AvatarFallback>
                              </Avatar>
                            </div>
                            <span className="group-view__invite-name">@{searchUser.username}</span>
                          </div>
                          <Button size="sm" variant="outline" className="group-view__invite-button">
                            Invite
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="group-view__stats-card neo-glass-card">
              <h3 className="group-view__stats-title">Coalition Intelligence</h3>
              <div className="group-view__stats-list">
                <div className="group-view__stat">
                  <span className="group-view__stat-label">Active Threads</span>
                  <span className="group-view__stat-value">14</span>
                </div>
                <div className="group-view__stat">
                  <span className="group-view__stat-label">Total Intelligence</span>
                  <span className="group-view__stat-value">156 Logs</span>
                </div>
                <div className="group-view__stat-activity">
                  <span className="group-view__stat-activity-label">
                    <Zap size={12} className="group-view__stat-activity-icon" /> Activity Level
                  </span>
                  <span className="group-view__stat-activity-value">Optimal</span>
                </div>
              </div>
              <div className="group-view__progress">
                <div className="group-view__progress-bar" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
