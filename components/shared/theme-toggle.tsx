"use client";

import { useThemeToggle } from "@/hooks/use-theme";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuCheckboxItem,
} from "@/components/ui/dropdown-menu";
import { Sun, Moon, Waves, Trees, Sunset, Star } from "lucide-react";
import { THEMES, getThemeIcon } from "@/lib/themes";

const themeIcons = {
  sun: Sun,
  moon: Moon,
  waves: Waves,
  trees: Trees,
  sunset: Sunset,
  star: Star,
};

export function ThemeToggle() {
  const { theme, setTheme, mounted } = useThemeToggle();

  if (!mounted) {
    return (
      <Button variant="ghost" size="icon">
        <Sun className="h-5 w-5" />
      </Button>
    );
  }

  const CurrentIcon = themeIcons[getThemeIcon(theme) as keyof typeof themeIcons];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label="Toggle theme"
        >
          <CurrentIcon className="h-5 w-5" />
          <span className="sr-only">Toggle theme</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {THEMES.map((themeOption) => {
          const IconComponent = themeIcons[themeOption.icon as keyof typeof themeIcons];
          return (
            <DropdownMenuCheckboxItem
              key={themeOption.id}
              checked={theme === themeOption.id}
              onCheckedChange={() => setTheme(themeOption.id)}
              className="flex items-center gap-2"
            >
              <IconComponent className="h-4 w-4" />
              <span>{themeOption.name}</span>
            </DropdownMenuCheckboxItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
