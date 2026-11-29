import express from 'express';
import type { Express, Request, Response } from 'express';
import cors from 'cors';
import db, { dbHelpers } from './db.js';
import path from 'path';
import { fileURLToPath } from 'url';
import multer from 'multer';
import fs from 'fs';
import dotenv from 'dotenv';
import authRoutes from './routes/auth.js';
import profileRoutes from './routes/profile.js';
import friendsRoutes from './routes/friends.js';
import usersRoutes from './routes/users.js';
import topicsRoutes from './routes/topics.js';
import feedRoutes from './routes/feed.js';
import groupsRoutes from './routes/groups.js';
import settingsRoutes from './routes/settings.js';
import adsRoutes from './routes/ads.js';
import regionalRoutes from './routes/regional.js';
import sseRoutes from './routes/sse.js';
import alertsRoutes from './routes/alerts.js';
import { verifyToken, verifyAdmin, AuthRequest } from './middleware/auth.js';
import process from 'node:process';
import cookieParser from 'cookie-parser'; // Import express cookie-parser

// Load environment variables
dotenv.config({ quiet: true });

// Configure ES modules path resolution
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize Express
const app: Express = express();
const port = process.env.PORT || 3001;

// Add request logging middleware
app.use((req: Request, _res: Response, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp']);

// Configure Multer storage
const storage = multer.diskStorage({
  destination: (req, _file, cb) => {
    const authUserId = (req as AuthRequest).user?.userId;
    if (!authUserId) {
      return cb(new Error('Unauthorized'), '');
    }
    const safeUserId = path.basename(authUserId);
    const uploadPath = path.join(__dirname, 'uploads', safeUserId);
    
    fs.mkdirSync(uploadPath, { recursive: true });
    cb(null, uploadPath);
  },
  filename: (_req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const safeBase = path.basename(file.originalname).replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${uniqueSuffix}-${safeBase}`);
  }
});

// File upload configuration
const upload = multer({
  storage,
  limits: {
    fileSize: 15 * 1024 * 1024, // 15MB
    files: 22
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_IMAGE_MIMES.has(file.mimetype)) {
      return cb(new Error('Only JPEG, PNG, GIF, and WebP image files are allowed'));
    }
    cb(null, true);
  }
});

// Core middleware
app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:3000'], // Allow Vite dev server (5173) and potentially old CRA (3000)
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(cookieParser()); // Add cookie-parser middleware before routes
app.use(express.json({ limit: '16mb' }));
app.use(express.urlencoded({ extended: true, limit: '16mb' }));

// Serve static files from server/uploads directory
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Routes
app.use('/api/auth', authRoutes);

// Protected routes (require authentication)
app.use('/api/profile', verifyToken, profileRoutes);
app.use('/api/friends', verifyToken, friendsRoutes);
app.use('/api/users', verifyToken, usersRoutes);
app.use('/api/topics', verifyToken, topicsRoutes);
app.use('/api/feed', verifyToken, feedRoutes);
app.use('/api/groups', verifyToken, groupsRoutes);
app.use('/api/settings', verifyToken, settingsRoutes);

// Ads routes - public routes for viewing ads
app.use('/api/ads', adsRoutes);
// Admin-only ads management routes
app.use('/api/admin/ads', verifyToken, verifyAdmin, adsRoutes);

// Regional activity routes
app.use('/api/regional', verifyToken, regionalRoutes);

// SSE routes for real-time updates
app.use('/api/sse', verifyToken, sseRoutes);

// Alerts routes
app.use('/api/alerts', verifyToken, alertsRoutes);

// Update a post's content (authenticated author only)
app.put('/api/posts/:postId', verifyToken, (req: AuthRequest, res: Response) => {
  try {
    const { postId } = req.params as { postId: string };
    const authUserId = req.user?.userId;
    const { content } = req.body;

    if (!authUserId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    if (!content || typeof content !== 'string' || !content.trim()) {
      return res.status(400).json({ error: 'Post content is required' });
    }

    const existing = db.prepare('SELECT id, createdBy FROM posts WHERE id = ?').get(postId) as
      | { id: number; createdBy: string }
      | undefined;
    if (!existing) {
      return res.status(404).json({ error: 'Post not found' });
    }
    if (existing.createdBy !== authUserId) {
      return res.status(403).json({ error: 'Unauthorized to edit this post' });
    }

    db.prepare(`
      UPDATE posts
      SET content = ?, updatedAt = CURRENT_TIMESTAMP
      WHERE id = ? AND createdBy = ?
    `).run(content.trim(), postId, authUserId);

    const updated = db.prepare(`
      SELECT p.id as postId, p.topicId, p.content, p.createdBy as posterId,
             p.createdAt, p.updatedAt, p.imageUrl,
             u.username as authorUsername, u.avatarUrl as authorAvatarUrl
      FROM posts p
      JOIN users u ON p.createdBy = u.userId
      WHERE p.id = ?
    `).get(postId);

    res.json(updated);
  } catch (error) {
    handleServerError(res, error, 'Failed to update post');
  }
});

// Follow System
app.post('/api/follow', verifyToken, (req: AuthRequest, res: Response) => {
  try {
    const followerId = req.user?.userId;
    const { followingId } = req.body;
    if (!followerId || !followingId) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    db.prepare(`
      INSERT INTO follows (followerId, followingId)
      VALUES (?, ?)
    `).run(followerId, followingId);
    
    res.json({ success: true });
  } catch (error) {
    handleServerError(res, error, 'Failed to follow user');
  }
});

// Remove follow
app.delete('/api/follow', verifyToken, (req: AuthRequest, res: Response) => {
  try {
    const followerId = req.user?.userId;
    const { followingId } = req.body;
    if (!followerId || !followingId) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    db.prepare(`
      DELETE FROM follows
      WHERE followerId = ? AND followingId = ?
    `).run(followerId, followingId);
    
    res.json({ success: true });
  } catch (error) {
    handleServerError(res, error, 'Failed to unfollow user');
  }
});

// User who follow current user
app.get('/api/followers/:userId', verifyToken, (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const followers = db.prepare(`
      SELECT u.userId, u.username, u.avatarUrl, u.createdAt
      FROM follows f
      JOIN users u ON f.followerId = u.userId 
      WHERE f.followingId = ?
    `).all(userId);
    
    res.json(followers);
  } catch (error) {
    handleServerError(res, error, 'Failed to get followers');
  }
});

// Who(users) current user follows
app.get('/api/following/:userId', verifyToken, (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const following = db.prepare(`
      SELECT u.userId, u.username, u.avatarUrl, u.createdAt
      FROM follows f
      JOIN users u ON f.followingId = u.userId 
      WHERE f.followerId = ?
    `).all(userId);
    
    res.json(following);
  } catch (error) {
    handleServerError(res, error, 'Failed to get following users');
  }
});

// Protected file upload routes
app.post('/api/upload/:userId', verifyToken, async (req: AuthRequest, res: Response) => {
  const userId = req.params.userId;
  
  // Verify user is uploading their own files
  if (req.user?.userId !== userId) {
    return res.status(403).json({ error: 'Unauthorized to upload for this user' });
  }

  try {
    // Validate user exists
    const user = dbHelpers.users.getById((userId));
    if (!user) return res.status(404).json({ error: 'User not found' });

    // Check file count limit
    const fileCountResult = dbHelpers.userFiles.getFileCount((userId));

    if (fileCountResult.count >= 15) {
      return res.status(400).json({ error: 'Maximum 15 photos allowed' });
    }

    // Ensure user upload directory exists
    const userUploadDir = path.join(__dirname, 'uploads', userId);
    if (!fs.existsSync(userUploadDir)) {
      fs.mkdirSync(userUploadDir, { recursive: true });
    }

    console.log(`Processing file upload for user ${userId}`);
    console.log('Request Content-Type:', req.get('Content-Type'));
    
    // Debug log entire request
    console.log('Request headers:', req.headers);
    console.log('Request method:', req.method);
    console.log('Request URL:', req.url);

    // Handle file upload
    upload.array('files', 3)(req, res, async (err) => {
      try {
        if (err) {
          console.error('File upload error:', err);
          return res.status(400).json({ error: err.message });
        }

        console.log('Request body:', req.body);
        console.log('Request files:', req.files);
        
        const files = req.files as Express.Multer.File[];
        
        if (!files || files.length === 0) {
          console.error('No files received in the request');
          return res.status(400).json({ error: 'No files uploaded' });
        }
        
        console.log(`Received ${files.length} files for user ${userId}`);
        console.log('Files:', files.map(f => ({ name: f.filename, path: f.path })));

        const savedFiles = db.transaction(() => {
          return files.map(file => {
            // Ensure the file path is relative for database storage
            const relativePath = `/uploads/${userId}/${file.filename}`;
            console.log(`Saving file ${file.filename} with path ${relativePath}`);
            
            // Create database record
            const result = dbHelpers.userFiles.create({
              userId: userId,
              filename: file.filename,
              originalName: file.originalname,
              filePath: relativePath,
              size: file.size,
              mimetype: file.mimetype
            });
            
            return {
              id: result.lastInsertRowid,
              path: relativePath,
              filename: file.filename,
              originalName: file.originalname
            };
          });
        })();

        console.log('File upload transaction committed successfully');

        res.json({
          message: `${files.length} files uploaded successfully`,
          files: savedFiles
        });
      } catch (error) {
        console.error('File upload failed:', error);
        handleServerError(res, error, 'File upload failed');
      }
    });
  } catch (error) {
    console.error('Upload validation failed:', error);
    handleServerError(res, error, 'Upload validation failed');
  }
});

app.get('/api/files/:userId', verifyToken, (req: AuthRequest, res: Response) => {
  try {
    const userId = req.params.userId as string;
    if (req.user?.userId !== userId) {
      return res.status(403).json({ error: 'Unauthorized to view files for this user' });
    }
    const files = dbHelpers.userFiles.getByUserId(userId);
    
    res.json(files);
  } catch (error) {
    handleServerError(res, error, 'Failed to fetch files');
  }
});

app.delete('/api/files/:fileId', verifyToken, (req: AuthRequest, res: Response) => {
  try {
    const { fileId } = req.params as { fileId: string };
    
    // Get the file info to verify ownership and delete the physical file
    const fileInfo = dbHelpers.userFiles.getById(fileId) as {
      id: string;
      userId: string;
      filename: string;
      originalName: string;
      filePath: string;
      size: number;
      mimetype: string;
    } | undefined;
    
    if (!fileInfo) {
      return res.status(404).json({ error: 'File not found' });
    }

    if (fileInfo.userId !== req.user?.userId) {
      return res.status(403).json({ error: 'Unauthorized to delete this file' });
    }
    
    // Delete from database
    dbHelpers.userFiles.deleteById(fileId);
    
    // Delete the physical file safely within server/uploads
    const uploadsRoot = path.resolve(__dirname, 'uploads');
    const filePath = path.resolve(__dirname, fileInfo.filePath.replace(/^\/+/, ''));
    if (filePath.startsWith(uploadsRoot + path.sep) && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    console.log('File deleted successfully');
    res.json({ success: true, message: 'File deleted successfully' });
    
  } catch (error) {
    handleServerError(res, error, 'Failed to delete file');
  }
});

app.patch('/api/users/:userId/profile-pic', verifyToken, (req: AuthRequest, res: Response) => {
  try {
    const { userId } = req.params as { userId: string };
    
    // Verify user is updating their own profile picture
    if (req.user?.userId !== userId) {
      return res.status(403).json({ error: 'Unauthorized to update this user\'s profile picture' });
    }

    const { filePath } = req.body;
    const expectedPrefix = `/uploads/${path.basename(userId)}/`;
    if (
      typeof filePath !== 'string' ||
      !filePath.startsWith(expectedPrefix) ||
      filePath.includes('..') ||
      filePath.includes('\\')
    ) {
      return res.status(400).json({ error: 'Invalid profile picture path' });
    }
    dbHelpers.users.updateProfilePicture(userId, filePath);
    
    res.json({ message: 'Profile picture updated' });
  } catch (error) {
    handleServerError(res, error, 'Error updating profile picture');
  }
});

// Central error handler
const handleServerError = (
  res: Response, 
  error: unknown,
  context: string
) => {
  console.error(`${context}:`, error);
  const message = error instanceof Error ? error.message : 'Internal server error';
  res.status(500).json({ error: message });
};

// Server initialization
app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
  
  // Ensure uploads directory exists
  const uploadsDir = path.join(__dirname, 'uploads');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }
});
// move file uploading to separate file