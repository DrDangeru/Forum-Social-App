import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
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
