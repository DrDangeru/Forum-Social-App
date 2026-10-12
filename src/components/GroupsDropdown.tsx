import React, { useRef, useState } from 'react';
import { Link } from 'react-router';
import { ChevronDown, ChevronUp, Plus, Users } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../hooks/useAuth';
import type { Group } from '../types/clientTypes';
import { useDropdownAutoClose } from '../hooks/useDropdownAutoClose';

import './GroupsDropdown.css';
export const GroupsDropdown: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const [myGroups, setMyGroups] = useState<Group[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const { user } = useAuth();

  useDropdownAutoClose(containerRef, isOpen, () => setIsOpen(false));

  const fetchMyGroups = async () => {
    if (!user) return;

    try {
      setIsLoading(true);
      setErrorMessage(null);
      const groups = await api.get(`/api/groups/my/${user.userId}`);
      setMyGroups(groups);
    } catch (error) {
      console.error('Failed to fetch my groups:', error);
      setErrorMessage('Failed to load groups');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="groups-dropdown__root" ref={containerRef}>
      <button
        onClick={() => {
          const next = !isOpen;
          setIsOpen(next);
          if (next) {
            fetchMyGroups();
          }
        }}
        className="groups-dropdown__trigger"
      >
        <span>Group Chats</span>
        {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>

      {isOpen && (
        <div
          className="groups-dropdown__menu"
          style={{ marginRight: '0.5rem' }}
          onMouseLeave={() => setIsOpen(false)}
        >
          <div className="groups-dropdown__action-section">
            <Link
              to="/groups/new"
              className="groups-dropdown__action-link"
              onClick={() => setIsOpen(false)}
            >
              <Plus size={16} className="groups-dropdown__item-icon" />
              <span>New Group</span>
            </Link>
            <Link
              to="/groups"
              className="groups-dropdown__action-link"
              onClick={() => setIsOpen(false)}
            >
              <Users size={16} className="groups-dropdown__item-icon" />
              <span>All Groups</span>
            </Link>
          </div>

          <div className="groups-dropdown__section-header">
            <h3 className="groups-dropdown__section-title">My Groups</h3>
            <div />
          </div>

          {isLoading ? (
            <div className="groups-dropdown__message">Loading...</div>
          ) : errorMessage ? (
            <div className="groups-dropdown__error">{errorMessage}</div>
          ) : myGroups.length > 0 ? (
            <div className="groups-dropdown__list">
              {myGroups.slice(0, 7).map((group) => (
                <Link
                  key={group.id}
                  to={`/groups/${group.id}`}
                  className="groups-dropdown__item"
                  onClick={() => setIsOpen(false)}
                >
                  <Users size={16} className="groups-dropdown__item-icon" />
                  <span className="groups-dropdown__item-text">{group.name}</span>
                </Link>
              ))}
              {myGroups.length > 7 && (
                <Link
                  to="/groups"
                  className="groups-dropdown__more-link"
                  onClick={() => setIsOpen(false)}
                >
                  View all ({myGroups.length})
                </Link>
              )}
            </div>
          ) : (
            <div className="groups-dropdown__message">No groups yet</div>
          )}
        </div>
      )}
    </div>
  );
};

export default GroupsDropdown;
