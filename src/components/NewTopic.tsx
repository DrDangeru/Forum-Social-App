import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { api, apiErrorMessage } from '../lib/api';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Switch } from './ui/switch';
import { useAuth } from '../hooks/useAuth';
import { ArrowLeft, Terminal, Zap, Globe, Lock } from 'lucide-react';

import './NewTopic.css';
export default function NewTopic() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [topicTitle , setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const canSubmit = useMemo(() => {
    return !!user &&  topicTitle.trim().length > 0;
  }, [topicTitle, user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!user) {
      setErrorMessage('You must be logged in to create a topic.');
      return;
    }

    const trimmedTitle = topicTitle.trim();
    if (!trimmedTitle) {
      setErrorMessage('Topic name is required.');
      return;
    }

    const trimmedDescription = description.trim() || trimmedTitle;

    try {
      setIsSubmitting(true);
      setErrorMessage(null);

      const data = await api.post('/api/topics', {
        title: trimmedTitle,
        description: trimmedDescription,
        createdBy: user.userId,
        isPublic
      });

      const createdTopicId = data?.id;
      if (createdTopicId) {
        navigate(`/topics/${createdTopicId}`);
        return;
      }

      navigate('/topics');
    } catch (error) {
      console.error('Failed to create topic:', error);
      setErrorMessage(apiErrorMessage(error, 'Failed to create topic. Please try again.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="new-topic__page container">
      <Button 
        variant="outline" 
        onClick={() => navigate('/topics')}
        className="new-topic__back-button"
      >
        <ArrowLeft size={16} strokeWidth={3} />
        Abort Protocol
      </Button>

      <div className="new-topic__card neo-brutal-card">
        <div className="corner-accent corner-accent--green" />
        
        <div className="new-topic__card-header">
          <div>
            <h1 className="new-topic__title">Initiate_Topic</h1>
            <p className="new-topic__subtitle">Operational Transmission System</p>
          </div>
          <Terminal size={40} strokeWidth={2.5} />
        </div>

        <div className="new-topic__card-body">
          <form onSubmit={handleSubmit} className="new-topic__form">
            <div className="new-topic__field">
              <Label htmlFor="topicTitle" className="new-topic__label">Topic Designation *</Label>
              <Input
                id="topicTitle"
                value={topicTitle}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="SECTOR_ALPHA_REPORT"
                required
                className="new-topic__title-input"
              />
            </div>

            <div className="new-topic__field">
              <Label htmlFor="topicDescription" className="new-topic__label">Mission Parameters</Label>
              <Input
                id="topicDescription"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="BRIEF DESCRIPTION OF INTEL..."
                className="new-topic__description-input"
              />
            </div>

            <div className="new-topic__visibility neo-glass-card">
              <div className="new-topic__visibility-info">
                <div className="new-topic__visibility-title">
                  {isPublic ? <Globe size={16} className="new-topic__icon-public" /> : <Lock size={16} className="new-topic__icon-private" />}
                  <span className="new-topic__visibility-label">{isPublic ? 'Unencrypted Stream' : 'Secure Channel'}</span>
                </div>
                <p className="new-topic__visibility-hint">
                  {isPublic ? 'Visible to all operatives in the grid.' : 'Access restricted to authorized personnel only.'}
                </p>
              </div>
              <Switch 
                id="topicIsPublic" 
                checked={isPublic} 
                onCheckedChange={setIsPublic} 
                className="new-topic__visibility-switch"
              />
            </div>

            {errorMessage && (
              <div className="new-topic__error">
                <Zap size={16} className="new-topic__error-icon" />
                PROTOCOL_ERROR: {errorMessage}
              </div>
            )}

            <div className="new-topic__actions">
              <Button 
                type="submit" 
                disabled={!canSubmit || isSubmitting}
                size="lg"
                className="new-topic__submit"
              >
                {isSubmitting ? 'Transmitting...' : 'Broadcast Intel →'}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
