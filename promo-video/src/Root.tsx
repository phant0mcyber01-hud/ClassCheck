import React from "react";
import { Composition } from "remotion";
import { ClassCheckPromo } from "./ClassCheckPromo";

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="ClassCheckPromo"
      component={ClassCheckPromo}
      durationInFrames={1080}
      fps={60}
      width={1920}
      height={1080}
    />
  );
};
