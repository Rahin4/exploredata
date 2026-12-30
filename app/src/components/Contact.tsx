import type { Dataset } from '../lib/data'

function MailIcon() {
  return <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 7-8.97 5.7a2 2 0 0 1-2.06 0L2 7" /></svg>
}
function GlobeIcon() {
  return <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" /><path d="M2 12h20" /></svg>
}
function ShieldIcon() {
  return <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" /><path d="m9 12 2 2 4-4" /></svg>
}

export default function Contact({ datasets }: { datasets: Dataset[] }) {
  const totalRows = datasets.reduce((a, d) => a + d.rows.length, 0)
  return <div>
    <section className="panel contact-hero">
      <h3>Contact us</h3>
      <p className="muted" style={{ marginTop: 0, fontSize: 16 }}>
        Questions, ideas, bugs, or a feature you wish existed? Write to us — a real person reads every message.
        ExploreData currently has <b>{datasets.length}</b> file{datasets.length === 1 ? '' : 's'} and <b>{totalRows.toLocaleString()}</b> rows open in this session.
      </p>
      <div className="contactgrid">
        <a className="contactcard" href="mailto:rahin4464@gmail.com?subject=ExploreData%20question" aria-label="Email us at rahin4464@gmail.com">
          <span className="contacticon mail"><MailIcon /></span>
          <b>Email us</b>
          <span>rahin4464@gmail.com</span>
          <small>Tap to write an email — replies go to this address</small>
        </a>
        <a className="contactcard" href="https://rahin4.github.io" target="_blank" rel="noreferrer" aria-label="Visit our website at rahin4.github.io">
          <span className="contacticon web"><GlobeIcon /></span>
          <b>Our website</b>
          <span>rahin4.github.io</span>
          <small>See more of our work and projects</small>
        </a>
      </div>
    </section>

    <section className="panel panelspaced">
      <p className="muted" style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 0 }}>
        <ShieldIcon /> Your files stay on your device. Email and the website above are only for talking to us — never for sending us your data unless you choose to.
      </p>
    </section>
  </div>
}