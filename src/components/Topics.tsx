import { Fragment, useState } from 'react';
import { useNavigate } from 'react-router';
import { Button } from './ui/button';
import { useAuth } from '../hooks/useAuth';
import { useTopicPage } from '../hooks/useTopicPage';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea.tsx';
import AdBanner from './ui/AdBanner';
import { api } from '../lib/api';
import { 
  Plus, 
  MessageSquare, 
  ChevronRight, 
  Search, 
  Filter,
  Terminal,
  Calendar,
  Zap,
  X,
  Users
} from 'lucide-react';

import './Topics.css';
export default function Topics() {
  const { user } = useAuth();
  const {
    topics: userTopics,
    loading: topicsLoading,
    error: topicsError,
    nextCursor,
    loadMore,
    refresh: refreshTopics
  } = useTopicPage(user ? `/api/topics/user/${user.userId}` : undefined);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [firstPostContent, setFirstPostContent] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleCreateTopic = async () => {
    try {
      if (!user) {
        alert('You must be logged in to create a topic');
        return;
      }
      
      if (!title.trim() || !description.trim()) {
        alert('Please fill in all required fields');
        return;
      }

      setLoading(true);
      
      await api.post('/api/topics', {
        title,
        description,
        createdBy: user.userId,
        isPublic,
        firstPostContent: firstPostContent.trim() || null
      });
      
      refreshTopics();
      resetForm();
      setShowForm(false);
    } catch (error) {
      console.error('Failed to create topic:', error);
      alert('Failed to create topic. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setFirstPostContent('');
    setIsPublic(true);
  };

  return (
    <div className="topics__page container">
      <div className="page-header">
        <div className="corner-accent corner-accent--green" />
        <div className="page-header__text">
          <h1 className="topics__title">Topics Hub</h1>
          <p className="topics__subtitle">
            Transmissions & Topics Management</p>
        </div>
        <Button 
          onClick={() => setShowForm(!showForm)}
          size="lg"
          className={`topics__toggle-button ${showForm ? "topics__toggle-open" : "topics__toggle-closed"}`}
        >
          {showForm ? <X size={20} strokeWidth={3} className="topics__toggle-icon" /> : <Plus size={20} strokeWidth={3} className="topics__toggle-icon" />}
          {showForm ? 'Abort Mission' : 'Initiate Topic'}
        </Button>
      </div>

      <AdBanner placement="banner" className="topics__ad-banner" />

      {showForm && (
        <div className="topics__form-card neo-brutal-card">
          <div className="topics__form-header">
            <h2 className="topics__form-title">New Transmission Protocol</h2>
            <Terminal size={20} />
          </div>
          <div className="topics__form-body">
            <div className="topics__fields">
              <div className="topics__field">
                <Label htmlFor="title" className="topics__label">Subject Header *</Label>
                <Input
                  id="title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="CLASSIFIED_TITLE"
                  className="topics__subject-input"
                />
              </div>
              
              <div className="topics__field">
                <Label htmlFor="description" className="topics__label">Mission Briefing *</Label>
                <Textarea
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="PROVIDE DETAILED INTEL..."
                  className="topics__briefing-input"
                />
              </div>
              
              <div className="topics__field">
                <Label htmlFor="firstPost" className="topics__label">Initial Intel Drop</Label>
                <Textarea
                  id="firstPost"
                  value={firstPostContent}
                  onChange={(e) => setFirstPostContent(e.target.value)}
                  placeholder="WRITE YOUR FIRST LOG ENTRY (OPTIONAL)"
                  className="topics__intel-input"
                />
              </div>
              
              <div className="topics__visibility">
                <input
                  type="checkbox"
                  id="public"
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                  className="topics__visibility-checkbox"
                />
                <Label htmlFor="public" className="topics__visibility-label">
                  {isPublic ? 'Public Frequency' : 'Secure Line (Invitation Only)'}
                </Label>
              </div>
              
              <div className="topics__form-actions">
                <Button variant="ghost" onClick={() => {
                  resetForm();
                  setShowForm(false);
                }} className="topics__cancel-button">
                  Cancel
                </Button>
                <Button 
                  onClick={handleCreateTopic}
                  className="topics__submit-button"
                  disabled={loading}
                >
                  {loading ? 'Transmitting...' : 'Broadcast Protocol →'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="topics__archive">
        <div className="topics__archive-header">
          <h2 className="topics__archive-title">Your Archive</h2>
          <div className="section-rule" />
          <div className="topics__inline-group">
            <Button variant="outline" size="sm" className="topics__tool-button">
              <Search size={12} />
            </Button>
            <Button variant="outline" size="sm" className="topics__tool-button">
              <Filter size={12} />
            </Button>
          </div>
        </div>

        {topicsLoading && userTopics.length === 0 ? (
          <div className="topics__skeleton-list">
            {[1, 2, 3].map(i => (
              <div key={i} className="topics__skeleton neo-brutal-card" />
            ))}
          </div>
        ) : (
          <div className="topics__topic-list">
            {userTopics.map((topic, index) => (
              <Fragment key={topic.id}>
              <div
                className="topics__topic-card neo-brutal-card"
                onClick={() => navigate(`/topics/${topic.id}`)}
              >
                <div className="topics__topic-layout">
                  <div className="topics__topic-id-panel">
                    <div className="topics__topic-id-icon-box">
                      <Terminal size={48} />
                    </div>
                    <div className="topics__topic-id">
                      <span className="topics__topic-id-label">Entry ID</span>
                      <p className="topics__topic-id-value">#{topic.id.toString().padStart(4, '0')}</p>
                    </div>
                  </div>
                  
                  <div className="topics__topic-main">
                    <div className="topics__topic-info">
                      <div className="topics__topic-top">
                        <div className="topics__topic-badges">
                          <div className={`topics__visibility-badge ${topic.isPublic ? "topics__visibility-badge-public" : "topics__visibility-badge-private"}`}>
                            {topic.isPublic ? "Open Frequency" : "Secure Line"}
                          </div>
                          <span className="topics__topic-date">
                            <Calendar size={12} />
                            {new Date(topic.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        <div className="topics__priority-badge">
                          <Zap size={12} className="topics__priority-icon" />
                          Priority
                        </div>
                      </div>
                      
                      <h3 className="topics__topic-title">
                        {topic.title}
                      </h3>
                      <p className="topics__topic-description">
                        "{topic.description}"
                      </p>
                    </div>

                    <div className="topics__topic-stats">
                      <div className="topics__inline-group">
                        <MessageSquare size={20} strokeWidth={2.5} />
                        <span className="topics__stat-count">{topic.postCount ?? 0} INTEL_LOGS</span>
                      </div>
                      <div className="topics__inline-group">
                        <Users size={20} strokeWidth={2.5} />
                        <span className="topics__stat-label">{topic.followers?.length || 0} LISTENERS</span>
                      </div>
                      <div className="topics__topic-link">
                        Access Intel <ChevronRight size={16} strokeWidth={3} />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              {(index + 1) % 4 === 0 && <AdBanner placement="feed" />}
              </Fragment>
            ))}

            {userTopics.length === 0 && !topicsError && (
              <div className="topics__empty neo-brutal-card">
                <div className="topics__empty-icon-box">
                  <Terminal size={48} className="topics__empty-icon" />
                </div>
                <div>
                  <p className="topics__empty-title">Radio Silence</p>
                  <p className="empty-state__text">Your operational log is currently empty.</p>
                </div>
                <Button onClick={() => setShowForm(true)} className="topics__empty-button">
                  Start Transmission
                </Button>
              </div>
            )}
          </div>
        )}

        {topicsError && (
          <div className="topics__list-error">
            <p className="topics__list-error-text">{topicsError}</p>
            <Button variant="outline" size="sm" onClick={refreshTopics} disabled={topicsLoading}>
              Retry
            </Button>
          </div>
        )}

        {nextCursor && (
          <div className="topics__load-more">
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
    </div>
  );
}
