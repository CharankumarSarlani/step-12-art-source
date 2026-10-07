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
      <span className="header-caption">THE INTERN ART COLLECTIVE</span>
      <button className="primary" onClick={onUpload}>
        <Icon name="plus" size={18} />
        Upload artwork
      </button>
    </header>
  );
}
export function Introduction() {
  return (
    <section className="intro">
      <div>
        <span className="eyebrow">
          <span className="short-line" /> A SPACE FOR OUR CREATIVITY
        </span>
        <h1>
          Our creative<span className="serif"> corner.</span>
          <span className="heading-star">✳</span>
        </h1>
        <p>
          Different minds. Different mediums. One shared canvas.
          <br />
          Explore the things we make when imagination takes the lead.
        </p>
      </div>
      <div className="intro-note">
        <span className="note-icon">
          <Icon name="spark" size={27} />
        </span>
        <p>
          Made by interns.
          <br />
          <strong>Shared with everyone.</strong>
        </p>
      </div>
    </section>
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
