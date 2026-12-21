import React, { useEffect, useState } from 'react';
import { View, Animated, Easing, LayoutChangeEvent, StyleSheet, ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

interface AppSkeletonProps {
    width?: number | string;
    height?: number | string;
    borderRadius?: number;
    /** Block colour. Defaults to the existing grey (#E0E0E0). */
    color?: string;
    style?: ViewStyle | ViewStyle[];
    /** Opt in to a shimmer (a soft highlight sweeping across the block) instead of the default opacity pulse. */
    shimmer?: boolean;
}

const PulseBlock = ({ 
    width = '100%', 
    height = 20, 
    borderRadius = 4, 
    color,
    style,
}: Omit<AppSkeletonProps, 'shimmer'>) => {
    const [opacity] = useState(() => new Animated.Value(0.3));

    useEffect(() => {
        const animation = Animated.loop(
            Animated.sequence([
                Animated.timing(opacity, {
                    toValue: 0.7,
                    duration: 800,
                    useNativeDriver: true,
                }),
                Animated.timing(opacity, {
                    toValue: 0.3,
                    duration: 800,
                    useNativeDriver: true,
                }),
            ])
        );
        animation.start();

        return () => animation.stop();
    }, [opacity]);

    return (
        <Animated.View
            style={[
                styles.skeleton,
                {
                    width: width as any,
                    height: height as any,
                    borderRadius,
                    opacity,
                },
                color ? { backgroundColor: color } : null,
                style
            ]}
        />
    );
};

const styles = StyleSheet.create({
    skeleton: {
        backgroundColor: '#E0E0E0',
    },
});

export const AppSkeleton = ({ shimmer = false, ...rest }: AppSkeletonProps) =>
    shimmer ? <ShimmerBlock {...rest} /> : <PulseBlock {...rest} />;

const SWEEP_MS = 1300;

/** Flat base with a highlight sweeping left to right; the sweep runs on the native driver (translateX only). */
const ShimmerBlock = ({ width, height, borderRadius, color, style }: Omit<AppSkeletonProps, 'shimmer'>) => {
    const [sweep] = useState(() => new Animated.Value(0));
    const [w, setW] = useState(0);

    useEffect(() => {
        const animation = Animated.loop(
            Animated.timing(sweep, {
                toValue: 1,
                duration: SWEEP_MS,
                easing: Easing.inOut(Easing.ease),
                useNativeDriver: true,
            })
        );
        animation.start();
        return () => animation.stop();
    }, [sweep]);

    const onLayout = (e: LayoutChangeEvent) => {
        const next = Math.round(e.nativeEvent.layout.width);
        setW((prev) => (prev === next ? prev : next));
    };

    const band = Math.max(w * 0.7, 40);
    const translateX = sweep.interpolate({ inputRange: [0, 1], outputRange: [-band, w] });

    return (
        <View
            onLayout={onLayout}
            style={[{ width: width as any, height: height as any, borderRadius, overflow: 'hidden' }, style as ViewStyle]}
        >
            <View style={[StyleSheet.absoluteFill, { backgroundColor: color ?? '#E0E0E0', opacity: 0.7 }]} />
            {w > 0 ? (
                <Animated.View style={[shimmerStyles.band, { width: band, transform: [{ translateX }] }]}>
                    <Svg width="100%" height="100%">
                        <Defs>
                            <LinearGradient id="skeletonShimmer" x1="0" y1="0" x2="1" y2="0">
                                <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0" />
                                <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity="0.65" />
                                <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
                            </LinearGradient>
                        </Defs>
                        <Rect x="0" y="0" width="100%" height="100%" fill="url(#skeletonShimmer)" />
                    </Svg>
                </Animated.View>
            ) : null}
        </View>
    );
};

const shimmerStyles = StyleSheet.create({
    band: { position: 'absolute', top: 0, bottom: 0, left: 0 },
});
