import { useState, useEffect, useCallback } from 'react';
import type { FriendRequest, BasicProfile, UseFriendsReturn, UserSearchFriendStatus } from '../types/clientTypes';
import { useAuth } from './useAuth';
import { api } from '../lib/api';

/**
 * Interface for the return value of the useFriends hook.
 * This interface is divided into three sections:
 * 1. Data: This section contains the state variables for friends, requests, and loading status.
 * 2. Actions: This section contains functions to perform actions related to friends and requests.
 * 3. Status checks: This section contains functions to check the status of friends and requests.
 */
export function useFriends(): UseFriendsReturn {
  const { user } = useAuth();
  const [friends, setFriends] = useState<BasicProfile[]>([]);
  const [receivedRequests, setReceivedRequests] = useState<FriendRequest[]>([]);
  const [sentRequests, setSentRequests] = useState<FriendRequest[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Helper function to execute API calls with error handling
  const executeApiCall = useCallback(async <T>(
    apiCallFn: () => Promise<T>
  ): Promise<T | null> => {
    if (!user) return null;
    
    setIsLoading(true);
    setError(null);
    
    try {
      const result = await apiCallFn();
      return result;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      console.error('API call error:', err);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  // Fetch friends and requests
  const fetchFriendsAndRequests = useCallback(async () => {
    if (!user) return;

    await executeApiCall(async () => {
      const [friendsData, requestsData] = await Promise.all([
        api.get<BasicProfile[]>(`/api/friends/${user.userId}`),
        api.get<{ received?: FriendRequest[]; sent?: FriendRequest[] }>(`/api/friends/${user.userId}/requests`)
      ]);

      setFriends(friendsData);
      setReceivedRequests(requestsData.received || []);
      setSentRequests(requestsData.sent || []);
    });
  }, [user, executeApiCall]);

  // Send a friend request
  const sendFriendRequest = useCallback(async (targetUserId: string): Promise<void> => {
    if (!user) return;
    
    console.log('[Frontend] Sending friend request:', { 
      senderId: user.userId, 
      receiverId: targetUserId 
    });
    
    await executeApiCall(async () => {
      const newRequest = await api.post<FriendRequest>('/api/friends/request', {
        senderId: user.userId,
        receiverId: targetUserId,
      });
      console.log('[Frontend] Friend request successful:', newRequest);
      setSentRequests(prev => [...prev, newRequest]);

      // Force refresh of friend requests
      await fetchFriendsAndRequests();
    });
  }, [user, executeApiCall, fetchFriendsAndRequests]);

  // Accept a friend request
  const acceptFriendRequest = useCallback(async (requestId: string): Promise<void> => {
    if (!user) return;

    await executeApiCall(async () => {
      await api.put(`/api/friends/request/${requestId}`, {
        status: 'accepted',
        userId: user.userId
      });

      await fetchFriendsAndRequests();
    });
  }, [user, executeApiCall, fetchFriendsAndRequests]);

  // Reject a friend request
  const rejectFriendRequest = useCallback(async (requestId: string): Promise<void> => {
    if (!user) return;

    await executeApiCall(async () => {
      await api.put(`/api/friends/request/${requestId}`, {
        status: 'rejected',
        userId: user.userId
      });

      await fetchFriendsAndRequests();
    });
  }, [user, executeApiCall, fetchFriendsAndRequests]);

  // Remove a friend
  const removeFriend = useCallback(async (friendId: string): Promise<void> => {
    if (!user) return;
    
    await executeApiCall(async () => {
      await api.delete(`/api/friends/${user.userId}/friend/${friendId}`);
      
      // Refresh friends
      await fetchFriendsAndRequests();
    });
  }, [user, executeApiCall, fetchFriendsAndRequests]);

  // Utility function to check if a user is a friend
  const isFriend = useCallback((targetUserId: string): boolean => {
    return friends.some(friend => friend.userId === targetUserId);
  }, [friends]);

  // Utility function to check if there's a pending request from a user
  const hasPendingRequestFrom = useCallback((targetUserId: string): boolean => {
    return receivedRequests.some(
      request => request.senderId === targetUserId && request.status === 'pending'
    );
  }, [receivedRequests]);

  // Utility function to check if there's a pending request to a user
  const hasPendingRequestTo = useCallback((targetUserId: string): boolean => {
    return sentRequests.some(
      request => request.receiverId === targetUserId && request.status === 'pending'
    );
  }, [sentRequests]);

  // Get the overall friend status with a user
  const getFriendRequestStatus = useCallback(
    (targetUserId: string): UserSearchFriendStatus => {
      if (isFriend(targetUserId)) return 'friends';
      if (hasPendingRequestFrom(targetUserId)) return 'received';
      if (hasPendingRequestTo(targetUserId)) return 'sent';
      return 'none';
    },
    [isFriend, hasPendingRequestFrom, hasPendingRequestTo]
  );

  // Initial fetch
  useEffect(() => {
    fetchFriendsAndRequests();
  }, [fetchFriendsAndRequests]);

  return {
    friends,
    receivedRequests,
    sentRequests,
    isLoading,
    error,
    
    // Friend request actions
    sendFriendRequest,
    acceptFriendRequest,
    rejectFriendRequest,
    removeFriend,
    refreshFriends: fetchFriendsAndRequests,
    isFriend,
    // Friend request status checks
    hasPendingRequestFrom,
    hasPendingRequestTo,
    getFriendRequestStatus,
  };
}
