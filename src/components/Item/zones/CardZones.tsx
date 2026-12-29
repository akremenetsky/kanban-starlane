import classcat from 'classcat';
import { useCallback, useLayoutEffect, useRef, useState } from 'preact/compat';
import { Icon } from 'src/components/Icon/Icon';
import { c } from 'src/components/helpers';
import { t } from 'src/lang/helpers';

import { ChipPopover } from './ChipPopover';
import { CardChip, CardZone } from './chips';
import { collapsedChipIds } from './overflow';

function Chip({
  chip,
  collapsed,
  select,
}: {
  chip: CardChip;
  collapsed?: boolean;
  select?: () => void;
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const close = useCallback(() => setAnchor(null), []);

  const className = classcat([
    c('item-chip'),
    {
      [c('item-chip-danger')]: chip.tone === 'danger',
      [c('item-chip-accent')]: chip.tone === 'accent',
      [c('item-chip-end')]: !!chip.end,
      [c('item-chip-collapsed')]: collapsed,
    },
  ]);
  const style = chip.color ? { [`--${c('chip-color')}`]: chip.color } : undefined;
  const content = (
    <>
      {chip.icon && <Icon name={chip.icon} />}
      {chip.content ?? <span className={c('item-chip-label')}>{chip.label}</span>}
    </>
  );

  if (!chip.popover && !chip.activate) {
    return (
      <span
        className={className}
        style={style}
        data-chip={chip.id}
        aria-label={chip.tooltip}
        // Content with its own click targets: a double click there is not a request to edit.
        onDblClick={chip.content ? (e) => e.stopPropagation() : undefined}
      >
        {content}
      </span>
    );
  }

  return (
    <>
      <button
        type="button"
        className={`${className} ${c('item-chip-button')}`}
        style={style}
        data-chip={chip.id}
        data-ignore-drag={true}
        aria-label={chip.tooltip}
        aria-expanded={chip.popover ? !!anchor : undefined}
        // A double click on the card body starts editing; on a chip it is just two clicks.
        onDblClick={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          if (chip.activate) chip.activate();
          else if (select) select();
          else setAnchor(anchor ? null : e.currentTarget);
        }}
      >
        {content}
      </button>
      {anchor && chip.popover && (
        <ChipPopover anchor={anchor} onClose={close}>
          {chip.popover(close)}
        </ChipPopover>
      )}
    </>
  );
}

/** One line of chips; renders nothing when empty, so a card without data looks as before. */
export function CardZoneRow({ zone, chips }: { zone: CardZone; chips: CardChip[] }) {
  return chips.length ? <MeasuredRow zone={zone} chips={chips} /> : null;
}

function MeasuredRow({ zone, chips }: { zone: CardZone; chips: CardChip[] }) {
  const row = useRef<HTMLDivElement>(null);
  const more = useRef<HTMLButtonElement>(null);
  const [hidden, setHidden] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<string>();
  const close = useCallback(() => {
    setOpen(false);
    setSelected(undefined);
  }, []);
  const overflow = chips.filter((chip) => hidden.includes(chip.id));
  const detail = overflow.find((chip) => chip.id === selected);
  const signature = chips.map((chip) => chip.id).join(',');
  useLayoutEffect(() => {
    const el = row.current;
    const button = more.current;
    const win = el.ownerDocument.defaultView;
    const items = Array.from(el.children).slice(0, -1) as HTMLElement[];
    const measure = () => {
      if (!el.clientWidth) return;
      const style = win.getComputedStyle(el);
      const gap = parseFloat(style.columnGap) || 0;
      const available =
        el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      const widths = items.map((item) => item.offsetWidth);
      const next = collapsedChipIds(
        signature.split(','),
        widths,
        available,
        gap,
        button.offsetWidth
      );
      setHidden((prev) => (prev.join(',') === next.join(',') ? prev : next));
    };
    if (!win.ResizeObserver) return;
    const observer = new win.ResizeObserver(measure);
    for (const node of [el, ...items, button]) observer.observe(node);
    return () => observer.disconnect();
  }, [signature]);
  useLayoutEffect(() => {
    close();
  }, [hidden, close]);
  return (
    <div ref={row} className={c(`item-${zone}`)}>
      {chips.map((chip) => (
        <Chip key={chip.id} chip={chip} collapsed={hidden.includes(chip.id)} />
      ))}
      <button
        ref={more}
        type="button"
        className={classcat([
          c('item-chip-button'),
          c('item-chip-more'),
          { [c('item-chip-collapsed')]: !overflow.length },
        ])}
        data-ignore-drag={true}
        aria-label={t('More card details')}
        aria-expanded={open}
        onDblClick={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          if (open) close();
          else setOpen(true);
        }}
      >
        +{overflow.length || 1}
      </button>
      {open && overflow.length > 0 && (
        <ChipPopover key={selected ?? 'overflow'} anchor={more.current} onClose={close} focusFirst>
          <div className={c('item-chip-list')}>
            {detail?.popover
              ? detail.popover(close)
              : overflow.map((chip) => (
                  <Chip key={chip.id} chip={chip} select={() => setSelected(chip.id)} />
                ))}
          </div>
        </ChipPopover>
      )}
    </div>
  );
}
