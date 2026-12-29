// src/features/dashboard/components/HomeServiceIllustrations.tsx
//
// Colour illustrations for the Home "Find care" tiles (Emergency, Ancillary care, Blood bank, Lab tests,
// Pharmacy, ICU care, Ambulance), drawn as SVG on a 48x48 grid so they stay sharp at any size.
// Each entry has the soft tile background it sits on.

import React from 'react'
import Svg, { Circle, G, Path, Rect, Text as SvgText } from 'react-native-svg'

export type HomeServiceIllustrationKey = 'emergency' | 'ancillary' | 'appointments' | 'blood' | 'lab' | 'pharmacy' | 'icu' | 'ambulance'

export const HOME_ILLUSTRATION_BG: Record<HomeServiceIllustrationKey, { bg: string; border: string }> = {
	emergency: { bg: '#FDE3E1', border: '#F3C5BF' },
	ancillary: { bg: '#EEF0D6', border: '#DDE1B5' },
	appointments: { bg: '#E1EEED', border: '#C6DEDC' },
	blood: { bg: '#FDE3E1', border: '#F3C5BF' },
	lab: { bg: '#F7DFF1', border: '#EBC3E1' },
	pharmacy: { bg: '#FDEBD2', border: '#F4D5AB' },
	icu: { bg: '#E1E7F9', border: '#C8D2F0' },
	ambulance: { bg: '#FDE3E1', border: '#F3C5BF' },
}

const RED = '#E5483F'
const DARK_RED = '#B92D2D'

function Cross({ x, y, s, color }: { x: number; y: number; s: number; color: string }) {
	const t = s / 3
	return (
		<G>
			<Rect x={x + t} y={y} width={t} height={s} rx={1} fill={color} />
			<Rect x={x} y={y + t} width={s} height={t} rx={1} fill={color} />
		</G>
	)
}

function Art({ name }: { name: HomeServiceIllustrationKey }) {
	switch (name) {
		case 'emergency':
			return (
				<>
					<Path d="M10 8l-3-3M38 8l3-3M24 5V1" stroke={RED} strokeWidth={2.4} strokeLinecap="round" />
					<Circle cx={24} cy={26} r={18} fill={RED} />
					<Circle cx={24} cy={26} r={14.5} fill="none" stroke="#fff" strokeWidth={1.6} />
					<SvgText x={24} y={31} fontSize={13} fontWeight="900" fill="#fff" textAnchor="middle">
						SOS
					</SvgText>
				</>
			)
		case 'ancillary':
			return (
				<>
					<Path d="M8 46c0-9 7-14 16-14s16 5 16 14z" fill="#8A8F1F" />
					<Path d="M20 32l4 7 4-7" fill="#fff" />
					<Rect x={21} y={26} width={6} height={7} rx={2} fill="#F2C7A4" />
					<Circle cx={24} cy={20} r={8} fill="#F6D2B0" />
					<Path d="M15 18c0-7 4-11 9-11s9 4 9 11c-3-3-6-4-9-4s-6 1-9 4z" fill="#fff" />
					<Cross x={21.5} y={8.5} s={5} color={RED} />
					<Circle cx={21} cy={21} r={1} fill="#3B2A20" />
					<Circle cx={27} cy={21} r={1} fill="#3B2A20" />
					<Path
						d="M21.5 24.5c1.5 1.3 3.5 1.3 5 0"
						stroke="#B06A4B"
						strokeWidth={1.2}
						fill="none"
						strokeLinecap="round"
					/>
				</>
			)
		case 'blood':
			return (
				<>
					<Path d="M24 4s14 15 14 26a14 14 0 0 1-28 0C10 19 24 4 24 4z" fill={RED} />
					<Path
						d="M17 26c0-4 3-8 6-11"
						stroke="#fff"
						strokeOpacity={0.5}
						strokeWidth={2.4}
						strokeLinecap="round"
						fill="none"
					/>
					<Cross x={18} y={24} s={12} color="#fff" />
				</>
			)
		case 'lab':
			return (
				<>
					<G rotation={-18} origin="24, 24">
						<Rect
							x={19}
							y={4}
							width={10}
							height={36}
							rx={5}
							fill="#fff"
							stroke="#9B3A8E"
							strokeWidth={2.2}
						/>
						<Path d="M19 24h10v11a5 5 0 0 1-10 0z" fill="#C25BB3" />
						<Rect x={16.5} y={3} width={15} height={4} rx={2} fill="#9B3A8E" />
					</G>
					<Cross x={30} y={24} s={9} color="#9B3A8E" />
				</>
			)
		case 'pharmacy':
			return (
				<>
					<Rect x={9} y={16} width={26} height={27} rx={6} fill="#F39A1E" />
					<Rect x={7} y={8} width={30} height={9} rx={3} fill="#D97F0B" />
					<Rect x={14} y={23} width={16} height={14} rx={3} fill="#fff" />
					<Cross x={17.5} y={25} s={9} color="#F39A1E" />
					<G rotation={-35} origin="38, 36">
						<Rect
							x={31}
							y={30}
							width={14}
							height={7}
							rx={3.5}
							fill="#fff"
							stroke="#D97F0B"
							strokeWidth={1.6}
						/>
						<Path d="M38 30v7" stroke="#D97F0B" strokeWidth={1.6} />
					</G>
				</>
			)
		case 'icu':
			return (
				<>
					<Rect x={4} y={8} width={40} height={27} rx={4} fill="#1F8F55" />
					<Rect x={7} y={11} width={34} height={21} rx={2} fill="#E8FFF1" />
					<Path
						d="M9 22h7l3-7 5 13 3-6h12"
						stroke="#1F8F55"
						strokeWidth={2.2}
						strokeLinecap="round"
						strokeLinejoin="round"
						fill="none"
					/>
					<Rect x={20} y={35} width={8} height={5} fill="#16703F" />
					<Rect x={14} y={40} width={20} height={3.5} rx={1.75} fill="#16703F" />
				</>
			)
		case 'ambulance':
			return (
				<>
					<Rect x={3} y={14} width={29} height={22} rx={4} fill="#fff" stroke={DARK_RED} strokeWidth={2} />
					<Path d="M32 20h7l6 7v9H32z" fill="#fff" stroke={DARK_RED} strokeWidth={2} strokeLinejoin="round" />
					<Path d="M35 22.5h3.5l3.5 4.5h-7z" fill="#BFE3F5" />
					<Rect x={3} y={29} width={42} height={3.5} fill={RED} />
					<Cross x={11} y={17} s={9} color={RED} />
					<Rect x={14} y={8} width={6} height={4} rx={1.5} fill={RED} />
					<Circle cx={13} cy={37} r={5} fill="#37474F" />
					<Circle cx={13} cy={37} r={2} fill="#CFD8DC" />
					<Circle cx={36} cy={37} r={5} fill="#37474F" />
					<Circle cx={36} cy={37} r={2} fill="#CFD8DC" />
				</>
			)
	}
}

export function HomeServiceIllustration({ name, size = 40 }: { name: HomeServiceIllustrationKey; size?: number }) {
	return (
		<Svg width={size} height={size} viewBox="0 0 48 48">
			<Art name={name} />
		</Svg>
	)
}

export default HomeServiceIllustration
