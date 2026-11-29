import React, { useEffect, useState } from 'react';
import type { Ad, AdBannerProps } from '../../types/clientTypes';
import { api } from '../../lib/api';
import './AdBanner.css';

const AdBanner: React.FC<AdBannerProps> = ({ placement = 'banner',
  className = '' }) => {
  const [ad, setAd] = useState<Ad | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAd();
  }, [placement]);

  const fetchAd = async () => {
    try {
      const data = await api.get<{ ad: Ad | null }>(`/api/ads/placement/${placement}`);
      setAd(data.ad);
    } catch (error) {
      console.error('Error fetching ad:', error);
    } finally {
      setLoading(false);
    }
  };

  const openSafeUrl = (rawUrl: unknown) => {
    if (typeof rawUrl !== 'string') return;
    try {
      const parsed = new URL(rawUrl, window.location.origin);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        window.open(parsed.href, '_blank', 'noopener,noreferrer');
      }
    } catch {
      // Ignore invalid URLs
    }
  };

  const handleClick = async () => {
    if (!ad) return;
    
    try {
      const data = await api.post<{ linkUrl: string }>(`/api/ads/click/${ad.id}`);
      openSafeUrl(data.linkUrl);
    } catch (error) {
      console.error('Error tracking click:', error);
      openSafeUrl(ad.linkUrl);
    }
  };

  if (loading || !ad) {
    return null;
  }

  return (
    <div 
      className={['ad-banner', `ad-banner--${placement}`, className].filter(Boolean).join(' ')}
      onClick={handleClick}
    >
      <img 
        src={ad.imageUrl} 
        alt={ad.title}
        className="ad-banner__image"
      />
      <div className="ad-banner__label">
        Intel_Promotion
      </div>
      <div className="ad-banner__tag">
        AD_NODE
      </div>
    </div>
  );
};

export default AdBanner;
