import input from "../../content/portfolio.json";
import { validatePortfolioContent } from "./validate";

// Validate the static import once per module instance, outside React renders.
const result = validatePortfolioContent(input);
if (!result.success) {
  const details = result.errors.map(e => e.path + " " + e.code + " " + e.message);
  throw Error(["Invalid portfolio content", ...details].join("\n"));
}

export const portfolio = result.data;
