import { watch } from "vue";
import * as C from "cesium";
import type { CesiumContext } from "../hooks/useCesium";
import type { AnalysisSession } from "./analysis/useAnalysisSession";

export function useFlight(session: AnalysisSession) {
  const { props, number } = session;
  let flightProgress = 0;
  function setup(ctx: CesiumContext): void {
    const { viewer } = ctx;
    const pathPositions = C.Cartesian3.fromDegreesArrayHeights([
      -122.418, 37.785, 450, -122.412, 37.798, 480, -122.397, 37.802, 420,
      -122.393, 37.789, 500, -122.409, 37.784, 420, -122.418, 37.785, 450,
    ]);
    const spline = new C.CatmullRomSpline({
      times: [0, 1, 2, 3, 4, 5],
      points: pathPositions,
    });
    const path = viewer.entities.add({
      polyline: {
        positions: pathPositions,
        width: 2,
        material: C.Color.fromCssColorString("#69e0b2"),
      },
    });
    ctx.addCleanup(
      watch(
        () => props.params.path,
        (v) => (path.show = Boolean(v)),
        { immediate: true },
      ),
    );
    const updateCamera = (): void => {
      const t = Math.min(4.999, (number("progress") / 100) * 5);
      const p = spline.evaluate(t);
      const ahead = spline.evaluate(Math.min(5, t + 0.02));
      const direction = C.Cartesian3.normalize(
        C.Cartesian3.subtract(ahead, p, new C.Cartesian3()),
        new C.Cartesian3(),
      );
      const up = C.Ellipsoid.WGS84.geodeticSurfaceNormal(p);
      viewer.camera.setView({ destination: p, orientation: { direction, up } });
    };
    ctx.addCleanup(
      watch(
        () => props.params.progress,
        () => {
          flightProgress = number("progress");
          updateCamera();
        },
      ),
    );
  }
  function tick(delta: number): void {
    if (!props.params.playing) return;
    flightProgress += ((delta * number("speed")) / 60) * 100;
    if (flightProgress >= 100) {
      flightProgress = 100;
      props.params.playing = false;
    }
    props.params.progress = flightProgress;
  }
  return { setup, tick };
}
