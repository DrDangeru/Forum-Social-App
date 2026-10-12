import { Avatar, AvatarImage, AvatarFallback } from "./ui/avatar";
import { Link } from "react-router";
import { Button } from "./ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";
import { useFriends } from "../hooks/useFriends";
import { getInitials } from "../lib/utils";
import { UserCheck, UserX, Clock, Search, Users as UsersIcon, UserPlus, ShieldAlert } from "lucide-react";
import { UserSearch } from './UserSearch';
import type { BasicProfile } from '../types/clientTypes';
import './Friends.css';

export default function Friends() {
  const { 
    friends, 
    receivedRequests, 
    sentRequests,
    acceptFriendRequest,
    rejectFriendRequest,
    removeFriend,
    getFriendRequestStatus,
    sendFriendRequest,
    isLoading,
    error: friendsError 
  } = useFriends();

  if (isLoading) return (
    <div className="friends__loading">
      <div className="friends__spinner" />
      <p className="friends__loading-text">Accessing Databases...</p>
    </div>
  );

  if (friendsError) return (
    <div className="container friends__error-wrapper">
      <div className="friends__error neo-brutal-card">
        <ShieldAlert size={64} className="friends__error-icon" />
        <h2 className="friends__error-title">System Breach</h2>
        <p className="friends__error-text">{friendsError}</p>
      </div>
    </div>
  );

  const handleUserSelect = async (user: BasicProfile) => {
    const status = getFriendRequestStatus(user.userId);
    if (status === 'none') {
      await sendFriendRequest(user.userId);
    }
  };

  return (
    <div className="friends">
      <div className="friends__header">
        <div className="friends__header-corner" />
        <h1 className="friends__title">Network</h1>
        <p className="friends__subtitle">Manage your operatives and connections</p>
      </div>

      <Tabs defaultValue="friends" className="friends__tabs">
        <TabsList className="friends__tabs-list">
          <TabsTrigger value="search" className="friends__tab">
            <Search size={16} />
            <span className="friends__tab-label">Recruit</span>
          </TabsTrigger>
          <TabsTrigger value="friends" className="friends__tab">
            <UsersIcon size={16} />
            <span className="friends__tab-label">Squad</span> ({friends.length})
          </TabsTrigger>
          <TabsTrigger value="received" className="friends__tab">
            <UserPlus size={16} />
            <span className="friends__tab-label">Incoming</span> ({receivedRequests.length})
          </TabsTrigger>
          <TabsTrigger value="sent" className="friends__tab">
            <Clock size={16} />
            <span className="friends__tab-label">Pending</span> ({sentRequests.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="search" className="friends__panel">
          <div className="friends__search neo-brutal-card">
            <h2 className="friends__search-title">
              <Search size={24} strokeWidth={3} />
              Search the Grid
            </h2>
            <UserSearch 
              onUserSelect={handleUserSelect}
              getFriendStatus={(userId: string) => getFriendRequestStatus(userId)}
              className="friends__user-search"
            />
          </div>
        </TabsContent>

        <TabsContent value="friends" className="friends__panel">
          <div className="friends__grid">
            {friends.length === 0 ? (
              <div className="friends__empty neo-brutal-card">
                <UsersIcon size={64} strokeWidth={1.5} className="friends__empty-icon" />
                <p className="friends__empty-text">No connections detected.</p>
              </div>
            ) : (
              friends.map((friend) => (
                <div key={friend.userId} className="friends__card friends__card--friend neo-brutal-card">
                  <div className="friends__card-body">
                    <div className="friends__avatar-frame">
                      <Avatar className="friends__avatar">
                        <AvatarImage src={friend.avatarUrl || undefined} />
                        <AvatarFallback className="friends__avatar-fallback friends__avatar-fallback--friend">
                          {getInitials(`${friend.firstName} ${friend.lastName}`)}
                        </AvatarFallback>
                      </Avatar>
                    </div>
                    <div className="friends__info">
                      <Link 
                        to={`/profile/${friend.userId}`} 
                        className="friends__name"
                      >
                        {friend.firstName} {friend.lastName}
                      </Link>
                      <p className="friends__username">
                        @{friend.username}
                      </p>
                    </div>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => removeFriend(friend.userId)}
                      className="friends__remove"
                    >
                      <UserX size={16} />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </TabsContent>

        <TabsContent value="received" className="friends__panel">
          <div className="friends__grid">
            {receivedRequests.length === 0 ? (
              <div className="friends__empty neo-brutal-card">
                <UserPlus size={64} strokeWidth={1.5} className="friends__empty-icon" />
                <p className="friends__empty-text">No incoming requests.</p>
              </div>
            ) : (
              receivedRequests.map((request) => (
                <div key={request.id} className="friends__card neo-brutal-card">
                  <div className="friends__card-body">
                    <div className="friends__avatar-frame">
                      <Avatar className="friends__avatar">
                        <AvatarImage src={request.senderAvatarUrl || undefined} />
                        <AvatarFallback className="friends__avatar-fallback friends__avatar-fallback--received">
                          {getInitials(`${request.senderFirstName} ${request.senderLastName}`)}
                        </AvatarFallback>
                      </Avatar>
                    </div>
                    <div className="friends__info">
                      <Link 
                        to={`/profile/${request.senderId}`} 
                        className="friends__name"
                      >
                        {request.senderFirstName} {request.senderLastName}
                      </Link>
                      <p className="friends__username">
                        @{request.senderUsername}
                      </p>
                    </div>
                    <div className="friends__actions">
                      <Button
                        variant="default"
                        size="sm"
                        onClick={() => request.id && acceptFriendRequest(request.id.toString())}
                        className="friends__accept"
                      >
                        <UserCheck size={16} />
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => request.id && rejectFriendRequest(request.id.toString())}
                        className="friends__reject"
                      >
                        <UserX size={16} />
                      </Button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </TabsContent>

        <TabsContent value="sent" className="friends__panel">
          <div className="friends__grid">
            {sentRequests.length === 0 ? (
              <div className="friends__empty neo-brutal-card">
                <Clock size={64} strokeWidth={1.5} className="friends__empty-icon" />
                <p className="friends__empty-text">No active outbound requests.</p>
              </div>
            ) : (
              sentRequests.map((request) => (
                <div key={request.id} className="friends__card friends__card--sent neo-brutal-card">
                  <div className="friends__card-body">
                    <div className="friends__avatar-frame">
                      <Avatar className="friends__avatar">
                        <AvatarImage src={request.receiverAvatarUrl || undefined} />
                        <AvatarFallback className="friends__avatar-fallback friends__avatar-fallback--sent">
                          {getInitials(`${request.receiverFirstName} ${request.receiverLastName}`)}
                        </AvatarFallback>
                      </Avatar>
                    </div>
                    <div className="friends__info">
                      <Link 
                        to={`/profile/${request.receiverId}`} 
                        className="friends__name"
                      >
                        {request.receiverFirstName} {request.receiverLastName}
                      </Link>
                      <p className="friends__username friends__username--spaced">
                        @{request.receiverUsername}
                      </p>
                      <div className="friends__pending-badge">
                        <Clock size={12} strokeWidth={3} />
                        Transmitting...
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
