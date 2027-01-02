import { useLayoutEffect, useState, type RefObject } from "react";
import type { VideoSource } from "../../../editor/model/types";
import { videoClipEnd } from "../../../editor/model/videoClip";
import { editorStore } from "../../../editor/store/editorStore";
import { selectVideoClip } from "../../../editor/store/selectors";
import { useResizeObserver } from "../../../hooks/useResizeObserver";
import { clamp } from "../../../lib/clamp";
import { seekTarget } from "../../../lib/seekVideo";
import {
  createTimelineView,
  initialScale,
  type TimelineView,
} from "../utils/timelineView";
import { watchPlayback } from "../utils/watchPlayback";

/**
 * Lleva lo que hay bajo la línea a donde va el video, que es el reloj: al
 * reproducir, las barras avanzan solas. Mientras se recorta, no.
 */
const followVideo = (timeline: TimelineView, element: HTMLVideoElement) => {
  const follow = () => {
    const clip = selectVideoClip(editorStore.getState());
    if (!clip || !timeline.getState().followsVideo) return;
    const now = clamp(seekTarget(element), clip.start, videoClipEnd(clip));
    if (now !== timeline.getState().now) timeline.setState({ now });
  };
  follow();
  const stopWatching = watchPlayback(element, follow);
  const unsubscribe = editorStore.subscribe((state, previous) => {
    if (state.videoClip !== previous.videoClip) follow();
  });
  return () => {
    stopWatching();
    unsubscribe();
  };
};

/** La vista de la línea de tiempo de `video`, a la medida de `ref`. */
export const useTimelineView = (
  { element, duration }: VideoSource,
  ref: RefObject<HTMLElement | null>
) => {
  const [timeline] = useState(createTimelineView);

  const fitWidth = () => {
    const width = ref.current?.clientWidth ?? 0;
    timeline.setState({ width, scale: initialScale(duration, width) });
    // Sin esperar: al cambiar de tamaño, las barras irían un frame por detrás.
    timeline.flush();
  };
  useResizeObserver(ref, fitWidth);

  // Antes de que se vea nada: si no, las barras saldrían un instante en el
  // segundo 0.
  useLayoutEffect(
    function keepUpWithVideo() {
      return followVideo(timeline, element);
    },
    [timeline, element]
  );
  useLayoutEffect(fitWidth, [timeline, ref, duration]);

  return timeline;
};
