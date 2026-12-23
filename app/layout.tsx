import "@fontsource-variable/inter";
import "@fontsource-variable/space-grotesk";
import "@fontsource-variable/caveat";
import data from "../content/portfolio.json";
import "./globals.css";

export const metadata = {
  title: data.name + " | " + data.headline.join(" × "),
  description: data.about,
};
const init = `try{const t=localStorage.getItem("hp-theme");if(t==="dark"||t==="light")document.documentElement.dataset.theme=t}catch{}`;
export default function Layout({ children }: { children: React.ReactNode }) {
  const colors = Object.entries(data.theme)
    .flatMap(([mode, values]) =>
      values.map((color, i) => {
        if (!/^#[0-9a-f]{6}$/i.test(color)) throw Error("Invalid color");
        return "--" + mode + i + ":" + color;
      }),
    )
    .join(";");
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <style>{":root{" + colors + "}"}</style>
        <script dangerouslySetInnerHTML={{ __html: init }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
