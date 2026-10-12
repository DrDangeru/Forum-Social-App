import { useState, useEffect, useRef } from 'react';
import { Input } from './ui/input';
import { Avatar } from './ui/avatar';
import { UserPlus, UserCheck, Clock, Search, Terminal, Zap, ShieldCheck } from 'lucide-react';
import { Button } from './ui/button';
import type { BasicProfile, UserSearchProps } from '../types/clientTypes';
import { api } from '../lib/api';

import './UserSearch.css';
export function UserSearch({ onUserSelect, getFriendStatus, className }: UserSearchProps) {
  const [query, setQuery] = useState<string>('');
  const [users, setUsers] = useState<BasicProfile[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const timeoutRef = useRef<number | null>(null);

  const searchUsers = async (searchQuery: string) => {
    if (!searchQuery.trim()) {
      setUsers([]);
      return;
    }

    try {
      setIsLoading(true);
      const data = await api.get<BasicProfile[]>(`/api/users/search?q=${encodeURIComponent(searchQuery)}`);
      setUsers(data);
    } catch (error) {
      console.error('Error searching users:', error);
      setUsers([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    timeoutRef.current = window.setTimeout(() => {
      searchUsers(query);
    }, 500);

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [query]);

  const handleUserSelect = async (user: BasicProfile) => {
    if (selectedUserId === user.userId) return; // Prevent double clicks
    setSelectedUserId(user.userId);
    try {
      await onUserSelect?.(user);
      // Keep the loading state for a moment to show feedback
      await new Promise(resolve => setTimeout(resolve, 500));
    } finally {
      setSelectedUserId(null);
    }
  };

  const getStatusBadge = (targetUserId: string) => {
    if (!getFriendStatus) return null;
    
    const status = getFriendStatus(targetUserId);
    switch (status) {
      case 'friends':
        return (
          <div className="user-search__badge-friends">
            <UserCheck size={12} />
            Active_Contact
          </div>
        );
      case 'sent':
        return (
          <div className="user-search__badge-pending">
            <Clock size={12} />
            Uplink_Pending
          </div>
        );
      case 'received':
        return (
          <div className="user-search__badge-incoming">
            <Zap size={12} />
            Action_Required
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className={className ? `user-search ${className}` : "user-search"}>
      <div className="user-search__search-box">
        <Search size={20} strokeWidth={3} className="user-search__search-icon" />
        <Input
          type="text"
          placeholder="SEARCH_GRID_BY_CALLSIGN_OR_NODE..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="user-search__search-input"
        />
      </div>
      
      {isLoading && (
        <div className="user-search__loading">
          <Terminal size={16} className="user-search__loading-icon" />
          <span className="user-search__loading-text">Scanning sector...</span>
        </div>
      )}

      <div className="user-search__results">
        {users.map((user) => {
          const status = getFriendStatus?.(user.userId) || 'none';
          return (
            <div
              key={user.userId}
              className="user-search__result neo-brutal-card"
            >
              <div className="user-search__result-user">
                <div className="user-search__avatar-frame">
                  <Avatar className="user-search__avatar">
                    <img
                      src={user.avatarUrl || '/default-avatar.png'}
                      alt={`${user.firstName} ${user.lastName}`}
                      className="user-search__avatar-image"
                    />
                  </Avatar>
                </div>
                <div className="user-search__result-info">
                  <h3 className="user-search__result-name">
                    {user.firstName} {user.lastName}
                  </h3>
                  <p className="user-search__result-username">@{user.username}</p>
                </div>
              </div>
              
              <div className="user-search__result-actions">
                {status === 'none' && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleUserSelect(user)}
                    disabled={selectedUserId === user.userId}
                    className="user-search__add-button"
                  >
                    <UserPlus size={16} strokeWidth={3} />
                    {selectedUserId === user.userId ? 'Transmitting...' : 'Establish Uplink'}
                  </Button>
                )}
                {getStatusBadge(user.userId)}
              </div>
            </div>
          );
        })}
        
        {!isLoading && query && users.length === 0 && (
          <div className="user-search__empty neo-brutal-card">
            <ShieldCheck size={48} className="empty-state__icon" />
            <p className="user-search__empty-text">Zero matches in current sector.</p>
          </div>
        )}
      </div>
    </div>
  );
}
