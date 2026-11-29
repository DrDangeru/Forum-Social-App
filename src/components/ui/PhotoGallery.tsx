import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { useAuth } from '../../hooks/useAuth';
import { useProfile } from '../../hooks/useProfile';
import { useDropzone } from 'react-dropzone';
import { Trash2, User, Upload, Image as ImageIcon, Camera, ShieldCheck, Zap, ArrowLeft, RefreshCw, X } from 'lucide-react';
import type { UserPhoto } from '../../types/clientTypes';
import { Button } from './button';
import { useNavigate } from 'react-router';
import './PhotoGallery.css';

export default function PhotoGalleryPage() {
  const { user } = useAuth();
  const { profile, setCurrentProfile } = useProfile();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const activeAvatarUrl = profile?.avatarUrl || user?.avatarUrl;

  // Fetch user's photos
  const { data: photos = [], isLoading } = useQuery({
    queryKey: ['userPhotos', user?.userId],
    queryFn: async () => {
      if (!user?.userId) return [];
      const data = await api.get<UserPhoto[]>(`/api/files/${user.userId}`);
      return data;
    },
    enabled: !!user?.userId
  });

  // File upload mutation
  const uploadMutation = useMutation({
    mutationFn: async (files: File[]) => {
      const formData = new FormData();
      files.forEach(file => formData.append('files', file));
      const data = await api.post(`/api/upload/${user?.userId}`, formData);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['userPhotos', user?.userId] });
    }
  });

  // Set profile picture mutation
  const setProfilePicMutation = useMutation({
    mutationFn: async (filePath: string) => {
      await api.patch(`/api/users/${user?.userId}/profile-pic`, { filePath });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user'] });
      if (user?.userId) {
        setCurrentProfile(user.userId);
      }
    }
  });

  // Delete photo mutation
  const deletePhotoMutation = useMutation({
    mutationFn: async (fileId: number) => {
      await api.delete(`/api/files/${fileId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['userPhotos', user?.userId] });
    }
  });

  // Dropzone configuration
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: { 'image/*': [] },
    maxFiles: 3,
    onDrop: (files: File[]) => uploadMutation.mutate(files),
    disabled: uploadMutation.isPending || photos.length >= 10
  });

  if (!user) {
    return (
      <div className="photo-gallery__state">
        <div className="photo-gallery__auth-card neo-brutal-card">
          <ShieldCheck size={64} className="photo-gallery__auth-icon" />
          <h2 className="photo-gallery__auth-title">Auth Required</h2>
          <p className="photo-gallery__auth-text">Access to visual assets requires valid operative clearance.</p>
          <Button onClick={() => navigate('/login')} className="dark-button">
            Authenticate
          </Button>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="photo-gallery__state photo-gallery__state--loading">
        <div className="photo-gallery__spinner" />
        <p className="loading-state__text">Retrieving Visual Intel...</p>
      </div>
    );
  }

  return (
    <div className="photo-gallery">
      <div className="photo-gallery__back">
        <Button
          variant="outline"
          onClick={() => navigate(-1)}
          className="photo-gallery__back-button"
        >
          <ArrowLeft size={16} strokeWidth={3} />
          HQ Overview
        </Button>
      </div>

      <div className="photo-gallery__header">
        <div className="photo-gallery__header-corner" />
        <div className="photo-gallery__header-text">
          <h1 className="photo-gallery__title">
            <Camera size={40} strokeWidth={3} />
            Visual Intel
          </h1>
          <p className="photo-gallery__subtitle">Asset management and operative identification protocol</p>
        </div>
        <div className="photo-gallery__header-meta">
          <div className="photo-gallery__storage">
            STORAGE: {photos.length}/10 NODES
          </div>
        </div>
      </div>

      <div className="photo-gallery__layout">
        {/* Current Profile Section */}
        <div className="photo-gallery__sidebar">
          <div className="photo-gallery__profile-card neo-brutal-card">
            <div className="photo-gallery__profile-header">
              <h2 className="photo-gallery__profile-heading">
                <User size={20} /> Active ID
              </h2>
            </div>
            <div className="photo-gallery__profile-body">
              <div className="photo-gallery__avatar-frame">
                <img
                  src={activeAvatarUrl || '/default-avatar.jpg'}
                  alt="Profile"
                  className="photo-gallery__avatar"
                />
              </div>
              <div className="photo-gallery__hint">
                <p className="photo-gallery__hint-label">IDENTIFICATION_MODE</p>
                <p className="photo-gallery__hint-text">
                  Select an asset from the terminal grid to update your operational identification.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Upload & Grid Section */}
        <div className="photo-gallery__main">
          {/* Upload Dropzone */}
          <div 
            {...getRootProps()}
            className={[
              "photo-gallery__dropzone neo-brutal-card",
              isDragActive && "photo-gallery__dropzone--active",
              photos.length >= 10 && "photo-gallery__dropzone--full"
            ].filter(Boolean).join(' ')}
          >
            <input {...getInputProps()} />
            <div className="photo-gallery__dropzone-content">
              <div className={['photo-gallery__dropzone-icon', isDragActive && "photo-gallery__dropzone-icon--active"].filter(Boolean).join(' ')}>
                <Upload size={40} strokeWidth={3} />
              </div>
              <div className="photo-gallery__dropzone-text">
                <p className="photo-gallery__dropzone-title">
                  {isDragActive ? "Drop Assets Now" : "Ingest New Intel"}
                </p>
                <p className="photo-gallery__dropzone-hint">
                  Drag & Drop or Click to Select Protocol (MAX 3 FILES)
                </p>
                {photos.length >= 10 && (
                  <div className="photo-gallery__limit-warning">
                    Maximum Node Limit Reached
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Photo Grid */}
          <div className="photo-gallery__assets">
            <div className="photo-gallery__assets-header">
              <h2 className="photo-gallery__assets-title">Asset Terminal</h2>
              <div className="photo-gallery__assets-rule" />
            </div>

            {photos.length === 0 ? (
              <div className="photo-gallery__empty neo-brutal-card">
                <ImageIcon size={64} className="photo-gallery__empty-icon" />
                <p className="photo-gallery__empty-text">Inventory Depleted</p>
              </div>
            ) : (
              <div className="photo-gallery__grid">
                {photos.map((photo: UserPhoto) => (
                  <div 
                    key={photo.id}
                    className="photo-gallery__photo neo-brutal-card"
                  >
                    <img
                      src={photo.filePath}
                      alt={photo.originalName}
                      className={['photo-gallery__photo-image', activeAvatarUrl === photo.filePath && "photo-gallery__photo-image--active"].filter(Boolean).join(' ')}
                    />
                    
                    {/* Overlay Actions */}
                    <div className="photo-gallery__photo-overlay">
                      <Button
                        onClick={() => setProfilePicMutation.mutate(photo.filePath)}
                        className="photo-gallery__photo-action photo-gallery__photo-action--set"
                      >
                        <User size={12} strokeWidth={3} className="photo-gallery__action-icon" /> Set Identification
                      </Button>
                      
                      <Button
                        onClick={() => deletePhotoMutation.mutate(photo.id)}
                        variant="destructive"
                        className="photo-gallery__photo-action"
                      >
                        <Trash2 size={12} strokeWidth={3} className="photo-gallery__action-icon" /> Scrap Asset
                      </Button>
                    </div>
                    
                    {/* Badge */}
                    {activeAvatarUrl === photo.filePath && (
                      <div className="photo-gallery__active-badge">
                        <ShieldCheck size={12} />
                        <span>ACTIVE_ID</span>
                      </div>
                    )}
                    
                    <div className="photo-gallery__node-tag">
                      NODE_{photo.id.toString().padStart(3, '0')}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Upload Status */}
          {(uploadMutation.isPending || uploadMutation.isError) && (
            <div className={`photo-gallery__status neo-brutal-card ${uploadMutation.isError ? "photo-gallery__status--error" : "photo-gallery__status--pending"}`}>
              <div className="photo-gallery__status-info">
                {uploadMutation.isPending ? <RefreshCw size={20} className="photo-gallery__status-spin" /> : <Zap size={20} />}
                <span className="photo-gallery__status-text">
                  {uploadMutation.isPending ? `Uploading ${uploadMutation.variables?.length} assets...` : `PROTOCOL_ERROR: ${uploadMutation.error?.message}`}
                </span>
              </div>
              {uploadMutation.isError && (
                <button onClick={() => uploadMutation.reset()} className="photo-gallery__status-dismiss"><X size={16} /></button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
