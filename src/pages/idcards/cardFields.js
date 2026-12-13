/* =========================================================================
   ID CARDS — what a card prints for one person (update 95). Pure (no imports) so node tests can check it.
========================================================================= */
export const SAMPLE_PERSON = {
  key: "sample", type: "student", name: "Achieng Wanjiru Otieno", number: "ADM/2026/0142", classRole: "Grade 9 Blue",
  gender: "Female", residence: "Boarder", extra: "", photo: null,
};
export const SAMPLE_STAFF = {
  key: "sample-staff", type: "staff", name: "Daniel Kiprotich Mutai", number: "TSC 584 219", classRole: "Deputy Principal",
  gender: "Male", residence: "", extra: "Mathematics", photo: null,
};

/* Pure: everything the card prints for one person (card = the issued card with its code, when printing). */
export function cardData(person, settings = {}, school = {}, card = null) {
  const p = { ...person, ...(card || {}) };
  const staff = p.type === "staff";
  return {
    type: staff ? "staff" : "student",
    title: (staff ? settings.staffTitle : settings.studentTitle) || (staff ? "STAFF IDENTITY CARD" : "STUDENT IDENTITY CARD"),
    schoolName: school.name || "Your School Name",
    motto: school.motto || "",
    name: p.name || "",
    number: p.number || "",
    numberLabel: staff ? "STAFF NO." : "ADM NO.",
    classRole: p.classRole || "",
    extra: p.extra || "",
    extraLabel: staff ? "SUBJECT" : "ASSESSMENT NO.",
    gender: settings.showGender === false ? "" : (p.gender || ""),
    residence: settings.showResidence === false || staff ? "" : (p.residence || ""),
    expiresOn: card ? (card.expiresOn || "") : ((staff ? settings.staffExpiry : settings.studentExpiry) || ""),
    serial: card ? card.serial : null,
    code: card ? card.code : "",
    verifyUrl: card ? card.verifyUrl : "",
    address: school.address || "",
    phone: school.phone || "",
    email: school.email || "",
    website: school.website || "",
    returnText: settings.returnText || "Please return this card to the school office, or hand it in at the nearest police station.",
    signatoryName: settings.signatoryName || "",
    signatoryTitle: settings.signatoryTitle || "Principal",
    // update 98: what the renderer adds (renderCard.js finishOf): security features (on unless switched off) and
    // the background picture (only when one is uploaded and it is for this kind of card)
    security: {
      guilloche: settings.secGuilloche !== false, microtext: settings.secMicrotext !== false, hologram: settings.secHologram !== false,
      ghost: settings.secGhost !== false, watermark: settings.secWatermark !== false, stamp: settings.secStamp !== false,
    },
    background: {
      on: !!(settings.hasBackground || settings.backgroundImage)
        && (!settings.backgroundFor || settings.backgroundFor === "all" || settings.backgroundFor === (staff ? "staff" : "student")),
      strength: Math.min(60, Math.max(10, Number(settings.backgroundStrength) || 30)),
      sides: settings.backgroundSides === "both" ? "both" : "front",
    },
  };
}
