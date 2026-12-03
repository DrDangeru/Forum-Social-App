import { Router, Response } from 'express';
import db from '../db.js';
import { AuthRequest } from '../middleware/auth.js';

const router = Router();

// Store active SSE connections
const clients = new Map<string, Response[]>();

// Prepared statement for top regional topics, shared across connections
const regionalTopicsStatement = db.prepare(`
  SELECT
    t.id,
    t.title,
    t.description,
    t.region,
    t.createdBy,
    t.createdAt,
    u.username as creatorUsername,
    u.avatarUrl as creatorAvatarUrl,
    COUNT(p.id) as postCount,
    MAX(p.createdAt) as lastActivity
  FROM topics t
  JOIN users u ON t.createdBy = u.userId
  LEFT JOIN posts p ON p.topicId = t.id
  WHERE t.region = ?
  GROUP BY t.id
  ORDER BY lastActivity DESC, postCount DESC, t.createdAt DESC
  LIMIT 5
`);

// Share the regional topic result per region for 15 seconds
const regionalTopicCache = new Map<string, { expiresAt: number;
  topics: ReturnType<typeof regionalTopicsStatement.all> }>();

function getRegionalTopics(region: string) {
  const now = Date.now();
  const cached = regionalTopicCache.get(region);
  if (cached && cached.expiresAt > now) return cached.topics;
  const topics = regionalTopicsStatement.all(region);
  regionalTopicCache.delete(region);
  regionalTopicCache.set(region, { expiresAt: now + 15000, topics });
  if (regionalTopicCache.size > 128) {
    const oldest = regionalTopicCache.keys().next().value;
    if (oldest !== undefined) regionalTopicCache.delete(oldest);
  }
  return topics;
}

// Helper to send SSE message; returns false when the connection is gone
const sendSSE = (res: Response, event: string, data: any): boolean => {
  try {
    if (res.writableEnded || res.destroyed) return false;
    res.write(`event: ${event}\n`);
    res.write(`data: ${JSON.stringify(data)}\n\n`);
    return true;
  } catch {
    return false;
  }
};

// SSE endpoint for regional top topics
router.get('/regional-topics', (req: AuthRequest, res: Response) => {
  const userId = req.user?.userId;
  if (!userId) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  // Set SSE headers
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  // Fetch seeded mock topics from database (IDs 901-905)
  const mockRegionalTopics = db.prepare(`
    SELECT 
      t.id,
      t.title,
      t.description,
      t.region,
      u.username as creatorUsername,
      u.avatarUrl as creatorAvatarUrl,
      COUNT(p.id) as postCount
    FROM topics t
    JOIN users u ON t.createdBy = u.userId
    LEFT JOIN posts p ON p.topicId = t.id
    WHERE t.id BETWEEN 901 AND 905
    GROUP BY t.id
    ORDER BY t.id
  `).all() as any[];

  // Function to fetch and send regional topics
  const sendRegionalTopics = () => {
    const user = db.prepare('SELECT region FROM users WHERE userId = ?')
      .get(userId) as { region: string | null } | undefined;
    const region = user?.region;

    if (!region) {
      // Still show mock topics even without region set
      if (!sendSSE(res, 'regional-topics', {
        topics: mockRegionalTopics,
        region: 'Global',
        message: 'Set your region for local news'
      })) {
        cleanup();
      }
      return;
    }

    // Combine real topics with mock topics (mock first, then real);
    // skip the regional query entirely when mocks already fill the response
    const combinedTopics = mockRegionalTopics.length >= 5
      ? mockRegionalTopics.slice(0, 5)
      : [...mockRegionalTopics, ...getRegionalTopics(region)].slice(0, 5);

    if (!sendSSE(res, 'regional-topics', {
      topics: combinedTopics,
      region,
      timestamp: new Date().toISOString()
    })) {
      cleanup();
    }
  };

  let intervalId: ReturnType<typeof setInterval> | undefined;
  let cleanedUp = false;
  const cleanup = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    if (intervalId !== undefined) {
      clearInterval(intervalId);
    }
    const userClients = clients.get(`regional-${userId}`);
    if (userClients) {
      const index = userClients.indexOf(res);
      if (index > -1) userClients.splice(index, 1);
      if (userClients.length === 0) clients.delete(`regional-${userId}`);
    }
  };

  // Send initial data
  sendRegionalTopics();
  if (cleanedUp) return;

  // Send updates every 30 seconds
  intervalId = setInterval(sendRegionalTopics, 30000);

  // Store connection
  if (!clients.has(`regional-${userId}`)) {
    clients.set(`regional-${userId}`, []);
  }
  clients.get(`regional-${userId}`)?.push(res);

  // Cleanup on close
  req.on('close', cleanup);
  res.on('close', cleanup);
});

// SSE endpoint for followed topics updates
router.get('/followed-topics', (req: AuthRequest, res: Response) => {
  const userId = req.user?.userId;
  if (!userId) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  // Set SSE headers
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  // Function to fetch and send followed topics
  const sendFollowedTopics = () => {
    const topics = db.prepare(`
      SELECT 
        t.id,
        t.title,
        t.description,
        t.region,
        t.createdBy,
        t.createdAt,
        u.username as creatorUsername,
        u.avatarUrl as creatorAvatarUrl,
        COUNT(p.id) as postCount,
        MAX(p.createdAt) as lastActivity,
        COUNT(CASE WHEN p.createdAt > datetime('now', '-1 day') THEN 1 END) as newPosts
      FROM topics t
      JOIN users u ON t.createdBy = u.userId
      LEFT JOIN posts p ON p.topicId = t.id
      WHERE t.id IN (SELECT topicId FROM follows WHERE followerId = ? AND topicId IS NOT NULL)
      GROUP BY t.id
      ORDER BY newPosts DESC, lastActivity DESC
      LIMIT 5
    `).all(userId);

    if (!sendSSE(res, 'followed-topics', {
      topics,
      timestamp: new Date().toISOString()
    })) {
      cleanup();
    }
  };

  let intervalId: ReturnType<typeof setInterval> | undefined;
  let cleanedUp = false;
  const cleanup = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    if (intervalId !== undefined) {
      clearInterval(intervalId);
    }
    const userClients = clients.get(`followed-${userId}`);
    if (userClients) {
      const index = userClients.indexOf(res);
      if (index > -1) userClients.splice(index, 1);
      if (userClients.length === 0) clients.delete(`followed-${userId}`);
    }
  };

  // Send initial data
  sendFollowedTopics();
  if (cleanedUp) return;

  // Send updates every 30 seconds
  intervalId = setInterval(sendFollowedTopics, 30000);

  // Store connection
  if (!clients.has(`followed-${userId}`)) {
    clients.set(`followed-${userId}`, []);
  }
  clients.get(`followed-${userId}`)?.push(res);

  // Cleanup on close
  req.on('close', cleanup);
  res.on('close', cleanup);
});

export default router;
