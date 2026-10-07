import Icon from './Icon.jsx';
export function Header({ onUpload }) {
  return (
    <header className="header">
      <a className="brand" href={import.meta.env.BASE_URL} aria-label="STEP–12 Art home">
        <span className="brand-icon">
          <Icon name="spark" size={24} />
        </span>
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
export function Contribution({ onUpload }) {
  return (
    <section className="contribution">
      <span className="contribution-icon">✳</span>
      <div>
        <h2>There’s room for your imagination.</h2>
        <p>Big ideas, small sketches, happy accidents. We’d love to see them.</p>
      </div>
      <button className="outline" onClick={onUpload}>
        <Icon name="plus" />
        Share your artwork
      </button>
    </section>
  );
}
export function Footer() {
  return (
    <footer>
      <span className="footer-brand">
        STEP–12 <span>art</span>
      </span>
      <p>A little creativity goes a long way.</p>
      <span>MADE TO BE SHARED</span>
    </footer>
  );
}
