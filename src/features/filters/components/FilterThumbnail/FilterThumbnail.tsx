import { useEffect, useRef } from "react";
import { paintFilterThumbnail } from "../../../../editor/engine/filters/paintFilter";
import type { PhotoFilter } from "../../../../editor/model/types";

interface FilterThumbnailProps {
  filter: PhotoFilter;
  /** La copia pequeña de la foto (ver `useThumbnailPhoto`). */
  photo: HTMLCanvasElement;
  className?: string;
}

/**
 * La foto con un filtro, en pequeño: se vuelve a pintar solo si cambian el
 * filtro (sus ajustes) o la foto. Es decorativa: el nombre va en la tarjeta.
 */
const FilterThumbnail = ({
  filter,
  photo,
  className,
}: FilterThumbnailProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(
    function paintThumbnail() {
      if (canvasRef.current) {
        paintFilterThumbnail(canvasRef.current, filter, photo);
      }
    },
    [filter, photo]
  );

  return (
    <canvas
      ref={canvasRef}
      className={className}
      width={photo.width}
      height={photo.height}
      aria-hidden="true"
    />
  );
};

export default FilterThumbnail;
