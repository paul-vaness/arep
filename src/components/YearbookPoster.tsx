import React from 'react';
import Svg, { Rect, Path, G, Circle, Ellipse, Text as Label } from 'react-native-svg';
import type { WrappedData } from '../analytics/insights';
import { peso } from '../utils/format';

const ink = '#152F27',
  paper = '#FFFAE8',
  gold = '#FFCE45',
  pink = '#FFAC9B',
  leaf = '#BCE4AE',
  sky = '#ABCEF8';
export function pages(d: WrappedData) {
  const list = ['cover'];
  if (d.totalSpent || d.totalIncome) list.push('receipt');
  if (d.topMerchants.length >= 2) list.push('spots');
  if (d.expenseCount >= 3 && d.totalSpent) list.push('category');
  if (d.biggestDay.total && d.biggestDay.total < d.totalSpent) list.push('date');
  if (d.peakHour.count >= 3 && d.expenseCount >= 6) list.push('hour');
  if (d.subsCount) list.push('plans');
  if (d.utangLent || d.utangBorrowed) list.push('loans');
  if (d.monthlyTotals.filter((m) => m.total > 0).length >= 2) list.push('months');
  return [...list, 'poster'];
}
function Pet({
  kind,
  x = 180,
  y = 310,
  scale = 1,
  tilt = -7,
}: {
  kind: string;
  x?: number;
  y?: number;
  scale?: number;
  tilt?: number;
}) {
  const ears =
    kind === 'kitty' || kind === 'fox'
      ? 'M-79 -25 L-77 -103 L-19 -63 M79 -25 L77 -103 L19 -63'
      : kind === 'bunny'
        ? 'M-58 -45 C-110 -190 -30 -193 -15 -60 M58 -45 C110 -190 30 -193 15 -60'
        : kind === 'pup'
          ? 'M-44 -58 C-136 -99 -132 65 -87 26 L-45 -30 M44 -58 C136 -99 132 65 87 26 L45 -30'
          : '';
  return (
    <G
      transform={`translate(${x} ${y}) rotate(${tilt}) scale(${scale})`}
      stroke={ink}
      strokeWidth={5}
      strokeLinejoin="round"
      strokeLinecap="round"
      fill={paper}
    >
      {ears ? (
        <Path d={ears} fill={kind === 'pup' ? pink : paper} />
      ) : (
        kind !== 'eggy' && [-1, 1].map((i) => <Circle key={i} cx={47 * i} cy={-59} r={27} />)
      )}
      <Path d="M-48 53 Q-80 101 -27 76 L-8 60 M48 53 Q80 101 27 76 L8 60" fill={gold} />
      <Path
        d="M-86 7 C-86 -87 -9 -99 26 -78 C79 -57 104 17 70 51 C39 83 -84 84 -86 7Z"
        fill={kind === 'frog' ? leaf : kind === 'fox' ? '#FF915B' : paper}
      />
      {[-1, 1].map((i) => (
        <G key={i}>
          <Ellipse cx={i * 48} cy={14} rx={14} ry={8} fill={pink} stroke="none" />
          <Ellipse cx={i * 30} cy={-7} rx={5} ry={10} fill={ink} />
        </G>
      ))}
      <Path d="M-14 9 Q-9 23 0 10 Q9 23 14 9" fill="none" />
      <Path d="M-68 -47 Q-19 -100 43 -60 L75 -53 Q87 -44 66 -42 L-69 -33Z" fill={gold} />
      <Path d="M-63 -47 Q-48 -110 9 -91 Q33 -87 43 -60Z" fill={gold} />
      <Circle cx={-16} cy={-75} r={7} fill={pink} strokeWidth={3} />
    </G>
  );
}
export const YearbookPoster = React.forwardRef<
  Svg,
  { d: WrappedData; page: string; kind: string; amounts: boolean; caption: string; size: number }
>(function YearbookPoster({ d, page, kind, amounts, caption, size }, ref) {
  const bg: Record<string, string> = {
    cover: gold,
    receipt: leaf,
    spots: pink,
    category: sky,
    date: gold,
    hour: ink,
    months: leaf,
    plans: pink,
    loans: sky,
    poster: paper,
  };
  const color = page === 'hour' ? paper : ink;
  const text = (
    str: string,
    y: number,
    fontSize = 18,
    x = 180,
    fill = color,
    weight: 'bold' | 'normal' = 'bold',
    max = 312,
  ) => (
    <Label
      x={x}
      y={y}
      fill={fill}
      fontFamily="sans-serif"
      fontWeight={weight}
      fontSize={Math.min(fontSize, max / (Math.max(1, Array.from(str).length) * 0.61))}
      textAnchor="middle"
    >
      {str}
    </Label>
  );
  const title =
    d.expenseCount >= 10 && d.monthlyTotals.filter((m) => m.total > 0).length >= 2
      ? d.personality.title
      : 'My year in pesos';
  const entry = d.txCount === 1 ? '1 entry' : d.txCount + ' entries';
  const row = (label: string, value: string, y: number) => (
    <G key={label}>
      {text(label, y, 15, 98, ink, 'normal', 136)}
      {text(value, y, 18, 252, ink, 'bold', 136)}
    </G>
  );
  return (
    <Svg ref={ref} width={size} height={(size * 16) / 9} viewBox="0 0 360 640">
      <Rect width={360} height={640} fill={bg[page]} />
      {text('eggy.', 66, 24, 56)}
      {text('YEARBOOK   /   ' + d.year, 64, 12, 272)}
      <Path d="M26 82 H334 M26 560 H334" stroke={color} strokeWidth={2} />
      {page === 'cover' && (
        <G>
          {text('My year', 155, 66)}
          {text('in pesos.', 216, 65)}
          <Ellipse cx={180} cy={399} rx={132} ry={19} fill={ink} />
          <Pet kind={kind} y={324} scale={kind === 'bunny' ? 0.66 : 0.94} />
          {text(String(d.year), 512, 105)}
        </G>
      )}
      {page === 'receipt' && (
        <G>
          <Path
            d={
              'M23 117 H337 V464 ' +
              Array.from({ length: 16 }, (_, i) => `L${327 - i * 19.6} 475 L${317 - i * 19.6} 464`).join(' ') +
              ' Z'
            }
            fill={paper}
          />
          {text('A year on one receipt', 171, 24)}
          {text(entry, 202, 16)}
          <Path d="M44 226H316 M44 332H316" stroke={ink} strokeDasharray="5 4" />
          {row('Money in', peso(d.totalIncome), 268)}
          {row('Money out', peso(d.totalSpent), 304)}
          {text('NET LOGGED', 374, 13)}
          {text(peso(d.totalIncome - d.totalSpent), 425, 46, 180, ink, 'bold', 255)}
          <Pet kind={kind} scale={0.39} x={274} y={499} tilt={11} />
        </G>
      )}
      {page === 'spots' && (
        <G>
          {text('My top stops', 151, 41)}
          {text('Ranked by spending', 181, 16)}
          {d.topMerchants.map((m, i) => (
            <G key={m.name} transform={`translate(180 ${229 + 65 * i}) rotate(${i % 2 ? 2 : -2})`}>
              <Rect
                x={-151}
                y={-28}
                width={302}
                height={54}
                rx={6}
                fill={i ? paper : gold}
                stroke={ink}
                strokeWidth={2}
              />
              {text(String(i + 1), 7, 21, -128)}
              {text(m.name.slice(0, 24), 6, 18, -32, ink, 'bold', 139)}
              {text(peso(m.total), 6, 16, 95, ink, 'bold', 92)}
            </G>
          ))}
        </G>
      )}
      {page === 'category' && (
        <G>
          {text('Biggest category', 145, 25)}
          {text(d.topCategory.share + '%', 258, 110)}
          <Pet kind={kind} y={355} scale={kind === 'bunny' ? 0.6 : 0.84} tilt={8} />
          {text(d.topCategory.name, 480, 46)}
          {text(peso(d.topCategory.total) + ' spent', 520, 21)}
        </G>
      )}
      {page === 'date' && (
        <G>
          {text('Biggest spend day', 144, 30)}
          <Rect x={38} y={186} width={284} height={276} fill={paper} stroke={ink} strokeWidth={4} />
          <Rect x={38} y={186} width={284} height={65} fill={ink} />
          {text(d.biggestDay.label.split(' ')[0], 230, 33, 180, paper)}
          {text(d.biggestDay.label.split(' ')[1], 396, 147)}
          <Ellipse
            cx={180}
            cy={352}
            rx={105}
            ry={79}
            rotation={-11}
            origin="180,352"
            fill="none"
            stroke="#D65333"
            strokeWidth={5}
          />
          {text(peso(d.biggestDay.total), 523, 39)}
        </G>
      )}
      {page === 'hour' && (
        <G>
          {text('My busiest hour', 149, 32)}
          <Circle cx={180} cy={302} r={121} fill={gold} />
          <Pet kind={kind} y={312} tilt={8} />
          {text(d.peakHour.label, 484, 61)}
          {text(d.peakHour.count + ' expenses logged in this hour', 523, 16)}
        </G>
      )}
      {page === 'plans' && (
        <G>
          {text('On repeat', 170, 50)}
          <Pet kind={kind} y={305} />
          {text(d.subsCount + ' active ' + (d.subsCount === 1 ? 'plan' : 'plans'), 446, 24)}
          {text(peso(d.subsYearly) + ' / year', 498, 38)}
          {text('At current rates', 531, 15)}
        </G>
      )}
      {page === 'loans' && (
        <G>
          {text('Utang ledger', 169, 43)}
          <Pet kind={kind} y={290} tilt={5} />
          {text('All recorded loans · original amounts', 413, 15)}
          {row('Lent', peso(d.utangLent), 462)}
          {row('Borrowed', peso(d.utangBorrowed), 506)}
        </G>
      )}
      {page === 'months' && (
        <G>
          {text('Month by month', 161, 36)}
          {text('Highest spend in ' + d.worstMonth.month, 205, 21)}
          {text(peso(d.worstMonth.total), 256, 44)}
          {d.monthlyTotals.map((m, i) => {
            const h = (185 * m.total) / d.worstMonth.total;
            return (
              <G key={m.month}>
                <Rect
                  x={31 + 25 * i}
                  y={488 - h}
                  width={20}
                  height={h}
                  fill={m.total === d.worstMonth.total ? ink : '#498563'}
                />
                {text(m.month[0], 511, 13, 41 + 25 * i)}
              </G>
            );
          })}
        </G>
      )}
      {page === 'poster' && (
        <G>
          {text(caption.trim() || title, 155, 40)}
          <Path
            fill={gold}
            d="M180 177 L214 216 272 198 275 253 332 277 302 322 330 373 269 382 253 438 195 412 150 445 118 406 57 418 64 362 21 328 57 288 32 231 98 235 129 184 156 212Z"
          />
          <Pet kind={kind} y={315} scale={kind === 'bunny' ? 0.97 : 1.13} />
          {text(entry + ' logged', 491, 21)}
          {text(
            amounts
              ? peso(d.totalSpent) + ' spent'
              : d.expenseCount >= 3
                ? d.topCategory.name + ' · ' + d.topCategory.share + '% of spending'
                : 'One entry at a time.',
            531,
            22,
          )}
        </G>
      )}
      {text(page === 'poster' ? 'MY YEAR IN PESOS' : 'EGGY    /    ' + String(d.year), 590, 13)}
    </Svg>
  );
});
