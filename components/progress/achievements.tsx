import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Award } from "lucide-react";

interface AchievementsProps {
  achievements: {
    id: string;
    title: string;
    description?: string;
    icon?: string;
    createdAt: Date;
  }[];
}

export function Achievements({ achievements }: AchievementsProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Award className="h-5 w-5 text-yellow-500" aria-hidden="true" />
          Achievements
        </CardTitle>
      </CardHeader>
      <CardContent>
        {achievements.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Complete lessons and exams to unlock achievements!
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {achievements.map((achievement) => (
              <div
                key={achievement.id}
                className="flex items-center gap-3 rounded-lg border p-3"
              >
                <span className="text-2xl" aria-hidden="true">{achievement.icon || "🏆"}</span>
                <div>
                  <p className="font-medium text-sm">{achievement.title}</p>
                  {achievement.description && (
                    <p className="text-xs text-muted-foreground">
                      {achievement.description}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
