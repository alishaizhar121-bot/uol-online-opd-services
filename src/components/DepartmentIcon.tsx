import {
  Accessibility,
  Activity,
  Apple,
  Baby,
  Bone,
  Brain,
  Droplets,
  Ear,
  Eye,
  HeartHandshake,
  HeartPulse,
  MessageCircle,
  Microscope,
  Scan,
  Scissors,
  ShieldPlus,
  Smile,
  Sparkles,
  Stethoscope,
  Syringe,
  Users,
  Wind,
} from "lucide-react";

export function DepartmentIcon({
  name,
  className = "h-6 w-6",
}: {
  name: string;
  className?: string;
}) {
  switch (name) {
    case "Stethoscope":
      return <Stethoscope className={className} />;
    case "Activity":
      return <Activity className={className} />;
    case "HeartPulse":
      return <HeartPulse className={className} />;
    case "HeartHandshake":
      return <HeartHandshake className={className} />;
    case "Baby":
      return <Baby className={className} />;
    case "Bone":
      return <Bone className={className} />;
    case "Ear":
      return <Ear className={className} />;
    case "Eye":
      return <Eye className={className} />;
    case "Sparkles":
      return <Sparkles className={className} />;
    case "Brain":
      return <Brain className={className} />;
    case "Smile":
      return <Smile className={className} />;
    case "Apple":
      return <Apple className={className} />;
    case "Syringe":
      return <Syringe className={className} />;
    case "Users":
      return <Users className={className} />;
    case "Scissors":
      return <Scissors className={className} />;
    case "Droplets":
      return <Droplets className={className} />;
    case "Accessibility":
      return <Accessibility className={className} />;
    case "ShieldPlus":
      return <ShieldPlus className={className} />;
    case "Microscope":
      return <Microscope className={className} />;
    case "Wind":
      return <Wind className={className} />;
    case "Scan":
      return <Scan className={className} />;
    case "MessageCircle":
      return <MessageCircle className={className} />;
    default:
      return <Stethoscope className={className} />;
  }
}
