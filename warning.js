// What both pages say when villages are running out of food, and what the painted page says when they ask you for
// something. famine.py and faith.py decide when.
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

// Who's waiting for you to do something, because they ran a current through you or asked you a question. question finds what they asked.
export function waitingLine(villages, question) {
  const watching = villages.filter(v => v.current !== null).map(v => v.name), asked = villages.filter(v => v.question !== null);
  return [watching.length && `${NAMES.format(watching)} ran a current through you, and ${watching.length > 1 ? "they're" : "it's"} watching to see what you do.`,
    ...asked.map(v => `${v.name} is asking you, “${question(v)}”`)].filter(Boolean).join(" ");
}

const ASKS = {
  "the Giver": { one: "is asking you for rain", many: "are asking you for rain", unless: "If it doesn't rain" },
  "the Angry One": { one: "is leaving out bread so that you'll stay still", many: "are leaving out bread so that you'll stay still", unless: "If you hurt them again" },
  "the Sleeper": { one: "is ringing a bell to wake you", many: "are ringing bells to wake you", unless: "If you do nothing" },
};
// What the villages want from you this year, as one line. patience is how often each building can fail in a row.
export function asksLine(villages, patience) {
  const asking = villages.filter(v => v.faith && v.asked !== null), lines = [];
  for (const [faith, words] of Object.entries(ASKS)) {
    const same = asking.filter(v => v.faith === faith), last = same.filter(v => v.missed === patience[v.holy] - 1);
    if (!same.length) continue;
    const [v] = same, done = v.rites - 1, alone = asking.length === 1;
    lines.push(`${NAMES.format(same.map(v => v.name))} ${same.length > 1 ? words.many : words.one}${alone && v.rules.length ? `, ${NAMES.format(v.rules)}` : ""}.${alone && done ? done === 1 ? v.worked ? " They think it worked last time." : " It didn't work last time." : ` They think it's worked ${v.worked} time${v.worked === 1 ? "" : "s"} out of ${done}.` : ""}`);
    if (last.length) lines.push(`${words.unless}, ${last.length === same.length ? "they'll" : `${NAMES.format(last.map(v => v.name))} will`} give up on ${faith}.`);
  }
  return lines.join(" ");
}
