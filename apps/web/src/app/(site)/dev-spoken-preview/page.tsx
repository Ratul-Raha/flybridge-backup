import { SpokenEnglishLanding } from "@/components/spoken-english-landing";

export const metadata = { robots: { index: false, follow: false } };

export default function SpokenEnglishPreview() {
  return (
    <SpokenEnglishLanding
      enrolled={false}
      studentCount={10000}
      studentAvatars={[
        { name: "রাফি", avatar: null },
        { name: "সাদিয়া", avatar: null },
        { name: "তানভীর", avatar: null },
        { name: "নুসরাত", avatar: null },
      ]}
      price="৳999"
    />
  );
}
