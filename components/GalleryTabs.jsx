import Icon from './Icon.jsx';

function nextTab(key, activeTab) {
  if (key === 'Home') return 'latest';
  if (key === 'End') return 'albums';
  if (key === 'ArrowRight' || key === 'ArrowLeft') {
    return activeTab === 'latest' ? 'albums' : 'latest';
  }
  return null;
}

export default function GalleryTabs({ artworkCount, albumCount, activeTab, onTabChange }) {
  const tabs = [
    { id: 'latest', icon: 'grid', label: 'Latest artworks', count: artworkCount },
    { id: 'albums', icon: 'album', label: 'Artist albums', count: albumCount },
  ];

  function handleKeyDown(event) {
    const selectedTab = nextTab(event.key, activeTab);
    if (!selectedTab) return;
    event.preventDefault();
    onTabChange(selectedTab);
    document.getElementById(`${selectedTab}-tab`).focus();
  }

  return (
    <div className="gallery-toolbar">
      <div role="tablist" aria-label="Gallery views" className="tabs">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            id={`${tab.id}-tab`}
            role="tab"
            aria-selected={activeTab === tab.id}
            aria-controls="gallery-panel"
            tabIndex={activeTab === tab.id ? 0 : -1}
            className={activeTab === tab.id ? 'active' : ''}
            onKeyDown={handleKeyDown}
            onClick={() => onTabChange(tab.id)}
          >
            <Icon name={tab.icon} size={18} />
            {tab.label}
            <span className="count">{tab.count}</span>
          </button>
        ))}
      </div>
      <span className="toolbar-note">
        {activeTab === 'latest'
          ? 'A little of everything, newest first'
          : 'Every artist, their own little world'}
      </span>
    </div>
  );
}
