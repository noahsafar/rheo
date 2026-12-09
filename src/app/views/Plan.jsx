import { useEffect } from 'react';
import { useLab } from '../App.jsx';
import { CONFIG } from '../config.js';
import { fmtDate } from '../record.js';

export default function Plan() {
  const { lab, me, act } = useLab();
  const paidReturn = /[?&]paid=1/.test(location.hash + location.search);

  // Stripe sends the buyer back here after checkout.
  useEffect(() => {
    if (paidReturn && lab.plan?.status !== 'paid')
      act((l) => {
        l.plan = { status: 'paid', at: new Date().toISOString(), by: me.id };
        return l;
      }, 'started the founding lab pilot');
  }, [paidReturn]);

  const checkout = () => {
    if (!CONFIG.paymentLink) return;
    act((l) => {
      l.plan = { ...(l.plan || {}), status: l.plan?.status === 'paid' ? 'paid' : 'checkout', checkoutAt: new Date().toISOString() };
      return l;
    });
    const url = new URL(CONFIG.paymentLink);
    url.searchParams.set('client_reference_id', lab.id.replace(/[^a-zA-Z0-9_-]/g, ''));
    const email = lab.members.find((m) => m.id === me.id)?.email || me.email;
    if (email) url.searchParams.set('prefilled_email', email);
    location.href = url.toString();
  };

  const paid = lab.plan?.status === 'paid';

  return (
    <div className="page narrow">
      <div className="page-head">
        <h1>Founding lab pilot</h1>
        <p className="muted">{CONFIG.priceNote}</p>
      </div>
      <section className="card plan">
        <div className="price">{CONFIG.price}</div>
        <ul className="ticks">
          <li>Every invention your lab names, with its record, readiness score and timeline</li>
          <li>Weekly digest to confirm what Rheo finds in your folders</li>
          <li>Disclosure packages for Yale Ventures, as many as you need</li>
          <li>Work log and lab meeting slides for everyone in the lab</li>
          <li>We set it up with you, in person or on Zoom, and check in every month</li>
        </ul>
        {paid ? (
          <p className="callout done">Your lab is on the founding pilot{lab.plan.at ? ` since ${fmtDate(lab.plan.at)}` : ''}. Thank you for backing Rheo early.</p>
        ) : CONFIG.paymentLink ? (
          <button className="btn primary big" onClick={checkout}>Start the pilot for {CONFIG.price}</button>
        ) : (
          <p className="small amber">Online payment isn't switched on yet. Write to the Rheo team to start the pilot.</p>
        )}
        <p className="small muted">Paid securely through Stripe. Everything in Rheo stays free to try; the pilot is for labs that want us to set it up and keep it running with them. Full price after the pilot is $200 a month per lab.</p>
      </section>
    </div>
  );
}
