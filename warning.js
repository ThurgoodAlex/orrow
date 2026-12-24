// What both pages say when villages are running out of food. famine.py decides when to say it.
const NAMES = new Intl.ListFormat("en");

// The warnings from famine.py as one line, or "" when nobody is short of food.
export function famineLine(warnings) {
  const line = (list, says) => list.length ? `${NAMES.format(list.map(w => w.village))} ${list.length > 1 ? says[1] : says[0]}.` : "";
  const count = w => w.alive === 1 ? "the last person" : `${w.at_risk === w.alive ? "all" : `${w.at_risk} of`} ${w.alive}${warnings.length > 1 ? "" : " people"}`;
  const risk = warnings.map(w => `${count(w)}${warnings.length > 1 ? ` in ${w.village}` : ""}`);
  if (!risk.length) return "";
  return [
    line(warnings.filter(w => w.asks), ["is begging you for food", "are begging you for food"]),
    line(warnings.filter(w => !w.asks), ["is running out of food", "are running out of food"]),
    `One more bad harvest could starve ${NAMES.format(risk)}.`,
  ].filter(Boolean).join(" ");
}
