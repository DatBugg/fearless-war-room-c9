const DDRAGON_VERSION = '16.24.1';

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
