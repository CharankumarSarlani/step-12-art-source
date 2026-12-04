'use client';

import { useEffect, useState } from 'react';
import {
  deleteArtwork,
  fetchInterns,
  fetchModeratableArtworks,
  updateArtwork,
} from '@/lib/artwork-client.js';
import { FIELD_LIMITS } from '@/shared/artwork-rules.js';

export default function AdminArtworkPanel() {
  const [artworks, setArtworks] = useState([]);
  const [people, setPeople] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [editing, setEditing] = useState(null);
  const [confirming, setConfirming] = useState(null);

  async function load() {
    setLoading(true);
    setError('');
    try {
      const [items, roster] = await Promise.all([fetchModeratableArtworks(), fetchInterns()]);
      setArtworks(items);
      setPeople(roster.interns.map(({ name }) => name));
    } catch (problem) {
      setError(problem.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function act(id, run) {
    setBusyId(id);
    setError('');
    try {
      await run();
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusyId(null);
    }
  }

  const replace = (artwork) =>
    setArtworks((current) => current.map((item) => (item.id === artwork.id ? artwork : item)));

  const toggleHidden = (artwork) =>
    act(artwork.id, async () => {
      const { artwork: updated } = await updateArtwork(artwork.id, { hidden: !artwork.hidden });
      replace(updated);
    });

  const remove = (artwork) =>
    act(artwork.id, async () => {
      await deleteArtwork(artwork.id);
      setArtworks((current) => current.filter((item) => item.id !== artwork.id));
      setConfirming(null);
    });

  function saveEdit(event, artwork) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    return act(artwork.id, async () => {
      const { artwork: updated } = await updateArtwork(artwork.id, {
        title: form.get('title'),
        description: form.get('description'),
        name: form.get('name'),
      });
      replace(updated);
      setEditing(null);
    });
  }

  if (loading) return <p className="muted">Loading artwork…</p>;

  return (
    <>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <p className="toolbar-note">
        {artworks.length} submission{artworks.length === 1 ? '' : 's'}, including hidden ones.
      </p>
      {!artworks.length && <p className="muted">No artwork has been uploaded yet.</p>}
      <ul className="admin-list">
        {artworks.map((artwork) => (
          <li key={artwork.id} className={artwork.hidden ? 'admin-row hidden-row' : 'admin-row'}>
            <img src={artwork.image} alt="" className="admin-thumb" width="72" height="72" />
            <div className="admin-row-main">
              <h3>
                {artwork.title || <span className="muted">Untitled</span>}
                {artwork.hidden && <span className="pill">Hidden</span>}
              </h3>
              <p className="muted">
                {artwork.name}
                {artwork.owner && artwork.owner !== artwork.name && (
                  <> · uploaded by {artwork.owner}</>
                )}
                {' · '}
                {new Date(artwork.createdAt).toLocaleDateString()}
              </p>
              <p className="art-description">{artwork.description}</p>
              {editing === artwork.id && (
                <form className="admin-edit" onSubmit={(event) => saveEdit(event, artwork)}>
                  <fieldset disabled={busyId === artwork.id}>
                    <label htmlFor={`title-${artwork.id}`}>Title</label>
                    <input
                      id={`title-${artwork.id}`}
                      name="title"
                      defaultValue={artwork.title}
                      maxLength={FIELD_LIMITS.title}
                    />
                    <label htmlFor={`description-${artwork.id}`}>Description</label>
                    <textarea
                      id={`description-${artwork.id}`}
                      name="description"
                      defaultValue={artwork.description}
                      required
                      rows={3}
                      maxLength={FIELD_LIMITS.description}
                    />
                    <label htmlFor={`name-${artwork.id}`}>Credited artist</label>
                    <select id={`name-${artwork.id}`} name="name" defaultValue={artwork.name}>
                      {!people.includes(artwork.name) && (
                        <option value={artwork.name}>{artwork.name}</option>
                      )}
                      {people.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </select>
                    <p className="form-note">
                      Re-crediting changes the album it appears in. It does not change who may edit
                      it.
                    </p>
                    <div className="admin-actions">
                      <button className="primary" type="submit">
                        Save changes
                      </button>
                      <button className="ghost" type="button" onClick={() => setEditing(null)}>
                        Cancel
                      </button>
                    </div>
                  </fieldset>
                </form>
              )}
            </div>
            <div className="admin-actions">
              <button
                className="ghost"
                disabled={busyId === artwork.id}
                onClick={() => toggleHidden(artwork)}
              >
                {artwork.hidden ? 'Unhide' : 'Hide'}
              </button>
              <button
                className="ghost"
                disabled={busyId === artwork.id}
                onClick={() => setEditing(editing === artwork.id ? null : artwork.id)}
              >
                {editing === artwork.id ? 'Close' : 'Edit'}
              </button>
              {confirming === artwork.id ? (
                <>
                  <button
                    className="danger"
                    disabled={busyId === artwork.id}
                    onClick={() => remove(artwork)}
                  >
                    Delete for good
                  </button>
                  <button className="ghost" onClick={() => setConfirming(null)}>
                    Keep
                  </button>
                </>
              ) : (
                <button
                  className="ghost"
                  disabled={busyId === artwork.id}
                  onClick={() => setConfirming(artwork.id)}
                >
                  Delete
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
