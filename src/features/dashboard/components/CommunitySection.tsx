import React, { useEffect, useState } from 'react'
import { View, StyleSheet, TouchableOpacity, Image } from 'react-native'
import { Text, Button } from 'react-native-paper'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'

import { listCommunityGroups, CommunityGroup } from '../../../services/communityService'
import { AppSkeleton } from '../../../components/common'
import { ROUTES } from '../../../navigation/routes'
import type { AppStackParamList } from '../../../navigation/types'
import { openCommunity } from '../../portal/openCommunity'

function CommunitySection() {
	const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>()

	const [groups, setGroups] = useState<CommunityGroup[]>([])
	const [loading, setLoading] = useState(true)

	useEffect(() => {
		let isMounted = true
		const fetchGroups = async () => {
			setLoading(true)
			try {
				const res = await listCommunityGroups()
				if (isMounted && res.success && res.data) {
					setGroups(res.data.slice(0, 3))
				}
			} catch (err) {
				console.error('Error fetching communities for dashboard:', err)
			} finally {
				if (isMounted) setLoading(false)
			}
		}
		fetchGroups()
		return () => {
			isMounted = false
		}
	}, [])

	return (
		<View style={styles.container}>
			<Text variant="titleMedium" style={styles.title}>
				Communities
			</Text>

			{loading ? (
				<View accessibilityLabel="Loading communities">
					{[0, 1, 2].map((i) => (
						<View key={i} style={styles.card}>
							<AppSkeleton shimmer width={44} height={44} borderRadius={22} style={{ marginRight: 12 }} />
							<View style={styles.info}>
								<AppSkeleton
									shimmer
									width="55%"
									height={14}
									borderRadius={6}
									style={{ marginBottom: 6 }}
								/>
								<AppSkeleton shimmer width="40%" height={10} borderRadius={4} />
							</View>
							<AppSkeleton shimmer width={56} height={32} borderRadius={16} />
						</View>
					))}
				</View>
			) : groups.length === 0 ? (
				<View style={styles.emptyBox}>
					<Text style={styles.emptyText}>No communities to show yet.</Text>
				</View>
			) : (
				groups.map((c) => (
					<TouchableOpacity
						key={c.id}
						activeOpacity={0.8}
						onPress={() => navigation.navigate(ROUTES.STACK.COMMUNITIES)}
						style={styles.card}
					>
						<View style={styles.avatar}>
							<Image
								source={{
									uri: 'https://images.unsplash.com/photo-1576091160550-2173dba999ef?q=80&w=200',
								}}
								style={{ width: '100%', height: '100%' }}
							/>
						</View>

						<View style={styles.info}>
							<Text variant="titleSmall">{c.name}</Text>
							<Text variant="labelSmall" style={styles.location} numberOfLines={1}>
								{c.description}
							</Text>
						</View>

						<Button
							mode="outlined"
							compact
							textColor="#0c7c7c"
							style={{ borderColor: '#0c7c7c' }}
							onPress={() => void openCommunity(c.link)}
						>
							Join
						</Button>
					</TouchableOpacity>
				))
			)}
		</View>
	)
}

export default React.memo(CommunitySection)

const styles = StyleSheet.create({
	container: {
		marginTop: 12,
	},
	title: {
		textAlign: 'center',
		fontWeight: 'bold',
		marginBottom: 10,
	},
	emptyBox: {
		backgroundColor: '#fff',
		marginHorizontal: 16,
		padding: 16,
		borderRadius: 12,
		alignItems: 'center',
	},
	emptyText: {
		fontSize: 12,
		color: '#666',
	},
	card: {
		flexDirection: 'row',
		alignItems: 'center',
		backgroundColor: '#fff',
		marginHorizontal: 16,
		marginBottom: 8,
		padding: 12,
		borderRadius: 12,
		elevation: 1,
	},
	avatar: {
		width: 44,
		height: 44,
		borderRadius: 22,
		marginRight: 12,
		overflow: 'hidden',
		backgroundColor: '#eee',
	},
	info: {
		flex: 1,
	},
	location: {
		color: '#666',
	},
})
