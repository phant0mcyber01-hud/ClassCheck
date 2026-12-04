import React from "react";
import { MotionConfig } from "framer-motion";
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile } from "remotion";
import { Scene1Intro } from "./scenes/Scene1Intro";
import { Scene2Dashboard } from "./scenes/Scene2Dashboard";
import { Scene3MobileAndBento } from "./scenes/Scene3MobileAndBento";
import { Scene4Outro } from "./scenes/Scene4Outro";

const CLICK_FRAMES = [192, 392, 825, 1043];
const CHIME_FRAMES = [395, 827];
const WHOOSH_FRAMES = [74, 124, 238, 462, 598, 734, 898, 982];

/**
 * Полный промо-ролик ClassCheck (18 секунд при 60 FPS = 1080 кадров).
 * - Scene 1 (0–4с): Интро из 3 устройств + клик курсора по кнопке входа
 * - Scene 2 (4–10с): Макро-наезд на главный дашборд + спутниковая карта с 5-угольной геозоной
 * - Scene 3 (10–15с): Смартфоны (iPhone Face ID / Android) + 2×3 Bento-сетка фич
 * - Scene 4 (15–18с): Финальный бренд-экран с логотипом и CTA
 */
export const ClassCheckPromo: React.FC = () => {
  return (
    <MotionConfig reducedMotion="never">
      <AbsoluteFill
        style={{
          backgroundColor: "#020617",
          fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        }}
      >
        <Sequence from={0} durationInFrames={1080} name="BGM Music">
          <Audio
            src={staticFile("assets/audio/bgm.wav")}
            volume={(f) =>
              interpolate(f, [0, 20, 1020, 1080], [0, 0.45, 0.45, 0], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              })
            }
          />
        </Sequence>

        {CLICK_FRAMES.map((frame) => (
          <Sequence key={`click-${frame}`} from={frame} durationInFrames={15} name={`SFX Click ${frame}`}>
            <Audio src={staticFile("assets/audio/click.wav")} volume={0.75} />
          </Sequence>
        ))}

        {CHIME_FRAMES.map((frame) => (
          <Sequence key={`chime-${frame}`} from={frame} durationInFrames={35} name={`SFX Chime ${frame}`}>
            <Audio src={staticFile("assets/audio/chime.wav")} volume={0.55} />
          </Sequence>
        ))}

        {WHOOSH_FRAMES.map((frame) => (
          <Sequence key={`whoosh-${frame}`} from={frame} durationInFrames={25} name={`SFX Whoosh ${frame}`}>
            <Audio src={staticFile("assets/audio/whoosh.wav")} volume={0.28} />
          </Sequence>
        ))}

        <Sequence from={0} durationInFrames={240} name="1. Intro & Login Click">
          <Scene1Intro />
        </Sequence>
        <Sequence from={240} durationInFrames={360} name="2. Dashboard Macro Zoom & Polygon Map">
          <Scene2Dashboard />
        </Sequence>
        <Sequence from={600} durationInFrames={300} name="3. Mobile Phones & Bento Features">
          <Scene3MobileAndBento />
        </Sequence>
        <Sequence from={900} durationInFrames={180} name="4. Finale & Logo CTA">
          <Scene4Outro />
        </Sequence>
      </AbsoluteFill>
    </MotionConfig>
  );
};
