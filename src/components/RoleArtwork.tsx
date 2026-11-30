import React, { useState } from 'react';
import { ROLES } from '../data/roles';
import { RoleId } from '../types/game';

interface RoleArtworkProps {
  roleId: RoleId;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

function RoleSvgCrest({ roleId }: { roleId: RoleId }) {
  switch (roleId) {
    case 'greedy_sheep':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <rect width="120" height="120" fill="#1E293B" />
          <circle cx="60" cy="62" r="34" fill="#F1F5F9" />
          <ellipse cx="32" cy="52" rx="12" ry="7" transform="rotate(-25 32 52)" fill="#CBD5E1" />
          <ellipse cx="88" cy="52" rx="12" ry="7" transform="rotate(25 88 52)" fill="#CBD5E1" />
          <circle cx="48" cy="58" r="4" fill="#0F172A" />
          <circle cx="72" cy="58" r="4" fill="#0F172A" />
          <path d="M44 48 L54 53 M76 48 L66 53" stroke="#0F172A" strokeWidth="3" strokeLinecap="round" />
          <path d="M52 74 Q60 79 68 74" fill="none" stroke="#0F172A" strokeWidth="3" strokeLinecap="round" />
          <path d="M63 75 L92 64 L88 73 Z" fill="#F59E0B" />
        </svg>
      );
    case 'glutton_sheep':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id="gluttonBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#3B1D2A" />
              <stop offset="100%" stopColor="#1B1421" />
            </linearGradient>
          </defs>
          <rect width="120" height="120" fill="url(#gluttonBg)" />
          <path d="M38 34 L46 18 L60 28 L74 18 L82 34 Z" fill="#F59E0B" stroke="#78350F" strokeWidth="2.5" strokeLinejoin="round" />
          <circle cx="60" cy="68" r="34" fill="#F8FAFC" stroke="#334155" strokeWidth="3" />
          <circle cx="34" cy="56" r="14" fill="#F8FAFC" />
          <circle cx="86" cy="56" r="14" fill="#F8FAFC" />
          <ellipse cx="60" cy="70" rx="22" ry="18" fill="#E2E8F0" />
          <path d="M45 61 L54 65 M75 61 L66 65" stroke="#1E293B" strokeWidth="3" strokeLinecap="round" />
          <circle cx="50" cy="67" r="3" fill="#B91C1C" />
          <circle cx="70" cy="67" r="3" fill="#B91C1C" />
          <path d="M46 81 Q60 88 74 81" fill="#7C2D12" />
          <path d="M55 82 L88 89 M58 84 L84 95" stroke="#FBBF24" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      );
    case 'clean_mouth_sheep':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id="cleanBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#2A263D" />
              <stop offset="100%" stopColor="#141829" />
            </linearGradient>
          </defs>
          <rect width="120" height="120" fill="url(#cleanBg)" />
          <circle cx="60" cy="58" r="28" fill="#F8FAFC" stroke="#475569" strokeWidth="2.5" />
          <circle cx="39" cy="48" r="12" fill="#F8FAFC" />
          <circle cx="81" cy="48" r="12" fill="#F8FAFC" />
          <ellipse cx="60" cy="61" rx="18" ry="16" fill="#E2E8F0" />
          <circle cx="52" cy="57" r="2.8" fill="#0F172A" />
          <circle cx="68" cy="57" r="2.8" fill="#0F172A" />
          {/* Neat white handkerchief wiping mouth */}
          <path d="M54 68 L84 62 L78 88 L50 82 Z" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="2.5" strokeLinejoin="round" />
          {/* Tiny golden glint */}
          <path d="M30 28 L34 36 L42 40 L34 44 L30 52 L26 44 L18 40 L26 36 Z" fill="#FBBF24" />
        </svg>
      );
    case 'stinky_sheep':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id="stinkyBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#2B3618" />
              <stop offset="100%" stopColor="#161D0F" />
            </linearGradient>
          </defs>
          <rect width="120" height="120" fill="url(#stinkyBg)" />
          {/* Mischievous green aroma swirls */}
          <path d="M22 86 Q14 70 28 62 Q40 54 26 42" fill="none" stroke="#84CC16" strokeWidth="4" strokeLinecap="round" />
          <path d="M96 86 Q106 70 92 60 Q82 52 96 40" fill="none" stroke="#A3E635" strokeWidth="4" strokeLinecap="round" />
          <circle cx="60" cy="62" r="28" fill="#ECFCCB" stroke="#4D7C0F" strokeWidth="2.5" />
          <ellipse cx="60" cy="66" rx="18" ry="15" fill="#D9F99D" />
          <path d="M46 58 L54 62 M74 58 L66 62" stroke="#1A2E05" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="51" cy="63" r="2.8" fill="#1A2E05" />
          <circle cx="69" cy="63" r="2.8" fill="#1A2E05" />
          <path d="M52 74 Q60 70 68 74" fill="none" stroke="#365314" strokeWidth="2.8" strokeLinecap="round" />
        </svg>
      );
    case 'loud_sheep':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id="loudBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#5B1B1B" />
              <stop offset="100%" stopColor="#261014" />
            </linearGradient>
          </defs>
          <rect width="120" height="120" fill="url(#loudBg)" />
          <circle cx="50" cy="64" r="28" fill="#F8FAFC" />
          <ellipse cx="50" cy="66" rx="18" ry="16" fill="#FEE2E2" />
          <circle cx="44" cy="59" r="3" fill="#1E293B" />
          <circle cx="58" cy="59" r="3" fill="#1E293B" />
          {/* Wide open mouth */}
          <ellipse cx="54" cy="73" rx="8" ry="6" fill="#991B1B" />
          {/* Soundwaves */}
          <path d="M74 52 Q86 64 74 76" fill="none" stroke="#FBBF24" strokeWidth="4" strokeLinecap="round" />
          <path d="M84 42 Q102 64 84 86" fill="none" stroke="#F59E0B" strokeWidth="4" strokeLinecap="round" />
          <path d="M94 32 Q114 64 94 96" fill="none" stroke="#EF4444" strokeWidth="4" strokeLinecap="round" />
        </svg>
      );
    case 'shepherd_dog':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <rect width="120" height="120" fill="#1C2E2B" />
          <polygon points="32,48 44,24 54,44" fill="#334155" />
          <polygon points="88,48 76,24 66,44" fill="#334155" />
          <circle cx="60" cy="64" r="28" fill="#F8FAFC" />
          <path d="M32 62 Q46 40 60 60 Q74 40 88 62 L84 44 L36 44 Z" fill="#1E293B" />
          <circle cx="49" cy="61" r="3.5" fill="#0F172A" />
          <circle cx="71" cy="61" r="3.5" fill="#0F172A" />
          <ellipse cx="60" cy="72" rx="6" ry="4" fill="#0F172A" />
          <circle cx="84" cy="84" r="12" fill="none" stroke="#F59E0B" strokeWidth="3.5" />
          <line x1="93" y1="93" x2="104" y2="104" stroke="#F59E0B" strokeWidth="4" strokeLinecap="round" />
        </svg>
      );
    case 'herbalist':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <rect width="120" height="120" fill="#1D3326" />
          <circle cx="42" cy="64" r="18" fill="#10B981" opacity="0.9" />
          <rect x="37" y="38" width="10" height="10" rx="2" fill="#A7F3D0" />
          <path d="M76 40 Q94 56 82 86 Q66 72 76 40 Z" fill="#EF4444" />
          <path d="M76 40 L80 31" stroke="#65A30D" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'guardian':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <rect width="120" height="120" fill="#2A2E23" />
          <rect x="26" y="42" width="12" height="52" rx="3" fill="#92400E" />
          <rect x="54" y="38" width="12" height="56" rx="3" fill="#B45309" />
          <rect x="82" y="42" width="12" height="52" rx="3" fill="#92400E" />
          <rect x="18" y="54" width="84" height="10" rx="2" fill="#D97706" />
          <rect x="18" y="74" width="84" height="10" rx="2" fill="#B45309" />
        </svg>
      );
    case 'ram':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id="ramBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#3B2516" />
              <stop offset="100%" stopColor="#1E1B18" />
            </linearGradient>
          </defs>
          <rect width="120" height="120" fill="url(#ramBg)" />
          <path d="M44 44 C20 26, 14 66, 36 74 C44 76, 48 68, 42 62" fill="none" stroke="#D97706" strokeWidth="10" strokeLinecap="round" />
          <path d="M76 44 C100 26, 106 66, 84 74 C76 76, 72 68, 78 62" fill="none" stroke="#D97706" strokeWidth="10" strokeLinecap="round" />
          <ellipse cx="60" cy="64" rx="22" ry="26" fill="#F5F5F4" stroke="#44403C" strokeWidth="3" />
          <path d="M46 56 L55 60 M74 56 L65 60" stroke="#1C1917" strokeWidth="3" strokeLinecap="round" />
          <circle cx="51" cy="63" r="3" fill="#1C1917" />
          <circle cx="69" cy="63" r="3" fill="#1C1917" />
          <path d="M54 78 L60 82 L66 78" fill="none" stroke="#1C1917" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'dazed_sheep':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id="dazedBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#263B47" />
              <stop offset="100%" stopColor="#16222B" />
            </linearGradient>
          </defs>
          <rect width="120" height="120" fill="url(#dazedBg)" />
          <circle cx="60" cy="64" r="30" fill="#F8FAFC" stroke="#475569" strokeWidth="2.5" />
          <circle cx="38" cy="48" r="12" fill="#F8FAFC" />
          <circle cx="82" cy="48" r="12" fill="#F8FAFC" />
          <circle cx="60" cy="36" r="14" fill="#F8FAFC" />
          <ellipse cx="60" cy="66" rx="20" ry="17" fill="#FEF3C7" />
          <circle cx="51" cy="61" r="5" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2" />
          <circle cx="52" cy="60" r="2" fill="#1E293B" />
          <circle cx="69" cy="63" r="5" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2" />
          <circle cx="68" cy="64" r="2" fill="#1E293B" />
          <path d="M52 75 Q60 80 68 75" fill="none" stroke="#92400E" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M84 26 Q92 20 96 28 Q90 34 86 28" fill="none" stroke="#93C5FD" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'shearer':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id="shearerBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1F3A4D" />
              <stop offset="100%" stopColor="#12212E" />
            </linearGradient>
          </defs>
          <rect width="120" height="120" fill="url(#shearerBg)" />
          {/* Big shears blades */}
          <path d="M36 32 L78 74 L68 82 L28 42 Z" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="2" />
          <path d="M84 32 L42 74 L52 82 L92 42 Z" fill="#CBD5E1" stroke="#64748B" strokeWidth="2" />
          <circle cx="60" cy="58" r="4" fill="#F59E0B" />
          {/* Handles */}
          <circle cx="40" cy="86" r="11" fill="none" stroke="#D97706" strokeWidth="5" />
          <circle cx="80" cy="86" r="11" fill="none" stroke="#D97706" strokeWidth="5" />
        </svg>
      );
    case 'owl':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id="owlBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1E1B4B" />
              <stop offset="100%" stopColor="#0F172A" />
            </linearGradient>
          </defs>
          <rect width="120" height="120" fill="url(#owlBg)" />
          <circle cx="92" cy="24" r="10" fill="#FEF08A" opacity="0.85" />
          {/* Owl body */}
          <ellipse cx="60" cy="66" rx="26" ry="30" fill="#78350F" />
          <ellipse cx="60" cy="74" rx="16" ry="18" fill="#D97706" opacity="0.65" />
          {/* Ear tufts */}
          <polygon points="36,42 44,28 52,40" fill="#78350F" />
          <polygon points="84,42 76,28 68,40" fill="#78350F" />
          {/* Big golden eyes */}
          <circle cx="48" cy="52" r="10" fill="#FEF08A" />
          <circle cx="72" cy="52" r="10" fill="#FEF08A" />
          <circle cx="48" cy="52" r="4.5" fill="#0F172A" />
          <circle cx="72" cy="52" r="4.5" fill="#0F172A" />
          <polygon points="56,58 64,58 60,66" fill="#F59E0B" />
        </svg>
      );
    case 'twin_sheep':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id="twinBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1B4332" />
              <stop offset="100%" stopColor="#132A20" />
            </linearGradient>
          </defs>
          <rect width="120" height="120" fill="url(#twinBg)" />
          {/* Left twin */}
          <circle cx="40" cy="60" r="22" fill="#FFFFFF" />
          <ellipse cx="40" cy="63" rx="13" ry="11" fill="#FDE68A" />
          <circle cx="35" cy="61" r="2.2" fill="#1E293B" />
          <circle cx="45" cy="61" r="2.2" fill="#1E293B" />
          <path d="M36 68 Q40 71 44 68" fill="none" stroke="#78350F" strokeWidth="2" strokeLinecap="round" />
          {/* Right twin */}
          <circle cx="80" cy="60" r="22" fill="#F8FAFC" />
          <ellipse cx="80" cy="63" rx="13" ry="11" fill="#FDE68A" />
          <circle cx="75" cy="61" r="2.2" fill="#1E293B" />
          <circle cx="85" cy="61" r="2.2" fill="#1E293B" />
          <path d="M76 68 Q80 71 84 68" fill="none" stroke="#78350F" strokeWidth="2" strokeLinecap="round" />
          {/* Bond heart/ribbon */}
          <path d="M54 32 Q60 24 66 32 Q60 40 54 32 Z" fill="#F59E0B" />
        </svg>
      );
    case 'scarecrow':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id="scareBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#422006" />
              <stop offset="100%" stopColor="#1C1917" />
            </linearGradient>
          </defs>
          <rect width="120" height="120" fill="url(#scareBg)" />
          {/* Wooden cross & coat */}
          <line x1="22" y1="74" x2="98" y2="74" stroke="#92400E" strokeWidth="8" strokeLinecap="round" />
          <rect x="44" y="68" width="32" height="34" rx="4" fill="#B45309" />
          {/* Burlap head */}
          <circle cx="60" cy="52" r="17" fill="#FDE68A" stroke="#78350F" strokeWidth="2.5" />
          {/* Button eyes & stitched mouth */}
          <circle cx="53" cy="50" r="2.5" fill="#1C1917" />
          <circle cx="67" cy="50" r="2.5" fill="#1C1917" />
          <path d="M52 59 L68 59 M56 56 L56 62 M60 56 L60 62 M64 56 L64 62" stroke="#78350F" strokeWidth="2" strokeLinecap="round" />
          {/* Straw hat */}
          <ellipse cx="60" cy="37" rx="28" ry="6" fill="#D97706" />
          <polygon points="44,36 50,18 70,18 76,36" fill="#F59E0B" />
        </svg>
      );
    case 'ruminating_sheep':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id="ruminatingBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#3F2E1D" />
              <stop offset="100%" stopColor="#1C1917" />
            </linearGradient>
          </defs>
          <rect width="120" height="120" fill="url(#ruminatingBg)" />
          <circle cx="60" cy="60" r="30" fill="#F8FAFC" stroke="#475569" strokeWidth="2.5" />
          <ellipse cx="36" cy="54" rx="11" ry="6" transform="rotate(-20 36 54)" fill="#CBD5E1" />
          <ellipse cx="84" cy="54" rx="11" ry="6" transform="rotate(20 84 54)" fill="#CBD5E1" />
          {/* Bulging cheek holding grass cud */}
          <circle cx="72" cy="70" r="10" fill="#FDE68A" stroke="#D97706" strokeWidth="2" />
          <circle cx="50" cy="56" r="3" fill="#0F172A" />
          <circle cx="68" cy="56" r="3" fill="#0F172A" />
          <path d="M50 70 Q58 74 68 69" fill="none" stroke="#1E293B" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M74 68 L94 61" stroke="#F59E0B" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="88" cy="63" r="3.5" fill="#FBBF24" />
        </svg>
      );
    case 'hypnotic_sheep':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id="hypnoBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#311B47" />
              <stop offset="100%" stopColor="#120E24" />
            </linearGradient>
          </defs>
          <rect width="120" height="120" fill="url(#hypnoBg)" />
          <path d="M90 20 A14 14 0 1 0 102 36 A11 11 0 1 1 90 20 Z" fill="#FDE047" />
          <circle cx="60" cy="64" r="28" fill="#F3E8FF" stroke="#7E22CE" strokeWidth="2.5" />
          <ellipse cx="60" cy="68" rx="18" ry="14" fill="#DDD6FE" />
          {/* Hypnotic spiral eyes */}
          <circle cx="50" cy="63" r="6" fill="none" stroke="#6B21A8" strokeWidth="2" />
          <circle cx="50" cy="63" r="2" fill="#6B21A8" />
          <circle cx="70" cy="63" r="6" fill="none" stroke="#6B21A8" strokeWidth="2" />
          <circle cx="70" cy="63" r="2" fill="#6B21A8" />
          <path d="M22 36 L32 36 L23 45 L33 45" fill="none" stroke="#C084FC" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M35 24 L42 24 L36 30 L43 30" fill="none" stroke="#A855F7" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'wolf_in_sheep_clothing':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id="wolfSheepBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#3F1D2B" />
              <stop offset="100%" stopColor="#111827" />
            </linearGradient>
          </defs>
          <rect width="120" height="120" fill="url(#wolfSheepBg)" />
          {/* Fluffy white wool hood */}
          <circle cx="42" cy="46" r="17" fill="#F8FAFC" />
          <circle cx="78" cy="46" r="17" fill="#F8FAFC" />
          <circle cx="60" cy="38" r="19" fill="#F8FAFC" />
          <circle cx="36" cy="68" r="16" fill="#F8FAFC" />
          <circle cx="84" cy="68" r="16" fill="#F8FAFC" />
          {/* Dark wolf face peeking inside wool */}
          <polygon points="40,50 60,44 80,50 74,82 60,92 46,82" fill="#334155" stroke="#0F172A" strokeWidth="2" />
          <path d="M46 58 L55 62 M74 58 L65 62" stroke="#F87171" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="51" cy="64" r="3" fill="#EF4444" />
          <circle cx="69" cy="64" r="3" fill="#EF4444" />
          <polygon points="56,74 64,74 60,79" fill="#0F172A" />
          <path d="M51 83 L55 87 L60 83 L65 87 L69 83" fill="none" stroke="#F8FAFC" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'bell_sheep':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id="bellBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1E3A5F" />
              <stop offset="100%" stopColor="#142338" />
            </linearGradient>
          </defs>
          <rect width="120" height="120" fill="url(#bellBg)" />
          <circle cx="60" cy="48" r="24" fill="#F8FAFC" />
          <ellipse cx="60" cy="51" rx="15" ry="12" fill="#FDE68A" />
          <circle cx="54" cy="48" r="2.5" fill="#1E293B" />
          <circle cx="66" cy="48" r="2.5" fill="#1E293B" />
          {/* Golden pasture bell */}
          <path d="M46 72 Q60 66 74 72 L79 90 L41 90 Z" fill="#F59E0B" stroke="#78350F" strokeWidth="2.5" strokeLinejoin="round" />
          <circle cx="60" cy="93" r="5" fill="#B45309" />
          {/* Ring waves */}
          <path d="M28 74 Q22 82 28 90" fill="none" stroke="#FDE047" strokeWidth="3" strokeLinecap="round" />
          <path d="M92 74 Q98 82 92 90" fill="none" stroke="#FDE047" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'mower_goat':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id="mowerBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#14532D" />
              <stop offset="100%" stopColor="#0D2818" />
            </linearGradient>
          </defs>
          <rect width="120" height="120" fill="url(#mowerBg)" />
          {/* Goat horns */}
          <path d="M46 38 Q36 22 26 26" fill="none" stroke="#D97706" strokeWidth="6" strokeLinecap="round" />
          <path d="M74 38 Q84 22 94 26" fill="none" stroke="#D97706" strokeWidth="6" strokeLinecap="round" />
          <ellipse cx="60" cy="50" rx="18" ry="20" fill="#E2E8F0" />
          <circle cx="53" cy="46" r="2.8" fill="#0F172A" />
          <circle cx="67" cy="46" r="2.8" fill="#0F172A" />
          {/* Lawnmower deck & wheels */}
          <rect x="34" y="76" width="52" height="16" rx="5" fill="#DC2626" stroke="#7F1D1D" strokeWidth="2" />
          <circle cx="42" cy="94" r="8" fill="#1E293B" stroke="#94A3B8" strokeWidth="2.5" />
          <circle cx="78" cy="94" r="8" fill="#1E293B" stroke="#94A3B8" strokeWidth="2.5" />
          <line x1="74" y1="76" x2="94" y2="54" stroke="#E2E8F0" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      );
    case 'scapegoat':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id="scapeBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#451A03" />
              <stop offset="100%" stopColor="#1C1917" />
            </linearGradient>
          </defs>
          <rect width="120" height="120" fill="url(#scapeBg)" />
          {/* Golden halo */}
          <ellipse cx="60" cy="24" rx="22" ry="6" fill="none" stroke="#FBBF24" strokeWidth="4" />
          <path d="M46 44 Q38 30 28 34" fill="none" stroke="#94A3B8" strokeWidth="5" strokeLinecap="round" />
          <path d="M74 44 Q82 30 92 34" fill="none" stroke="#94A3B8" strokeWidth="5" strokeLinecap="round" />
          <ellipse cx="60" cy="64" rx="22" ry="24" fill="#F8FAFC" stroke="#475569" strokeWidth="2.5" />
          <circle cx="52" cy="59" r="3" fill="#0F172A" />
          <circle cx="68" cy="59" r="3" fill="#0F172A" />
          <path d="M54 74 Q60 79 66 74" fill="none" stroke="#B45309" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M54 88 L60 98 L66 88 Z" fill="#CBD5E1" />
        </svg>
      );
    case 'alpaca':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id="alpacaBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#115E59" />
              <stop offset="100%" stopColor="#132A2E" />
            </linearGradient>
          </defs>
          <rect width="120" height="120" fill="url(#alpacaBg)" />
          {/* Long fluffy alpaca neck */}
          <rect x="36" y="64" width="28" height="44" rx="12" fill="#FEF3C7" />
          <ellipse cx="42" cy="28" rx="6" ry="14" transform="rotate(-10 42 28)" fill="#FDE68A" />
          <ellipse cx="60" cy="28" rx="6" ry="14" transform="rotate(10 60 28)" fill="#FDE68A" />
          <circle cx="51" cy="52" r="21" fill="#FEF3C7" />
          <ellipse cx="54" cy="56" rx="12" ry="10" fill="#FDE68A" />
          <circle cx="46" cy="48" r="2.8" fill="#1E293B" />
          <circle cx="58" cy="48" r="2.8" fill="#1E293B" />
          {/* Spit droplets */}
          <circle cx="76" cy="56" r="4" fill="#38BDF8" />
          <circle cx="88" cy="52" r="3" fill="#7DD3FC" />
          <circle cx="98" cy="58" r="2.5" fill="#BAE6FD" />
        </svg>
      );
    case 'normal_sheep':
    default:
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id="normalBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#264D36" />
              <stop offset="100%" stopColor="#163022" />
            </linearGradient>
          </defs>
          <rect width="120" height="120" fill="url(#normalBg)" />
          <circle cx="44" cy="48" r="16" fill="#FFFFFF" />
          <circle cx="76" cy="48" r="16" fill="#FFFFFF" />
          <circle cx="60" cy="40" r="17" fill="#FFFFFF" />
          <circle cx="40" cy="70" r="16" fill="#FFFFFF" />
          <circle cx="80" cy="70" r="16" fill="#FFFFFF" />
          <circle cx="60" cy="64" r="24" fill="#FFFFFF" />
          <ellipse cx="32" cy="62" rx="10" ry="6" transform="rotate(-20 32 62)" fill="#E2E8F0" />
          <ellipse cx="88" cy="62" rx="10" ry="6" transform="rotate(20 88 62)" fill="#E2E8F0" />
          <ellipse cx="60" cy="68" rx="17" ry="15" fill="#FDE68A" />
          <circle cx="53" cy="65" r="2.8" fill="#1E293B" />
          <circle cx="67" cy="65" r="2.8" fill="#1E293B" />
          <path d="M56 74 Q60 77 64 74" fill="none" stroke="#78350F" strokeWidth="2.2" strokeLinecap="round" />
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
      ? 'w-12 h-12 rounded-lg'
      : size === 'lg'
        ? 'w-28 h-28 rounded-xl'
        : 'w-16 h-16 rounded-xl';

  return (
    <div
      className={`relative overflow-hidden bg-slate-900 shrink-0 ${sizeClass} ${className}`}
    >
      {role.imagePath && !imgError ? (
        <img
          src={role.imagePath}
          alt={role.name}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <RoleSvgCrest roleId={roleId} />
      )}
    </div>
  );
};
