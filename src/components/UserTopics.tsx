import React, { useState } from 'react';
import { Link } from 'react-router';
import { Button } from './ui/button';
import type { Post, UserTopicsProps } from '../types/clientTypes';
import { Textarea } from './ui/textarea.tsx';
import { api } from '../lib/api';
import { useAuth } from '../hooks/useAuth';
import { useTopicPage } from '../hooks/useTopicPage';
import { MessageSquare, Calendar, Globe, Lock, Send, Terminal } from 'lucide-react';

import './UserTopics.css';
export default function UserTopics({
  userId,
  showCreateButton = false,
  onCreateTopic,
}: UserTopicsProps) {
  const {
    topics,
    setTopics,
    loading: topicsLoading,
    error: topicsError,
    nextCursor,
    loadMore,
    refresh: refreshTopics
  } = useTopicPage(userId ? `/api/topics/user/${userId}` : undefined);
  const [loading, setLoading] = useState(false);
  const [postContents, setPostContents] = useState<Record<number, string>>({});
  const { user } = useAuth();

  const handleCreatePost = async (topicId: number) => {
    try {
      if (!user) {
        alert('You must be logged in to create a post');
        return;
      }

      const content = postContents[topicId];
      if (!content || !content.trim()) {
        alert('Post content cannot be empty');
        return;
      }

      setLoading(true);

      const newPost = await api.post(`/api/topics/${topicId}/posts`, {
        content,
        createdBy: user.userId,
      });

      // Update the topics state with the new post
      setTopics((prev) =>
        prev.map((topic) => {
          if (topic.id === topicId) {
            return {
              ...topic,
              postCount: (topic.postCount ?? 0) + 1,
              posts: [...(topic.posts || []), newPost],
            };
          }
          return topic;
        })
      );

      // Clear the post input for this topic
      setPostContents((prev) => ({ ...prev, [topicId]: '' }));
    } catch (error) {
      console.error('Failed to create post:', error);
      alert('Failed to create post. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (topicsLoading && topics.length === 0) {
    return (
      <div className="user-topics__loading-list">
        <div className="user-topics__skeleton neo-brutal-card" />
        <div className="user-topics__skeleton neo-brutal-card" />
      </div>
    );
  }

  if (topics.length === 0 && !topicsError) {
    return (
      <div className="user-topics__empty-wrap">
        <div className="user-topics__empty neo-brutal-card">
          <Terminal size={64} strokeWidth={1.5} className="user-topics__empty-icon" />
          <p className="user-topics__empty-text">No transmissions detected in this sector.</p>
          {showCreateButton && onCreateTopic && (
            <Button
              onClick={onCreateTopic}
              className="user-topics__empty-button"
            >
              Initiate First Protocol
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="user-topics__section">
      <div className="user-topics__section-header">
        <h2 className="user-topics__section-title">Sector Transmissions</h2>
        <div className="section-rule" />
        {showCreateButton && onCreateTopic && (
          <Button
            onClick={onCreateTopic}
            className="user-topics__create-button"
            size="sm"
          >
            Start Topic
          </Button>
        )}
      </div>

      <div className="user-topics__topic-list">
        {topics.map((topic) => (
          <div key={topic.id} className="user-topics__topic-card neo-brutal-card">
            <div className="user-topics__topic-header">
              <div className="user-topics__topic-heading">
                <div className="user-topics__topic-visibility">
                  {topic.isPublic ? <Globe size={12} /> : <Lock size={12} />}
                  <span className="user-topics__visibility-label">{topic.isPublic ? 'Unencrypted' : 'Secure Line'}</span>
                </div>
                <h3 className="user-topics__topic-title">{topic.title}</h3>
              </div>
              <div className="user-topics__topic-meta">
                <div className="user-topics__meta-item">
                  <Calendar size={12} />
                  {new Date(topic.createdAt).toLocaleDateString()}
                </div>
                <div className="user-topics__meta-divider" />
                <div>ID: {topic.id}</div>
              </div>
            </div>

            <div className="user-topics__topic-body">
              <div className="user-topics__field">
                <div className="user-topics__description-bar" />
                <p className="user-topics__description">{topic.description}</p>
              </div>

              {/* Posts section */}
              <div className="user-topics__intel">
                <div className="user-topics__intel-header">
                  <h4 className="user-topics__intel-title">
                    <MessageSquare size={16} strokeWidth={3} />
                    Intel Log ({topic.postCount ?? topic.posts?.length ?? 0})
                  </h4>
                  <div className="user-topics__intel-rule" />
                  {(topic.postCount ?? 0) > (topic.posts?.length ?? 0) && (
                    <Link
                      to={`/topics/${topic.id}`}
                      className="user-topics__view-full"
                    >
                      View full log
                    </Link>
                  )}
                </div>

                {/* Existing posts */}
                {topic.posts && topic.posts.length > 0 ? (
                  <div className="user-topics__intel-list">
                    {topic.posts
                      .slice()
                      .sort((a, b) =>
                        new Date(a.createdAt).getTime() -
                        new Date(b.createdAt).getTime()
                      )
                      .map((post: Post) => (
                        <div key={post.postId} className="user-topics__post">
                          <div className="user-topics__post-header">
                            <span className="user-topics__post-author">
                              @{post.authorUsername}
                            </span>
                            <span className="user-topics__post-date">
                              {new Date(post.createdAt).toLocaleString()}
                            </span>
                          </div>
                          <p className="user-topics__post-content">{post.content}</p>
                        </div>
                      ))}
                  </div>
                ) : (
                  <div className="user-topics__intel-empty">
                    <p className="user-topics__intel-empty-text">No field data recorded yet.</p>
                  </div>
                )}

                {/* New post input */}
                {user && (
                  <div className="user-topics__composer">
                    <div className="user-topics__field">
                      <div className="user-topics__field-label">Add Intel</div>
                      <Textarea
                        value={postContents[topic.id] || ''}
                        onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                          setPostContents((prev) => ({ ...prev, [topic.id]: e.target.value }))
                        }
                        placeholder="Log your findings..."
                        className="user-topics__composer-input"
                      />
                    </div>
                    <div className="user-topics__composer-actions">
                      <Button
                        onClick={() => handleCreatePost(topic.id)}
                        size="sm"
                        className="user-topics__composer-submit"
                        disabled={loading}
                      >
                        <Send size={12} />
                        Transmit
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {topicsError && (
        <div className="user-topics__list-error">
          <p className="user-topics__list-error-text">{topicsError}</p>
          <Button variant="outline" size="sm" onClick={refreshTopics} disabled={topicsLoading}>
            Retry
          </Button>
        </div>
      )}

      {nextCursor && (
        <div className="user-topics__load-more">
          <Button
            variant="outline"
            onClick={loadMore}
            disabled={topicsLoading}
          >
            {topicsLoading ? 'Loading...' : 'Load more topics'}
          </Button>
        </div>
      )}
    </div>
  );
}
