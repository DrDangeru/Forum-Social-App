import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { api, apiErrorMessage } from '../lib/api';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea.tsx';
import { useAuth } from '../hooks/useAuth';
import type { GroupAccessType } from '../types/clientTypes';
import { Globe, Lock, ArrowLeft, Shield, Zap } from 'lucide-react';

import './NewGroup.css';
export default function NewGroup() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [groupName, setGroupName] = useState('');
  const [description, setDescription] = useState('');
  const [accessType, setAccessType] = useState<GroupAccessType>('open');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const canSubmit = useMemo(() => {
    return !!user && groupName.trim().length > 0 && description.trim().length > 0;
  }, [description, groupName, user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!user) {
      setErrorMessage('You must be logged in to create a group.');
      return;
    }

    if (! groupName.trim() || !description.trim()) {
      setErrorMessage('Please fill in all required fields.');
      return;
    }

    try {
      setIsSubmitting(true);
      setErrorMessage(null);

      const data = await api.post('/api/groups', {
        name: groupName.trim(),
        description: description.trim(),
        accessType,
        createdBy: user.userId
      });

      const createdGroupId = data?.id;
      if (createdGroupId) {
        navigate(`/groups/${createdGroupId}`);
        return;
      }

      navigate('/groups');
    } catch (error) {
      console.error('Failed to create group:', error);
      setErrorMessage(apiErrorMessage(error, 'Failed to create group. Please try again.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="new-group__page container">
      <Button 
        variant="outline" 
        onClick={() => navigate('/groups')}
        className="new-group__back-button"
      >
        <ArrowLeft size={16} strokeWidth={3} />
        Abort Protocol
      </Button>

      <div className="new-group__card neo-brutal-card">
        <div className="corner-accent corner-accent--purple" />
        
        <div className="new-group__card-header">
          <div>
            <h1 className="new-group__title">Establish_Unit</h1>
            <p className="new-group__subtitle">Coalition Formation Protocol</p>
          </div>
          <Shield size={40} strokeWidth={2.5} />
        </div>

        <div className="new-group__card-body">
          <form onSubmit={handleSubmit} className="new-group__form">
            <div className="new-group__field">
              <Label htmlFor="groupName" className="new-group__label">Coalition Designation *</Label>
              <Input
                id="groupName"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="UNIT_SIGMA_NINER"
                required
                className="new-group__name-input"
              />
            </div>

            <div className="new-group__field">
              <Label htmlFor="groupDescription" className="new-group__label">Mission Directive *</Label>
              <Textarea
                id="groupDescription"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="OUTLINE TACTICAL OBJECTIVES AND SECTOR GOALS..."
                className="new-group__description-input"
                required
              />
            </div>

            <div className="new-group__access-options">
              <label className={`new-group__option ${accessType === 'open' ? "new-group__option-open" : "new-group__idle"}`}>
                <input
                  type="radio"
                  name="accessType"
                  checked={accessType === 'open'}
                  onChange={() => setAccessType('open')}
                  className="new-group__radio-input"
                />
                <div className={`new-group__marker ${accessType === 'open' ? "new-group__marker-selected" : "new-group__idle"}`}>
                  {accessType === 'open' && <div className="new-group__marker-dot" />}
                </div>
                <div>
                  <div className="new-group__option-title">
                    <Globe size={12} /> Open Frequency
                  </div>
                  <p className="new-group__option-hint">Public recruitment enabled</p>
                </div>
              </label>

              <label className={`new-group__option ${accessType === 'invitation' ? "new-group__option-invitation" : "new-group__idle"}`}>
                <input
                  type="radio"
                  name="accessType"
                  checked={accessType === 'invitation'}
                  onChange={() => setAccessType('invitation')}
                  className="new-group__radio-input"
                />
                <div className={`new-group__marker ${accessType === 'invitation' ? "new-group__marker-selected" : "new-group__idle"}`}>
                  {accessType === 'invitation' && <div className="new-group__marker-dot" />}
                </div>
                <div>
                  <div className="new-group__option-title">
                    <Lock size={12} /> Secure Line
                  </div>
                  <p className="new-group__option-hint">Vetted personnel only</p>
                </div>
              </label>
            </div>

            {errorMessage && (
              <div className="new-group__error">
                <Zap size={16} className="new-group__error-icon" />
                DEPLOYMENT_FAILED: {errorMessage}
              </div>
            )}

            <div className="new-group__actions">
              <Button 
                type="submit" 
                disabled={!canSubmit || isSubmitting}
                size="lg"
                className="new-group__submit"
              >
                {isSubmitting ? 'Establishing...' : 'Deploy Unit →'}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
