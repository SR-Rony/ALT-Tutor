import {
  HomeExploreSubjects,
  HomeFeaturedCourses,
  HomeHero,
  HomeHowItWorks,
} from "@/components/public/home";

export default function HomePage() {
  return (
    <>
      <HomeHero />
      <HomeExploreSubjects />
      <HomeFeaturedCourses />
      <HomeHowItWorks />
    </>
  );
}
