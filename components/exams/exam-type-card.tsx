import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface ExamTypeCardProps {
  icon: React.ElementType;
  iconClass: string;
  title: string;
  description: string;
  countLabel: string;
  href: string;
}

export function ExamTypeCard({ icon: Icon, iconClass, title, description, countLabel, href }: ExamTypeCardProps) {
  return (
    <Link href={href}>
      <Card className="h-full transition-all hover:shadow-md hover:border-primary/50">
        <CardContent className="pt-4">
          <div className={cn("mb-3 flex h-10 w-10 items-center justify-center rounded-lg", iconClass)}>
            <Icon className="h-5 w-5" />
          </div>
          <h3 className="font-semibold">{title}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
          <div className="mt-3 flex items-center justify-between text-sm">
            <span className="text-muted-foreground">{countLabel}</span>
            <ArrowRight className="h-4 w-4 text-primary" />
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
