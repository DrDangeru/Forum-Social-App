import React, { useEffect, useState } from 'react';
import type { Ad, AdBannerProps } from '../../types/clientTypes';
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
      const response = await fetch(`/api/ads/placement/${placement}`);
      if (response.ok) {
        const data = await response.json();
        setAd(data.ad);
      }
    } catch (error) {
      console.error('Error fetching ad:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleClick = async () => {
    if (!ad) return;
    
    try {
      const response = await fetch(`/api/ads/click/${ad.id}`, {
        method: 'POST'
      });
      
      if (response.ok) {
        const data = await response.json();
        window.open(data.linkUrl, '_blank', 'noopener,noreferrer');
      }
    } catch (error) {
      console.error('Error tracking click:', error);
      window.open(ad.linkUrl, '_blank', 'noopener,noreferrer');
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
