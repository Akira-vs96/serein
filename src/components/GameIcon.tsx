import {
  AlignEndVertical,
  Calculator,
  Clock,
  GitBranch,
  Grid3x3,
  HelpCircle,
  Layers,
  MessageCircle,
  Network,
  Palette,
  Search,
  Wind,
} from "lucide-react";

export function GameIcon({ name, size = 18 }: { name: string; size?: number }) {
  switch (name) {
    case "calculator":
      return <Calculator size={size} />;
    case "grid":
      return <Grid3x3 size={size} />;
    case "palette":
      return <Palette size={size} />;
    case "search":
      return <Search size={size} />;
    case "git-branch":
      return <GitBranch size={size} />;
    case "help-circle":
      return <HelpCircle size={size} />;
    case "wind":
      return <Wind size={size} />;
    case "clock":
      return <Clock size={size} />;
    case "message-circle":
      return <MessageCircle size={size} />;
    case "network":
      return <Network size={size} />;
    case "layers":
      return <Layers size={size} />;
    case "align-end-vertical":
      return <AlignEndVertical size={size} />;
    default:
      return <Wind size={size} />;
  }
}
