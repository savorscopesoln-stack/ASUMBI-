import { SITE } from "./site.js";

export const SITE_URL = SITE.url.replace(/\/$/, "");
export const LOGO = `${SITE_URL}/assets/doravo-core-lockup.png`;
export const OG_IMAGE = `${SITE_URL}/assets/og-image.png`;

/* ---------------- content (every item is a real module) ---------------- */
export const PROOF = ["Asumbi TTC", "Eregi TTC", "Kwale TTC"];
export const PROOF_LINE = "Doravo Core has been tried at Asumbi TTC, Eregi TTC and Kwale TTC, and it worked successfully.";
export const DEFINITION =
  "Doravo Core is a cloud-based school management and e-examination platform made by Doravo. It brings admissions, student and teacher records, timed online exams, attendance, fees and wallets, meals, gate and leave-out control, and parent and staff notifications into one branded workspace for each school.";

export const FACTS = [
  ["Product", "Doravo Core, by Doravo"],
  ["Category", "School management system with online exams (e-assessments)"],
  ["Delivery", "Web application, used from any modern browser"],
  ["Built for", "Principals, registrars, teachers, examinations officers, bursars, ICT administrators and students"],
  ["Branding", "Your logo, colours and report cards across login, portals and printouts"],
  ["Get a demo", `WhatsApp ${SITE.whatsappDisplay} or ${SITE.email}`],
];

export const MODULES = [
  { title: "Academics", copy: "Teaching, assessment and learning in one place.", items: ["Students", "Teachers", "E-Assessments", "Practicum", "LMS", "Graduation", "Reports"] },
  { title: "Administration", copy: "The daily running of the school, without paper registers.", items: ["Registration", "Users", "Attendance reports", "Leave-out", "Profile change requests", "Password reset", "School settings"] },
  { title: "Boarding & campus life", copy: "Movement, meals and student leadership, recorded and traceable.", items: ["Gate", "Kitchen", "Meals", "Student council"] },
  { title: "Money & communication", copy: "Know who has paid and make sure notices arrive.", items: ["Wallet", "Notifications", "Notification settings", "Portal pages"] },
];

export const SPOT_STEPS = [
  ["Set the assessment", "Teachers build the questions and schedule the assessment from their own portal."],
  ["Students sit it on one device", "Each exam token locks to the first device that opens it. The exam is timed and answers are saved as students work."],
  ["Evidence is kept for markers", "Camera photos taken during the exam, and screen captures where the student shares their screen, are available to markers."],
  ["Marking is shared out and tracked", "Responses are allocated across teachers with live progress. Optional AI-assisted suggestions can be accepted or changed by the teacher."],
  ["Results flow to the record", "Marks are tied back to each student's record and carry through to report cards."],
];

export const ROLES = [
  ["School administrators", "Run students, staff and daily operations from one workspace instead of stitched-together spreadsheets."],
  ["Teachers", "Classes, attendance, assessments and marking in one portal, branded to your school."],
  ["Examinations officers", "Schedule assessments and main examinations and follow marking progress as it happens."],
  ["Finance staff", "Track fees, payments and wallet balances against your school's own fee structure."],
  ["Students", "Sit assessments, see results and reach everyday school services from a single portal."],
];

export const TRUST = [
  ["Role-based access", "Administrators, teachers, students and parents each see only the portal built for them."],
  ["Fingerprint or face sign-in", "Passkey sign-in is supported on devices that offer it, alongside the usual password."],
  ["One device per exam", "An exam token binds to the first device that opens it, so a second device cannot take the same sitting."],
  ["A workspace per school", "Each school has its own workspace, so one school's login has no reach into another's records."],
];

export const HOW = [
  ["Message us on WhatsApp", "Tell us about your school and what you want to manage."],
  ["See a live demo", "We walk you through assessments, attendance, fees and the portals your team will use."],
  ["Go live with your branding", "We set up your school with your logo and colours and help your staff get started."],
];

/* Answer-first FAQ: each answer opens with a direct, self-contained sentence. */
export const FAQS = [
  ["What is Doravo Core?", DEFINITION],
  ["What is a school management system?", "A school management system is software that keeps a school's student records, staff, timetables, attendance, assessments, fees and communication in one place instead of separate spreadsheets and paper files. Doravo Core is one, with online exams built in."],
  ["Can Doravo Core run online exams?", "Yes. Teachers create and schedule assessments, students sit timed e-exams on a single device per exam token, and markers receive camera and screen evidence. Marking is shared across teachers and results are tied back to each student's record."],
  ["How does Doravo Core handle school fees?", "Billing, payments and balances are tracked against your school's own fee structure and terms, with student wallets and a statement per student. Invoices can be downloaded and receipts are issued once a payment is confirmed."],
  ["Does it support boarding schools?", "Yes. It includes leave-out requests and approvals, gate and visitor logs, kitchen and meal cards, so movement and meals are recorded alongside academic data."],
  ["Who can use Doravo Core?", "Administrators, teachers, examinations officers, finance staff and students each get a portal built for their role, and they only see what that role allows."],
  ["Can each school keep its own branding?", "Yes. Your logo, colours and report cards appear across your login screen, portals and printed documents. School groups get a dedicated workspace per campus."],
  ["How secure is Doravo Core?", "Access is role-based, passkey sign-in (fingerprint or face) is supported on compatible devices, each school has its own workspace, and an exam token works on one device only. We do not claim certifications we have not earned; ask about hosting and data handling in your demo."],
  ["How do I request a demo?", `Message Doravo on WhatsApp at ${SITE.whatsappDisplay} or email ${SITE.email}. We will arrange a walkthrough for your school.`],
  ["Has Doravo Core been used in real schools?", PROOF_LINE + " Ask us for a conversation with them during your demo."],
  ["Who makes Doravo Core?", "Doravo Core is built and operated by Doravo, which describes its mission as Moving Education Forward."],
];

/* ---------------- SEO + AEO ---------------- */
export const TITLE = "School Management System & Online Exams in Kenya | Doravo Core";
export const DESC =
  "Doravo Core is a school management system with built-in e-exams: students, teachers, attendance, fees and wallets, boarding operations and notifications in one branded platform. Request a demo.";


export const buildJsonLd = () => ({
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization", "@id": `${SITE_URL}/#org`, name: "Doravo", alternateName: ["Doravo Core", "DoravoCore"],
      slogan: "Moving Education Forward", knowsAbout: ["school management", "online examinations", "e-assessments"], url: `${SITE_URL}/`,
      logo: { "@type": "ImageObject", url: LOGO }, email: SITE.email, telephone: `+${SITE.whatsapp}`,
      contactPoint: { "@type": "ContactPoint", contactType: "sales", telephone: `+${SITE.whatsapp}`, email: SITE.email, availableLanguage: ["English", "Swahili"] },
    },
    { "@type": "WebSite", "@id": `${SITE_URL}/#website`, name: "Doravo Core", url: `${SITE_URL}/`, inLanguage: "en", publisher: { "@id": `${SITE_URL}/#org` } },
    {
      "@type": "WebPage", "@id": `${SITE_URL}/#webpage`, url: `${SITE_URL}/`, name: TITLE, description: DESC, inLanguage: "en",
      abstract: PROOF_LINE, isPartOf: { "@id": `${SITE_URL}/#website` }, about: { "@id": `${SITE_URL}/#app` }, primaryImageOfPage: { "@type": "ImageObject", url: LOGO },
      speakable: { "@type": "SpeakableSpecification", cssSelector: ["#answer-title", "#answer-def"] },
    },
    {
      "@type": "SoftwareApplication", "@id": `${SITE_URL}/#app`, name: "Doravo Core", alternateName: "DoravoCore",
      applicationCategory: "EducationApplication", applicationSubCategory: "School management system", operatingSystem: "Web",
      description: DEFINITION, url: `${SITE_URL}/`, publisher: { "@id": `${SITE_URL}/#org` },
      audience: { "@type": "EducationalAudience", educationalRole: ["administrator", "teacher", "student"] },
      featureList: MODULES.flatMap((m) => m.items),
    },
    {
      "@type": "ItemList", name: "Doravo Core modules",
      itemListElement: MODULES.flatMap((m) => m.items).map((name, i) => ({ "@type": "ListItem", position: i + 1, name })),
    },
    {
      "@type": "HowTo", name: "How to get started with Doravo Core",
      step: HOW.map(([name, text], i) => ({ "@type": "HowToStep", position: i + 1, name, text })),
    },
    {
      "@type": "FAQPage",
      mainEntity: FAQS.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
    },
  ],
});

