import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function scoreColor(score: number): string {
  if (score >= 85) return "text-[--color-success]";
  if (score >= 70) return "text-[--color-warning]";
  return "text-[--color-danger]";
}
