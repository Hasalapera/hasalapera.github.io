import type { JourneyEntry, JourneyType, PortfolioLabels } from "../../lib/content/types";
import s from "../../app/page.module.css";

interface JourneySectionProps {
  readonly title: string;
  readonly entries: readonly JourneyEntry[];
  readonly labels: Readonly<Pick<PortfolioLabels, JourneyType | "present">>;
}

export function JourneySection({ title, entries, labels }: JourneySectionProps) {
  return (
    <section id="journey" className={s.story}>
      <h2>{title}</h2>
      {entries.map(entry => {
        const end = entry.current && entry.startDate ? labels.present : entry.endDate;
        return (
          <article key={entry.id}>
            <em>
              {labels[entry.type]}{" "}
              {[entry.startDate, end].filter(Boolean).join(" – ")}
            </em>
            <h3>{entry.title}</h3>
            {entry.place}
            <p>{entry.description}</p>
          </article>
        );
      })}
    </section>
  );
}
