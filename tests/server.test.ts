import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import process from 'node:process';
import test, { after, before } from 'node:test';
import express from 'express';
import cookieParser from 'cookie-parser';

process.env.DB_PATH = ':memory:';
process.env.JWT_SECRET = 'unit-test-jwt-secret-key';

const { default: db } = await import('../server/db.ts');
const { verifyToken, verifyAdmin, generateToken } = await import(
  '../server/middleware/auth.ts'
);
const { default: authRoutes } = await import('../server/routes/auth.ts');
const { default: profileRoutes } = await import('../server/routes/profile.ts');
const { default: friendsRoutes } = await import('../server/routes/friends.ts');
const { default: usersRoutes } = await import('../server/routes/users.ts');
const { default: topicsRoutes } = await import('../server/routes/topics.ts');
const { default: groupsRoutes } = await import('../server/routes/groups.ts');
const { default: settingsRoutes } = await import('../server/routes/settings.ts');
const { default: adsRoutes } = await import('../server/routes/ads.ts');
const { default: regionalRoutes } = await import('../server/routes/regional.ts');
const { default: alertsRoutes } = await import('../server/routes/alerts.ts');

let server: http.Server;
let baseUrl = '';

before(async () => {
  const app = express();
  app.use(cookieParser());
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  app.use('/api/profile', verifyToken, profileRoutes);
  app.use('/api/friends', verifyToken, friendsRoutes);
  app.use('/api/users', verifyToken, usersRoutes);
  app.use('/api/topics', verifyToken, topicsRoutes);
  app.use('/api/groups', verifyToken, groupsRoutes);
  app.use('/api/settings', verifyToken, settingsRoutes);
  app.use('/api/ads', adsRoutes);
  app.use('/api/admin/ads', verifyToken, verifyAdmin, adsRoutes);
  app.use('/api/regional', verifyToken, regionalRoutes);
  app.use('/api/alerts', verifyToken, alertsRoutes);

  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address() as AddressInfo;
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

interface RequestOptions {
  method?: string;
  body?: unknown;
  token?: string;
  headers?: Record<string, string>;
}

async function request(path: string, opts: RequestOptions = {}) {
  const headers: Record<string, string> = { ...(opts.headers ?? {}) };
  if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (opts.token) {
    headers['Cookie'] = `token=${opts.token}`;
  }

  const res = await fetch(`${baseUrl}${path}`, {
    method: opts.method ?? 'GET',
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined
  });

  const data = await res.json().catch(() => null);
  return { status: res.status, data, headers: res.headers };
}

// POST multipart/form-data; fetch sets the boundary automatically
async function requestFormData(endpoint: string, formData: FormData, token?: string) {
  const headers: Record<string, string> = {};
  if (token) {
    headers['Cookie'] = `token=${token}`;
  }

  const res = await fetch(`${baseUrl}${endpoint}`, {
    method: 'POST',
    headers,
    body: formData
  });

  const data = await res.json().catch(() => null);
  return { status: res.status, data, headers: res.headers };
}

interface TestUser {
  userId: string;
  username: string;
  token: string;
}

async function registerUser(
  username: string,
  extra: Record<string, unknown> = {}
): Promise<TestUser> {
  const { status, data } = await request('/api/auth/register', {
    method: 'POST',
    body: {
      username,
      email: `${username}@example.com`,
      password: 'Password123!',
      firstName: username,
      lastName: 'Operative',
      ...extra
    }
  });
  assert.equal(status, 201);
  const userId = data.user.userId as string;
  const token = generateToken({ userId, username });
  return { userId, username, token };
}

test('registration ignores isAdmin mass-assignment and /api/auth/me requires auth', async () => {
  const unauthMe = await request('/api/auth/me');
  assert.equal(unauthMe.status, 401);

  const reg = await request('/api/auth/register', {
    method: 'POST',
    body: {
      username: 'alice_sec',
      email: 'alice_sec@example.com',
      password: 'Password123!',
      firstName: 'Alice',
      lastName: 'Sec',
      isAdmin: 1
    }
  });
  assert.equal(reg.status, 201);
  assert.equal(reg.data.user.isAdmin, false);

  const token = generateToken({
    userId: reg.data.user.userId,
    username: 'alice_sec'
  });
  const authMe = await request('/api/auth/me', { token });
  assert.equal(authMe.status, 200);
  assert.equal(authMe.data.user.username, 'alice_sec');
  assert.equal(authMe.data.user.isAdmin, 0);
});

test('IP restriction blocks mismatched IP even with spoofed X-Forwarded-For', async () => {
  const bob = await registerUser('bob_ip');

  // Enable IP restriction and set allowedIp to a different address
  const enableRes = await request('/api/settings/ip-restriction/enable', {
    method: 'POST',
    token: bob.token
  });
  assert.equal(enableRes.status, 200);
  assert.equal(enableRes.data.ipRestricted, true);

  db.prepare('UPDATE users SET allowedIp = ? WHERE userId = ?').run(
    '203.0.113.99',
    bob.userId
  );

  // Attempt login with spoofed X-Forwarded-For matching allowedIp
  const loginSpoof = await request('/api/auth/login', {
    method: 'POST',
    headers: { 'X-Forwarded-For': '203.0.113.99' },
    body: { username: 'bob_ip', password: 'Password123!' }
  });
  assert.equal(loginSpoof.status, 403);
});

test('friends and alerts enforce ownership, receiver check, and re-request', async () => {
  const u1 = await registerUser('friend_u1');
  const u2 = await registerUser('friend_u2');

  // IDOR check: u1 cannot send friend request as u2
  const idorReq = await request('/api/friends/request', {
    method: 'POST',
    token: u1.token,
    body: { senderId: u2.userId, receiverId: u1.userId }
  });
  assert.equal(idorReq.status, 403);

  // Self-request check
  const selfReq = await request('/api/friends/request', {
    method: 'POST',
    token: u1.token,
    body: { senderId: u1.userId, receiverId: u1.userId }
  });
  assert.equal(selfReq.status, 400);

  // Non-existent receiver check
  const missingReq = await request('/api/friends/request', {
    method: 'POST',
    token: u1.token,
    body: { senderId: u1.userId, receiverId: '00000000-0000-0000-0000-000000000000' }
  });
  assert.equal(missingReq.status, 404);

  // Valid friend request u1 -> u2
  const validReq = await request('/api/friends/request', {
    method: 'POST',
    token: u1.token,
    body: { senderId: u1.userId, receiverId: u2.userId }
  });
  assert.equal(validReq.status, 201);
  const firstReqId = validReq.data.id as number;

  // u2 declines via alerts route -> status becomes 'rejected'
  const declineRes = await request(`/api/alerts/friend-request/${firstReqId}/decline`, {
    method: 'POST',
    token: u2.token
  });
  assert.equal(declineRes.status, 200);

  // u1 can send a new friend request after the previous one was declined
  const secondReq = await request('/api/friends/request', {
    method: 'POST',
    token: u1.token,
    body: { senderId: u1.userId, receiverId: u2.userId }
  });
  assert.equal(secondReq.status, 201);

  // u2 accepts the second request
  const acceptRes = await request(`/api/friends/request/${secondReq.data.id}`, {
    method: 'PUT',
    token: u2.token,
    body: { status: 'accepted', userId: u2.userId }
  });
  assert.equal(acceptRes.status, 200);

  // u1 cannot view u2's friend list (ownership guard)
  const crossList = await request(`/api/friends/${u2.userId}`, { token: u1.token });
  assert.equal(crossList.status, 403);

  // u1 sees u2 in their own friend list
  const ownList = await request(`/api/friends/${u1.userId}`, { token: u1.token });
  assert.equal(ownList.status, 200);
  assert.equal(ownList.data.length, 1);
  assert.equal(ownList.data[0].userId, u2.userId);
});

test('topics enforce private visibility for non-friends and batch posts', async () => {
  const author = await registerUser('topic_author');
  const friend = await registerUser('topic_friend');
  const stranger = await registerUser('topic_stranger');
  const pendingUser = await registerUser('topic_pending');

  // Make author and friend accepted friends
  db.prepare(`
    INSERT INTO friendships (userId, friendId, status)
    VALUES (?, ?, 'accepted'), (?, ?, 'accepted')
  `).run(author.userId, friend.userId, friend.userId, author.userId);

  // Create a non-public topic with initial post
  const created = await request('/api/topics', {
    method: 'POST',
    token: author.token,
    body: {
      title: 'Classified Operation',
      description: 'Friends only briefing',
      createdBy: author.userId,
      isPublic: false,
      firstPostContent: 'First log entry'
    }
  });
  assert.equal(created.status, 201);
  const topicId = created.data.id as number;

  // Stranger gets 404 on non-public topic
  const strangerView = await request(`/api/topics/${topicId}`, { token: stranger.token });
  assert.equal(strangerView.status, 404);

  // Accepted friend can view the non-public topic
  const friendView = await request(`/api/topics/${topicId}`, { token: friend.token });
  assert.equal(friendView.status, 200);
  assert.equal(friendView.data.title, 'Classified Operation');
  assert.equal(friendView.data.posts.length, 1);

  // A public topic by the same author stays visible to strangers
  const publicTopic = await request('/api/topics', {
    method: 'POST',
    token: author.token,
    body: {
      title: 'Open Broadcast',
      description: 'Public briefing',
      createdBy: author.userId,
      isPublic: true,
      firstPostContent: 'Public log entry'
    }
  });
  assert.equal(publicTopic.status, 201);
  const publicTopicId = publicTopic.data.id as number;

  // A pending friendship row must not grant access to private topics
  db.prepare(`
    INSERT INTO friendships (userId, friendId, status)
    VALUES (?, ?, 'pending')
  `).run(author.userId, pendingUser.userId);

  // Private topic is hidden from strangers in user topic lists,
  // but visible to the author and accepted friends
  const hasTopic = (res: { data: { topics: { id: number }[] } }, id: number) =>
    res.data.topics.some((topic) => topic.id === id);

  const strangerList = await request(`/api/topics/user/${author.userId}`, {
    token: stranger.token
  });
  assert.equal(strangerList.status, 200);
  assert.equal(hasTopic(strangerList, topicId), false);
  assert.equal(hasTopic(strangerList, publicTopicId), true);

  const authorList = await request(`/api/topics/user/${author.userId}`, {
    token: author.token
  });
  assert.equal(authorList.status, 200);
  assert.equal(hasTopic(authorList, topicId), true);
  assert.equal(hasTopic(authorList, publicTopicId), true);

  const friendList = await request(`/api/topics/user/${author.userId}`, {
    token: friend.token
  });
  assert.equal(friendList.status, 200);
  assert.equal(hasTopic(friendList, topicId), true);

  // Pending friendship grants neither list visibility nor post access
  const pendingList = await request(`/api/topics/user/${author.userId}`, {
    token: pendingUser.token
  });
  assert.equal(pendingList.status, 200);
  assert.equal(hasTopic(pendingList, topicId), false);
  assert.equal(hasTopic(pendingList, publicTopicId), true);

  // Followed/friends topic feeds are restricted to the owner
  for (const feed of ['followed', 'friends']) {
    const denied = await request(`/api/topics/${feed}/${author.userId}`, {
      token: stranger.token
    });
    assert.equal(denied.status, 403);
    const own = await request(`/api/topics/${feed}/${author.userId}`, {
      token: author.token
    });
    assert.equal(own.status, 200);
  }

  // Posting to a private topic requires topic visibility
  const strangerPost = await request(`/api/topics/${topicId}/posts`, {
    method: 'POST',
    token: stranger.token,
    body: { content: 'Intrusion attempt' }
  });
  assert.equal(strangerPost.status, 403);

  const friendPost = await request(`/api/topics/${topicId}/posts`, {
    method: 'POST',
    token: friend.token,
    body: { content: 'Friend log entry' }
  });
  assert.equal(friendPost.status, 201);

  // Pending friendship still cannot post to the private topic
  const pendingPost = await request(`/api/topics/${topicId}/posts`, {
    method: 'POST',
    token: pendingUser.token,
    body: { content: 'Pending friend attempt' }
  });
  assert.equal(pendingPost.status, 403);

  // Missing topic is 404 while an existing but invisible topic is 403
  const missingTopicPost = await request('/api/topics/999999/posts', {
    method: 'POST',
    token: author.token,
    body: { content: 'Nowhere' }
  });
  assert.equal(missingTopicPost.status, 404);

  // Empty post without content or image is rejected with 400
  const emptyPost = await request(`/api/topics/${topicId}/posts`, {
    method: 'POST',
    token: author.token,
    body: { content: '   ' }
  });
  assert.equal(emptyPost.status, 400);

  // Regional topic creation populates userTopics and resolves in GET /api/topics/:id
  await request('/api/regional/set-region', {
    method: 'PUT',
    token: author.token,
    body: { region: 'us' }
  });
  const regTopic = await request('/api/regional/topics', {
    method: 'POST',
    token: author.token,
    body: { title: 'US Sector News', description: 'Regional update' }
  });
  assert.equal(regTopic.status, 201);

  const regTopicView = await request(`/api/topics/${regTopic.data.topic.id}`, {
    token: stranger.token
  });
  assert.equal(regTopicView.status, 200);
  assert.equal(regTopicView.data.title, 'US Sector News');
});

test('topic post image uploads validate magic bytes, enforce auth, and clean up rejected files', async () => {
  const owner = await registerUser('upload_owner');
  const stranger = await registerUser('upload_stranger');

  const created = await request('/api/topics', {
    method: 'POST',
    token: owner.token,
    body: {
      title: 'Upload Test Topic',
      description: 'Private upload testing',
      createdBy: owner.userId,
      isPublic: false,
      firstPostContent: 'Initial post'
    }
  });
  assert.equal(created.status, 201);
  const topicId = created.data.id as number;
  const postId = created.data.posts[0].postId as number;

  const uploadsRoot = path.resolve(process.cwd(), 'server', 'uploads');
  const listUserUploads = (userId: string): string[] => {
    const dir = path.join(uploadsRoot, userId);
    return fs.existsSync(dir) ? fs.readdirSync(dir) : [];
  };

  // Valid PNG signature (8 bytes) plus IHDR length prefix
  const validPng = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    0x00, 0x00, 0x00, 0x0d
  ]);

  try {
    // Case 1: spoofed image/png MIME with non-image bytes is rejected and removed
    const spoofed = new FormData();
    spoofed.append('content', 'spoofed');
    spoofed.append(
      'image',
      new Blob([Buffer.from('not-actually-a-png-file')], { type: 'image/png' }),
      'fake.png'
    );
    const spoofRes = await requestFormData(
      `/api/topics/${topicId}/posts`, spoofed, owner.token
    );
    assert.equal(spoofRes.status, 400);
    assert.equal(spoofRes.data.error, 'Invalid image file content');
    assert.equal(listUserUploads(owner.userId).length, 0);

    // Case 2: valid PNG bytes are accepted and stored under the owner's dir
    const validForm = new FormData();
    validForm.append(
      'image',
      new Blob([validPng], { type: 'image/png' }),
      'valid.png'
    );
    const validRes = await requestFormData(
      `/api/topics/${topicId}/posts`, validForm, owner.token
    );
    assert.equal(validRes.status, 201);
    assert.equal(typeof validRes.data.imageUrl, 'string');
    assert.ok(validRes.data.imageUrl.startsWith(`/uploads/${owner.userId}/`));
    assert.equal(listUserUploads(owner.userId).length, 1);

    // Case 3: stranger cannot post to the private topic; file is unlinked
    const strangerForm = new FormData();
    strangerForm.append(
      'image',
      new Blob([validPng], { type: 'image/png' }),
      'valid.png'
    );
    const strangerRes = await requestFormData(
      `/api/topics/${topicId}/posts`, strangerForm, stranger.token
    );
    assert.equal(strangerRes.status, 403);
    assert.equal(listUserUploads(stranger.userId).length, 0);

    // Case 4: spoofed image/jpeg on post image endpoint is rejected
    const spoofImage = new FormData();
    spoofImage.append(
      'image',
      new Blob([Buffer.from('definitely not a jpeg file')], { type: 'image/jpeg' }),
      'fake.jpg'
    );
    const spoofImgRes = await requestFormData(
      `/api/topics/posts/${postId}/image`, spoofImage, owner.token
    );
    assert.equal(spoofImgRes.status, 400);
    assert.equal(spoofImgRes.data.error, 'Invalid image file content');
    assert.equal(listUserUploads(owner.userId).length, 1);

    // Case 5: non-author valid PNG on another user's post is rejected as 404
    const strangerImg = new FormData();
    strangerImg.append(
      'image',
      new Blob([validPng], { type: 'image/png' }),
      'valid.png'
    );
    const strangerImgRes = await requestFormData(
      `/api/topics/posts/${postId}/image`, strangerImg, stranger.token
    );
    assert.equal(strangerImgRes.status, 404);
    assert.equal(listUserUploads(stranger.userId).length, 0);
  } finally {
    for (const userId of [owner.userId, stranger.userId]) {
      const dir = path.join(uploadsRoot, userId);
      if (fs.existsSync(dir)) {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    }
  }
});

test('invitation-only groups block non-members until invited', async () => {
  const owner = await registerUser('grp_owner');
  const outsider = await registerUser('grp_outsider');

  const createRes = await request('/api/groups', {
    method: 'POST',
    token: owner.token,
    body: {
      name: 'Alpha Squad',
      description: 'Encrypted unit',
      accessType: 'invitation',
      createdBy: owner.userId
    }
  });
  assert.equal(createRes.status, 201);
  const groupId = createRes.data.id as number;

  const ownerView = await request(`/api/groups/${groupId}`, { token: owner.token });
  assert.equal(ownerView.status, 200);
  assert.equal(ownerView.data.isMember, true);
  assert.equal(ownerView.data.userRole, 'owner');
  assert.equal('canView' in ownerView.data, false);

  const missingMembers = await request('/api/groups/-1/members', { token: owner.token });
  assert.equal(missingMembers.status, 404);

  // Outsider cannot view invitation-only group or its members
  const viewDenied = await request(`/api/groups/${groupId}`, { token: outsider.token });
  assert.equal(viewDenied.status, 403);
  const membersDenied = await request(`/api/groups/${groupId}/members`, {
    token: outsider.token
  });
  assert.equal(membersDenied.status, 403);

  // Outsider cannot join directly
  const joinDenied = await request(`/api/groups/${groupId}/join`, {
    method: 'POST',
    token: outsider.token,
    body: { userId: outsider.userId }
  });
  assert.equal(joinDenied.status, 403);

  // Owner invites outsider
  const inviteRes = await request(`/api/groups/${groupId}/invite`, {
    method: 'POST',
    token: owner.token,
    body: { inviterId: owner.userId, inviteeId: outsider.userId }
  });
  assert.equal(inviteRes.status, 201);

  // Invited user can now view the group
  const viewInvited = await request(`/api/groups/${groupId}`, { token: outsider.token });
  assert.equal(viewInvited.status, 200);
  assert.equal(viewInvited.data.isMember, false);
  assert.equal('userRole' in viewInvited.data, false);
  const invitedMembers = await request(`/api/groups/${groupId}/members`, {
    token: outsider.token
  });
  assert.equal(invitedMembers.status, 200);
});

test('profile age validation, user search self-exclusion, and email privacy', async () => {
  const p1 = await registerUser('prof_user1');
  const p2 = await registerUser('prof_user2');

  // IDOR check on profile update
  const crossUpdate = await request(`/api/profile/${p1.userId}`, {
    method: 'PUT',
    token: p2.token,
    body: { firstName: 'Hacked' }
  });
  assert.equal(crossUpdate.status, 403);

  // Non-numeric age falls back to null ('Not specified') instead of NaN
  const updateRes = await request(`/api/profile/${p1.userId}`, {
    method: 'PUT',
    token: p1.token,
    body: { firstName: 'Updated', lastName: 'One', age: 'not-a-number' }
  });
  assert.equal(updateRes.status, 200);

  const profileGet = await request(`/api/profile/${p1.userId}`, { token: p1.token });
  assert.equal(profileGet.status, 200);
  assert.equal(profileGet.data.age, 'Not specified');

  // User search excludes the caller
  const searchRes = await request('/api/users/search?q=prof_user', { token: p1.token });
  assert.equal(searchRes.status, 200);
  assert.equal(
    searchRes.data.some((u: { userId: string }) => u.userId === p1.userId),
    false
  );
  assert.equal(
    searchRes.data.some((u: { userId: string }) => u.userId === p2.userId),
    true
  );

  // GET /api/users/:userId hides email from other users but shows to owner
  const otherUserGet = await request(`/api/users/${p1.userId}`, { token: p2.token });
  assert.equal(otherUserGet.status, 200);
  assert.equal(otherUserGet.data.email, undefined);

  const ownUserGet = await request(`/api/users/${p1.userId}`, { token: p1.token });
  assert.equal(ownUserGet.status, 200);
  assert.equal(ownUserGet.data.email, 'prof_user1@example.com');
});

test('admin ads middleware enforces isAdmin and validates http/https URLs', async () => {
  const regular = await registerUser('regular_user');
  const admin = await registerUser('admin_user');
  db.prepare('UPDATE users SET isAdmin = 1 WHERE userId = ?').run(admin.userId);

  // Non-admin blocked by verifyAdmin
  const nonAdminRes = await request('/api/admin/ads/all', { token: regular.token });
  assert.equal(nonAdminRes.status, 403);

  // Admin can access /api/admin/ads/all
  const adminAll = await request('/api/admin/ads/all', { token: admin.token });
  assert.equal(adminAll.status, 200);

  // Reject javascript: URL in ad creation
  const xssAd = await request('/api/admin/ads', {
    method: 'POST',
    token: admin.token,
    body: {
      title: 'Bad Ad',
      imageUrl: 'https://example.com/banner.png',
      linkUrl: 'javascript:alert(1)',
      placement: 'banner',
      isActive: true
    }
  });
  assert.equal(xssAd.status, 400);

  // Accept valid https:// URLs
  const validAd = await request('/api/admin/ads', {
    method: 'POST',
    token: admin.token,
    body: {
      title: 'Valid Ad',
      imageUrl: 'https://example.com/banner.png',
      linkUrl: 'https://example.com/landing',
      placement: 'banner',
      isActive: true
    }
  });
  assert.equal(validAd.status, 201);
});

test('topic pagination preserves counts and stable timestamp ties', async () => {
  const author = await registerUser('topic_cursor');

  // Three public topics sharing the same createdAt; id DESC breaks the tie
  const topicIds: number[] = [];
  for (const title of ['Cursor Alpha', 'Cursor Bravo', 'Cursor Charlie']) {
    const inserted = db.prepare(`
      INSERT INTO topics (title, description, createdBy, isPublic, createdAt, updatedAt)
      VALUES (?, ?, ?, 1, '2025-01-01 10:00:00', '2025-01-01 10:00:00')
    `).run(title, 'Cursor description', author.userId);
    topicIds.push(Number(inserted.lastInsertRowid));
  }
  const [alphaId, bravoId, charlieId] = topicIds;

  // Three posts sharing the same createdAt on the newest topic
  const postIds: number[] = [];
  for (let i = 0; i < 3; i++) {
    const inserted = db.prepare(`
      INSERT INTO posts (topicId, content, createdBy, createdAt, updatedAt)
      VALUES (?, ?, ?, '2025-01-02 10:00:00', '2025-01-02 10:00:00')
    `).run(charlieId, `Cursor post ${i}`, author.userId);
    postIds.push(Number(inserted.lastInsertRowid));
  }

  const page1 = await request(`/api/topics/user/${author.userId}?limit=2`, {
    token: author.token
  });
  assert.equal(page1.status, 200);
  assert.deepEqual(
    page1.data.topics.map((topic: { id: number }) => topic.id),
    [charlieId, bravoId]
  );
  assert.equal(page1.data.topics[0].postCount, 3);
  assert.equal(page1.data.topics[0].posts.length, 1);
  assert.equal(page1.data.topics[0].posts[0].postId, postIds[0]);
  assert.ok(page1.data.nextCursor);

  const page2 = await request(
    `/api/topics/user/${author.userId}?limit=2&cursor=${encodeURIComponent(page1.data.nextCursor)}`,
    { token: author.token }
  );
  assert.equal(page2.status, 200);
  assert.deepEqual(
    page2.data.topics.map((topic: { id: number }) => topic.id),
    [alphaId]
  );
  assert.equal(page2.data.nextCursor, null);

  const detail = await request(`/api/topics/${charlieId}?limit=2`, {
    token: author.token
  });
  assert.equal(detail.status, 200);
  assert.equal(detail.data.postCount, 3);
  assert.deepEqual(
    detail.data.posts.map((post: { postId: number }) => post.postId),
    [postIds[1], postIds[2]]
  );
  assert.ok(detail.data.nextPostsCursor);

  const older = await request(
    `/api/topics/${charlieId}?limit=2&before=${encodeURIComponent(detail.data.nextPostsCursor)}`,
    { token: author.token }
  );
  assert.equal(older.status, 200);
  assert.equal(older.data.postCount, 3);
  assert.deepEqual(
    older.data.posts.map((post: { postId: number }) => post.postId),
    [postIds[0]]
  );
  assert.equal(older.data.nextPostsCursor, null);

  const badCursor = await request(`/api/topics/user/${author.userId}?cursor=invalid`, {
    token: author.token
  });
  assert.equal(badCursor.status, 400);

  // Legacy rows with NULL createdAt sort after all timestamped rows
  const nullTopic = db.prepare(`
    INSERT INTO topics (title, description, createdBy, isPublic, createdAt, updatedAt)
    VALUES (?, ?, ?, 1, NULL, NULL)
  `).run('Cursor Null', 'Null timestamp topic', author.userId);
  const nullTopicId = Number(nullTopic.lastInsertRowid);

  const nullPost = db.prepare(`
    INSERT INTO posts (topicId, content, createdBy, createdAt, updatedAt)
    VALUES (?, ?, ?, NULL, NULL)
  `).run(charlieId, 'Null timestamp post', author.userId);
  const nullPostId = Number(nullPost.lastInsertRowid);

  // Page-1 cursor points at bravo: alpha is next, then the NULL topic
  const page3 = await request(
    `/api/topics/user/${author.userId}?limit=1&cursor=${encodeURIComponent(page1.data.nextCursor)}`,
    { token: author.token }
  );
  assert.equal(page3.status, 200);
  assert.deepEqual(
    page3.data.topics.map((topic: { id: number }) => topic.id),
    [alphaId]
  );
  assert.ok(page3.data.nextCursor);

  const page4 = await request(
    `/api/topics/user/${author.userId}?limit=1&cursor=${encodeURIComponent(page3.data.nextCursor)}`,
    { token: author.token }
  );
  assert.equal(page4.status, 200);
  assert.deepEqual(
    page4.data.topics.map((topic: { id: number }) => topic.id),
    [nullTopicId]
  );
  assert.equal(page4.data.nextCursor, null);

  // Posts cursor points at postIds[1]: the oldest post is next, then the NULL post
  const older2 = await request(
    `/api/topics/${charlieId}?limit=1&before=${encodeURIComponent(detail.data.nextPostsCursor)}`,
    { token: author.token }
  );
  assert.equal(older2.status, 200);
  assert.deepEqual(
    older2.data.posts.map((post: { postId: number }) => post.postId),
    [postIds[0]]
  );
  assert.ok(older2.data.nextPostsCursor);

  const older3 = await request(
    `/api/topics/${charlieId}?limit=1&before=${encodeURIComponent(older2.data.nextPostsCursor)}`,
    { token: author.token }
  );
  assert.equal(older3.status, 200);
  assert.deepEqual(
    older3.data.posts.map((post: { postId: number }) => post.postId),
    [nullPostId]
  );
  assert.equal(older3.data.nextPostsCursor, null);
});
