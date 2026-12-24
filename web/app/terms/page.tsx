import type { Metadata } from 'next';
import Link from 'next/link';
import { pack, rupees } from '@/content/pack';
import { contactEmail } from '@/content/roles';

/** Set to false when all three founders have approved the text. The note goes away and search engines may list the page. */
const draft = true;

export const metadata: Metadata = { title: 'Terms and refunds', description: 'What you get, how you pay and when you get your money back.', robots: draft ? { index: false } : undefined };

export default function Terms() {
  return (
    <div className="wrap page prose">
      <h1>Terms and refunds</h1>
      {draft && <p className="draft"><b>This is a draft.</b> It is not final yet, so please do not rely on it.</p>}
      <p className="lead">These terms explain what we do for you, what you pay and when you get your money back.</p>

      <h2>The Job-Ready Pack</h2>
      <ul>
        <li>The full pack is a one-page portfolio website, a resume and the text for your LinkedIn profile. It costs {rupees(pack.full)}.</li>
        {pack.launch.open && <li>The first {pack.launch.students} students who pay for the full pack get it for {rupees(pack.launch.price)}. We tell you if a place is left before you pay.</li>}
        <li>Resume and LinkedIn without the portfolio cost {rupees(pack.small)}.</li>
        <li>{pack.changes} rounds of changes are included. One round is one list of changes that you send together. Each extra round is {rupees(pack.extraChange)}.</li>
        <li>If you want your own web address, you buy it yourself. We can help you connect it.</li>
      </ul>

      <h2>Payment</h2>
      <p>You pay half before we start and half before we hand over the finished work. We confirm the price by email first, and we do not add other costs later.</p>

      <h2>Delivery time</h2>
      <p>The full pack takes {pack.fullDays} days. Resume and LinkedIn take {pack.smallDays} days. We count from the day we have your first payment and all your details. The time you take to answer us or check a version is not counted.</p>

      <h2 id="refunds">Refunds</h2>
      <dl className="terms-list">
        <div><dt>You cancel before we start</dt><dd>You get all your money back.</dd></div>
        <div><dt>You cancel after we start, before the first version</dt><dd>You get back half of what you have paid.</dd></div>
        <div><dt>You cancel after we send the first version</dt><dd>What you have paid is not returned, but you do not have to pay the second half. We then do not hand over the finished files.</dd></div>
        <div><dt>We are more than 7 days late because of us</dt><dd>You can cancel and get back everything you have paid for the parts we have not delivered.</dd></div>
        <div><dt>The work does not match what we described</dt><dd>Tell us within 7 days of delivery. We correct it free. If we cannot, you get your money back for that part.</dd></div>
      </dl>
      <p>To cancel or ask for a refund, write to <a href={`mailto:${contactEmail}?subject=${encodeURIComponent('Refund request')}`}>{contactEmail}</a>. We send approved refunds within 7 working days, to the account you paid from. Nothing here reduces the rights you have under Indian consumer law.</p>

      <h2>What we need from you</h2>
      <ul>
        <li>True details. We do not add projects, marks or experience that you do not have.</li>
        <li>Only work and pictures that you are allowed to use.</li>
        <li>No passwords. We never ask for your LinkedIn or email password. We give you the text and show you where to paste it.</li>
        <li>If you are under 18, a parent or guardian must agree before you pay.</li>
      </ul>

      <h2>What we do not promise</h2>
      <p>The pack helps you apply well. We cannot promise an interview, a job or a result in any company’s resume software.</p>

      <h2>Who owns the work</h2>
      <p>After full payment, the resume, the text and the portfolio are yours to use and change. We show your work or your feedback on our site only if you say yes. You can change your mind later.</p>
      <p>Your portfolio runs on a free service from another company. That company can change its rules, so we also give you a copy of the files.</p>

      <h2>Your information</h2>
      <p>We use your resume and details only to make your pack. You can ask us to delete them at any time. Read more on the <Link href="/privacy">privacy page</Link>.</p>

      <h2>Free roadmaps and tools</h2>
      <p>These are free to use for your own study. We check the content, but it can have mistakes and technology changes. Finishing a roadmap is not a certificate.</p>

      <h2>College sessions</h2>
      <p>We agree the topic, date, cost and cancellation rules with the college in writing before each session.</p>

      <h2>Problems and changes</h2>
      <p>If something goes wrong, write to us first. We reply within 3 working days. Indian law applies to these terms. If we change them, the terms from the day you paid still apply to your order.</p>
    </div>
  );
}
