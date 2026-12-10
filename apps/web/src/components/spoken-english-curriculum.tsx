import styles from "./spoken-english-landing.module.css";

const units = [
  {
    level: "A1",
    title: "Hello, Me",
    description: "নিজের নাম ও এলাকা · ফোন ও বয়স · নাম-ইমেইলের বানান · পরিবার ও কাজ",
  },
  {
    level: "A1",
    title: "My Day",
    description: "সময় জিজ্ঞেস করা · সকালের রুটিন · সপ্তাহ ও অভ্যাস · বাসা ও খাবার",
  },
  {
    level: "A1",
    title: "Out and About",
    description: "দোকানে জিনিস ও দাম · রেস্টুরেন্টে অর্ডার · রাস্তা খোঁজা · বাস, রিকশা ও CNG",
  },
  {
    level: "A1",
    title: "People and Places",
    description: "চেহারা ও স্বভাব · বাসা ও এলাকা · পছন্দ-অপছন্দ · কী পারেন, কী পারেন না",
  },
  {
    level: "A1 Plus",
    title: "Right Now",
    description: "এই মুহূর্তে কী করছেন · ফোনে কথা · আবহাওয়া ও পোশাক · দাওয়াত ও ভদ্রভাবে না",
  },
  {
    level: "A2",
    title: "Yesterday",
    description: "গতকাল কী করেছেন · দরকারি অতীত ক্রিয়া · অতীত নিয়ে প্রশ্ন · ঘটনা গল্পের মতো বলা",
  },
  {
    level: "A2",
    title: "Plans and Future",
    description: "পরিকল্পনা ও সাহায্যের প্রস্তাব · সময় ঠিক করা · অ্যাপয়েন্টমেন্ট, টিকিট, রুম বুক",
  },
  {
    level: "A2",
    title: "Health and Help",
    description: "কেমন লাগছে, কোথায় ব্যথা · ডাক্তার ও ফার্মেসি · পরামর্শ ও সাহায্য · ভদ্র অভিযোগ",
  },
  {
    level: "A2",
    title: "Work and Study",
    description: "কাজ, পড়াশোনা ও অভিজ্ঞতা · তুলনা করা · ছোট ইমেইল · ইন্টারভিউর সহজ প্রশ্ন",
  },
  {
    level: "A2",
    title: "Real-Life Confidence",
    description: "কারণসহ মতামত · একমত ও দ্বিমত · আটকে গেলেও কথা চালানো · ৩ মিনিটের গোছানো কথা",
  },
];

export function SpokenEnglishCurriculum() {
  return (
    <div className={styles.curriculumGrid}>
      {units.map((unit, index) => (
        <article className={styles.curriculumCard} key={unit.title}>
          <div className={styles.curriculumCardTop}>
            <span className={styles.curriculumNode} aria-hidden="true">
              {String(index + 1).padStart(2, "0")}
            </span>
            <span className={styles.curriculumUnitMeta}>{unit.level}</span>
          </div>
          <h3 className={styles.curriculumUnitTitle}>{unit.title}</h3>
          <p className={styles.curriculumUnitDescription}>{unit.description}</p>
        </article>
      ))}
    </div>
  );
}
