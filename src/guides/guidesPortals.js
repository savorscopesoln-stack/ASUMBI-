/* =========================================================================
   GUIDES FOR THE PORTALS OUTSIDE THE SCHOOL MENU (update 50)

   Doravo Teacher Docs (/schemes), the contributors' studio (/contribute), Live Classes for the
   public (/learn) and Doravo Finance (/finance) have no school sidebar and no NavBar Guides
   button, so their guides live here and open from each portal's own Guides button
   (guides/PortalGuides.jsx). The player is the same one (guides/GuideOverlay.jsx).

   Same step format as guides.js, with one difference: a { go } step can carry its own
   title, body and `to` (a button in the portal's own top bar), because there is no menu to
   point at. "Take me there" still opens the page directly.
   Checked by scripts/test-portal-guides.mjs (labels must exist in the portal's source).
========================================================================= */

const DOCS_MY = { go: "/schemes/my", to: { guide: "td-my" }, title: "Open My documents", body: "Press My documents at the top. Sign in first if you have not (Sign in, top right)." };
const DOCS_HOME = { go: "/schemes", to: { css: ".td-brand" }, title: "Open Teacher Docs", body: "The Teacher Docs home page at doravocore.co.ke/schemes." };
const CONTRIB = { go: "/contribute", title: "Open the contributor studio", body: "doravocore.co.ke/contribute. Sign in with the email and password you registered with." };
const LEARN_FIND = { go: "/learn", to: { guide: "lp-find" }, title: "Open Find a class", body: "Press Find a class at the top." };
const LEARN_MY = { go: "/learn/my", to: { guide: "lp-my" }, title: "Open My classes", body: "Press My classes at the top. Sign in first if you have not." };
const FIN = { go: "/finance", title: "Open Finance", body: "The Doravo Finance desk." };

export const PORTAL_GUIDES = [
  /* ------------------------------------------------------------- Teacher Docs (/schemes) */
  { id: "docs-account", portal: "docs", cat: "Getting started", icon: "UserRound",
    title: "Create your Teacher Docs account", summary: "Sign up with your phone number and school name. Your school name is printed on every document.",
    steps: [
      DOCS_HOME,
      { to: { guide: "td-signin" }, act: "click", safe: true, title: "Log in", body: "Press Log in at the top right. The log-in form opens first." },
      { to: { guide: "td-new-account" }, act: "click", safe: true, title: "Create an account", body: "No account yet? Press Create an account under the log-in form. It takes a minute." },
      { to: { field: "Your full name" }, act: "type", example: "Jane Achieng Otieno", title: "Your name", body: "Your full name as it should appear on your documents." },
      { to: { field: "Phone number" }, act: "type", example: "0712 345 678", title: "Your phone number", body: "You sign in with this number, and the M-Pesa prompt goes to it when you download." },
      { to: { field: "Password" }, act: "look", title: "A password", body: "At least 8 characters with letters and numbers. A warning shows if Caps Lock is on." },
      { to: { field: "School name" }, act: "type", example: "Kisumu Day Secondary School", title: "School name", body: "Printed at the top of your schemes, records and lesson plans. You can change it later under Account." },
      { to: { field: "I teach in" }, act: "look", title: "Level", body: "Where you teach (for example Junior School, Senior School, Primary or a teachers' college). New documents start at this level; you can pick another level for any document." },
      { to: { field: "Referral code (optional)" }, act: "type", example: "REF-T12", title: "Referral code (optional)", body: "If a friend or partner gave you a referral code, paste it here. It is remembered for 30 days, so you can also sign up later and it still counts." },
      { to: { text: "I accept the" }, act: "look", title: "The policies", body: "Tick to accept the Usage Policy and the Data Collection and Protection Policy." },
      { to: { button: "Create account" }, act: "click", final: true, title: "Create the account", body: "Press Create account. You go straight to My documents." },
    ] },

  { id: "docs-login", portal: "docs", cat: "Getting started", icon: "LogIn",
    title: "Log in to Teacher Docs", summary: "Log in with the phone number and password of your account.",
    steps: [
      DOCS_HOME,
      { to: { guide: "td-signin" }, act: "click", safe: true, title: "Log in", body: "Press Log in at the top right. On a phone the button keeps its name too." },
      { to: { field: "Phone number" }, act: "type", example: "0712 345 678", title: "Your phone number", body: "The phone number of your Teacher Docs account." },
      { to: { field: "Password" }, act: "look", title: "Your password", body: "A warning shows if Caps Lock is on. Forgot it? Press Forgot your password? under the form: a code comes to your phone." },
      { to: { button: "Log in" }, act: "look", final: true, title: "Log in", body: "Press Log in. You go straight to My documents. No account yet? Press Create an account below." },
    ] },

  { id: "docs-scheme", portal: "docs", cat: "Schemes of work", icon: "ClipboardList",
    title: "Generate a scheme of work", summary: "One thing at a time: school, level, subject, class, term, then tick sub strands until the term is full.",
    steps: [
      DOCS_MY,
      { to: { tab: "New scheme of work" }, act: "click", safe: true, title: "New scheme of work", body: "Press New scheme of work. The builder asks one thing at a time — at most three fields per screen — and Continue stays greyed until you answer." },
      { to: [{ text: "unfinished draft" }], act: "look", title: "An unfinished draft?", body: "If you left a scheme half-finished on this device, a line at the top offers it back: press Resume draft to carry on where you stopped, or Discard to start fresh. The draft is kept on this device only, and nothing reaches My documents until you save." },
      { to: { field: "School name" }, act: "type", example: "Kisumu Day Secondary School", title: "Your school name", body: "Printed at the top of the scheme. It starts as your account school name; change it for this document if it differs. Press Continue after each screen. On this device, the level, subject, class, term and year from the last document you generated are remembered and filled in next time." },
      { to: { field: "Level" }, act: "look", title: "Level", body: "Junior School, Senior School, Primary, DTE and the other levels. The level decides the format (CBE, DTE and others) and the words on the document." },
      { to: { field: ["Learning area", "Unit of competency", "Subject"] }, act: "type", example: "Mathematics", title: "Learning area", body: "The learning area as it should appear on the document. It fills itself when you choose a curriculum design." },
      { to: { field: ["Grade", "Class", "Form"] }, act: "type", example: "Grade 7 East", title: "Class", body: "Your class, as it should appear on the document, for example Grade 7 East." },
      { to: { field: "Term" }, act: "look", title: "Term and year", body: "The term sets the number of weeks below. Teacher training colleges have Term 1 to Term 9. Change the year if you are planning ahead." },
      { to: { field: ["Weeks in term", "Weeks in"] }, act: "look", title: "Weeks and lessons per week", body: "Weeks in the term, lessons (or hours) per week and the week you start. Fill these first: they decide how much the term holds." },
      { to: { heading: "Breaks and interruptions (optional)" }, act: "look", title: "Half-term and other breaks", body: "Optional. Press Add another break to mark half-term or another interruption by lesson numbers, dates or both. The interrupted lessons are shown as a break in the scheme." },
      { to: { guide: "term-capacity" }, act: "look", title: "What the term holds", body: "For example: Term 1 holds 36 lessons. The sub strands you tick next must add up to exactly this, no fewer and no more." },
      { to: { tab: ["KICD curriculum design", "Type my topics"] }, act: "look", title: "What to teach", body: "KICD curriculum design fills everything from the official design. Type my topics is for levels without a design in the library; Blank gives an empty numbered table." },
      { to: { field: "Curriculum design" }, act: "choose", title: "The curriculum design", body: "Choose the design for your grade and learning area. Your own grade is listed first; Senior School designs are grouped by pathway." },
      { to: { field: "Course book the class uses (KICD-approved)" }, act: "look", title: "Course book", body: "Optional. Only books on the KICD approved list are offered. The book is cited in the resources with its Teacher's Guide. Page numbers are never added." },
      { to: { guide: "term-tally" }, act: "look", title: "Sub strands for this term", body: "Tick the sub strands in teaching order. The total adds up as you tick and also shows at the top. A sub strand that does not fit is refused; press Add it with the lessons left, or untick another. When the term is full you are told." },
      { to: { guide: "term-fill" }, act: "look", title: "Fill the term in order", body: "Ticks the sub strands in teaching order until the term is full. Change the number of lessons next to one if yours differs; it cannot go past the term." },
      { to: { button: "Preview free" }, act: "click", safe: true, title: "Preview free", body: "Press Preview free at the top (or on the final review screen). It opens when the lessons fill the term exactly, or when you tick Use the lessons left for revision. Nothing is saved and nothing is charged." },
      { to: { text: "Start the outcomes with" }, act: "look", title: "The outcome opener", body: "Leave it ticked and every lesson's outcomes start with \"By the end of the lesson, the learner should be able to:\". Untick it for a plain list." },
      { to: { button: "Save to my documents" }, act: "click", final: true, title: "Save it", body: "Press Save to my documents. Saving is free; you pay only when you download." },
    ] },

  { id: "docs-own-topics", portal: "docs", cat: "Schemes of work", icon: "PenLine",
    title: "A scheme from your own topics, or a blank one", summary: "For levels without a KICD design in the library: type your topics, or get an empty numbered table.",
    steps: [
      DOCS_MY,
      { to: { tab: "New scheme of work" }, act: "click", safe: true, title: "New scheme of work", body: "Press New scheme of work and answer one screen at a time: school, level, learning area, class and term." },
      { to: { tab: "Type my topics" }, act: "click", safe: true, title: "Type my topics", body: "On the What to teach screen, press Type my topics." },
      { to: { field: "Your topics (one line each)" }, act: "look", title: "Your topics", body: "One line each: ## for a strand, - for a sub strand with its number of lessons in brackets, * for an outcome, + for a learning experience and ? for a key inquiry question." },
      { to: { tab: "Blank (I fill it)" }, act: "look", title: "Or a blank table", body: "Blank gives the table with the weeks and lessons numbered; you type the rest after unlocking." },
      { to: { button: "Preview free" }, act: "look", final: true, title: "Preview and save", body: "Press Preview free, check it, then Save to my documents." },
    ] },

  { id: "docs-plan", portal: "docs", cat: "Lesson plans", icon: "NotebookPen",
    title: "Generate a lesson plan", summary: "A complete lesson plan from a sub strand of the KICD design, or from a topic you type.",
    steps: [
      DOCS_MY,
      { to: { tab: "New lesson plan" }, act: "click", safe: true, title: "New lesson plan", body: "Press New lesson plan. Already have a scheme here? Open it and press Plan on any lesson instead: the plan is filled from that row." },
      { to: [{ text: "unfinished draft" }], act: "look", title: "An unfinished draft?", body: "If you left a lesson plan half-finished on this device, a line at the top offers it back: press Resume draft to carry on where you stopped, or Discard to start fresh. Lesson plan drafts are kept separately from scheme drafts." },
      { to: { field: "School name" }, act: "type", example: "Kisumu Day Secondary School", title: "Your school name", body: "One screen at a time: school first, then level, learning area, class and term. Continue stays greyed until each screen is answered. The level, subject, class, term and year from your last generated document are remembered on this device and filled in." },
      { to: { field: ["Learning area", "Unit of competency", "Subject"] }, act: "look", title: "Level, learning area and class", body: "The level, learning area, class, term and year printed on the plan." },
      { to: { field: "Curriculum design (optional)" }, act: "choose", title: "Curriculum design", body: "Choose the design to fill the outcomes, inquiry question and experiences from it. Choose None to type your own topic." },
      { to: { field: ["Sub strand", "Session title", "Topic / sub strand", "Topic"] }, act: "choose", title: "Sub strand or topic", body: "The sub strand the lesson is about (or type the topic if you chose no design)." },
      { to: { field: "Course book the class uses (KICD-approved)" }, act: "look", title: "Course book", body: "Optional: a KICD-approved course book cited in the resources. No page numbers are added." },
      { to: { button: ["Preview the plan", "Generate the lesson plan"] }, act: "click", final: true, title: "Generate it", body: "Press Preview the plan at the top (or on the final review screen). It opens as a free preview; you pay only when you download." },
    ] },

  { id: "docs-draft", portal: "docs", cat: "Schemes of work", icon: "FileText",
    title: "Resume an unfinished scheme or lesson plan", summary: "Leave halfway and come back: your draft is kept on this device, and your last basics fill themselves.",
    steps: [
      DOCS_MY,
      { to: { tab: "New scheme of work" }, act: "click", safe: true, title: "New scheme of work", body: "Press New scheme of work (a lesson plan draft is offered the same way from New lesson plan). The builder asks one thing at a time." },
      { to: [{ text: "unfinished draft" }], act: "look", title: "The draft is offered back", body: "You have an unfinished draft from ... shows when the draft was kept. As you type, the builder keeps your answers on this device, so closing the tab or refreshing loses nothing." },
      { to: { button: "Resume draft" }, act: "look", title: "Resume it", body: "Press Resume draft: you return to the same screen with your answers filled in, ready to carry on. Press Discard instead to clear the saved draft on this device and start fresh." },
      { to: { field: "School name" }, act: "look", title: "Your basics are remembered", body: "School name, level, subject, class, term and year from the last document you generated fill themselves next time, on this device. Change any of them here, and the next generation remembers the new ones." },
      { to: { button: "Discard" }, act: "look", final: true, title: "Discarding, and where drafts live", body: "Discard throws away only the kept draft on this device. Nothing reaches My documents until you save a document there, and a draft from another phone or browser is not offered here." },
    ] },

  { id: "docs-from-scheme", portal: "docs", cat: "Lesson plans", icon: "BookOpen",
    title: "Lesson plans and the record of work from a scheme", summary: "Press Plan on any lesson of your scheme, or make the record of work in one click.",
    steps: [
      DOCS_MY,
      { to: { tab: "My documents" }, act: "click", safe: true, title: "My documents", body: "Your schemes, records of work and lesson plans, newest first." },
      { to: { css: ".td-doc-main" }, act: "click", safe: true, title: "Open a scheme", body: "Press a scheme of work to open it." },
      { to: [{ button: "Plan", hint: true }, { css: ".pd-row-actions button" }], act: "look", title: "Plan a lesson", body: "Press Plan on any lesson row: a lesson plan is made from that row, with the same outcomes, experiences and resources." },
      { to: { button: ["Make the record of work", "Make the"] }, act: "look", final: true, title: "Record of work", body: "Press Make the record of work: the weeks and lessons of your scheme, ready for you to fill in what was covered." },
    ] },

  { id: "docs-download", portal: "docs", cat: "Paying and downloading", icon: "Download",
    title: "Preview, pay with M-Pesa and download", summary: "Check the free preview, then pay only when you press PDF, Word or Excel.",
    steps: [
      DOCS_MY,
      { to: { css: ".td-doc-main" }, act: "click", safe: true, title: "Open a document", body: "Press a document in My documents." },
      { to: [{ css: ".td-preview-bar" }, { text: "Free preview." }], act: "look", title: "The free preview", body: "The first lessons show in full; locked cells open after payment. The preview cannot be printed, copied or screenshotted." },
      { to: { field: "School name on the document" }, act: "look", title: "Names on the document", body: "You can change the title, the school name and the teacher's name now, before paying. Press Save at the top." },
      { to: { text: "Start the outcomes with" }, act: "look", title: "The outcome opener", body: "Switch \"By the end of the lesson, …\" on or off for this document." },
      { to: { button: "PDF" }, act: "look", final: true, title: "Download", body: "Press PDF, Word or Excel. The M-Pesa prompt comes to your phone only now; enter your PIN and the download starts when M-Pesa confirms. Afterwards you can download again at any time." },
      { to: { button: "I paid, it is still locked", hint: true }, act: "look", title: "Paid but still locked?", body: "It usually unlocks by itself within a minute. If not, press I paid, it is still locked and type the M-Pesa code from the SMS." },
    ] },

  { id: "docs-edit", portal: "docs", cat: "Paying and downloading", icon: "PenLine",
    title: "Edit an unlocked document", summary: "Change any cell of a scheme, record or plan after it is unlocked, then save.",
    steps: [
      DOCS_MY,
      { to: { css: ".td-doc-main" }, act: "click", safe: true, title: "Open an unlocked document", body: "Unlocked documents have a green Unlocked badge." },
      { to: { field: "Title" }, act: "look", title: "Title and names", body: "The title, the school name and the teacher's name printed at the top." },
      { to: [{ css: ".pd-table" }, { css: "table" }], act: "look", title: "Edit the lessons", body: "Press any cell and type. In a lesson plan every part is a box you can change." },
      { to: { button: "Save" }, act: "click", final: true, title: "Save", body: "Press Save at the top before you download again." },
    ] },

  { id: "docs-payments", portal: "docs", cat: "Your account", icon: "Receipt",
    title: "Your payments and M-Pesa receipts", summary: "Every payment with its date, amount, status and M-Pesa receipt number.",
    steps: [
      DOCS_MY,
      { to: { tab: "Payments" }, act: "click", safe: true, title: "Payments", body: "Press Payments." },
      { to: [{ css: ".dc-table" }, { text: "No payments yet" }], act: "look", final: true, title: "Your payments", body: "Pending means the M-Pesa prompt was not answered yet. Refunded payments are marked. Keep the M-Pesa receipt for your records." },
    ] },

  { id: "docs-account-settings", portal: "docs", cat: "Your account", icon: "Settings",
    title: "Your details, password and data", summary: "Change the school name on your documents, your password, download your data or delete the account.",
    steps: [
      DOCS_MY,
      { to: { tab: "Account" }, act: "click", safe: true, title: "Account", body: "Press Account." },
      { to: { field: "School name (printed on documents)" }, act: "look", title: "My details", body: "Name, school name, level, email and TSC number. New documents use them. Your phone number is your sign-in; call Doravo to change it." },
      { to: { field: "Current password" }, act: "look", title: "Change password", body: "Type the current password and the new one." },
      { to: { button: "Download my data" }, act: "look", final: true, title: "Your data", body: "Download a copy of your data, or delete the account, under the Kenya Data Protection Act, 2019." },
    ] },

  /* ------------------------------------------------------------- contributors (/contribute) */
  { id: "docs-forgot", portal: "docs", cat: "Your account", icon: "KeyRound",
    title: "Forgot your Teacher Docs password", summary: "Get a code by SMS to the phone number of your account, then choose a new password.",
    steps: [
      DOCS_HOME,
      { to: { guide: "td-signin" }, act: "click", safe: true, title: "Log in", body: "Press Log in at the top right." },
      { to: { guide: "td-forgot" }, act: "click", safe: true, title: "Forgot your password?", body: "Press Forgot your password? under the log-in form." },
      { to: { field: "Phone number of your account" }, act: "look", final: true, title: "Your phone number",
        body: "Type the phone number you log in with and press Send code. Type the 6-digit code from the SMS and your new password (at least 8 characters with letters and numbers). The code works for 10 minutes." },
    ] },

  { id: "contrib-forgot", portal: "contribute", cat: "Getting started", icon: "KeyRound",
    title: "Forgot your contributor password", summary: "Get a code by SMS to your M-Pesa number (or by email), then choose a new password.",
    steps: [
      CONTRIB,
      { to: { button: "I already have an account" }, act: "click", safe: true, title: "Sign in", body: "Press I already have an account to open the sign-in form." },
      { to: { guide: "mkt-forgot" }, act: "click", safe: true, title: "Forgot your password?", body: "Press Forgot your password? under the sign-in form." },
      { to: { field: "Email you sign in with" }, act: "look", final: true, title: "Your email",
        body: "Type the email you sign in with and press Send code. The code goes by SMS to the M-Pesa number on your account, or by email when there is no number. Then type the code and your new password." },
    ] },

  { id: "contrib-join", portal: "contribute", cat: "Getting started", icon: "UserRound",
    title: "Become a Doravo contributor", summary: "Sign up with your TSC number and ID. Doravo checks them before you can sell.",
    steps: [
      CONTRIB,
      { to: { field: "Full name (as on your ID)" }, act: "type", example: "Jane Achieng Otieno", title: "Your name", body: "Your full name exactly as on your ID; Doravo checks it." },
      { to: { field: "Name schools will see" }, act: "type", example: "Mrs. J. Otieno", title: "The name schools see", body: "Shown on your papers in the marketplace." },
      { to: { field: "TSC number" }, act: "look", title: "TSC and ID numbers", body: "Doravo verifies every contributor with the TSC number and national ID before their papers go on sale." },
      { to: { field: "M-Pesa number for your earnings" }, act: "type", example: "0712 345 678", title: "M-Pesa for payouts", body: "Your earnings are sent here every month, once they are above the minimum." },
      { to: { field: "Subjects you teach" }, act: "type", example: "Mathematics, Physics", title: "Subjects", body: "Separate them with commas." },
      { to: { text: "I confirm my papers are my own work" }, act: "look", title: "The terms", body: "Your own papers only (no KNEC, KICD or publisher material), Doravo's 30% commission, the hold period and monthly payouts." },
      { to: { button: "Create my contributor account" }, act: "look", final: true, title: "Send it", body: "Send the form. Doravo tells you when your account is verified." },
    ] },

  { id: "contrib-paper", portal: "contribute", cat: "Selling papers", icon: "FileText",
    title: "Write a paper and submit it for review", summary: "Write or import a paper with its marking scheme, set the price and send it to Doravo.",
    steps: [
      CONTRIB,
      { to: { tab: "Papers" }, act: "click", safe: true, title: "Papers", body: "Press Papers." },
      { to: { button: "New item" }, act: "click", safe: true, title: "New item", body: "Press New item. To change one you made, press Open next to it." },
      { to: { field: "Title" }, act: "type", example: "Grade 9 Integrated Science End-Term 1 Exam with marking scheme", title: "Title and details", body: "Title, kind (exam, assignment, question set), curriculum, class, subject, term and year help schools find it." },
      { to: [{ button: "Import from Word" }, { heading: "3. Questions and marking scheme" }], act: "look", title: "Questions and marking scheme", body: "Type each question with its marks and marking guide, or import a Word file laid out as Q1. … / A) … / Answer: … / Marking guide: …" },
      { to: { field: ["Price (KSh", "Price"] }, act: "look", title: "Price", body: "Your price, within Doravo's minimum and maximum. You receive 70% of each sale." },
      { to: { button: "Save draft" }, act: "look", title: "Save a draft", body: "Save as often as you like. Drafts are only visible to you." },
      { to: { button: "Submit for review" }, act: "look", final: true, title: "Submit for review", body: "Doravo checks every item before schools can buy it. You get a notice when it is approved or returned with comments." },
    ] },

  { id: "contrib-earnings", portal: "contribute", cat: "Selling papers", icon: "Wallet",
    title: "Your sales, payouts and profile", summary: "See what sold, what is payable and when Doravo pays you by M-Pesa.",
    steps: [
      CONTRIB,
      { to: { tab: "Earnings" }, act: "click", safe: true, title: "Earnings", body: "Press Earnings: every sale, what is held, what is payable and your payouts." },
      { to: { heading: "Payouts", hint: true }, act: "look", title: "Payouts", body: "Doravo Finance sends payouts by M-Pesa in the first week of each month." },
      { to: { tab: "Notices" }, act: "click", safe: true, title: "Notices", body: "Reviews, sales and payouts are announced here." },
      { to: { tab: "Profile" }, act: "click", safe: true, title: "Profile", body: "Your display name, subjects, M-Pesa number and password. Your TSC number, ID and full name are checked by Doravo; contact support to change them." },
      { to: { button: "Save profile" }, act: "look", final: true, title: "Save", body: "Press Save profile after changes." },
    ] },

  { id: "contrib-live", portal: "contribute", cat: "Live classes", icon: "Radio",
    title: "Sell live classes", summary: "Create a public classroom at your own price, schedule lessons and share the link.",
    steps: [
      CONTRIB,
      { to: { tab: "Live classes" }, act: "click", safe: true, title: "Live classes", body: "Press Live classes. You receive 80% of every payment." },
      { to: { button: "New classroom" }, act: "click", safe: true, title: "New classroom", body: "Press New classroom." },
      { to: { field: "Class title" }, act: "type", example: "KCSE Chemistry revision: organic chemistry", title: "Title and subject", body: "The class title, subject, level and curriculum learners search by." },
      { to: { field: ["Learners pay", "Price (KSh)"] }, act: "look", title: "Price and seats", body: "Free, per lesson or for the whole class, and how many seats." },
      { to: { field: "Date and time" }, act: "look", final: true, title: "Schedule and share", body: "Save the classroom, schedule lessons, then share the class link (Share tab) on WhatsApp or Facebook. Learners are notified before each lesson." },
    ] },

  /* ------------------------------------------------------------- Live Classes for the public (/learn) */
  { id: "learn-find", portal: "learn", cat: "Finding a class", icon: "Search",
    title: "Find a live class and enrol", summary: "Search by subject, level or teacher, try a lesson free or pay with M-Pesa.",
    pages: ["/learn/class/:id"],
    steps: [
      LEARN_FIND,
      { to: { field: "Search classes" }, act: "type", example: "Mathematics", title: "Search", body: "Search a subject, topic or teacher." },
      { to: { field: "Level" }, act: "look", title: "Filters", body: "Narrow the list by subject, level and price, and sort it." },
      { to: [{ css: ".lc-grid > *" }, { css: ".lc-grid" }], act: "look", title: "Open a class", body: "Press a class to see the teacher, the lessons, the price and what other learners say." },
      { to: [{ button: "Try free", hint: true }, { button: "Sign in or create an account to enrol" }], act: "look", title: "Try or enrol", body: "Some classes let you try a lesson free. You need a free account to enrol." },
      { to: [{ button: "Pay for this lesson", hint: true }, { field: "M-Pesa number" }], act: "look", final: true, title: "Pay with M-Pesa", body: "Type the M-Pesa number and approve the prompt on the phone. The class is added to My classes." },
    ] },

  { id: "learn-account", portal: "learn", cat: "Finding a class", icon: "UserRound",
    title: "Create a learner account", summary: "One account for all your classes. Parents can create one for their child.",
    steps: [
      LEARN_FIND,
      { to: { guide: "lp-signin" }, act: "click", safe: true, title: "Sign in", body: "Press Sign in at the top right." },
      { to: { tab: "Create an account" }, act: "click", safe: true, title: "Create an account", body: "Already have one? Press I have an account." },
      { to: { field: "Learner's full name" }, act: "type", example: "Brian Ouma", title: "The learner's name", body: "The name of the learner who will attend." },
      { to: { field: "Phone number" }, act: "type", example: "0712 345 678", title: "Phone number", body: "The sign-in, and where M-Pesa prompts can go." },
      { to: { button: "Create account" }, act: "click", final: true, title: "Create the account", body: "Press Create account." },
    ] },

  { id: "learn-forgot", portal: "learn", cat: "Finding a class", icon: "KeyRound",
    title: "Forgot your learner password", summary: "Get a code by SMS to the phone number you sign in with, then choose a new password.",
    steps: [
      LEARN_FIND,
      { to: { guide: "lp-signin" }, act: "click", safe: true, title: "Sign in", body: "Press Sign in at the top right." },
      { to: { tab: "I have an account" }, act: "click", safe: true, title: "I have an account", body: "Press I have an account." },
      { to: { guide: "lp-forgot" }, act: "click", safe: true, title: "Forgot your password?", body: "Press Forgot your password? under the Sign in button." },
      { to: { field: "Phone number you sign in with" }, act: "look", final: true, title: "Your phone number",
        body: "Type the phone number you sign in with and press Send code. Type the 6-digit code from the SMS and your new password. The code works for 10 minutes." },
    ] },

  { id: "learn-my", portal: "learn", cat: "Your classes", icon: "BookOpen",
    title: "Join your lessons and see notices", summary: "Your classes, lesson notices, payments and joining a live lesson.",
    pages: ["/learn/room/:id"],
    steps: [
      LEARN_MY,
      { to: { tab: "My classes" }, act: "click", safe: true, title: "My classes", body: "The classes you are enrolled in and their next lessons." },
      { to: { button: "Join now", hint: true }, act: "look", title: "Join a lesson", body: "Join now shows when a lesson is live. You can ask questions, answer polls and raise your hand. On a weak connection Data saver switches on by itself to save your bundles, and afterwards Recap reopens the board pages, chat and poll results of a finished lesson." },
      { to: { tab: "Notices" }, act: "click", safe: true, title: "Notices", body: "You are told here when a lesson is scheduled, moved, starts or is cancelled." },
      { to: { tab: "Payments" }, act: "click", safe: true, title: "Payments", body: "Every M-Pesa payment and its receipt." },
      { to: { tab: "Account" }, act: "look", final: true, title: "Account", body: "The learner's name, email, parent or guardian and level." },
    ] },

  /* ------------------------------------------------------------- Doravo Finance (/finance) */
  { id: "fin-credits", portal: "finance", cat: "Credits and billing", icon: "Coins",
    title: "Issue or reverse a school's credits", summary: "Choose the institution, check its wallet and issue or reverse credits with a reason.",
    steps: [
      FIN,
      { to: { field: "Search institutions" }, act: "type", example: "Asumbi", title: "Find the institution", body: "Search by name, then press the institution in the list on the left." },
      { to: { button: "Credits & billing" }, act: "click", safe: true, title: "Credits and billing", body: "Wallet, invoices, payments, receipts and the ledger." },
      { to: { tab: "Issue credits" }, act: "click", safe: true, title: "Issue credits", body: "The number of credits and the reason. They are added to the school's available credits at once and written to the ledger." },
      { to: { tab: "Reverse credits" }, act: "look", title: "Reverse credits", body: "Takes credits back (for example a mistake), with a reason." },
      { to: { tab: "Ledger" }, act: "look", final: true, title: "Ledger and audit log", body: "Every movement of credits, and every Finance action in the audit log. Who opens the Doravo link and every sign-in attempt are under Link clicks and logins on the left." },
    ] },

  // update 68: automatic billing for one school, and the price list for every school
  { id: "fin-billing-plan", portal: "finance", cat: "Credits and billing", icon: "Receipt",
    title: "A school's automatic billing plan", summary: "Plan, price, due date and grace days; the school pays in the app with M-Pesa.",
    steps: [
      FIN,
      { to: { css: ".fin-inst-list .fin-inst" }, act: "click", safe: true, title: "Choose the institution", body: "Press the institution on the left." },
      { to: { button: "Credits & billing" }, act: "click", safe: true, title: "Credits and billing", body: "Press Credits & billing." },
      { to: { tab: "Billing plan (automatic)" }, act: "click", safe: true, title: "Billing plan",
        body: "Five plans; per learner per year is the default. Set the price, the next due date, the grace and read-only days. Reminders go 7, 3 and 1 day before and on the day; then grace, read-only, and paused. Exams are never cut off." },
      { to: [{ heading: "What happened" }], act: "look", title: "What happened", body: "Every reminder, invoice, payment and pause for this school." },
      { to: [{ heading: "Price list for every school" }], act: "look", final: true, title: "Price list",
        body: "Exam credits, AI marking top-ups and SMS bundles every school can buy in Subscription & payments. Save after changing it." },
    ] },

  { id: "fin-invoices", portal: "finance", cat: "Credits and billing", icon: "FileText",
    title: "Invoices, payments and receipts", summary: "Invoice a school, verify its payment and send the receipt.",
    steps: [
      FIN,
      { to: { css: ".fin-inst-list .fin-inst" }, act: "click", safe: true, title: "Choose the institution", body: "Press the institution on the left." },
      { to: { tab: "Invoices" }, act: "click", safe: true, title: "Invoices", body: "Create an invoice, download it as PDF or Word, or void it." },
      { to: { tab: "Verify payment" }, act: "click", safe: true, title: "Verify payment", body: "Match the M-Pesa or bank payment to the invoice. The credits are released when it is verified." },
      { to: { tab: "Receipts" }, act: "look", final: true, title: "Receipts", body: "Every receipt, ready to download and send to the school." },
    ] },

  // update 71: Doravo wallets (one per school, Teacher Docs teacher and Live buyer); money never expires
  { id: "fin-wallets", portal: "finance", cat: "Credits and billing", icon: "Wallet",
    title: "Doravo wallets", summary: "Money paid in advance: balances, top ups to confirm, the minimum top up and refunds.",
    steps: [
      FIN,
      { to: { button: "Doravo wallets" }, act: "click", safe: true, title: "Doravo wallets", body: "Press Doravo wallets on the left. One wallet per school, per Teacher Docs teacher and per Live buyer." },
      { to: [{ heading: "Wallet settings" }], act: "look", title: "Wallet settings", body: "The smallest top up (KSh 100 to start with) and whether wallets are on." },
      { to: [{ field: "Doravo wallets" }, { button: "Open" }], act: "look", title: "Open a wallet",
        body: "Search, then press Open on a wallet to see its balance and every movement. Top ups not confirmed can be confirmed with the M-Pesa code." },
      { to: [{ button: "Send by M-Pesa" }, { heading: "Doravo wallets", hint: true }], act: "look", final: true, title: "Give money back",
        body: "Refunds go only through Finance. Send by M-Pesa takes the money out of the wallet and sends it from Doravo's paybill. Sent it another way? Record money sent back with the code." },
    ] },

  // update 72: every refund and creator payout sent with M-Pesa (phone, till or paybill)
  { id: "fin-payouts", portal: "finance", cat: "Credits and billing", icon: "Send",
    title: "Send refunds and payouts by M-Pesa", summary: "Send by M-Pesa from Doravo's paybill; the code is recorded by itself. Follow up in M-Pesa payouts.",
    steps: [
      FIN,
      { to: { button: "M-Pesa payouts" }, act: "click", safe: true, title: "M-Pesa payouts", body: "Press M-Pesa payouts on the left: every refund and payout sent, waiting or not sent." },
      { to: [{ field: "Status" }, { heading: "M-Pesa payouts", hint: true }], act: "look", title: "Find one", body: "Filter by status or kind. Follow up opens one to check it with M-Pesa or fix the number." },
      { to: [{ text: "Send by M-Pesa" }, { heading: "M-Pesa payouts", hint: true }], act: "look", final: true, title: "Send by M-Pesa",
        body: "On a refund or payout (Marketplace, Live Classes, Teacher Docs, sign-up or wallets) press Send by M-Pesa, choose phone, till or paybill, check the amount and type your password again. The M-Pesa code is recorded when Safaricom answers. If M-Pesa fails, type the code yourself." },
    ] },

  { id: "fin-access", portal: "finance", cat: "Access and licensing", icon: "KeyRound",
    title: "Modules, trial, institution type and page access", summary: "Switch a school's modules and plan, its trial and which pages its portals show.",
    steps: [
      FIN,
      { to: { css: ".fin-inst-list .fin-inst" }, act: "click", safe: true, title: "Choose the institution", body: "Press the institution on the left." },
      { to: { button: "Access & licensing" }, act: "click", safe: true, title: "Access and licensing", body: "Press Access & licensing." },
      { to: { tab: "Trial period" }, act: "click", safe: true, title: "Trial period", body: "Start, extend or end the trial." },
      { to: { tab: "Institution type" }, act: "click", safe: true, title: "Institution type", body: "Primary, junior, secondary, college or university: it decides the curriculum, grading and words used." },
      { to: { tab: "Modules & plan" }, act: "click", safe: true, title: "Modules and plan", body: "Switch modules on or off for the school, including the interactive guides." },
      { to: { tab: "Page access" }, act: "look", final: true, title: "Page access", body: "Switch off single pages of the teacher or student portal." },
    ] },

  { id: "fin-ai", portal: "finance", cat: "AI marking", icon: "LineChart",
    title: "AI marking wallet and analytics", summary: "A school's AI marking wallet, and cost, charges and margin across every institution.",
    steps: [
      FIN,
      { to: { button: "AI marking — all institutions" }, act: "click", safe: true, title: "All institutions", body: "Cost, charges and margin of AI marking across every school." },
      { to: { css: ".fin-inst-list .fin-inst" }, act: "click", safe: true, title: "One institution", body: "Press an institution on the left." },
      { to: { button: "AI marking" }, act: "click", safe: true, title: "AI marking", body: "Press AI marking." },
      { to: { tab: "AI marking wallet" }, act: "look", final: true, title: "Wallet and analytics", body: "The school's AI marking balance, top-ups and usage." },
    ] },

  // update 85: who opens the Doravo link, every sign-in, and the referral programme
  { id: "fin-link-audit", portal: "finance", cat: "Access and licensing", icon: "MousePointerClick",
    title: "Who opens the Doravo link and signs in", summary: "Opens, clicks, visitors, every sign-in attempt and the full audit log, with a CSV download.",
    steps: [
      FIN,
      { to: { button: "Link clicks" }, act: "click", safe: true, title: "Opens, presses and sign-ins", body: "Press Link clicks and logins on the left. It shows every open of the public pages, every press on a Doravo link and every sign-in attempt across Doravo." },
      { to: [{ text: "Link opens" }], act: "look", title: "The numbers", body: "Link opens, clicks, unique visitors, sign-ins (with failed and denied), new accounts and referral conversions. The daily table shows the trend." },
      { to: [{ heading: "Logins by role" }, { heading: "Audit trail" }], act: "look", title: "Every sign-in attempt", body: "Logins by role counts them, and the audit trail below lists each one: who signed in (or tried), when, from which school, browser and device, and why a failed one failed: wrong password, suspended school, demo ended, billing paused and more." },
      { to: [{ heading: "Audit trail" }], act: "look", final: true, title: "Audit trail and CSV", body: "Search the trail by school, page, device or referral code, filter by event, and download the recent rows as a CSV with the school letterhead." },
    ] },

  { id: "fin-referrals", portal: "finance", cat: "Credits and billing", icon: "Gift",
    title: "Referrals: codes, rewards and paying them", summary: "See who a code brings, approve the earned rewards and pay by M-Pesa, wallet credit or exam credits.",
    steps: [
      FIN,
      { to: { button: "Referrals" }, act: "click", safe: true, title: "Referrals", body: "Press Referrals on the left: every code, sign-up and conversion, and the rewards waiting to be paid." },
      { to: [{ heading: "Rewards waiting" }, { text: "waiting" }], act: "look", title: "Rewards waiting", body: "A reward is only created — never paid automatically — when a referred school pays or converts from demo, or a referred teacher buys their first document. The amounts paid come from Settings and keys, under Rewards, site and general." },
      { to: [{ button: "Approve" }], act: "look", title: "Approve or reject", body: "Approve a reward after checking it, or reject it with a reason. Nothing leaves Doravo before approval." },
      { to: [{ button: "Pay by M-Pesa" }, { button: "Credit wallet" }, { button: "Give exam credits" }], act: "look", title: "Pay the reward", body: "Pay by M-Pesa records the payment reference; Credit wallet puts it in the teachers Doravo wallet; Give exam credits issues exam credits to the school. A partner code can be created here too." },
      { to: [{ heading: "Referral codes" }], act: "look", final: true, title: "Your codes and partners", body: "Every school, teacher and partner code with its link clicks, sign-ups and conversions. Copy a link to share, or switch a code off." },
    ] },

  // update 98: Settings & keys — env values typed at the desk instead of on the server
  { id: "fin-settings", portal: "finance", cat: "Access and licensing", icon: "KeyRound",
    title: "Settings and keys: no server edits", summary: "Fill in a school's M-Pesa and Daraja keys, LiveKit and AI keys here — encrypted, effective at once.",
    steps: [
      FIN,
      { to: { button: ["Settings & keys", "M-Pesa, bank and server keys"] }, act: "click", safe: true, title: "Settings and keys", body: "Press Settings and keys on the left. Keys typed here are encrypted and used at once — nobody edits the server or restarts anything." },
      { to: { text: "Whose keys are these?" }, act: "look", title: "Choose the school", body: "M-Pesa paybill, till and Daraja keys belong to one school: choose it here first. LiveKit, AI marking and referral rewards are platform-wide, under Doravo platform." },
      { to: { text: "Fill in the keys Doravo needs" }, act: "look", title: "A school's M-Pesa", body: "Fill in the paybill or till, consumer key and secret, and the passkey. A box showing Saved means it is already filled in; leave a secret box blank to keep the saved one. Clear removes it and the server value is used again. The school's bursar can type the same M-Pesa keys under Fees, Banks and M-Pesa, Daraja keys for this school — it is the same encrypted store, and every save from there appears in the change history under Health and webhooks." },
      { to: { button: "Test M-Pesa" }, act: "look", title: "Prove it works", body: "Press Test M-Pesa: Doravo asks Safaricom for a token with exactly those credentials and tells you whether they work. LiveKit and AI marking have the same check." },
      { to: { heading: "Server-only keys (read-only)" }, act: "look", final: true, title: "What stays on the server", body: "Database logins, the sign-in secret, the encryption master key and the Finance login never move into a desk — this page only shows whether each is set. SMS and email for password resets live under Notification settings." },
    ] },

  // update 99: health & webhooks — tenant databases, stuck M-Pesa prompts, key-change history
  { id: "fin-health", portal: "finance", cat: "Access and licensing", icon: "HeartPulse",
    title: "Health: databases up, payments completing", summary: "See every school database answer, unstick M-Pesa prompts with one re-check, and trace key changes.",
    steps: [
      FIN,
      { to: { button: ["Health & webhooks", "Databases up, payments completing"] }, act: "click", safe: true, title: "Health and webhooks", body: "Press Health and webhooks on the left. Every school database is pinged live, so a down school shows here before the school phones you." },
      { to: { text: "School databases and stuck payments" }, act: "look", title: "Stuck payments", body: "A stuck payment is an M-Pesa prompt still pending after 5 minutes. Press Re-check with Safaricom and Doravo asks Safaricom about that prompt. A prompt Safaricom says was cancelled or failed is settled at once; one Safaricom says was paid is flagged as paid with M-Pesa's confirmation callback missing, so the school confirms the receipt on its statement and the payment is allocated by hand; one still waiting for the PIN stays pending with the time re-checked." },
      { to: { heading: "Settings & keys — change history" }, act: "look", title: "Who changed a key", body: "Every save and clear from Settings & keys and from a school's own Banks and M-Pesa tab is listed here with the name and time. The values themselves are never shown." },
      { to: { heading: "Link audit — last 24 hours" }, act: "look", final: true, title: "Sign-in failures", body: "Failed and refused sign-ins in the last day. A sudden rise usually means one school is locked out — the full trail is under Link clicks and logins." },
    ] },

  { id: "fin-teacher-docs", portal: "finance", cat: "Teacher Docs and marketplace", icon: "ClipboardList",
    title: "Teacher Docs: orders, refunds and prices", summary: "Confirm or refund document orders, help teachers and set the prices and rules.",
    steps: [
      FIN,
      { to: { button: "Teacher Docs" }, act: "click", safe: true, title: "Teacher Docs", body: "Schemes of work, records and lesson plans bought by independent teachers at /schemes." },
      { to: { tab: "Orders" }, act: "click", safe: true, title: "Orders", body: "Every order. Confirm one with its M-Pesa receipt when a teacher claims it, or refund it (the document locks again)." },
      { to: { tab: "Teachers" }, act: "click", safe: true, title: "Teachers", body: "Reset a teacher's password (a one-time password is shown) or suspend an account." },
      { to: { tab: "Prices & settings" }, act: "click", safe: true, title: "Prices and settings", body: "Prices per scheme, record and lesson plan, the free preview rows, the support phone and the rules (all off by default)." },
      { to: { tab: "M-Pesa check" }, act: "look", final: true, title: "M-Pesa check", body: "Checks the M-Pesa settings before teachers pay." },
    ] },

  { id: "fin-market-live", portal: "finance", cat: "Teacher Docs and marketplace", icon: "Store",
    title: "Marketplace and live classes desks", summary: "Review contributors and papers, orders, refunds and the monthly payouts.",
    steps: [
      FIN,
      { to: { button: "Contributors marketplace" }, act: "click", safe: true, title: "Contributors marketplace", body: "Verify contributors, review every item, orders, refunds and payouts." },
      { to: { tab: "Review queue" }, act: "click", safe: true, title: "Review queue", body: "Approve or return each paper before schools can buy it." },
      { to: { tab: "Payouts" }, act: "click", safe: true, title: "Payouts", body: "The monthly M-Pesa payouts to contributors." },
      { to: { button: "Live classes" }, act: "click", safe: true, title: "Live classes", body: "Public classes, M-Pesa orders, refunds, teacher payouts and the commission." },
      { to: { tab: "Settings" }, act: "look", final: true, title: "Settings", body: "Commission, hold period and minimum payout." },
    ] },

  { id: "fin-festive", portal: "finance", cat: "Festive themes", icon: "PartyPopper",
    title: "Festive themes across the app", summary: "Holiday greetings and decorations, automatic from the Kenyan calendar. Switch off or show one now.",
    steps: [
      FIN,
      { to: { button: "Festive themes" }, act: "click", safe: true, title: "Festive themes", body: "Greetings and decorations for Christmas, New Year, Mashujaa, Jamhuri, Madaraka, Eid, Diwali and more." },
      { to: { tab: "Now" }, act: "click", safe: true, title: "Now", body: "What everyone sees today and what comes next. Automatic, Off and Show now change it at once. Pick a date under See any day to check it." },
      { to: { tab: "Calendar" }, act: "click", safe: true, title: "Calendar", body: "Switch a festival on or off, change its greeting and how many days it shows. Set the gazetted Eid dates here." },
      { to: { tab: "Settings" }, act: "click", safe: true, title: "Settings", body: "The mode, the greeting line, the decorations, how much decoration, and a custom celebration with its own dates." },
      { to: { tab: "Audit" }, act: "look", final: true, title: "Audit", body: "Who changed the festive themes and when. Nothing festive shows on exam pages or in exam mode." },
    ] },

  { id: "fin-posters", portal: "finance", cat: "Festive themes", icon: "Image",
    title: "Download holiday posters", summary: "40 designs in 6 sizes for every festival, with a big Doravo logo. Edit the words, then download HD PNG or JPG.",
    steps: [
      FIN,
      { to: { button: "Festive themes" }, act: "click", safe: true, title: "Festive themes", body: "Open the festive themes desk." },
      { to: { tab: "Posters" }, act: "click", safe: true, title: "Posters", body: "The poster studio. It starts with today's or the next festival." },
      { to: { field: "Festival" }, act: "look", title: "Festival", body: "Pick the festival. The greeting and message change to match; edit them as you like." },
      { to: { text: "60 ready-made posters" }, act: "look", title: "60 ready-made posters", body: "Press a poster to use it. Press a size to see all 40 designs in that size: square, portrait, story, landscape, link banner or A4." },
      { to: { button: "Download PNG" }, act: "look", final: true, title: "Download", body: "Download PNG or JPG in HD (for example 2160 × 2160 px for square, 2480 × 3508 px for A4) and share it." },
    ] },

  { id: "fin-schools", portal: "finance", cat: "Schools", icon: "Server",
    title: "Add a school's database", summary: "Add a school without Render variables or a restart. Test the database, then add it.",
    steps: [
      FIN,
      { to: { button: "Schools" }, act: "click", safe: true, title: "Schools", body: "Every school: the ones set on Render and the ones added here, with status and when each was last used." },
      { to: { tab: "Add school" }, act: "click", safe: true, title: "Add school", body: "Create the empty database on Azure first. Type the name, key, server and database name." },
      { to: { field: "School key" }, act: "look", title: "School key", body: "Small letters, numbers and _ only. It is filled in from the name and cannot be changed later." },
      { to: { button: "Test connection" }, act: "look", title: "Test connection", body: "Checks the database before you save. Nothing is saved." },
      { to: { tab: "Schools" }, act: "look", final: true, title: "Suspend or edit", body: "Press Suspend to stop a school signing in (nothing is deleted) and Turn on to undo it." },
    ] },

  { id: "fin-login-directory", portal: "finance", cat: "Schools", icon: "KeyRound",
    title: "Keep sign-in fast: the login directory", summary: "Which school each username belongs to, so sign-in asks one school, not all.",
    steps: [
      FIN,
      { to: { button: "Schools" }, act: "click", safe: true, title: "Schools", body: "Open the schools desk." },
      { to: { tab: "Login directory" }, act: "click", safe: true, title: "Login directory", body: "How many usernames each school has in the directory and when it was last filled." },
      { to: { button: "Fill for every school" }, act: "look", title: "Fill for every school", body: "Run it once after deploying update 52. Schools are read two at a time; you can leave the page." },
      { to: { text: "Schools filled" }, act: "look", final: true, title: "It keeps itself up to date", body: "New people are added about a minute later, sign-in fixes missing names and every school is re-read daily." },
    ] },

  { id: "fin-mini-schools", portal: "finance", cat: "Schools", icon: "School",
    title: "Mock school and mini schools", summary: "Trial schools of any type inside one database, each with its own key and tables.",
    steps: [
      FIN,
      { to: { button: "Schools" }, act: "click", safe: true, title: "Schools", body: "Open the schools desk." },
      { to: { tab: "Mini schools" }, act: "click", safe: true, title: "Mini schools", body: "Pick the school to use. Type its key and press Make mock school. Its own data is never changed." },
      { to: { field: "School" }, act: "look", title: "School", body: "Press Add mini school: a name, a key and a type. Copy everything from the school, or start empty. An empty one comes with admin@key, password 123456." },
      { to: { text: "Mini schools" }, act: "look", final: true, title: "Sign in", body: "People sign in as username@key with the same password. Remove the mini school when the trial is over." },
    ] },

  { id: "fin-notify", portal: "finance", cat: "Notifications", icon: "Send",
    title: "SMS and email for password resets", summary: "Doravo's SMS gateway and email for forgot-password codes, a test message and the cost log.",
    steps: [
      FIN,
      { to: { button: "Notification settings" }, act: "click", safe: true, title: "Notification settings", body: "Press Notification settings on the left." },
      { to: { heading: "SMS gateway" }, act: "look", title: "SMS gateway", body: "Type your Africa's Talking (or Twilio) details and the cost of one SMS. Saved keys are never shown again: leave the box blank to keep one." },
      { to: { heading: "Email (SMTP)" }, act: "look", title: "Email", body: "Used when an account has no phone number but has an email. Email costs nothing per message." },
      { to: { heading: "Who may use these settings" }, act: "look", title: "Who uses them", body: "Doravo's own pages (Doravo pays) and schools without their own settings (each SMS still comes out of the school's SMS allowance)." },
      { to: { heading: "Password-reset codes sent" }, act: "look", final: true, title: "The cost log", body: "Every code sent: the page, who paid and what it cost Doravo. Press Test SMS first to check the gateway." },
    ] },

  { id: "fin-issuer", portal: "finance", cat: "Credits and billing", icon: "Settings",
    title: "Invoice and receipt details, letterhead", summary: "Logo, company, KRA PIN, payment and signature details printed on every invoice.",
    steps: [
      FIN,
      { to: { button: "Invoice & receipt details" }, act: "click", safe: true, title: "Invoice and receipt details", body: "Logo, company, address, KRA PIN, bank and M-Pesa details and the signature." },
      { to: { button: ["Back to finance", "Back"] }, act: "click", safe: true, title: "Back", body: "Save your changes, then go back to Finance." },
      { to: { button: "Letterhead (Word)" }, act: "look", final: true, title: "Letterhead", body: "A Word letterhead with your saved logo, address, KRA PIN and bank details." },
    ] },
];

export const PORTAL_GUIDE_BY_ID = Object.fromEntries(PORTAL_GUIDES.map((g) => [g.id, g]));

/* the order of the categories in each portal's Guides list */
export const PORTAL_CATEGORY_ORDER = {
  docs: ["Getting started", "Schemes of work", "Lesson plans", "Paying and downloading", "Your account"],
  contribute: ["Getting started", "Selling papers", "Live classes"],
  learn: ["Finding a class", "Your classes"],
  finance: ["Credits and billing", "Access and licensing", "AI marking", "Teacher Docs and marketplace", "Festive themes", "Schools", "Notifications"],
};

export const portalGuideMinutes = (g) => Math.max(1, Math.round(g.steps.length * 0.3));
