import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router';
import { Button } from './ui/button';
import { Group, GroupAccessType } from '../types/clientTypes';
import { useAuth } from '../hooks/useAuth';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea.tsx';
import { api, apiErrorMessage } from '../lib/api';
import { Avatar, AvatarImage, AvatarFallback } from './ui/avatar';
import { Users, Lock, Globe, Plus, ChevronRight, Shield, X, Radio } from 'lucide-react';

import './Groups.css';
export default function Groups() {
  const [groups, setGroups] = useState<Group[]>([]);
  const [myGroups, setMyGroups] = useState<Group[]>([]);
  const { user } = useAuth();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [accessType, setAccessType] = useState<GroupAccessType>('open');
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'discover' | 'my'>('my');
  const navigate = useNavigate();

  const fetchGroups = useCallback(async () => {
    if (!user) return;
    
    try {
      setLoading(true);
      const [allGroups, myGroups] = await Promise.all([
        api.get(`/api/groups?userId=${user.userId}`),
        api.get(`/api/groups/my/${user.userId}`)
      ]);
      
      setGroups(allGroups);
      setMyGroups(myGroups);
    } catch (error) {
      console.error('Failed to fetch groups:', error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchGroups();
  }, [fetchGroups]);

  const handleCreateGroup = async () => {
    try {
      if (!user) {
        alert('You must be logged in to create a group');
        return;
      }
      
      if (!name.trim() || !description.trim()) {
        alert('Please fill in all required fields');
        return;
      }

      setLoading(true);
      
      const newGroup = await api.post('/api/groups', {
        name,
        description,
        accessType,
        createdBy: user.userId
      });
      
      setMyGroups(prev => [newGroup, ...prev]);
      if (accessType === 'open') {
        setGroups(prev => [newGroup, ...prev]);
      }
      resetForm();
      setShowForm(false);
    } catch (error) {
      console.error('Failed to create group:', error);
      alert('Failed to create group. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleJoinGroup = async (groupId: number) => {
    try {
      if (!user) return;
      
      await api.post(`/api/groups/${groupId}/join`, {
        userId: user.userId
      });
      
      fetchGroups();
    } catch (error) {
      console.error('Failed to join group:', error);
      alert(apiErrorMessage(error, 'Failed to join group'));
    }
  };

  const handleLeaveGroup = async (groupId: number) => {
    try {
      if (!user) return;
      
      await api.delete(`/api/groups/${groupId}/leave`, { userId: user.userId });
      
      fetchGroups();
    } catch (error) {
      console.error('Failed to leave group:', error);
      alert(apiErrorMessage(error, 'Failed to leave group'));
    }
  };

  const resetForm = () => {
    setName('');
    setDescription('');
    setAccessType('open');
  };

  const displayGroups = activeTab === 'my' ? myGroups : groups;

  return (
    <div className="groups__page container">
      <div className="page-header">
        <div className="corner-accent corner-accent--purple" />
        <div className="page-header__text">
          <h1 className="groups__title">Coalitions</h1>
          <p className="groups__subtitle">Form Alliances & Secure Private Sectors</p>
        </div>
        <div className="groups__header-actions">
          <div className="groups__tabs">
            <button 
              onClick={() => setActiveTab('my')}
              className={`groups__tab ${activeTab === 'my' ? "groups__tab-active" : "groups__tab-idle"}`}
            >
              My Units
            </button>
            <button 
              onClick={() => setActiveTab('discover')}
              className={`groups__tab ${activeTab === 'discover' ? "groups__tab-active" : "groups__tab-idle"}`}
            >
              Recruit
            </button>
          </div>
          <Button 
            onClick={() => setShowForm(!showForm)}
            className={`groups__create-button ${showForm ? "groups__create-button-open" : "groups__create-button-closed"}`}
          >
            {showForm ? <X size={20} /> : <Plus size={20} />}
          </Button>
        </div>
      </div>

      {showForm && (
        <div className="groups__form-card neo-brutal-card">
          <div className="groups__form-header">
            <h2 className="groups__form-title">Establish New Coalition</h2>
            <Shield size={20} className="groups__form-icon" />
          </div>
          <div className="groups__form-body">
            <div className="groups__fields">
              <div className="groups__field">
                <Label htmlFor="name" className="groups__label">Coalition Designation *</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="UNIT_NAME_ALPHA"
                  className="groups__name-input"
                />
              </div>
              
              <div className="groups__field">
                <Label htmlFor="description" className="groups__label">Mission Directive *</Label>
                <Textarea
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="OUTLINE THE OBJECTIVES..."
                  className="groups__description-input"
                />
              </div>
              
              <div className="groups__field">
                <Label className="groups__label">Encryption Protocol</Label>
                <div className="groups__access-options">
                  <label className={`groups__option ${accessType === 'open' ? "groups__option-open" : "groups__idle"}`}>
                    <input
                      type="radio"
                      name="accessType"
                      checked={accessType === 'open'}
                      onChange={() => setAccessType('open')}
                      className="groups__radio-input"
                    />
                    <div className={`groups__marker ${accessType === 'open' ? "groups__marker-selected" : "groups__idle"}`}>
                      {accessType === 'open' && <div className="groups__marker-dot" />}
                    </div>
                    <div>
                      <div className="groups__option-title">
                        <Globe size={12} /> Open Link
                      </div>
                      <p className="groups__option-hint">Unrestricted access for all operatives</p>
                    </div>
                  </label>

                  <label className={`groups__option ${accessType === 'invitation' ? "groups__option-invitation" : "groups__idle"}`}>
                    <input
                      type="radio"
                      name="accessType"
                      checked={accessType === 'invitation'}
                      onChange={() => setAccessType('invitation')}
                      className="groups__radio-input"
                    />
                    <div className={`groups__marker ${accessType === 'invitation' ? "groups__marker-selected" : "groups__idle"}`}>
                      {accessType === 'invitation' && <div className="groups__marker-dot" />}
                    </div>
                    <div>
                      <div className="groups__option-title">
                        <Lock size={12} /> Secure Line
                      </div>
                      <p className="groups__option-hint">Invitation protocols required</p>
                    </div>
                  </label>
                </div>
              </div>
              
              <div className="groups__form-actions">
                <Button variant="ghost" onClick={() => {
                  resetForm();
                  setShowForm(false);
                }} className="groups__cancel-button">
                  Abort
                </Button>
                <Button 
                  onClick={handleCreateGroup}
                  className="groups__submit-button"
                  disabled={loading}
                >
                  {loading ? 'Processing...' : 'Deploy Coalition →'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {loading && displayGroups.length === 0 ? (
        <div className="groups__grid">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="groups__skeleton neo-brutal-card" />
          ))}
        </div>
      ) : (
        <div className="groups__grid">
          {displayGroups.map((group) => (
            <div 
              key={group.id} 
              className="groups__group-card neo-brutal-card"
              onClick={() => navigate(`/groups/${group.id}`)}
            >
              <div className="groups__card-header">
                <div className="groups__inline-group">
                  {group.accessType === 'invitation' ? (
                    <Lock size={16} className="groups__access-icon-invitation" />
                  ) : (
                    <Globe size={16} className="groups__access-icon-open" />
                  )}
                  <span className="groups__access-label">
                    {group.accessType === 'invitation' ? 'Encrypted' : 'Public Domain'}
                  </span>
                </div>
                {group.isMember && (
                  <div className="groups__active-badge">
                    Active Operative
                  </div>
                )}
              </div>

              <div className="groups__card-body">
                <div className="groups__card-info">
                  <h3 className="groups__card-title">
                    {group.name}
                  </h3>
                  <p className="groups__card-description">
                    "{group.description}"
                  </p>
                </div>

                <div className="groups__card-meta">
                  <div className="groups__meta-left">
                    <div className="groups__inline-group">
                      <Users size={16} strokeWidth={3} />
                      <span className="groups__member-count">{group.memberCount || 0} Units</span>
                    </div>
                    <div className="groups__inline-group">
                      <div className="groups__creator-avatar-frame">
                        <Avatar className="groups__creator-avatar">
                          <AvatarImage src={group.creatorAvatarUrl || undefined} />
                          <AvatarFallback className="groups__creator-fallback">{group.creatorUsername?.[0]}</AvatarFallback>
                        </Avatar>
                      </div>
                      <span className="groups__creator-name">@{group.creatorUsername}</span>
                    </div>
                  </div>

                  <div onClick={(e) => e.stopPropagation()}>
                    {group.isMember ? (
                      group.userRole !== 'owner' && (
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => handleLeaveGroup(group.id)}
                          className="groups__withdraw-button"
                        >
                          Withdraw
                        </Button>
                      )
                    ) : (
                      group.accessType === 'open' && (
                        <Button 
                          size="sm"
                          onClick={() => handleJoinGroup(group.id)}
                          className="groups__join-button"
                        >
                          Join Op
                        </Button>
                      )
                    )}
                  </div>
                </div>
              </div>
              
              <div className="groups__card-footer">
                <span className="groups__footer-label">Est. {new Date(group.createdAt).getFullYear()}</span>
                <div className="groups__footer-link">
                  Access Sector <ChevronRight size={12} strokeWidth={3} />
                </div>
              </div>
            </div>
          ))}
          
          {displayGroups.length === 0 && (
            <div className="groups__empty neo-brutal-card">
              <div className="empty-state__icon-box">
                <Radio size={40} className="groups__empty-icon" />
              </div>
              <div>
                <p className="empty-state__title">No Active Coalitions</p>
                <p className="empty-state__text">
                  {activeTab === 'my' 
                    ? "You haven't established or joined any tactical units." 
                    : "No public alliances found in this grid."}
                </p>
              </div>
              <Button onClick={() => setShowForm(true)} className="groups__empty-button">
                Establish Protocol
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
