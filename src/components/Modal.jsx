import { useEffect, useRef } from 'react';
import Icon from './Icon.jsx';
export default function Modal({ children, label, onClose, className = '' }) {
  const dialogRef = useRef(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={dialogRef}
      className={`modal ${className}`}
      aria-labelledby={label}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
    >
      <button className="close" aria-label="Close dialog" onClick={onClose}>
        <Icon name="close" />
      </button>
      {children}
    </dialog>
  );
}
