import express from 'express';
import type { Request, Response } from 'express';
import db from '../db.js';
import { handleServerError } from '../utils.js';
import { Post } from '../types/types.js';
import type { AuthRequest } from '../middleware/auth.js';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp']);

// Configure Multer storage
const storage = multer.diskStorage({
  destination: (req, _file, cb) => {
    const authUserId = (req as AuthRequest).user?.userId;
    if (!authUserId) {
      cb(new Error('Unauthorized'), '');
      return;
    }
    const safeUserId = path.basename(authUserId);
    
    // Create uploads directory if it doesn't exist
    const uploadsDir = path.join(__dirname, '..', 'uploads');
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }
    
    // Create user-specific directory
    const uploadPath = path.join(uploadsDir, safeUserId);
    fs.mkdirSync(uploadPath, { recursive: true });
    cb(null, uploadPath);
  },
  filename: (_req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const safeBase = path.basename(file.originalname).replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${uniqueSuffix}-${safeBase}`);
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_IMAGE_MIMES.has(file.mimetype)) {
      return cb(new Error('Only JPEG, PNG, GIF, and WebP image files are allowed'));
    }
    cb(null, true);
  }
});

const router = express.Router();

const uploadSingleImage: express.RequestHandler = (req, res, next) => {
  if (req.is('multipart/form-data')) {
    return upload.single('image')(req, res, next);
  }
  return next();
};

// Verify the uploaded file's magic bytes match an allowed image format
function isValidImageFile(filePath: string): boolean {
  let fd: number | undefined;
  try {
    fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(12);
    if (fs.readSync(fd, buf, 0, 12, 0) < 12) {
      return false;
    }
    const isJpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    const isPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47
      && buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a;
    const isGif = buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38;
    const isWebp = buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46
      && buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50;
    return isJpeg || isPng || isGif || isWebp;
  } catch {
    return false;
  } finally {
    if (fd !== undefined) {
      try {
        fs.closeSync(fd);
      } catch {
        // Ignore close errors
      }
    }
  }
}

// Static filters for the topic list routes (source constants only, never user input)
const PUBLIC_TOPICS_FILTER = 't.isPublic = 1';
const FOLLOWED_TOPICS_FILTER =
  't.id IN (SELECT topicId FROM follows WHERE followerId = @userId AND topicId IS NOT NULL)';
const USER_TOPICS_FILTER = `t.createdBy = @userId AND (
  t.isPublic = 1
  OR t.createdBy = @authUserId
  OR EXISTS (
    SELECT 1 FROM friendships f
    WHERE f.status = 'accepted'
      AND ((f.userId = @authUserId AND f.friendId = t.createdBy)
        OR (f.friendId = @authUserId AND f.userId = t.createdBy))
  )
)`;
const FRIEND_TOPICS_FILTER = `t.createdBy IN (
  SELECT friendId FROM friendships
  WHERE userId = @userId AND status = 'accepted'
  UNION
  SELECT userId FROM friendships
  WHERE friendId = @userId AND status = 'accepted'
)`;

const LIST_DEFAULT_LIMIT = 20;
const LIST_MAX_LIMIT = 50;
const POSTS_DEFAULT_LIMIT = 50;
const POSTS_MAX_LIMIT = 100;
const MAX_CURSOR_LENGTH = 512;

interface PageCursor {
  createdAt: string | null;
  id: number;
}

function encodeCursor(createdAt: string | null, id: number): string {
  return Buffer.from(JSON.stringify([createdAt, id])).toString('base64url');
}

function decodeCursor(raw: unknown): PageCursor | undefined {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > MAX_CURSOR_LENGTH
      || !/^[A-Za-z0-9_-]+$/.test(raw)) {
    return undefined;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
  } catch {
    return undefined;
  }
  if (!Array.isArray(parsed) || parsed.length !== 2) {
    return undefined;
  }
  const [createdAt, id] = parsed;
  if (createdAt !== null && typeof createdAt !== 'string') {
    return undefined;
  }
  if (typeof id !== 'number' || !Number.isSafeInteger(id) || id <= 0) {
    return undefined;
  }
  return { createdAt, id };
}

function parseLimit(raw: unknown, defaultLimit: number, maxLimit: number): number | undefined {
  if (raw === undefined) {
    return defaultLimit;
  }
  if (typeof raw !== 'string' || !/^\d+$/.test(raw)) {
    return undefined;
  }
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < 1 || value > maxLimit) {
    return undefined;
  }
  return value;
}

// Cursor predicate for rows ordered by (createdAt DESC, id DESC), split into a
// UNION ALL so SQLite can seek both the timestamped range and the NULL tail;
// rows with NULL createdAt sort last and are only reachable via a NULL cursor
// or appended after a non-NULL cursor position.
function pageSelect(base: string, alias: string, cursor: PageCursor | null) {
  const innerOrder = `ORDER BY ${alias}.createdAt DESC, ${alias}.id DESC LIMIT @fetchLimit`;
  const outerOrder = 'ORDER BY createdAt DESC, id DESC LIMIT @fetchLimit';
  if (!cursor) return { query: `${base} ${innerOrder}`, params: {} };
  if (cursor.createdAt === null) {
    return {
      query: `${base} AND ${alias}.createdAt IS NULL AND ${alias}.id < @cursorId ${innerOrder}`,
      params: { cursorId: cursor.id }
    };
  }
  return {
    query:
      `SELECT * FROM (${base} AND (${alias}.createdAt, ${alias}.id) < (@cursorAt, @cursorId) ${innerOrder}) ` +
      `UNION ALL ` +
      `SELECT * FROM (${base} AND ${alias}.createdAt IS NULL ${innerOrder}) ` +
      outerOrder,
    params: { cursorAt: cursor.createdAt, cursorId: cursor.id }
  };
}

interface TopicPageRow {
  id: number;
  title: string;
  description: string | null;
  createdAt: string | null;
  createdBy: string;
  isPublic: number | null;
  updatedAt: string | null;
  creatorUsername: string;
  creatorAvatarUrl: string | null;
  postCount: number;
  previewJson: string | null;
}

// Shared paginated topic list: { topics, nextCursor } with a one-post preview
// and true postCount per topic.
function sendTopicPage(
  req: Request,
  res: Response,
  filter: string,
  filterParams: Record<string, string> = {}
): void {
  const cursorRaw = req.query.cursor;
  let cursor: PageCursor | null = null;
  if (cursorRaw !== undefined) {
    const decoded = decodeCursor(cursorRaw);
    if (decoded === undefined) {
      res.status(400).json({ error: 'Invalid cursor' });
      return;
    }
    cursor = decoded;
  }
  const limit = parseLimit(req.query.limit, LIST_DEFAULT_LIMIT, LIST_MAX_LIMIT);
  if (limit === undefined) {
    res.status(400).json({ error: 'Invalid limit' });
    return;
  }

  const page = pageSelect(`
    SELECT t.id AS id, t.title, t.description, t.createdAt AS createdAt, t.createdBy, t.isPublic,
           t.updatedAt, u.username AS creatorUsername, u.avatarUrl AS creatorAvatarUrl
    FROM topics t JOIN users u ON u.userId = t.createdBy
    WHERE ${filter}
  `, 't', cursor);
  const rows = db.prepare(`
    WITH topicPage AS (
      ${page.query}
    )
    SELECT page.*,
           (SELECT COUNT(*) FROM posts WHERE topicId = page.id) AS postCount,
           (SELECT json_object('postId', p.id, 'topicId', p.topicId, 'posterId', p.createdBy,
                               'content', p.content, 'createdAt', p.createdAt, 'updatedAt', p.updatedAt,
                               'imageUrl', p.imageUrl, 'authorUsername', pu.username,
                               'authorAvatarUrl', pu.avatarUrl)
            FROM posts p JOIN users pu ON pu.userId = p.createdBy
            WHERE p.topicId = page.id ORDER BY p.createdAt ASC, p.id ASC LIMIT 1) AS previewJson
    FROM topicPage page ORDER BY page.createdAt DESC, page.id DESC
  `).all({
    ...filterParams,
    ...page.params,
    fetchLimit: limit + 1
  }) as TopicPageRow[];

  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
  const lastRow = pageRows[pageRows.length - 1];
  const nextCursor = hasMore && lastRow
    ? encodeCursor(lastRow.createdAt, lastRow.id)
    : null;

  const topics = pageRows.map((row) => {
    const { previewJson, postCount, ...topic } = row;
    return {
      ...topic,
      description: topic.description ?? topic.title,
      isPublic: topic.isPublic === 1,
      updatedAt: topic.updatedAt ?? topic.createdAt,
      postCount,
      posts: previewJson === null ? [] : [JSON.parse(previewJson)]
    };
  });

  res.json({ topics, nextCursor });
}

// Get all topics
router.get('/', (req: Request, res: Response) => {
  try {
    sendTopicPage(req, res, PUBLIC_TOPICS_FILTER);
  } catch (error) {
    handleServerError(res, error, 'Failed to get topics');
  }
});

// Get topics followed by a user
router.get('/followed/:userId', (req: Request, res: Response) => {
  try {
    const { userId } = req.params as { userId: string };
    const authUserId = (req as AuthRequest).user?.userId;
    if (!authUserId || authUserId !== userId) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    sendTopicPage(req, res, FOLLOWED_TOPICS_FILTER, { userId });
  } catch (error) {
    handleServerError(res, error, 'Failed to get followed topics');
  }
});

// Get topics by user ID
router.get('/user/:userId', (req: Request, res: Response) => {
  try {
    const { userId } = req.params as { userId: string };
    sendTopicPage(req, res, USER_TOPICS_FILTER, {
      userId,
      authUserId: (req as AuthRequest).user?.userId ?? ''
    });
  } catch (error) {
    handleServerError(res, error, 'Failed to get user topics');
  }
});

// Get topics from friends
router.get('/friends/:userId', (req: Request, res: Response) => {
  try {
    const { userId } = req.params as { userId: string };
    const authUserId = (req as AuthRequest).user?.userId;
    if (!authUserId || authUserId !== userId) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    sendTopicPage(req, res, FRIEND_TOPICS_FILTER, { userId });
  } catch (error) {
    handleServerError(res, error, 'Failed to get friend topics');
  }
});

// Get a specific topic by ID
router.get('/:topicId', (req: Request, res: Response) => {
  try {
    const { topicId } = req.params;
    const authUserId = (req as AuthRequest).user?.userId;

    const beforeRaw = req.query.before;
    let before: PageCursor | null = null;
    if (beforeRaw !== undefined) {
      const decoded = decodeCursor(beforeRaw);
      if (decoded === undefined) {
        return res.status(400).json({ error: 'Invalid cursor' });
      }
      before = decoded;
    }
    const limit = parseLimit(req.query.limit, POSTS_DEFAULT_LIMIT, POSTS_MAX_LIMIT);
    if (limit === undefined) {
      return res.status(400).json({ error: 'Invalid limit' });
    }

    const topic = db.prepare(`
      SELECT t.id, t.title, t.description, t.createdAt,
             u.username as creatorUsername, u.avatarUrl as creatorAvatarUrl,
             COALESCE(ut.userId, t.createdBy) as createdBy,
             t.isPublic, t.updatedAt,
             (SELECT COUNT(*) FROM posts WHERE topicId = t.id) AS postCount
      FROM topics t
      LEFT JOIN userTopics ut ON t.id = ut.topicId
      JOIN users u ON COALESCE(ut.userId, t.createdBy) = u.userId
      WHERE t.id = ?
        AND (
          t.isPublic = 1
          OR COALESCE(ut.userId, t.createdBy) = ?
          OR EXISTS (
            SELECT 1 FROM friendships f
            WHERE f.status = 'accepted'
              AND (
                (f.userId = ? AND f.friendId = COALESCE(ut.userId, t.createdBy))
                OR (f.friendId = ? AND f.userId = COALESCE(ut.userId, t.createdBy))
              )
          )
        )
      LIMIT 1
    `).get(topicId, authUserId ?? '', authUserId ?? '', authUserId ?? '') as { id: number; title: string; createdAt: string;
      creatorUsername: string; creatorAvatarUrl: string | null; createdBy: string; description: string | null;
      isPublic: number | null; updatedAt: string | null; postCount: number } | null;

    if (!topic) {
      return res.status(404).json({ error: 'Topic not found' });
    }

    // Posts are selected newest-first for pagination, then reversed for display
    const page = pageSelect(`
      SELECT p.id AS id, p.topicId, p.content, p.createdBy, p.createdAt AS createdAt, p.updatedAt,
             p.imageUrl, u.username as authorUsername, u.avatarUrl as authorAvatarUrl
      FROM posts p
      JOIN users u ON p.createdBy = u.userId
      WHERE p.topicId = @topicId
    `, 'p', before);
    const postRows = db.prepare(page.query).all({
      topicId,
      ...page.params,
      fetchLimit: limit + 1
    }) as {
      id: number; topicId: number; content: string; createdBy: string; createdAt: string;
      updatedAt: string; imageUrl: string | null;
      authorUsername: string; authorAvatarUrl: string | null;
    }[];

    const hasMore = postRows.length > limit;
    const pageRows = hasMore ? postRows.slice(0, limit) : postRows;
    const oldestIncluded = pageRows[pageRows.length - 1];
    const nextPostsCursor = hasMore && oldestIncluded
      ? encodeCursor(oldestIncluded.createdAt, oldestIncluded.id)
      : null;

    const posts: Post[] = [...pageRows].reverse().map((row) => ({
      postId: row.id,
      topicId: row.topicId,
      posterId: row.createdBy,
      content: row.content,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      imageUrl: row.imageUrl,
      authorUsername: row.authorUsername,
      authorAvatarUrl: row.authorAvatarUrl
    }));

    const topicWithPosts = {
      ...topic,
      description: topic.description ?? topic.title,
      isPublic: topic.isPublic === 1,
      updatedAt: topic.updatedAt ?? topic.createdAt,
      posts,
      nextPostsCursor
    };

    res.json(topicWithPosts);
  } catch (error) {
    handleServerError(res, error, 'Failed to get topic');
  }
});

// Create a new topic with first post
router.post('/', (req: Request, res: Response) => {
  try {
    const authUserId = (req as AuthRequest).user?.userId;
    const { title, description, createdBy, isPublic, firstPostContent } = req.body;
    
    if (!authUserId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    if (createdBy && createdBy !== authUserId) {
      return res.status(403).json({ error: 'Unauthorized user for topic creation' });
    }
    if (!title?.trim() || !description?.trim()) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    try {
      const newTopic = db.transaction(() => {
        // Insert the topic
        const topicResult = db.prepare(`
          INSERT INTO topics (title, description, createdBy, isPublic, createdAt, updatedAt)
          VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        `).run(title, description, authUserId, isPublic ? 1 : 0);

        const topicId = Number(topicResult.lastInsertRowid);

        // Associate the topic with the user
        db.prepare(`
          INSERT INTO userTopics (userId, topicId, createdAt)
          VALUES (?, ?, CURRENT_TIMESTAMP)
        `).run(authUserId, topicId);

        // Get user info
        const user = db.prepare(`
          SELECT username, avatarUrl FROM users WHERE userId = ?
        `).get(authUserId) as { username: string; avatarUrl: string | null } | undefined;

        if (!user) {
          throw new Error('User not found');
        }

        // Insert the first post if provided
        const posts: Post[] = [];
        if (firstPostContent?.trim()) {
          const postResult = db.prepare(`
            INSERT INTO posts (topicId, content, createdBy, createdAt, updatedAt)
            VALUES (?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
          `).run(topicId, firstPostContent, authUserId);

          const postId = Number(postResult.lastInsertRowid);

          posts.push({
            postId,
            topicId,
            posterId: authUserId,
            content: firstPostContent,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            authorUsername: user.username,
            authorAvatarUrl: user.avatarUrl,
            imageUrl: null
          });
        }

        return {
          id: topicId,
          title,
          description,
          createdBy: authUserId,
          isPublic,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          creatorUsername: user.username,
          posts
        };
      })();

      res.status(201).json(newTopic);
    } catch (error) {
      handleServerError(res, error, 'Failed to create topic');
    }
  } catch (error) {
    handleServerError(res, error, 'Failed to process request');
  }
});

// Add a post to a topic
router.post('/:topicId/posts', uploadSingleImage, async (req: Request, res: Response) => {
  try {
    const { topicId } = req.params as { topicId: string };
    const { content, createdBy } = req.body;

    const authUserId = (req as AuthRequest).user?.userId;
    if (!authUserId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    if (createdBy && createdBy !== authUserId) {
      if (req.file?.path && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      return res.status(403).json({ error: 'Unauthorized user for post creation' });
    }

    // Check that the topic exists and is visible to the caller
    const topic = db.prepare(`
      SELECT t.id,
        CASE WHEN (
          t.isPublic = 1
          OR COALESCE(ut.userId, t.createdBy) = ?
          OR EXISTS (
            SELECT 1 FROM friendships f
            WHERE f.status = 'accepted'
              AND (
                (f.userId = ? AND f.friendId = COALESCE(ut.userId, t.createdBy))
                OR (f.friendId = ? AND f.userId = COALESCE(ut.userId, t.createdBy))
              )
          )
        ) THEN 1 ELSE 0 END AS isVisible
      FROM topics t
      LEFT JOIN userTopics ut ON t.id = ut.topicId
      WHERE t.id = ?
      LIMIT 1
    `).get(authUserId, authUserId, authUserId, topicId) as
      { id: number; isVisible: number } | null;

    if (!topic) {
      if (req.file?.path && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      return res.status(404).json({ error: 'Topic not found' });
    }
    if (!topic.isVisible) {
      if (req.file?.path && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      return res.status(403).json({ error: 'Forbidden' });
    }

    // Insert the post
    let postId = 0;
    const postContent = typeof content === 'string' ? content.trim() : '';
    const imageUrl = req.file ? `/uploads/${authUserId}/${req.file.filename}` : null;
    if (req.file && !isValidImageFile(req.file.path)) {
      fs.unlinkSync(req.file.path);
      return res.status(400).json({ error: 'Invalid image file content' });
    }
    if (!postContent && !imageUrl) {
      if (req.file?.path && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      return res.status(400).json({ error: 'Post content or image is required' });
    }
    try {
      const result = db.prepare(`
        INSERT INTO posts (topicId, content, createdBy, createdAt, updatedAt, imageUrl)
        VALUES (?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, ?)
      `).run(topicId, postContent, authUserId, imageUrl);
      
      postId = Number(result.lastInsertRowid);
    } catch (err) {
      console.log('Error inserting post:', err);
      throw err;
    }
    
    // Get user info
    const user = db.prepare(`
      SELECT username, avatarUrl FROM users WHERE userId = ?
    `).get(authUserId) as { username: string; avatarUrl: string | null } | undefined;
    
    // Create a formatted response
    const newPost: Post = {
      postId,
      topicId: parseInt(topicId),
      posterId: authUserId,
      content: postContent,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      authorUsername: user?.username ?? '',
      authorAvatarUrl: user?.avatarUrl ?? '',
      imageUrl
    };
    
    res.status(201).json(newPost);
  } catch (error) {
    handleServerError(res, error, 'Failed to create post');
  }
});

// Upload image for a post
router.post('/posts/:postId/image', upload.single('image'), (req: Request, res: Response) => {
  try {
    const { postId } = req.params;
    const file = req.file;
    const authUserId = (req as AuthRequest).user?.userId;
    const queryUserId = req.query.userId as string | undefined;

    if (!file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    if (!authUserId || (queryUserId && queryUserId !== authUserId)) {
      if (file.path && fs.existsSync(file.path)) {
        fs.unlinkSync(file.path);
      }
      return res.status(403).json({ error: 'Unauthorized' });
    }

    if (!isValidImageFile(file.path)) {
      if (fs.existsSync(file.path)) {
        fs.unlinkSync(file.path);
      }
      return res.status(400).json({ error: 'Invalid image file content' });
    }

    const safeUserId = path.basename(authUserId);

    // Update the post with image URL
    const imageUrl = `/uploads/${safeUserId}/${file.filename}`;
    
    // First check if post exists and user has permission
    const post = db.prepare(`
      SELECT * FROM posts WHERE id = ? AND createdBy = ?
    `).get(postId, authUserId);

    if (!post) {
      // If post not found, delete the uploaded file
      if (file.path && fs.existsSync(file.path)) {
        fs.unlinkSync(file.path);
      }
      return res.status(404).json({ error: 'Post not found or unauthorized' });
    }

    // Update the post with image URL
    db.prepare(`
      UPDATE posts 
      SET imageUrl = ?, updatedAt = CURRENT_TIMESTAMP
      WHERE id = ? AND createdBy = ?
    `).run(imageUrl, postId, authUserId);

    // Get the updated post with author info
    const updatedPost = db.prepare(`
      SELECT p.id as postId, p.topicId, p.content, p.createdBy as posterId,
             p.createdAt, p.updatedAt, p.imageUrl,
             u.username as authorUsername, u.avatarUrl as authorAvatarUrl
      FROM posts p
      JOIN users u ON p.createdBy = u.userId
      WHERE p.id = ?
    `).get(postId);

    res.json(updatedPost);
  } catch (error) {
    console.error('Image upload error:', error);
    handleServerError(res, error, 'Failed to upload image');
  }
});

// Follow a topic
router.post('/follows', (req: Request, res: Response) => {
  try {
    const authUserId = (req as AuthRequest).user?.userId;
    const { topicId, userId } = req.body;

    if (!authUserId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    if (userId && userId !== authUserId) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    // Check if topic exists
    const topic = db.prepare('SELECT id FROM topics WHERE id = ?').get(topicId);
    if (!topic) {
      return res.status(404).json({ error: 'Topic not found' });
    }

    // Check if already following
    const existingFollow = db.prepare(
      'SELECT * FROM follows WHERE followerId = ? AND topicId = ?'
    ).get(authUserId, topicId);

    if (existingFollow) {
      return res.status(200).json({ message: 'Already following this topic' });
    }

    // Add follow relationship - set followingId to NULL for topic follows
    db.prepare(
      `INSERT INTO follows (followerId, followingId, topicId, createdAt)
      VALUES (?, NULL, ?, CURRENT_TIMESTAMP)`
    ).run(authUserId, topicId);

    res.status(201).json({ message: 'Successfully followed topic' });
  } catch (error) {
    handleServerError(res, error, 'Failed to follow topic');
  }
});

// Unfollow a topic
router.delete('/follows', (req: Request, res: Response) => {
  try {
    const authUserId = (req as AuthRequest).user?.userId;
    const { topicId, userId } = req.body;

    if (!authUserId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    if (userId && userId !== authUserId) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    // Check if topic exists
    const topic = db.prepare('SELECT id FROM topics WHERE id = ?').get(topicId);
    if (!topic) {
      return res.status(404).json({ error: 'Topic not found' });
    }

    // Remove follow relationship
    const result = db.prepare(
      'DELETE FROM follows WHERE followerId = ? AND topicId = ?'
    ).run(authUserId, topicId);

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Not following this topic' });
    }

    res.status(200).json({ message: 'Successfully unfollowed topic' });
  } catch (error) {
    handleServerError(res, error, 'Failed to unfollow topic');
  }
});

// Check if user is following a topic
router.get('/follows/:userId', (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const authUserId = (req as AuthRequest).user?.userId;
    if (!authUserId || authUserId !== userId) {
      return res.status(403).json({ error: 'Unauthorized to view follows for this user' });
    }

    // Get all follows for this user
    const follows = db.prepare(
      'SELECT * FROM follows WHERE followerId = ?'
    ).all(userId);

    res.json(follows);
  } catch (error) {
    handleServerError(res, error, 'Failed to get user follows');
  }
});

export default router;
