import React, { useRef, useState } from 'react';
import { Link } from 'react-router';
import { ChevronDown, ChevronUp, FileText, Plus } from 'lucide-react';
import { useTopics } from '../hooks/useTopics';
import { useDropdownAutoClose } from '../hooks/useDropdownAutoClose';

import './TopicsDropdown.css';
export const TopicsDropdown: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const { 
    userTopics, 
    friendTopics, 
    userTopicsLoading, 
    friendTopicsLoading,
    userTopicsError,
    friendTopicsError
  } = useTopics();
  
  const toggleDropdown = () => setIsOpen(!isOpen);

  useDropdownAutoClose(containerRef, isOpen, () => setIsOpen(false));

  return (
    <div className="topics-dropdown__root" ref={containerRef}>
      <button
        onClick={toggleDropdown}
        className="topics-dropdown__trigger"
      >
        <span>Topics</span>
        {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>
      
      {isOpen && (
        <div
          className="topics-dropdown__menu"
          style={{ marginRight: '0.5rem' }}
          onMouseLeave={() => setIsOpen(false)}
        >
          <div className="topics-dropdown__action-section">
            <Link
              to="/topics/new"
              className="topics-dropdown__action-link"
              onClick={() => setIsOpen(false)}
            >
              <Plus size={16} className="topics-dropdown__item-icon" />
              <span>New Topic</span>
            </Link>
          </div>

          <div className="topics-dropdown__section-header">
            <h3 className="topics-dropdown__section-title">Your Topics</h3>
            <div />
          </div>
          
          {userTopicsLoading ? (
            <div className="topics-dropdown__message">Loading...</div>
          ) : userTopicsError ? (
            <div className="topics-dropdown__error">{userTopicsError}</div>
          ) : userTopics.length > 0 ? (
            <div className="topics-dropdown__list">
              {userTopics.slice(0, 5).map(topic => (
                <Link
                  key={topic.id}
                  to={`/topics/${topic.id}`}
                  className="topics-dropdown__item"
                  onClick={() => setIsOpen(false)}
                >
                  <FileText size={16} className="topics-dropdown__item-icon" />
                  <span className="topics-dropdown__item-text">{topic.title}</span>
                </Link>
              ))}
              {userTopics.length > 5 && (
                <Link
                  to="/topics"
                  className="topics-dropdown__more-link"
                  onClick={() => setIsOpen(false)}
                >
                  View all ({userTopics.length})
                </Link>
              )}
            </div>
          ) : (
            <div className="topics-dropdown__message">No topics yet</div>
          )}
          
          <div className="topics-dropdown__friends-section-header">
            <h3 className="topics-dropdown__section-title">Friend Topics</h3>
          </div>
          
          {friendTopicsLoading ? (
            <div className="topics-dropdown__message">Loading...</div>
          ) : friendTopicsError ? (
            <div className="topics-dropdown__error">{friendTopicsError}</div>
          ) : friendTopics.length > 0 ? (
            <div className="topics-dropdown__list">
              {friendTopics.slice(0, 5).map(topic => (
                <Link
                  key={topic.id}
                  to={`/topics/${topic.id}`}
                  className="topics-dropdown__item"
                  onClick={() => setIsOpen(false)}
                >
                  <FileText size={16} className="topics-dropdown__item-icon" />
                  <span className="topics-dropdown__item-text">{topic.title}</span>
                </Link>
              ))}
              {friendTopics.length > 5 && (
                <Link
                  to="/friend-topics"
                  className="topics-dropdown__more-link"
                  onClick={() => setIsOpen(false)}
                >
                  View all ({friendTopics.length})
                </Link>
              )}
            </div>
          ) : (
            <div className="topics-dropdown__message">No friend topics yet</div>
          )}
        </div>
      )}

    </div>
  );
};

export default TopicsDropdown;
