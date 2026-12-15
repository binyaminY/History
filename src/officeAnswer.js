// No live directory is connected. Keep dated facts separate from live claims.
export function officeAnswer(question, lang) {
  const q = question.normalize("NFKC").toLowerCase();
  const eisenkot = /איי?זנקוט|ei[sz]enkot/.test(q);
  const he = lang === "he";
  // Verified 2026-12-15. Keep the date visible even when served offline.
  // https://www.gov.uk/government/news/pm-statement-on-gadi-eisenkots-election-as-prime-minister-of-israel-10-december-2026
  // https://apnews.com/article/12f16b274dc96bcc6a69efefaad69bd3
  const pm = /ראש (?:ה)?ממשל[הת]|רה["״']?מ|prime minister|\bpm\b/;
  const israel = /ישראל|\bisrael/;
  const identity = /^(?:מי (?:(?:זה|הוא) )?|מיהו )גדי איי?זנקוט[ ?!.,]*$|^who is gadi ei[sz]enkot[ ?!.,]*$/;
  const localTitle = /^(?:מי (?:(?:זה|הוא) )?|מיהו )(?:ראש הממשלה|רה["״']?מ)(?: (?:כיום|היום|כרגע|עכשיו|הנוכחי))?[ ?!.,]*$/;
  const dated = /היה|הייתה|כיהן|שירת|לשעבר|הראשון|הקודם|לפני|\d{4}|\b(was|were|former|served|previous|first|before)\b/;
  const asksWho = /(?:מי |מיהו|האם|הוא |איזנקוט|אייזנקוט|נתניהו|\b(who|is|eisenkot|netanyahu)\b)/;
  const otherIntent = /^(?:למה|מדוע|מה |איך|כיצד|מתי|כמה|where|why|how|when|what)/;
  if (otherIntent.test(q) || dated.test(q)) return null;
  if (asksWho.test(q) && (identity.test(q) || localTitle.test(q) ||
      (pm.test(q) && (israel.test(q) || eisenkot || /נתניהו|netanyahu/.test(q))))) {
    return he
      ? "נכון ל־15 בדצמבר 2026, גדי איזנקוט הוא ראש ממשלת ישראל. הוא החליף בתפקיד את בנימין נתניהו."
      : "As of December 15, 2026, Gadi Eisenkot is the Prime Minister of Israel. He succeeded Benjamin Netanyahu.";
  }
  const office = /ראש (?:ה)?ממשל[הת]|רה["״']?מ|רמטכ["״']?ל|נשיא|prime minister|chief of staff|president/.test(q);
  if (!office) return null;
  const current = /כיום|היום|עכשיו|כרגע|בימים אלה|נוכחי|המכהן|\b(today|now|currently|current|incumbent)\b/.test(q);
  if (!current && !/(מי|האם|הוא|היא|\b(who|is)\b)/.test(q)) return null;

  const fact = !eisenkot ? "" : he
    ? "גדי איזנקוט כיהן כרמטכ״ל ה־21 של צה״ל מינואר 2015 עד ינואר 2019. "
    : "Gadi Eisenkot served as the 21st IDF Chief of Staff from January 2015 to January 2019. ";
  return fact + (he
    ? "אין לי גישה לעדכונים בזמן אמת כדי לאמת מי מכהן בתפקיד כיום. כדאי לבדוק באתר הרשמי של הגוף הרלוונטי."
    : "I can’t verify the current officeholder in real time. Check the relevant official website.");
}
