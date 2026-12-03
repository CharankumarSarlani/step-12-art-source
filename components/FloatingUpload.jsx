import { useEffect, useState } from 'react';
import Icon from './Icon.jsx';

export default function FloatingUpload({ headerRef, onUpload }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    setVisible(header.getBoundingClientRect().bottom <= 0);
    const observer = new IntersectionObserver(([entry]) => {
      setVisible(entry.boundingClientRect.bottom <= 0);
    });
    observer.observe(header);
    return () => observer.disconnect();
  }, [headerRef]);

  if (!visible) return null;
  return (
    <button
      className="floating-upload"
      type="button"
      aria-label="Upload artwork"
      aria-haspopup="dialog"
      title="Upload artwork"
      onClick={onUpload}
    >
      <Icon name="plus" size={28} />
    </button>
  );
}
