import { useRef, useState, type PointerEvent } from "react";
import {
  faArrowLeft,
  faDiceThree,
  faPlay,
  faTurnUp,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

type Props = {
  readonly foodColor: string;
  readonly onFoodColorChange: (color: string) => void;
  readonly onResume: () => void;
};

const carouselItems = [
  { icon: faPlay, mode: "Jouer" },
  { icon: faDiceThree, mode: "Aléatoire" },
  { icon: faTurnUp, mode: "Réinitialiser" },
];

export function SettingsModal({
  foodColor,
  onFoodColorChange,
  onResume,
}: Props) {
  const carouselRef = useRef<HTMLDivElement>(null);
  const dragStart = useRef<{
    readonly x: number;
    readonly scrollLeft: number;
  } | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const updateActiveIndex = () => {
    const carousel = carouselRef.current;
    if (!carousel) return;

    const center =
      carousel.getBoundingClientRect().left + carousel.clientWidth / 2;
    const items = carousel.querySelectorAll<HTMLElement>(".mode-carousel-item");
    let closestIndex = 0;
    let closestDistance = Number.POSITIVE_INFINITY;

    items.forEach((item, index) => {
      const itemCenter =
        item.getBoundingClientRect().left + item.offsetWidth / 2;
      const distance = Math.abs(center - itemCenter);
      if (distance < closestDistance) {
        closestIndex = index;
        closestDistance = distance;
      }
    });

    setActiveIndex(closestIndex);
  };

  const startDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    dragStart.current = {
      x: event.clientX,
      scrollLeft: event.currentTarget.scrollLeft,
    };
    setIsDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const drag = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragStart.current) return;
    event.currentTarget.scrollLeft =
      dragStart.current.scrollLeft + dragStart.current.x - event.clientX;
  };

  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    dragStart.current = null;
    setIsDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    const carousel = event.currentTarget;
    const center =
      carousel.getBoundingClientRect().left + carousel.clientWidth / 2;
    const items = carousel.querySelectorAll<HTMLElement>(".mode-carousel-item");
    let closestIndex = 0;
    let closestDistance = Number.POSITIVE_INFINITY;

    items.forEach((item, index) => {
      const itemCenter =
        item.getBoundingClientRect().left + item.offsetWidth / 2;
      const distance = Math.abs(center - itemCenter);
      if (distance < closestDistance) {
        closestIndex = index;
        closestDistance = distance;
      }
    });

    const closestItem = items[closestIndex];
    if (closestItem) {
      const itemCenter =
        closestItem.getBoundingClientRect().left + closestItem.offsetWidth / 2;
      carousel.scrollTo({
        left: carousel.scrollLeft + itemCenter - center,
        behavior: "smooth",
      });
    }
  };

  return (
    <div className="modal-backdrop">
      <section
        className="pause-modal panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pause-modal-title"
      >
        <button
          type="button"
          className="settings-modal-back"
          onClick={onResume}
          aria-label="Retour à la partie"
        >
          <FontAwesomeIcon icon={faArrowLeft} />
        </button>
        <h2 id="pause-modal-title">Paramètres de la partie</h2>
        <label className="food-color-setting">
          <span>Couleur de la nourriture</span>
          <input
            type="color"
            value={foodColor}
            onChange={(event) => onFoodColorChange(event.target.value)}
          />
        </label>
        <div
          ref={carouselRef}
          className={`mode-carousel${isDragging ? " is-dragging" : ""}`}
          role="list"
          aria-label="Paramètres"
          onScroll={updateActiveIndex}
          onPointerDown={startDrag}
          onPointerMove={drag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          {carouselItems.map((item, index) => (
            <div
              className={`mode-carousel-item${index === activeIndex ? " is-active" : ""}`}
              role="listitem"
              key={item.mode}
            >
              <FontAwesomeIcon icon={item.icon} aria-hidden="true" />
            </div>
          ))}
        </div>
        <button type="button" className="primary" onClick={onResume}>
          <FontAwesomeIcon icon={faPlay} /> Jouer
        </button>
        <button type="button" className="primary">
          <FontAwesomeIcon icon={faDiceThree} /> Aléatoire
        </button>
        <button type="button" className="primary">
          <FontAwesomeIcon icon={faTurnUp} transform="rotate--90" />{" "}
          Réinitialiser
        </button>
      </section>
    </div>
  );
}
