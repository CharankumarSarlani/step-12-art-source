import Icon from './Icon.jsx';
export function Header({ headerRef, onUpload }) {
  return (
    <header ref={headerRef} className="header">
      <a className="brand" href={import.meta.env.BASE_URL} aria-label="STEP–12 Art home">
        <img
          className="brand-icon"
          src={`${import.meta.env.BASE_URL}step-logo.svg`}
          alt=""
          width="42"
          height="42"
        />
        <span>
          STEP–12<span className="brand-art"> art</span>
        </span>
      </a>
      <button className="primary" onClick={onUpload}>
        <Icon name="plus" size={18} />
        Upload artwork
      </button>
    </header>
  );
}
