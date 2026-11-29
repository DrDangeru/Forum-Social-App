import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api';
import { Card, CardContent } from './ui/card';
import { Avatar, AvatarImage, AvatarFallback } from './ui/avatar';
import { Loader2, MessageSquare, TrendingUp, Upload, Users } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { Link, useNavigate } from 'react-router';
import { Button } from './ui/button';
import { Textarea } from './ui/textarea';
import { useAuth } from '../hooks/useAuth';
import type { FeedItem } from '../types/clientTypes';

import './Feed.css';
const Feed: React.FC = () => {
  const [items, setItems] = useState<FeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [replyingToPostId, setReplyingToPostId] = useState<number | null>(null);
  const [replyContent, setReplyContent] = useState('');
  const [replyImage, setReplyImage] = useState<File | null>(null);
  const [isReplySubmitting, setIsReplySubmitting] = useState(false);
  const navigate = useNavigate();
  const { user } = useAuth();

  const fetchFeed = useCallback(async () => {
    try {
      setLoading(true);
      const feedItems = await api.get<FeedItem[]>('/api/feed');
      setItems(feedItems);
      setError(null);
    } catch (err) {
      console.error('Error fetching feed:', err);
      setError('Failed to load your feed. Please try again later.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchFeed();
  }, [fetchFeed]);

  const handleStartTopic = () => {
    navigate('/topics');
  };

  const handleStartReply = (postId: number) => {
    setReplyingToPostId(postId);
    setReplyContent('');
    setReplyImage(null);
  };

  const handleSubmitReply = async (topicId: number) => {
    if (!user) {
      navigate('/login');
      return;
    }

    if (!replyContent.trim() && !replyImage) return;

    try {
      setIsReplySubmitting(true);

      if (replyImage) {
        const formData = new FormData();
        formData.append('content', replyContent.trim());
        formData.append('createdBy', user.userId);
        formData.append('image', replyImage);

        await api.post(`/api/topics/${topicId}/posts`, formData);
      } else {
        await api.post(`/api/topics/${topicId}/posts`, {
          content: replyContent.trim(),
          createdBy: user.userId
        });
      }

      setReplyingToPostId(null);
      setReplyContent('');
      setReplyImage(null);
      fetchFeed();
    } catch (err) {
      console.error('Failed to post reply:', err);
      setError('Failed to post reply. Please try again.');
    } finally {
      setIsReplySubmitting(false);
    }
  };

  const getRelevanceLabel = (score: number) => {
    if (score >= 100) return { label: 'Friend', icon: <Users size={12} className="feed__badge-icon" />, color: 'feed__type-badge--friend' };
    if (score >= 80) return { label: 'Following', icon: <TrendingUp size={12} className="feed__badge-icon" />, color: 'feed__type-badge--following' };
    if (score > 0) return { label: 'Match', icon: <TrendingUp size={12} className="feed__badge-icon" />, color: 'feed__type-badge--match' };
    return { label: 'Discovery', icon: <MessageSquare size={12} className="feed__badge-icon" />, color: 'feed__type-badge--discovery' };
  };

  if (loading) {
    return (
      <div className="feed__loading">
        <Loader2 size={32} className="feed__loading-icon" />
        <p className="feed__loading-text">Tailoring your feed...</p>
      </div>
    );
  }

  if (error) {
    return (
      <Card className="feed__error-card">
        <CardContent className="feed__error-body">
          <p className="feed__error-text">{error}</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="feed__page">
      <div className="feed__header">
        <div>
          <h2 className="feed__title">Main Feed</h2>
          <p className="feed__subtitle">The pulse of the entire forum</p>
        </div>
        <Button 
          onClick={handleStartTopic}
          className="feed__start-button"
        >
          Start Topic
        </Button>
      </div>
      
      {items.length === 0 ? (
        <div className="feed__empty neo-brutal-card">
          <MessageSquare className="feed__empty-icon" />
          <div className="feed__empty-text-group">
            <h3 className="feed__empty-title">Feed is Empty</h3>
            <p className="feed__empty-text">
              Be the spark! Start a conversation or follow some topics.
            </p>
          </div>
          <Button variant="outline" className="feed__empty-button">
            <Link to="/topics">Explore Topics</Link>
          </Button>
        </div>
      ) : (
        <div className="feed__list">
          {items.map((item) => {
            const relevance = getRelevanceLabel(item.relevanceScore);
            return (
              <div key={item.postId} className="feed__item neo-brutal-card">
                <div className="feed__item-header">
                  <Link to={`/profile/${item.posterId}`}>
                    <div className="feed__avatar-frame">
                      <Avatar className="feed__avatar">
                        <AvatarImage src={item.authorAvatarUrl || undefined} />
                        <AvatarFallback className="feed__avatar-fallback">{item.authorUsername[0].toUpperCase()}</AvatarFallback>
                      </Avatar>
                    </div>
                  </Link>
                  <div className="feed__author-info">
                    <div className="feed__author-row">
                      <div className="feed__author-line">
                        <Link to={`/profile/${item.posterId}`} className="feed__author-name">
                          {item.authorUsername}
                        </Link>
                        <span className="feed__separator">•</span>
                        <span className="feed__time">
                          {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
                        </span>
                      </div>
                      <div className={`feed__type-badge ${relevance.color}`}>
                        {relevance.label}
                      </div>
                    </div>
                    <div className="feed__topic-line">
                      <span>In topic:</span>
                      <Link to={`/topics/${item.topicId}`} className="feed__topic-link">
                        {item.topicTitle}
                      </Link>
                    </div>
                  </div>
                </div>
                <div className="feed__item-body">
                  <p className="feed__content">
                    {item.content}
                  </p>
                  {item.imageUrl && (
                    <div className="feed__image-frame">
                      <img 
                        src={item.imageUrl} 
                        alt="Post content" 
                        className="feed__image"
                      />
                    </div>
                  )}

                  <div className="feed__item-footer">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleStartReply(item.postId)}
                      className="feed__reply-button"
                    >
                      Reply
                    </Button>
                    <Link to={`/topics/${item.topicId}`} className="feed__enter-link">
                      Enter Topic →
                    </Link>
                  </div>

                  {replyingToPostId === item.postId && (
                    <div className="feed__reply-form">
                      <div className="feed__field">
                        <div className="feed__field-label">Your Response</div>
                        <Textarea
                          value={replyContent}
                          onChange={(e) => setReplyContent(e.target.value)}
                          placeholder={`Shout at ${item.authorUsername}...`}
                          className="feed__reply-input"
                        />
                      </div>
                      <div className="feed__reply-actions">
                        <label className="feed__attach">
                          <input
                            type="file"
                            accept="image/*"
                            className="feed__attach-input"
                            onChange={(e) => {
                              const file = e.target.files?.[0] || null;
                              setReplyImage(file);
                            }}
                          />
                          <Upload size={16} strokeWidth={3} className="feed__attach-icon" />
                          <span className="feed__attach-label">Attach Intel</span>
                        </label>
                        {replyImage && (
                          <div className="feed__attach-name">
                            [{replyImage.name}]
                          </div>
                        )}
                        <div className="feed__reply-buttons">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setReplyingToPostId(null);
                              setReplyContent('');
                              setReplyImage(null);
                            }}
                            className="feed__abort-button"
                          >
                            Abort
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => handleSubmitReply(item.topicId)}
                            disabled={isReplySubmitting || (!replyContent.trim() && !replyImage)}
                            className="feed__send-button"
                          >
                            {isReplySubmitting ? 'Transmitting...' : 'Post Intel'}
                          </Button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Feed;
