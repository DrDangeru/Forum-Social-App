import React, { useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Avatar, AvatarImage, AvatarFallback } from './ui/avatar';
import { useFriends } from '../hooks/useFriends';
import type { FriendItemProps, FriendsListProps } from '../types/clientTypes';
import { getInitials } from '../lib/utils';
import { UserX } from 'lucide-react';

import './FriendsList.css';
const FriendsList: React.FC<FriendsListProps> = ({ 
  profileId,
  isOwner = false
}) => {
  const { friends, isLoading, error, removeFriend, refreshFriends } = useFriends();

  // If profileId is provided, fetch friends for that specific profile
  useEffect(() => {
    if (profileId) {
      // This would ideally call a specific function to get another user's friends
      // For now, we'll just refresh the current user's friends
      refreshFriends();
    }
  }, [profileId, refreshFriends]);

  if (isLoading) {
    return <div className="friends-list__message">Loading friends...</div>;
  }

  if (error) {
    return <div className="friends-list__error">{error}</div>;
  }

  return (
    <Card className="friends-list__card">
      <CardHeader>
        <CardTitle>
          {profileId ? "User's Friends" : "Friends"}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {friends.length === 0 ? (
          <p className="friends-list__empty">No friends yet</p>
        ) : (
          <div className="friends-list__list">
            {friends.map((friend) => (
              <FriendItem
                key={friend.userId}
                friend={friend}
                isOwner={isOwner}
                onRemove={() => removeFriend(friend.userId)}
              />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

const FriendItem: React.FC<FriendItemProps> = ({ friend, isOwner, onRemove }) => {
  return (
    <div className="friends-list__item">
      <div className="friends-list__info">
        <Avatar>
          {friend.avatarUrl ? (
            <AvatarImage src={friend.avatarUrl} alt={`${friend.firstName} ${friend.lastName}`} />
          ) : (
            <AvatarFallback>{getInitials(`${friend.firstName} ${friend.lastName}`)}
            </AvatarFallback>
          )}
        </Avatar>
        <div>
          <p className="friends-list__name">{friend.firstName} {friend.lastName}</p>
          <p className="friends-list__username">@{friend.username}</p>
        </div>
      </div>
      
      {isOwner && (
        <Button 
          onClick={onRemove}
          variant="outline" 
          size="sm"
          className="friends-list__remove-button"
        >
          <UserX size={16} className="friends-list__button-icon" />
          Remove
        </Button>
      )}
    </div>
  );
};

export default FriendsList;
