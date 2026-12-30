// src/components/common/layout/AppScroll.tsx
//
// The app's scroll containers. Use these instead of react-native's ScrollView / FlatList / SectionList (ESLint enforces it)
// so every vertical page has the same elastic overscroll:
//   iOS      rubber-band bounce, also when the content is shorter than the screen
//   Android  system stretch (12+) / glow (older), also when the content is shorter than the screen (`overScrollMode`)
// Horizontal lists (pagers, chip rails) are left alone. A prop passed by the caller always wins, so a screen can still opt
// out with `bounces={false}` / `overScrollMode="never"` (AppBottomSheet does, while its content fits).
// They are plain pass-through components: no state, no extra view, refs reach the native list as before.

import React from 'react'
import {
	Animated,
	FlatList,
	ScrollView,
	SectionList,
	type FlatListProps,
	type ScrollViewInstance,
	type ScrollViewProps,
	type SectionListProps,
} from 'react-native'

/** The elastic defaults of a vertical scroller. One object, so nothing is allocated per render. */
export const VERTICAL_BOUNCE = {
	bounces: true,
	alwaysBounceVertical: true,
	overScrollMode: 'always',
} as const

type WithRef<T, P> = P & { ref?: React.Ref<T> }

export const AppScrollView = (props: WithRef<ScrollViewInstance, ScrollViewProps>) => (
	<ScrollView {...(props.horizontal ? null : VERTICAL_BOUNCE)} {...props} />
)
export type AppScrollView = ScrollViewInstance

// FlatList / SectionList are generic: the casts keep `<AppFlatList<Item> ...>` and `useRef<AppFlatList<Item>>` working.
export const AppFlatList = ((props: WithRef<FlatList<unknown>, FlatListProps<unknown>>) => (
	<FlatList {...(props.horizontal ? null : VERTICAL_BOUNCE)} {...props} />
)) as <T>(props: FlatListProps<T> & { ref?: React.Ref<FlatList<T>> }) => React.ReactElement
export type AppFlatList<T = unknown> = FlatList<T>

export const AppSectionList = ((props: WithRef<SectionList<unknown>, SectionListProps<unknown>>) => (
	<SectionList {...VERTICAL_BOUNCE} {...props} />
)) as <ItemT, SectionT = unknown>(
	props: SectionListProps<ItemT, SectionT> & { ref?: React.Ref<SectionList<ItemT, SectionT>> }
) => React.ReactElement
export type AppSectionList<ItemT = unknown, SectionT = unknown> = SectionList<ItemT, SectionT>

/** For scrollers driven by an `Animated.event` on `onScroll` (replaces `Animated.ScrollView`). Created once, at module load. */
export const AppAnimatedScrollView = Animated.createAnimatedComponent(AppScrollView)
