import type { JourneyEntry, JourneyType, PortfolioLabels, ThemeImage } from "../../lib/content/types";
import { JourneyFilters } from "../interactive/PortfolioControls";
import { SectionFrame } from "../layout/SectionFrame";
import { Sketch } from "../shared/Sketch";

interface JourneySectionProps {
  readonly title: string;
  readonly entries: readonly JourneyEntry[];
  readonly labels: Readonly<Pick<PortfolioLabels, JourneyType | "present" | "all">>;
  readonly bridge?: ThemeImage;
}

export function JourneySection({ title, entries, labels, bridge }: JourneySectionProps) {
  const { education, experience, all } = labels;
  return (
    <SectionFrame id="journey" title={title} artwork={<Sketch kind="bridge" asset={bridge} />}>
      <JourneyFilters labels={{ education, experience, all }} entries={entries.map(entry => {
        const end = entry.current && entry.startDate ? labels.present : entry.endDate;
        return { id: entry.id, type: entry.type, content: (
          <article>
            <strong>{labels[entry.type]}</strong>
            <h3>{entry.title}</h3>
            <p>{entry.place}</p>
            {(entry.startDate || end) && <em>{[entry.startDate, end].filter(Boolean).join(" – ")}</em>}
            {entry.description && <p>{entry.description}</p>}
          </article>
        ) };
      })} />
    </SectionFrame>
  );
}
