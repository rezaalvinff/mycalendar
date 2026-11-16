"use client";

import { useTheme } from "next-themes";
import { Toaster as Sonner, type ToasterProps } from "sonner";

export function Toaster(props: ToasterProps) {
  const { resolvedTheme } = useTheme();
  return (
    <Sonner
      theme={(resolvedTheme as ToasterProps["theme"]) ?? "system"}
      position="top-center"
      offset={16}
      toastOptions={{
        classNames: {
          toast:
            "!rounded-xl !border-border !bg-surface !text-foreground !shadow-[0_8px_30px_-12px_rgb(0_0_0/0.2)] !font-sans",
          description: "!text-muted-foreground",
          actionButton: "!bg-primary !text-primary-foreground !rounded-full",
        },
      }}
      {...props}
    />
  );
}
