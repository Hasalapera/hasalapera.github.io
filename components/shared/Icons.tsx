import type { SVGProps } from "react";

const icons = {
  home: "M3 10L12 3L21 10V21H15V14H9V21H3Z",
  about: "M8 7a4 4 0 1 0 8 0a4 4 0 1 0 -8 0M4 21a8 7 0 0 1 16 0",
  journey:
    "M5 8a2.5 2.5 0 1 0 0-5a2.5 2.5 0 1 0 0 5M5 8v2q0 2 2 2h10q2 0 2 2v2M19 16a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5",
  contact: "M2 5H22V19H2ZM2 5L12 13L22 5",
  theme: "M20 15A9 9 0 0 1 9 4A9 9 0 1 0 20 15Z",
  sun: "M7 12a5 5 0 1 0 10 0a5 5 0 1 0-10 0M12 1v2M12 21v2M1 12h2M21 12h2M4 4l2 2M18 18l2 2M4 20l2-2M18 6l2-2",
};

interface IconProps {
  readonly id: keyof typeof icons;
}

const svgProps = {
  width: "21",
  height: "21",
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: "1.6",
  strokeLinejoin: "round",
  strokeLinecap: "round",
  "aria-hidden": true,
} satisfies SVGProps<SVGSVGElement>;

export function Icon({ id }: IconProps) {
  return (
    <svg {...svgProps}>
      <path d={icons[id]} />
    </svg>
  );
}
