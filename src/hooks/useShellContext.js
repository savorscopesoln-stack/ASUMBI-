import useSchoolSettings from "./useSchoolSettings";

/* update 69: what the top bar shows on the left — the school (short name, logo) and the current term when the
   school has set one (School Settings has no term field yet, so the chip simply leaves it out until it exists). */
export default function useShellContext() {
  const { settings } = useSchoolSettings();
  const s = settings || {};
  const school = String(s.shortName || s.schoolName || "").trim();
  const term = String(s.currentTerm || s.term || "").trim();
  return { school, fullName: String(s.schoolName || "").trim(), term, logo: s.logoUrl || null };
}
