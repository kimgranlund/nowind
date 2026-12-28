import "nowind-ui/core.css";
import clsx from "clsx";
import { cn } from "./cn";
export default function Bad(): JSX.Element { return (
<main className="flex flex-col gap-6 p-6">
  <p className={"text-base fg-neutral-12 txt-lg"}>Undefined class</p> {/* expect: undefined-class */}
  <div className={clsx("p-surface md:p-surface")}>Roles pack not linked</div> {/* expect: undefined-class */} {/* expect: undefined-class */}
  <div className="gap-gutter md:px-control hover:h-control">Removed classes</div> {/* expect: undefined-class */} {/* expect: undefined-class */} {/* expect: undefined-class */}
  <div className={`flex grid`}>Same property</div> {/* expect: same-property */}
  <div className={cn("rounded-md", "corner-round corner-squircle")}>Two curves on one corner</div> {/* expect: same-property */}
  <div className={cn("p-4", 'px-2')}>Padding on one side twice</div> {/* expect: same-property */}
  <span className="transition pressed:fg-accent-1-12">Pressed with no aria-pressed</span> {/* expect: variant-attribute */}
  <div className='bg-neutral-7 p-4' /> {/* expect: step-by-job */}
  <p className="fg-neutral-5">Text off its step</p> {/* expect: step-by-job */}
  <p className="fg-neutral-6">Quiet inverse text on the page</p> {/* expect: step-by-job */}
  <div className={twMerge("p-4 border", "border-neutral-10")} /> {/* expect: step-by-job */}
  <div className="p-4 bg-accent-1-9">
    <p className="fg-neutral-12">{"Text on a solid"}</p> {/* expect: on-solid */}
  </div>
  <ul className="space-y-1">
    <li aria-selected={true} className="transition selected:bg-accent-1-9 selected:fg-accent-1-contrast">
      <span className="text-sm fg-neutral-11">Quiet text in a row that turns solid</span> {/* expect: on-state */}
    </li>
  </ul>
  <ul className="space-y-1">
    <li aria-selected={true} className="transition selected:bg-neutral-12 selected:fg-neutral-1">
      <span className="text-sm fg-neutral-11">Quiet text in a row that turns inverse</span> {/* expect: on-state */}
    </li>
  </ul>
  <button type="button" aria-pressed="true" className="btn btn-ghost pressed:bg-neutral-12">Inverse when pressed, its text left behind</button> {/* expect: step-by-job */}
  <a href="#go" className="transition-colors bg-neutral-3 hover:bg-neutral-11">Turns inverse on hover, its text left behind</a> {/* expect: step-by-job */}
  <label htmlFor="bad-name" className="block text-sm font-medium">Name</label>
  <input id="bad-name" type="text" className="bg-neutral-a2 border-transparent" /> {/* expect: defaults */}
</main>
); }
