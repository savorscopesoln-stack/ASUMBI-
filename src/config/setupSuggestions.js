/* update 58: suggestions in the first-sign-in school setup (pages/SchoolSetup.jsx). Only suggestions:
   the admin ticks what the school has and can type others. Classes come from the type's levels
   (config/institutionProfiles.json); subjects are the usual ones for each type. */
import DATA from "./institutionProfiles.json";

const CBE_PRIMARY = ["English", "Kiswahili", "Mathematics", "Science and Technology", "Social Studies", "Christian Religious Education", "Islamic Religious Education", "Agriculture and Nutrition", "Creative Arts", "Indigenous Language"];
const CBE_JUNIOR = ["English", "Kiswahili", "Mathematics", "Integrated Science", "Pre-Technical Studies", "Social Studies", "Christian Religious Education", "Islamic Religious Education", "Agriculture and Nutrition", "Creative Arts and Sports"];
const CBE_SENIOR = ["English", "Kiswahili", "Mathematics", "Core Mathematics", "Biology", "Chemistry", "Physics", "Geography", "History and Citizenship", "Christian Religious Education", "Business Studies", "Computer Studies", "Agriculture", "Physical Education", "Literature in English"];
const TTC = ["Education", "English", "Kiswahili", "Mathematics", "Science and Technology", "Social Studies", "Religious Education", "Creative Arts", "Physical and Health Education", "ICT Integration", "Teaching Practice"];
const TVET = ["Communication Skills", "Entrepreneurship", "Digital Literacy", "Workplace Safety", "Mathematics", "Employability Skills"];
const INTERNATIONAL = ["English", "Mathematics", "Science", "Biology", "Chemistry", "Physics", "Geography", "History", "Computer Science", "Business Studies", "French", "Kiswahili", "Art and Design", "Physical Education"];

const SUBJECTS = {
  primary: CBE_PRIMARY, junior: CBE_JUNIOR, senior: CBE_SENIOR, ttc: TTC, tvet: TVET, tti: TVET,
  cambridge: INTERNATIONAL, edexcel: INTERNATIONAL, ib: INTERNATIONAL, american: INTERNATIONAL,
};

/* International levels are long ranges ("Key Stage 3 (Years 7 to 9)"): offer plain year names instead. */
const CLASSES = {
  cambridge: ["Year 1", "Year 2", "Year 3", "Year 4", "Year 5", "Year 6", "Year 7", "Year 8", "Year 9", "Year 10", "Year 11", "Year 12", "Year 13"],
  edexcel: ["Year 1", "Year 2", "Year 3", "Year 4", "Year 5", "Year 6", "Year 7", "Year 8", "Year 9", "Year 10", "Year 11", "Year 12", "Year 13"],
  ib: ["PYP 1", "PYP 2", "PYP 3", "PYP 4", "PYP 5", "MYP 1", "MYP 2", "MYP 3", "MYP 4", "MYP 5", "DP 1", "DP 2"],
  american: ["Kindergarten", "Grade 1", "Grade 2", "Grade 3", "Grade 4", "Grade 5", "Grade 6", "Grade 7", "Grade 8", "Grade 9", "Grade 10", "Grade 11", "Grade 12"],
};

const typeOf = (t) => (DATA.types[t] ? t : DATA.defaultType);

export function suggestedClasses(type) {
  const t = typeOf(type);
  return CLASSES[t] || DATA.types[t].levels || [];
}
export function suggestedSubjects(type) {
  return SUBJECTS[typeOf(type)] || INTERNATIONAL;
}
export function typeLabel(type) {
  return DATA.types[typeOf(type)].label;
}
/* "Grade 4" -> 4, "Year 2" -> 2, "PP1" -> 1: a sensible year of study for a learner in that class */
export function yearFromClass(name) {
  const m = String(name || "").match(/(\d{1,2})/);
  const n = m ? parseInt(m[1], 10) : 1;
  return n >= 1 && n <= 13 ? n : 1;
}
