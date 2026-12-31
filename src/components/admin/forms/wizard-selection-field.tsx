"use client";

import type { ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { cn } from "@/lib/utils";

type WizardSelectionFieldProps = {
  name: string;
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  options: Array<{ id: string; content: ReactNode }>;
};

/** Accessible radio-list cards for the trip wizard (M4 f). */
export function WizardSelectionField({
  name,
  label,
  value,
  onValueChange,
  options,
}: WizardSelectionFieldProps) {
  return (
    <RadioGroup
      value={value}
      onValueChange={onValueChange}
      className="space-y-3"
      aria-label={label}
      aria-required
    >
      {options.map((option) => {
        const inputId = `${name}-${option.id}`;
        const selected = value === option.id;
        return (
          <div
            key={option.id}
            className={cn(
              "relative rounded-lg border-2 transition-colors",
              selected ? "border-primary bg-primary/5" : "border-border hover:border-muted-foreground/30",
            )}
          >
            <RadioGroupItem value={option.id} id={inputId} className="sr-only" />
            <Label
              htmlFor={inputId}
              className="flex cursor-pointer flex-col p-4 font-normal leading-normal"
            >
              {option.content}
            </Label>
          </div>
        );
      })}
    </RadioGroup>
  );
}