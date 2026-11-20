import {
  Sun,
  Trees,
  Waves,
  Flower2,
  Stars,
  Eclipse,
  MoonStar,
  Check,
  Rose,
  Zap,
  Cherry,
} from "lucide-react";
import type { Theme } from "../model";
export const themes = [
  { value: "paper", label: "Daylight", icon: Sun },
  { value: "forest", label: "Evergreen", icon: Trees },
  { value: "midnight", label: "Midnight", icon: MoonStar },
  { value: "lagoon", label: "Lagoon", icon: Waves },
  { value: "iris", label: "Iris", icon: Flower2 },
  { value: "nebula", label: "Nebula", icon: Stars },
  { value: "eclipse", label: "Eclipse", icon: Eclipse },
  { value: "crimson", label: "Crimson", icon: Rose },
  { value: "arcade", label: "Night Arcade", icon: Zap },
  { value: "sakura", label: "Sakura", icon: Cherry },
] as const;
export function Themes({
  current,
  select,
}: {
  current: Theme;
  select: (t: Theme) => void;
}) {
  return (
    <div className="themes">
      {themes.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          className={
            "theme-opt " + value + (value === current ? " chosen" : "")
          }
          onClick={() => select(value)}
          aria-pressed={current === value}
        >
          <span className="swatches">
            <i />
            <i />
            <i />
          </span>
          <span>
            <Icon size={16} />
            {label}
            {value === current && <Check size={15} />}
          </span>
        </button>
      ))}
    </div>
  );
}
