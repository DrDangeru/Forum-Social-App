import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './ui/select';
import { 
  Pencil, 
  Save, 
  X, 
  Plus, 
  Upload, 
  Image as ImageIcon, 
  Trash2, 
  Shield, 
  Briefcase, 
  User, 
  MapPin, 
  Heart, 
  Dog, 
  History,
  Lock,
  Monitor,
  Smartphone,
  AlertTriangle,
  Zap,
  Globe,
  Terminal,
  Calendar
} from 'lucide-react';
import type { Profile, LoginHistory, IpRestrictionSettings, PersonalDetailsProps } from '../types/clientTypes';
import { useProfile } from '../hooks/useProfile';
import { Avatar, AvatarImage, AvatarFallback } from './ui/avatar';
import { useParams } from 'react-router';
import { SendFriendRequest } from './FriendRequests';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../hooks/useAuth';
import { Textarea } from './ui/textarea';

import './PersonalDetails.css';
const PersonalDetailsPage: React.FC<PersonalDetailsProps> = ({ isOwner }) => {
  const { profile, updateProfile } = useProfile();
  const [isEditing, setIsEditing] = useState(false);
  const { userId } = useParams<{ userId: string }>();
  const { user } = useAuth();
  const [details, setDetails] = useState<Profile>(
    profile || {
      userId: '',
      firstName: '',
      lastName: '',
      username: '',
      bio: '',
      location: '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      socialLinks: null,
      relationshipStatus: null,
      interests: [],
      hobbies: [],
      pets: [],
      avatarUrl: null,
      galleryImages: []
    }
  );

  // Update details when profile changes
  useEffect(() => {
    if (profile) {
      setDetails(profile);
      setGalleryImages(profile.galleryImages || []);
    }
  }, [profile]);

  const handleChange = (field: string, value: any) => {
    setDetails((prevDetails) => {
      // Handle nested properties (e.g., 'profile.relationshipStatus')
      if (field.includes('.')) {
        const [parent, child] = field.split('.');
        const parentValue: unknown = prevDetails[parent as keyof Profile];
        return {
          ...prevDetails,
          [parent]: {
            ...(typeof parentValue === 'object' && parentValue !== null ? parentValue : {}),
            [child]: value
          }
        };
      }
      
      // Handle top-level properties
      return {
        ...prevDetails,
        [field]: value,
      };
    });
  }; // Updated to handle nested properties
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const [galleryImages, setGalleryImages] = useState<string[]>(details.galleryImages || []);
  const [isUploading, setIsUploading] = useState(false);

  // Account Settings state
  const [loginHistory, setLoginHistory] = useState<LoginHistory[]>([]);
  const [ipSettings, setIpSettings] = useState<IpRestrictionSettings | null>(null);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  // Fetch account settings data
  const fetchSettingsData = useCallback(async () => {
    if (!isOwner || !user) return;
    setSettingsError(null);
    try {
      const [historyRes, settingsRes] = await Promise.all([
        fetch('/api/settings/login-history', { credentials: 'include' }),
        fetch('/api/settings/ip-restriction', { credentials: 'include' })
      ]);

      if (!historyRes.ok || !settingsRes.ok) {
        throw new Error('Failed to fetch settings');
      }

      const historyData = await historyRes.json();
      const settingsData = await settingsRes.json();

      setLoginHistory(historyData.history || []);
      setIpSettings(settingsData);
    } catch (err) {
      setSettingsError('Failed to load account settings');
      console.error('Error fetching settings:', err);
    }
  }, [isOwner, user]);

  useEffect(() => {
    fetchSettingsData();
  }, [fetchSettingsData]);

  const handleToggleIpRestriction = async () => {
    if (!ipSettings) return;
    
    setActionLoading(true);
    setSettingsError(null);
    
    try {
      const endpoint = ipSettings.ipRestricted 
        ? '/api/settings/ip-restriction/disable'
        : '/api/settings/ip-restriction/enable';
      
      const response = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include'
      });

      if (!response.ok) {
        throw new Error('Failed to update IP restriction');
      }

      const data = await response.json();
      setIpSettings({
        ...ipSettings,
        ipRestricted: data.ipRestricted,
        allowedIp: data.allowedIp
      });
    } catch (err) {
      setSettingsError('Failed to update IP restriction');
      console.error('Error updating IP restriction:', err);
    } finally {
      setActionLoading(false);
    }
  };

  const parseUserAgent = (ua: string | null): { name: string; icon: any } => {
    if (!ua) return { name: 'Unknown device', icon: Monitor };
    if (ua.includes('Windows')) return { name: 'Windows', icon: Monitor };
    if (ua.includes('Mac')) return { name: 'macOS', icon: Monitor };
    if (ua.includes('Linux')) return { name: 'Linux', icon: Monitor };
    if (ua.includes('Android')) return { name: 'Android', icon: Smartphone };
    if (ua.includes('iPhone') || ua.includes('iPad')) return { name: 'iOS', icon: Smartphone };
    return { name: 'Unknown device', icon: Monitor };
  };

  const handleProfilePicUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !user?.userId) return;
    
    try {
      setIsUploading(true);
      
      // Create form data for upload - use a single file
      const formData = new FormData();
      formData.append('files', file);
      
      console.log('Uploading profile picture:', {
        userId: user.userId,
        fileName: file.name,
        fileSize: file.size,
        fileType: file.type
      });
      
      // Upload file to server - don't specify content-type, let browser set it
      const uploadData = await api.post(`/api/upload/${user.userId}`, formData);
      console.log('Profile picture upload response:', uploadData);
      
      if (!uploadData.files || uploadData.files.length === 0) {
        throw new Error('No files were uploaded');
      }
      
      // Get the file info from the response
      const fileInfo = uploadData.files[0];
      
      // Get the server-relative path for the avatar
      // Standardize to use /uploads prefix
      const filePath = fileInfo.path ? 
        (fileInfo.path.startsWith('/uploads') ? fileInfo.path : `/uploads/${user.userId}/${fileInfo.filename}`) : 
        `/uploads/${user.userId}/${fileInfo.filename}`;
      
      // Save the profile immediately to persist the change
      const updatedDetails = {
        ...details,
        avatarUrl: filePath
      };
      await updateProfile(updatedDetails);
      console.log('Profile updated with new avatar:', filePath);
      
    } catch (error) {
      console.error('Failed to upload profile picture:', error);
      if (error instanceof ApiError) {
        console.error('Server response error:', error.data);
      }
    } finally {
      setIsUploading(false);
    }
  };

  const handleGalleryUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0 || !user?.userId) return;
    
    try {
      setIsUploading(true);
      
      // Create form data for upload
      const formData = new FormData();
      Array.from(files).forEach(file => {
        formData.append('files', file);
      });
      
      console.log('Uploading gallery images:', Array.from(files).map(file => ({
        fileName: file.name,
        fileSize: file.size,
        fileType: file.type
      })));
      
      // Upload files to server - let browser set the Content-Type header
      const galleryData = await api.post(`/api/upload/${user.userId}`, formData);
      console.log('Gallery upload response:', galleryData);
      
      if (galleryData.files && galleryData.files.length > 0) {
        // Add the server-relative paths to the gallery
        const newPaths = galleryData.files
          .filter((file: any) => file && (file.path || file.filename))
          .map((file: any) => file.path || `/uploads/${user.userId}/${file.filename}`);
        
        if (newPaths.length > 0) {
          const updatedGallery = [...galleryImages, ...newPaths];
          setGalleryImages(updatedGallery);
          
          // Save the profile immediately to persist the change
          const updatedDetails = {
            ...details,
            galleryImages: updatedGallery
          };
          await updateProfile(updatedDetails);
          console.log('Profile updated with new gallery images:', newPaths);
        }
      }
    } catch (error) {
      console.error('Failed to upload gallery images:', error);
      if (error instanceof ApiError) {
        console.error('Server response error:', error.data);
      }
    } finally {
      setIsUploading(false);
    }
  };

  const removeGalleryImage = async (index: number) => {
    const updatedGallery = galleryImages.filter((_, i) => i !== index);
    setGalleryImages(updatedGallery);
    
    // Save the profile immediately to persist the change
    try {
      const updatedDetails = {
        ...details,
        galleryImages: updatedGallery
      };
      await updateProfile(updatedDetails);
      console.log('Profile updated after removing gallery image');
    } catch (error) {
      console.error('Failed to update profile after removing gallery image:', error);
    }
  };

  const handleSave = async () => {
    setIsEditing(false);
    try {
      // Include gallery images in the profile update
      const updatedDetails = {
        ...details,
        galleryImages
      };
      console.log('Saving profile with data:', updatedDetails);
      await updateProfile(updatedDetails);
    } catch (error) {
      console.error('Failed to update profile:', error);
    }
  };

  const handleCancel = () => {
    setIsEditing(false);
    setDetails(profile || {
      userId: '',
      firstName: '',
      lastName: '',
      username: '',
      bio: '',
      location: '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      socialLinks: null,
      relationshipStatus: null,
      interests: [],
      hobbies: [],
      pets: [],
      avatarUrl: null,
      galleryImages: []
    });
    setGalleryImages(profile?.galleryImages || []);
  };

  return (
    <div className="personal-details__page container">
      <div className="personal-details__card neo-brutal-card">
        <div className="personal-details__card-header">
          <div>
            <h1 className="personal-details__title">Personal_Dossier</h1>
            <p className="personal-details__subtitle">Operational Personnel Records</p>
          </div>
          <div className="personal-details__header-controls">
            {isOwner ? (
              <div className="personal-details__edit-actions">
                {!isEditing ? (
                  <Button 
                    variant="outline" 
                    onClick={() => setIsEditing(true)}
                    className="personal-details__edit-button"
                  >
                    <Pencil size={16} className="personal-details__button-icon" />
                    Modify Entry
                  </Button>
                ) : (
                  <>
                    <Button 
                      variant="outline" 
                      onClick={handleSave}
                      className="personal-details__save-button"
                    >
                      <Save size={16} className="personal-details__button-icon" />
                      Commit Changes
                    </Button>
                    <Button 
                      variant="destructive" 
                      onClick={handleCancel}
                      className="personal-details__cancel-button"
                    >
                      <X size={16} className="personal-details__button-icon" />
                      Abort
                    </Button>
                  </>
                )}
              </div>
            ) : (
              userId && <SendFriendRequest userId={userId} />
            )}
          </div>
        </div>

        <div className="personal-details__body">
          {/* Profile Picture Section */}
          <div className="personal-details__profile">
            <div className="personal-details__avatar-wrap">
              <div className="personal-details__avatar-frame">
                <Avatar className="personal-details__avatar">
                  {details.avatarUrl ? (
                    <AvatarImage src={details.avatarUrl} alt="Profile" className="personal-details__avatar-image" />
                  ) : (
                    <AvatarFallback className="personal-details__avatar-fallback">
                      {details.firstName?.[0]}{details.lastName?.[0]}
                    </AvatarFallback>
                  )}
                </Avatar>
              </div>
              {isEditing && (
                <button 
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading}
                  className="personal-details__avatar-upload"
                >
                  <Upload size={24} strokeWidth={3} />
                </button>
              )}
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleProfilePicUpload}
                accept="image/*"
                className="personal-details__file-input"
              />
            </div>

            <div className="personal-details__identity">
              <div className="personal-details__name-block">
                <span className="personal-details__caption">Subject Designation</span>
                <h2 className="personal-details__full-name">
                  {details.firstName} {details.lastName}
                </h2>
                <p className="personal-details__username">@{details.username}</p>
              </div>
              
              <div className="personal-details__bio-wrap">
                {isEditing ? (
                  <div className="personal-details__field">
                    <Label htmlFor="bio" className="form-label">Transmission Summary (Bio)</Label>
                    <Input
                      id="bio"
                      value={details.bio || ''}
                      onChange={(e) => handleChange('bio', e.target.value)}
                      className="personal-details__bio-input"
                      placeholder="ENTER_SITREP..."
                    />
                  </div>
                ) : (
                  <div className="personal-details__bio">
                    <div className="personal-details__bio-label">SITREP</div>
                    <p className="personal-details__bio-text">
                      "{details.bio || 'NO_TRANSMISSION_DATA_RECORDED.'}"
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Basic & Work Info Grid */}
          <div className="personal-details__sections">
            <div className="personal-details__section-card neo-brutal-card">
              <div className="personal-details__section-header">
                <h3 className="personal-details__section-title">
                  <User size={20} /> Bio-Data
                </h3>
              </div>
              <div className="personal-details__section-body">
                {isEditing ? (
                  <div className="personal-details__stack">
                    <div className="personal-details__row-grid">
                      <div className="personal-details__field">
                        <Label htmlFor="firstName" className="personal-details__field-label">First Name</Label>
                        <Input id="firstName" value={details.firstName || ''} onChange={(e) => handleChange('firstName', e.target.value)} />
                      </div>
                      <div className="personal-details__field">
                        <Label htmlFor="lastName" className="personal-details__field-label">Last Name</Label>
                        <Input id="lastName" value={details.lastName || ''} onChange={(e) => handleChange('lastName', e.target.value)} />
                      </div>
                    </div>
                    <div className="personal-details__field">
                      <Label htmlFor="username" className="personal-details__field-label">Callsign</Label>
                      <Input id="username" value={details.username || ''} onChange={(e) => handleChange('username', e.target.value)} />
                    </div>
                    <div className="personal-details__row-grid">
                      <div className="personal-details__field">
                        <Label htmlFor="age" className="personal-details__field-label">Age</Label>
                        <Input id="age" type="number" value={details.age || ''} onChange={(e) => handleChange('age', parseInt(e.target.value) || undefined)} />
                      </div>
                      <div className="personal-details__field">
                        <Label htmlFor="location" className="personal-details__field-label">Coordinates</Label>
                        <Input id="location" value={details.location || ''} onChange={(e) => handleChange('location', e.target.value)} />
                      </div>
                    </div>
                    <div className="personal-details__field">
                      <Label htmlFor="region" className="personal-details__field-label-accent">Operational Sector (Region)</Label>
                      <Input id="region" value={details.region || ''} onChange={(e) => handleChange('region', e.target.value.toUpperCase())} placeholder="US, UK, NYC..." />
                    </div>
                    <div className="personal-details__field">
                      <Label htmlFor="relationshipStatus" className="personal-details__field-label">Uplink Status</Label>
                      <Select value={details.relationshipStatus || ''} onValueChange={(value) => handleChange('relationshipStatus', value)}>
                        <SelectTrigger id="relationshipStatus" className="personal-details__select-control">
                          <SelectValue placeholder="STATUS_SELECT" />
                        </SelectTrigger>
                        <SelectContent className="personal-details__select-control">
                          <SelectItem value="Single">UNATTACHED</SelectItem>
                          <SelectItem value="In a relationship">LINKED</SelectItem>
                          <SelectItem value="Married">ENCRYPTED_BOND</SelectItem>
                          <SelectItem value="Prefer not to say">CLASSIFIED</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                ) : (
                  <div className="personal-details__stack">
                    {[
                      { label: 'Coordinates', value: details.location, icon: MapPin },
                      { label: 'Sector', value: details.region, icon: Globe },
                      { label: 'Age', value: details.age, icon: Calendar },
                      { label: 'Uplink', value: details.relationshipStatus, icon: Zap },
                    ].map((item, i) => (
                      <div key={i} className="personal-details__info-row">
                        <div className="personal-details__inline-group">
                          <div className="personal-details__info-icon-box">
                            <item.icon className="personal-details__info-icon" />
                          </div>
                          <span className="personal-details__caption">{item.label}</span>
                        </div>
                        <span className="personal-details__info-value">{item.value || 'CLASSIFIED'}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="personal-details__section-card neo-brutal-card">
              <div className="personal-details__work-header">
                <h3 className="personal-details__section-title">
                  <Briefcase size={20} /> Operational Sector
                </h3>
              </div>
              <div className="personal-details__work-body">
                {isEditing ? (
                  <div className="personal-details__stack">
                    <div className="personal-details__field">
                      <Label htmlFor="occupation" className="personal-details__field-label">Primary Role</Label>
                      <Input id="occupation" value={details.occupation || ''} onChange={(e) => handleChange('occupation', e.target.value)} placeholder="E.G. INFILTRATOR" />
                    </div>
                    <div className="personal-details__field">
                      <Label htmlFor="company" className="personal-details__field-label">Coalition Hub (Company)</Label>
                      <Input id="company" value={details.company || ''} onChange={(e) => handleChange('company', e.target.value)} placeholder="E.G. THE_GRID" />
                    </div>
                  </div>
                ) : (
                  <div className="personal-details__work-view">
                    <div className="personal-details__work-icon-box">
                      <Terminal size={40} className="personal-details__work-icon" />
                      <div>
                        <p className="personal-details__work-label">Current Role</p>
                        <p className="personal-details__work-role">{details.occupation || 'UNASSIGNED'}</p>
                      </div>
                      <div className="personal-details__work-company">
                        <p className="personal-details__work-label">Deployed At</p>
                        <p className="personal-details__work-company-value">{details.company || 'FREE_AGENT'}</p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Interests & Training */}
          <div className="personal-details__sections">
            <div className="personal-details__section-card neo-brutal-card">
              <div className="personal-details__hobbies-header">
                <h3 className="personal-details__section-title">
                  <Heart size={20} /> Field Training (Hobbies)
                </h3>
              </div>
              <div className="personal-details__hobbies-body">
                {isEditing ? (
                  <div className="personal-details__field">
                    <Label htmlFor="hobbies" className="personal-details__field-label">Training Modules (Comma-Separated)</Label>
                    <Textarea
                      id="hobbies"
                      value={details.hobbies?.join(', ') || ''}
                      onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => handleChange('hobbies', e.target.value.split(',').map((h: string) => h.trim()).filter((h: string) => h))}
                      placeholder="PARKOUR, CRYPTOGRAPHY, DRONE_PILOTING..."
                      className="personal-details__hobbies-input"
                    />
                  </div>
                ) : (
                  <div className="personal-details__hobby-list">
                    {details.hobbies?.length ? 
                      details.hobbies.map((hobby, index) => (
                        <div key={index} className="personal-details__hobby-chip">
                          {hobby}
                        </div>
                      )) : 
                      <p className="personal-details__empty-note">No field training recorded.</p>
                    }
                  </div>
                )}
              </div>
            </div>

            <div className="personal-details__section-card neo-brutal-card">
              <div className="personal-details__pets-header">
                <h3 className="personal-details__section-title">
                  <Dog size={20} /> Biological Units (Pets)
                </h3>
              </div>
              <div className="personal-details__pets-body">
                {isEditing ? (
                  <div className="personal-details__stack">
                    {details.pets?.map((pet, index) => (
                      <div key={index} className="personal-details__pet-form-row">
                        <div className="personal-details__pet-field">
                          <Label className="personal-details__pet-label">Species</Label>
                          <Input value={pet.type} onChange={(e) => {
                            const newPets = [...(details.pets || [])];
                            newPets[index] = { ...pet, type: e.target.value };
                            setDetails({ ...details, pets: newPets });
                          }} className="personal-details__pet-input" />
                        </div>
                        <div className="personal-details__pet-field">
                          <Label className="personal-details__pet-label">Codename</Label>
                          <Input value={pet.name} onChange={(e) => {
                            const newPets = [...(details.pets || [])];
                            newPets[index] = { ...pet, name: e.target.value };
                            setDetails({ ...details, pets: newPets });
                          }} className="personal-details__pet-input" />
                        </div>
                        <Button variant="ghost" size="sm" onClick={() => {
                          const newPets = details.pets?.filter((_, i) => i !== index);
                          setDetails({ ...details, pets: newPets });
                        }} className="personal-details__pet-remove"><X size={16} /></Button>
                      </div>
                    ))}
                    <Button variant="outline" onClick={() => setDetails({ ...details, pets: [...(details.pets || []), { type: '', name: '' }] })} className="personal-details__pet-add">
                      <Plus size={16} className="personal-details__button-icon" /> Recruit Pet Unit
                    </Button>
                  </div>
                ) : (
                  <div className="personal-details__pet-list">
                    {details.pets?.length ? 
                      details.pets.map((pet, index) => (
                        <div key={index} className="personal-details__pet-card">
                          <div className="personal-details__pet-icon-box">
                            <Dog size={16} />
                          </div>
                          <div>
                            <p className="personal-details__pet-name">{pet.name}</p>
                            <p className="personal-details__pet-type">{pet.type}</p>
                          </div>
                        </div>
                      )) : 
                      <p className="personal-details__empty-note">No bio-units assigned.</p>
                    }
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Asset Terminal (Gallery) */}
          <div className="personal-details__card neo-brutal-card">
            <div className="personal-details__gallery-header">
              <h3 className="personal-details__gallery-title">
                <ImageIcon size={24} /> Visual Asset Terminal
              </h3>
              {isEditing && (
                <Button 
                  onClick={() => galleryInputRef.current?.click()}
                  disabled={isUploading}
                  className="personal-details__gallery-add"
                >
                  <Plus size={16} strokeWidth={3} className="personal-details__button-icon" /> Add Assets
                </Button>
              )}
              <input type="file" ref={galleryInputRef} onChange={handleGalleryUpload} accept="image/*" multiple className="personal-details__file-input" />
            </div>
            <div className="personal-details__gallery-body">
              {galleryImages.length === 0 ? (
                <div className="personal-details__gallery-empty">
                  <ImageIcon size={64} strokeWidth={1} className="personal-details__gallery-empty-icon" />
                  <p className="personal-details__gallery-empty-text">Inventory Depleted</p>
                </div>
              ) : (
                <div className="personal-details__gallery-grid">
                  {galleryImages.map((image, index) => (
                    <div key={index} className="personal-details__gallery-item neo-brutal-card">
                      <img src={image} alt={`Gallery ${index}`} className="personal-details__gallery-image" />
                      {isEditing && (
                        <div className="personal-details__gallery-overlay">
                          <Button 
                            variant="destructive" 
                            size="sm" 
                            onClick={() => removeGalleryImage(index)}
                            className="personal-details__gallery-delete"
                          >
                            <Trash2 size={16} className="personal-details__button-icon" /> Scrap
                          </Button>
                        </div>
                      )}
                      <div className="personal-details__gallery-tag">
                        ASSET_{index.toString().padStart(3, '0')}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Account Security (Owner Only) */}
          {isOwner && (
            <div className="personal-details__security">
              <div className="personal-details__security-header">
                <h3 className="personal-details__security-title">
                  <Shield size={40} strokeWidth={3} className="personal-details__accent-icon" />
                  Security Protocols
                </h3>
                <div className="section-rule" />
              </div>

              {settingsError && (
                <div className="personal-details__security-error">
                  <AlertTriangle size={20} />
                  PROTOCOL_ERROR: {settingsError}
                </div>
              )}

              <div className="personal-details__security-layout">
                <div className="personal-details__lock-column">
                  <div className="personal-details__lock-card neo-brutal-card">
                    <div className="personal-details__lock-card-header">
                      <h4 className="personal-details__lock-card-title">Coordinate Lock</h4>
                    </div>
                    <div className="personal-details__lock-body">
                      <div className="personal-details__ip-grid">
                        <div className="personal-details__ip-box">
                          <span className="personal-details__ip-label">Current Coordinate</span>
                          <div className="personal-details__ip-value-row">
                            <Globe size={16} className="personal-details__accent-icon" />
                            <span className="personal-details__ip-value">{ipSettings?.currentIp || 'DETECTING...'}</span>
                          </div>
                        </div>
                        {ipSettings?.ipRestricted && (
                          <div className="personal-details__ip-box-allowed">
                            <span className="personal-details__ip-label">Authorized Coordinate</span>
                            <div className="personal-details__ip-value-row">
                              <Lock size={16} className="personal-details__ip-icon-allowed" />
                              <span className="personal-details__ip-value">{ipSettings.allowedIp}</span>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="personal-details__lock-toggle-card neo-glass-card">
                        <div className="personal-details__lock-toggle-info">
                          <p className="personal-details__lock-toggle-title">Restrict access to current coordinate only</p>
                          <p className="personal-details__lock-toggle-text">
                            {ipSettings?.ipRestricted 
                              ? 'PROTOCOL_ACTIVE: Access restricted to whitelisted IP.'
                              : 'PROTOCOL_INACTIVE: Multi-coordinate access enabled.'}
                          </p>
                        </div>
                        <Button
                          onClick={handleToggleIpRestriction}
                          disabled={actionLoading}
                          className={`personal-details__lock-toggle-button ${ipSettings?.ipRestricted ? 'personal-details__lock-toggle-disable' : 'personal-details__lock-toggle-enable'}`}
                        >
                          {actionLoading ? 'PROCESSING...' : ipSettings?.ipRestricted ? 'DISABLE_LOCK' : 'ENABLE_LOCK'}
                        </Button>
                      </div>

                      {ipSettings?.ipRestricted && (
                        <div className="personal-details__warning">
                          <AlertTriangle size={20} className="personal-details__warning-icon" />
                          <p className="personal-details__warning-text">
                            WARNING: Ensure your coordinate is static. If your network endpoint changes, authentication will fail.
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="personal-details__history-column">
                  <div className="personal-details__history-card neo-brutal-card">
                    <div className="personal-details__history-header">
                      <h4 className="personal-details__history-title">
                        <History size={20} /> Access Log
                      </h4>
                    </div>
                    <div className="personal-details__history-list">
                      {loginHistory.length === 0 ? (
                        <p className="personal-details__history-empty">No log data found.</p>
                      ) : (
                        loginHistory.slice(0, 10).map((entry) => {
                          const device = parseUserAgent(entry.userAgent);
                          const isCurrent = ipSettings?.currentIp === entry.ipAddress;
                          return (
                            <div key={entry.id} className={`personal-details__history-entry ${isCurrent ? "personal-details__history-entry-current" : "personal-details__history-entry-past"}`}>
                              <div className="personal-details__inline-group">
                                <div className="personal-details__history-icon-box">
                                  <device.icon className="personal-details__info-icon" />
                                </div>
                                <div className="personal-details__history-info">
                                  <p className="personal-details__history-device">{device.name}</p>
                                  <p className="personal-details__history-ip">{entry.ipAddress}</p>
                                </div>
                              </div>
                              <div className="personal-details__history-time">
                                <p className="personal-details__history-time-label">TIMESTAMP</p>
                                <p className="personal-details__history-date">{new Date(entry.createdAt).toLocaleDateString()}</p>
                                <p className="personal-details__history-clock">{new Date(entry.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</p>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                    <div className="personal-details__history-footer">
                      <span className="personal-details__history-footer-text">Monitoring Active</span>
                      <Zap size={12} className="personal-details__history-footer-icon" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PersonalDetailsPage;
