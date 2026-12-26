import s from "../../app/page.module.css";

interface AboutSectionProps {
  readonly title: string;
  readonly biography?: string;
  readonly interests: readonly string[];
}

export function AboutSection({ title, biography, interests }: AboutSectionProps) {
  return (
    <section id="about" className={s.story}>
      <h2>{title}</h2>
      {biography && <p>{biography}</p>}
      {interests.length > 0 && <em>{interests.join("   /   ")}</em>}
    </section>
  );
}
