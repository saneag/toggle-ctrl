import { Download } from "lucide-react";

import { Button } from "../ui/button.js";
import { DocsCodeBlock } from "./docs-code-block.js";
import { DocsSection } from "./docs-section.js";

const pseudocode = `evaluate(toggle, user):
  if not toggle.enabled:                  return off
  if toggle.targeting is null:            return on
  if user.key in targeting.denyKeys:      return off
  if user.key in targeting.allowKeys:     return on

  bucket = murmur3_32(utf8(toggle.id + ":" + user.key), seed 0) mod 10000

  for rule in targeting.rules (in order):
    if every condition in rule.conditions matches user:
      if rule.outcome is "on":            return on
      if rule.outcome is "off":           return off
      if rule.outcome is "rollout":       return bucket < round(percentage * 100)

  return bucket < round(targeting.defaultRollout * 100)`;

const operators = [
  ["equals", "The attribute is one of the values."],
  ["in", "Same as equals."],
  ["notEquals", "The attribute is none of the values."],
  ["contains", "The attribute contains at least one value as text."],
  ["startsWith", "The attribute starts with at least one value."],
  ["endsWith", "The attribute ends with at least one value."],
];

export function DocsEvaluationPage() {
  return (
    <>
      <div className="flex flex-col gap-3">
        <h1 className="text-3xl font-semibold">Evaluation algorithm</h1>
        <p className="text-muted-foreground">
          Everything you need to evaluate flags in your own backend with the data from{" "}
          <code>GET /rules</code>. A correct port gives the same answer as Toggle Ctrl for every
          user.
        </p>
      </div>

      <DocsSection id="steps" title="Steps">
        <p>
          Evaluate each toggle from <code>/rules</code> separately. The first step that applies
          decides.
        </p>
        <DocsCodeBlock label="pseudocode" code={pseudocode} />
        <ul className="list-disc pl-6">
          <li>
            A toggle that is off in the environment is off for everyone, and its targeting is
            ignored.
          </li>
          <li>
            Deny wins over allow. Keys are compared exactly, with the same upper and lower case.
          </li>
          <li>
            A rule matches only when all of its conditions match. A rule with an outcome of{" "}
            <code>rollout</code> that does not include the user still ends the evaluation: later
            rules are not tried.
          </li>
          <li>
            The user key is trimmed of leading and trailing spaces before use, as the server does.
          </li>
        </ul>
      </DocsSection>

      <DocsSection id="conditions" title="Conditions">
        <p>
          A condition has an <code>attribute</code>, an <code>operator</code>, and a list of{" "}
          <code>values</code>. The user's attribute value is converted to text first: numbers and
          booleans become their usual text (<code>42</code>, <code>true</code>). Comparison is
          case-sensitive. A user without the attribute never matches, even for{" "}
          <code>notEquals</code>.
        </p>
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted">
              <tr>
                <th className="p-3">Operator</th>
                <th className="p-3">Matches when</th>
              </tr>
            </thead>
            <tbody>
              {operators.map(([operator, meaning]) => (
                <tr key={operator} className="border-t">
                  <td className="p-3 font-mono">{operator}</td>
                  <td className="p-3">{meaning}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DocsSection>

      <DocsSection id="rollout" title="Percentage rollouts">
        <ul className="list-disc pl-6">
          <li>
            Build the text <code>toggleId:userKey</code> with the toggle <code>id</code> from{" "}
            <code>/rules</code> (not its name).
          </li>
          <li>Encode it as UTF-8 bytes.</li>
          <li>
            Hash the bytes with MurmurHash3 x86 32-bit and seed 0, as an unsigned 32-bit number.
          </li>
          <li>The bucket is the hash modulo 10,000, so a bucket is a number from 0 to 9,999.</li>
          <li>
            A percentage includes the user when <code>bucket &lt; round(percentage * 100)</code>.
            Percentages have at most two decimals. Round halves up.
          </li>
        </ul>
        <p>
          The same user always lands in the same bucket for the same toggle, so raising a percentage
          only adds users.
        </p>
      </DocsSection>

      <DocsSection id="golden" title="Test vectors">
        <p>
          <code>golden.json</code> lets you check your port. It has three lists:
        </p>
        <ul className="list-disc pl-6">
          <li>
            <code>hashes</code>: <code>input</code>, <code>seed</code>, and the expected{" "}
            <code>hash</code>. Includes empty text, accents, emoji, and long input.
          </li>
          <li>
            <code>buckets</code>: <code>toggleId</code>, <code>userKey</code>, and the expected{" "}
            <code>bucket</code>.
          </li>
          <li>
            <code>evaluations</code>: a <code>toggle</code> (as in <code>/rules</code>), a{" "}
            <code>user</code>, and the <code>expected</code> value and reason.
          </li>
        </ul>
        <p>Your port is correct when it matches every entry.</p>
        <div>
          <Button asChild>
            <a href="/docs/golden.json" download="golden.json">
              <Download />
              Download golden.json
            </a>
          </Button>
        </div>
      </DocsSection>
    </>
  );
}
