import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Avatar, AvatarImage, AvatarFallback } from './ui/avatar';
import { useFriends } from '../hooks/useFriends';
import { BasicProfile } from '../types/clientTypes';
import { getInitials } from '../lib/utils';
import { Search, UserPlus } from 'lucide-react';

import './AddFriend.css';
const AddFriend: React.FC = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState<BasicProfile[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  
  const { sendFriendRequest, getFriendRequestStatus } = useFriends();

  const handleSearch = async () => {
    if (!searchTerm.trim()) return;
    
    setIsSearching(true);
    setSearchError(null);
    
    try {
      const response = await fetch(`/api/users/search?q=${encodeURIComponent(searchTerm)}`);
      
      if (!response.ok) {
        throw new Error('Failed to search for users');
      }
      
      const data = await response.json();
      setSearchResults(data);
    } catch (error) {
      setSearchError(error instanceof Error ? error.message : 'An error occurred');
      console.error('Error searching for users:', error);
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <Card className="add-friend__card">
      <CardHeader>
        <CardTitle>Add Friends</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="add-friend__search">
          <Input
            placeholder="Search by name or username"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
          />
          <Button onClick={handleSearch} disabled={isSearching}>
            <Search size={16} className="add-friend__button-icon" />
            Search
          </Button>
        </div>
        
        {isSearching && (
          <div className="add-friend__message">Searching...</div>
        )}
        
        {searchError && (
          <div className="add-friend__error">{searchError}</div>
        )}
        
        {!isSearching && searchResults.length > 0 && (
          <div className="add-friend__results">
            {searchResults.map((user) => {
              const status = getFriendRequestStatus(user.userId);
              
              return (
                <div key={user.userId} className="add-friend__result">
                  <div className="add-friend__user">
                    <Avatar>
                      {user.avatarUrl ? (
                        <AvatarImage src={user.avatarUrl} 
                        alt={`${user.firstName} ${user.lastName}`} />
                      ) : (
                        <AvatarFallback>{getInitials(`${user.firstName} ${user.lastName}`)}
                        </AvatarFallback>
                      )}
                    </Avatar>
                    <div>
                      <p className="add-friend__name">{user.firstName} {user.lastName}</p>
                      <p className="add-friend__username">@{user.username}</p>
                    </div>
                  </div>
                  
                  {status === 'none' && (
                    <Button 
                      onClick={() => sendFriendRequest(user.userId)}
                      size="sm"
                    >
                      <UserPlus size={16} className="add-friend__button-icon" />
                      Add Friend
                    </Button>
                  )}
                  
                  {status === 'sent' && (
                    <Button 
                      variant="outline" 
                      size="sm" 
                      disabled
                    >
                      Request Sent
                    </Button>
                  )}
                  
                  {status === 'received' && (
                    <Button 
                      variant="outline" 
                      size="sm" 
                      disabled
                    >
                      Request Received
                    </Button>
                  )}
                  
                  {status === 'friends' && (
                    <Button 
                      variant="outline" 
                      size="sm" 
                      disabled
                    >
                      Already Friends
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        )}
        
        {!isSearching && searchResults.length === 0 && searchTerm && (
          <div className="add-friend__message">No users found</div>
        )}
      </CardContent>
    </Card>
  );
};

export default AddFriend;
