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

// Helper function to get posts for a single topic
const getPostsForTopic = (topicId: number): Post[] => {
  return getPostsByTopicIds([topicId]).get(topicId) || [];
};

// Batched helper to fetch posts for multiple topics in a single query
const getPostsByTopicIds = (topicIds: number[]): Map<number, Post[]> => {
  const postsByTopic = new Map<number, Post[]>();
  if (topicIds.length === 0) {
    return postsByTopic;
  }

  try {
    const placeholders = topicIds.map(() => '?').join(', ');
    const rawPosts = db.prepare(`
      SELECT p.id, p.topicId, p.content, p.createdBy, p.createdAt, p.updatedAt,
             u.username as authorUsername, u.avatarUrl as authorAvatarUrl, p.imageUrl
      FROM posts p
      JOIN users u ON p.createdBy = u.userId
      WHERE p.topicId IN (${placeholders})
      ORDER BY p.createdAt ASC
    `).all(...topicIds) as
    { id: number; topicId: number; content: string; createdBy: string; createdAt: string;
      updatedAt: string; authorUsername: string; authorAvatarUrl: string | null;
      imageUrl: string | null }[];

    for (const post of rawPosts) {
      const mapped: Post = {
        postId: post.id,
        topicId: post.topicId,
        posterId: post.createdBy,
        content: post.content,
        createdAt: post.createdAt,
        updatedAt: post.updatedAt,
        authorUsername: post.authorUsername,
        authorAvatarUrl: post.authorAvatarUrl,
        imageUrl: post.imageUrl || null
      };
      const existing = postsByTopic.get(post.topicId);
      if (existing) {
        existing.push(mapped);
      } else {
        postsByTopic.set(post.topicId, [mapped]);
      }
    }
  } catch (err) {
    console.log('Posts table may not exist yet:', err);
  }
  return postsByTopic;
};

// Get all topics
router.get('/', (_req: Request, res: Response) => {
  try {
    const topics = db.prepare(`
      SELECT DISTINCT t.id, t.title, t.description, t.createdAt, 
             u.username as creatorUsername, COALESCE(ut.userId, t.createdBy) as createdBy,
             t.isPublic, t.updatedAt
      FROM topics t
      LEFT JOIN userTopics ut ON t.id = ut.topicId
      JOIN users u ON COALESCE(ut.userId, t.createdBy) = u.userId
      WHERE t.isPublic = 1
      ORDER BY t.createdAt DESC
    `).all() as { id: number; title: string; createdAt: string; 
      creatorUsername: string; createdBy: string; description: string | null; 
      isPublic: number | null; updatedAt: string | null }[];

    const postsByTopic = getPostsByTopicIds(topics.map(t => t.id));
    const topicsWithPosts = topics.map((topic) => ({
      ...topic,
      description: topic.description ?? topic.title,
      isPublic: topic.isPublic === 1,
      updatedAt: topic.updatedAt ?? topic.createdAt,
      posts: postsByTopic.get(topic.id) || []
    }));

    res.json(topicsWithPosts);
  } catch (error) {
    handleServerError(res, error, 'Failed to get topics');
  }
});

// Get topics followed by a user
router.get('/followed/:userId', (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    
    // Get topics followed by the user
    const topics = db.prepare(`
      SELECT DISTINCT t.id, t.title, t.description, t.createdAt,
             u.username as creatorUsername, COALESCE(ut.userId, t.createdBy) as createdBy,
             t.isPublic, t.updatedAt, u.avatarUrl as creatorAvatarUrl
      FROM topics t
      LEFT JOIN userTopics ut ON t.id = ut.topicId
      JOIN users u ON COALESCE(ut.userId, t.createdBy) = u.userId
      LEFT JOIN follows f ON t.id = f.topicId AND f.followerId = ?
      WHERE f.topicId IS NOT NULL
      ORDER BY t.createdAt DESC
    `).all(userId) as { id: number; title: string; createdAt: string; 
      creatorUsername: string; createdBy: string; description: string | null; 
      isPublic: number | null; updatedAt: string | null; creatorAvatarUrl: string | null }[];

    const postsByTopic = getPostsByTopicIds(topics.map(t => t.id));
    const topicsWithPosts = topics.map((topic) => ({
      ...topic,
      description: topic.description ?? topic.title,
      isPublic: topic.isPublic === 1,
      updatedAt: topic.updatedAt ?? topic.createdAt,
      posts: postsByTopic.get(topic.id) || []
    }));

    res.json(topicsWithPosts);
  } catch (error) {
    handleServerError(res, error, 'Failed to get followed topics');
  }
});

// Get topics by user ID
router.get('/user/:userId', (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    
    const topics = db.prepare(`
      SELECT DISTINCT t.id, t.title, t.description, t.createdAt,
             u.username as creatorUsername, COALESCE(ut.userId, t.createdBy) as createdBy,
             t.isPublic, t.updatedAt
      FROM topics t
      LEFT JOIN userTopics ut ON t.id = ut.topicId
      JOIN users u ON COALESCE(ut.userId, t.createdBy) = u.userId
      WHERE COALESCE(ut.userId, t.createdBy) = ?
      ORDER BY t.createdAt DESC
    `).all(userId) as { id: number; title: string; createdAt: string; 
      creatorUsername: string; createdBy: string; description: string | null; 
      isPublic: number | null; updatedAt: string | null }[];

    const postsByTopic = getPostsByTopicIds(topics.map(t => t.id));
    const topicsWithPosts = topics.map((topic) => ({
      ...topic,
      description: topic.description ?? topic.title,
      isPublic: topic.isPublic === 1,
      updatedAt: topic.updatedAt ?? topic.createdAt,
      posts: postsByTopic.get(topic.id) || []
    }));

    res.json(topicsWithPosts);
  } catch (error) {
    handleServerError(res, error, 'Failed to get user topics');
  }
});

// Get topics from friends
router.get('/friends/:userId', (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    
    const topics = db.prepare(`
      SELECT DISTINCT t.id, t.title, t.description, t.createdAt,
             u.username as creatorUsername, COALESCE(ut.userId, t.createdBy) as createdBy,
             t.isPublic, t.updatedAt, u.avatarUrl as creatorAvatarUrl
      FROM topics t
      LEFT JOIN userTopics ut ON t.id = ut.topicId
      JOIN users u ON COALESCE(ut.userId, t.createdBy) = u.userId
      JOIN friendships f ON (
        (f.userId = ? AND f.friendId = COALESCE(ut.userId, t.createdBy) AND f.status = 'accepted') OR
        (f.friendId = ? AND f.userId = COALESCE(ut.userId, t.createdBy) AND f.status = 'accepted')
      )
      WHERE t.isPublic = 1 OR COALESCE(ut.userId, t.createdBy) IN (
        SELECT f2.friendId
        FROM friendships f2
        WHERE f2.userId = ? AND f2.status = 'accepted'
        UNION
        SELECT f3.userId
        FROM friendships f3
        WHERE f3.friendId = ? AND f3.status = 'accepted'
      )
      ORDER BY t.createdAt DESC
    `).all(userId, userId, userId, userId) as { id: number; title: string; createdAt: string; 
      creatorUsername: string; createdBy: string; description: string | null; 
      isPublic: number | null; updatedAt: string | null; creatorAvatarUrl: string | null }[];

    const postsByTopic = getPostsByTopicIds(topics.map(t => t.id));
    const topicsWithPosts = topics.map((topic) => ({
      ...topic,
      description: topic.description ?? topic.title,
      isPublic: topic.isPublic === 1,
      updatedAt: topic.updatedAt ?? topic.createdAt,
      posts: postsByTopic.get(topic.id) || []
    }));

    res.json(topicsWithPosts);
  } catch (error) {
    handleServerError(res, error, 'Failed to get friend topics');
  }
});

// Get a specific topic by ID
router.get('/:topicId', (req: Request, res: Response) => {
  try {
    const { topicId } = req.params;
    const authUserId = (req as AuthRequest).user?.userId;
    
    const topic = db.prepare(`
      SELECT t.id, t.title, t.description, t.createdAt,
             u.username as creatorUsername, u.avatarUrl as creatorAvatarUrl,
             COALESCE(ut.userId, t.createdBy) as createdBy,
             t.isPublic, t.updatedAt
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
      isPublic: number | null; updatedAt: string | null } | null;
    
    if (!topic) {
      return res.status(404).json({ error: 'Topic not found' });
    }

    const posts = getPostsForTopic(topic.id);

    const topicWithPosts = {
      ...topic,
      description: topic.description ?? topic.title,
      isPublic: topic.isPublic === 1,
      updatedAt: topic.updatedAt ?? topic.createdAt,
      posts: posts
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
      return res.status(403).json({ error: 'Unauthorized user for post creation' });
    }
    
    // Check if topic exists
    const topic = db.prepare('SELECT id FROM topics WHERE id = ?').
    get(topicId) as { id: number } | null;
    if (!topic) {
      return res.status(404).json({ error: 'Topic not found' });
    }
    
    // Insert the post
    let postId = 0;
    const postContent = typeof content === 'string' ? content.trim() : '';
    const imageUrl = req.file ? `/uploads/${authUserId}/${req.file.filename}` : null;
    if (!postContent && !imageUrl) {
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

// Serve static files from the uploads directory
router.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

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
