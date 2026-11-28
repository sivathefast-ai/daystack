import {
  BookOpen,
  Briefcase,
  Camera,
  Code2,
  Compass,
  Folder,
  Gamepad2,
  Inbox,
  Music,
  Palette,
  Sparkles,
  Sprout,
  Target,
  User,
} from "lucide-react";
import type { TrackerIconName } from "../types/tracker";

export function TrackerIcon({
  name,
  className = "h-4 w-4",
}: {
  name: TrackerIconName;
  className?: string;
}) {
  switch (name) {
    case "inbox":
      return <Inbox className={className} aria-hidden="true" />;
    case "user":
      return <User className={className} aria-hidden="true" />;
    case "briefcase":
      return <Briefcase className={className} aria-hidden="true" />;
    case "folder":
      return <Folder className={className} aria-hidden="true" />;
    case "book":
      return <BookOpen className={className} aria-hidden="true" />;
    case "music":
      return <Music className={className} aria-hidden="true" />;
    case "palette":
      return <Palette className={className} aria-hidden="true" />;
    case "camera":
      return <Camera className={className} aria-hidden="true" />;
    case "sprout":
      return <Sprout className={className} aria-hidden="true" />;
    case "gamepad":
      return <Gamepad2 className={className} aria-hidden="true" />;
    case "code":
      return <Code2 className={className} aria-hidden="true" />;
    case "sparkles":
      return <Sparkles className={className} aria-hidden="true" />;
    case "target":
      return <Target className={className} aria-hidden="true" />;
    case "compass":
      return <Compass className={className} aria-hidden="true" />;
  }
}

export const TRACKER_ICON_OPTIONS: Array<{
  value: TrackerIconName;
  label: string;
}> = [
  { value: "folder", label: "Folder" },
  { value: "user", label: "Personal" },
  { value: "briefcase", label: "Work" },
  { value: "book", label: "Reading" },
  { value: "music", label: "Music" },
  { value: "palette", label: "Art / Design" },
  { value: "camera", label: "Photography" },
  { value: "sprout", label: "Gardening / Growth" },
  { value: "gamepad", label: "Gaming" },
  { value: "code", label: "Coding / Tech" },
  { value: "target", label: "Goals" },
  { value: "compass", label: "Explore" },
  { value: "sparkles", label: "Creative" },
];
