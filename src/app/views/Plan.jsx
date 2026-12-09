import { useEffect, useState } from 'react';
import { useLab, go } from '../App.jsx';
import { CONFIG } from '../config.js';
import { fmtDate } from '../record.js';

export default function Plan() {
  const { lab, me, act } = useLab();
  const [leaving, setLeaving] = useState(false);
  const paidReturn = /[?&]paid=1/.test(location.hash);
  const paid = lab.plan?.status === 'paid';

  // Stripe sends the buyer back here after checkout. Only a lab that started a checkout is marked as paid;
  // Stripe's own dashboard stays the record of who actually paid.
  useEffect(() => {
    if (!paidReturn) return;
    if (lab.plan?.status === 'checkout')
      act((l) => {
        l.plan = { ...l.plan, status: 'paid', at: new Date().toISOString(), by: me.id };
        return l;
      }, 'started the founding lab pilot').then(() => go('plan'));
    else go('plan');
  }, [paidReturn]);

  const checkout = async () => {
    setLeaving(true);
    try {
      await act((l) => {
        l.plan = { ...(l.plan || {}), status: 'checkout', checkoutAt: new Date().toISOString() };
        return l;
      });
      const url = new URL(CONFIG.paymentLink);
      url.searchParams.set('client_reference_id', lab.id.replace(/[^a-zA-Z0-9_-]/g, ''));
      const email = lab.members.find((m) => m.id === me.id)?.email || me.email;
      if (email) url.searchParams.set('prefilled_email', email);
      location.href = url.toString();
    } catch {
      setLeaving(false);
    }
  };

  return (
    <div className="page narrow">
      <div className="page-head">
        <h1>Founding lab pilot</h1>
        <p className="muted">{CONFIG.priceNote}</p>
      </div>
      <section className="card plan">
        <div className="price">
          {CONFIG.price} <span className="muted small">one time, for the semester</span>
        </div>
        <ul className="ticks">
          <li>We set Rheo up on your lab's real folders with you, in person or on Zoom</li>
          <li>Every invention your lab names, with its record, readiness score and timeline</li>
          <li>A weekly digest of new files to confirm, in about five minutes</li>
          <li>Disclosure packages for Yale Ventures, as many as you need</li>
          <li>The work log and lab meeting slides for everyone in the lab</li>
        </ul>
        {paid ? (
          <p className="callout done" role="status">
            Your lab is on the founding pilot{lab.plan.at ? `, since ${fmtDate(lab.plan.at)}` : ''}. Thank you for backing Rheo early. We will be in touch to set up your lab.
          </p>
        ) : CONFIG.paymentLink ? (
          <button className="btn primary big" onClick={checkout} disabled={leaving}>
            {leaving ? 'Opening checkout…' : `Start the pilot for ${CONFIG.price}`}
          </button>
        ) : (
          <p className="callout warnbox">
            Online payment is not switched on yet.{' '}
            {CONFIG.contactEmail ? <>Write to <a href={`mailto:${CONFIG.contactEmail}`}>{CONFIG.contactEmail}</a> to start the pilot.</> : 'Ask the Rheo team to start your pilot.'}
          </p>
        )}
        <p className="small muted">
          {CONFIG.paymentLink ? 'Paid securely through Stripe. ' : ''}Everything in Rheo is free to try. The pilot is for labs that want us to set it up and keep it running with them. After the pilot, Rheo is $200 a month per lab.
        </p>
      </section>
    </div>
  );
}
