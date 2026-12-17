/* Small, teacher-editable Form 4 starting points from KICD's Kenya Education Cloud
   lesson indexes, not complete syllabuses. Numbers are placeholders, not KICD allocations. */
export const KEC_FORM4 = [
 { subject:'Mathematics', category:47, topics:['Statistics: mean, variance, median and quartiles','Trigonometric graphs','Three-dimensional geometry','Longitude and latitude','Linear programming','Differentiation'] },
 { subject:'English', category:48, topics:['Nouns','Word stress','Characterisation and themes','Literary and stylistic devices','Communication and negotiation','Adjectives','Book reviews and synopses','Oral literature: proverbs','Listening','Grammar: gerunds and participles','Literary essays','Grammar: inversion'] },
 { subject:'Physics', category:49, topics:['Thin lenses','Electromagnetic induction','Electricity generation and transmission','Domestic wiring','Electrical energy and cost','Cathode rays and their uses','X-rays'] },
 { subject:'Biology', category:50, topics:['Genetics: variation, genes and DNA','The nervous system','Nerve impulses','The eye and eye defects','Synapses and drug abuse','Reflex action','Sense organs'] },
 { subject:'Kiswahili', category:52, topics:['Sifa za fasihi simulizi','Umuhimu wa fasihi simulizi','Uchanganuzi wa sentensi'] },
 { subject:'Chemistry', category:53, topics:['Acids and bases','Preparation of salts','Solubility, complex ions and qualitative analysis'] },
 { subject:'History and Government', category:54, topics:['The First World War','Peace settlements'] },
 { subject:'Business Studies', category:56, topics:['International trade and terms of trade','Inflation and its control','Books of original entry: returns journals'] },
];
export const form4KecUrl = category => `https://lms.kec.ac.ke/course/index.php?categoryid=${category}`;
export const form4KecOutline = item => `## ${item.subject}: Form 4 — teacher review required\n` + item.topics.map(t=>`- ${t} (1)`).join('\n');
