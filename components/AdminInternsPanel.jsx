'use client';

import { useEffect, useState } from 'react';
import { addIntern, fetchInterns, updateIntern } from '@/lib/artwork-client.js';
import InternPicker from './InternPicker.jsx';

export default function AdminInternsPanel() {
  const [interns, setInterns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [adding, setAdding] = useState(false);

  async function load() {
    setLoading(true);
    setError('');
    try {
      setInterns((await fetchInterns()).interns);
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

  const replace = (intern) =>
    setInterns((current) => current.map((item) => (item.id === intern.id ? intern : item)));

  const change = (intern, changes) =>
    act(intern.id, async () => replace((await updateIntern(intern.id, changes)).intern));

  function saveEmail(event, intern) {
    event.preventDefault();
    const email = new FormData(event.currentTarget).get('email');
    return change(intern, { email: email || null });
  }

  function submitNew(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const element = event.currentTarget;
    return act('new', async () => {
      const { intern } = await addIntern({
        name: form.get('name'),
        email: form.get('email') || null,
      });
      setInterns((current) => [...current, intern].sort((a, b) => a.name.localeCompare(b.name)));
      element.reset();
      setAdding(false);
    });
  }

  if (loading) return <p className="muted">Loading interns…</p>;

  const withoutEmail = interns.filter((intern) => !intern.email).length;

  return (
    <>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <p className="toolbar-note">
        {interns.length} on the list
        {withoutEmail > 0 && (
          <> · {withoutEmail} still need an email address before they can sign in</>
        )}
      </p>

      {adding ? (
        <form className="admin-edit" onSubmit={submitNew}>
          <fieldset disabled={busyId === 'new'}>
            <label htmlFor="artist-name">Cohort name</label>
            <InternPicker />
            <label htmlFor="new-email">Google address</label>
            <input id="new-email" name="email" type="email" autoComplete="off" />
            <p className="form-note">
              The address may be left blank now and filled in later. Sign-in is refused until it is
              recorded.
            </p>
            <div className="admin-actions">
              <button className="primary" type="submit">
                Add to the list
              </button>
              <button className="ghost" type="button" onClick={() => setAdding(false)}>
                Cancel
              </button>
            </div>
          </fieldset>
        </form>
      ) : (
        <button className="primary" onClick={() => setAdding(true)}>
          Add an intern
        </button>
      )}

      <ul className="admin-list">
        {interns.map((intern) => (
          <li
            key={intern.id}
            className={intern.suspendedAt ? 'admin-row hidden-row' : 'admin-row'}
          >
            <div className="admin-row-main">
              <h3>
                {intern.name}
                {intern.isAdmin && <span className="pill">Organizer</span>}
                {intern.suspendedAt && <span className="pill">Suspended</span>}
              </h3>
              <form className="admin-inline" onSubmit={(event) => saveEmail(event, intern)}>
                <label className="sr-only" htmlFor={`email-${intern.id}`}>
                  Google address for {intern.name}
                </label>
                <input
                  id={`email-${intern.id}`}
                  name="email"
                  type="email"
                  defaultValue={intern.email || ''}
                  placeholder="not recorded yet"
                  autoComplete="off"
                  disabled={busyId === intern.id}
                />
                <button className="ghost" type="submit" disabled={busyId === intern.id}>
                  Save
                </button>
              </form>
            </div>
            <div className="admin-actions">
              <button
                className="ghost"
                disabled={busyId === intern.id}
                onClick={() => change(intern, { isAdmin: !intern.isAdmin })}
              >
                {intern.isAdmin ? 'Remove organizer' : 'Make organizer'}
              </button>
              <button
                className="ghost"
                disabled={busyId === intern.id}
                onClick={() => change(intern, { suspended: !intern.suspendedAt })}
              >
                {intern.suspendedAt ? 'Restore' : 'Suspend'}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
