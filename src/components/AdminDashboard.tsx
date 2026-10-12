import React, { useEffect, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { Button } from './ui/button';
import type { Ad, AdPlacement, AdFormData, AdStats } from '../types/clientTypes';
import { 
  BarChart3, 
  Plus, 
  Trash2, 
  Edit3, 
  Eye, 
  MousePointer2, 
  Activity,
  ShieldCheck,
  X,
  Zap,
  Layout,
  LayoutDashboard
} from 'lucide-react';

import './AdminDashboard.css';
const initialFormData: AdFormData = {
  title: '',
  imageUrl: '',
  linkUrl: '',
  placement: 'banner',
  isActive: true
};

const AdminDashboard: React.FC = () => {
  const { user } = useAuth();
  const [ads, setAds] = useState<Ad[]>([]);
  const [stats, setStats] = useState<AdStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingAd, setEditingAd] = useState<Ad | null>(null);
  const [formData, setFormData] = useState<AdFormData>(initialFormData);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [adsRes, statsRes] = await Promise.all([
        fetch('/api/admin/ads/all', { credentials: 'include' }),
        fetch('/api/admin/ads/stats', { credentials: 'include' })
      ]);

      if (!adsRes.ok || !statsRes.ok) {
        if (adsRes.status === 403 || statsRes.status === 403) {
          throw new Error('Access denied. Admin privileges required.');
        }
        throw new Error('Failed to fetch data');
      }

      const adsData = await adsRes.json();
      const statsData = await statsRes.json();

      setAds(adsData.ads || []);
      setStats(statsData.stats);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const url = editingAd 
        ? `/api/admin/ads/${editingAd.id}` 
        : '/api/admin/ads';
      
      const response = await fetch(url, {
        method: editingAd ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(formData)
      });

      if (!response.ok) {
        throw new Error('Failed to save ad');
      }

      setShowForm(false);
      setEditingAd(null);
      setFormData(initialFormData);
      fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save ad');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (ad: Ad) => {
    setEditingAd(ad);
    setFormData({
      title: ad.title,
      imageUrl: ad.imageUrl,
      linkUrl: ad.linkUrl,
      placement: ad.placement,
      isActive: !!ad.isActive
    });
    setShowForm(true);
  };

  const handleDelete = async (adId: number) => {
    if (!confirm('Confirm termination of this promotion?')) return;

    try {
      const response = await fetch(`/api/admin/ads/${adId}`, {
        method: 'DELETE',
        credentials: 'include'
      });

      if (!response.ok) {
        throw new Error('Failed to delete ad');
      }

      fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete ad');
    }
  };

  const handleToggleActive = async (ad: Ad) => {
    try {
      const response = await fetch(`/api/admin/ads/${ad.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ isActive: !ad.isActive })
      });

      if (!response.ok) {
        throw new Error('Failed to update ad');
      }

      fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update ad');
    }
  };

  const cancelForm = () => {
    setShowForm(false);
    setEditingAd(null);
    setFormData(initialFormData);
  };

  if (!user?.isAdmin) {
    return (
      <div className="error-state">
        <div className="error-state__card neo-brutal-card">
          <ShieldCheck size={64} className="error-state__icon" />
          <h2 className="error-state__title">Access Restricted</h2>
          <p className="error-state__text">Admin clearance required for sector access.</p>
          <Button onClick={() => window.location.href = '/'} className="dark-button">
            Return to Surface
          </Button>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="loading-state">
        <div className="loading-state__spinner loading-state__spinner--green" />
        <p className="loading-state__text">Synchronizing Admin Data...</p>
      </div>
    );
  }

  return (
    <div className="admin-dashboard__page container">
      <div className="page-header">
        <div className="corner-accent corner-accent--green" />
        <div className="page-header__text">
          <h1 className="admin-dashboard__title">
            <LayoutDashboard size={40} strokeWidth={3} />
            Control
          </h1>
          <p className="admin-dashboard__subtitle">Promotion Management & Network Metrics</p>
        </div>
        <Button 
          onClick={() => setShowForm(true)}
          size="lg"
          className="admin-dashboard__new-button"
        >
          <Plus size={20} strokeWidth={3} className="admin-dashboard__button-icon" />
          New Promotion
        </Button>
      </div>

      {error && (
        <div className="admin-dashboard__error">
          <ShieldCheck size={20} />
          ADMIN_ERROR: {error}
        </div>
      )}

      {/* Stats Cards */}
      {stats && (
        <div className="admin-dashboard__summary">
          {[
            { label: 'Inventory', value: stats.totalAds, icon: Layout, color: 'admin-dashboard__summary-icon-box--inventory' },
            { label: 'Deployed', value: stats.activeAds, icon: Zap, color: 'admin-dashboard__summary-icon-box--deployed' },
            { label: 'Exposures', value: stats.totalImpressions, icon: Eye, color: 'admin-dashboard__summary-icon-box--exposures' },
            { label: 'Engagements', value: stats.totalClicks, icon: MousePointer2, color: 'admin-dashboard__summary-icon-box--engagements' }
          ].map((item, i) => (
            <div key={i} className="admin-dashboard__summary-card neo-brutal-card">
              <div className={`admin-dashboard__summary-icon-box ${item.color}`}>
                <item.icon className="admin-dashboard__summary-icon" />
              </div>
              <div>
                <div className="admin-dashboard__summary-value">{item.value}</div>
                <div className="admin-dashboard__summary-label">{item.label}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Ad Form Modal */}
      {showForm && (
        <div className="admin-dashboard__modal-overlay">
          <div className="admin-dashboard__modal">
            <div className="admin-dashboard__modal-header">
              <h2 className="admin-dashboard__modal-title">{editingAd ? 'Edit_Protocol' : 'New_Protocol'}</h2>
              <button onClick={cancelForm} className="admin-dashboard__modal-close">
                <X size={24} strokeWidth={3} />
              </button>
            </div>
            
            <form onSubmit={handleSubmit} className="admin-dashboard__modal-form">
              <div className="admin-dashboard__field">
                <label className="form-label">Subject Title</label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="admin-dashboard__input"
                  placeholder="PROMO_DESIGNATION"
                  required
                />
              </div>
              
              <div className="admin-dashboard__field">
                <label className="form-label">Asset URL (Image)</label>
                <input
                  type="url"
                  value={formData.imageUrl}
                  onChange={(e) => setFormData({ ...formData, imageUrl: e.target.value })}
                  className="admin-dashboard__input"
                  placeholder="https://intel.node/asset.jpg"
                  required
                />
              </div>
              
              <div className="admin-dashboard__field">
                <label className="form-label">Destination Node (Link)</label>
                <input
                  type="url"
                  value={formData.linkUrl}
                  onChange={(e) => setFormData({ ...formData, linkUrl: e.target.value })}
                  className="admin-dashboard__input"
                  placeholder="https://target.grid/landing"
                  required
                />
              </div>
              
              <div className="admin-dashboard__field-row">
                <div className="admin-dashboard__field">
                  <label className="form-label">Placement Sector</label>
                  <select
                    value={formData.placement}
                    onChange={(e) => setFormData({ ...formData, placement: e.target.value as AdPlacement })}
                    className="admin-dashboard__select"
                  >
                    <option value="banner">BANNER (TOP)</option>
                    <option value="sidebar">SIDEBAR</option>
                    <option value="feed">IN-FEED</option>
                  </select>
                </div>
                
                <div className="admin-dashboard__field">
                  <label className="form-label">Status</label>
                  <label className={`admin-dashboard__status-toggle ${formData.isActive ? "admin-dashboard__status-toggle-active" : "admin-dashboard__status-toggle-inactive"}`}>
                    <input
                      type="checkbox"
                      checked={formData.isActive}
                      onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                      className="admin-dashboard__status-checkbox"
                    />
                    <span className="admin-dashboard__status-text">{formData.isActive ? 'ACTIVE' : 'OFFLINE'}</span>
                  </label>
                </div>
              </div>

              <div className="admin-dashboard__modal-actions">
                <Button 
                  type="submit" 
                  disabled={submitting}
                  className="admin-dashboard__submit-button"
                >
                  {submitting ? 'EXECUTING...' : editingAd ? 'UPDATE_PROTOCOL' : 'DEPLOY_PROTOCOL'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Ads List Redesign */}
      <div className="admin-dashboard__inventory">
        <div className="admin-dashboard__inventory-header">
          <h2 className="admin-dashboard__inventory-title">Operational Inventory</h2>
          <div className="section-rule" />
          <span className="admin-dashboard__inventory-count">{ads.length} UNITS</span>
        </div>

        <div className="admin-dashboard__ad-list">
          {ads.length === 0 ? (
            <div className="admin-dashboard__empty neo-brutal-card">
              <BarChart3 size={80} strokeWidth={1} className="empty-state__icon" />
              <div>
                <p className="empty-state__title">Inventory Depleted</p>
                <p className="empty-state__text">No active promotions detected in the grid.</p>
              </div>
              <Button onClick={() => setShowForm(true)} className="admin-dashboard__empty-button">
                Establish Protocol
              </Button>
            </div>
          ) : (
            ads.map((ad) => (
              <div key={ad.id} className="admin-dashboard__ad-card neo-brutal-card">
                <div className="admin-dashboard__ad-preview">
                  <img 
                    src={ad.imageUrl} 
                    alt={ad.title}
                    className="admin-dashboard__ad-image"
                  />
                  <div className="admin-dashboard__ad-preview-label">PREVIEW_NODE</div>
                </div>
                
                <div className="admin-dashboard__ad-body">
                  <div className="admin-dashboard__ad-info">
                    <div className="admin-dashboard__ad-top">
                      <div className="admin-dashboard__row">
                        <div className={`admin-dashboard__status-badge ${ad.isActive ? "admin-dashboard__status-badge-active" : "admin-dashboard__status-badge-inactive"}`}>
                          {ad.isActive ? "ONLINE" : "OFFLINE"}
                        </div>
                        <div className="admin-dashboard__placement-badge">
                          <Layout size={12} /> {ad.placement}
                        </div>
                      </div>
                      <div className="admin-dashboard__ad-metrics">
                        <div className="admin-dashboard__ad-efficiency">
                          <span className="admin-dashboard__efficiency-label">Efficiency</span>
                          <span className="admin-dashboard__efficiency-value">{ad.impressions > 0 ? ((ad.clicks / ad.impressions) * 100).toFixed(1) : 0}%</span>
                        </div>
                        <Activity size={16} className="admin-dashboard__efficiency-icon" />
                      </div>
                    </div>
                    
                    <div>
                      <h3 className="admin-dashboard__ad-title">{ad.title}</h3>
                      <p className="admin-dashboard__ad-link">{ad.linkUrl}</p>
                    </div>
                  </div>

                  <div className="admin-dashboard__ad-footer">
                    <div className="admin-dashboard__ad-stats">
                      <div className="admin-dashboard__ad-stat">
                        <span className="admin-dashboard__ad-stat-label">Exposures</span>
                        <span className="admin-dashboard__ad-stat-value">
                          <Eye size={16} strokeWidth={3} /> {ad.impressions}
                        </span>
                      </div>
                      <div className="admin-dashboard__ad-stat">
                        <span className="admin-dashboard__ad-stat-label">Engagements</span>
                        <span className="admin-dashboard__ad-stat-value">
                          <MousePointer2 size={16} strokeWidth={3} /> {ad.clicks}
                        </span>
                      </div>
                    </div>

                    <div className="admin-dashboard__row">
                      <Button 
                        variant="outline" 
                        size="sm" 
                        onClick={() => handleToggleActive(ad)}
                        className="admin-dashboard__toggle-button"
                      >
                        {ad.isActive ? 'DISABLE' : 'ACTIVATE'}
                      </Button>
                      <Button 
                        variant="outline" 
                        size="sm" 
                        onClick={() => handleEdit(ad)}
                        className="admin-dashboard__edit-button"
                      >
                        <Edit3 size={12} strokeWidth={3} className="admin-dashboard__button-icon-small" /> EDIT
                      </Button>
                      <Button 
                        variant="destructive" 
                        size="sm" 
                        onClick={() => handleDelete(ad.id)}
                        className="admin-dashboard__delete-button"
                      >
                        <Trash2 size={12} strokeWidth={3} className="admin-dashboard__button-icon-small" /> SCRAP
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
