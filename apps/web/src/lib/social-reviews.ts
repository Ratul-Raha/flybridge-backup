export type SocialMediaReview = {
  id: string;
  name: string;
  date: string;
  dateTime: string;
  text: string;
  source: "facebook";
  /** Link to the original public post/comment, when one is available. */
  url?: string;
  /** Screenshot of the original comment. Opens in the page lightbox. */
  image?: string;
};

export const socialMediaReviews: SocialMediaReview[] = [
  {
    id: "mohammad-dulal",
    name: "Mohammad Dulal",
    date: "February 9, 2021",
    dateTime: "2021-02-09",
    source: "facebook",
    text: "আপনার ভিডিও গুলো দেখে আমার অনেক উপকার হয়েছে, আপনার কাছে আমি চীর কৃতজ্ঞ থাকব, আশা করি অন্যরা ও উপকৃত হবে, দোয়া করি আল্লাহ যেন আপনাকে সবসময় সুস্থ রাখেন",
  },
  {
    id: "subrato-shil-shuvro",
    name: "Subrato Shil Shuvro",
    date: "February 9, 2021",
    dateTime: "2021-02-09",
    source: "facebook",
    text: "wonderful presentation Brother.",
  },
  {
    id: "pritom-goswami",
    name: "Pritom Goswami",
    date: "February 9, 2021",
    dateTime: "2021-02-09",
    source: "facebook",
    text: "I watch the videos of Ahmed Rasel sir almost daily.This page is very helpful for those who want to actually learn English.What I like most in Ahmed Rasel sir,his presentation skill.In a word,it's just amazing!He makes the lessons easier and I never feel bored during his lessons.I am wishing his success.\nSo, I will highly recommend this page for the English learners.\nThank you.",
  },
  {
    id: "abu-hurayra",
    name: "Abu Hurayra",
    date: "February 8, 2021",
    dateTime: "2021-02-08",
    source: "facebook",
    text: "Once upon a time, English was a scary thing. But your short videos have given me the courage to overcome the fear of English. You are one of the best English teacher. You are a Sylheti man. Thinking about it makes me proud as a SylhetI.\n Love you sir.\nMay Allah keep you always mentally and physically healthy.",
  },
  {
    id: "md-redwan",
    name: "Md Redwan",
    date: "February 8, 2021",
    dateTime: "2021-02-08",
    source: "facebook",
    text: "আমি মনে করি এটা ইংলিশ স্পোকেনের সবচেয়ে ভালো কোর্স।",
  },
  {
    id: "samiul-imran",
    name: "সামিউল ইমরান",
    date: "February 8, 2021",
    dateTime: "2021-02-08",
    source: "facebook",
    text: "ইংরেজি নিয়ে আমি বরাবরই হতাশ এবং ব্যর্থ। তবে ইতিমধ্যে আপনার কিছু ভিডিও দেখে মনে হচ্ছে যে, না আমাকে দিয়েও ইংরেজি শিখা সম্ভব। যেটা আগে কখনো উপলব্ধি করতে পারিনি।",
  },
  {
    id: "nayan-sharif",
    name: "Nayan Sharif",
    date: "February 7, 2021",
    dateTime: "2021-02-07",
    source: "facebook",
    text: "I have come to learn many of English basics from DLI wiith honorable Ahmed Rasel sir..\nI stayed,I stay and I'll stay with DLI for my betterment..❤️\nI hope for the best and will be prepared for all Inshallah with your learning page,dear Ahmed Rasel sir...",
  },
  {
    id: "salah-uddin-tareq",
    name: "Salah Uddin Tareq",
    date: "February 7, 2021",
    dateTime: "2021-02-07",
    source: "facebook",
    text: "Your videos have changed a lot in my life.I feel lucky to have found a guardian like you. May Allah grant you long life in good health.",
  },
  {
    id: "monsur-ali",
    name: "Monsur Ali",
    date: "February 7, 2021",
    dateTime: "2021-02-07",
    source: "facebook",
    text: "It's a platform of learning English in an easiest way.There are a lot of elements to acquire from every videos.Excellent way of presentation by the author make it possible more easier. I love it very much...really you deserve ★★★★★.",
  },
  {
    id: "ma-bari-talukder",
    name: "M.A Bari Talukder",
    date: "June 11, 2020",
    dateTime: "2020-06-11",
    source: "facebook",
    text: "Amar natir jonne kinlam boi ti. thanks baba",
  },
  {
    id: "rajon-ahmed-rajon",
    name: "Rajon Ahmed Rajon",
    date: "June 11, 2020",
    dateTime: "2020-06-11",
    source: "facebook",
    text: "Amazing book you have made. Thanks for being sujch an inspiration for me Sir.",
  },
];
