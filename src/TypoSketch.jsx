import { useEffect, useRef } from 'react';
import p5 from 'p5';
import { useHandpose } from './hooks/useHandpose';

export default function TypoSketch() {
  const containerRef = useRef(null);
  const hand = useHandpose();

  useEffect(() => {
    const sketch = (p) => {
      p.setup = () => {
        const cnv = p.createCanvas(p.windowWidth, p.windowHeight);
        cnv.parent(containerRef.current);
        p.textAlign(p.CENTER, p.CENTER);
        p.textSize(96);
        p.fill(235);
      };

      p.windowResized = () => {
        p.resizeCanvas(p.windowWidth, p.windowHeight);
      };

      p.draw = () => {
        p.background(15);

        // draw word in the middle
        p.text('HELLO', p.width / 2, p.height / 2);

        // draw hand cursor if detected
        if (hand.haveHand && hand.indexTip) {
          const x = hand.indexTip.x * p.width;
          const y = hand.indexTip.y * p.height;
          p.fill(167, 139, 250, 180);
          p.noStroke();
          p.circle(x, y, 20);
        }
      };
    };

    const p5instance = new p5(sketch);
    return () => p5instance.remove();
  }, [hand]);

  return <div ref={containerRef} style={{ width: '100%', height: '100vh' }} />;
}