import { useState } from "react";
import Hero from "../components/Hero";
import Works, { type Filter } from "../components/Works";

export default function Home() {
  const [filter, setFilter] = useState<Filter>("All");

  const scrollToWorks = () => {
    const works = document.getElementById("works");
    works?.scrollIntoView({ behavior: "smooth" });
    works?.focus({ preventScroll: true });
  };

  return (
    <>
      <Hero onCue={scrollToWorks} />
      <Works filter={filter} onFilter={setFilter} />
    </>
  );
}