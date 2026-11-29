import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router';
import { useAuth } from '../hooks/useAuth';
import { useFriends } from '../hooks/useFriends';
import { api } from '../lib/api';
import type { Profile } from '../types/clientTypes';
import { Button } from './ui/button';
import UserTopics from './UserTopics';

import './ProfilePage.css';
const ProfilePage: React.FC = () => {
  const { userId } = useParams<{ userId: string }>();
  const { user } = useAuth();
  const { isFriend, sendFriendRequest, getFriendRequestStatus } = useFriends();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const data = await api.get<Profile>(`/api/profile/${userId}`);
        setProfile(data);
      } catch (err) {
        setError('Failed to load profile');
        console.error('Error fetching profile:', err);
      } finally {
        setLoading(false);
      }
    };

    if (userId) {
      fetchProfile();
    }
  }, [userId]);

  const handleStartTopic = () => {
    navigate('/topics');
  };

  const handleShareDossier = async () => {
    try {
      await navigator.clipboard?.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy profile link:', err);
    }
  };

  if (loading) return (
    <div className="loading-state">
      <div className="loading-state__spinner" />
      <p className="loading-state__text">Loading Dossier...</p>
    </div>
  );

  if (error || !profile) {
    return (
      <div className="error-state">
        <div className="error-state__card neo-brutal-card">
          <div className="profile-page__denied-icon">🚫</div>
          <h2 className="error-state__title">Access Denied</h2>
          <p className="error-state__text">{error || 'Target profile is encrypted or non-existent.'}</p>
          <Button onClick={() => navigate('/')} className="dark-button">
            Return to HQ
          </Button>
        </div>
      </div>
    );
  }

  const userBasicInfo = {
    firstName: profile.firstName,
    lastName: profile.lastName,
    username: profile.username,
    avatarUrl: profile.avatarUrl
  };

  // Check if the current user can view topics (own profile or friend)
  const canViewTopics = user?.userId === userId || (userId && isFriend(userId));

  return (
    <div className="profile-page__page container">
      {/* Profile Header */}
      <div className="profile-page__header-card neo-brutal-card">
        <div className="profile-page__header-corner" />
        
        <div className="profile-page__header-body">
          <div className="profile-page__avatar-wrap">
            <div className="profile-page__avatar-frame">
              <img
                src={userBasicInfo.avatarUrl || '/default-avatar.png'}
                alt="Profile avatar"
                className="profile-page__avatar"
              />
            </div>
          </div>
          
          <div className="profile-page__identity">
            <div>
              <div className="profile-page__role-badge">
                Operational Operative
              </div>
              <h1 className="profile-page__name">
                {userBasicInfo.firstName} {userBasicInfo.lastName}
              </h1>
              <p className="profile-page__username">@{userBasicInfo.username}</p>
            </div>

            {profile.bio && (
              <div className="profile-page__bio">
                <p className="profile-page__bio-text">"{profile.bio}"</p>
              </div>
            )}

            <div className="profile-page__actions">
              {userId && !isFriend(userId) && user?.userId !== userId && (
                <Button
                  onClick={() => sendFriendRequest(userId)}
                  disabled={getFriendRequestStatus(userId) !== 'none'}
                  className="profile-page__recruit-button"
                >
                  {getFriendRequestStatus(userId) === 'sent'
                    ? 'Uplink Pending'
                    : getFriendRequestStatus(userId) === 'received'
                      ? 'Request Incoming'
                      : 'Recruit Operative'}
                </Button>
              )}
              {user?.userId === userId && (
                <Button 
                  onClick={handleStartTopic} 
                  className="profile-page__message-button"
                >
                  Broadcast Intel
                </Button>
              )}
              <Button
                variant="outline"
                onClick={handleShareDossier}
                className="profile-page__share-button"
              >
                {copied ? 'Link Copied' : 'Share Dossier'}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Profile Details Grid */}
      <div className="profile-page__columns">
        {/* Personal Info */}
        <div className="profile-page__info-card neo-brutal-card">
          <div className="profile-page__info-header">
            <h2 className="profile-page__section-title">Bio-Data</h2>
          </div>
          <div className="profile-page__info-list">
            {[
              { label: 'Age', value: profile.age },
              { label: 'Location', value: profile.location },
              { label: 'Status', value: profile.relationshipStatus },
              { label: 'Sector', value: profile.occupation ? `${profile.occupation}${profile.company ? ` @ ${profile.company}` : ''}` : null }
            ].map((item, i) => (
              <div key={i} className="profile-page__info-row">
                <span className="profile-page__info-label">{item.label}</span>
                <span className="profile-page__info-value">{item.value || 'CLASSIFIED'}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Interests & Hobbies */}
        <div className="profile-page__interests-card neo-brutal-card">
          <div className="profile-page__interests-header">
            <h2 className="profile-page__section-title">Operational Interests</h2>
          </div>
          <div className="profile-page__interests-body">
            <div className="profile-page__interest-group">
              <h3 className="profile-page__group-title">Specialties</h3>
              <div className="profile-page__chips">
                {profile.interests && Array.isArray(profile.interests) && profile.interests.length > 0 ? (
                  profile.interests.map((int, i) => (
                    <span key={i} className="profile-page__chip">{int}</span>
                  ))
                ) : <span className="profile-page__empty-note">No specialties listed.</span>}
              </div>
            </div>
            
            <div className="profile-page__interest-group">
              <h3 className="profile-page__group-title">Field Training</h3>
              <div className="profile-page__chips">
                {profile.hobbies && Array.isArray(profile.hobbies) && profile.hobbies.length > 0 ? (
                  profile.hobbies.map((hob, i) => (
                    <span key={i} className="profile-page__chip-hobby">{hob}</span>
                  ))
                ) : <span className="profile-page__empty-note">No training logged.</span>}
              </div>
            </div>

            {profile.pets && Array.isArray(profile.pets) && profile.pets.length > 0 && (
              <div className="profile-page__pets-group">
                <h3 className="profile-page__group-title">K9 & Avian Units</h3>
                <div className="profile-page__pets">
                  {profile.pets.map((pet: { name: string }, i) => (
                    <div key={i} className="profile-page__pet">
                      <div className="profile-page__pet-marker" />
                      <span className="profile-page__pet-name">{pet.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Photo Gallery */}
        {profile.galleryImages && profile.galleryImages.length > 0 && (
          <div className="profile-page__gallery-card neo-brutal-card">
            <div className="profile-page__gallery-header">
              <h2 className="profile-page__gallery-title">Visual Intel</h2>
              <span className="profile-page__gallery-count">{profile.galleryImages.length} EXPOSURES</span>
            </div>
            <div className="profile-page__gallery-body">
              <div className="profile-page__gallery-grid">
                {profile.galleryImages.map((imageUrl: string, index: number) => (
                  <div key={index} className="profile-page__gallery-item">
                    <img
                      src={imageUrl}
                      alt={`Gallery image ${index + 1}`}
                      className="profile-page__gallery-image"
                    />
                    <div className="profile-page__gallery-tag">INTEL_0{index + 1}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* User Topics Section */}
      {canViewTopics && userId && (
        <div className="profile-page__reports">
          <div className="profile-page__reports-header">
            <h2 className="profile-page__reports-title">Field Reports</h2>
            <div className="section-rule" />
          </div>
          <UserTopics 
            userId={userId} 
            showCreateButton={user?.userId === userId}
            onCreateTopic={handleStartTopic}
          />
        </div>
      )}
    </div>
  );
};

export default ProfilePage;
