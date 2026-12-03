import { useCallback } from 'react';
import { api } from '../lib/api';
import { useAuth } from './useAuth';
import { useTopicPage } from './useTopicPage';

export function useTopics() {
  const { user } = useAuth();

  const userPage = useTopicPage(user ? `/api/topics/user/${user.userId}` : undefined);
  const friendPage = useTopicPage(user ? `/api/topics/friends/${user.userId}` : undefined);
  const followedPage = useTopicPage(user ? `/api/topics/followed/${user.userId}` : undefined);

  const { refresh: refreshUserTopics } = userPage;
  const { refresh: refreshFriendTopics } = friendPage;
  const { refresh: refreshFollowedTopics } = followedPage;

  const followTopic = useCallback(async (topicId: number) => {
    if (!user) return false;

    try {
      await api.post(`/api/topics/follows`, {
        userId: user.userId,
        topicId
      });
      // Refresh followed topics after following a new one
      refreshFollowedTopics();
      return true;
    } catch (err) {
      console.error('Failed to follow topic:', err);
      return false;
    }
  }, [user, refreshFollowedTopics]);

  const unfollowTopic = useCallback(async (topicId: number) => {
    if (!user) return false;

    try {
      await api.delete(`/api/topics/follows`, {
        userId: user.userId,
        topicId
      });
      // Refresh followed topics after unfollowing
      refreshFollowedTopics();
      return true;
    } catch (err) {
      console.error('Failed to unfollow topic:', err);
      return false;
    }
  }, [user, refreshFollowedTopics]);

  const checkFollowStatus = useCallback(async (topicId: number) => {
    if (!user) return false;

    try {
      // Get all follows for this user
      const follows = await api.get(`/api/topics/follows/${user.userId}`);
      // Check if the topicId is in the response
      return follows.some((follow: any) => follow.topicId === topicId);
    } catch (err) {
      console.error('Failed to check follow status:', err);
      return false;
    }
  }, [user]);

  const refreshTopics = useCallback(() => {
    refreshUserTopics();
    refreshFriendTopics();
    refreshFollowedTopics();
  }, [refreshUserTopics, refreshFriendTopics, refreshFollowedTopics]);

  return {
    userTopics: userPage.topics,
    friendTopics: friendPage.topics,
    followedTopics: followedPage.topics,
    userTopicsLoading: userPage.loading,
    friendTopicsLoading: friendPage.loading,
    followedTopicsLoading: followedPage.loading,
    userTopicsError: userPage.error,
    friendTopicsError: friendPage.error,
    followedTopicsError: followedPage.error,
    friendTopicsNextCursor: friendPage.nextCursor,
    loadMoreFriendTopics: friendPage.loadMore,
    refreshFriendTopics: friendPage.refresh,
    followedTopicsNextCursor: followedPage.nextCursor,
    loadMoreFollowedTopics: followedPage.loadMore,
    refreshFollowedTopics: followedPage.refresh,
    refreshTopics,
    followTopic,
    unfollowTopic,
    checkFollowStatus
  };
}
