"use client";

export type UmamiProps = Record<string, string | number | boolean>;

declare global {
  interface Window {
    umami?: {
      track: (eventName: string, props?: UmamiProps) => void;
      identify?: (data: UmamiProps) => void;
    };
  }
}

export function useUmami() {
  const track = (name: string, props?: UmamiProps) => {
    window.umami?.track(name, props);
  };
  const identify = (data: UmamiProps) => {
    window.umami?.identify?.(data);
  };
  return { track, identify };
}
