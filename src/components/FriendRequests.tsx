import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { Button } from './ui/button';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import { UserCheck, UserX, UserPlus, Clock } from 'lucide-react';
import { useFriends } from '../hooks/useFriends';
import { getInitials } from '../lib/utils';
import { useState, useEffect } from 'react';
import { FriendRequest } from '../types/clientTypes';

import './FriendRequests.css';
// SendFriendRequest component for profile pages
export const SendFriendRequest: React.FC<{
  userId: string;
  className?: string;
}> = ({ userId, className = '' }) => {
  const { 
    sendFriendRequest, 
    getFriendRequestStatus, 
    acceptFriendRequest, 
    rejectFriendRequest, 
    removeFriend,
    receivedRequests 
  } = useFriends();
  const [friendRequestStatus, setFriendRequestStatus] = 
    useState<'none' | 'friends' | 'received' | 'sent'>('none');
  const [isRequestLoading, setIsRequestLoading] = useState(false);

  // Update friend request status when userId changes
  useEffect(() => {
    if (userId) {
      const status = getFriendRequestStatus(userId);
      setFriendRequestStatus(status);
    }
  }, [userId, getFriendRequestStatus, receivedRequests]);

  // Handle sending friend request
  const handleFriendRequest = async () => {
    if (!userId) return;

    setIsRequestLoading(true);
    try {
      await sendFriendRequest(userId);
      setFriendRequestStatus('sent');
    } catch (error) {
      console.error('Failed to send friend request:', error);
    } finally {
      setIsRequestLoading(false);
    }
  };

  // Handle accepting friend request
  const handleAcceptRequest = async () => {
    if (!userId) return;

    setIsRequestLoading(true);
    try {
      // Find the request ID from the received requests
      const request = receivedRequests.find(req => req.senderId === userId);
      if (request && request.id) {
        await acceptFriendRequest(request.id.toString());
        setFriendRequestStatus('friends');
      }
    } catch (error) {
      console.error('Failed to accept friend request:', error);
    } finally {
      setIsRequestLoading(false);
    }
  };

  // Handle rejecting friend request
  const handleRejectRequest = async () => {
    if (!userId) return;

    setIsRequestLoading(true);
    try {
      // Find the request ID from the received requests
      const request = receivedRequests.find(req => req.senderId === userId);
      if (request && request.id) {
        await rejectFriendRequest(request.id.toString());
        setFriendRequestStatus('none');
      }
    } catch (error) {
      console.error('Failed to reject friend request:', error);
    } finally {
      setIsRequestLoading(false);
    }
  };

  // Handle removing friend
  const handleRemoveFriend = async () => {
    if (!userId) return;

    setIsRequestLoading(true);
    try {
      await removeFriend(userId);
      setFriendRequestStatus('none');
    } catch (error) {
      console.error('Failed to remove friend:', error);
    } finally {
      setIsRequestLoading(false);
    }
  };

  return (
    <div className={className}>
      {friendRequestStatus === 'none' && (
        <Button 
          onClick={handleFriendRequest}
          disabled={isRequestLoading}
          className="friend-requests__action-button"
        >
          <UserPlus size={16} className="friend-requests__button-icon" />
          Add Friend
        </Button>
      )}
      
      {friendRequestStatus === 'sent' && (
        <Button 
          variant="outline" 
          disabled
          className="friend-requests__action-button"
        >
          <Clock size={16} className="friend-requests__button-icon" />
          Request Sent
        </Button>
      )}
      
      {friendRequestStatus === 'received' && (
        <div className="friend-requests__actions">
          <Button 
            onClick={handleAcceptRequest}
            disabled={isRequestLoading} 
            className="friend-requests__action-button"
            variant="default"
          >
            <UserCheck size={16} className="friend-requests__button-icon" />
            Accept
          </Button>
          <Button 
            onClick={handleRejectRequest}
            disabled={isRequestLoading}
            className="friend-requests__action-button"
            variant="outline"
          >
            <UserX size={16} className="friend-requests__button-icon" />
            Decline
          </Button>
        </div>
      )}
      
      {friendRequestStatus === 'friends' && (
        <Button 
          onClick={handleRemoveFriend}
          disabled={isRequestLoading}
          className="friend-requests__action-button"
          variant="outline"
        >
          <UserCheck size={16} className="friend-requests__button-icon" />
          Friends
        </Button>
      )}
    </div>
  );
};

const FriendRequests: React.FC = () => {
  const {
    receivedRequests,
    sentRequests,
    acceptFriendRequest,
    rejectFriendRequest,
    isLoading
  } = useFriends();

  return (
    <Card className="friend-requests__card">
      <CardHeader>
        <CardTitle>Friend Requests</CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="received">
          <TabsList className="friend-requests__tabs-list">
            <TabsTrigger value="received">
              Received
              {receivedRequests.length > 0 && (
                <span
                  className="friend-requests__count-badge"
                >
                  {receivedRequests.length}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="sent">
              Sent
              {sentRequests.length > 0 && (
                <span
                  className="friend-requests__count-badge"
                >
                  {sentRequests.length}
                </span>
              )}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="received">
            {isLoading ? (
              <div className="friend-requests__message">Loading...</div>
            ) : receivedRequests.length === 0 ? (
              <div className="friend-requests__empty">
                No friend requests received
              </div>
            ) : (
              <div className="friend-requests__list">
                {receivedRequests.map((request: FriendRequest) => (
                  <div
                    key={request.senderId}
                    className="friend-requests__item"
                  >
                    <div className="friend-requests__user">
                      <Avatar>
                        {request.senderAvatarUrl ? (
                          <AvatarImage
                            src={request.senderAvatarUrl || ''}
                            alt={`${request.senderFirstName || ''} 
                            ${request.senderLastName || ''}`}
                          />
                        ) : (
                          <AvatarFallback>
                            {getInitials(
                              `${request.senderFirstName || ''} ${request.senderLastName || ''}`
                            )}
                          </AvatarFallback>
                        )}
                      </Avatar>
                      <div>
                        <p className="friend-requests__name">
                          {request.senderFirstName} {request.senderLastName}
                        </p>
                        <p className="friend-requests__username">
                          @{request.senderUsername}
                        </p>
                      </div>
                    </div>
                    <div className="friend-requests__actions">
                      <Button
                        onClick={() => request.id && acceptFriendRequest(request.id.toString())}
                        size="sm"
                        variant="outline"
                        className="friend-requests__accept-button"
                      >
                        Accept
                      </Button>
                      <Button
                        onClick={() => request.id && rejectFriendRequest(request.id.toString())}
                        size="sm"
                        variant="outline"
                        className="friend-requests__reject-button"
                      >
                        Reject
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="sent">
            {isLoading ? (
              <div className="friend-requests__message">Loading...</div>
            ) : sentRequests.length === 0 ? (
              <div className="friend-requests__empty">
                No friend requests sent
              </div>
            ) : (
              <div className="friend-requests__list">
                {sentRequests.map((request: FriendRequest) => (
                  <div
                    key={request.receiverId}
                    className="friend-requests__item"
                  >
                    <div className="friend-requests__user">
                      <Avatar>
                        {request.receiverAvatarUrl ? (
                          <AvatarImage
                            src={request.receiverAvatarUrl || ''}
                            alt={`${request.receiverFirstName || ''} 
                            ${request.receiverLastName || ''}`}
                          />
                        ) : (
                          <AvatarFallback>
                            {getInitials(
                              `${request.receiverFirstName || ''}
                               ${request.receiverLastName || ''}`
                            )}
                          </AvatarFallback>
                        )}
                      </Avatar>
                      <div>
                        <p className="friend-requests__name">
                          {request.receiverFirstName} {request.receiverLastName}
                        </p>
                        <p className="friend-requests__username">
                          @{request.receiverUsername}
                        </p>
                      </div>
                    </div>
                    <div>
                      <Button
                        onClick={() => 
                          request.receiverId && rejectFriendRequest(request.receiverId.toString())
                        }
                        size="sm"
                        variant="outline"
                      >
                        Cancel Request
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
};

export default FriendRequests;
