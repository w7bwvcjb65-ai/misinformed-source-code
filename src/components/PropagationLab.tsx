import type { SpreadStats } from "@/gameTypes";
import { simulatedPopulation } from "@/spreadSimulation";

type PropagationLabProps = {
  stats: SpreadStats;
};

type SquareState = "unreached" | "reached" | "fact-checked" | "corrected";

const squareCount = 100;
const peoplePerSquare = simulatedPopulation / squareCount;

const squareStyles: Record<SquareState, string> = {
  unreached: "bg-[var(--surface-soft)]",
  reached: "bg-[var(--red)]",
  "fact-checked": "bg-[var(--blue-bright)]",
  corrected: "bg-[var(--green)]",
};

const legend: { state: Exclude<SquareState, "unreached">; label: string }[] = [
  { state: "reached", label: "Saw the claim" },
  { state: "fact-checked", label: "Saw the fact-check" },
  { state: "corrected", label: "Received the correction" },
];

function getSquareState(index: number, stats: SpreadStats): SquareState {
  const firstPerson = index * peoplePerSquare;
  if (firstPerson < stats.correctionReached) return "corrected";
  if (firstPerson < stats.factCheckReach) return "fact-checked";
  if (firstPerson < stats.reached) return "reached";
  return "unreached";
}

export function PropagationLab({ stats }: PropagationLabProps) {
  const squares = Array.from({ length: squareCount }, (_, index) => getSquareState(index, stats));

  return (
    <figure className="flex flex-col gap-4 rounded-[15px] border border-[var(--line)] bg-[var(--surface)] p-5">
      <div className="grid grid-cols-10 gap-1" aria-hidden="true">
        {squares.map((state, index) => (
          <span key={index} className={`aspect-square rounded-[2px] transition-colors duration-500 ${squareStyles[state]}`} />
        ))}
      </div>
      <figcaption className="flex flex-col gap-3 text-sm text-[var(--muted)]">
        <p>
          Each square represents 10 simulated people. {stats.reached} of {simulatedPopulation} received the claim.
        </p>
        <ul className="flex flex-wrap gap-x-5 gap-y-2">
          {legend.map((item) => (
            <li key={item.state} className="flex items-center gap-2">
              <span className={`size-3 rounded-[2px] ${squareStyles[item.state]}`} aria-hidden="true" />
              {item.label}
            </li>
          ))}
        </ul>
      </figcaption>
    </figure>
  );
}
