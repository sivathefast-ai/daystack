import {
  Calculator,
  CheckSquare,
  Clock,
  Dumbbell,
  FileText,
  SlidersHorizontal,
  Wallet,
} from "lucide-react";
import type { ToolIconName } from "@/lib/tools-registry";

export function ToolIcon({
  name,
  className = "h-5 w-5",
}: {
  name: ToolIconName;
  className?: string;
}) {
  switch (name) {
    case "wallet":
      return <Wallet className={className} aria-hidden="true" />;
    case "dumbbell":
      return <Dumbbell className={className} aria-hidden="true" />;
    case "check-square":
      return <CheckSquare className={className} aria-hidden="true" />;
    case "clock":
      return <Clock className={className} aria-hidden="true" />;
    case "calculator":
      return <Calculator className={className} aria-hidden="true" />;
    case "note":
      return <FileText className={className} aria-hidden="true" />;
    case "sliders":
      return <SlidersHorizontal className={className} aria-hidden="true" />;
  }
}
