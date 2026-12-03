import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router';
import { Button } from './ui/button';
import type { Topic } from '../types/clientTypes';
import { useAuth } from '../hooks/useAuth';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import { Posts } from './ui/Posts';
import { api, ApiError } from '../lib/api';
import { Heart, HeartOff, ArrowLeft, Calendar, Terminal, MessageSquare } from 'lucide-react';

import './TopicView.css';
export default function TopicView() {
  const { topicId } = useParams();
  return <TopicViewContent key={topicId} topicId={topicId} />;
}

function TopicViewContent({ topicId }: { topicId: string | undefined }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [topic, setTopic] = useState<Topic | null>(null);
  const [loading, setLoading] = useState(false);
  const [isFollowing, setIsFollowing] = useState(false);
  const [followLoading, setFollowLoading] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [olderError, setOlderError] = useState<string | null>(null);
  const olderRequest = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const fetchTopic = async () => {
      try {
        setLoading(true);
        const data = await api.get<Topic>(`/api/topics/${topicId}`, {
          signal: controller.signal
        });
        if (controller.signal.aborted) return;
        setTopic(data);
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error('Failed to fetch topic:', error);
        navigate('/topics');
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    fetchTopic();
    return () => {
      controller.abort();
      olderRequest.current?.abort();
    };
  }, [topicId, navigate]);

  useEffect(() => {
    const checkFollowStatus = async () => {
      if (!user || !topicId) return;
      
      try {
        setFollowLoading(true);
        const follows = await api.get(`/api/topics/follows/${user.userId}`);
        const isFollowingTopic = follows.some((follow: any) => follow.topicId === Number(topicId));
        setIsFollowing(isFollowingTopic);
      } catch (error) {
        console.error('Failed to check follow status:', error);
      } finally {
        setFollowLoading(false);
      }
    };

    if (user) {
      checkFollowStatus();
    }
  }, [user, topicId]);

  const handleFollowToggle = async () => {
    if (!user || !topicId) return;
    
    try {
      setFollowLoading(true);
      
      if (isFollowing) {
        await api.delete(`/api/topics/follows`, {
          userId: user.userId,
          topicId: Number(topicId)
        });
        setIsFollowing(false);
      } else {
        await api.post(`/api/topics/follows`, { 
          userId: user.userId,
          topicId: Number(topicId)
        });
        setIsFollowing(true);
      }
    } catch (error) {
      console.error('Failed to toggle follow status:', error);
    } finally {
      setFollowLoading(false);
    }
  };

  const loadOlderPosts = async () => {
    const cursor = topic?.nextPostsCursor;
    if (!topic || !cursor || loadingOlder) return;

    olderRequest.current?.abort();
    const controller = new AbortController();
    olderRequest.current = controller;
    setLoadingOlder(true);
    setOlderError(null);

    try {
      const data = await api.get<Topic>(
        `/api/topics/${topicId}?before=${encodeURIComponent(cursor)}`,
        { signal: controller.signal }
      );
      if (controller.signal.aborted) return;

      setTopic((prev) => {
        if (!prev || prev.id !== data.id) return prev;
        const existing = new Set((prev.posts || []).map((post) => post.postId));
        const older = (data.posts || []).filter((post) => !existing.has(post.postId));
        return {
          ...prev,
          posts: [...older, ...(prev.posts || [])],
          nextPostsCursor: data.nextPostsCursor ?? null
        };
      });
    } catch (error) {
      if (controller.signal.aborted) return;
      console.error('Failed to load older posts:', error);
      setOlderError('Failed to load older entries.');
    } finally {
      if (!controller.signal.aborted) {
        setLoadingOlder(false);
      }
    }
  };

  const handleCreatePost = async (content: string, image?: File | null) => {
    if (!user || !topic) return;

    try {
      setLoading(true);

      const newPost = image
        ? await api.post(
          `/api/topics/${topicId}/posts`,
          (() => {
            const formData = new FormData();
            formData.append('content', content);
            formData.append('createdBy', user.userId);
            formData.append('image', image);
            return formData;
          })()
        )
        : await api.post(`/api/topics/${topicId}/posts`, {
          content,
          createdBy: user.userId
        });

      setTopic(prev => {
        if (!prev) return null;
        return {
          ...prev,
          postCount: (prev.postCount ?? 0) + 1,
          posts: [...(prev.posts || []), newPost]
        };
      });
    } catch (error) {
      console.error('Failed to create post:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleEditPost = async (postId: number, content: string) => {
    if (!user || !topic) return;

    try {
      setLoading(true);
      const updatedPost = await api.put(`/api/posts/${postId}`, {
        content,
        updatedBy: user.userId
      });

      setTopic(prev => {
        if (!prev) return null;
        return {
          ...prev,
          posts: prev.posts?.map(post => 
            post.postId === postId ? { ...post, ...updatedPost } : post
          ) || []
        };
      });
    } catch (error) {
      console.error('Failed to edit post:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleUploadImage = async (postId: number, file: File) => {
    if (!user || !topic) return;

    try {
      setLoading(true);
      const formData = new FormData();
      formData.append('image', file);

      // Add a timeout to the request
      const uploadResult = await api.post(
        `/api/topics/posts/${postId}/image?userId=${user.userId}`, 
        formData,
        { timeoutMs: 30000 } // 30 seconds timeout
      );

      // Update the post in the topic state
      setTopic(prev => {
        if (!prev) return null;
        const updatedPosts = prev.posts?.map(post => 
          post.postId === postId ? { ...post, imageUrl: uploadResult.imageUrl } : post
        ) || [];
        return {
          ...prev,
          posts: updatedPosts
        };
      });
    } catch (error: any) {
      console.error('Failed to upload image:', error);
      let errorMessage = 'Failed to upload image';
      
      if (error instanceof ApiError) {
        // The request was made and the server responded with a status code
        // that falls out of the range of 2xx
        errorMessage = error.serverMessage || `Server error: ${error.status}`;
      } else if (error instanceof TypeError
        || (error instanceof DOMException && error.name === 'TimeoutError')) {
        // The request was made but no response was received
        errorMessage = 'No response from server. Please check your network connection.';
      } else {
        // Something happened in setting up the request that triggered an Error
        errorMessage = error.message || 'Unknown error occurred';
      }
      
      alert(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  if (loading && !topic) {
    return (
      <div className="loading-state">
        <div className="loading-state__spinner loading-state__spinner--yellow" />
        <p className="loading-state__text">Establishing Uplink...</p>
      </div>
    );
  }

  if (!topic) {
    return (
      <div className="error-state">
        <div className="error-state__card neo-brutal-card">
          <Terminal size={64} className="error-state__icon" />
          <h2 className="error-state__title">Topic Lost</h2>
          <p className="error-state__text">The requested transmission frequency is non-responsive.</p>
          <Button onClick={() => navigate('/topics')} className="dark-button">
            Back to Topics
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="topic-view__page container">
      <div className="topic-view__back">
        <Button 
          variant="outline" 
          onClick={() => navigate(-1)}
          className="topic-view__back-button"
        >
          <ArrowLeft size={16} strokeWidth={3} />
          Return
        </Button>
      </div>

      <div className="topic-view__card neo-brutal-card">
        <div className="topic-view__corner" />
        
        <div className="topic-view__card-body">
          <div className="topic-view__heading">
            <div className="topic-view__heading-meta">
              <div className="topic-view__protocol-badge">
                Protocol #{topic.id}
              </div>
              <div className="topic-view__logged">
                <Calendar size={12} />
                Logged: {new Date(topic.createdAt).toLocaleDateString()}
              </div>
            </div>
            
            <h1 className="topic-view__title">
              {topic.title}
            </h1>
          </div>

          <div className="topic-view__briefing">
            <div className="topic-view__briefing-label">Briefing</div>
            <p className="topic-view__briefing-text">{topic.description}</p>
          </div>

          <div className="topic-view__footer">
            <div className="topic-view__row">
              <div className="topic-view__creator-avatar-frame">
                <Avatar className="topic-view__creator-avatar">
                  <AvatarImage src={topic.creatorAvatarUrl || undefined} />
                  <AvatarFallback className="topic-view__creator-fallback">
                    {topic.creatorUsername?.[0]?.toUpperCase() || '?'}
                  </AvatarFallback>
                </Avatar>
              </div>
              <div>
                <span className="topic-view__creator-role">Chief Operative</span>
                <Link to={`/profile/${topic.createdBy}`} className="topic-view__creator-name">
                  @{topic.creatorUsername}
                </Link>
              </div>
            </div>

            <div className="topic-view__row">
              {user && (
                <Button
                  variant={isFollowing ? "outline" : "default"}
                  size="lg"
                  className={[
                    "topic-view__follow-button",
                    isFollowing ? "topic-view__follow-following" : "topic-view__follow-idle",
                    followLoading && "topic-view__follow-loading"
                  ].filter(Boolean).join(' ')}
                  onClick={handleFollowToggle}
                  disabled={followLoading}
                >
                  {isFollowing ? (
                    <>
                      <HeartOff size={20} strokeWidth={3} />
                      Intercept Off
                    </>
                  ) : (
                    <>
                      <Heart size={20} strokeWidth={3} className="topic-view__heart-icon" />
                      Join Topic  
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="topic-view__log-section">
        <div className="topic-view__log-header">
          <h2 className="topic-view__log-title">
            <MessageSquare size={40} strokeWidth={3} />
            Intel Log
          </h2>
          <div className="section-rule" />
          <div className="topic-view__log-count">
            {topic.postCount ?? topic.posts?.length ?? 0} Entries Recorded
          </div>
        </div>

        {topic.nextPostsCursor && (
          <div className="topic-view__older">
            <Button
              variant="outline"
              size="sm"
              onClick={loadOlderPosts}
              disabled={loadingOlder}
            >
              {loadingOlder ? 'Loading...' : 'Load older posts'}
            </Button>
            {olderError && (
              <p className="topic-view__older-error">{olderError}</p>
            )}
          </div>
        )}

        <div className="topic-view__log-panel neo-glass-card">
          <div className="topic-view__log-body">
            <Posts 
              posts={topic.posts || []}
              onEdit={handleEditPost}
              onUploadImage={handleUploadImage}
              onCreatePost={handleCreatePost}
              allowNewPosts={true}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
