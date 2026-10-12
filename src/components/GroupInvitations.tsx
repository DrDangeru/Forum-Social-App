import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { GroupInvitation } from '../types/clientTypes';
import { useAuth } from '../hooks/useAuth';
import { api } from '../lib/api';
import { Avatar, AvatarImage, AvatarFallback } from './ui/avatar';
import { Mail, Check, X } from 'lucide-react';

import './GroupInvitations.css';
export default function GroupInvitations() {
  const [invitations, setInvitations] = useState<GroupInvitation[]>([]);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();

  const fetchInvitations = useCallback(async () => {
    if (!user) return;
    
    try {
      setLoading(true);
      const data = await api.get(`/api/groups/invitations/${user.userId}`);
      setInvitations(data);
    } catch (error) {
      console.error('Failed to fetch invitations:', error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchInvitations();
  }, [fetchInvitations]);

  const handleRespond = async (invitationId: number, accept: boolean) => {
    try {
      if (!user) return;
      
      await api.put(`/api/groups/invitations/${invitationId}`, {
        userId: user.userId,
        accept
      });
      
      // Remove from list
      setInvitations(prev => prev.filter(inv => inv.id !== invitationId));
    } catch (error) {
      console.error('Failed to respond to invitation:', error);
    }
  };

  if (loading) {
    return <div className="group-invitations__message">Loading invitations...</div>;
  }

  if (invitations.length === 0) {
    return null;
  }

  return (
    <Card className="group-invitations__card">
      <CardHeader>
        <CardTitle className="group-invitations__title">
          <Mail size={20} />
          Group Invitations ({invitations.length})
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="group-invitations__list">
          {invitations.map((invitation) => (
            <div 
              key={invitation.id}
              className="group-invitations__item"
            >
              <div className="group-invitations__group-info">
                <Avatar className="group-invitations__group-avatar">
                  <AvatarImage src={invitation.inviterAvatarUrl || undefined} />
                  <AvatarFallback>
                    {invitation.inviterUsername?.[0]?.toUpperCase() || '?'}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <p className="group-invitations__group-name">{invitation.groupName}</p>
                  <p className="group-invitations__invited-by">
                    Invited by {invitation.inviterUsername}
                  </p>
                </div>
              </div>
              <div className="group-invitations__actions">
                <Button 
                  size="sm"
                  className="group-invitations__accept-button"
                  onClick={() => handleRespond(invitation.id, true)}
                >
                  <Check size={16} />
                </Button>
                <Button 
                  size="sm"
                  variant="outline"
                  onClick={() => handleRespond(invitation.id, false)}
                >
                  <X size={16} />
                </Button>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
