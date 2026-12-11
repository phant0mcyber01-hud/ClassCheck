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
 * Промо-ролик АИС «Я Здесь» (18 секунд при 60 FPS = 1080 кадров).
 * - Scene 1 (0–4с): Новый интерфейс «Я Здесь» на 3 устройствах + обновлённый экран входа
 * - Scene 2 (4–10с): Панель «Сегодня» (реальное время) + мульти-филиалы и контур на карте Esri
 * - Scene 3 (10–15с): Сканер лица по камере + экран успеха + 2×3 Bento-сетка фич и RBAC
 * - Scene 4 (15–18с): Кинематографичный финал и бренд-экран «Я Здесь»
 */
export const ClassCheckPromo: React.FC = () => {
  return (
    <MotionConfig reducedMotion="never">
      <AbsoluteFill
        style={{
          backgroundColor: "#040814",
          fontFamily: '"Onest", "Segoe UI", -apple-system, BlinkMacSystemFont, Roboto, sans-serif',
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

        <Sequence from={0} durationInFrames={240} name="1. Intro & New Login">
          <Scene1Intro />
        </Sequence>
        <Sequence from={240} durationInFrames={360} name="2. Presence & Multi-Branch Map">
          <Scene2Dashboard />
        </Sequence>
        <Sequence from={600} durationInFrames={300} name="3. Face Scan & Bento Features">
          <Scene3MobileAndBento />
        </Sequence>
        <Sequence from={900} durationInFrames={180} name="4. Ya Zdes Finale">
          <Scene4Outro />
        </Sequence>
      </AbsoluteFill>
    </MotionConfig>
  );
};
