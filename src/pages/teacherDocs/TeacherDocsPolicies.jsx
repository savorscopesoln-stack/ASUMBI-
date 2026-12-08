import React from "react";
import { ShieldCheck, ScrollText } from "lucide-react";
import { Panel } from "../../components/dashboard/DashboardKit";

/* =========================================================================
   DORAVO TEACHER DOCS: Usage Policy and Data Collection and Protection Policy (update 43)
   /schemes/terms and /schemes/privacy. Written for the Kenya Data Protection Act, 2019 and the
   Consumer Protection Act, 2012. The version a teacher accepts at sign-up is stored with the account
   (backend rules.js POLICY_VERSION); change both together when the text changes in substance.
========================================================================= */

export const POLICY_DATE = "30 November 2026";

function Contact({ meta }) {
  const phone = meta?.supportPhone;
  const email = meta?.supportEmail;
  return (
    <ul>
      <li>Website: www.doravocore.co.ke/schemes</li>
      {phone && <li>Phone / WhatsApp: {phone}</li>}
      {email && <li>Email: {email}</li>}
      {!phone && !email && <li>Use the help contact shown on the Teacher Docs home page.</li>}
    </ul>
  );
}

export function UsagePolicy({ meta }) {
  const r = meta?.rules || {};
  return (
    <Panel title="Usage Policy" Icon={ScrollText} desc={`Doravo Teacher Docs · effective ${POLICY_DATE}`}>
      <div className="td-policy">
        <p>This policy is the agreement between you and Doravo when you use Doravo Teacher Docs (the service at www.doravocore.co.ke/schemes) to make schemes of work, records of work and lesson plans. By creating an account you accept it. Please read it together with our <a href="/schemes/privacy">Data Collection and Protection Policy</a>.</p>

        <h3>1. Who can use Teacher Docs</h3>
        <ul>
          <li>Teachers, trainers and education workers aged 18 or over.</li>
          <li>One account per person. Give true details: your name and school are printed on your documents.</li>
          <li>Keep your password secret. You are responsible for what is done with your account. Tell us at once if you think someone else has used it.</li>
        </ul>

        <h3>2. What the service gives you</h3>
        <ul>
          <li>Documents generated from the KICD curriculum designs (and, for some levels, from topics you type yourself).</li>
          <li>Doravo is not KICD, TSC or the Ministry of Education and is not approved by them. Generated documents are a starting point: <b>you must check and adapt every document</b> to your learners, your school calendar and your school's requirements before you use it.</li>
          <li>We work to keep the service available and correct, but we cannot promise it will never be interrupted or that a document is free of errors.</li>
        </ul>

        <h3>3. Free preview</h3>
        <ul>
          <li>Before you pay you can see a preview: the first lessons in full and the outline of the rest.</li>
          <li>The preview is for deciding whether to buy. It may not be copied, printed, screenshotted, screen-recorded or photographed, and the page carries your name and phone number as a watermark. Trying to get the content without paying (for example by getting around the preview protection) breaks this policy and may lead to the account being suspended.</li>
        </ul>

        <h3>4. Prices and payment</h3>
        <ul>
          <li>The price of each document is shown before you pay. Prices are in Kenya Shillings and set by Doravo; a new price applies only to documents not yet paid for.</li>
          <li><b>You pay only when you choose to download a document.</b> Pressing Download on a locked document sends an M-Pesa prompt to the number you type; nothing is charged until you enter your M-Pesa PIN on your own phone.</li>
          <li>Payments go to Doravo's M-Pesa till or paybill. Doravo never asks for and never sees your M-Pesa PIN.</li>
          <li>Once paid, the document is yours to edit and download in PDF, Word and Excel as many times as you need.</li>
          {r.lessonPlanMinBuy > 1 && <li>Lesson plans are sold in sets of {r.lessonPlanMinBuy}. Plans of a set that you have not made yet unlock automatically when you make them.</li>}
          {r.recordNeedsPaidScheme && <li>A record of work can only be made from a scheme of work you have paid for.</li>}
          {r.recordMinLessons > 0 && <li>A record of work must contain at least {r.recordMinLessons} lessons.</li>}
        </ul>

        <h3>5. If you pay and the document does not unlock</h3>
        <ul>
          <li>Doravo checks every payment directly with Safaricom. If M-Pesa confirms your payment, the document unlocks, even if the confirmation reaches us late.</li>
          <li>If money left your M-Pesa and the document is still locked, press <b>“I paid, it is still locked”</b> on the document and type the M-Pesa code from the SMS. We check it and either unlock the document or refund you in full, usually within two working days.</li>
          <li>If you pay twice for the same document, a lesson plan payment becomes a prepaid lesson plan; any other double payment is refunded in full.</li>
          <li>Refunds are sent to the M-Pesa number that paid. Your rights under the Consumer Protection Act, 2012 are not affected.</li>
        </ul>

        <h3>6. What you may do with your documents</h3>
        <ul>
          <li>Use paid documents for your own teaching and give them to your school's administration, heads of department, curriculum support officers and TSC as part of your professional records.</li>
          <li>You may not sell, publish, upload to file-sharing groups or websites, or otherwise distribute the documents or the service's output as a product, and you may not share your account so that others avoid paying.</li>
          <li>The KICD curriculum designs belong to KICD. The software, layout and generated wording of Teacher Docs belong to Doravo.</li>
        </ul>

        <h3>7. Things you must not do</h3>
        <ul>
          <li>Use robots, scripts or scraping to access the service, or overload it.</li>
          <li>Try to get documents without paying, or give a false M-Pesa code.</li>
          <li>Type unlawful, hateful or misleading content into your documents, or use another person's name, phone number or TSC number.</li>
          <li>Try to break into accounts or into the service.</li>
        </ul>

        <h3>8. Suspension and closing your account</h3>
        <ul>
          <li>We may suspend an account that breaks this policy. We will tell you why and you can contact us about it.</li>
          <li>You can delete your account at any time under <b>Account → Your data</b>.</li>
        </ul>

        <h3>9. Responsibility</h3>
        <p>As far as Kenyan law allows, Doravo is not responsible for losses that come from using a document without checking it, and our total responsibility for a document is limited to the amount you paid for it. Nothing in this policy removes rights you have under Kenyan law.</p>

        <h3>10. Changes and law</h3>
        <p>We may update this policy. The date at the top shows the current version; for important changes we will ask you to accept the new version. This policy is governed by the laws of Kenya and disputes go to the courts of Kenya.</p>

        <h3>11. Contact</h3>
        <Contact meta={meta} />
      </div>
    </Panel>
  );
}

export function PrivacyPolicy({ meta }) {
  return (
    <Panel title="Data Collection and Protection Policy" Icon={ShieldCheck} desc={`Doravo Teacher Docs · effective ${POLICY_DATE}`}>
      <div className="td-policy">
        <p>This policy explains what personal data Doravo collects when you use Doravo Teacher Docs, why, how we protect it and the rights you have under the <b>Kenya Data Protection Act, 2019</b>. Doravo is the data controller for Teacher Docs.</p>

        <h3>1. What we collect</h3>
        <table className="td-policy-table">
          <thead><tr><th>Data</th><th>Why we need it</th></tr></thead>
          <tbody>
            <tr><td>Name, phone number, school name, level, and (if you give them) email and TSC number</td><td>To create your account, sign you in, and print your name and school on your documents.</td></tr>
            <tr><td>Your password</td><td>To protect your account. We store only a scrambled form (a bcrypt hash); nobody at Doravo can read your password.</td></tr>
            <tr><td>The documents you make and what you type in them</td><td>To generate, save, show and export your documents.</td></tr>
            <tr><td>Payments: the M-Pesa number that paid, amount, M-Pesa code, date and status</td><td>To unlock what you paid for, handle refunds and keep the business records the law requires. We never see your M-Pesa PIN or balance.</td></tr>
            <tr><td>Sign-in times, failed sign-in attempts and the internet (IP) address of requests</td><td>To keep accounts safe (for example locking an account after many wrong passwords), stop abuse and fix problems.</td></tr>
            <tr><td>A sign-in key saved in your browser</td><td>To keep you signed in on your device. It is removed when you sign out.</td></tr>
          </tbody>
        </table>
        <p>We do not use advertising trackers, we do not sell your data and we do not use it for marketing by other companies.</p>

        <h3>2. Legal basis</h3>
        <ul>
          <li><b>Contract:</b> to provide the account, documents and downloads you ask for.</li>
          <li><b>Legal obligation:</b> to keep payment records required by Kenyan tax law.</li>
          <li><b>Legitimate interest:</b> to keep the service secure and prevent fraud.</li>
          <li><b>Consent:</b> you accept this policy when you create your account; we record the date and the version you accepted.</li>
        </ul>

        <h3>3. Who we share it with</h3>
        <ul>
          <li><b>Safaricom (M-Pesa):</b> your phone number and the amount, to send the payment prompt and confirm the payment.</li>
          <li><b>Our hosting providers</b> (the companies that run our servers, website and database), only so the service can work. They process the data on our instructions and may store it on servers outside Kenya; we only use providers with strong security and contractual protection, as the Act requires for transfers out of Kenya.</li>
          <li><b>Authorities</b>, only when Kenyan law requires it.</li>
          <li>Doravo Finance staff can see account and payment details to help you, confirm payments and give refunds.</li>
        </ul>

        <h3>4. How long we keep it</h3>
        <ul>
          <li>Your account and documents: until you delete them or your account.</li>
          <li>Payment records: at least five years, as required by Kenyan tax law. When you delete your account they are kept with your phone number hidden.</li>
          <li>Security records: only as long as needed for security and to settle disputes.</li>
        </ul>

        <h3>5. How we protect it</h3>
        <ul>
          <li>All traffic is encrypted (HTTPS). Passwords are stored only as hashes.</li>
          <li>Access is limited to Doravo staff who need it, and staff actions on accounts and payments are recorded.</li>
          <li>Repeated wrong passwords lock the account for a while; requests are rate limited.</li>
          <li>If a data breach puts your data at risk, we will tell the Office of the Data Protection Commissioner within 72 hours and tell you without delay, as the Act requires.</li>
        </ul>

        <h3>6. Your rights</h3>
        <p>Under the Data Protection Act, 2019 you have the right to:</p>
        <ul>
          <li><b>be informed</b> about how your data is used (this policy);</li>
          <li><b>access</b> your data: <b>Account → Your data → Download my data</b> gives you a copy of your profile, documents and payments;</li>
          <li><b>correct</b> wrong data: edit your details under Account, or contact us;</li>
          <li><b>delete</b> your data: <b>Account → Your data → Delete my account</b> removes your documents and personal details (payment records are kept as explained above);</li>
          <li><b>object</b> to or restrict processing, and <b>move</b> your data to another service (the download is a standard JSON file).</li>
        </ul>
        <p>To use any right, use the buttons above or contact us. If you are not happy with our answer you can complain to the <b>Office of the Data Protection Commissioner (ODPC)</b>, www.odpc.go.ke.</p>

        <h3>7. Children</h3>
        <p>Teacher Docs is for adults (18+). Do not type learners' personal details (names, assessment numbers) into documents unless your school allows it and it is necessary.</p>

        <h3>8. Changes</h3>
        <p>We will update the date above when this policy changes and ask you to accept important changes.</p>

        <h3>9. Contact</h3>
        <Contact meta={meta} />
      </div>
    </Panel>
  );
}

export const POLICY_CSS = `
.td-policy { display: grid; gap: 8px; line-height: 1.6; font-size: 14.5px; }
.td-policy h3 { margin: 14px 0 2px; font-size: 15.5px; }
.td-policy ul { margin: 0; padding-left: 20px; display: grid; gap: 4px; }
.td-policy a { color: #1f6f43; font-weight: 600; }
.td-policy-table { width: 100%; border-collapse: collapse; font-size: 13.5px; }
.td-policy-table th, .td-policy-table td { border: 1px solid var(--border); padding: 7px 9px; text-align: left; vertical-align: top; }
.td-policy-table th { background: var(--surface-2, rgba(0,0,0,.03)); }
`;
