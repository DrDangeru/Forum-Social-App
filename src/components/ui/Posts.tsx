import React, { useState } from 'react';
import { Avatar, AvatarImage, AvatarFallback } from './avatar';
import { Edit3, Upload, Calendar, Terminal, Zap, X, Save } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { Textarea } from './textarea';
import { Button } from './button';
import type { Post, PostsProps } from '../../types/clientTypes';
import './Posts.css';

export const Posts: React.FC<PostsProps> = ({
  posts,
  onEdit,
  onUploadImage,
  onCreatePost,
  allowNewPosts = false
}) => {
  const { user } = useAuth();
  const [editingPostId, setEditingPostId] = useState<number | null>(null);
  const [editContent, setEditContent] = useState('');
  const [newPostContent, setNewPostContent] = useState('');
  const [newPostImage, setNewPostImage] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);

  const handleEditClick = (post: Post) => {
    setEditingPostId(post.postId);
    setEditContent(post.content);
  };

  const handleSaveEdit = async (postId: number) => {
    if (onEdit && editContent.trim()) {
      setLoading(true);
      try {
        await onEdit(postId, editContent);
        setEditingPostId(null);
        setEditContent('');
      } finally {
        setLoading(false);
      }
    }
  };

  const handleImageUpload = async (postId: number, event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && onUploadImage) {
      setLoading(true);
      try {
        await onUploadImage(postId, file);
      } finally {
        setLoading(false);
      }
    }
  };

  const handleCreatePost = async () => {
    if (onCreatePost && (newPostContent.trim() || newPostImage)) {
      setLoading(true);
      try {
        await onCreatePost(newPostContent, newPostImage);
        setNewPostContent('');
        setNewPostImage(null);
      } finally {
        setLoading(false);
      }
    }
  };

  return (
    <div className="posts">
      <div className="posts__list">
        {posts.map((post) => (
          <div key={post.postId} className="posts__item neo-brutal-card">
            <div className="posts__header">
              <div className="posts__avatar-frame">
                <Avatar className="posts__avatar">
                  {post.authorAvatarUrl ? (
                    <AvatarImage src={post.authorAvatarUrl} alt={post.authorUsername || ''} />
                  ) : (
                    <AvatarFallback className="posts__avatar-fallback">
                      {post.authorUsername?.[0]?.toUpperCase() || 'U'}
                    </AvatarFallback>
                  )}
                </Avatar>
              </div>
              <div className="posts__meta">
                <div className="posts__meta-row">
                  <span className="posts__author">@{post.authorUsername}</span>
                  <div className="posts__meta-side">
                    {post.updatedAt !== post.createdAt && (
                      <div className="posts__edited-badge">EDITED</div>
                    )}
                    <span className="posts__date">
                      <Calendar size={12} />
                      {new Date(post.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="posts__body">
              {editingPostId === post.postId ? (
                <div className="posts__edit">
                  <div className="posts__field">
                    <div className="posts__field-label">Edit Log</div>
                    <Textarea
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      className="posts__textarea"
                      rows={3}
                    />
                  </div>
                  <div className="posts__actions">
                    <Button
                      onClick={() => setEditingPostId(null)}
                      variant="ghost"
                      size="sm"
                      className="posts__cancel"
                    >
                      Cancel
                    </Button>
                    <Button
                      onClick={() => handleSaveEdit(post.postId)}
                      disabled={loading || !editContent.trim()}
                      className="posts__save"
                    >
                      <Save size={12} /> Save Changes
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="posts__view">
                  <p className="posts__content">{post.content}</p>
                  {post.imageUrl && (
                    <div className="posts__image-frame">
                      <img
                        src={post.imageUrl}
                        alt="Post attachment"
                        className="posts__image"
                      />
                    </div>
                  )}
                </div>
              )}

              {user && post.posterId === user.userId && !editingPostId && (
                <div className="posts__owner-actions">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleEditClick(post)}
                    className="posts__edit-button"
                  >
                    <Edit3 size={12} strokeWidth={3} /> Edit Log
                  </Button>
                  <label className="posts__upload">
                    <input
                      type="file"
                      accept="image/*"
                      className="posts__file-input"
                      onChange={(e) => handleImageUpload(post.postId, e)}
                    />
                    <Upload size={12} strokeWidth={3} className="posts__upload-icon" />
                    <span className="posts__upload-label">Add Intel Asset</span>
                  </label>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {allowNewPosts && user && (
        <div className="posts__composer neo-brutal-card">
          <div className="posts__composer-header">
            <Terminal size={16} />
            <h3 className="posts__composer-title">Establish New Transmission</h3>
          </div>
          <div className="posts__composer-body">
            <div className="posts__field">
              <div className="posts__field-label">Message Feed</div>
              <Textarea
                placeholder="LOG YOUR FINDINGS..."
                value={newPostContent}
                onChange={(e) => setNewPostContent(e.target.value)}
                className="posts__textarea posts__textarea--composer"
              />
            </div>
            
            <div className="posts__composer-footer">
              <label className="posts__upload posts__upload--large">
                <input
                  type="file"
                  accept="image/*"
                  className="posts__file-input"
                  onChange={(e) => {
                    const file = e.target.files?.[0] || null;
                    setNewPostImage(file);
                  }}
                />
                <Upload size={16} strokeWidth={3} className="posts__upload-icon" />
                <span className="posts__upload-label">Attach Intel</span>
              </label>
              
              {newPostImage && (
                <div className="posts__attachment">
                  <span className="posts__attachment-name">{newPostImage.name}</span>
                  <button onClick={() => setNewPostImage(null)} className="posts__attachment-remove"><X size={12} /></button>
                </div>
              )}

              <Button 
                onClick={handleCreatePost}
                disabled={(!newPostContent.trim() && !newPostImage) || loading}
                className="posts__transmit"
              >
                <Zap size={20} className="posts__transmit-icon" /> Transmit Intel
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
