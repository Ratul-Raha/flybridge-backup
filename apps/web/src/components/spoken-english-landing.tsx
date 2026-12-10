import Link from "next/link";
import Image from "next/image";
import {
  ArrowDown,
  ArrowRight,
  Award,
  BadgeCheck,
  BookOpen,
  Briefcase,
  Check,
  FileText,
  Gauge,
  Gift,
  GraduationCap,
  Languages,
  Library,
  ListChecks,
  MessageCircle,
  MessagesSquare,
  Mic2,
  Pause,
  Play,
  Timer,
  ThumbsUp,
  Users,
  UserRound,
} from "lucide-react";
import styles from "./spoken-english-landing.module.css";
import { SpokenEnglishCurriculum } from "./spoken-english-curriculum";
import { SpokenEnglishReviewToasts } from "./spoken-english-review-toasts";
import {
  SpeakingLessonPreview,
  SpokenEnglishIntroVideo,
  SpokenEnglishMobileBar,
  SpokenEnglishPageView,
  TrackedEnrollmentLink,
} from "./spoken-english-interactions";
import { socialMediaReviews } from "@/lib/social-reviews";

const ENROLLMENT_HREF = "/programs/easy-smart-spoken-english/checkout";

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
const formatCount = (value: number) =>
  value.toLocaleString("en-US").replace(/\d/g, (digit) => BN_DIGITS.charAt(Number(digit)));

export type SpokenEnglishStudentAvatar = {
  name: string;
  avatar: string | null;
};

const navigation = [
  { label: "কোর্স সম্পর্কে", href: "#course" },
  { label: "কী শিখবেন", href: "#outcomes" },
  { label: "কারিকুলাম", href: "#curriculum" },
  { label: "FAQ", href: "#faq" },
];

const beforeItems = [
  "মাথায় বাংলা থেকে অনুবাদ",
  "ভুল হওয়ার ভয়",
  "গ্রামার জানি, কিন্তু মুখে আসে না",
  "“Tell me about yourself” শুনেই চুপ",
];

const afterItems = [
  "পরিস্থিতি দেখে সরাসরি ইংরেজিতে বলা",
  "প্রথম দিনের এক লাইন থেকে ১০০তম দিনে টানা ৩ মিনিট",
];

const freeAccountTools = [
  {
    title: "SOP Generator",
    description: "SOP লেখার টুল",
    icon: FileText,
  },
  {
    title: "Readiness Checker",
    description: "প্রস্তুতি যাচাই",
    icon: Gauge,
  },
  {
    title: "৫০+ রিসোর্স",
    description: "রিসোর্স লাইব্রেরি",
    icon: Library,
  },
  {
    title: "স্কলারশিপের তথ্য",
    description: "স্কলারশিপ গাইড",
    icon: GraduationCap,
  },
  {
    title: "টপ স্কোরারদের গিফট",
    description: "টপ স্কোরার গিফট",
    icon: Gift,
  },
];

export function SpokenEnglishLanding({
  enrolled = false,
  studentCount = 0,
  studentAvatars = [],
  price = "৳999",
}: {
  enrolled?: boolean;
  studentCount?: number;
  studentAvatars?: SpokenEnglishStudentAvatar[];
  price?: string;
}) {
  const ctaHref = enrolled ? "/dashboard/courses/easy-smart-spoken-english/learn" : ENROLLMENT_HREF;
  const ctaLabel = enrolled ? "কোর্সে ফিরে যান" : "আজই শুরু করুন";
  const avatarSlots =
    studentAvatars.length > 0
      ? studentAvatars.slice(0, 4)
      : Array.from({ length: 4 }, () => ({ name: "শিক্ষার্থী", avatar: null }));

  return (
    <>
      <SpokenEnglishPageView />
      <main className={styles.landing} lang="bn">
        <header className={styles.header}>
          <div className={styles.headerInner}>
            <Link
              className={styles.wordmark}
              href="/programs/easy-smart-spoken-english"
              aria-label="Easy & Smart Spoken English — home"
            >
              <span className={styles.wordmarkName}>
                Easy <i>&</i> Smart
              </span>
              <span className={styles.wordmarkCourse}>SPOKEN ENGLISH</span>
            </Link>

            <nav className={styles.navigation} aria-label="কোর্স নেভিগেশন">
              {navigation.map((item) => (
                <a key={item.label} href={item.href}>
                  {item.label}
                </a>
              ))}
            </nav>

            <TrackedEnrollmentLink
              className={styles.headerCta}
              href={ctaHref}
              eventName="spoken_english_hero_cta_click"
            >
              {ctaLabel}
              <ArrowRight aria-hidden="true" size={15} />
            </TrackedEnrollmentLink>
          </div>
        </header>

        <section className={styles.hero} id="course" aria-labelledby="spoken-english-title">
          <div className={styles.heroGlow} aria-hidden="true" />
          <div className={styles.heroGrid} aria-hidden="true" />
          <div className={styles.heroInner}>
            <div className={styles.copy}>
              <div className={styles.eyebrow}>
                <span className={styles.eyebrowDot} aria-hidden="true" />
                EASY &amp; SMART SPOKEN ENGLISH
              </div>

              <h1 id="spoken-english-title" className={styles.title}>
                <span className={styles.titleBengali}>১০০ দিনে হয়ে উঠুন</span>
                <span className={styles.titleAccent}>English-এর Boss</span>
              </h1>

              <p className={styles.problem}>
                ইংরেজি বুঝেন, কিন্তু বলতে গেলে আটকে যান?
                <span className={styles.problemCause}>
                  সমস্যা আপনার না, সমস্যা মাথায় অনুবাদ করার অভ্যাসে।
                </span>
              </p>

              <p className={styles.method}>
                <span className={styles.methodMark} aria-hidden="true">
                  “
                </span>
                Don&apos;t Translate, Just Express.
              </p>

              <p className={styles.description}>
                ১০০টি লেসন, প্রতিদিন মাত্র ২০ মিনিট—প্রথম দিন থেকেই মুখে বলার অনুশীলন।
              </p>

              <div className={styles.actions}>
                <TrackedEnrollmentLink
                  id="spoken-english-hero-cta"
                  className={styles.primaryCta}
                  href={ctaHref}
                  eventName="spoken_english_hero_cta_click"
                >
                  {ctaLabel}
                  <ArrowRight aria-hidden="true" size={18} />
                </TrackedEnrollmentLink>
                <SpokenEnglishIntroVideo />
              </div>

              <div className={styles.trust} aria-label="কোর্স সুবিধা">
                <span>
                  <Check aria-hidden="true" size={15} /> সাথে সাথে অ্যাক্সেস
                </span>
                <span>
                  <Check aria-hidden="true" size={15} /> লাইভ সাপোর্ট
                </span>
              </div>

              {studentCount > 0 && (
                <div
                  className={styles.enrollmentProof}
                  aria-label={`${formatCount(studentCount)} শিক্ষার্থী ইতিমধ্যে কোর্সে যুক্ত হয়েছেন`}
                >
                  <div className={styles.enrollmentAvatars} aria-hidden="true">
                    {avatarSlots.map((student, index) =>
                      student.avatar ? (
                        <img
                          key={`${student.name}-${index}`}
                          className={styles.enrollmentAvatar}
                          src={student.avatar}
                          alt=""
                          loading="lazy"
                        />
                      ) : (
                        <span
                          key={`${student.name}-${index}`}
                          className={`${styles.enrollmentAvatar} ${styles.enrollmentAvatarFallback}`}
                        >
                          {Array.from(student.name.trim())[0] || "শি"}
                        </span>
                      ),
                    )}
                  </div>
                  <p className={styles.enrollmentProofCopy}>
                    <strong>{formatCount(studentCount)} শিক্ষার্থী</strong>
                    <span>ইতিমধ্যে কোর্সে যুক্ত হয়েছেন</span>
                  </p>
                </div>
              )}
            </div>

            <div className={styles.preview} aria-label="কোর্স লেসনের নমুনা">
              <div className={styles.previewOrbit} aria-hidden="true" />

              <div className={styles.lessonCard}>
                <div className={styles.lessonTopbar}>
                  <span className={styles.lessonBrand}>
                    <span className={styles.brandMark}>e</span> EASY & SMART
                  </span>
                  <span className={styles.lessonTag}>LESSON 01</span>
                </div>
                <div className={styles.lessonContent}>
                  <span className={styles.lessonKicker}>TODAY&apos;S SPEAKING PRACTICE</span>
                  <p className={styles.lessonPrompt}>
                    Tell me about
                    <br />
                    your morning.
                  </p>
                  <p className={styles.lessonBangla}>আপনার সকালটা কেমন কাটে—ইংরেজিতে বলুন।</p>

                  <div className={styles.speakPrompt}>
                    <span className={styles.micIcon}>
                      <Mic2 aria-hidden="true" size={17} />
                    </span>
                    <span>
                      <b>এবার আপনি বলুন</b>
                      <small>Pause the video · Speak out loud</small>
                    </span>
                    <span className={styles.soundBars} aria-hidden="true">
                      <i />
                      <i />
                      <i />
                      <i />
                      <i />
                    </span>
                  </div>

                  <div className={styles.progressMeta}>
                    <span>YOUR FIRST STEP</span>
                    <b>
                      01 <small>/ 100</small>
                    </b>
                  </div>
                  <div className={styles.progressTrack}>
                    <span />
                  </div>
                </div>
                <div className={styles.lessonBottom}>
                  <span>
                    <span className={styles.playButton}>
                      <Play aria-hidden="true" size={12} fill="currentColor" />
                    </span>{" "}
                    Lesson preview
                  </span>
                </div>
              </div>

              <dl className={styles.previewStats} aria-label="কোর্সের পরিসংখ্যান">
                <div className={styles.previewStat}>
                  <dt>লেসন</dt>
                  <dd>১০০</dd>
                </div>
                <div className={styles.previewStat}>
                  <dt>ইউনিট</dt>
                  <dd>১০</dd>
                </div>
                <div className={styles.previewStat}>
                  <dt>কোর্সবই</dt>
                  <dd>১</dd>
                </div>
              </dl>

              <div className={styles.decorativeNote} aria-hidden="true">
                “
              </div>
            </div>
          </div>
          <div className={styles.heroBottomFade} aria-hidden="true" />
        </section>

        <section className={styles.proofSection} aria-label="কোর্সের যাচাই করা তথ্য">
          <div className={styles.proofInner}>
            <div className={styles.proofItem}>
              <span className={styles.proofIcon} aria-hidden="true">
                <BookOpen size={18} />
              </span>
              <span className={styles.proofText}>
                <strong className={styles.proofValue}>১০০</strong>
                <span className={styles.proofLabel}>স্ট্রাকচার্ড লেসন</span>
                <span className={styles.proofMeta}>প্রতিদিন মাত্র ২০ মিনিট</span>
              </span>
            </div>
            <div className={styles.proofItem}>
              <span className={styles.proofIcon} aria-hidden="true">
                <Mic2 size={18} />
              </span>
              <span className={styles.proofText}>
                <strong className={styles.proofValue}>লাইভ</strong>
                <span className={styles.proofLabel}>স্পিকিং প্র্যাকটিস</span>
                <span className={styles.proofMeta}>বাস্তব কথোপকথনের অনুশীলন</span>
              </span>
            </div>
            <div className={styles.proofItem}>
              <span className={styles.proofIcon} aria-hidden="true">
                <ListChecks size={19} />
              </span>
              <span className={styles.proofText}>
                <strong className={styles.proofValue}>১,০০০+</strong>
                <span className={styles.proofLabel}>প্র্যাকটিস কুইজ</span>
                <span className={styles.proofMeta}>নিজের দক্ষতা যাচাই করতে</span>
              </span>
            </div>
            <div className={styles.proofItem}>
              <span className={styles.proofIcon} aria-hidden="true">
                <Users size={18} />
              </span>
              <span className={styles.proofText}>
                <strong className={styles.proofValue}>৮০ হাজার+</strong>
                <span className={styles.proofLabel}>ইংরেজি শিক্ষার্থীর কমিউনিটি</span>
                <span className={styles.proofMeta}>শেখা ও চর্চার বিশাল নেটওয়ার্ক</span>
              </span>
            </div>
            <div className={styles.proofItem}>
              <span className={styles.proofIcon} aria-hidden="true">
                <Award size={19} />
              </span>
              <span className={styles.proofText}>
                <strong className={`${styles.proofValue} ${styles.proofValueLong}`}>
                  কোর্স কমপ্লিশন সার্টিফিকেট
                </strong>
                <span className={styles.proofMeta}>কোর্স সম্পন্ন করার স্বীকৃতি</span>
              </span>
            </div>
          </div>
        </section>

        <section
          className={styles.transformationSection}
          id="transformation"
          aria-labelledby="transformation-title"
        >
          <div className={styles.transformationInner}>
            <div className={styles.transformationIntro}>
              <span className={styles.transformationEyebrow}>BEFORE → AFTER</span>
              <h2 id="transformation-title" className={styles.transformationTitle}>
                আটকে যাওয়া থেকে স্বাভাবিক কথায়
              </h2>
              <p className={styles.transformationDescription}>
                আপনি অনেক ইংরেজি শব্দ জানেন। Grammar-ও কিছুটা বোঝেন। কিন্তু কথা বলতে গেলেই মাথায়
                বাংলা আসে, তারপর ইংরেজিতে অনুবাদ করতে গিয়ে কথাটা আটকে যায়। এই অভ্যাসটাই ধীরে ধীরে
                বদলাতে সাহায্য করবে Easy &amp; Smart Spoken English Course.
              </p>
            </div>

            <div className={styles.transformationCards}>
              <article className={`${styles.transformationCard} ${styles.beforeCard}`}>
                <div className={styles.transformationCardTop}>
                  <span className={styles.transformationCardLabel}>BEFORE · THE OLD HABIT</span>
                  <span className={styles.transformationIcon} aria-hidden="true">
                    <Languages size={19} />
                  </span>
                </div>
                <h3 className={styles.transformationCardTitle}>মাথায় বাংলা, মুখে ইংরেজি</h3>
                <ul className={styles.transformationList}>
                  {beforeItems.map((item) => (
                    <li key={item}>
                      <span className={styles.beforeMarker} aria-hidden="true">
                        —
                      </span>
                      {item}
                    </li>
                  ))}
                </ul>
              </article>

              <span className={styles.transformConnector} aria-hidden="true">
                <ArrowRight className={styles.desktopTransformArrow} size={19} />
                <ArrowDown className={styles.mobileTransformArrow} size={19} />
              </span>

              <article className={`${styles.transformationCard} ${styles.afterCard}`}>
                <div className={styles.transformationCardTop}>
                  <span className={styles.transformationCardLabel}>AFTER · A NEW WAY</span>
                  <span className={styles.transformationIcon} aria-hidden="true">
                    <MessageCircle size={19} />
                  </span>
                </div>
                <h3 className={styles.transformationCardTitle}>পরিস্থিতি দেখে সরাসরি বলা</h3>
                <ul className={styles.transformationList}>
                  {afterItems.map((item) => (
                    <li key={item}>
                      <span className={styles.afterMarker} aria-hidden="true">
                        <Check size={13} strokeWidth={2.7} />
                      </span>
                      {item}
                    </li>
                  ))}
                </ul>
                <div className={styles.journeyMini}>
                  <span>
                    <small>দিন ১</small>
                    <b>এক লাইন</b>
                  </span>
                  <ArrowRight size={15} aria-hidden="true" />
                  <span>
                    <small>দিন ১০০</small>
                    <b>টানা ৩ মিনিট</b>
                  </span>
                </div>
              </article>
            </div>

            <div className={styles.transformationExample}>
              <div className={styles.exampleWrong}>
                <span className={styles.exampleLabel}>আগে</span>
                <b>Myself Rafi.</b>
                <span className={styles.exampleCross} aria-hidden="true">
                  ×
                </span>
              </div>
              <span className={styles.exampleArrow} aria-hidden="true">
                <ArrowRight size={18} />
              </span>
              <div className={styles.exampleRight}>
                <span className={styles.exampleLabel}>এখন</span>
                <b>Hi, I&apos;m Rafi. I&apos;m from Rangpur. Nice to meet you.</b>
                <span className={styles.exampleCheck} aria-hidden="true">
                  <Check size={13} strokeWidth={2.7} />
                </span>
              </div>
            </div>

            <p className={styles.transformationReassurance}>
              <span>আপনি ইংরেজি পারেন না, এমন নয়।</span> আপনার দরকার সঠিক speaking practice.
            </p>
          </div>
        </section>

        <section className={styles.featuresSection} id="features" aria-labelledby="features-title">
          <div className={styles.featuresInner}>
            <div className={styles.featuresIntro}>
              <span className={styles.featuresEyebrow}>WHAT&apos;S INCLUDED</span>
              <h2 id="features-title" className={styles.featuresTitle}>
                কী কী পাচ্ছেন?
              </h2>
              <p className={styles.featuresDescription}>প্রথম দিন থেকেই মুখে বলা শুরু।</p>
            </div>

            <div className={styles.featureGrid}>
              <article className={styles.featureCard}>
                <div
                  className={`${styles.featureVisual} ${styles.lessonLibraryVisual}`}
                  aria-hidden="true"
                >
                  <div className={styles.libraryTopbar}>
                    <span>COURSE LIBRARY</span>
                    <span>০১ / ১০০</span>
                  </div>
                  <div className={styles.libraryList}>
                    <span className={`${styles.libraryItem} ${styles.libraryItemActive}`}>
                      <span className={styles.libraryPlay}>
                        <Play size={9} fill="currentColor" />
                      </span>
                      <span className={styles.libraryMeta}>
                        <small>LESSON 01</small>
                        <b>Hello, Me</b>
                      </span>
                    </span>
                    <span className={styles.libraryItem}>
                      <span className={styles.libraryPlay}>
                        <Play size={9} fill="currentColor" />
                      </span>
                      <span className={styles.libraryMeta}>
                        <small>LESSON 02</small>
                        <b>My Day</b>
                      </span>
                    </span>
                    <span className={styles.libraryItem}>
                      <span className={styles.libraryPlay}>
                        <Play size={9} fill="currentColor" />
                      </span>
                      <span className={styles.libraryMeta}>
                        <small>LESSON 03</small>
                        <b>Out and About</b>
                      </span>
                    </span>
                  </div>
                  <div className={styles.libraryProgress}>
                    <span />
                  </div>
                </div>
                <div className={styles.featureHeadingRow}>
                  <span className={styles.featureIndex}>01</span>
                  <span className={styles.featureTag}>EVERY DAY</span>
                </div>
                <h3 className={styles.featureTitle}>১০০টি ভিডিও লেসন</h3>
                <p className={styles.featureDescription}>
                  প্রতিদিন একটি, প্রায় ২০ মিনিট—একদম শুরু থেকে ধাপে ধাপে।
                </p>
              </article>

              <article className={styles.featureCard}>
                <div
                  className={`${styles.featureVisual} ${styles.talkbackVisual}`}
                  aria-hidden="true"
                >
                  <div className={styles.videoTopbar}>
                    <span className={styles.videoWindowDots}>
                      <i />
                      <i />
                      <i />
                    </span>
                    <span>LESSON 08 · SPEAKING PRACTICE</span>
                  </div>
                  <div className={styles.videoPrompt}>
                    <span>YOUR TURN</span>
                    <b>What would you say?</b>
                  </div>
                  <div className={styles.videoPauseRow}>
                    <span className={styles.pauseButton}>
                      <Pause size={13} fill="currentColor" />
                    </span>
                    <span>
                      <b>Pause &amp; speak</b>
                      <small>ভিডিও থামিয়ে বলুন</small>
                    </span>
                    <span className={styles.visualSoundBars}>
                      <i />
                      <i />
                      <i />
                      <i />
                      <i />
                    </span>
                  </div>
                  <div className={styles.videoProgress}>
                    <span />
                  </div>
                </div>
                <div className={styles.featureHeadingRow}>
                  <span className={styles.featureIndex}>02</span>
                  <span className={styles.featureTag}>SPEAK OUT LOUD</span>
                </div>
                <h3 className={styles.featureTitle}>টক-ব্যাক ভিডিও</h3>
                <p className={styles.featureDescription}>
                  ভিডিও থামবে, আপনি বলবেন। শুধু দেখা না, মুখে বলা।
                </p>
              </article>

              <article className={styles.featureCard}>
                <div
                  className={`${styles.featureVisual} ${styles.practiceGroundVisual}`}
                  aria-hidden="true"
                >
                  <span className={styles.practiceGroundKicker}>PRACTICE GROUND</span>
                  <div className={styles.practiceGroundPrompt}>
                    <b>আজ কী করলেন?</b>
                    <span>নিজে বলুন · আবার বলুন</span>
                  </div>
                  <div className={styles.practiceGroundMic}>
                    <Mic2 size={18} />
                    <span className={styles.practiceGroundBars}>
                      <i />
                      <i />
                      <i />
                      <i />
                      <i />
                    </span>
                  </div>
                </div>
                <div className={styles.featureHeadingRow}>
                  <span className={styles.featureIndex}>03</span>
                  <span className={styles.featureTag}>SPEAK IT YOURSELF</span>
                </div>
                <h3 className={styles.featureTitle}>Practice Ground</h3>
                <p className={styles.featureDescription}>
                  নিজে বলার অনুশীলন—প্রতিদিন একটু একটু করে মুখে বলা।
                </p>
              </article>

              <article className={styles.featureCard}>
                <div className={`${styles.featureVisual} ${styles.quizVisual}`} aria-hidden="true">
                  <div className={styles.quizSheet}>
                    <span className={styles.quizKicker}>LESSON QUIZ</span>
                    <b className={styles.quizQuestion}>Pick the natural sentence</b>
                    <span className={styles.quizOption}>
                      <i>A</i> Myself Rafi.
                    </span>
                    <span className={`${styles.quizOption} ${styles.quizOptionCorrect}`}>
                      <i>B</i> I&apos;m Rafi. <Check size={12} />
                    </span>
                  </div>
                </div>
                <div className={styles.featureHeadingRow}>
                  <span className={styles.featureIndex}>04</span>
                  <span className={styles.featureTag}>CHECK YOURSELF</span>
                </div>
                <h3 className={styles.featureTitle}>লেসন কুইজ</h3>
                <p className={styles.featureDescription}>
                  প্রতিটা লেসনের পর নিজেকে যাচাই করুন—শেখাটা পাকা করুন।
                </p>
              </article>

              <article className={styles.featureCard}>
                <div className={`${styles.featureVisual} ${styles.bookVisual}`} aria-hidden="true">
                  <span className={styles.bookIncludedBadge}>COURSE BOOK</span>
                  <Image
                    src="/programs/spoken-english-book.png"
                    alt=""
                    width={1080}
                    height={1350}
                    sizes="160px"
                    className={styles.bookCover}
                  />
                  <p className={styles.bookVisualNote}>
                    ১০ ইউনিট
                    <br />
                    ১০০ লেসন
                  </p>
                </div>
                <div className={styles.featureHeadingRow}>
                  <span className={styles.featureIndex}>05</span>
                  <span className={styles.featureTag}>VIDEO + BOOK</span>
                </div>
                <h3 className={styles.featureTitle}>কোর্সবই</h3>
                <p className={styles.featureDescription}>
                  ভিডিওতে শিখুন, বইয়ে প্র্যাকটিস করুন—১০ ইউনিট, ১০০ লেসন।
                </p>
              </article>

              <article className={styles.featureCard}>
                <div
                  className={`${styles.featureVisual} ${styles.mistakeVisual}`}
                  aria-hidden="true"
                >
                  <span className={styles.mistakeKicker}>A COMMON TRANSLATION TRAP</span>
                  <div className={styles.wrongPhrase}>
                    <span>COMMON MISTAKE</span>
                    <b>Myself Rafi</b>
                    <i>×</i>
                  </div>
                  <div className={styles.correctPhrase}>
                    <span>SAY THIS INSTEAD</span>
                    <b>I&apos;m Rafi.</b>
                    <Check size={15} />
                  </div>
                </div>
                <div className={styles.featureHeadingRow}>
                  <span className={styles.featureIndex}>06</span>
                  <span className={styles.featureTag}>SPEAK NATURALLY</span>
                </div>
                <h3 className={styles.featureTitle}>অনুবাদের ফাঁদ</h3>
                <p className={styles.featureDescription}>
                  “Myself Rafi” বলেন? পরিচিত ভুল ধরে শিখুন স্বাভাবিক ইংরেজি।
                </p>
              </article>

              <article className={styles.featureCard}>
                <div
                  className={`${styles.featureVisual} ${styles.supportVisual}`}
                  aria-hidden="true"
                >
                  <div className={styles.supportHeader}>
                    <span className={styles.supportAvatar}>
                      <Users size={17} />
                    </span>
                    <span>
                      <b>LEARNING COMMUNITY</b>
                      <small>Practice together</small>
                    </span>
                    <span className={styles.supportOnline} />
                  </div>
                  <div className={`${styles.chatBubble} ${styles.questionBubble}`}>
                    কথা বলতে গিয়ে আটকে গেলে কী করব?
                  </div>
                  <div className={`${styles.chatBubble} ${styles.replyBubble}`}>
                    ছোট বাক্য দিয়ে শুরু করুন—ধীরে ধীরে সহজ হবে।
                  </div>
                  <span className={styles.supportHelp}>
                    <MessageCircle size={13} /> LIVE SUPPORT
                  </span>
                </div>
                <div className={styles.featureHeadingRow}>
                  <span className={styles.featureIndex}>07</span>
                  <span className={styles.featureTag}>LEARN TOGETHER</span>
                </div>
                <h3 className={styles.featureTitle}>লাইভ সাপোর্ট ও কমিউনিটি</h3>
                <p className={styles.featureDescription}>
                  প্রশ্ন করুন, প্র্যাকটিস চালিয়ে যান—কখনো একা না।
                </p>
              </article>

              <article className={styles.featureCard}>
                <div
                  className={`${styles.featureVisual} ${styles.certificateVisual}`}
                  aria-hidden="true"
                >
                  <div className={styles.certificateSheet}>
                    <span className={styles.certificateEyebrow}>COURSE COMPLETION</span>
                    <span className={styles.certificateRule} />
                    <b>Spoken English</b>
                    <span className={styles.certificateSub}>Certificate of Completion</span>
                    <BadgeCheck className={styles.certificateSeal} size={30} />
                  </div>
                </div>
                <div className={styles.featureHeadingRow}>
                  <span className={styles.featureIndex}>08</span>
                  <span className={styles.featureTag}>CELEBRATE YOUR PROGRESS</span>
                </div>
                <h3 className={styles.featureTitle}>সার্টিফিকেট</h3>
                <p className={styles.featureDescription}>
                  কোর্স শেষে অর্জন করুন Completion Certificate.
                </p>
              </article>
            </div>
          </div>
        </section>

        <section className={styles.bookSection} id="book" aria-labelledby="book-title">
          <div className={styles.bookInner}>
            <div className={styles.bookStage}>
              <div className={styles.bookStageGlow} aria-hidden="true" />
              <div className={styles.bookStageGrid} aria-hidden="true" />

              <span className={styles.bookStageLabel}>
                <BookOpen size={13} aria-hidden="true" /> COURSE COMPANION
              </span>

              <div className={styles.bookMockup}>
                <div className={styles.bookShadow} aria-hidden="true" />
                <div className={styles.bookObject}>
                  <div className={styles.bookSpine} aria-hidden="true">
                    <i className={styles.bookSpineRuleTop} />
                    <span className={styles.bookSpineText}>EASY &amp; SMART</span>
                    <i className={styles.bookSpineRuleBottom} />
                  </div>
                  <div className={styles.bookPages} aria-hidden="true" />
                  <div className={styles.bookFront}>
                    <Image
                      src="/programs/spoken-english-book.png"
                      alt="Easy & Smart Spoken English Course Book cover"
                      width={2160}
                      height={2700}
                      sizes="(max-width: 767px) 300px, (max-width: 1023px) 360px, 420px"
                      className={styles.bookCoverArt}
                    />
                    <span className={styles.bookCoverSheen} aria-hidden="true" />
                  </div>
                </div>
              </div>

              <span className={styles.bookSeal} aria-hidden="true">
                <b>সাথে</b>
                <small>WITH THE COURSE</small>
              </span>
            </div>

            <div className={styles.bookCopy}>
              <span className={styles.bookEyebrow}>YOUR COURSE COMPANION</span>
              <h2 id="book-title" className={styles.bookTitle}>
                বইটা কোর্সের সাথেই পাচ্ছেন
              </h2>
              <p className={styles.bookDescription}>
                ১০ ইউনিট, ১০০ লেসন—প্রতিটা লেসনের সাথে বইয়ের পেজ মেলানো। ভিডিওতে শিখুন, বইয়ে
                প্র্যাকটিস করুন।
              </p>

              <div className={styles.bookDetails}>
                <span className={styles.bookDetailsIcon} aria-hidden="true">
                  <BookOpen size={19} />
                </span>
                <span className={styles.bookDetailsName}>
                  <small>YOUR COURSE COMPANION</small>
                  <b>Easy &amp; Smart Spoken English Course Book</b>
                </span>
                <span className={styles.bookPrice}>কোর্সের সাথে</span>
              </div>

              <div className={styles.bookPracticeFlow}>
                <span className={styles.bookFlowStep}>
                  <span className={styles.bookFlowIndex}>01</span>
                  ভিডিওতে শিখুন
                </span>
                <ArrowRight className={styles.bookFlowArrow} size={15} aria-hidden="true" />
                <span className={styles.bookFlowStep}>
                  <span className={styles.bookFlowIndex}>02</span>
                  বইয়ে প্র্যাকটিস করুন
                </span>
              </div>
            </div>
          </div>
        </section>

        <section className={styles.freeToolsSection} aria-labelledby="free-tools-title">
          <div className={styles.freeToolsInner}>
            <div className={styles.freeToolsIntro}>
              <span className={styles.freeToolsEyebrow}>FREE WITH YOUR ACCOUNT</span>
              <h2 id="free-tools-title" className={styles.freeToolsTitle}>
                অ্যাকাউন্টে ফ্রি
              </h2>
              <p className={styles.freeToolsDescription}>
                কোর্সের বাইরে—Flybridge অ্যাকাউন্ট খুললেই এই টুলগুলো ব্যবহার করতে পারবেন।
              </p>
            </div>

            <div className={styles.freeToolsGrid}>
              {freeAccountTools.map((tool) => {
                const Icon = tool.icon;
                return (
                  <article key={tool.title} className={styles.freeToolCard}>
                    <span className={styles.freeToolIcon} aria-hidden="true">
                      <Icon size={19} />
                    </span>
                    <span className={styles.freeToolCopy}>
                      <b>{tool.title}</b>
                      <span>{tool.description}</span>
                    </span>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section className={styles.outcomesSection} id="outcomes" aria-labelledby="outcomes-title">
          <div className={styles.outcomesGlow} aria-hidden="true" />
          <div className={styles.outcomesInner}>
            <div className={styles.outcomesIntro}>
              <span className={styles.outcomesEyebrow}>YOUR SPEAKING JOURNEY</span>
              <h2 id="outcomes-title" className={styles.outcomesTitle}>
                ১০০ দিন পর আপনি পারবেন
              </h2>
              <p className={styles.outcomesDescription}>
                শুধু English শেখা নয়, প্রতিদিনের পরিচিত পরিস্থিতিতে নিজের কথা প্রকাশ করতে শিখুন।
              </p>
            </div>

            <div className={styles.outcomesGrid}>
              <article className={styles.outcomeCard}>
                <div className={styles.outcomeCardTop}>
                  <span className={styles.outcomeNumber}>01</span>
                  <span className={styles.outcomeIcon} aria-hidden="true">
                    <UserRound size={21} />
                  </span>
                </div>
                <span className={styles.outcomeEnglish}>INTRODUCE YOURSELF</span>
                <h3 className={styles.outcomeCardTitle}>নিজের পরিচয় দিতে</h3>
                <p className={styles.outcomeCardDescription}>
                  নাম, এলাকা, কাজ—সহজে নিজের পরিচয় দিতে আর নতুন কারও সাথে কথা শুরু করতে।
                </p>
              </article>

              <article className={styles.outcomeCard}>
                <div className={styles.outcomeCardTop}>
                  <span className={styles.outcomeNumber}>02</span>
                  <span className={styles.outcomeIcon} aria-hidden="true">
                    <MessagesSquare size={21} />
                  </span>
                </div>
                <span className={styles.outcomeEnglish}>EVERYDAY SITUATIONS</span>
                <h3 className={styles.outcomeCardTitle}>প্রতিদিনের কাজ সারতে</h3>
                <p className={styles.outcomeCardDescription}>
                  দোকান, রেস্টুরেন্ট, রাস্তা, ডাক্তার—প্রতিদিনের পরিস্থিতিতে ইংরেজিতে কথা বলতে।
                </p>
              </article>

              <article className={styles.outcomeCard}>
                <div className={styles.outcomeCardTop}>
                  <span className={styles.outcomeNumber}>03</span>
                  <span className={styles.outcomeIcon} aria-hidden="true">
                    <Briefcase size={21} />
                  </span>
                </div>
                <span className={styles.outcomeEnglish}>WORK &amp; STUDY</span>
                <h3 className={styles.outcomeCardTitle}>কাজ আর পড়াশোনায় বলতে</h3>
                <p className={styles.outcomeCardDescription}>
                  অফিস, ক্লাস আর ইন্টারভিউ—নিজের কথা গুছিয়ে বলতে।
                </p>
              </article>

              <article className={styles.outcomeCard}>
                <div className={styles.outcomeCardTop}>
                  <span className={styles.outcomeNumber}>04</span>
                  <span className={styles.outcomeIcon} aria-hidden="true">
                    <Timer size={21} />
                  </span>
                </div>
                <span className={styles.outcomeEnglish}>SPEAK FOR THREE MINUTES</span>
                <h3 className={styles.outcomeCardTitle}>না থেমে ৩ মিনিট বলতে</h3>
                <p className={styles.outcomeCardDescription}>
                  নিজের মত দিতে, একমত-দ্বিমত জানাতে আর আটকে গেলেও কথা চালিয়ে যেতে।
                </p>
              </article>
            </div>
          </div>
        </section>

        <section
          className={styles.curriculumSection}
          id="curriculum"
          aria-labelledby="curriculum-title"
        >
          <div className={styles.curriculumGlow} aria-hidden="true" />
          <div className={styles.curriculumInner}>
            <div className={styles.curriculumAside}>
              <span className={styles.curriculumEyebrow}>YOUR 100-LESSON JOURNEY</span>
              <h2 id="curriculum-title" className={styles.curriculumTitle}>
                ১০টি ইউনিট, ধাপে ধাপে
              </h2>
              <p className={styles.curriculumDescription}>
                Hello থেকে শুরু, শেষে ৩ মিনিট না থেমে কথা বলা। প্রতি ইউনিটে ৬টি লেসন + স্টোরি, গেম,
                রিয়েল-লাইফ চ্যালেঞ্জ ও ইউনিট চেক।
              </p>

              <div className={styles.journeyCard}>
                <div className={styles.journeyCardHeader}>
                  <span>THE SPEAKING PATH</span>
                  <span>১০০ লেসন</span>
                </div>
                <div className={styles.journeyTrack} aria-hidden="true">
                  {Array.from({ length: 10 }, (_, index) => (
                    <i key={index} className={index === 0 ? styles.journeyStepActive : ""} />
                  ))}
                </div>
                <div className={styles.journeyEndpoints}>
                  <span>HELLO, ME</span>
                  <ArrowRight size={14} aria-hidden="true" />
                  <span>REAL-LIFE CONFIDENCE</span>
                </div>
              </div>
            </div>

            <SpokenEnglishCurriculum />
          </div>
        </section>

        <section className={styles.methodSection} id="method" aria-labelledby="method-title">
          <div className={styles.methodInner}>
            <div className={styles.methodIntro}>
              <span className={styles.methodEyebrow}>DON&apos;T TRANSLATE, JUST EXPRESS</span>
              <h2 id="method-title" className={styles.methodTitle}>
                শুধু দেখবেন না, মুখে বলবেন
              </h2>
              <p className={styles.methodDescription}>
                প্রথম দিন থেকেই পুরো বাক্য মুখে বলার অভ্যাস। মাথায় অনুবাদ করার বদলে পরিস্থিতি দেখে
                সরাসরি Express করা—ধাপে ধাপে, প্রতিদিন একটু করে।
              </p>
            </div>

            <div className={styles.methodShift}>
              <span className={styles.methodShiftBefore}>
                <i aria-hidden="true">×</i> মাথায় অনুবাদ = আটকে যাওয়া
              </span>
              <span className={styles.methodShiftArrow} aria-hidden="true">
                <ArrowRight size={16} />
              </span>
              <span className={styles.methodShiftAfter}>
                <span className={styles.methodShiftCheck} aria-hidden="true">
                  <Check size={12} strokeWidth={2.8} />
                </span>
                Express = কথা চলে
              </span>
            </div>

            <div className={styles.methodSteps}>
              <article className={styles.methodStep}>
                <span className={styles.methodStepIcon}>
                  <Play size={16} fill="currentColor" aria-hidden="true" />
                </span>
                <span className={styles.methodStepNumber}>01 · দেখুন</span>
                <h3>একটা বাস্তব পরিস্থিতি</h3>
                <p>অফিসের প্রথম দিন, দোকান, রিকশা—যেটা প্রতিদিন লাগে।</p>
              </article>
              <span className={styles.methodStepConnector} aria-hidden="true">
                <ArrowRight size={17} />
              </span>
              <article className={styles.methodStep}>
                <span className={styles.methodStepIcon}>
                  <Pause size={16} fill="currentColor" aria-hidden="true" />
                </span>
                <span className={styles.methodStepNumber}>02 · শিখুন</span>
                <h3>পুরো বাক্যটা শিখুন</h3>
                <p>শব্দে শব্দে অনুবাদ না করে পুরো বাক্য।</p>
              </article>
              <span className={styles.methodStepConnector} aria-hidden="true">
                <ArrowRight size={17} />
              </span>
              <article className={styles.methodStep}>
                <span className={styles.methodStepIcon}>
                  <MessageCircle size={17} aria-hidden="true" />
                </span>
                <span className={styles.methodStepNumber}>03 · বলুন</span>
                <h3>জোরে বলুন</h3>
                <p>নিজের জীবনের কথা দিয়ে, নিজের গলায় জোরে।</p>
              </article>
            </div>

            <SpeakingLessonPreview />

            <aside className={styles.authorCard} aria-labelledby="author-title">
              <div className={styles.authorPortrait} aria-hidden="true">
                <span>AR</span>
                <small>১৪ বছর</small>
              </div>
              <div className={styles.authorCopy}>
                <span className={styles.authorEyebrow}>MEET YOUR INSTRUCTOR</span>
                <h3 id="author-title" className={styles.authorName}>
                  Ahmed Rasel
                </h3>
                <p className={styles.authorRole}>Founder &amp; CEO, Flybridge Education Group</p>
                <p className={styles.authorBio}>
                  ১৪ বছর ধরে ইংরেজি শেখাচ্ছেন। USA-তে ভাষা শিক্ষাদানে বিশেষ প্রশিক্ষণ, এবং IDP-এর
                  IELTS “Train the Trainer” প্রোগ্রাম Andrew Thomas-এর সাথে সম্পন্ন করেছেন। Dream
                  Language Institute (DLI), Sylhet-এর প্রতিষ্ঠাতা।
                </p>
              </div>
            </aside>
          </div>
        </section>

        <section
          className={styles.reviewsSection}
          id="student-feedback"
          aria-labelledby="reviews-title"
        >
          <div className={styles.reviewsInner}>
            <div className={styles.reviewsIntro}>
              <span className={styles.reviewsEyebrow}>FACEBOOK · PAGE &amp; BOOK REVIEWS</span>
              <h2 id="reviews-title" className={styles.reviewsTitle}>
                Facebook পেজ আর বই নিয়ে শিক্ষার্থীদের মতামত
              </h2>
              <p>
                ২০২০–২০২১ সালে Facebook পেজ আর বই নিয়ে শেয়ার করা মন্তব্য — নতুন ১০০-দিনের কোর্সের
                রিভিউ নয়।
              </p>
            </div>

            <div className={styles.facebookReviewFeed}>
              {socialMediaReviews.map((review) => (
                <article key={review.id} className={styles.facebookReviewCard}>
                  <header className={styles.facebookReviewHeader}>
                    <span className={styles.facebookReviewInitial} aria-hidden="true">
                      {Array.from(review.name.trim())[0] || "শি"}
                    </span>
                    <div className={styles.facebookReviewMeta}>
                      <strong>{review.name}</strong>
                      <span>Facebook পেজ / বই সম্পর্কে মন্তব্য</span>
                      <time dateTime={review.dateTime}>{review.date} · Facebook</time>
                    </div>
                    <span className={styles.facebookReviewMark} aria-label="Facebook">
                      f
                    </span>
                  </header>
                  <p className={styles.facebookReviewText}>{review.text}</p>
                  <footer className={styles.facebookReviewFooter}>
                    <span>
                      <ThumbsUp size={15} fill="currentColor" aria-hidden="true" />
                      Facebook comment
                    </span>
                    <span>Page / book</span>
                  </footer>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section
          id="faq"
          className="px-[clamp(20px,4.5vw,56px)] py-[clamp(56px,7vw,88px)]"
          style={{ background: "#F7FAF8" }}
          aria-labelledby="spoken-faq-title"
        >
          <div className="mx-auto max-w-[980px]">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.24em] text-[#059669]">
              FAQ
            </span>
            <h2
              id="spoken-faq-title"
              className="mt-3 font-display text-[clamp(24px,2.8vw,32px)] font-semibold"
              style={{ color: "#0B1B3A" }}
            >
              কোর্স সম্পর্কে প্রশ্ন
            </h2>
            <div className="mt-8 grid gap-3 md:grid-cols-2">
              {[
                {
                  q: "কার জন্য এই কোর্স?",
                  a: "যাঁরা ইংরেজি বোঝেন কিন্তু বলতে গেলে আটকে যান। শুরু একদম প্রথম থেকে (A1), শেষ A2-তে।",
                },
                {
                  q: "প্রতিদিন কত সময় দিতে হবে?",
                  a: "প্রায় ২০ মিনিট, প্রতিদিন একটি লেসন।",
                },
                {
                  q: "আগে চেষ্টা করে পারিনি, এটা কি আলাদা?",
                  a: "হ্যাঁ। এখানে গ্রামার মুখস্থ না, প্রথম দিন থেকেই পুরো বাক্য মুখে বলা। মেথড: Don't Translate, Just Express.",
                },
                {
                  q: "কীভাবে অ্যাক্সেস পাব?",
                  a: "flybridgeedu.com-এ অ্যাকাউন্ট খুলে ভর্তি হলে ড্যাশবোর্ডে সব লেসন পাবেন।",
                },
                {
                  q: "সাপোর্ট কীভাবে পাব?",
                  a: "লাইভ সাপোর্ট আর লার্নার কমিউনিটি, সঙ্গে support@flybridgeedu.com।",
                },
                {
                  q: "বই কি সাথে পাব?",
                  a: "হ্যাঁ—কোর্সবই কোর্সের সাথে থাকছে। ভিডিওর সাথে মিলিয়ে বইয়ে প্র্যাকটিস করবেন।",
                },
              ].map((item) => (
                <details
                  key={item.q}
                  className="rounded-2xl border bg-white px-5 py-4"
                  style={{ borderColor: "#E7EAF2" }}
                >
                  <summary
                    className="cursor-pointer font-display text-[15px] font-semibold list-none [&::-webkit-details-marker]:hidden"
                    style={{ color: "#0B1B3A" }}
                  >
                    {item.q}
                  </summary>
                  <p className="mt-3 text-[14px] leading-[1.8]" style={{ color: "#5B6478" }}>
                    {item.a}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section
          className={styles.finalCtaSection}
          id="final-enrollment"
          aria-labelledby="final-cta-title"
        >
          <div className={styles.finalCtaGlow} aria-hidden="true" />
          <div className={styles.finalCtaInner}>
            <span className={styles.finalCtaEyebrow}>YOUR NEXT STEP</span>
            <h2 id="final-cta-title" className={styles.finalCtaTitle}>
              {enrolled
                ? "আপনার শেখার যাত্রা চালিয়ে যান"
                : "অনুবাদে নয়, অনুভবেই ইংরেজি শিখবে পুরো বাংলাদেশ।"}
            </h2>
            <p className={styles.finalCtaDescription}>
              {enrolled
                ? "যেখান থেকে থেমেছিলেন, সেখান থেকেই আবার শুরু করুন।"
                : "দিনে মাত্র ২০ মিনিট, এক লেসন করে—আজই শুরু করুন নিজের কথা ইংরেজিতে প্রকাশ করার প্র্যাকটিস।"}
            </p>
            <div
              className="mt-5 inline-flex items-center gap-2 rounded-full border px-4 py-2 text-[13px] font-semibold"
              style={{ borderColor: "rgba(255,255,255,0.28)", color: "#fff" }}
            >
              <span style={{ opacity: 0.75 }}>কোর্স ফি</span>
              <strong className="text-[15px]">{price}</strong>
            </div>
            <TrackedEnrollmentLink
              id="spoken-english-final-cta"
              className={styles.finalCtaButton}
              href={ctaHref}
              eventName="spoken_english_final_cta_click"
            >
              {enrolled ? "কোর্সে ফিরে যান" : "আজই শুরু করুন"}
              <ArrowRight size={17} aria-hidden="true" />
            </TrackedEnrollmentLink>
            <p className={styles.finalCtaTrust}>
              <Check size={14} aria-hidden="true" /> সাথে সাথে অ্যাক্সেস <i /> লাইভ সাপোর্ট
            </p>
          </div>
        </section>
      </main>
      <SpokenEnglishReviewToasts reviews={socialMediaReviews.slice(1)} />
      <SpokenEnglishMobileBar href={ctaHref} enrolled={enrolled} />
    </>
  );
}
