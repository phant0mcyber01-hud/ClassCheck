import React from "react";
import { MotionConfig } from "framer-motion";
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile } from "remotion";
import { Scene1Intro } from "./scenes/Scene1Intro";
import { Scene2TeacherFlow } from "./scenes/Scene2TeacherFlow";
import { Scene3Requests } from "./scenes/Scene3Requests";
import { Scene4AdminAndBranches } from "./scenes/Scene4AdminAndBranches";
import { Scene5ReportsAndBento } from "./scenes/Scene5ReportsAndBento";
import { Scene6Outro } from "./scenes/Scene6Outro";

const CLICK_FRAMES = [248, 375, 790, 1140, 1525, 1700, 1985];
const CHIME_FRAMES = [520, 815, 1143, 1528, 1703];
const WHOOSH_FRAMES = [133, 190, 278, 408, 543, 678, 1018, 1213, 1418, 1593, 1798, 1908];

/**
 * Расширенный промо-ролик АИС «Я Здесь» (34 секунды при 60 FPS = 2040 кадров).
 * - Акт 1 (0–4.7с): 3D Keynote Hero + кинетика + обновлённый вход
 * - Акт 2 (4.7–11.3с): Полный путь отметки учителя на iPhone (GPS филиал -> Камера 128-D -> Успех)
 * - Акт 3 (11.3–17.0с): Заявки учителей («Предупредить школу» и «Почему опоздали?»)
 * - Акт 4 (17.0–23.7с): Панель «Сегодня в школе» + Филиалы и спутниковые контуры Esri
 * - Акт 5 (23.7–30.0с): Кабинет Завуча (Отчёты + Excel) и 2×3 Bento-сетка RBAC и платформ
 * - Акт 6 (30.0–34.0с): Кинематографичный финал и бренд-экран «Я Здесь»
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
        <Sequence from={0} durationInFrames={2040} name="BGM Music 34s">
          <Audio
            src={staticFile("assets/audio/bgm_34s.wav")}
            volume={(f) =>
              interpolate(f, [0, 30, 1940, 2040], [0, 0.55, 0.55, 0], {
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

        <Sequence from={0} durationInFrames={280} name="1. 3D Hero & Login">
          <Scene1Intro />
        </Sequence>
        <Sequence from={280} durationInFrames={400} name="2. Teacher Check-In & Face Scan Flow">
          <Scene2TeacherFlow />
        </Sequence>
        <Sequence from={680} durationInFrames={340} name="3. Absence Notice & Late Reason">
          <Scene3Requests />
        </Sequence>
        <Sequence from={1020} durationInFrames={400} name="4. Presence Monitor & Multi-Branch Map">
          <Scene4AdminAndBranches />
        </Sequence>
        <Sequence from={1420} durationInFrames={380} name="5. Zavuch Reports & RBAC Bento">
          <Scene5ReportsAndBento />
        </Sequence>
        <Sequence from={1800} durationInFrames={240} name="6. Ya Zdes Finale">
          <Scene6Outro />
        </Sequence>
      </AbsoluteFill>
    </MotionConfig>
  );
};
