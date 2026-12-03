import React, { useEffect, useState } from 'react';
import type { Ad, AdBannerProps, AdPlacement } from '../../types/clientTypes';
import { api } from '../../lib/api';
import placeholder1 from '../../assets/placeholders/place1.png';
import placeholder2 from '../../assets/placeholders/place2.png';
import placeholder3 from '../../assets/placeholders/place3.png';
import './AdBanner.css';

const PLACEHOLDER_IMAGES: Record<AdPlacement, string> = {
  sidebar: placeholder1,
  feed: placeholder2,
  banner: placeholder3
};

const AdBanner: React.FC<AdBannerProps> = ({ placement = 'banner',
  className = '', onClose }) => {
  const [ad, setAd] = useState<Ad | null>(null);
  const [loading, setLoading] = useState(true);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const loadAd = async () => {
      setLoading(true);
      setAd(null);
      try {
        const data = await api.get<{ ad: Ad | null }>(`/api/ads/placement/${placement}`);
        if (!cancelled) {
          setAd(data.ad);
        }
      } catch (error) {
        if (!cancelled) {
          console.error('Error fetching ad:', error);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void loadAd();
    return () => {
      cancelled = true;
    };
  }, [placement]);

  const openSafeUrl = (rawUrl: unknown) => {
    if (typeof rawUrl !== 'string') return;
    try {
      const parsed = new URL(rawUrl);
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

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      void handleClick();
    }
  };

  if (loading || dismissed) {
    return null;
  }

  const handleClose = (e: React.MouseEvent | React.KeyboardEvent) => {
    e.stopPropagation();
    setDismissed(true);
    onClose?.();
  };

  const closeButton = (
    <button
      type="button"
      className="ad-banner__close"
      aria-label="Close ad"
      onClick={handleClose}
      onKeyDown={(e) => e.stopPropagation()}
    >
      ×
    </button>
  );

  if (ad) {
    return (
      <div
        className={[
          'ad-banner',
          `ad-banner--${placement}`,
          className
        ].filter(Boolean).join(' ')}
        onClick={handleClick}
        role="button"
        tabIndex={0}
        onKeyDown={handleKeyDown}
      >
        <img
          src={ad.imageUrl}
          alt={ad.title}
          className="ad-banner__image"
        />
        <div className="ad-banner__label">
          {ad.title}
        </div>
        <div className="ad-banner__tag">
          AD_NODE
        </div>
        {closeButton}
      </div>
    );
  }

  return (
    <div
      className={[
        'ad-banner',
        `ad-banner--${placement}`,
        'ad-banner--placeholder',
        className
      ].filter(Boolean).join(' ')}
    >
      <img
        src={PLACEHOLDER_IMAGES[placement]}
        alt="Your ad here"
        className="ad-banner__image"
      />
      <div className="ad-banner__label">
        Your Ad Here
      </div>
      <div className="ad-banner__tag">
        AD_NODE
      </div>
      {closeButton}
    </div>
  );
};

export default AdBanner;
