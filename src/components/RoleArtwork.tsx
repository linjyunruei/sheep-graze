import React, { useId, useState } from 'react';
import { ROLES } from '../data/roles';
import { RoleId } from '../types/game';

interface RoleArtworkProps {
  roleId: RoleId;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

// Raster illustrations that carry an outer cream paper border around the hand-inked plate
const PAPER_BORDERED_ROLES = new Set<RoleId>([
  'greedy_sheep',
  'shepherd_dog',
  'normal_sheep',
  'stinky_sheep',
  'alpaca',
  'wolf_in_sheep_clothing',
]);

function InkFrameOverlay({ idPrefix }: { idPrefix: string }) {
  return (
    <>
      <rect
        x="3"
        y="3"
        width="194"
        height="194"
        rx="12"
        fill="none"
        stroke="#1C1917"
        strokeWidth="2.4"
        strokeOpacity="0.45"
      />
      <rect
        x="7"
        y="7"
        width="186"
        height="186"
        rx="9"
        fill="none"
        stroke="#FEF3C7"
        strokeWidth="1"
        strokeOpacity="0.22"
      />
      <rect
        x="0"
        y="0"
        width="200"
        height="200"
        fill={`url(#${idPrefix}-vignette)`}
        pointerEvents="none"
      />
    </>
  );
}

function WoolCurlLines({ paths, stroke = '#44403C' }: { paths: string[]; stroke?: string }) {
  return (
    <g fill="none" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" opacity="0.65">
      {paths.map((d, idx) => (
        <path key={idx} d={d} />
      ))}
    </g>
  );
}

function StorybookPortraitSvg({ roleId }: { roleId: RoleId }) {
  const rawUid = useId();
  const uid = rawUid.replace(/[^a-zA-Z0-9_-]/g, '');

  const commonDefs = (
    <radialGradient id={`${uid}-vignette`} cx="50%" cy="46%" r="65%">
      <stop offset="65%" stopColor="#000000" stopOpacity="0" />
      <stop offset="100%" stopColor="#0C0A09" stopOpacity="0.34" />
    </radialGradient>
  );

  switch (roleId) {
    case 'clean_mouth_sheep':
      return (
        <svg viewBox="0 0 200 200" className="w-full h-full" aria-hidden="true">
          <defs>
            {commonDefs}
            <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#141933" />
              <stop offset="58%" stopColor="#262B4E" />
              <stop offset="100%" stopColor="#1A2628" />
            </linearGradient>
            <radialGradient id={`${uid}-wool`} cx="45%" cy="35%" r="60%">
              <stop offset="0%" stopColor="#F8FAFC" />
              <stop offset="65%" stopColor="#E2E8F0" />
              <stop offset="100%" stopColor="#94A3B8" />
            </radialGradient>
            <linearGradient id={`${uid}-vest`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#4C1D3D" />
              <stop offset="100%" stopColor="#231026" />
            </linearGradient>
          </defs>
          <rect width="200" height="200" fill={`url(#${uid}-sky)`} />
          {/* Moonlit hill & lantern */}
          <path d="M0 144 Q55 124 115 138 T200 132 L200 200 L0 200 Z" fill="#182722" />
          <path d="M150 32 A16 16 0 1 0 164 49 A13 13 0 1 1 150 32 Z" fill="#FEF3C7" opacity="0.9" />
          <g fill="#FDE68A" opacity="0.7">
            <circle cx="34" cy="30" r="1.5" />
            <circle cx="72" cy="22" r="1.2" />
            <circle cx="116" cy="36" r="1.6" />
          </g>
          {/* Tailored vest shoulders */}
          <path
            d="M44 198 C46 154 64 134 100 134 C136 134 154 154 156 198 Z"
            fill={`url(#${uid}-vest)`}
            stroke="#1C1917"
            strokeWidth="3"
          />
          <path d="M84 136 L100 168 L116 136" fill="#F8FAFC" stroke="#1C1917" strokeWidth="2.4" />
          <path d="M92 146 L100 153 L108 146 L104 140 L96 140 Z" fill="#9F1239" stroke="#1C1917" strokeWidth="1.8" />
          {/* Fluffy wool hood/head */}
          <path
            d="M54 88 C42 74 44 50 62 42 C72 28 96 26 112 34 C132 30 148 44 146 66 C158 78 152 104 136 112 C132 132 114 142 98 142 C78 142 58 128 54 106 Z"
            fill={`url(#${uid}-wool)`}
            stroke="#1C1917"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {/* Ears */}
          <path d="M52 72 C32 68 24 80 34 90 C42 96 54 90 58 82 Z" fill="#CBD5E1" stroke="#1C1917" strokeWidth="2.6" />
          <path d="M144 70 C164 66 172 78 162 88 C154 94 142 88 138 80 Z" fill="#CBD5E1" stroke="#1C1917" strokeWidth="2.6" />
          {/* Sculpted face */}
          <path
            d="M68 74 C66 56 80 48 100 48 C120 48 132 58 130 78 C128 104 116 122 100 122 C82 122 70 104 68 74 Z"
            fill="#F5EBE0"
            stroke="#1C1917"
            strokeWidth="2.8"
          />
          <WoolCurlLines
            paths={[
              'M72 44 Q82 36 92 44',
              'M96 40 Q108 32 118 42',
              'M122 50 Q134 48 136 58',
              'M58 96 Q52 106 62 114',
            ]}
          />
          {/* Sly half-lidded eyes */}
          <g>
            <ellipse cx="86" cy="79" rx="7" ry="5" fill="#FFFDF9" stroke="#1C1917" strokeWidth="2" />
            <circle cx="88" cy="79" r="3" fill="#B45309" />
            <circle cx="88.5" cy="79" r="1.5" fill="#1C1917" />
            <circle cx="89.5" cy="77.5" r="1" fill="#FFFFFF" />
            <path d="M77 75 Q86 72 95 76" fill="none" stroke="#1C1917" strokeWidth="2.4" strokeLinecap="round" />

            <ellipse cx="114" cy="79" rx="7" ry="5" fill="#FFFDF9" stroke="#1C1917" strokeWidth="2" />
            <circle cx="116" cy="79" r="3" fill="#B45309" />
            <circle cx="116.5" cy="79" r="1.5" fill="#1C1917" />
            <circle cx="117.5" cy="77.5" r="1" fill="#FFFFFF" />
            <path d="M105 76 Q114 72 123 75" fill="none" stroke="#1C1917" strokeWidth="2.4" strokeLinecap="round" />
          </g>
          {/* Nose */}
          <path d="M93 102 Q100 108 107 102" fill="none" stroke="#78350F" strokeWidth="2.2" strokeLinecap="round" />
          {/* Raised hoof holding embroidered silk handkerchief */}
          <path
            d="M104 114 C122 104 148 112 152 134 C140 144 120 154 106 148 C96 138 96 122 104 114 Z"
            fill="#FFFFFF"
            stroke="#475569"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path d="M110 124 Q126 118 142 130 M112 136 Q128 132 138 140" fill="none" stroke="#CBD5E1" strokeWidth="1.6" />
          <path
            d="M124 144 C124 130 138 128 142 140 L146 164 L124 166 Z"
            fill="#334155"
            stroke="#1C1917"
            strokeWidth="2.6"
          />
          {/* Clean sparkle */}
          <path d="M54 54 L57 62 L65 65 L57 68 L54 76 L51 68 L43 65 L51 62 Z" fill="#FDE047" />
          <InkFrameOverlay idPrefix={uid} />
        </svg>
      );

    case 'loud_sheep':
      return (
        <svg viewBox="0 0 200 200" className="w-full h-full" aria-hidden="true">
          <defs>
            {commonDefs}
            <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#7C2D12" />
              <stop offset="55%" stopColor="#991B1B" />
              <stop offset="100%" stopColor="#2A1215" />
            </linearGradient>
            <linearGradient id={`${uid}-brass`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="50%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#92400E" />
            </linearGradient>
          </defs>
          <rect width="200" height="200" fill={`url(#${uid}-sky)`} />
          {/* Dramatic acoustic burst rays */}
          <g fill="#FBBF24" opacity="0.16">
            <polygon points="105,105 200,20 200,52" />
            <polygon points="105,105 200,72 200,104" />
            <polygon points="105,105 200,126 200,162" />
          </g>
          <path d="M0 158 Q60 144 130 154 L200 148 L200 200 L0 200 Z" fill="#2A1812" />
          {/* Ruffled sheep torso & fleece with layered wool shadows */}
          <path
            d="M16 198 C16 146 42 122 72 126 C96 130 110 152 108 198 Z"
            fill="#F8FAFC"
            stroke="#1C1917"
            strokeWidth="3"
          />
          <path d="M24 176 Q48 164 68 178 Q86 168 102 184" fill="none" stroke="#CBD5E1" strokeWidth="2.4" strokeLinecap="round" />
          <path
            d="M28 96 C20 74 34 48 56 44 C66 30 92 32 102 50 C114 60 112 86 98 102 C92 120 70 128 52 124 C36 120 28 110 28 96 Z"
            fill="#FFFBEB"
            stroke="#1C1917"
            strokeWidth="3"
          />
          <path d="M30 74 C14 70 12 84 24 90 C30 92 36 86 38 80 Z" fill="#E2E8F0" stroke="#1C1917" strokeWidth="2.5" />
          {/* Tilted shouting face */}
          <path
            d="M48 64 C54 50 74 48 88 58 C100 68 98 92 86 106 C74 118 54 114 48 98 C44 86 44 74 48 64 Z"
            fill="#FEE2E2"
            stroke="#1C1917"
            strokeWidth="2.8"
          />
          {/* Wide expressive eye & open bellowing mouth */}
          <circle cx="68" cy="73" r="6.5" fill="#FFFFFF" stroke="#1C1917" strokeWidth="2" />
          <circle cx="70" cy="72" r="2.8" fill="#1C1917" />
          <circle cx="71" cy="71" r="1" fill="#FFFFFF" />
          <path d="M58 63 L76 66" stroke="#1C1917" strokeWidth="2.6" strokeLinecap="round" />
          <ellipse cx="82" cy="92" rx="10" ry="8" fill="#7F1D1D" stroke="#1C1917" strokeWidth="2.4" />
          <ellipse cx="83" cy="96" rx="5" ry="3" fill="#FB7185" />
          {/* Brass megaphone */}
          <path
            d="M90 88 L142 54 L148 116 L90 98 Z"
            fill={`url(#${uid}-brass)`}
            stroke="#1C1917"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <path d="M98 86 L136 66" fill="none" stroke="#FEF9C3" strokeWidth="2" opacity="0.65" />
          <ellipse cx="145" cy="85" rx="9" ry="31" fill="#78350F" stroke="#1C1917" strokeWidth="2.6" />
          <path d="M104 102 L100 122 L110 124 L114 104 Z" fill="#92400E" stroke="#1C1917" strokeWidth="2.2" />
          {/* Hoof gripping megaphone handle */}
          <path d="M84 128 C92 114 104 116 108 128 L104 148 L82 146 Z" fill="#334155" stroke="#1C1917" strokeWidth="2.5" />
          {/* Sound shockwaves & rustic grass tufts */}
          <path d="M158 62 Q174 84 158 106" fill="none" stroke="#FEF08A" strokeWidth="4.2" strokeLinecap="round" />
          <path d="M170 46 Q192 84 170 122" fill="none" stroke="#FBBF24" strokeWidth="4" strokeLinecap="round" />
          <path d="M182 32 Q204 84 182 136" fill="none" stroke="#FB923C" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M128 192 L124 172 M132 192 L134 168 M136 192 L144 174 M168 192 L164 174 M172 192 L176 170" stroke="#4D7C0F" strokeWidth="2.4" strokeLinecap="round" />
          <WoolCurlLines paths={['M44 50 Q56 42 68 48', 'M72 46 Q84 40 94 50', 'M40 144 Q56 138 66 150', 'M52 158 Q68 152 78 164']} />
          <InkFrameOverlay idPrefix={uid} />
        </svg>
      );

    case 'ruminating_sheep':
      return (
        <svg viewBox="0 0 200 200" className="w-full h-full" aria-hidden="true">
          <defs>
            {commonDefs}
            <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1F1916" />
              <stop offset="60%" stopColor="#3B2A1E" />
              <stop offset="100%" stopColor="#171913" />
            </linearGradient>
            <linearGradient id={`${uid}-cloak`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#57534E" />
              <stop offset="100%" stopColor="#292524" />
            </linearGradient>
          </defs>
          <rect width="200" height="200" fill={`url(#${uid}-sky)`} />
          {/* Dark bramble silhouettes */}
          <path d="M0 150 Q65 130 130 145 T200 138 L200 200 L0 200 Z" fill="#141B14" />
          <path d="M18 145 Q28 105 14 70 M182 142 Q170 98 188 64" fill="none" stroke="#1C1917" strokeWidth="4" strokeOpacity="0.55" />
          {/* Heavy shadowed cowl / cloak */}
          <path
            d="M34 198 C34 134 52 54 100 32 C148 54 166 134 166 198 Z"
            fill={`url(#${uid}-cloak)`}
            stroke="#1C1917"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <path d="M56 108 C52 72 72 48 100 48 C128 48 148 72 144 108 C142 132 128 146 100 146 C72 146 58 132 56 108 Z" fill="#1C1917" opacity="0.55" />
          {/* Woolly fringe peeking under hood */}
          <path
            d="M64 80 C66 64 84 56 100 56 C116 56 134 64 136 80 L132 92 C116 84 84 84 68 92 Z"
            fill="#E7E5E4"
            stroke="#1C1917"
            strokeWidth="2.5"
          />
          {/* Face with pronounced golden-lit bulging cheek */}
          <path
            d="M68 82 C68 68 84 64 100 64 C118 64 132 72 132 90 C134 106 142 116 132 128 C122 138 102 136 84 132 C70 128 66 108 68 82 Z"
            fill="#E7D8C5"
            stroke="#1C1917"
            strokeWidth="2.8"
          />
          {/* Subtle glowing cud inside cheek */}
          <ellipse cx="121" cy="116" rx="13" ry="11" fill="#FDE68A" opacity="0.65" />
          <path d="M114 128 Q128 130 132 118" fill="none" stroke="#B45309" strokeWidth="2.2" strokeLinecap="round" />
          {/* Calculating narrowed eyes */}
          <path d="M78 90 Q88 86 96 92" fill="none" stroke="#1C1917" strokeWidth="2.8" strokeLinecap="round" />
          <ellipse cx="87" cy="94" rx="5.5" ry="3.8" fill="#FEF3C7" stroke="#1C1917" strokeWidth="1.8" />
          <circle cx="88" cy="94" r="2.2" fill="#78350F" />
          <path d="M106 92 Q115 86 124 90" fill="none" stroke="#1C1917" strokeWidth="2.8" strokeLinecap="round" />
          <ellipse cx="115" cy="94" rx="5.5" ry="3.8" fill="#FEF3C7" stroke="#1C1917" strokeWidth="1.8" />
          <circle cx="116" cy="94" r="2.2" fill="#78350F" />
          {/* Smirking mouth + glowing golden grass stem */}
          <path d="M90 116 Q102 122 116 115" fill="none" stroke="#1C1917" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M114 116 L160 100" stroke="#FBBF24" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M144 106 L156 96 M148 104 L162 104" stroke="#FEF08A" strokeWidth="2.2" strokeLinecap="round" />
          {/* Cloak folds */}
          <path d="M62 146 Q74 172 68 198 M138 146 Q126 172 132 198" fill="none" stroke="#1C1917" strokeWidth="2.2" opacity="0.6" />
          <InkFrameOverlay idPrefix={uid} />
        </svg>
      );

    case 'hypnotic_sheep':
      return (
        <svg viewBox="0 0 200 200" className="w-full h-full" aria-hidden="true">
          <defs>
            {commonDefs}
            <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1B1035" />
              <stop offset="60%" stopColor="#3B1B63" />
              <stop offset="100%" stopColor="#150E26" />
            </linearGradient>
            <radialGradient id={`${uid}-mist`} cx="50%" cy="60%" r="55%">
              <stop offset="0%" stopColor="#C084FC" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#7E22CE" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="200" height="200" fill={`url(#${uid}-sky)`} />
          <rect width="200" height="200" fill={`url(#${uid}-mist)`} />
          {/* Crescent moon & starry night */}
          <path d="M148 24 A18 18 0 1 0 164 46 A14 14 0 1 1 148 24 Z" fill="#FEF08A" />
          <g fill="#E9D5FF" opacity="0.8">
            <circle cx="32" cy="28" r="1.8" />
            <circle cx="64" cy="18" r="1.4" />
            <circle cx="110" cy="26" r="1.6" />
            <circle cx="176" cy="68" r="1.4" />
          </g>
          {/* Floating lullaby notes */}
          <g fill="#E9D5FF" opacity="0.75">
            <circle cx="34" cy="66" r="4" />
            <path d="M38 66 L38 48 L48 44 L48 60" fill="none" stroke="#E9D5FF" strokeWidth="2.4" />
            <circle cx="44" cy="61" r="4" />
          </g>
          {/* Mystic robe */}
          <path
            d="M42 198 C46 148 66 128 100 128 C134 128 154 148 158 198 Z"
            fill="#4C1D95"
            stroke="#1C1917"
            strokeWidth="3"
          />
          {/* Lavender sheep wool */}
          <path
            d="M54 88 C44 74 48 48 66 42 C76 28 104 26 118 36 C136 36 148 54 144 74 C154 88 144 114 128 118 C118 134 82 134 72 118 C54 112 48 98 54 88 Z"
            fill="#F3E8FF"
            stroke="#1C1917"
            strokeWidth="3"
          />
          <path d="M52 72 C34 70 28 82 38 90 C44 94 54 88 56 80 Z" fill="#DDD6FE" stroke="#1C1917" strokeWidth="2.4" />
          <path d="M144 72 C162 70 168 82 158 90 C152 94 142 88 140 80 Z" fill="#DDD6FE" stroke="#1C1917" strokeWidth="2.4" />
          {/* Gentle hypnotic face */}
          <path
            d="M68 74 C68 56 82 50 100 50 C118 50 132 56 132 76 C130 102 116 118 100 118 C82 118 70 102 68 74 Z"
            fill="#EDE9FE"
            stroke="#1C1917"
            strokeWidth="2.6"
          />
          {/* Hypnotic spiral eyes */}
          <g fill="none" stroke="#581C87" strokeWidth="2.1" strokeLinecap="round">
            <circle cx="85" cy="78" r="7" fill="#FAF5FF" stroke="#1C1917" strokeWidth="1.8" />
            <path d="M85 78 m-3 0 a3 3 0 1 0 6 0 a2 2 0 1 0 -4 0" />
            <circle cx="115" cy="78" r="7" fill="#FAF5FF" stroke="#1C1917" strokeWidth="1.8" />
            <path d="M115 78 m-3 0 a3 3 0 1 0 6 0 a2 2 0 1 0 -4 0" />
          </g>
          <path d="M93 102 Q100 106 107 102" fill="none" stroke="#6B21A8" strokeWidth="2.2" strokeLinecap="round" />
          {/* Golden pocket watch pendulum swinging */}
          <path d="M142 126 Q152 144 148 164" fill="none" stroke="#FDE047" strokeWidth="2.2" strokeDasharray="3 2" />
          <circle cx="148" cy="176" r="14" fill="#F59E0B" stroke="#1C1917" strokeWidth="2.6" />
          <circle cx="148" cy="176" r="9.5" fill="#FEF9C3" stroke="#78350F" strokeWidth="1.5" />
          <path d="M148 170 L148 176 L153 179" fill="none" stroke="#1C1917" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M145 148 Q166 154 162 178" fill="none" stroke="#FDE047" strokeWidth="1.8" opacity="0.6" />
          <WoolCurlLines paths={['M74 44 Q86 36 98 44', 'M102 42 Q114 36 124 44']} stroke="#6B21A8" />
          <InkFrameOverlay idPrefix={uid} />
        </svg>
      );

    case 'ram':
      return (
        <svg viewBox="0 0 200 200" className="w-full h-full" aria-hidden="true">
          <defs>
            {commonDefs}
            <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3B1F16" />
              <stop offset="55%" stopColor="#7C2D12" />
              <stop offset="100%" stopColor="#1C1917" />
            </linearGradient>
            <linearGradient id={`${uid}-horn`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#F59E0B" />
              <stop offset="55%" stopColor="#B45309" />
              <stop offset="100%" stopColor="#451A03" />
            </linearGradient>
          </defs>
          <rect width="200" height="200" fill={`url(#${uid}-sky)`} />
          {/* Jagged highland mountain ridge */}
          <polygon points="0,152 46,102 92,138 142,92 200,146 200,200 0,200" fill="#292524" />
          {/* Heavy muscular chest fleece */}
          <path
            d="M40 198 C44 148 64 128 100 128 C136 128 156 148 160 198 Z"
            fill="#E7E5E4"
            stroke="#1C1917"
            strokeWidth="3.2"
          />
          {/* Massive grooved spiral horns */}
          <path
            d="M78 58 C56 26 18 32 16 74 C14 108 48 124 62 102 C68 92 58 78 46 82 C36 86 38 98 46 98"
            fill="none"
            stroke="#1C1917"
            strokeWidth="22"
            strokeLinecap="round"
          />
          <path
            d="M78 58 C56 26 18 32 16 74 C14 108 48 124 62 102 C68 92 58 78 46 82 C36 86 38 98 46 98"
            fill="none"
            stroke={`url(#${uid}-horn)`}
            strokeWidth="16"
            strokeLinecap="round"
          />
          <path
            d="M122 58 C144 26 182 32 184 74 C186 108 152 124 138 102 C132 92 142 78 154 82 C164 86 162 98 154 98"
            fill="none"
            stroke="#1C1917"
            strokeWidth="22"
            strokeLinecap="round"
          />
          <path
            d="M122 58 C144 26 182 32 184 74 C186 108 152 124 138 102 C132 92 142 78 154 82 C164 86 162 98 154 98"
            fill="none"
            stroke={`url(#${uid}-horn)`}
            strokeWidth="16"
            strokeLinecap="round"
          />
          {/* Horn ridges */}
          <g fill="none" stroke="#451A03" strokeWidth="2.2" opacity="0.8">
            <path d="M56 38 L50 52 M36 46 L42 60 M24 66 L36 72 M26 92 L38 88" />
            <path d="M144 38 L150 52 M164 46 L158 60 M176 66 L164 72 M174 92 L162 88" />
          </g>
          {/* Ram brow & sculpted face */}
          <path
            d="M66 74 C66 52 82 44 100 44 C118 44 134 52 134 74 L126 122 C122 136 112 144 100 144 C88 144 78 136 74 122 Z"
            fill="#F5F5F4"
            stroke="#1C1917"
            strokeWidth="3.2"
          />
          <path d="M74 58 Q100 48 126 58 L122 72 Q100 66 78 72 Z" fill="#D6D3D1" stroke="#1C1917" strokeWidth="2" />
          {/* Fierce eyes & furrowed brow */}
          <path d="M76 80 L94 86 M124 80 L106 86" stroke="#1C1917" strokeWidth="3.4" strokeLinecap="round" />
          <circle cx="85" cy="89" r="5" fill="#FDE047" stroke="#1C1917" strokeWidth="1.8" />
          <rect x="83" y="88" width="4" height="2" fill="#1C1917" />
          <circle cx="115" cy="89" r="5" fill="#FDE047" stroke="#1C1917" strokeWidth="1.8" />
          <rect x="113" y="88" width="4" height="2" fill="#1C1917" />
          {/* Bridge of nose & battle scar */}
          <path d="M100 84 L100 118" stroke="#A8A29E" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M112 104 L120 112" stroke="#991B1B" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M90 124 L100 130 L110 124" fill="none" stroke="#1C1917" strokeWidth="2.6" strokeLinecap="round" />
          <InkFrameOverlay idPrefix={uid} />
        </svg>
      );

    case 'dazed_sheep':
      return (
        <svg viewBox="0 0 200 200" className="w-full h-full" aria-hidden="true">
          <defs>
            {commonDefs}
            <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#60A5FA" />
              <stop offset="62%" stopColor="#BFDBFE" />
              <stop offset="100%" stopColor="#4ADE80" />
            </linearGradient>
          </defs>
          <rect width="200" height="200" fill={`url(#${uid}-sky)`} />
          {/* Sunny clouds & rolling meadow */}
          <path d="M16 44 Q32 26 52 38 Q68 24 84 42 Q88 52 72 54 L24 54 Q10 52 16 44 Z" fill="#FFFFFF" opacity="0.88" />
          <path d="M0 146 Q68 126 132 142 T200 136 L200 200 L0 200 Z" fill="#16A34A" />
          {/* Extra cloud-like fluffy wool pile */}
          <path
            d="M42 198 C42 152 60 136 100 136 C140 136 158 152 158 198 Z"
            fill="#FFFFFF"
            stroke="#1C1917"
            strokeWidth="3"
          />
          <path
            d="M46 96 C34 80 38 52 58 44 C64 24 94 18 112 30 C134 22 156 38 154 62 C168 78 160 108 142 118 C134 136 114 146 98 144 C78 144 54 128 46 96 Z"
            fill="#FFFFFF"
            stroke="#1C1917"
            strokeWidth="3"
          />
          {/* Floppy ears */}
          <path d="M44 76 C22 78 18 94 32 100 C40 102 48 94 50 86 Z" fill="#E2E8F0" stroke="#1C1917" strokeWidth="2.6" />
          <path d="M156 76 C178 78 182 94 168 100 C160 102 152 94 150 86 Z" fill="#E2E8F0" stroke="#1C1917" strokeWidth="2.6" />
          {/* Sweet goofy face */}
          <path
            d="M66 80 C66 60 82 52 100 52 C118 52 134 60 134 80 C134 108 118 128 100 128 C82 128 66 108 66 80 Z"
            fill="#FEF3C7"
            stroke="#1C1917"
            strokeWidth="2.8"
          />
          {/* Rosy cheeks */}
          <ellipse cx="76" cy="98" rx="7" ry="4.5" fill="#FDA4AF" opacity="0.65" />
          <ellipse cx="124" cy="98" rx="7" ry="4.5" fill="#FDA4AF" opacity="0.65" />
          {/* Asymmetrical googly-cute eyes */}
          <circle cx="84" cy="84" r="9" fill="#FFFFFF" stroke="#1C1917" strokeWidth="2.4" />
          <circle cx="81" cy="82" r="3.6" fill="#1C1917" />
          <circle cx="80" cy="81" r="1.4" fill="#FFFFFF" />
          <circle cx="116" cy="86" r="9" fill="#FFFFFF" stroke="#1C1917" strokeWidth="2.4" />
          <circle cx="119" cy="88" r="3.6" fill="#1C1917" />
          <circle cx="118" cy="87" r="1.4" fill="#FFFFFF" />
          {/* Toothless open gummy grin */}
          <path d="M90 107 Q100 118 110 107 Q100 104 90 107 Z" fill="#FB7185" stroke="#1C1917" strokeWidth="2.2" />
          {/* Dandelion puff & floating seeds */}
          <path d="M164 150 Q160 116 168 88" fill="none" stroke="#14532D" strokeWidth="2.4" />
          <circle cx="168" cy="84" r="10" fill="#FFFFFF" fillOpacity="0.85" stroke="#CBD5E1" strokeWidth="1.5" strokeDasharray="2 2" />
          <path d="M148 56 L154 62 M152 54 L148 64 M136 42 L142 46" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
          <WoolCurlLines paths={['M66 44 Q82 32 96 42', 'M102 38 Q118 28 132 42', 'M76 154 Q100 144 124 154']} />
          <InkFrameOverlay idPrefix={uid} />
        </svg>
      );

    case 'shearer':
      return (
        <svg viewBox="0 0 200 200" className="w-full h-full" aria-hidden="true">
          <defs>
            {commonDefs}
            <linearGradient id={`${uid}-barn`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1E293B" />
              <stop offset="55%" stopColor="#334155" />
              <stop offset="100%" stopColor="#422006" />
            </linearGradient>
            <linearGradient id={`${uid}-steel`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#F8FAFC" />
              <stop offset="50%" stopColor="#94A3B8" />
              <stop offset="100%" stopColor="#475569" />
            </linearGradient>
          </defs>
          <rect width="200" height="200" fill={`url(#${uid}-barn)`} />
          {/* Timber barn beams & warm lantern glow */}
          <rect x="0" y="148" width="200" height="52" fill="#451A03" />
          <path d="M22 0 L22 150 M178 0 L178 150" stroke="#1C1917" strokeWidth="8" opacity="0.4" />
          <circle cx="158" cy="34" r="24" fill="#FDE047" opacity="0.22" />
          <path d="M158 0 L158 24" stroke="#1C1917" strokeWidth="2.5" />
          <rect x="150" y="24" width="16" height="20" rx="4" fill="#F59E0B" stroke="#1C1917" strokeWidth="2.2" />
          {/* Sheep artisan head + leather apron */}
          <path
            d="M36 198 C40 146 62 126 100 126 C138 126 160 146 164 198 Z"
            fill="#92400E"
            stroke="#1C1917"
            strokeWidth="3"
          />
          <path d="M72 134 L72 198 M128 134 L128 198" stroke="#451A03" strokeWidth="3" />
          <path
            d="M58 84 C48 66 56 42 78 38 C90 28 112 28 124 38 C144 44 152 68 142 86 C136 112 118 126 100 126 C82 126 64 112 58 84 Z"
            fill="#F1F5F9"
            stroke="#1C1917"
            strokeWidth="3"
          />
          <path
            d="M72 72 C72 56 84 50 100 50 C116 50 128 56 128 72 C126 98 114 114 100 114 C86 114 74 98 72 72 Z"
            fill="#E2E8F0"
            stroke="#1C1917"
            strokeWidth="2.6"
          />
          {/* Determined craftsman gaze */}
          <path d="M78 72 L94 76 M122 72 L106 76" stroke="#1C1917" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="86" cy="79" r="3.6" fill="#1C1917" />
          <circle cx="87" cy="78" r="1.2" fill="#FFFFFF" />
          <circle cx="114" cy="79" r="3.6" fill="#1C1917" />
          <circle cx="115" cy="78" r="1.2" fill="#FFFFFF" />
          <path d="M93 98 Q100 102 107 98" fill="none" stroke="#1C1917" strokeWidth="2.4" strokeLinecap="round" />
          {/* Giant riveted wool shears held diagonally across chest */}
          <g>
            <path
              d="M36 92 L136 154 L126 168 L28 110 Z"
              fill={`url(#${uid}-steel)`}
              stroke="#1C1917"
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <path
              d="M164 92 L64 154 L74 168 L172 110 Z"
              fill={`url(#${uid}-steel)`}
              stroke="#1C1917"
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <circle cx="100" cy="134" r="6" fill="#F59E0B" stroke="#1C1917" strokeWidth="2.2" />
            <circle cx="62" cy="168" r="14" fill="none" stroke="#D97706" strokeWidth="6" />
            <circle cx="138" cy="168" r="14" fill="none" stroke="#D97706" strokeWidth="6" />
            <circle cx="62" cy="168" r="14" fill="none" stroke="#1C1917" strokeWidth="2" />
            <circle cx="138" cy="168" r="14" fill="none" stroke="#1C1917" strokeWidth="2" />
          </g>
          {/* Floating clipped wool puff */}
          <path d="M28 164 Q22 154 34 150 Q42 142 50 152 Q56 160 44 168 Z" fill="#F8FAFC" stroke="#1C1917" strokeWidth="2" />
          <InkFrameOverlay idPrefix={uid} />
        </svg>
      );

    case 'owl':
      return (
        <svg viewBox="0 0 200 200" className="w-full h-full" aria-hidden="true">
          <defs>
            {commonDefs}
            <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0F172A" />
              <stop offset="60%" stopColor="#1E1B4B" />
              <stop offset="100%" stopColor="#312E81" />
            </linearGradient>
            <linearGradient id={`${uid}-plumage`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#92400E" />
              <stop offset="100%" stopColor="#451A03" />
            </linearGradient>
          </defs>
          <rect width="200" height="200" fill={`url(#${uid}-sky)`} />
          {/* Full moon behind owl */}
          <circle cx="148" cy="48" r="26" fill="#FEF3C7" opacity="0.9" />
          <circle cx="154" cy="42" r="5" fill="#FDE68A" opacity="0.6" />
          <circle cx="38" cy="30" r="1.6" fill="#FFFFFF" />
          <circle cx="78" cy="20" r="1.4" fill="#FFFFFF" />
          <circle cx="24" cy="64" r="1.3" fill="#FFFFFF" />
          {/* Mossy oak branch */}
          <path d="M0 164 Q80 152 200 168 L200 184 Q80 168 0 180 Z" fill="#292524" stroke="#1C1917" strokeWidth="2.8" />
          {/* Owl body & folded wings */}
          <path
            d="M54 88 C44 124 52 162 100 164 C148 162 156 124 146 88 C140 58 122 44 100 44 C78 44 60 58 54 88 Z"
            fill={`url(#${uid}-plumage)`}
            stroke="#1C1917"
            strokeWidth="3"
          />
          {/* Ear tufts */}
          <path d="M60 58 L46 32 L78 48 Z" fill="#78350F" stroke="#1C1917" strokeWidth="2.6" strokeLinejoin="round" />
          <path d="M140 58 L154 32 L122 48 Z" fill="#78350F" stroke="#1C1917" strokeWidth="2.6" strokeLinejoin="round" />
          {/* Cream breast with scalloped feather ink strokes */}
          <path
            d="M68 102 C68 134 80 156 100 156 C120 156 132 134 132 102 Z"
            fill="#FEF3C7"
            stroke="#78350F"
            strokeWidth="2"
          />
          <g fill="none" stroke="#92400E" strokeWidth="1.8" opacity="0.75">
            <path d="M80 116 Q88 122 96 116 M104 116 Q112 122 120 116" />
            <path d="M76 130 Q86 136 96 130 M104 130 Q114 136 124 130" />
            <path d="M86 144 Q100 150 114 144" />
          </g>
          {/* Heart-shaped facial disc */}
          <path
            d="M62 72 C62 52 86 50 100 62 C114 50 138 52 138 72 C138 94 116 104 100 106 C84 104 62 94 62 72 Z"
            fill="#FDE68A"
            stroke="#1C1917"
            strokeWidth="2.6"
          />
          {/* Luminous amber eyes */}
          <circle cx="82" cy="76" r="11" fill="#F59E0B" stroke="#1C1917" strokeWidth="2.4" />
          <circle cx="82" cy="76" r="5" fill="#0F172A" />
          <circle cx="80" cy="74" r="2" fill="#FFFFFF" />
          <circle cx="118" cy="76" r="11" fill="#F59E0B" stroke="#1C1917" strokeWidth="2.4" />
          <circle cx="118" cy="76" r="5" fill="#0F172A" />
          <circle cx="116" cy="74" r="2" fill="#FFFFFF" />
          {/* Hooked beak */}
          <path d="M94 84 L106 84 L100 98 Z" fill="#D97706" stroke="#1C1917" strokeWidth="2.2" strokeLinejoin="round" />
          {/* Sharp talons on branch */}
          <path d="M82 158 L78 168 M88 158 L86 168 M112 158 L114 168 M118 158 L122 168" stroke="#F59E0B" strokeWidth="3.2" strokeLinecap="round" />
          <InkFrameOverlay idPrefix={uid} />
        </svg>
      );

    case 'twin_sheep':
      return (
        <svg viewBox="0 0 200 200" className="w-full h-full" aria-hidden="true">
          <defs>
            {commonDefs}
            <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#064E3B" />
              <stop offset="58%" stopColor="#14532D" />
              <stop offset="100%" stopColor="#052E16" />
            </linearGradient>
          </defs>
          <rect width="200" height="200" fill={`url(#${uid}-sky)`} />
          {/* Enchanted fireflies & clover hill */}
          <path d="M0 146 Q100 128 200 146 L200 200 L0 200 Z" fill="#166534" />
          <g fill="#FEF08A" opacity="0.8">
            <circle cx="34" cy="36" r="2.5" />
            <circle cx="100" cy="24" r="3" />
            <circle cx="166" cy="40" r="2.2" />
            <circle cx="180" cy="96" r="2" />
          </g>
          {/* Left twin */}
          <g>
            <path d="M22 198 C24 152 40 132 64 132 C86 132 100 152 102 198 Z" fill="#FFFFFF" stroke="#1C1917" strokeWidth="2.8" />
            <path d="M26 96 C18 80 24 58 42 54 C52 44 74 44 82 58 C94 66 94 92 84 106 C76 122 50 126 36 112 Z" fill="#FFFFFF" stroke="#1C1917" strokeWidth="2.8" />
            <path d="M24 84 C12 82 10 92 18 96 C24 98 28 94 30 88 Z" fill="#E2E8F0" stroke="#1C1917" strokeWidth="2.2" />
            <ellipse cx="60" cy="92" rx="22" ry="20" fill="#FEF3C7" stroke="#1C1917" strokeWidth="2.4" />
            <circle cx="52" cy="90" r="3" fill="#1C1917" />
            <circle cx="51" cy="89" r="1" fill="#FFFFFF" />
            <circle cx="69" cy="90" r="3" fill="#1C1917" />
            <circle cx="68" cy="89" r="1" fill="#FFFFFF" />
            <path d="M55 101 Q60 106 66 101" fill="none" stroke="#78350F" strokeWidth="2.2" strokeLinecap="round" />
          </g>
          {/* Right twin */}
          <g>
            <path d="M98 198 C100 152 114 132 136 132 C160 132 176 152 178 198 Z" fill="#F8FAFC" stroke="#1C1917" strokeWidth="2.8" />
            <path d="M118 58 C126 44 148 44 158 54 C176 58 182 80 174 96 C164 112 150 122 116 106 C106 92 106 66 118 58 Z" fill="#F8FAFC" stroke="#1C1917" strokeWidth="2.8" />
            <path d="M176 84 C188 82 190 92 182 96 C176 98 172 94 170 88 Z" fill="#E2E8F0" stroke="#1C1917" strokeWidth="2.2" />
            <ellipse cx="140" cy="92" rx="22" ry="20" fill="#FEF3C7" stroke="#1C1917" strokeWidth="2.4" />
            <circle cx="131" cy="90" r="3" fill="#1C1917" />
            <circle cx="130" cy="89" r="1" fill="#FFFFFF" />
            <circle cx="148" cy="90" r="3" fill="#1C1917" />
            <circle cx="147" cy="89" r="1" fill="#FFFFFF" />
            <path d="M134 101 Q140 106 145 101" fill="none" stroke="#78350F" strokeWidth="2.2" strokeLinecap="round" />
          </g>
          {/* Shared crimson-and-gold twin ribbon & heart knot */}
          <path d="M44 128 Q100 144 156 128" fill="none" stroke="#DC2626" strokeWidth="7" strokeLinecap="round" />
          <path d="M44 128 Q100 144 156 128" fill="none" stroke="#FDE047" strokeWidth="2" strokeDasharray="4 4" />
          <path d="M90 132 L100 140 L110 132 L106 146 L94 146 Z" fill="#F59E0B" stroke="#1C1917" strokeWidth="2" />
          <InkFrameOverlay idPrefix={uid} />
        </svg>
      );

    case 'scarecrow':
      return (
        <svg viewBox="0 0 200 200" className="w-full h-full" aria-hidden="true">
          <defs>
            {commonDefs}
            <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#431407" />
              <stop offset="55%" stopColor="#9A3412" />
              <stop offset="100%" stopColor="#1C1917" />
            </linearGradient>
          </defs>
          <rect width="200" height="200" fill={`url(#${uid}-sky)`} />
          {/* Harvest moon & wheat stalks */}
          <circle cx="100" cy="74" r="46" fill="#FDBA74" opacity="0.32" />
          <path d="M0 162 Q100 146 200 162 L200 200 L0 200 Z" fill="#292524" />
          {/* Wooden cross post & tattered scarecrow coat */}
          <path d="M94 94 L106 94 L106 200 L94 200 Z" fill="#451A03" stroke="#1C1917" strokeWidth="2.4" />
          <path d="M26 110 L174 110 L174 122 L26 122 Z" fill="#78350F" stroke="#1C1917" strokeWidth="2.6" />
          {/* Straw bursting from sleeves */}
          <path d="M26 112 L10 104 M24 116 L8 118 M26 120 L12 128" stroke="#FDE047" strokeWidth="3" strokeLinecap="round" />
          <path d="M174 112 L190 104 M176 116 L192 118 M174 120 L188 128" stroke="#FDE047" strokeWidth="3" strokeLinecap="round" />
          <path
            d="M42 106 L158 106 L150 132 L134 128 L138 188 L112 180 L100 192 L84 178 L62 188 L66 128 L50 132 Z"
            fill="#B45309"
            stroke="#1C1917"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {/* Stitched patch & twine belt */}
          <rect x="108" y="140" width="18" height="16" fill="#57534E" stroke="#1C1917" strokeWidth="1.8" />
          <path d="M68 158 Q100 166 132 158" fill="none" stroke="#FDE68A" strokeWidth="4" />
          {/* Burlap sack head */}
          <path
            d="M72 64 C72 44 128 44 128 64 C132 86 122 104 100 104 C78 104 68 86 72 64 Z"
            fill="#E7C27D"
            stroke="#1C1917"
            strokeWidth="2.8"
          />
          {/* Glowing amber button eyes & stitched grin */}
          <circle cx="88" cy="72" r="5" fill="#F59E0B" stroke="#1C1917" strokeWidth="2" />
          <circle cx="112" cy="72" r="5" fill="#F59E0B" stroke="#1C1917" strokeWidth="2" />
          <path d="M84 88 Q100 96 116 88 M88 85 L88 93 M96 88 L96 96 M104 88 L104 96 M112 85 L112 93" fill="none" stroke="#451A03" strokeWidth="2" strokeLinecap="round" />
          {/* Crooked wide-brimmed scarecrow hat + raven */}
          <path d="M52 54 Q100 44 148 56 Q100 64 52 54 Z" fill="#451A03" stroke="#1C1917" strokeWidth="2.6" />
          <path d="M74 52 L84 22 L116 26 L124 52 Z" fill="#78350F" stroke="#1C1917" strokeWidth="2.6" strokeLinejoin="round" />
          <path d="M128 46 Q136 32 146 38 L154 42 L144 46 L142 54 Z" fill="#0F172A" stroke="#1C1917" strokeWidth="1.6" />
          <InkFrameOverlay idPrefix={uid} />
        </svg>
      );

    case 'mower_goat':
      return (
        <svg viewBox="0 0 200 200" className="w-full h-full" aria-hidden="true">
          <defs>
            {commonDefs}
            <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#14532D" />
              <stop offset="56%" stopColor="#166534" />
              <stop offset="100%" stopColor="#052E16" />
            </linearGradient>
          </defs>
          <rect width="200" height="200" fill={`url(#${uid}-sky)`} />
          {/* Freshly striped grass pasture */}
          <path d="M0 144 L200 138 L200 200 L0 200 Z" fill="#22C55E" />
          <polygon points="0,158 200,150 200,174 0,182" fill="#16A34A" />
          {/* Swept-back ridged goat horns */}
          <path d="M84 48 Q64 20 40 24" fill="none" stroke="#1C1917" strokeWidth="10" strokeLinecap="round" />
          <path d="M84 48 Q64 20 40 24" fill="none" stroke="#D97706" strokeWidth="6.5" strokeLinecap="round" />
          <path d="M116 48 Q136 20 160 24" fill="none" stroke="#1C1917" strokeWidth="10" strokeLinecap="round" />
          <path d="M116 48 Q136 20 160 24" fill="none" stroke="#D97706" strokeWidth="6.5" strokeLinecap="round" />
          {/* Denim overalls */}
          <path d="M56 154 C60 118 76 106 100 106 C124 106 140 118 144 154 Z" fill="#1D4ED8" stroke="#1C1917" strokeWidth="2.8" />
          <rect x="86" y="118" width="28" height="20" rx="3" fill="#1E40AF" stroke="#1C1917" strokeWidth="2" />
          {/* Goat head & goatee */}
          <path
            d="M72 56 C72 42 86 38 100 38 C114 38 128 42 128 56 L120 96 C116 108 108 114 100 114 C92 114 84 108 80 96 Z"
            fill="#F1F5F9"
            stroke="#1C1917"
            strokeWidth="2.8"
          />
          <path d="M72 58 L54 64 L66 74 Z" fill="#CBD5E1" stroke="#1C1917" strokeWidth="2.2" />
          <path d="M128 58 L146 64 L134 74 Z" fill="#CBD5E1" stroke="#1C1917" strokeWidth="2.2" />
          <path d="M94 112 L100 126 L106 112 Z" fill="#CBD5E1" stroke="#1C1917" strokeWidth="2" />
          <circle cx="88" cy="68" r="4" fill="#FDE047" stroke="#1C1917" strokeWidth="1.8" />
          <rect x="86" y="67" width="4" height="2" fill="#1C1917" />
          <circle cx="112" cy="68" r="4" fill="#FDE047" stroke="#1C1917" strokeWidth="1.8" />
          <rect x="110" y="67" width="4" height="2" fill="#1C1917" />
          {/* Cast-iron & crimson vintage reel lawnmower */}
          <path d="M126 146 L160 110" stroke="#E2E8F0" strokeWidth="5" strokeLinecap="round" />
          <path d="M150 110 L172 110" stroke="#1C1917" strokeWidth="5.5" strokeLinecap="round" />
          <rect x="46" y="142" width="90" height="24" rx="8" fill="#DC2626" stroke="#1C1917" strokeWidth="2.8" />
          <circle cx="60" cy="168" r="15" fill="#334155" stroke="#1C1917" strokeWidth="2.8" />
          <circle cx="60" cy="168" r="6" fill="#CBD5E1" />
          <circle cx="122" cy="168" r="15" fill="#334155" stroke="#1C1917" strokeWidth="2.8" />
          <circle cx="122" cy="168" r="6" fill="#CBD5E1" />
          {/* Flying cut grass blades */}
          <path d="M36 164 L24 148 M42 154 L32 140 M48 168 L34 160" stroke="#86EFAC" strokeWidth="2.8" strokeLinecap="round" />
          <InkFrameOverlay idPrefix={uid} />
        </svg>
      );

    case 'scapegoat':
      return (
        <svg viewBox="0 0 200 200" className="w-full h-full" aria-hidden="true">
          <defs>
            {commonDefs}
            <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1E293B" />
              <stop offset="58%" stopColor="#451A03" />
              <stop offset="100%" stopColor="#1C1917" />
            </linearGradient>
            <linearGradient id={`${uid}-beam`} x1="0.5" y1="0" x2="0.5" y2="1">
              <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.52" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
            </linearGradient>
          </defs>
          <rect width="200" height="200" fill={`url(#${uid}-sky)`} />
          {/* Sunbeam breaking through storm clouds */}
          <polygon points="74,0 126,0 170,200 30,200" fill={`url(#${uid}-beam)`} />
          <path d="M0 156 Q100 138 200 156 L200 200 L0 200 Z" fill="#292524" />
          {/* Golden halo */}
          <ellipse cx="100" cy="34" rx="34" ry="8" fill="none" stroke="#FDE047" strokeWidth="5" />
          <ellipse cx="100" cy="34" rx="34" ry="8" fill="none" stroke="#FEF9C3" strokeWidth="2" />
          {/* Martyr cloak */}
          <path
            d="M42 198 C46 142 68 122 100 122 C132 122 154 142 158 198 Z"
            fill="#F5F5F4"
            stroke="#1C1917"
            strokeWidth="3"
          />
          <path d="M64 128 L100 154 L136 128 L130 162 L100 174 L70 162 Z" fill="#B45309" stroke="#1C1917" strokeWidth="2.4" />
          <circle cx="100" cy="144" r="6" fill="#FBBF24" stroke="#1C1917" strokeWidth="2" />
          {/* Noble goat horns & calm stoic face */}
          <path d="M84 56 Q68 34 50 40" fill="none" stroke="#1C1917" strokeWidth="9" strokeLinecap="round" />
          <path d="M84 56 Q68 34 50 40" fill="none" stroke="#94A3B8" strokeWidth="5.5" strokeLinecap="round" />
          <path d="M116 56 Q132 34 150 40" fill="none" stroke="#1C1917" strokeWidth="9" strokeLinecap="round" />
          <path d="M116 56 Q132 34 150 40" fill="none" stroke="#94A3B8" strokeWidth="5.5" strokeLinecap="round" />
          <path
            d="M72 64 C72 48 86 44 100 44 C114 44 128 48 128 64 L120 108 C116 120 108 126 100 126 C92 126 84 120 80 108 Z"
            fill="#FFFDF9"
            stroke="#1C1917"
            strokeWidth="2.8"
          />
          <path d="M72 66 L54 74 L66 84 Z" fill="#E2E8F0" stroke="#1C1917" strokeWidth="2.2" />
          <path d="M128 66 L146 74 L134 84 Z" fill="#E2E8F0" stroke="#1C1917" strokeWidth="2.2" />
          <circle cx="88" cy="78" r="4.2" fill="#1C1917" />
          <circle cx="87" cy="76.5" r="1.4" fill="#FFFFFF" />
          <circle cx="112" cy="78" r="4.2" fill="#1C1917" />
          <circle cx="111" cy="76.5" r="1.4" fill="#FFFFFF" />
          <path d="M92 104 Q100 110 108 104" fill="none" stroke="#78350F" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M95 124 L100 138 L105 124 Z" fill="#CBD5E1" stroke="#1C1917" strokeWidth="2" />
          <InkFrameOverlay idPrefix={uid} />
        </svg>
      );

    // Rich storybook SVG fallbacks for the 10 raster-illustrated roles
    case 'greedy_sheep':
    case 'glutton_sheep':
    case 'stinky_sheep':
    case 'wolf_in_sheep_clothing':
      return (
        <svg viewBox="0 0 200 200" className="w-full h-full" aria-hidden="true">
          <defs>
            {commonDefs}
            <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0F172A" />
              <stop offset="100%" stopColor="#1E293B" />
            </linearGradient>
          </defs>
          <rect width="200" height="200" fill={`url(#${uid}-sky)`} />
          <circle cx="152" cy="40" r="18" fill="#FEF3C7" opacity="0.85" />
          <path d="M52 100 C40 72 60 40 100 40 C140 40 160 72 148 100 C152 128 132 152 100 152 C68 152 48 128 52 100 Z" fill="#F1F5F9" stroke="#1C1917" strokeWidth="3" />
          <ellipse cx="100" cy="96" rx="30" ry="26" fill="#E2E8F0" stroke="#1C1917" strokeWidth="2.6" />
          <path d="M80 84 L94 90 M120 84 L106 90" stroke="#1C1917" strokeWidth="3" strokeLinecap="round" />
          <circle cx="87" cy="92" r="3.5" fill="#B91C1C" />
          <circle cx="113" cy="92" r="3.5" fill="#B91C1C" />
          <path d="M104 110 L146 94" stroke="#FBBF24" strokeWidth="4" strokeLinecap="round" />
          <InkFrameOverlay idPrefix={uid} />
        </svg>
      );

    case 'shepherd_dog':
    case 'herbalist':
    case 'guardian':
    case 'bell_sheep':
    case 'alpaca':
    case 'normal_sheep':
    default:
      return (
        <svg viewBox="0 0 200 200" className="w-full h-full" aria-hidden="true">
          <defs>
            {commonDefs}
            <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1E3A2F" />
              <stop offset="100%" stopColor="#0F241C" />
            </linearGradient>
          </defs>
          <rect width="200" height="200" fill={`url(#${uid}-sky)`} />
          <path d="M0 148 Q100 130 200 148 L200 200 L0 200 Z" fill="#166534" />
          <path d="M54 96 C42 70 62 42 100 42 C138 42 158 70 146 96 C148 126 130 148 100 148 C70 148 52 126 54 96 Z" fill="#FFFDF9" stroke="#1C1917" strokeWidth="3" />
          <ellipse cx="100" cy="94" rx="28" ry="24" fill="#FEF3C7" stroke="#1C1917" strokeWidth="2.5" />
          <circle cx="88" cy="90" r="3.5" fill="#1C1917" />
          <circle cx="112" cy="90" r="3.5" fill="#1C1917" />
          <path d="M92 104 Q100 110 108 104" fill="none" stroke="#78350F" strokeWidth="2.4" strokeLinecap="round" />
          <InkFrameOverlay idPrefix={uid} />
        </svg>
      );
  }
}

export const RoleArtwork: React.FC<RoleArtworkProps> = ({
  roleId,
  className = '',
  size = 'md',
}) => {
  const role = ROLES[roleId];
  const [imgError, setImgError] = useState(false);

  const sizeClass =
    size === 'sm'
      ? 'w-14 h-14 rounded-xl'
      : size === 'lg'
        ? 'w-28 h-28 rounded-2xl'
        : 'w-20 h-20 rounded-xl';

  const needsBorderCrop = PAPER_BORDERED_ROLES.has(roleId);
  const isTwinCrop = roleId === 'twin_sheep';

  return (
    <div
      className={`relative overflow-hidden bg-slate-900 shrink-0 ring-1 ring-inset ring-amber-950/25 shadow-sm ${sizeClass} ${className}`}
    >
      {role.imagePath && !imgError ? (
        <img
          src={role.imagePath}
          alt={role.name}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className={`w-full h-full object-cover ${
            needsBorderCrop
              ? 'scale-[1.1]'
              : isTwinCrop
                ? 'scale-[1.07] origin-top-left'
                : ''
          }`}
        />
      ) : (
        <StorybookPortraitSvg roleId={roleId} />
      )}
    </div>
  );
};
