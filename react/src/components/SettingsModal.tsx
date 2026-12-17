import { useEffect, useRef, useState, type PointerEvent } from "react";
import {
  FaArrowLeft,
  FaDice,
  FaKey,
  FaPlay,
  FaRightLeft,
  FaRotateLeft,
  FaSkull,
  FaTrophy,
} from "react-icons/fa6";
import type { IconType } from "react-icons";
import {
  GiBatwingEmblem,
  GiBrickWall,
  GiCandleFlame,
  GiCheeseWedge,
  GiWoodenCrate,
  GiPortal,
  GiStoneBust,
  GiYinYang,
} from "react-icons/gi";
import type { GameMode } from "../engine/types.ts";
import { IoMdInfinite } from "react-icons/io";
import { TbCircleDotted } from "react-icons/tb";
import { PiFlagPennantFill } from "react-icons/pi";

type Props = {
  readonly foodColor: string;
  readonly mode: GameMode;
  readonly onFoodColorChange: (color: string) => void;
  readonly onModeChange: (mode: GameMode) => void;
  readonly onRandomize: () => void;
  readonly onReset: () => void;
  readonly onResume: () => void;
  readonly onNewGame: () => void;
};

const modeCarouselItems: { icon: IconType; mode: GameMode }[] = [
  { icon: FaTrophy, mode: "default" },
  { icon: GiBrickWall, mode: "bricks" },
  { icon: GiPortal, mode: "portals" },
  { icon: GiCheeseWedge, mode: "dotted" },
  { icon: IoMdInfinite, mode: "scrolling" },
  { icon: FaRightLeft, mode: "reverse" },
  { icon: GiBatwingEmblem, mode: "moving" },
  { icon: GiYinYang, mode: "yinyang" },
  { icon: FaKey, mode: "key" },
  { icon: GiWoodenCrate, mode: "blocks" },
  { icon: FaSkull, mode: "poison" },
  { icon: TbCircleDotted, mode: "ghost" },
  { icon: PiFlagPennantFill, mode: "flags" },
  { icon: GiStoneBust, mode: "statue" },
  { icon: GiCandleFlame, mode: "darkness" },
];

export function SettingsModal({
  foodColor,
  mode,
  onFoodColorChange,
  onModeChange,
  onRandomize,
  onReset,
  onResume,
  onNewGame,
}: Props) {
  const carouselRef = useRef<HTMLDivElement>(null);
  const dragStart = useRef<{
    readonly x: number;
    readonly scrollLeft: number;
  } | null>(null);
  const didDrag = useRef(false);
  const selectedIndex = modeCarouselItems.findIndex(
    (item) => item.mode === mode,
  );
  const [activeIndex, setActiveIndex] = useState(
    selectedIndex >= 0 ? selectedIndex : 0,
  );
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    const carousel = carouselRef.current;
    const item = carousel?.querySelectorAll<HTMLElement>(".mode-carousel-item")[
      selectedIndex
    ];
    if (!carousel || !item) return;

    const carouselCenter =
      carousel.getBoundingClientRect().left + carousel.clientWidth / 2;
    const itemCenter = item.getBoundingClientRect().left + item.offsetWidth / 2;
    carousel.scrollTo({
      left: carousel.scrollLeft + itemCenter - carouselCenter,
    });
    setActiveIndex(selectedIndex);
  }, [selectedIndex]);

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
    didDrag.current = false;
    dragStart.current = {
      x: event.clientX,
      scrollLeft: event.currentTarget.scrollLeft,
    };
    setIsDragging(true);
  };

  const drag = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragStart.current) return;
    if (Math.abs(dragStart.current.x - event.clientX) > 5) {
      if (!didDrag.current) {
        event.currentTarget.setPointerCapture(event.pointerId);
      }
      didDrag.current = true;
    }
    event.currentTarget.scrollLeft =
      dragStart.current.scrollLeft + dragStart.current.x - event.clientX;
  };

  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    dragStart.current = null;
    setIsDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    if (!didDrag.current) return;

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
      setActiveIndex(closestIndex);
      onModeChange(modeCarouselItems[closestIndex].mode);
    }
    window.setTimeout(() => {
      didDrag.current = false;
    }, 0);
  };

  const centerItem = (index: number) => {
    if (didDrag.current) {
      didDrag.current = false;
      return;
    }

    const carousel = carouselRef.current;
    const item = carousel?.querySelectorAll<HTMLElement>(".mode-carousel-item")[
      index
    ];
    if (!carousel || !item) return;
    setActiveIndex(index);
    onModeChange(modeCarouselItems[index].mode);

    const carouselCenter =
      carousel.getBoundingClientRect().left + carousel.clientWidth / 2;
    const itemCenter = item.getBoundingClientRect().left + item.offsetWidth / 2;
    carousel.scrollTo({
      left: carousel.scrollLeft + itemCenter - carouselCenter,
      behavior: "smooth",
    });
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
          <FaArrowLeft aria-hidden="true" />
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
          {modeCarouselItems.map((item, index) => (
            <div
              className={`mode-carousel-item${index === activeIndex ? " is-active" : ""}`}
              role="listitem"
              key={item.mode}
            >
              <button
                type="button"
                className="mode-carousel-trigger"
                aria-label={item.mode}
                aria-pressed={index === activeIndex}
                onClick={() => centerItem(index)}
              >
                <item.icon aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
        <button type="button" className="primary" onClick={onNewGame}>
          <FaPlay aria-hidden="true" /> Jouer
        </button>
        <button type="button" className="primary" onClick={onRandomize}>
          <FaDice aria-hidden="true" /> Aléatoire
        </button>
        <button type="button" className="primary" onClick={onReset}>
          <FaRotateLeft aria-hidden="true" /> Réinitialiser
        </button>
      </section>
    </div>
  );
}
