import { useState } from "react";
import "nowind-ui/roles.css";
import clsx from "clsx";
import { cn } from "./cn";
import { Button } from "./button";

type Tone = "accent-1" | "danger";
const tag = /<div class="bg-neutral-7">/g;
const markup = "<span class='fg-neutral-5'>not JSX</span>";
const id = <T,>(x: T): T => x;

export function Good({ tone, small, items, rest }: { tone: Tone; small: boolean; items: string[]; rest: object }) {
  const [on, setOn] = useState<boolean>(false);
  const few = items.length < 3 && id(tag) !== null && markup.length > 0;
  return (
    <>
      <main className="flex flex-col gap-6 p-6">
        <div className="p-6 rounded-md border border-neutral-6 bg-neutral-1 space-y-4">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold fg-neutral-12">Profile</h2>
            <p className="text-base fg-neutral-11">Your name as others see it.</p>
          </div>
          <div>
            <label htmlFor="good-name" className="block text-sm font-medium">Name</label>
            <input id="good-name" type="text" className="h-8 px-cap rounded-sm border border-transparent bg-neutral-a2 w-full" />
          </div>
          <div className="flex items-center gap-2">
            <button type="button" aria-pressed={on} onClick={() => setOn(!on)} className={clsx("inline-flex items-center h-8 px-cap rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 hover:fg-accent-1-11", "pressed:bg-accent-1-9 pressed:fg-accent-1-contrast text-base font-medium")}><span>Pin</span></button>
            <button type="submit" className="btn btn-primary"><span>Save</span></button>
            <button type="button" className="btn btn-sm btn-secondary"><span>Reset</span></button>
          </div>
        </div>
        <p className={cn("text-base fg-neutral-12", small && "text-sm", { "fg-neutral-11": few })}>Alternatives are never paired</p>
        <p className={`text-base fg-${tone}-11`}>A pattern is skipped</p>
        <p className={`text-base ${small ? "fg-neutral-11" : "fg-neutral-12"}`}>Each branch is checked alone</p>
        <p className={tone === "danger" ? "fg-danger-11" : "fg-neutral-12"}>An expression it can't read is counted</p>
        <div className="p-surface md:p-surface">The roles pack is imported</div>
        <Button {...rest} className="transition pressed:bg-accent-1-9">A component's attributes aren't seen</Button>
        <ul className="space-y-1">
          {items.map((item) => <li key={item} className="text-base fg-neutral-12">{item}</li>)}
        </ul>
      </main>
    </>
  );
}
