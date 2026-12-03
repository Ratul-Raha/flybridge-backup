import { Nav } from "@/components/nav";
import { Hero } from "@/components/hero";
import { PartnersStrip } from "@/components/partners-strip";
import { SuccessStories } from "@/components/success-stories";
import { Programs } from "@/components/programs";
import { PublicLeaderboard } from "@/components/public-leaderboard";
import { getTotalUsers } from "@/lib/site-stats";

// Public landing content is fine to lag a few minutes; longer ISR windows mean
// far fewer regenerations (and far less Fast Origin Transfer) on a hot route.
export const revalidate = 300;

export default async function HomePage() {
  const totalUsers = await getTotalUsers();

  return (
    <>
      <Nav />
      <main>
        <Hero userCount={totalUsers} />
        <PartnersStrip />
        <Programs />
        <PublicLeaderboard />
        <SuccessStories userCount={totalUsers} />
      </main>
    </>
  );
}
