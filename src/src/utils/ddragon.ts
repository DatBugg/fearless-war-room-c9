import { useEffect, useState } from 'react';
import type { DragonElement, Role } from '../types/warroom';

export const DDRAGON_VERSION = '16.24.1';
const CDRAGON_MINIMAP = 'https://raw.communitydragon.org/latest/game/assets/ux/minimap/icons';
const CDRAGON_MH = 'https://raw.communitydragon.org/latest/plugins/rcp-fe-lol-match-history/global/default';
const CDRAGON_ROLES = 'https://raw.communitydragon.org/latest/plugins/rcp-fe-lol-champ-select/global/default/svg';

export const DRAGON_ELEMENT_META: Record<
  DragonElement,
  { label: string; icon: string; color: string }
> = {
  infernal: { label: 'Infernal Drake', icon: `${CDRAGON_MINIMAP}/dragon_infernal.png`, color: '#F97316' },
  mountain: { label: 'Mountain Drake', icon: `${CDRAGON_MINIMAP}/dragon_mountain.png`, color: '#D97706' },
  ocean: { label: 'Ocean Drake', icon: `${CDRAGON_MINIMAP}/dragon_ocean.png`, color: '#06B6D4' },
  cloud: { label: 'Cloud Drake', icon: `${CDRAGON_MINIMAP}/dragon_cloud.png`, color: '#CBD5E1' },
  hextech: { label: 'Hextech Drake', icon: `${CDRAGON_MINIMAP}/dragon_hextech.png`, color: '#38BDF8' },
  chemtech: { label: 'Chemtech Drake', icon: `${CDRAGON_MINIMAP}/dragon_chemtech.png`, color: '#4ADE80' },
  elder: { label: 'Elder Dragon', icon: `${CDRAGON_MINIMAP}/dragon_elder.png`, color: '#E879F9' },
  generic: { label: 'Elemental Drake', icon: `${CDRAGON_MINIMAP}/dragon.png`, color: '#F59E0B' },
};

export const LOL_ICONS = {
  // Real in-game Summoner's Rift minimap objective icons
  baron: `${CDRAGON_MINIMAP}/baron.png`,
  dragon: `${CDRAGON_MINIMAP}/dragon.png`,
  herald: `${CDRAGON_MINIMAP}/riftherald.png`,
  grub: `${CDRAGON_MINIMAP}/grub.png`,
  // Real Riot Match History turret, inhibitor & scoreboard icons
  towerBlue: `${CDRAGON_MH}/tower-100.png`,
  towerRed: `${CDRAGON_MH}/tower-200.png`,
  inhibBlue: `${CDRAGON_MH}/inhibitor-100.png`,
  inhibRed: `${CDRAGON_MH}/inhibitor-200.png`,
  baronHud: `${CDRAGON_MH}/baron-100.png`,
  dragonHud: `${CDRAGON_MH}/dragon-100.png`,
  heraldHud: `${CDRAGON_MH}/herald-100.png`,
  killsHud: `${CDRAGON_MH}/kills.png`,
  goldHud: `${CDRAGON_MH}/gold.png`,
  // Real official LoL Champ Select role SVGs
  role: {
    Top: `${CDRAGON_ROLES}/position-top.svg`,
    Jgl: `${CDRAGON_ROLES}/position-jungle.svg`,
    Mid: `${CDRAGON_ROLES}/position-middle.svg`,
    Bot: `${CDRAGON_ROLES}/position-bottom.svg`,
    Sup: `${CDRAGON_ROLES}/position-utility.svg`,
    Flex: `${CDRAGON_ROLES}/position-middle.svg`,
  } as Record<Role, string>,
};

export interface TurretDef {
  id: string;
  side: 'blue' | 'red';
  lane: 'top' | 'mid' | 'bot' | 'nexus';
  tier: 'outer' | 'inner' | 'inhib' | 'nexus';
  x: number;
  y: number;
}

/** Precisely aligned Summoner's Rift (map11.png) turret coordinates along Top, Mid diagonal, Bot & Nexus */
export const SR_TURRETS: TurretDef[] = [
  // Blue Side (bottom-left) — straight lane alignment
  { id: 'b-top-1', side: 'blue', lane: 'top', tier: 'outer', x: 1120, y: 10350 },
  { id: 'b-top-2', side: 'blue', lane: 'top', tier: 'inner', x: 1420, y: 6780 },
  { id: 'b-top-3', side: 'blue', lane: 'top', tier: 'inhib', x: 1220, y: 4320 },
  { id: 'b-mid-1', side: 'blue', lane: 'mid', tier: 'outer', x: 5950, y: 6050 },
  { id: 'b-mid-2', side: 'blue', lane: 'mid', tier: 'inner', x: 4920, y: 4920 },
  { id: 'b-mid-3', side: 'blue', lane: 'mid', tier: 'inhib', x: 3680, y: 3680 },
  { id: 'b-bot-1', side: 'blue', lane: 'bot', tier: 'outer', x: 10350, y: 1120 },
  { id: 'b-bot-2', side: 'blue', lane: 'bot', tier: 'inner', x: 6780, y: 1420 },
  { id: 'b-bot-3', side: 'blue', lane: 'bot', tier: 'inhib', x: 4320, y: 1220 },
  { id: 'b-nex-1', side: 'blue', lane: 'nexus', tier: 'nexus', x: 1850, y: 2320 },
  { id: 'b-nex-2', side: 'blue', lane: 'nexus', tier: 'nexus', x: 2320, y: 1850 },
  // Red Side (top-right) — exact mirrored lane alignment
  { id: 'r-top-1', side: 'red', lane: 'top', tier: 'outer', x: 4520, y: 13750 },
  { id: 'r-top-2', side: 'red', lane: 'top', tier: 'inner', x: 8090, y: 13450 },
  { id: 'r-top-3', side: 'red', lane: 'top', tier: 'inhib', x: 10550, y: 13650 },
  { id: 'r-mid-1', side: 'red', lane: 'mid', tier: 'outer', x: 8920, y: 8820 },
  { id: 'r-mid-2', side: 'red', lane: 'mid', tier: 'inner', x: 9950, y: 9950 },
  { id: 'r-mid-3', side: 'red', lane: 'mid', tier: 'inhib', x: 11190, y: 11190 },
  { id: 'r-bot-1', side: 'red', lane: 'bot', tier: 'outer', x: 13750, y: 4520 },
  { id: 'r-bot-2', side: 'red', lane: 'bot', tier: 'inner', x: 13450, y: 8090 },
  { id: 'r-bot-3', side: 'red', lane: 'bot', tier: 'inhib', x: 13650, y: 10550 },
  { id: 'r-nex-1', side: 'red', lane: 'nexus', tier: 'nexus', x: 12550, y: 13020 },
  { id: 'r-nex-2', side: 'red', lane: 'nexus', tier: 'nexus', x: 13020, y: 12550 },
];

const NAME_EXCEPTIONS: Record<string, string> = {
  Wukong: 'MonkeyKing',
  "Kai'Sa": 'Kaisa',
  'Renata Glasc': 'Renata',
  LeBlanc: 'Leblanc',
  "Cho'Gath": 'Chogath',
  "Kha'Zix": 'Khazix',
  "Vel'Koz": 'Velkoz',
  "Bel'Veth": 'Belveth',
  "Rek'Sai": 'RekSai',
  "K'Sante": 'KSante',
  "Kog'Maw": 'KogMaw',
  'Nunu & Willump': 'Nunu',
  'Dr. Mundo': 'DrMundo',
  'Aurelion Sol': 'AurelionSol',
  'Jarvan IV': 'JarvanIV',
  'Lee Sin': 'LeeSin',
  'Master Yi': 'MasterYi',
  'Miss Fortune': 'MissFortune',
  'Tahm Kench': 'TahmKench',
  'Twisted Fate': 'TwistedFate',
  'Xin Zhao': 'XinZhao',
};

export function getChampionKey(name: string): string {
  if (NAME_EXCEPTIONS[name]) return NAME_EXCEPTIONS[name];
  return name.replace(/[^a-zA-Z0-9]/g, '');
}

export function getChampionIconUrl(name: string): string {
  return `https://ddragon.leagueoflegends.com/cdn/${DDRAGON_VERSION}/img/champion/${getChampionKey(name)}.png`;
}

export function getChampionSplashUrl(name: string): string {
  return `https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${getChampionKey(name)}_0.jpg`;
}

export function getSummonersRiftMapUrl(): string {
  return `https://ddragon.leagueoflegends.com/cdn/${DDRAGON_VERSION}/img/map/map11.png`;
}

export function getItemIconUrl(itemId: string): string {
  return `https://ddragon.leagueoflegends.com/cdn/${DDRAGON_VERSION}/img/item/${itemId}.png`;
}

let cachedItemMap: Record<string, string> | null = null;
let itemMapPromise: Promise<Record<string, string>> | null = null;

/** Lazily loads official Riot Data Dragon item.json once and maps normalized item names -> icon IDs */
export function useItemIconMap(): Record<string, string> {
  const [map, setMap] = useState<Record<string, string>>(cachedItemMap || {});

  useEffect(() => {
    if (cachedItemMap) return;
    if (!itemMapPromise) {
      itemMapPromise = fetch(`https://ddragon.leagueoflegends.com/cdn/${DDRAGON_VERSION}/data/en_US/item.json`)
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => {
          const out: Record<string, string> = {};
          if (json?.data) {
            for (const [id, info] of Object.entries(json.data as Record<string, { name?: string }>)) {
              if (info?.name) {
                const key = info.name.toLowerCase().replace(/[^a-z0-9]/g, '');
                if (!out[key]) out[key] = id;
              }
            }
          }
          cachedItemMap = out;
          return out;
        })
        .catch(() => ({}));
    }
    itemMapPromise.then((m) => setMap(m));
  }, []);

  return map;
}

export function resolveItemIconUrl(itemName: string, itemMap: Record<string, string>): string | null {
  const key = itemName.toLowerCase().replace(/[^a-z0-9]/g, '');
  const id = itemMap[key];
  return id ? getItemIconUrl(id) : null;
}
