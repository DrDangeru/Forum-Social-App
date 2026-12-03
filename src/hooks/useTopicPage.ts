import { useCallback, useEffect, useRef, useState } from 'react';
import { api, apiErrorMessage } from '../lib/api';
import type { Topic, TopicPage } from '../types/clientTypes';

interface PageState extends TopicPage {
  path: string | undefined;
  loading: boolean;
  error: string | null;
}

function emptyPage(path: string | undefined): PageState {
  return { path, topics: [], nextCursor: null, loading: !!path, error: null };
}

export function useTopicPage(path: string | undefined) {
  const [state, setState] = useState(() => emptyPage(path));
  const activePath = useRef<string | undefined>(undefined);
  const abortRef = useRef<AbortController | null>(null);
  const { topics, nextCursor, loading, error } = state.path === path ? state : emptyPage(path);

  const loadPage = useCallback(async (cursor: string | null, append: boolean) => {
    if (!path || path !== activePath.current) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setState((prev) => ({ ...(prev.path === path ? prev : emptyPage(path)), loading: true, error: null }));
    try {
      const url = cursor ? `${path}?cursor=${encodeURIComponent(cursor)}` : path;
      const page = await api.get<TopicPage>(url, { signal: controller.signal });
      if (controller.signal.aborted) return;
      setState((prev) => {
        if (prev.path !== path) return prev;
        const seen = new Set(prev.topics.map((topic) => topic.id));
        const topics = append
          ? [...prev.topics, ...page.topics.filter((topic) => !seen.has(topic.id))]
          : page.topics;
        return { path, topics, nextCursor: page.nextCursor, loading: false, error: null };
      });
    } catch (err) {
      if (controller.signal.aborted) return;
      console.error('Failed to fetch topics:', err);
      setState((prev) => prev.path === path
        ? { ...prev, loading: false, error: apiErrorMessage(err, 'Failed to load topics') }
        : prev);
    }
  }, [path]);

  useEffect(() => {
    activePath.current = path;
    setState(emptyPage(path));
    void loadPage(null, false);
    return () => {
      activePath.current = undefined;
      abortRef.current?.abort();
    };
  }, [path, loadPage]);

  const setTopics = useCallback((update: (topics: Topic[]) => Topic[]) => {
    setState((prev) => prev.path === path ? { ...prev, topics: update(prev.topics) } : prev);
  }, [path]);
  const refresh = useCallback(() => { void loadPage(null, false); }, [loadPage]);
  const loadMore = useCallback(() => {
    if (nextCursor && !loading) void loadPage(nextCursor, true);
  }, [nextCursor, loading, loadPage]);
  return { topics, setTopics, loading, error, nextCursor, loadMore, refresh };
}
