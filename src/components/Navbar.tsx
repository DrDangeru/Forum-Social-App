import { Link, useNavigate } from 'react-router';
import { Bell, Shield } from 'lucide-react';
import { Avatar, AvatarImage, AvatarFallback } from './ui/avatar';
import { useAuth } from '../hooks/useAuth';
import { useProfile } from '../hooks/useProfile';
import TopicsDropdown from './TopicsDropdown';
import GroupsDropdown from './GroupsDropdown';
import { buttonVariants } from './ui/buttonVariants';
import { useState, useEffect, useCallback } from 'react';
import { api } from '../lib/api';
import { AlertCounts } from '../types/clientTypes';
import './Navbar.css';

const Navbar = () => {
  const { user, isAuthenticated, logout } = useAuth();
  const { profile } = useProfile();
  const navigate = useNavigate();
  const [alertCounts, setAlertCounts] = useState<AlertCounts>({
    friendRequests: 0,
    groupInvitations: 0,
    total: 0
  });

  const fetchAlertCounts = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const counts = await api.get<AlertCounts>('/api/alerts/counts');
      setAlertCounts(counts);
    } catch (error) {
      console.error('Failed to fetch alert counts:', error);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    fetchAlertCounts();
    const interval = setInterval(fetchAlertCounts, 30000);
    return () => clearInterval(interval);
  }, [fetchAlertCounts]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <nav className="navbar glass-effect">
      <div className="navbar__inner">
        <div className="navbar__row">
          <div className="navbar__brand">
            <Link to="/" className="navbar__logo">
              FORUM_APP
            </Link>
          </div>
          
          <div className="navbar__links">
            {isAuthenticated ? (
              <>
                <Link
                  to="/friends"
                  className="navbar__link"
                >
                  Friends ({profile?.friends?.length || 0})
                  {alertCounts.friendRequests > 0 && (
                    <span className="navbar__dot" />
                  )}
                </Link>
                <TopicsDropdown />
                <GroupsDropdown />
                <Link
                  to="/followed"
                  className="navbar__link"
                >
                  Followed
                </Link>
                <Link
                  to="/alerts"
                  className="navbar__icon-link"
                >
                  <Bell size={20} />
                  {alertCounts.total > 0 && (
                    <span className="navbar__count">
                      {alertCounts.total}
                    </span>
                  )}
                </Link>
                {user?.isAdmin && (
                  <Link
                    to="/admin"
                    className="navbar__icon-link navbar__icon-link--admin"
                    title="Admin Dashboard"
                  >
                    <Shield size={20} />
                  </Link>
                )}
                
                <div className="navbar__user">
                  <Link to="/personal-details" className="navbar__profile-link">
                    <div className="navbar__avatar-frame">
                      <Avatar className="navbar__avatar">
                        <AvatarImage src={profile?.avatarUrl || undefined} alt={user?.username} />
                        <AvatarFallback className="navbar__avatar-fallback">
                          {user?.username?.[0]?.toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                    </div>
                    <span className="navbar__username">{user?.username}</span>
                  </Link>
                  <button
                    onClick={handleLogout}
                    className={buttonVariants({ variant: "destructive", size: "sm" })}
                  >
                    Logout
                  </button>
                </div>
              </>
            ) : (
              <div className="navbar__guest">
                <Link
                  to="/login"
                  className="navbar__login-link"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className={buttonVariants()}
                >
                  Join Now
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </nav>  
  );
};

export default Navbar;
