import type * as Types from '@/types';

type PresetTheme = Types.Theme & { translationKey?: 'pink-memory' | 'pure-childhood' | 'cute-cat' | 'that-year'; preview: string };

export const PRESET_THEMES: PresetTheme[] = [
  { translationKey: 'pink-memory', preview: "url('/skin/57KJ57SF5Zue5oa2_preview.jpg')", headerImage: "url('/skin/57KJ57SF5Zue5oa2.jpg')", mainColor: '#f6e6d7', secondaryColor: '#000' },
  { translationKey: 'pure-childhood', preview: "url('/skin/57SU55yf56ul5bm0_preview.jpg')", headerImage: "url('/skin/57SU55yf56ul5bm0.jpg')", mainColor: '#1b71ac', secondaryColor: '#fff' },
  { translationKey: 'cute-cat', preview: "url('/skin/5Y+v5oSb6LKT5ZKq_preview.jpg')", headerImage: "url('/skin/5Y+v5oSb6LKT5ZKq.jpg')", mainColor: '#efd1ab', secondaryColor: '#000' },
  { translationKey: 'that-year', preview: "url('/skin/6YKj5LiA5bm0_preview.jpg')", headerImage: "url('/skin/6YKj5LiA5bm0.jpg')", mainColor: '#d4be99', secondaryColor: '#000' },
  { preview: "url('/skin/img_greenmood_preview.jpg')", headerImage: "url('/skin/img_greenmood.jpg')", mainColor: '#89c68b', secondaryColor: '#000' },
  { preview: "url('/skin/img_sunflower_preview.jpg')", headerImage: "url('/skin/img_sunflower.jpg')", mainColor: '#edd569', secondaryColor: '#000' },
  { preview: "url('/skin/img_sunset_preview.jpg')", headerImage: "url('/skin/img_sunset.jpg')", mainColor: '#7464ad', secondaryColor: '#000' },
  { preview: "url('/skin/img_colddrink_preview.jpg')", headerImage: "url('/skin/img_colddrink.jpg')", mainColor: '#e3908f', secondaryColor: '#000' },
  { preview: "url('/skin/img_pebble_preview.jpg')", headerImage: "url('/skin/img_pebble.jpg')", mainColor: '#a4cfd5', secondaryColor: '#000' },
  { preview: "url('/skin/img_love_preview.jpg')", headerImage: "url('/skin/img_love.jpg')", mainColor: '#aa7a52', secondaryColor: '#000' },
  { preview: "url('/skin/img_hamburger_preview.jpg')", headerImage: "url('/skin/img_hamburger.jpg')", mainColor: '#591234', secondaryColor: '#fff' },
  { preview: "url('/skin/img_coastline_preview.jpg')", headerImage: "url('/skin/img_coastline.jpg')", mainColor: '#313131', secondaryColor: '#fff' },
  { preview: 'linear-gradient(to bottom,#0073c6,#0073c6)', headerImage: 'linear-gradient(to bottom,#0073c6,#0073c6)', mainColor: '#0073c6', secondaryColor: '#fff' },
  { preview: "url('/skin/img_darkblue_preview.png')", headerImage: "url('/skin/img_darkblue.png')", mainColor: '#6d95da', secondaryColor: '#fff' },
  { preview: "url('/skin/img_green_preview.png')", headerImage: "url('/skin/img_green.png')", mainColor: '#91b719', secondaryColor: '#fff' },
  { preview: "url('/skin/img_naturals_preview.png')", headerImage: "url('/skin/img_naturals.png')", mainColor: '#d7aa35', secondaryColor: '#fff' },
  { preview: "url('/skin/img_paleyellow_preview.png')", headerImage: "url('/skin/img_paleyellow.png')", mainColor: '#f3c89a', secondaryColor: '#fff' },
  { preview: "url('/skin/img_red_preview.png')", headerImage: "url('/skin/img_red.png')", mainColor: '#d74a33', secondaryColor: '#fff' },
  { preview: "url('/skin/img_pink_preview.png')", headerImage: "url('/skin/img_pink.png')", mainColor: '#ae6b73', secondaryColor: '#fff' },
];
