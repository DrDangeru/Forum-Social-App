import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router';
import Navbar from './components/Navbar';
import Register from './components/Register';
import Login from './components/Login';
import Friends from './components/Friends';
import PersonalDetails from './components/PersonalDetails';
import { AuthProvider } from './providers/AuthProvider';
import { ProfileProvider } from './providers/ProfileProvider';
import { useAuth } from './hooks/useAuth';
import Topics from './components/Topics';
import FriendTopics from './components/FriendTopics';
import TopicView from './components/TopicView';
import './App.css';
import './AppShell.css';
import PhotoGalleryPage from './components/ui/PhotoGallery';
import Home from './components/Home';
import { UserSearch } from './components/UserSearch';
import ProfilePage from './components/ProfilePage';
import Followed from './components/Followed';
import Groups from './components/Groups';
import GroupView from './components/GroupView';
import NewTopic from './components/NewTopic';
import NewGroup from './components/NewGroup';
import SettingsPage from './components/SettingsPage';
import AdminDashboard from './components/AdminDashboard';
import RegionalFeed from './components/RegionalFeed';
import Alerts from './components/Alerts';
import AdBanner from './components/ui/AdBanner';

// Protected Route wrapper component
const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return <div className="app-shell__loading">Loading...</div>;
  }
  
  if (!isAuthenticated) {
    return <Navigate to="/login" />;
  }

  return <>{children}</>;
};

// Followed page with auth
const FollowedWithAuth = () => {
  const { user, loading } = useAuth();
  
  if (loading || !user) {
    return <div className="app-shell__loading">Loading...</div>;
  }
  
  return <Followed />;
};

function App() {
  const [footerAdVisible, setFooterAdVisible] = useState(
    () => sessionStorage.getItem('footerAdClosed') !== '1'
  );

  const closeFooterAd = () => {
    sessionStorage.setItem('footerAdClosed', '1');
    setFooterAdVisible(false);
  };

  return (
    <Router>
      <AuthProvider>
        <ProfileProvider>
          <div className={footerAdVisible ? 'app-shell' : 'app-shell app-shell--footer-closed'}>
            <Navbar />
            <main className="app-shell__main">
              <Routes>
                <Route path="/register" element={<Register />} />
                <Route path="/login" element={<Login />} />
                <Route path="/" element={
                  <ProtectedRoute>
                    <Home />
                  </ProtectedRoute>
                } />
                <Route path="/topics" element={
                  <ProtectedRoute>
                    <Topics />
                  </ProtectedRoute>
                } />
                <Route path="/topics/new" element={
                  <ProtectedRoute>
                    <NewTopic />
                  </ProtectedRoute>
                } />
                <Route path="/topics/:topicId" element={
                  <ProtectedRoute>
                    <TopicView />
                  </ProtectedRoute>
                } />
                <Route path="/friend-topics" element={
                  <ProtectedRoute>
                    <FriendTopics />
                  </ProtectedRoute>
                } />
                <Route path="/friends" element={
                  <ProtectedRoute>
                    <Friends />
                  </ProtectedRoute>
                } />
                <Route path="/followed" element={
                  <ProtectedRoute>
                    <FollowedWithAuth />
                  </ProtectedRoute>
                } />
                <Route path="/profile/:userId" element={
                  <ProtectedRoute>
                    <ProfilePage />
                  </ProtectedRoute>
                } />
                <Route path="/alerts" element={
                  <ProtectedRoute>
                    <Alerts />
                  </ProtectedRoute>
                } />
                <Route path="/personal-details" element={
                  <ProtectedRoute>
                    <PersonalDetails isOwner={true} />
                  </ProtectedRoute>
                } />
                <Route path="/gallery" element={
                  <ProtectedRoute>
                    <PhotoGalleryPage />
                  </ProtectedRoute>
                } />
                <Route path="/search" element={
                  <ProtectedRoute>
                    <UserSearch />
                  </ProtectedRoute>
                } />
                <Route path="/groups" element={
                  <ProtectedRoute>
                    <Groups />
                  </ProtectedRoute>
                } />
                <Route path="/groups/new" element={
                  <ProtectedRoute>
                    <NewGroup />
                  </ProtectedRoute>
                } />
                <Route path="/groups/:groupId" element={
                  <ProtectedRoute>
                    <GroupView />
                  </ProtectedRoute>
                } />
                <Route path="/settings" element={
                  <ProtectedRoute>
                    <SettingsPage />
                  </ProtectedRoute>
                } />
                <Route path="/admin" element={
                  <ProtectedRoute>
                    <AdminDashboard />
                  </ProtectedRoute>
                } />
                <Route path="/regional" element={
                  <ProtectedRoute>
                    <RegionalFeed />
                  </ProtectedRoute>
                } />
              </Routes>
            </main>
            {footerAdVisible && (
              <footer className="app-shell__footer">
                <AdBanner placement="banner" onClose={closeFooterAd} />
              </footer>
            )}
          </div>
        </ProfileProvider>
      </AuthProvider>
    </Router>
  );
}

export default App;
